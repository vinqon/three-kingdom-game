// Run against the local preview with playwright-core and Google Chrome.
import { chromium } from 'playwright-core';
import { mkdir } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import assert from 'node:assert/strict';
const root = new URL('../artifacts/street-review/', import.meta.url);
const url = process.argv[2] || 'http://127.0.0.1:4173/';
await mkdir(new URL('cities/', root), { recursive: true });
const browser = await chromium.launch({ channel: 'chrome', headless: true });
try {
  for (const [width, height] of [
    [1440, 900],
    [390, 844],
    [844, 390],
    [320, 640],
  ]) {
    const page = await browser.newPage({
      viewport: { width, height },
      isMobile: width < 900,
      hasTouch: width < 900,
    });
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    page.on('console', (m) => {
      if (m.type() === 'error') errors.push(m.text().slice(0, 300));
    });
    const pick = (id) => page.getByTestId(id);
    const click = (id) => pick(id).click({ timeout: 6500 });
    const photo = async (name, clip) => {
      await page.waitForTimeout(220);
      await page.screenshot({ path: fileURLToPath(new URL(name + '.jpg', root)), quality: 93, clip });
    };
    await page.goto(url);
    await click('sky-moon');
    await click('start-game');
    await click('map-size-24');
    await click('confirm-faction');
    await click('display-3d');
    await page.waitForSelector('[data-city]:visible');
    await click('city-shouchun');
    await click('view-street');
    const snapshot = () => page.locator('.command-panel').innerText();
    const before = await snapshot();
    await page.waitForFunction(() => +document.querySelector('canvas').dataset.residents > 0);
    assert.equal(await page.locator('canvas').getAttribute('data-instances'), '400');
    await photo('street-' + width);
    const bounds = await page.locator('.camera-tools button').evaluateAll((els) =>
      els.map((n) => {
        const r = n.getBoundingClientRect();
        return [
          n.innerText,
          r.left,
          r.right,
          r.top,
          r.bottom,
          document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2) === n,
          n.scrollWidth <= n.clientWidth + 2,
        ];
      }),
    );
    assert.deepEqual(
      bounds.map(([label]) => label),
      ['全图', '观城', '街巷', '巡城', '城标', '月夜', '＋', '−', '沉浸', '全屏'],
    );
    assert.ok(
      bounds.every(([, l, r, t, b, hit, fit]) => l >= 0 && r <= width && t >= 0 && b <= height && hit && fit),
      JSON.stringify(bounds),
    );
    await click('view-tour');
    const camera = () => page.locator('canvas').getAttribute('data-shot');
    await photo('tour-' + width);
    assert.equal(await camera(), '城门');
    await page.mouse.move(width * 0.43, height * 0.63);
    await page.mouse.down();
    await page.mouse.move(width * 0.56, height * 0.54, { steps: 6 });
    await page.mouse.up();
    assert.equal(await camera(), '自由');
    await page.locator('canvas').click();
    await pick('view-tour').waitFor({ timeout: 4000 });
    assert.equal(await snapshot(), before);
    await click('view-tour');
    await page.waitForTimeout(225);
    await page.keyboard.press('Escape');
    await pick('view-tour').waitFor();
    assert.equal(await snapshot(), before);
    if (width === 1440) {
      await click('view-expand');
      const ids = await page
        .locator('[data-city]')
        .evaluateAll((els) => els.map((el) => [el.dataset.city, el.querySelector('strong').textContent]));
      assert.equal(ids.length, 24);
      for (const [id, name] of ids) {
        await click('view-overview');
        await page.waitForTimeout(125);
        await click('city-' + id);
        await click('view-street');
        await photo('cities/' + id, { x: 18, y: 58, width: 1404, height: 755 });
        assert.equal(await page.locator('.panel-city-heading h2').innerText(), name);
        assert.ok(Number(await page.locator('canvas').getAttribute('data-residents')) > 0, name);
      }
    }
    assert.deepEqual(errors, []);
    console.log(width, height, 'city walk, gesture takeover and controls passed');
    await page.close();
  }
} finally {
  await browser.close();
}
