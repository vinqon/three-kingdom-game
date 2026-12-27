// Sample major camera beats through the live renderer. It runs with the
// actual order, result and model counts. Only the playback clock is set.
import { chromium } from 'playwright-core';
import { mkdir, writeFile } from 'node:fs/promises';
import assert from 'node:assert/strict';
const origin = process.argv[2] || 'http://127.0.0.1:4173/';
const dir = new URL('../artifacts/arrival-review/paths/', import.meta.url);
await mkdir(dir, { recursive: true });
const browser = await chromium.launch({ channel: 'chrome', headless: true });
const errors = [],
  report = [];
try {
  for (const count of [12, 18, 24]) {
    const p = await browser.newPage({ viewport: { width: 960, height: 540 } });
    p.on('pageerror', (e) => errors.push(e.message));
    p.on('console', (m) => {
      if (m.type() === 'error') errors.push(m.text().slice(-420));
    });
    const url = new URL('/review-orders', origin).href;
    await p.route(url, (r) =>
      r.fulfill({
        body: '<!doctype html><style>*{margin:0}canvas{display:block;width:100vw;height:100vh}</style><main><canvas></canvas></main>',
        contentType: 'text/html',
      }),
    );
    await p.goto(url);
    const orders = await p.evaluate(async (n) => {
      const [
        { createWorld },
        { createLiteScenario },
        { campaign },
        { attack, transfer },
        { createActionPlayback },
        { planOrder, sceneProgress },
      ] = await Promise.all(
        ['world/scene', 'game/scenario', 'game/campaign', 'game/actions', 'game/playback', 'world/march'].map(
          (s) => import('/' + s + '.js'),
        ),
      );
      const state = campaign(createLiteScenario('wei', n, 'fair'));
      const orders = [];
      for (const a of Object.values(state.cities))
        for (const key of a.adjacentCityIds) {
          const b = state.cities[key],
            hostile = b.owner !== a.owner;
          for (const outcome of hostile ? ['captured', 'held'] : ['transferred']) {
            const before = structuredClone(state);
            before.turnFaction = a.owner;
            before.actionsRemaining = 2;
            before.cities[a.id].troops = 9;
            before.cities[b.id].troops = 3;
            const cmd = {
              originCityId: a.id,
              targetCityId: key,
              troops: hostile ? (outcome === 'held' ? 1 : 8) : 4,
            };
            const after = (hostile ? attack : transfer)(before, cmd).state;
            const play = createActionPlayback(before, after, hostile ? 'attack' : 'transfer', cmd);
            if (play.outcome !== outcome) throw Error(a.id + ' ' + key + ' ' + outcome + ' ' + play.outcome);
            const plan = planOrder(before, play);
            orders.push({ before, after, play: { ...play, phase: 'move', plan }, plan });
          }
        }
      const props = {
        state,
        selectedCityId: 'xuchang',
        weather: 'dusk',
        interactionLocked: true,
        clock: { current: { progress: 0, elapsed: 0, paused: true } },
      };
      const canvas = document.querySelector('canvas'),
        world = createWorld(canvas, props);
      const album = document.createElement('canvas');
      album.width = 5 * 234;
      album.height = 12 * 135;
      const ctx = album.getContext('2d');
      const frame = () => new Promise(requestAnimationFrame);
      for (let k = 0; k < 200 && !(+canvas.dataset.residents > 0); k++) await frame();
      window.renderOrder = async (i) => {
        if (i % 12 === 0) ctx.clearRect(0, 0, album.width, album.height);
        const { before, after, play, plan } = orders[i];
        const times = [
          3.12,
          plan.clips[1].from + 1.2,
          plan.attack ? plan.march + 2.49 : plan.clips[2].from + 1.4,
          plan.firstPass + 0.55,
          plan.end - 0.07,
        ];
        const checks = [];
        for (const [j, now] of times.entries()) {
          const t = sceneProgress(plan, now);
          world.update({
            ...props,
            state: before,
            playback: play,
            clock: { current: { elapsed: now * 1000, progress: t, paused: true, director: true } },
          });
          await frame();
          world.command('director');
          await frame();
          const x = j * 234,
            y = (i % 12) * 135;
          ctx.drawImage(canvas, x, y, 232, 131);
          if (j === 0) {
            ctx.fillStyle = '#101c20cb';
            ctx.fillRect(x, y, 163, 20);
            ctx.fillStyle = '#fff';
            ctx.font = '12px sans-serif';
            ctx.fillText(
              i +
                1 +
                '  ' +
                play.originName +
                ' 至 ' +
                play.targetName +
                '  ' +
                { held: '守住', captured: '攻占', transferred: '调兵' }[play.outcome],
              x + 4,
              y + 14,
            );
          }
          const distance = +canvas.dataset.camera.split(',')[5];
          if (distance < 8) throw Error('close camera ' + i);
          if (j === 4 && +canvas.dataset.arrived !== plan.survivors)
            throw Error('arrival count ' + i + ' ' + canvas.dataset.arrived + ' ' + plan.survivors);
          if (j === 4 && play.afterTargetTroops !== after.cities[play.command.targetCityId].troops)
            throw Error('count changed');
          checks.push([distance, +canvas.dataset.arrived, canvas.dataset.stage]);
        }
        return {
          checks,
          image:
            i % 12 === 11 || i === orders.length - 1
              ? album.toDataURL('image/jpeg', 0.913).split(',')[1]
              : null,
        };
      };
      return orders.map(({ play, plan }) => [
        play.command.originCityId,
        play.command.targetCityId,
        play.outcome,
        plan.survivors,
      ]);
    }, count);
    const shots = [];
    for (let i = 0; i < orders.length; i++) {
      const { checks, image } = await p.evaluate((idx) => window.renderOrder(idx), i);
      if (image)
        await writeFile(
          new URL(count + '-' + Math.floor(i / 12) + '.jpg', dir),
          Buffer.from(image, 'base64'),
        );
      shots.push({ order: orders[i], checks });
    }
    report.push({ count, shots });
    console.log(count, orders.length, 'orders', orders.length * 5, 'frames');
    await p.close();
  }
  assert.deepEqual(errors, []);
  assert.equal(
    report.reduce((n, r) => n + r.shots.length, 0),
    194,
  );
  await writeFile(new URL('checks.json', dir), JSON.stringify(report, null, 2));
} finally {
  await browser.close();
}
