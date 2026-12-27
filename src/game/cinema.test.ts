import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { describe, it } from 'node:test';
import { createLiteScenario } from './scenario.ts';
import { gaitAt, soleHeight } from '../../public/world/gait.js';
import { motionData } from '../../public/world/motion-data.js';
import { costume, profileAtlas } from '../../public/world/costume.js';
import { plans } from '../../public/world/cities.js';
import { harborBasins, townscape, harborPlacement } from '../../public/world/districts.js';
import { quarters } from '../../public/world/quarters.js';
import { lighting } from '../../public/world/weather.js';

describe('cinematic presentation', () => {
  it('keeps motion loops continuous, with at least one planted foot during walks', () => {
    assert.equal(motionData.length, 2);
    for (const curve of motionData) {
      assert.equal(curve.length, 64);
      assert.ok(curve.every((row) => row.length === 12 && row.every(Number.isFinite)));
      for (let c = 0; c < 11; c++) assert.ok(Math.abs(curve[0][c] - curve.at(-1)[c]) < 0.22);
    }
    for (const run of [0, 0.35, 1]) {
      let air = 0;
      for (let i = 0; i < 480; i++) {
        const t = i / 120;
        const v = gaitAt(t, 135, 1, run);
        assert.deepEqual(gaitAt(t, 135, 1, run), v);
        const foot = Math.min(soleHeight(v[0], v[1], v[2]), soleHeight(v[4], v[5], v[6])) + v[11];
        assert.ok(foot >= -0.001 && foot < 4);
        if (!run) assert.ok(Math.abs(foot) < 0.001);
        if (foot > 1) air++;
      }
      if (run === 1) assert.ok(air > 0);
    }
    assert.notDeepEqual(gaitAt(1, 13, 1, 0), gaitAt(1, 16, 1, 0));
  });
  it('retains each source vertex through both face meshes and all six profiles', async () => {
    const file = async (name) => readFile(new URL('../../public/assets/people/' + name, import.meta.url));
    const base = await file('portrait.bin'),
      mid = await file('mid.idx'),
      profiles = await file('profiles.bin');
    const n = base.readUInt32LE(0);
    const data = {
      vertices: new Float32Array(base.buffer, base.byteOffset + 8, n * 8),
      indices: new Uint16Array(base.buffer, base.byteOffset + 8 + n * 32, base.readUInt32LE(4)),
      mid: new Uint16Array(mid.buffer, mid.byteOffset, mid.length / 2),
    };
    assert.equal(profiles.length, n * 6 * 3 * 2);
    const texture = profileAtlas(new Int16Array(profiles.buffer, profiles.byteOffset, profiles.length / 2));
    for (let i = 0; i < 6; i++) {
      const slice = texture.image.data.subarray(n * 4 * i, n * 4 * (i + 1));
      assert.ok(slice.some((f) => Math.abs(f) > 0.01));
      assert.ok(slice.every((f) => Number.isFinite(f) && Math.abs(f) < 4));
    }
    for (const level of [1, 2]) {
      const g = costume(level, data);
      const ids = g.attributes.ageDelta;
      const actual = new Set();
      for (let j = 0; j < ids.count; j++) if (ids.getW(j) !== -1) actual.add(ids.getW(j));
      assert.deepEqual(actual, new Set(level === 1 ? data.mid : data.indices));
      g.dispose();
    }
    texture.dispose();
  });
  it('gives every city a unique district plan and keeps all building foundations dry', () => {
    assert.equal(new Set(Object.values(quarters).map((q) => JSON.stringify(q))).size, 24);
    for (const count of [12, 18, 24] as const) {
      const cities = Object.values(createLiteScenario('wei', count).cities);
      const water = harborBasins(cities, plans);
      for (const { id, position } of cities) {
        const [w, d, , , , angle] = plans[id],
          c = Math.cos(angle),
          s = Math.sin(angle);
        const [site, , corners] = townscape[id];
        assert.equal(corners.length, 4);
        assert.equal(quarters[id].length, 4);
        const depth = (u, v) => water(position.x + u * c + v * s, position.y - u * s + v * c);
        for (let x = -w; x <= w; x++) for (let z = -d; z <= d; z++) assert.ok(depth(x, z) >= 0, id);
        for (const side of site === 'lake' ? [-1, 1] : site === 'river' ? [1] : []) {
          const [u, v] = harborPlacement(id, side, w, d);
          assert.ok(depth(u, v) < -0.55, id);
        }
      }
    }
  });
  it('keeps night and rain independent of battle resolution', () => {
    assert.deepEqual(Object.keys(lighting), ['dusk', 'storm', 'moon']);
    assert.deepEqual(
      Object.values(lighting).map((w) => w.rain),
      [0, 1, 0],
    );
    for (const preset of Object.values(lighting)) {
      assert.ok(preset.ambient > 0 && preset.haze > 0);
      assert.ok(!('troops' in preset) && !('battle' in preset));
    }
  });
});
