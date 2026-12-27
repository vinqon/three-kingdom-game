// Render the actual game scene at fixed times. Each row is the same order,
// so the observer can compare the marching column and both ranks.
import { chromium } from 'playwright-core';
import { mkdir, writeFile } from 'node:fs/promises';
import assert from 'node:assert/strict';
const folder = new URL('../artifacts/wardrobe-review/routes/', import.meta.url);
const origin = process.argv[2] ?? 'http://127.0.0.1:4173/';
await mkdir(folder, { recursive: true });
const browser = await chromium.launch({ channel: 'chrome', headless: true });
const results = [],
  errors = [];
try {
  for (const count of [12, 18, 24]) {
    const p = await browser.newPage({ viewport: { width: 1120, height: 630 } });
    p.on('pageerror', (e) => errors.push(e.message));
    p.on('console', (m) => {
      if (m.type() === 'error') errors.push(m.text().slice(-400));
    });
    const url = new URL('/cast-check', origin).href;
    await p.route(url, (r) =>
      r.fulfill({
        body: '<!doctype html><style>*{margin:0}canvas{display:block;width:100vw;height:100vh}</style><main><canvas></canvas></main>',
        contentType: 'text/html',
      }),
    );
    await p.goto(url);
    const { rows, pixels } = await p.evaluate(async (n) => {
      const [
        { createWorld },
        { createLiteScenario },
        { campaign },
        { attack },
        { createActionPlayback },
        { formations },
      ] = await Promise.all(
        ['world/scene', 'game/scenario', 'game/campaign', 'game/actions', 'game/playback', 'world/army'].map(
          (s) => import('/' + s + '.js'),
        ),
      );
      const state = campaign(createLiteScenario('wei', n, 'fair')),
        canvas = document.querySelector('canvas');
      const options = {
        state,
        selectedCityId: 'xuchang',
        weather: 'dusk',
        interactionLocked: true,
        clock: { current: { elapsed: 0, progress: 0, paused: true } },
      };
      const world = createWorld(canvas, options);
      const sheet = document.createElement('canvas');
      sheet.width = 4 * 274;
      sheet.height = 14 * 158;
      const ctx = sheet.getContext('2d');
      const frame = () => new Promise(requestAnimationFrame);
      const rows = [];
      for (let i = 0; i < 300 && !(+canvas.dataset.residents > 0); i++) await frame();
      for (const a of Object.values(state.cities))
        for (const key of a.adjacentCityIds) {
          const b = state.cities[key];
          if (a.owner === b.owner) continue;
          const before = structuredClone(state);
          before.actionsRemaining = 2;
          before.turnFaction = a.owner;
          before.cities[a.id].troops = 7;
          const cmd = { originCityId: a.id, targetCityId: key, troops: 6 };
          const play = createActionPlayback(before, attack(before, cmd).state, 'attack', cmd);
          const result = { from: a.id, to: key, frames: [] };
          for (const t of [0.207, 0.304, 0.616, 0.712]) {
            const f = formations(before, play, t);
            world.update({
              ...options,
              state: before,
              playback: { ...play, phase: 'move' },
              clock: { current: { elapsed: t * 17600, progress: t, paused: true } },
            });
            await frame();
            world.command('director');
            await frame();
            const counts = canvas.dataset.uniforms.split(',').map(Number);
            const total = +canvas.dataset.instances;
            if (counts.reduce((s, v) => s + v, 0) !== total || total < f.count + f.guard)
              throw Error('actor count mismatch');
            if (t < 0.55 && (counts[3] !== 2 || counts.some((k) => k === 0))) throw Error('missing uniform');
            if (+canvas.dataset.camera.split(',')[5] < 8) throw Error('unexpected close-up');
            const x = result.frames.length * 274,
              y = rows.length * 158;
            ctx.drawImage(canvas, x, y, 272, 153);
            if (x === 0) {
              ctx.fillStyle = '#141c1dbf';
              ctx.fillRect(x, y, 99, 19);
              ctx.fillStyle = '#fff';
              ctx.font = '12px sans-serif';
              ctx.fillText(a.name + ' 至 ' + b.name, 4, y + 14);
            }
            result.frames.push({ t, counts, total, attackers: f.count, defenders: f.guard });
          }
          rows.push(result);
        }
      world.dispose();
      const cropped = document.createElement('canvas');
      cropped.width = sheet.width;
      cropped.height = rows.length * 158;
      cropped.getContext('2d').drawImage(sheet, 0, 0);
      return { rows, pixels: cropped.toDataURL('image/jpeg', 0.934).split(',')[1] };
    }, count);
    assert.equal(rows.length, count === 24 ? 14 : 12);
    results.push({ count, rows });
    await writeFile(new URL(count + '.jpg', folder), Buffer.from(pixels, 'base64'));
    console.log(count, rows.length, 'orders', rows.length * 4, 'frames');
    await p.close();
  }
  assert.deepEqual(errors, []);
  await writeFile(new URL('casts.json', folder), JSON.stringify(results, null, 2));
} finally {
  await browser.close();
}
