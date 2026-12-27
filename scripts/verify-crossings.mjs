// Render the orders through the same scene and camera used in the game.
// Only the time, starting armies and scenario are controlled by the review.
import { chromium } from 'playwright-core';
import assert from 'node:assert/strict';
import { mkdir, writeFile } from 'node:fs/promises';
const origin = process.argv[2] || 'http://127.0.0.1:4173/';
const folder = new URL('../artifacts/river-review/routes/', import.meta.url);
await mkdir(folder, { recursive: true });
const browser = await chromium.launch({ channel: 'chrome', headless: true });
const errors = [];
const checked = [];
try {
  for (const count of [12, 18, 24]) {
    const p = await browser.newPage({ viewport: { width: 1024, height: 576 } });
    p.on('pageerror', (e) => errors.push(e.message));
    p.on('console', (m) => {
      if (m.type() === 'error') errors.push(m.text().slice(0, 400));
    });
    const url = new URL('/crossing-review', origin).href;
    await p.route(url, (r) =>
      r.fulfill({
        body: '<!doctype html><style>*{margin:0}canvas{display:block;width:100vw;height:100vh}</style><main><canvas></canvas></main>',
        contentType: 'text/html',
      }),
    );
    await p.goto(url);
    const routes = await p.evaluate(async (n) => {
      const [
        { createWorld },
        { createLiteScenario },
        { campaign },
        { attack, transfer },
        { createActionPlayback },
        { formations },
        { bridgeShot },
      ] = await Promise.all(
        [
          'world/scene',
          'game/scenario',
          'game/campaign',
          'game/actions',
          'game/playback',
          'world/army',
          'world/crossings',
        ].map((name) => import('/' + name + '.js')),
      );
      const canvas = document.querySelector('canvas');
      const state = campaign(createLiteScenario('wei', n, 'fair')),
        orders = [];
      for (const a of Object.values(state.cities))
        for (const key of a.adjacentCityIds) {
          const b = state.cities[key],
            hostile = a.owner !== b.owner;
          const before = structuredClone(state);
          before.actionsRemaining = 2;
          before.turnFaction = a.owner;
          before.cities[a.id].troops = 7;
          const order = { originCityId: a.id, targetCityId: key, troops: 6 };
          const result = (hostile ? attack : transfer)(before, order);
          const play = createActionPlayback(before, result.state, hostile ? 'attack' : 'transfer', order);
          const { spans, crossing } = formations(before, play, 0);
          if (!spans.length) continue;
          const samples = [];
          if (crossing)
            for (const fraction of [0.05, 0.74]) {
              const t = crossing.start + (crossing.end - crossing.start) * fraction;
              const f = formations(before, play, t);
              if (!bridgeShot(f, t, false)) throw Error('missing camera cut');
              samples.push(t);
            }
          // Also look at unfeatured bridges, including the second river on a road.
          for (const span of spans) {
            if (crossing?.span === span) continue;
            let left = 0,
              right = hostile ? 0.54 : 0.88;
            for (let i = 0; i < 18; i++) {
              const mid = (left + right) * 0.5;
              if (formations(before, play, mid).front < span[0] + 1.6) left = mid;
              else right = mid;
            }
            samples.push((left + right) * 0.5);
          }
          orders.push({ a: a.id, b: key, before, play, samples, spans, low: !!crossing });
        }
      const props = {
        state,
        selectedCityId: 'xuchang',
        clock: { current: { elapsed: 0, progress: 0, paused: true } },
        weather: 'dusk',
        interactionLocked: true,
      };
      const world = createWorld(canvas, props);
      const album = document.createElement('canvas');
      album.width = 4 * 268;
      album.height = 154 * Math.ceil(orders.reduce((v, o) => v + o.samples.length, 0) / 4);
      const ctx = album.getContext('2d');
      ctx.fillStyle = '#161b1d';
      ctx.fillRect(0, 0, album.width, album.height);
      let i = 0;
      window.sample = async (idx, t) => {
        const { a, b, before, play } = orders[idx];
        world.update({
          ...props,
          state: before,
          playback: { ...play, phase: 'move' },
          clock: {
            current: { elapsed: t * (play.mode === 'attack' ? 17600 : 7600), progress: t, paused: true },
          },
        });
        await new Promise(requestAnimationFrame);
        world.command('director');
        await new Promise(requestAnimationFrame);
        const x = (i % 4) * 268,
          y = Math.floor(i / 4) * 154;
        ctx.drawImage(canvas, x, y, 264, 149);
        ctx.fillStyle = '#0a1218cd';
        ctx.fillRect(x, y, 28, 17);
        ctx.fillStyle = '#fff';
        ctx.font = '11px sans-serif';
        ctx.fillText((1 + i).toString(), x + 5, y + 12);
        i++;
        if (+canvas.dataset.instances < 600) throw Error(a + '/' + b + ' missing soldiers');
      };
      window.finishAlbum = () => {
        world.dispose();
        return album.toDataURL('image/jpeg', 0.93).split(',')[1];
      };
      return orders.map((o) => ({
        from: o.a,
        to: o.b,
        mode: o.play.mode,
        times: o.samples,
        spans: o.spans.length,
        low: o.low,
      }));
    }, count);
    await p.waitForTimeout(750);
    let images = 0;
    for (const [idx, order] of routes.entries())
      for (const t of order.times) {
        await p.evaluate(([i, t]) => window.sample(i, t), [idx, t]);
        images++;
      }
    const album = await p.evaluate(() => window.finishAlbum());
    await writeFile(new URL(count + '.jpg', folder), Buffer.from(album, 'base64'));
    const result = { count, orders: routes.length, images, routes };
    checked.push(result);
    console.log(count, routes.length, images);
    await p.close();
  }
  assert.deepEqual(errors, []);
  await writeFile(new URL('routes.json', folder), JSON.stringify(checked, null, 2));
} finally {
  await browser.close();
}
