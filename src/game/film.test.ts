import { reserveStreet } from '../../public/world/streets.js';
import { plans } from '../../public/world/cities.js';
import { openingShot, watchPosition } from '../../public/world/forecourt.js';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { describe, it } from 'node:test';
import { beginFactionTurn, attack, transfer } from './actions.ts';
import { campaign } from './campaign.ts';
import { createLiteScenario } from './scenario.ts';
import { createActionPlayback } from './playback.ts';
import { company, blockingAt, exchangeAt, marchDepth } from '../../public/world/ensemble.js';
import { formations, castSeed, marchOffset, columnFrame } from '../../public/world/army.js';
import { trackingShot } from '../../public/world/scene.js';
import { soundMix } from '../../public/world/sound.js';
import { costume } from '../../public/world/costume.js';

describe('real-time film presentation', () => {
  it('keeps the gate, its watch and the opening camera in separate spaces', () => {
    const watch = Array.from({ length: 62 }, (_, i) => watchPosition(i));
    for (const [i, post] of watch.entries()) {
      assert.ok(post.z > 20 && post.z < 38.3);
      assert.ok(Math.abs(post.x) > 0.15 && Math.abs(post.x) < 9);
      for (const other of watch.slice(0, i)) assert.ok(Math.hypot(post.x - other.x, post.z - other.z) > 0.29);
    }
    for (const aspect of [320 / 640, 390 / 844, 1440 / 900, 1920 / 1080, 844 / 390]) {
      for (let tick = 0; tick < 250; tick++) {
        const shot = openingShot(aspect, tick * 0.5);
        const centre = Math.atan2(shot.x, shot.z - 18);
        const offset = Math.tan(shot.angle - centre) / (2 * aspect * Math.tan(Math.PI / 8));
        assert.ok(aspect < 1 ? Math.abs(offset) < 0.005 : offset > 0.17 && offset < 0.21);
        assert.ok(shot.z > 39 && shot.height > 0.8);
        for (const post of watch) {
          const depth = (shot.x - post.x) * Math.sin(shot.angle) + (shot.z - post.z) * Math.cos(shot.angle);
          assert.ok(depth > 5.8, 'foreground sentry too close to opening camera');
        }
      }
    }
  });
  it('holds spacing through both gates even with several thousand people', () => {
    const state = createLiteScenario('shu', 24);
    const a = state.cities.jiangling,
      b = state.cities.xiangyang;
    const length = Math.hypot(20, 140),
      angle = Math.atan2(-20, -140);
    for (const time of [0, 0.54, 1.8, 3.9, 6.1]) {
      for (const defend of [true, false]) {
        const laneDepth = new Float64Array(14).fill(-Infinity);
        for (let i = 0; i < 3500; i++) {
          const depth = marchDepth(i) + (defend ? 1 : -1) * marchOffset(i, time);
          const along = defend ? length - 1 + depth : 7 - depth;
          const frame = columnFrame(a, b, length, angle, along);
          const realDepth = (defend ? 1 : -1) * (frame.offset - (defend ? -1 : 7));
          assert.ok(realDepth - laneDepth[i % 14] > 0.19);
          laneDepth[i % 14] = realDepth;
          assert.ok(Math.abs(Math.sin(frame.angle - angle)) < 0.0001);
        }
      }
    }
  });
  it('leaves the entire departing street clear for a marching column in every city', () => {
    for (const plan of Object.values(plans)) {
      for (let i = 0; i < 4; i++) {
        const next = reserveStreet(plan, plan[5] + (i * Math.PI) / 2);
        const used = new Set();
        for (let j = 0; j < 1300; j++) {
          const spot = next();
          assert.ok(Math.abs(spot[i % 2]) > 2.32);
          used.add(spot.slice(0, 2).join('/'));
        }
        assert.equal(used.size, 1300);
      }
    }
  });
  it('loads both portrait levels and all uniforms have valid mesh attributes', async () => {
    const file = await readFile(new URL('../../public/assets/people/portrait.bin', import.meta.url));
    const reduced = await readFile(new URL('../../public/assets/people/mid.idx', import.meta.url));
    const n = file.readUInt32LE(0),
      count = file.readUInt32LE(4);
    assert.equal(file.length, 8 + n * 32 + count * 2);
    const portrait = {
      vertices: new Float32Array(file.buffer, file.byteOffset + 8, n * 8),
      indices: new Uint16Array(file.buffer, file.byteOffset + 8 + n * 32, count),
      mid: new Uint16Array(reduced.buffer, reduced.byteOffset, reduced.length / 2),
    };
    assert.ok(portrait.mid.length > 0 && portrait.mid.length < count);
    for (const face of [portrait.mid, portrait.indices]) assert.ok(face.every((i) => i < n));
    let size = 0;
    for (const level of [0, 1, 2]) {
      const geometry = costume(level, portrait);
      const points = geometry.attributes.position.count;
      for (const key of ['position', 'normal', 'color', 'ageDelta', 'uv', 'joint']) {
        assert.equal(geometry.attributes[key].count, points);
        assert.ok(geometry.attributes[key].array.every(Number.isFinite));
      }
      assert.ok(geometry.index.array.every((i) => i < points));
      assert.ok(geometry.index.count > size);
      size = geometry.index.count;
      geometry.dispose();
    }
  });
  it('keeps file identities deterministic when the front rank changes', () => {
    for (const [size, end] of [
      [600, 200],
      [400, 0],
      [850, 850],
      [720, 80],
      [100, 0],
    ]) {
      const cast = company(size, end, 27, end === 0);
      const initial = blockingAt(cast, 0, size);
      let last = new Map(initial.map((a) => [a.id, a]));
      assert.ok(initial.every((a) => a.depart === 0));
      for (let step = 1; step <= 260; step++) {
        const t = step / 260;
        const remaining = Math.round(size + (end - size) * t);
        const poses = blockingAt(cast, t, remaining);
        assert.equal(poses.length, remaining);
        assert.equal(new Set(poses.map((p) => p.id)).size, remaining);
        for (const pose of poses) {
          const old = last.get(pose.id);
          assert.ok(old, 'new identity appeared');
          assert.equal(pose.file, old.file);
          assert.ok(pose.depth >= 0 && pose.depth <= old.depth + 0.0001);
          assert.ok(pose.depart >= 0 && pose.depart <= 1);
        }
        last = new Map(poses.map((a) => [a.id, a]));
      }
      assert.deepEqual(blockingAt(cast, 0, size), initial);
      const left = Math.round((size + end) * 0.5);
      const half = blockingAt(cast, 0.5, left);
      blockingAt(cast, 0.84, Math.round(size + (end - size) * 0.84));
      assert.deepEqual(blockingAt(cast, 0.5, left), half);
    }
  });
  it('synchronizes motion on opposing sides while keeping the back ranks out of contact', () => {
    for (let i = 0; i < 24; i++) {
      let pairs = 0;
      for (let j = 0; j < 180; j++) {
        const a = exchangeAt(j / 60, i, false, 0, 1),
          b = exchangeAt(j / 60, i, true, 0, 1);
        assert.equal(a.advance * b.advance, 0);
        if (a.advance > 0.7 && b.brace > 0.62) pairs++;
        assert.equal(exchangeAt(j / 60, i, false, 3, 1).advance, 0);
        assert.equal(exchangeAt(j / 60, i, false, 0, 0).brace, 0);
      }
      assert.ok(pairs > 0);
    }
  });
  it('keeps face shapes and expressions registered to the same vertex indices', async () => {
    const dir = new URL('../../public/assets/people/', import.meta.url);
    const data = await readFile(new URL('expressions.bin', dir));
    const head = await readFile(new URL('portrait.bin', dir));
    const count = head.readUInt32LE(0);
    assert.equal(data.length, count * 3 * 2 * 5);
    const deltas = new Int16Array(data.buffer, data.byteOffset, count * 3 * 5);
    for (let profile = 0; profile < 5; profile++) {
      const range = deltas.subarray(profile * count * 3, (profile + 1) * count * 3);
      assert.ok(range.some((n) => Math.abs(n) > 50));
      assert.ok(range.every((n) => Math.abs(n) < 3000));
    }
  });
  it('uses the camera distance and phase for sound without overriding pause or hidden tabs', () => {
    const base = {
      distance: 1.1,
      weather: 'dusk',
      phase: '行军',
      paused: false,
      elapsed: 2.375,
      inTown: false,
      visible: true,
    };
    const near = soundMix(base);
    assert.equal(near.rain, 0);
    assert.ok(near.tread > soundMix({ ...base, distance: 64 }).tread);
    assert.ok(soundMix({ ...base, phase: '交战' }).crowd > near.crowd);
    assert.ok(soundMix({ ...base, weather: 'storm' }).rain > 0);
    assert.equal(soundMix({ ...base, paused: true }).level, 0);
    assert.equal(soundMix({ ...base, visible: false }).level, 0);
    assert.deepEqual(soundMix(base), near);
  });
  it('casts distinct, replayable leads in the opening attacks', () => {
    const state = createLiteScenario('wei', 24);
    const ids = new Set();
    for (const a of Object.values(state.cities))
      for (const key of a.adjacentCityIds) {
        if (state.cities[key].owner === a.owner) continue;
        const id = castSeed(a.id, key, a.owner, 1);
        assert.equal(castSeed(a.id, key, a.owner, 1), id);
        assert.notEqual(castSeed(a.id, key, a.owner, 2), id);
        assert.notEqual(castSeed(a.id, key, state.cities[key].owner, 1), id);
        ids.add(id);
      }
    assert.equal(ids.size, 14);
  });
  it('frames the formation at every stage and never singles out a face', () => {
    const before = campaign(beginFactionTurn(createLiteScenario('shu')), true);
    const cmd = { originCityId: 'jiangling', targetCityId: 'xiangyang', troops: 6 };
    const p = createActionPlayback(before, attack(before, cmd).state, 'attack', cmd);
    for (let tick = 0; tick <= 700; tick++) {
      const t = tick / 700;
      const f = formations(before, p, t);
      for (const mode of ['follow', 'close', 'director'])
        for (const aspect of [16 / 9, 390 / 844]) {
          const shot = trackingShot(f, t, mode, aspect);
          assert.ok(shot.distance >= 8);
          assert.ok(shot.distance > 0.48 / (0.83 * 0.085), 'person fills too much of the frame');
        }
      if (t < 0.54) assert.equal(f.count, 600);
    }
  });
  it('checks all adjacent moves and camera cuts for every configured city count', () => {
    for (const n of [12, 18, 24] as const) {
      const state = campaign(beginFactionTurn(createLiteScenario('wei', n)));
      for (const origin of Object.values(state.cities)) {
        state.turnFaction = origin.owner;
        for (const key of origin.adjacentCityIds) {
          const cmd = { originCityId: origin.id, targetCityId: key, troops: origin.troops - 1 };
          const friendly = state.cities[key].owner === origin.owner;
          const after = (friendly ? transfer : attack)(state, cmd).state;
          const event = createActionPlayback(state, after, friendly ? 'transfer' : 'attack', cmd);
          let units = Infinity;
          for (const t of [0, 0.17, 0.22, 0.265, 0.43, 0.54, 0.55, 0.6, 0.765, 0.86, 0.938, 0.98, 1]) {
            const f = formations(state, event, t);
            assert.ok(f.count + f.guard <= units && f.count >= 0 && f.guard >= 0);
            units = f.count + f.guard;
            for (const ratio of [390 / 844, 1440 / 900, 844 / 390])
              for (const mode of ['director', 'close', 'follow']) {
                const shot = trackingShot(f, t, mode, ratio);
                assert.ok(Object.values(shot).every(Number.isFinite));
                assert.ok(shot.distance > 0);
              }
          }
          assert.equal(units, after.cities[key].troops * 100);
        }
      }
    }
  });
  it('keeps the battle line in contact and frames the destination gate after capture', () => {
    const before = campaign(beginFactionTurn(createLiteScenario('shu')), true);
    const order = { originCityId: 'jiangling', targetCityId: 'xiangyang', troops: 6 };
    const event = createActionPlayback(before, attack(before, order).state, 'attack', order);
    for (const t of [0.54, 0.55, 0.6, 0.7, 0.8, 0.85]) {
      const frame = formations(before, event, t);
      assert.ok(Math.abs(frame.back - frame.front - 0.294) < 1e-6);
    }
    const end = formations(before, event, 1);
    const camera = trackingShot(end, 1, 'director', 16 / 9);
    assert.ok(Math.abs(end.front + camera.forward - (end.length - 17.65)) < 0.01);
    assert.equal(end.count, 200);
    assert.equal(end.guard, 0);
  });
});
