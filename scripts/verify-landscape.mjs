// Run with Chrome, playwright-core and the local static game server.
// All commands go through the normal UI. No setting of simulation time.
import assert from 'node:assert/strict';
import { mkdir, writeFile } from 'node:fs/promises';
import { chromium } from 'playwright-core';
const url = process.argv[2] || 'http://127.0.0.1:4173/';
const dir = new URL('../artifacts/landscape-review/landscape/', import.meta.url);
await mkdir(dir, { recursive: true });
const browser = await chromium.launch({ channel: 'chrome', headless: true });
const summary = [];
try {
  for (const [width, height] of [
    [1440, 900],
    [390, 844],
    [844, 390],
    [320, 568],
    [667, 375],
    [1024, 768],
    [1920, 1080],
  ]) {
    const touch = width < 900;
    const p = await browser.newPage({ viewport: { width, height }, hasTouch: touch, isMobile: touch });
    const errors = [];
    p.on('pageerror', (e) => errors.push(e.message));
    p.on('console', (msg) => {
      if (msg.type() === 'error') errors.push(msg.text().slice(-400));
    });
    const pick = (id) => p.getByTestId(id);
    const click = (id) => pick(id).click({ timeout: 7000 });
    const settle = async () =>
      p.evaluate(
        () =>
          new Promise((r) =>
            requestAnimationFrame(() => requestAnimationFrame(() => requestAnimationFrame(r))),
          ),
      );
    const capture = async (name) => {
      await settle();
      await p.screenshot({ path: new URL(width + '-' + name + '.jpg', dir).pathname, quality: 95 });
    };
    const state = async () => {
      await settle();
      return p.locator('canvas').evaluate((c) => ({
        camera: c.dataset.camera.split(',').map(Number),
        elapsed: +c.dataset.playhead,
        along: +c.dataset.distanceAlong,
        people: +c.dataset.instances,
        portrait: +c.dataset.portraits,
        stage: c.dataset.stage,
        footfalls: +c.dataset.footfalls,
        clumps: +c.dataset.ground,
        face: c.parentElement.dataset.view,
      }));
    };
    const readPixels = async () =>
      p.evaluate(async () => {
        // Make the copy during the browser's paint frame, before the
        // WebGL default buffer is cleared by the compositor.
        await new Promise(requestAnimationFrame);
        const view = document.querySelector('canvas');
        const scratch = document.createElement('canvas');
        const w = (scratch.width = 200),
          h = (scratch.height = 112);
        const c = scratch.getContext('2d', { willReadFrequently: true });
        c.drawImage(view, 0, 0, w, h);
        const pixels = c.getImageData(0, 0, w, h).data;
        let hash = 2166136261,
          bright = 0;
        for (let i = 0; i < pixels.length; i += 4) {
          for (let k = 0; k < 3; k++) hash = Math.imul(hash ^ pixels[i + k], 16777619);
          if (pixels[i] + pixels[i + 1] + pixels[i + 2] > 80) bright++;
        }
        return { hash: hash >>> 0, bright };
      });
    const checked = async () => {
      const issues = await p.evaluate(() => {
        const issues = [];
        const rects = [];
        for (const el of document.querySelectorAll(
          '.camera-tools button,.film-buttons button,.topbar .sound-toggle,.film-title,.continuous-hint,.turn-info span,.brand-lockup strong',
        )) {
          const r = el.getBoundingClientRect();
          if (!r.width || !r.height) continue;
          const label = el.dataset.testid || el.innerText;
          if (r.left < -0.01 || r.top < -0.01 || r.right > innerWidth + 0.01 || r.bottom > innerHeight + 0.01)
            issues.push('clipped ' + label);
          if (el.scrollWidth > el.clientWidth + 1 || el.scrollHeight > el.clientHeight + 1)
            issues.push('overflow ' + label);
          if (
            el.matches('button') &&
            !el.contains(document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2))
          )
            issues.push('blocked ' + label);
          for (const [other, text] of rects)
            if (
              r.left < other.right - 0.1 &&
              r.right > other.left + 0.1 &&
              r.top < other.bottom - 0.1 &&
              r.bottom > other.top + 0.1
            )
              issues.push('overlap ' + label + ' ' + text);
          rects.push([r, label]);
        }
        return issues;
      });
      assert.deepEqual(issues, [], width + ' ' + issues);
    };
    await p.goto(url);
    await p.waitForFunction(() => +document.querySelector('canvas')?.dataset.instances === 300);
    await p.waitForTimeout(850);
    assert.equal(+(await p.locator('canvas').getAttribute('data-portraits')), 0);
    await click('sky-storm');
    await click('demo');
    await click('display-3d');
    await p.waitForTimeout(950);
    const panel = p.locator('.command-panel');
    assert.ok(await panel.isVisible());
    await click('confirm-action');
    await p.waitForTimeout(560);
    await click('view-pause');
    await settle();
    assert.ok(!(await panel.isVisible()));
    const rc = await p.locator('canvas').boundingBox();
    assert.ok(rc.width >= width - 1);
    await checked();
    await capture('departure');
    const opening = await state();
    assert.equal(opening.portrait, 0);
    await click('view-next');
    await p.waitForTimeout(240);
    const road = await state();
    assert.ok(road.clumps > 0 && road.footfalls > 0, JSON.stringify(road));
    await capture('road');
    await click('view-next');
    await p.waitForTimeout(320);
    const bridge = await state();
    assert.equal(bridge.stage, '过桥');
    await capture('river');
    const frozen = [];
    for (const sky of ['storm', 'moon', 'dusk']) {
      if (sky !== 'storm') await click('view-weather');
      await p.waitForTimeout(170);
      const a = await readPixels();
      await p.waitForTimeout(270);
      const b = await readPixels();
      assert.ok(a.bright > 1200);
      assert.deepEqual(a, b, 'paused ' + sky + ' ' + width);
      frozen.push(a.hash);
      if (width === 1440) await capture(sky);
    }
    assert.equal(new Set(frozen).size, 3);
    const cities = [];
    for (const key of ['view-city', 'view-street']) {
      await click(key);
      const pose = await state();
      assert.equal(bridge.elapsed, pose.elapsed);
      assert.equal(pose.face, 'city');
      assert.equal(pose.clumps, 0);
      cities.push(pose.camera.slice(0, 3));
      await checked();
    }
    assert.notDeepEqual(cities[0], cities[1]);
    await click('view-overview');
    await settle();
    await capture('map');
    assert.equal((await state()).clumps, 0);
    await click('view-director');
    await settle();
    await click('view-next');
    await settle();
    await click('view-next');
    await settle();
    await click('view-pause');
    await p.waitForTimeout(1900);
    await click('view-pause');
    const battle = await state();
    assert.equal(battle.stage, '交战');
    await checked();
    await capture('contact');
    await click('view-next');
    await settle();
    await checked();
    await capture('enter');
    await click('view-skip');
    await pick('replay').waitFor({ timeout: 6000 });
    assert.ok(await panel.isVisible());
    assert.match(await p.locator('.war-log').innerText(), /攻占襄阳，留下2兵/);
    assert.deepEqual(errors, []);
    const entry = { width, height, opening, road, bridge, frozen, cities, battle, errors };
    summary.push(entry);
    console.log(width, height, 'OK', frozen, road.footfalls);
    await writeFile(new URL('results.json', dir), JSON.stringify(summary, null, 2));
    await p.close();
  }
} finally {
  await browser.close();
}
