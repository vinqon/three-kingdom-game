// Review the real recordings from the local viewer, then load it from disk.
import { chromium } from 'playwright-core';
import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
const origin = process.argv[2] || 'http://127.0.0.1:4287/';
const b = await chromium.launch({ channel: 'chrome', headless: true });
const out = 'artifacts/landscape-review/viewer';
fs.mkdirSync(out, { recursive: true });

const records = [];
try {
  for (const [width, height] of [
    [1440, 900],
    [390, 844],
    [844, 390],
    [320, 568],
  ]) {
    const p = await b.newPage({ viewport: { width, height }, isMobile: width < 900, hasTouch: width < 900 });
    const errors = [];
    p.on('pageerror', (e) => errors.push(e.message));
    p.on('console', (msg) => {
      if (msg.type() === 'error') errors.push(msg.text().slice(0, 180));
    });
    p.on('response', (res) => {
      if (res.status() >= 400) errors.push(res.status() + ' ' + res.url());
    });
    const click = (sel) => p.locator(sel).click({ timeout: 5000 });
    const shot = async (key) => {
      await p.waitForTimeout(165);
      const issues = await p.evaluate(() => {
        const all = [...document.querySelectorAll('button,a.home')].filter(
          (x) => x.getBoundingClientRect().width > 0,
        );
        return [
          document.documentElement.scrollWidth - innerWidth,
          all
            .filter((el) => {
              const r = el.getBoundingClientRect();
              return r.x < 0 || r.right > innerWidth + 0.4 || el.scrollWidth > el.clientWidth + 1;
            })
            .map((el) => el.innerText),
        ];
      });
      await p.screenshot({ path: out + '/' + width + '-' + key + '.jpg', quality: 91, fullPage: true });
      assert.deepEqual(issues, [0, []], width + ' ' + key + ' ' + JSON.stringify(issues));
    };
    await p.goto(origin);
    await p.waitForFunction(() => document.querySelector('video').duration > 36, null, { timeout: 6000 });
    await p.waitForTimeout(460);
    await shot('film');
    await click('#battle .cover');
    await p.waitForFunction(() => document.getElementById('watch').currentTime > 0.14);
    if (await p.locator('#battle .cover').isVisible()) throw Error('poster not removed');
    await click('#chapters button:nth-child(3)');
    await p.waitForFunction(() => document.querySelector('#watch').currentTime > 9.3);
    await p.locator('#watch').evaluate((el) => el.pause());
    let position = await p.locator('#watch').evaluate((el) => el.currentTime);
    {
      for (const sky of ['storm', 'moon', 'dusk']) {
        await click('[data-sky=' + sky + ']');
        await p.waitForFunction(
          ({ sky, t }) => {
            const v = document.getElementById('watch');
            return (
              v.currentSrc.endsWith(sky + '.mp4') && v.readyState >= 2 && Math.abs(v.currentTime - t) < 0.15
            );
          },
          { sky, t: position },
          { timeout: 7000 },
        );
      }
    }
    await click('[data-pane=pace]');
    await shot('pace');
    await click('#pace .cover');
    await p.waitForFunction(() => document.getElementById('speed').currentTime > 0.12);
    await click('[data-pane=camera]');
    await shot('controls');
    {
      await click('#camera .cover');
      await p.waitForFunction(() => document.getElementById('controlsMovie').currentTime > 0.15);
    }
    await click('[data-pane=compare]');
    await shot('compare');
    await p.locator('#divider').focus();
    await p.keyboard.press('ArrowRight');
    assert.equal(await p.locator('#divider').inputValue(), '44');
    for (let i = 1; i <= 10; i++) {
      await click('#pairs button:nth-child(' + i + ')');
      await p.waitForFunction(
        () =>
          [document.getElementById('before'), document.getElementById('after')].every(
            (img) => img.naturalWidth && img.complete,
          ),
        null,
        { timeout: 4500 },
      );
    }
    await click('[data-pane=towns]');
    await shot('towns');
    const n = await p.locator('#choices button').count();
    assert.equal(n, 24);
    for (const view of ['city', 'landmark', 'street']) {
      await click('[data-view=' + view + ']');
      for (let k = 1; k <= 24; k += width === 1440 ? 1 : 11) {
        await click('#choices button:nth-child(' + k + ')');
        await p.locator('#townScene').evaluate((img) => img.decode());
      }
    }
    await click('[data-pane=battle]');
    if (width === 1440) {
      for (let i = 1; i <= 8; i++) {
        await click('#chapters button:nth-child(' + i + ')');
        await p.waitForTimeout(225);
        await p.waitForFunction(
          (index) =>
            document.querySelectorAll('#chapters button')[index - 1].getAttribute('aria-pressed') === 'true',
          i,
          { timeout: 4800 },
        );
      }
    }
    assert.deepEqual(errors, []);
    records.push({
      width,
      height,
      compared: 10,
      towns: n,
      decodedTownViews: width === 1440 ? 72 : 9,
      checkedAllChapters: width === 1440,
      errors,
    });
    console.log(width, 'review controls OK');
    await p.close();
  }
  {
    const p = await b.newPage();
    await p.goto('file://' + path.resolve('artifacts/landscape-review/index.html'));
    await p.waitForFunction(() => document.querySelector('video').duration > 36);
    await p.locator('[data-pane=towns]').click();
    await p.locator('#townScene').evaluate((img) => img.decode());
    console.log('offline file OK');
    await p.close();
    fs.writeFileSync('artifacts/landscape-review/review.json', JSON.stringify(records, null, 2));
  }
} finally {
  await b.close();
}
