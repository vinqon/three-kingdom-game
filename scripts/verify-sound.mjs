// Monitor only the game's own output in the isolated test page.
// Never request a microphone or change the computer's sound settings.
import { chromium } from 'playwright-core';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const origin = process.argv[2] ?? 'http://127.0.0.1:4173/';
fs.mkdirSync('artifacts/acting-review', { recursive: true });
(async () => {
  const b = await chromium.launch({ channel: 'chrome', headless: true });
  try {
    const log = [];
    for (const [width, height] of [
      [1440, 900],
      [390, 844],
      [844, 390],
      [320, 640],
    ]) {
      const p = await b.newPage({
        viewport: { width, height },
        isMobile: width < 900,
        hasTouch: width < 900,
      });
      const errors = [];
      p.on('pageerror', (e) => errors.push(e.message));
      p.on('console', (m) => {
        if (m.type() === 'error') errors.push(m.text().slice(0, 300));
      });
      await p.addInitScript(() => {
        const connect = AudioNode.prototype.connect;
        AudioNode.prototype.connect = function (destination, ...params) {
          if (destination === this.context.destination) {
            const meter = (window.meter = this.context.createAnalyser());
            connect.call(this, meter);
            connect.call(meter, this.context.createMediaStreamDestination());
            return destination;
          }
          return connect.call(this, destination, ...params);
        };
      });
      const pick = (id) => p.getByTestId(id),
        click = async (id) => pick(id).click({ timeout: 6500 }),
        wait = (ms) => p.waitForTimeout(ms);
      const rms = async () =>
        p.evaluate(() => {
          const x = new Float32Array(window.meter.fftSize);
          window.meter.getFloatTimeDomainData(x);
          return Math.sqrt(x.reduce((s, v) => s + v * v, 0) / x.length);
        });
      const shot = (n) =>
        p.screenshot({ path: 'artifacts/acting-review/' + width + '-' + n + '.jpg', quality: 94 });
      const check = async () => {
        const r = await p.locator('button[data-testid="sound-toggle"]').evaluate((e) => {
          const r = e.getBoundingClientRect();
          return (
            r.left >= 0 &&
            r.right <= innerWidth &&
            r.top >= 0 &&
            r.bottom <= innerHeight &&
            e.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2))
          );
        });
        assert.ok(r);
      };
      await p.goto(origin);
      await p.waitForFunction(() => +document.querySelector('canvas')?.dataset.instances > 0, null, {
        timeout: 9000,
      });
      await check();
      assert.equal(await pick('sound-toggle').getAttribute('aria-pressed'), 'false');
      assert.equal(await p.evaluate(() => !!window.meter), false);
      await click('sound-toggle');
      await click('sky-storm');
      await wait(480);
      await shot('title');
      await p.waitForFunction(
        () => {
          if (!window.meter) return false;
          const data = new Float32Array(window.meter.fftSize);
          window.meter.getFloatTimeDomainData(data);
          return data.some((v) => Math.abs(v) > 0.0001);
        },
        null,
        { timeout: 5000 },
      );
      const home = await rms();
      assert.ok(home > 0.0001);
      await click('demo');
      await click('display-3d');
      await wait(700);
      await check();
      await shot('preview');
      await click('confirm-action');
      await p.waitForFunction(
        () => document.querySelector('[data-progress]')?.style.transform.split('(')[1]?.split(')')[0] > 0.241,
      );
      await click('view-pause');
      await wait(560);
      await shot('column');
      const paused = await rms();
      assert.ok(paused < 0.0002, 'paused ' + paused);
      const count = +(await p.locator('canvas').getAttribute('data-instances'));
      assert.ok(count >= 1000);
      await click('view-pause');
      await wait(340);
      const resumed = await rms();
      assert.ok(resumed > 0.0001);
      await click('view-skip');
      await pick('replay').waitFor();
      const before = await p.locator('.war-log').innerText();
      await click('replay');
      await wait(370);
      const replay = await rms();
      assert.ok(replay > 0.0001);
      await click('view-skip');
      await pick('replay').waitFor();
      assert.equal(await p.locator('.war-log').innerText(), before);
      await click('sound-toggle');
      await wait(380);
      assert.equal(await p.evaluate(() => window.meter.context.state), 'closed');
      await check();
      assert.deepEqual(errors, []);
      const result = { width, height, home, paused, resumed, replay, count, errors };
      log.push(result);
      console.log(JSON.stringify(result));
      await p.close();
    }
    fs.writeFileSync('artifacts/acting-review/audio-checks.json', JSON.stringify(log, null, 2));
  } finally {
    await b.close();
  }
})();
