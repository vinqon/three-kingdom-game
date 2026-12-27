import assert from 'node:assert/strict';
import { mkdir, writeFile } from 'node:fs/promises';
import { chromium } from 'playwright-core';
const out = new URL('../artifacts/landscape-review/opponent-controls/', import.meta.url);
await mkdir(out, { recursive: true });
const browser = await chromium.launch({ channel: 'chrome', headless: true });
const log = [];
try {
  for (const [width, height] of [
    [1440, 900],
    [390, 844],
    [844, 390],
    [568, 320],
    [320, 568],
  ]) {
    const page = await browser.newPage({
      viewport: { width, height },
      isMobile: width < 900,
      hasTouch: width < 900,
    });
    const faults = [];
    page.on('pageerror', (e) => faults.push(e.message));
    page.on('console', (m) => {
      if (m.type() === 'error') faults.push(m.text().slice(-250));
    });
    const get = (id) => page.getByTestId(id),
      click = (id) => get(id).click({ timeout: 7500 });
    await page.goto(process.argv[2] || 'http://127.0.0.1:4173/');
    await click('start-game');
    await click('map-size-12');
    await click('confirm-faction');
    await click('display-3d');
    await page.waitForTimeout(930);
    await click('end-turn');
    await get('view-pause').waitFor({ timeout: 21000 });
    await click('view-pause');
    await click('view-follow');
    await page.waitForTimeout(280);
    const skip = get('skip-playback');
    assert.equal(await skip.count(), 1);
    assert.ok(await skip.isVisible());
    const covered = await skip.evaluate((el) => {
      const r = el.getBoundingClientRect();
      const overlaps = [
        ...document.querySelectorAll('.camera-tools,.film-buttons,.film-title,.continuous-hint'),
      ].filter((other) => {
        const b = other.getBoundingClientRect();
        return r.left < b.right && r.right > b.left && r.top < b.bottom && r.bottom > b.top;
      });
      return (
        !el.contains(document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2)) ||
        overlaps.length > 0
      );
    });
    assert.equal(covered, false);
    await page.screenshot({ path: new URL(width + '-paused.jpg', out).pathname, quality: 93 });
    await click('skip-playback');
    await get('end-turn').waitFor({ timeout: 6000 });
    assert.ok(await get('end-turn').isEnabled());
    assert.equal(await page.locator('.turn-info b').first().innerText(), '2');
    assert.equal(await skip.count(), 0);
    assert.deepEqual(faults, []);
    log.push({ width, height, round: 2, covered, faults });
    await writeFile(new URL('results.json', out), JSON.stringify(log, null, 2));
    console.log(width, 'paused computer action, skip and restore OK');
    await page.close();
  }
} finally {
  await browser.close();
}
