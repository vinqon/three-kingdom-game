import assert from 'node:assert/strict';
import { mkdir, writeFile } from 'node:fs/promises';
import { chromium } from 'playwright-core';
const url = process.argv[2] || 'http://127.0.0.1:4296/';
const out = new URL('../artifacts/map-mode/map-mode/', import.meta.url);
await mkdir(out, { recursive: true });
const browser = await chromium.launch({ channel: 'chrome', headless: true });
const results = [];
try {
  for (const [width, height] of [
    [1440, 900],
    [390, 844],
    [844, 390],
    [320, 568],
    [568, 320],
    [768, 1024],
  ]) {
    const p = await browser.newPage({
      viewport: { width, height },
      isMobile: width < 900,
      hasTouch: width < 900,
    });
    const errors = [];
    p.on('pageerror', (e) => errors.push(e.message));
    p.on('console', (m) => {
      if (m.type() === 'error') errors.push(m.text().slice(-220));
    });
    const test = (id) => p.getByTestId(id),
      click = (id) => test(id).click({ timeout: 18000 });
    const wait = (ms) => p.waitForTimeout(ms);
    const city = (id) => test('city-' + id);
    const count = async (id) => Number(await city(id).getAttribute('data-troops'));
    const snap = async (n) => {
      await wait(140);
      await p.screenshot({ path: new URL(width + '-' + n + '.jpg', out).pathname, quality: 94 });
    };
    const active = async (v) => assert.equal(await test('display-' + v).getAttribute('aria-pressed'), 'true');
    const stillMap = async () => {
      await active('map');
      assert.equal(await p.locator('.strategy-map').count(), 1);
      assert.equal(await p.locator('canvas').count(), 0);
    };
    const phase = (name) =>
      p.waitForSelector('[data-testid="action-banner"][data-phase="' + name + '"]', { timeout: 6000 });
    async function controls() {
      const failures = await p.locator('.topbar button:visible,.map-pause,.city-node').evaluateAll((items) =>
        items.flatMap((el) => {
          const r = el.getBoundingClientRect(),
            hit = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
          return r.x < 0 ||
            r.y < 0 ||
            r.right > innerWidth + 0.1 ||
            r.bottom > innerHeight + 0.1 ||
            !el.contains(hit)
            ? [el.getAttribute('data-testid')]
            : [];
        }),
      );
      assert.deepEqual(failures, []);
    }
    await p.goto(url, { waitUntil: 'domcontentloaded' });
    await click('demo');
    await wait(700);
    await stillMap();
    await test('map-preview').waitFor();
    await controls();
    assert.equal(await count('jiangling'), 7);
    assert.equal(await p.locator('.order-path .direction').count(), 1);
    await snap('preview');
    await click('confirm-action');
    await phase('move');
    await wait(524);
    await click('view-pause');
    await wait(70);
    await stillMap();
    assert.equal(await count('jiangling'), 1);
    assert.equal(await count('xiangyang'), 4);
    assert.equal(await city('xiangyang').getAttribute('data-owner'), 'wei');
    const token = () => p.locator('.moving-troop').evaluate((n) => getComputedStyle(n).transform);
    const position = await token();
    await snap('attack');
    assert.equal(await token(), position);
    assert.equal(await p.locator('.city-node[aria-disabled=true]').count(), 12);
    if (width === 1440 || width === 390) {
      await click('display-3d');
      await active('3d');
      await p.waitForFunction(() => document.querySelector('canvas')?.dataset.stage);
      await wait(560);
      assert.equal(await test('view-pause').innerText(), '继续');
      await snap('3d');
      await click('display-map');
      await stillMap();
      await wait(100);
      assert.equal(await token(), position);
      assert.equal(await count('jiangling'), 1);
    }
    await click('view-pause');
    await phase('resolve');
    await snap('captured');
    assert.equal(await count('jiangling'), 1);
    assert.equal(await count('xiangyang'), 2);
    assert.equal(await city('xiangyang').getAttribute('data-owner'), 'shu');
    assert.equal(await p.locator('[data-route="jiangling-xiangyang"].border-route').count(), 1);
    await test('map-last-action').waitFor();
    await snap('receipt');
    const log = () => p.locator('.war-log').innerText();
    const after = await log();
    assert.match(after, /攻占襄阳，留下2兵/);
    if (width === 1440 || width === 390) {
      await click('display-3d');
      await click('replay');
      await p.waitForFunction(() => !!document.querySelector('canvas')?.dataset.stage);
      await click('display-map');
      await phase('move');
      await stillMap();
      await test('replay').waitFor({ timeout: 5100 });
      assert.equal(await log(), after);
      assert.equal(await count('xiangyang'), 2);
      await click('end-turn');
      await phase('move');
      await click('view-pause');
      await wait(120);
      await snap('opponent');
      await click('skip-playback');
      await test('end-turn').waitFor({ timeout: 5500 });
      assert.equal(await p.locator('.turn-info b').first().innerText(), '2');
    }
    await click('restart-game');
    await click('start-game');
    await click('map-size-24');
    await click('confirm-faction');
    await stillMap();
    await wait(270);
    await controls();
    await snap('24');
    assert.equal(await p.locator('.city-node').count(), 24);
    await click('mode-transfer');
    await p.locator('.target-list button').first().click();
    const dest = await p.locator('.playback-target').getAttribute('data-city');
    const prior = await count(dest);
    const sent = Number(await test('troop-stepper').inputValue());
    if (width === 1440) {
      await click('display-3d');
      await click('display-map');
      assert.equal(Number(await test('troop-stepper').inputValue()), sent);
    }
    await click('confirm-action');
    await phase('move');
    await wait(620);
    await snap('transfer');
    assert.equal(await count('xuchang'), 1);
    assert.equal(await count(dest), prior);
    await phase('resolve');
    await snap('reinforced');
    assert.equal(await count(dest), prior + sent);
    await test('map-last-action').waitFor();
    assert.match(await log(), /调兵/);
    if (width === 1440) {
      await click('restart-game');
      await click('demo');
      await test('troop-stepper').focus();
      await p.keyboard.press('Home');
      assert.equal(await test('troop-stepper').inputValue(), '1');
      await click('confirm-action');
      await phase('resolve');
      await snap('held');
      assert.equal(await city('xiangyang').getAttribute('data-owner'), 'wei');
      assert.match(await test('action-banner').innerText(), /守住/);
      await test('replay').waitFor();
      await click('display-3d');
      await p.reload();
      await click('demo');
      await active('3d');
      await click('display-map');
      await p.reload();
      await click('demo');
      await stillMap();
    }
    assert.deepEqual(errors, []);
    results.push({ width, height, transfer: { dest, prior, sent }, errors });
    await writeFile(new URL('results.json', out), JSON.stringify(results, null, 2));
    console.log(width, height, 'OK');
    await p.close();
  }
} finally {
  await browser.close();
}
