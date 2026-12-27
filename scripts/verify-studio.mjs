import { chromium } from 'playwright-core';
import assert from 'node:assert/strict';
import { mkdir, writeFile } from 'node:fs/promises';
const folder = new URL('../artifacts/wardrobe-review/studio/', import.meta.url);
const origin = process.argv[2] || 'http://127.0.0.1:4173/';
await mkdir(folder, { recursive: true });
const b = await chromium.launch({ channel: 'chrome', headless: true });
const results = [];
try {
  for (const [width, height] of [
    [1440, 900],
    [390, 844],
    [844, 390],
    [320, 568],
    [1024, 768],
  ]) {
    const page = await b.newPage({
      viewport: { width, height },
      isMobile: width < 900,
      hasTouch: width < 900,
    });
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    page.on('console', (m) => {
      if (m.type() === 'error') errors.push(m.text().slice(-400));
    });
    page.on('response', (r) => {
      if (r.status() >= 400) errors.push(r.status() + ' ' + new URL(r.url()).pathname);
    });
    const wait = (ms) => page.waitForTimeout(ms);
    const click = (selector) => page.locator(selector).click({ timeout: 6000 });
    const data = (key) => page.locator('canvas').getAttribute('data-' + key);
    const shot = async (label) => {
      await wait(120);
      await page.screenshot({ path: new URL(width + '-' + label + '.jpg', folder).pathname, quality: 95 });
    };
    const check = async () => {
      const off = await page.locator('button,a').evaluateAll((nodes) =>
        nodes
          .filter((el) => {
            const r = el.getBoundingClientRect();
            return (
              r.left < 0 ||
              r.right > innerWidth + 0.1 ||
              r.top < 0 ||
              r.bottom > innerHeight + 0.1 ||
              !el.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2))
            );
          })
          .map((el) => el.textContent),
      );
      assert.deepEqual(off, []);
    };
    await page.goto(origin);
    await wait(1100);
    await check();
    await shot('start');
    // The standalone developer inspection page is no longer linked in game.
    assert.equal(await page.getByTestId('inspect-uniform').count(), 0);
    await page.goto(new URL('wardrobe.html', origin).href);
    await page.waitForFunction(() => !!document.querySelector('canvas')?.dataset.clock, null, {
      timeout: 9000,
    });
    await check();
    await wait(540);
    await shot('start-body');
    assert.equal(await data('style'), 'mantle');
    assert.equal(await page.locator('#scale [value="face"]').count(), 0);
    await click('#scale [value="bust"]');
    await shot('bust');
    const close = Number(await data('distance'));
    await click('#scale [value="body"]');
    await shot('body');
    assert.ok(Number(await data('distance')) > close);
    const before = await data('angle');
    await page.mouse.move(width * 0.47, height * 0.49);
    await page.mouse.down();
    await page.mouse.move(width * 0.78, height * 0.49, { steps: 13 });
    await page.mouse.up();
    await wait(140);
    assert.notEqual(before, await data('angle'));
    await shot('side');
    await click('#home');
    await wait(80);
    assert.equal(await data('angle'), before);
    for (const [key, owner] of [
      ['coat', 'wu'],
      ['wrapped', 'wei'],
      ['guard', 'shu'],
    ]) {
      await click('#style [value="' + key + '"]');
      await click('#owner [value="' + owner + '"]');
      await wait(150);
      assert.equal(await data('style'), key);
      assert.equal(await data('owner'), owner);
      if (width === 1440 || width === 390) await shot(key);
    }
    await click('#pose [value="walk"]');
    await wait(460);
    await click('#freeze');
    await wait(140);
    const stopped = await data('clock');
    await wait(240);
    assert.equal(await data('clock'), stopped);
    await click('#spin');
    await wait(310);
    assert.notEqual(await data('angle'), before);
    await click('#spin');
    await click('#freeze');
    await wait(170);
    assert.notEqual(await data('clock'), stopped);
    const prev = Number(await data('distance'));
    await page.locator('canvas').focus();
    await page.keyboard.press('Equal');
    await wait(90);
    assert.ok(Number(await data('distance')) < prev);
    await page.keyboard.press('Home');
    await wait(100);
    assert.equal(await data('angle'), before);
    await check();
    await page.getByTestId('back-game').click();
    await page.getByTestId('start-game').waitFor();
    await page.getByTestId('demo').click();
    await page.getByTestId('battle-preview').waitFor();
    assert.match(await page.getByTestId('battle-preview').innerText(), /可以占领/);
    assert.deepEqual(errors, []);
    results.push({
      width,
      height,
      styles: 4,
      factions: 3,
      freeze: true,
      rotate: true,
      keyboard: true,
      back: true,
      errors,
    });
    console.log(width, height, 'studio OK');
    await page.close();
  }
  await writeFile(new URL('results.json', folder), JSON.stringify(results, null, 2));
} finally {
  await b.close();
}
