import { chromium } from 'playwright-core';
import assert from 'node:assert/strict';
import { mkdir, writeFile } from 'node:fs/promises';
const origin = process.argv[2] || 'http://127.0.0.1:4173/';
const dir = new URL('../artifacts/arrival-review/controls/', import.meta.url);
await mkdir(dir, { recursive: true });
const b = await chromium.launch({ channel: 'chrome', headless: true });
const report = [];
try {
  for (const [width, height] of [
    [1440, 900],
    [390, 844],
    [844, 390],
    [320, 640],
  ]) {
    const desktop = width === 1440;
    const p = await b.newPage({ viewport: { width, height }, isMobile: !desktop, hasTouch: !desktop });
    const errors = [];
    p.on('pageerror', (e) => errors.push(e.message));
    p.on('console', (m) => {
      if (m.type() === 'error') errors.push(m.text().slice(-450));
    });
    const get = (id) => p.getByTestId(id),
      click = (id) => get(id).click({ timeout: 5000 }),
      wait = (ms) => p.waitForTimeout(ms);
    const settle = async () =>
      p.evaluate(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))));
    const read = async () =>
      p
        .locator('canvas')
        .evaluate((c) => ({
          camera: c.dataset.camera.split(',').map(Number),
          stage: c.dataset.stage,
          along: Number(c.dataset.distanceAlong),
          cursor: Number(c.dataset.playhead),
          speed: +c.dataset.speed,
          continuous: c.dataset.continuous,
          at: performance.now(),
          entered: +c.dataset.arrived,
          portraits: +c.dataset.portraits,
        }));
    const shot = async (label) => {
      await settle();
      await p.screenshot({ path: new URL(width + '-' + label + '.jpg', dir).pathname, quality: 94 });
    };
    async function controls() {
      await settle();
      const covered = await p.locator('.camera-tools button,.film-buttons button').evaluateAll((items) =>
        items
          .filter((el) => {
            const r = el.getBoundingClientRect();
            return (
              r.left < 0 ||
              r.top < 0 ||
              r.right > innerWidth + 0.1 ||
              r.bottom > innerHeight + 0.1 ||
              el.scrollWidth > el.clientWidth + 1 ||
              !el.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2))
            );
          })
          .map((el) => el.textContent),
      );
      assert.deepEqual(covered, []);
    }
    async function drag(ctrl = false) {
      const rect = await p.locator('canvas').boundingBox();
      if (ctrl) await p.keyboard.down('Control');
      await p.mouse.move(rect.x + rect.width * 0.41, rect.y + rect.height * 0.57);
      await p.mouse.down();
      await p.mouse.move(rect.x + rect.width * 0.56, rect.y + rect.height * 0.67, { steps: 13 });
      await p.mouse.up();
      if (ctrl) await p.keyboard.up('Control');
      await settle();
    }
    async function measure() {
      const a = await read();
      await wait(2200);
      const z = await read();
      const speed = ((z.along - a.along) * 1000) / (z.at - a.at);
      assert.ok(Math.abs(speed - 0.265 * a.speed) < 0.025, 'speed: ' + speed);
      return { speed: a.speed, wallMs: z.at - a.at, travel: z.along - a.along, perSecond: speed };
    }
    await p.goto(origin);
    await wait(1040);
    assert.equal(await get('inspect-uniform').count(), 0);
    await click('demo');
    await click('display-3d');
    await wait(1200);
    await click('confirm-action');
    await wait(570);
    await click('view-pause');
    await settle();
    await controls();
    await shot('gate');
    await click('view-follow');
    await settle();
    const a = await read();
    assert.ok(a.continuous === 'true');
    await drag();
    const moved = await read();
    assert.notDeepEqual(moved.camera.slice(0, 3), a.camera.slice(0, 3));
    assert.deepEqual(moved.camera.slice(3, 6), a.camera.slice(3, 6));
    if (desktop) {
      await drag(true);
      const orbit = await read();
      assert.deepEqual(orbit.camera.slice(0, 3), moved.camera.slice(0, 3));
      assert.notEqual(orbit.camera[3], moved.camera[3]);
      assert.notEqual(orbit.camera[4], moved.camera[4]);
      await shot('control-rotate');
    }
    for (let i = 0; i < 5; i++) await click('view-in');
    await settle();
    const limited = await read();
    assert.equal(limited.camera[5], 8);
    assert.equal(a.cursor, limited.cursor);
    await shot('limit');
    await click('view-follow');
    await click('view-next');
    await settle();
    await click('view-pause');
    const samples = [];
    if (desktop) samples.push(await measure());
    else await wait(350);
    for (let i = 0; i < 3; i++) await click('view-speed');
    assert.equal(await get('view-speed').innerText(), '0.5×');
    await settle();
    if (desktop) samples.push(await measure());
    else await wait(510);
    await click('view-pause');
    await controls();
    await shot('slow');
    const stopped = await read();
    await wait(310);
    assert.equal((await read()).cursor, stopped.cursor);
    await click('view-next');
    await settle();
    assert.equal((await read()).stage, '过桥');
    await click('view-director');
    await controls();
    await shot('bridge');
    await click('view-next');
    await settle();
    await click('view-next');
    await settle();
    await click('view-speed');
    await click('view-pause');
    await wait(1650);
    await click('view-pause');
    await settle();
    const battle = await read();
    assert.equal(battle.stage, '交战');
    assert.ok(battle.camera[5] >= 8);
    await shot('battle');
    await click('view-close');
    await controls();
    await shot('side');
    await click('view-director');
    await click('view-next');
    await settle();
    await shot('entry');
    await click('view-next');
    await settle();
    await shot('rear');
    await click('view-next');
    await settle();
    assert.equal((await read()).entered, 200);
    await click('view-skip');
    await get('replay').waitFor({ timeout: 5000 });
    const log = await p.locator('.war-log').innerText();
    assert.match(log, /攻占襄阳，留下2兵/);
    await click('replay');
    await wait(460);
    await click('view-skip');
    await get('replay').waitFor();
    assert.equal(await p.locator('.war-log').innerText(), log);
    assert.deepEqual(errors, []);
    const result = {
      width,
      height,
      samples,
      before: a.camera,
      pan: moved.camera,
      min: limited.camera[5],
      errors,
    };
    report.push(result);
    console.log(JSON.stringify(result));
    await p.close();
  }
  await writeFile(new URL('navigation.json', dir), JSON.stringify(report, null, 2));
} finally {
  await b.close();
}
