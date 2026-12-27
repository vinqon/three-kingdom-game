// Exercise the public controls, then capture the canvas without the HTML
// overlay for the town gallery. UI snapshots are saved separately.
import { chromium } from 'playwright-core';
import { mkdir, writeFile } from 'node:fs/promises';
import assert from 'node:assert/strict';
import { sites } from '../public/world/sites.js';
const origin = process.argv[2] || 'http://127.0.0.1:4173/';
const output = new URL('../artifacts/town-review/', import.meta.url);
const folder = new URL('./views/', output);
const controls = new URL('./controls/', output);
await Promise.all([folder, controls].map((root) => mkdir(root, { recursive: true })));
const browser = await chromium.launch({ channel: 'chrome', headless: true });
const results = [];
try {
  for (const [width, height] of [
    [1440, 810],
    [390, 844],
    [844, 390],
    [320, 640],
  ]) {
    const all = width === 1440;
    const p = await browser.newPage({
      viewport: { width, height },
      isMobile: !all,
      hasTouch: !all,
      reducedMotion: 'reduce',
    });
    const errors = [];
    p.on('pageerror', (e) => errors.push(e.message));
    p.on('console', (m) => {
      if (m.type() === 'error') errors.push(m.text().slice(-480));
    });
    const btn = (id) => p.getByTestId(id),
      click = (id) => btn(id).click({ timeout: 6500 });
    const wait = (ms) => p.waitForTimeout(ms);
    const settle = () =>
      p.evaluate(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))));
    const card = () => p.locator('.command-panel').innerText();
    const grab = async (label) => {
      await settle();
      await p.screenshot({ path: new URL(width + '-' + label + '.jpg', controls).pathname, quality: 94 });
    };
    const shot = async (id, mode) => {
      const data = await p.locator('canvas').evaluate(
        (c) =>
          new Promise((resolve) =>
            requestAnimationFrame(() => {
              const target = document.createElement('canvas');
              target.width = c.width;
              target.height = c.height;
              const ctx = target.getContext('2d');
              ctx.drawImage(c, 0, 0);
              resolve(target.toDataURL('image/jpeg', 0.937).split(',')[1]);
            }),
          ),
      );
      const bytes = Buffer.from(data, 'base64');
      assert.ok(bytes.length > 24000, 'empty ' + id + ' ' + mode);
      await writeFile(new URL(mode + '-' + id + '.jpg', folder), bytes);
    };
    const check = async () => {
      await settle();
      const covered = await p.locator('.town-focus,.camera-tools button').evaluateAll((items) =>
        items
          .filter((e) => {
            const r = e.getBoundingClientRect();
            return (
              r.x < 0 ||
              r.y < 0 ||
              r.right > innerWidth + 0.1 ||
              r.bottom > innerHeight + 0.1 ||
              !e.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2)) ||
              e.scrollWidth > e.clientWidth + 1
            );
          })
          .map((el) => el.innerText),
      );
      assert.deepEqual(covered, []);
    };
    await p.goto(origin);
    await click('start-game');
    await click('map-size-24');
    await click('confirm-faction');
    await click('display-3d');
    await p.waitForSelector('[data-city]:visible');
    await wait(1100);
    const towns = await p
      .locator('[data-city]')
      .evaluateAll((items) => items.map((el) => [el.dataset.city, el.querySelector('strong').textContent]));
    assert.equal(towns.length, 24);
    const completed = [];
    for (const [id, name] of towns) {
      if (!all && !['chengdu', 'ye', 'jianye', 'luoyang', 'wan', 'chaisang'].includes(id)) continue;
      await click('view-overview');
      await settle();
      await click('city-' + id);
      await click('view-city');
      await settle();
      assert.equal(await p.locator('.panel-city-heading h2').innerText(), name);
      const start = await card();
      const label = await btn('view-landmark').innerText();
      assert.ok(label.includes(sites[id].name) && label.includes(name) && label.includes('看地标'), label);
      await check();
      if (id === 'chengdu') await grab('city');
      await click('view-landmark');
      await check();
      assert.equal(await p.locator('.world-map').getAttribute('data-view'), 'landmark');
      assert.match(await btn('view-landmark').innerText(), /看全城/);
      if (id === 'chengdu') await grab('site');
      await click('view-expand');
      await settle();
      if (all) await shot(id, 'landmark');
      else if (id === 'chengdu') await grab('expanded');
      await click('view-landmark');
      await settle();
      if (all) await shot(id, 'city');
      await click('view-street');
      await settle();
      if (all) await shot(id, 'street');
      await click('view-landmark');
      await settle();
      await click('view-expand');
      await settle();
      assert.equal(await card(), start);
      if (id === 'chengdu') {
        await click('view-tour');
        await p.waitForFunction(() => document.querySelector('canvas').dataset.shot === '城门');
        await p.keyboard.press('Escape');
        await btn('view-landmark').waitFor({ timeout: 5000 });
        await settle();
        assert.equal(await p.locator('.world-map').getAttribute('data-view'), 'landmark');
        assert.equal(await card(), start);
      }
      completed.push({ id, name, landmark: sites[id].name });
    }
    assert.deepEqual(errors, []);
    results.push({ width, height, towns: completed, errors });
    console.log(width, height, 'checked', completed.length);
    await p.close();
  }
  await writeFile(new URL('results.json', output), JSON.stringify(results, null, 2));
} finally {
  await browser.close();
}
