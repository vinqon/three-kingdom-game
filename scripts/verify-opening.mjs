// Browser review of the opening watch, including the desktop title width
// at which the last character used to wrap onto a second line.
import { chromium } from 'playwright-core';
import assert from 'node:assert/strict';
import { mkdir, writeFile } from 'node:fs/promises';
const dir = new URL('../artifacts/gate-review/', import.meta.url);
await mkdir(dir, { recursive: true });
const origin = process.argv[2] || 'http://127.0.0.1:4173/';
const results = [];
(async () => {
  const b = await chromium.launch({ channel: 'chrome', headless: true });
  try {
    for (const [width, height] of [
      [1600, 1000],
      [390, 844],
      [844, 390],
      [320, 640],
      [320, 568],
      [1920, 1080],
    ]) {
      const p = await b.newPage({
        viewport: { width, height },
        isMobile: width < 900,
        hasTouch: width < 900,
      });
      let errors = [];
      p.on('pageerror', (e) => errors.push(e.message));
      p.on('console', (m) => {
        if (m.type() === 'error') errors.push(m.text().slice(-750));
      });
      await p.goto(origin);
      await p.waitForTimeout(1600);
      for (let sky of ['dusk', 'storm', 'moon']) {
        await p.getByTestId('sky-' + sky).click();
        await p.waitForTimeout(570);
        const data = await p
          .locator('canvas')
          .evaluate((e) => [e.dataset.instances, e.dataset.portraits, e.dataset.residents]);
        if (width < height) {
          const card = await p.locator('.welcome-card').boundingBox();
          assert.ok(card.y > height * 0.465, 'title covers the gate plaque at ' + width + ' by ' + height);
        }
        const title = await p.locator('.welcome-card h1').evaluate((el) => {
          const rect = el.getBoundingClientRect();
          return {
            width: el.scrollWidth,
            height: rect.height,
            line: parseFloat(getComputedStyle(el).lineHeight),
            right: rect.left + el.scrollWidth,
          };
        });
        assert.ok(title.height < title.line * 1.15 && title.right <= width, JSON.stringify(title));
        assert.equal(errors.length, 0, errors.join(' '));
        assert.equal(+data[0], 300);
        assert.ok(+data[2] > 0);
        results.push({ width, height, sky, troops: +data[0], residents: +data[2], title, errors });
        for (let id of ['sound-toggle', 'demo', 'start-game', 'sky-' + sky])
          assert.ok(
            await p.getByTestId(id).evaluate((e) => {
              const r = e.getBoundingClientRect();
              return (
                r.left >= 0 &&
                r.right <= innerWidth &&
                r.top >= 0 &&
                r.bottom <= innerHeight &&
                e.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2))
              );
            }),
          );
        await p.screenshot({
          path: new URL('final-' + width + (height === 568 ? '-568' : '') + '-' + sky + '.jpg', dir).pathname,
          quality: 96,
        });
      }
      await p.close();
    }
    await writeFile(new URL('checks.json', dir), JSON.stringify(results, null, 2));
    console.log(results.length, 'opening views checked');
  } finally {
    await b.close();
  }
})();
