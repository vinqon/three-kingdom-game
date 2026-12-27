import { chromium } from 'playwright-core';
import { mkdir, writeFile } from 'node:fs/promises';
import assert from 'node:assert/strict';
const url = process.argv[2] || 'http://127.0.0.1:4173/';
const output = new URL('../artifacts/landscape-review/free-view/', import.meta.url);
await mkdir(output, { recursive: true });
const report = [];
const browser = await chromium.launch({ channel: 'chrome', headless: true });
try {
  for (const [width, height] of [
    [1440, 900],
    [390, 844],
    [844, 390],
    [320, 568],
    [568, 320],
    [768, 1024],
  ]) {
    const mobile = width < 900;
    const p = await browser.newPage({ viewport: { width, height }, isMobile: mobile, hasTouch: mobile });
    const errors = [];
    p.on('pageerror', (e) => errors.push(e.message));
    p.on('console', (msg) => {
      if (msg.type() === 'error') errors.push(msg.text().slice(-330));
    });
    const click = (id) => p.getByTestId(id).click({ timeout: 7000 });
    const canvas = p.locator('canvas');
    const view = () => canvas.evaluate((c) => c.dataset.camera.split(',').map(Number));
    const wait = (ms) => p.waitForTimeout(ms);
    const capture = async (key) =>
      p.screenshot({ path: new URL(width + '-' + key + '.jpg', output).pathname, quality: 94 });
    const checkControls = async () => {
      const blocked = await p.locator('.camera-tools button').evaluateAll((items) =>
        items
          .filter((el) => {
            const r = el.getBoundingClientRect(),
              cx = r.left + r.width / 2,
              cy = r.top + r.height * 0.5;
            return (
              r.left < 0 ||
              r.top < 0 ||
              r.bottom > innerHeight + 0.1 ||
              r.right > innerWidth + 0.1 ||
              el.scrollWidth > el.clientWidth + 1 ||
              !el.contains(document.elementFromPoint(cx, cy))
            );
          })
          .map((el) => el.textContent),
      );
      assert.deepEqual(blocked, [], width + ' controls ' + blocked);
    };
    await p.goto(url);
    await click('start-game');
    await click('map-size-24');
    await click('confirm-faction');
    await click('display-3d');
    await wait(1250);
    await checkControls();
    await capture('map');
    const badgeFailures = await p.locator('[data-city]:visible').evaluateAll((items) => {
      const failed = [];
      const rects = [];
      for (const el of items) {
        const r = el.getBoundingClientRect();
        if (!el.contains(document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2)))
          failed.push(el.dataset.city + ' not clickable');
        for (const a of rects)
          if (r.left < a.right && r.right > a.left && r.top < a.bottom && r.bottom > a.top)
            failed.push(el.dataset.city + ' covered');
        rects.push(r);
      }
      return { count: items.length, failed };
    });
    assert.deepEqual(
      badgeFailures,
      { count: 24, failed: [] },
      width + ' badges ' + JSON.stringify(badgeFailures),
    );
    const selected = () => p.locator('.panel-city-heading h2').innerText();
    const first = await view(),
      original = await selected();
    const badge = await p.getByTestId('city-xiangyang').boundingBox();
    const x = badge.x + badge.width * 0.56,
      y = badge.y + badge.height * 0.5;
    const move = async (x, y) => {
      await p.mouse.move(x, y, { steps: 8 });
      await wait(90);
    };
    await p.mouse.move(x, y);
    await p.mouse.down();
    await move(x + 43, y + 23);
    const pan = await view();
    await p.keyboard.down('Control');
    await move(x + 96, y - 12);
    const turn = await view();
    await p.keyboard.up('Control');
    await move(x + 62, y + 27);
    const again = await view();
    await p.mouse.up();
    await wait(115);
    assert.deepEqual(pan.slice(3, 6), first.slice(3, 6));
    assert.notEqual(first[0], pan[0]);
    assert.deepEqual(turn.slice(0, 3), pan.slice(0, 3));
    assert.notEqual(pan[3], turn[3]);
    assert.notEqual(pan[4], turn[4]);
    assert.deepEqual(again.slice(3, 6), turn.slice(3, 6));
    assert.notEqual(turn[0], again[0]);
    assert.equal(await selected(), original);
    await click('view-overview');
    await wait(160);
    await click('city-xiangyang');
    await click('view-city');
    await wait(250);
    assert.equal(await selected(), '襄阳');
    const panel = await p.locator('.command-panel').innerText();
    await click('view-film');
    await wait(250);
    assert.ok(await p.locator('.world-map.immersive').isVisible());
    const rc = await canvas.boundingBox();
    assert.equal(rc.width, width);
    assert.equal(rc.height, height);
    await p.keyboard.down('Control');
    await p.mouse.move(width * 0.37, height * 0.74);
    await p.mouse.down();
    await move(width * 0.37 + 109, height * 0.74 - 118);
    await p.mouse.up();
    await p.keyboard.up('Control');
    assert.ok(await p.locator('.world-map.immersive').isVisible());
    const low = await view();
    await wait(3100);
    await capture('gate');
    await p.mouse.click(width * 0.5, height * 0.5);
    await wait(200);
    assert.equal(await p.locator('.world-map.immersive').count(), 0);
    assert.equal(await p.locator('.command-panel').innerText(), panel);
    await p.keyboard.press('h');
    await wait(170);
    assert.ok(await p.locator('.world-map.immersive').isVisible());
    await p.keyboard.press('Escape');
    await wait(180);
    assert.equal(await p.locator('.world-map.immersive').count(), 0);
    await checkControls();
    await click('view-city');
    await wait(140);
    const box = await canvas.boundingBox();
    await p.mouse.move(box.x + box.width * 0.5, box.y + box.height * 0.55);
    for (let i = 0; i < 9; i++) await p.mouse.wheel(0, -260);
    await wait(360);
    const min = await view();
    assert.equal(min[5], 8);
    assert.equal(await p.locator('.command-panel').innerText(), panel);
    assert.deepEqual(errors, []);
    report.push({ width, height, first, pan, turn, again, low, min, badgeFailures, errors });
    await writeFile(new URL('results.json', output), JSON.stringify(report, null, 2));
    console.log(width, height, 'free view OK');
    await p.close();
  }
} finally {
  await browser.close();
}
