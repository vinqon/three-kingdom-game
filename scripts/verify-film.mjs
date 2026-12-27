// Optional browser review: run with playwright-core and a local Chrome.
import { chromium } from 'playwright-core';
import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
const output = new URL('../artifacts/cinema-review/', import.meta.url);
await mkdir(output, { recursive: true });
const address = process.argv[2] || 'http://127.0.0.1:4173/';

(async () => {
  const b = await chromium.launch({ channel: 'chrome', headless: true });
  try {
    for (const [width, height] of [
      [1440, 900],
      [390, 844],
      [844, 390],
    ]) {
      const p = await b.newPage({
        viewport: { width, height },
        isMobile: width < 900,
        hasTouch: width < 900,
      });
      const errors = [];
      p.on('pageerror', (e) => errors.push(e.message));
      p.on('console', (m) => {
        if (m.type() === 'error') errors.push(m.text().slice(0, 240));
      });
      const pick = (id) => p.getByTestId(id),
        click = async (id) => pick(id).click({ timeout: 6500 });
      const shot = async (name) => {
        await p.waitForTimeout(130);
        await p.screenshot({
          path: new URL('final-' + width + '-' + name + '.jpg', output).pathname,
          quality: 95,
        });
      };
      await p.goto(address);
      await p.waitForTimeout(1000);
      await shot('intro');
      await click('sky-storm');
      await shot('rain');
      await click('sky-moon');
      await shot('moon');
      await click('demo');
      await click('display-3d');
      assert.equal(await pick('view-weather').innerText(), '月夜');
      await p.waitForTimeout(760);
      await click('confirm-action');
      await click('view-pause');
      await shot('controls');
      const timer = () => p.locator('[data-progress]').getAttribute('style');
      const paused = await timer();
      for (const label of ['夕照', '烟雨', '月夜']) {
        await click('view-weather');
        await p.waitForTimeout(120);
        assert.equal(await pick('view-weather').innerText(), label);
        assert.equal(await timer(), paused);
      }
      const controls = await p.locator('.film-buttons button,.camera-tools button').evaluateAll((els) =>
        els.map((n) => {
          const r = n.getBoundingClientRect();
          return [n.textContent, r.x, r.right, r.y, r.bottom];
        }),
      );
      assert.equal(controls.length, 16);
      assert.ok(
        controls.every((e) => e[1] >= 0 && e[2] <= width && e[3] >= 0 && e[4] <= height),
        JSON.stringify(controls),
      );
      await click('view-film');
      await p.waitForTimeout(150);
      assert.equal(await pick('view-pause').isVisible(), false);
      await p.locator('canvas').click();
      await click('view-director');
      await click('view-pause');
      await p.waitForFunction(
        () => +document.querySelector('[data-progress]').style.transform.match(/[\d.]+/)[0] > 0.184,
      );
      await click('view-pause');
      await p.waitForTimeout(140);
      const count = await p.locator('canvas').evaluate((c) => +c.dataset.instances);
      assert.ok(count >= 1000, 'Missing troops');
      assert.ok(await p.locator('canvas').evaluate((c) => +c.dataset.camera.split(',')[5] >= 8));
      await click('view-film');
      await p.waitForTimeout(3100);
      await shot('march');
      await p.keyboard.press('h');
      await click('view-speed');
      await click('view-speed');
      await click('view-pause');
      await p.waitForFunction(() =>
        document.querySelector('[data-battle-status]')?.textContent.includes('交战'),
      );
      await click('view-pause');
      await click('view-close');
      await shot('duel');
      await click('view-follow');
      await shot('wide');
      await click('view-film');
      await p.keyboard.press('Escape');
      await click('view-skip');
      await pick('replay').waitFor();
      assert.match(await p.locator('.war-log').innerText(), /攻占襄阳，留下2兵/);
      assert.deepEqual(errors, []);
      console.log(
        width,
        height,
        controls.length,
        'controls, loaded soldiers:',
        count,
        'immersive toggle & result verified',
      );
      await p.close();
    }
  } finally {
    await b.close();
  }
})();
