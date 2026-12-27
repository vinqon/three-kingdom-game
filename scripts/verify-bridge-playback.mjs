// Pause within the water-level shot, take over the camera, then verify that
// returning to the director and replaying the action leave the result intact.
import { chromium } from 'playwright-core';
import assert from 'node:assert/strict';
import { mkdir, writeFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
const origin = process.argv[2] || 'http://127.0.0.1:4173/';
const dest = new URL('../artifacts/river-review/controls/', import.meta.url);
await mkdir(dest, { recursive: true });
const b = await chromium.launch({ channel: 'chrome', headless: true });
try {
  const results = [];
  for (const [width, height, sky] of [
    [1440, 900, 'dusk'],
    [390, 844, 'storm'],
    [844, 390, 'moon'],
    [320, 640, 'dusk'],
  ]) {
    const p = await b.newPage({ viewport: { width, height }, isMobile: width < 900, hasTouch: width < 900 });
    const errors = [];
    p.on('pageerror', (e) => errors.push(e.message));
    p.on('console', (m) => {
      if (m.type() === 'error') errors.push(m.text().slice(-500));
    });
    const click = (id) => p.getByTestId(id).click({ timeout: 6500 });
    const progress = () => p.locator('[data-progress]').getAttribute('style');
    const photo = async (label) => {
      await p.waitForTimeout(200);
      const img = await p.screenshot({
        path: new URL(width + '-' + label + '.jpg', dest).pathname,
        quality: 96,
      });
      return createHash('sha256').update(img).digest('hex');
    };
    await p.goto(origin);
    await click('sky-' + sky);
    await click('demo');
    await click('display-3d');
    await click('confirm-action');
    await p.waitForFunction(() => document.querySelector('canvas')?.dataset.stage === '过桥', null, {
      timeout: 17000,
    });
    await click('view-pause');
    // The canvas callback can run before the clock callback in the same
    // refresh. Sample the first complete paused frame, not the prior bar.
    await p.evaluate(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))));
    const stop = await progress();
    const status = await p.locator('[data-battle-status]').innerText();
    assert.ok(status.includes('过桥') && status.includes('600 人') && status.includes('400 人'), status);
    await photo('controls');
    await click('view-film');
    await p.waitForTimeout(350);
    const frame = () =>
      p.locator('canvas').evaluate(
        (c) =>
          new Promise((done) =>
            requestAnimationFrame(() => {
              const sheet = document.createElement('canvas');
              sheet.width = 240;
              sheet.height = 162;
              const ctx = sheet.getContext('2d');
              ctx.drawImage(c, 0, 0, 240, 162);
              done(sheet.toDataURL('image/jpeg', 0.9));
            }),
          ),
      );
    const still = await frame();
    const paused = await photo('river');
    assert.ok(still.length > 2700, 'missing paused canvas');
    assert.ok((await frame()) === still, 'water or actors still moving while paused');
    const canvas = p.locator('.world-map.immersive canvas');
    assert.ok(await canvas.isVisible());
    await p.mouse.move(width * 0.44, height * 0.49);
    await p.keyboard.down('Control');
    await p.mouse.down();
    await p.mouse.move(width * 0.64, height * 0.58, { steps: 10 });
    await p.mouse.up();
    await p.keyboard.up('Control');
    const moved = await photo('orbit');
    assert.notEqual(moved, paused);
    assert.ok((await frame()) !== still, 'orbit left the camera unchanged');
    assert.ok(await canvas.isVisible());
    assert.equal(await progress(), stop);
    await p.keyboard.press('Escape');
    await click('view-director');
    await click('view-close');
    await photo('deck');
    assert.equal(await progress(), stop);
    await click('view-director');
    await click('view-pause');
    await p.waitForTimeout(390);
    assert.notEqual(await progress(), stop);
    await click('view-skip');
    await p.getByTestId('replay').waitFor();
    const log = await p.locator('.war-log').innerText();
    assert.match(log, /攻占襄阳，留下2兵/);
    await click('replay');
    await p.waitForTimeout(360);
    await click('view-skip');
    await p.getByTestId('replay').waitFor();
    assert.equal(await p.locator('.war-log').innerText(), log);
    assert.equal(await p.locator('.troop-panel b').innerText(), '2');
    assert.deepEqual(errors, []);
    results.push({ width, height, sky, stop, status, paused, moved, replayed: true, errors });
    console.log(width, status, stop);
    await p.close();
  }
  await writeFile(new URL('results.json', dest), JSON.stringify(results, null, 2));
} finally {
  await b.close();
}
