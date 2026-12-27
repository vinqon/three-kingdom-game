// Chrome mobile viewport test. Browser input dispatch generates actual
// touch pointer events, including capture transitions at lift and cancel.
import { chromium } from 'playwright-core';
import { mkdir, writeFile } from 'node:fs/promises';
import assert from 'node:assert/strict';
const output = new URL('../artifacts/landscape-review/gestures/', import.meta.url);
const origin = process.argv[2] || 'http://127.0.0.1:4173/';
await mkdir(output, { recursive: true });
const browser = await chromium.launch({ channel: 'chrome', headless: true });
const result = [];
try {
  for (const [width, height] of [
    [390, 844],
    [844, 390],
    [320, 568],
    [768, 1024],
  ]) {
    const p = await browser.newPage({ viewport: { width, height }, isMobile: true, hasTouch: true });
    const driver = await p.context().newCDPSession(p);
    const errors = [];
    p.on('pageerror', (e) => errors.push(e.message));
    p.on('console', (m) => {
      if (m.type() === 'error') errors.push(m.text().slice(-300));
    });
    const tap = (id) => p.getByTestId(id).tap({ timeout: 7000 });
    const wait = (delay) => p.waitForTimeout(delay);
    const read = async () => {
      await wait(120);
      return p.locator('canvas').evaluate((c) => c.dataset.camera.split(',').map(Number));
    };
    const touch = (type, points) =>
      driver.send('Input.dispatchTouchEvent', {
        type,
        touchPoints: points.map(([x, y], i) => ({ id: i + 1, x, y, radiusX: 3, radiusY: 3, force: 0.5 })),
      });
    const gesture = async (positions, cancel = false) => {
      await touch('touchStart', positions(0));
      for (let k = 1; k <= 12; k++) {
        await touch('touchMove', positions(k / 12));
        await wait(18);
      }
      await touch(cancel ? 'touchCancel' : 'touchEnd', []);
      return read();
    };
    await p.goto(origin);
    await tap('start-game');
    await tap('map-size-24');
    await tap('confirm-faction');
    await tap('display-3d');
    await wait(1100);
    await tap('city-xiangyang');
    await tap('view-city');
    await tap('view-film');
    await wait(200);
    const start = await read();
    const panel = () => p.locator('.command-panel').innerText();
    const before = await panel();
    const x = width * 0.5,
      y = height * 0.52;
    const moved = await gesture((t) => [[x - 45 + 90 * t, y - 8 + 36 * t]]);
    assert.deepEqual(start.slice(3, 6), moved.slice(3, 6));
    assert.notDeepEqual(start.slice(0, 3), moved.slice(0, 3));
    const zoomed = await gesture((t) => [
      [x - 39 - 53 * t, y],
      [x + 39 + 53 * t, y],
    ]);
    assert.ok(zoomed[5] < moved[5] * 0.54);
    assert.ok(Math.abs(zoomed[4] - moved[4]) < 0.01 && Math.abs(zoomed[3] - moved[3]) < 0.01);
    const turned = await gesture((t) => {
      const a = t * 0.63,
        u = Math.cos(a) * 72,
        v = Math.sin(a) * 72;
      return [
        [x - u, y - v],
        [x + u, y + v],
      ];
    });
    assert.ok(Math.abs(turned[3] - zoomed[3]) > 0.55);
    assert.ok(Math.abs(turned[4] - zoomed[4]) < 0.025);
    const tilted = await gesture((t) => [
      [x - 61, y + 39 * t],
      [x + 61, y + 39 * t],
    ]);
    assert.ok(tilted[4] - turned[4] > 0.14);
    for (let n = 0; n < 3; n++)
      await gesture((t) => [
        [x - 25 - 75 * t, y],
        [x + 25 + 75 * t, y],
      ]);
    const stopped = await read();
    assert.equal(stopped[5], 8);
    await gesture((t) => [[x + 13 * t, y + 17 * t]], true);
    const after = await gesture((t) => [[x - 27 * t, y + 16 * t]]);
    assert.equal(after[5], 8);
    assert.ok(await p.locator('.world-map.immersive').isVisible());
    await p.screenshot({ path: new URL(width + '-limit.jpg', output).pathname, quality: 93 });
    await p.touchscreen.tap(x, y);
    await wait(230);
    assert.equal(await p.locator('.world-map.immersive').count(), 0);
    assert.equal(await panel(), before);
    assert.deepEqual(errors, []);
    result.push({ width, height, start, moved, zoomed, turned, tilted, stopped, after, errors });
    console.log(width, height, 'touch gestures OK');
    await writeFile(new URL('results.json', output), JSON.stringify(result, null, 2));
    await p.close();
  }
} finally {
  await browser.close();
}
