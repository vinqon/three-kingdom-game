import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import * as T from '../../public/vendor/three/three.module.min.js';
import { plans } from '../../public/world/cities.js';
import { spansFor, groundRise, deckRise, bridgeShot, crossings } from '../../public/world/crossings.js';
import { gradeBanks, riverBed } from '../../public/world/banks.js';
import { channel } from '../../public/world/land.js';
import { harborBasins } from '../../public/world/districts.js';
import { formations } from '../../public/world/army.js';
import { soundMix } from '../../public/world/sound.js';
import { moorings } from '../../public/world/ferries.js';
import { createLiteScenario } from './scenario.ts';
import { campaign } from './campaign.ts';
import { attack, transfer } from './actions.ts';
import { createActionPlayback } from './playback.ts';

describe('river crossings', () => {
  it('places the fixed deck over water and reaches the same height from either side', () => {
    const used = new Set();
    for (const size of [12, 18, 24] as const) {
      const { cities } = createLiteScenario('shu', size);
      const list = Object.values(cities);
      const basin = harborBasins(list, plans);
      let count = 0;
      for (const a of list)
        for (const id of a.adjacentCityIds) {
          if (a.id >= id) continue;
          const b = cities[id],
            dx = b.position.x - a.position.x,
            dz = b.position.y - a.position.y;
          const len = Math.hypot(dx, dz);
          const forward = spansFor(a.id, b.id, len, !!cities.shouchun);
          const back = spansFor(b.id, a.id, len, !!cities.shouchun);
          const pair = a.id + '/' + b.id;
          count += forward.length;
          for (const span of forward) {
            const [mid, half, rise] = span;
            used.add(pair + ' ' + mid);
            assert.ok(mid - half > 32 && mid + half < len - 32, pair);
            const x = a.position.x + (dx * mid) / len,
              z = a.position.y + (dz * mid) / len;
            assert.ok(channel(x, z) < 1.45 || basin(x, z) < -0.51, pair + ' missing water');
            assert.equal(deckRise(span, 0), rise);
            assert.equal(deckRise(span, -half), 0);
            assert.equal(deckRise(span, half), 0);
            for (let i = -100; i <= 100; i++) {
              const d = mid + (half * i) / 100;
              assert.ok(Math.abs(groundRise(forward, d) - groundRise(back, len - d)) < 1e-6, pair);
            }
          }
          // Sample the channels away from their irregular shallow edges.
          for (let d = 1; d < len; d += 0.35) {
            const x = a.position.x + (dx * d) / len,
              z = a.position.y + (dz * d) / len;
            const inRiver =
              channel(x, z) < 0 && !list.some((c) => Math.hypot(x - c.position.x, z - c.position.y) < 39);
            if (inRiver || basin(x, z) < -0.74)
              assert.ok(groundRise(forward, d) > 0, pair + ' river at ' + d);
          }
        }
      assert.equal(count, size === 24 ? 14 : 11);
      assert.equal(spansFor('hefei', 'lujiang', 194.55, !!cities.shouchun).length, size === 24 ? 1 : 0);
    }
    assert.equal(used.size, 24);
    assert.equal(Object.values(crossings).flat().length, used.size);
  });
  it('keeps every crossing shot on the bridge, advancing continuously and at the same count', () => {
    let roads = 0,
      cuts = 0;
    for (const size of [12, 18, 24] as const) {
      const base = campaign(createLiteScenario('wei', size));
      for (const a of Object.values(base.cities))
        for (const id of a.adjacentCityIds) {
          const before = structuredClone(base);
          before.cities[a.id].troops = 7;
          before.turnFaction = a.owner;
          before.actionsRemaining = 2;
          const hostile = before.cities[id].owner !== a.owner;
          const cmd = { originCityId: a.id, targetCityId: id, troops: 6 };
          const result = (hostile ? attack : transfer)(before, cmd);
          const play = createActionPlayback(before, result.state, hostile ? 'attack' : 'transfer', cmd);
          const first = formations(before, play, 0);
          if (!first.spans.length) continue;
          roads++;
          let last = first.front;
          const finish = hostile ? 0.54 : 0.88;
          for (let i = 0; i <= 400; i++) {
            const t = (finish * i) / 400;
            const f = formations(before, play, t);
            assert.ok(f.front >= last - 1e-6 && f.front - last < 5, a.id + ' to ' + id + ' at ' + t);
            assert.equal(f.count, 600);
            last = f.front;
          }
          assert.ok(Math.abs(last - (first.length - 29)) < 1e-6);
          if (!hostile) {
            const end = formations(before, play, 1);
            assert.ok(end.entry.clear > 3 && end.front >= end.entry.threshold + 3);
            assert.equal(end.count, 600);
          }
          if (!first.crossing) continue;
          cuts++;
          const { start, end } = first.crossing;
          for (let i = 0; i < 25; i++) {
            const t = start + ((end - start) * i) / 25;
            const current = formations(before, play, t);
            assert.equal(current.phase, '过桥');
            for (const portrait of [true, false]) {
              const shot = bridgeShot(current, t, portrait);
              assert.ok(shot && Object.values(shot).every(Number.isFinite));
              const rise = groundRise(current.spans, current.front + shot.forward);
              assert.ok(rise > 0);
              assert.ok(Math.abs(shot.y - rise - 0.345) < 1e-5);
              assert.ok(shot.side + Math.sin(shot.turn) * shot.distance * Math.cos(shot.pitch) > 2.5);
            }
          }
          assert.deepEqual(bridgeShot(first, 0, true), null);
        }
    }
    assert.equal(roads, 64);
    assert.equal(cuts, 64);
  });
  it('anchors the shore on the drawn mesh and preserves underwater vertices', () => {
    const g = new T.PlaneGeometry(4, 4, 2, 2);
    g.rotateX(-Math.PI / 2);
    g.translate(500, 0, 365);
    const pos = g.attributes.position;
    for (const [i, y] of [-1, 0, 0, 0, 27, 0.9, 0.4, 10, -2].entries()) pos.setY(i, y);
    gradeBanks(g);
    assert.equal(pos.getY(0), -1);
    assert.equal(pos.getY(8), -2);
    assert.ok(pos.getY(4) < 1.37);
    const bed = riverBed(g);
    assert.equal(bed.level(498, 363), -1);
    assert.equal(bed.level(499, 364), 0);
    assert.ok(Math.abs(bed.level(499.5, 364.5) - pos.getY(4) * 0.5) < 0.0001);
    bed.map.dispose();
    g.dispose();
  });
  it('keeps ferries off the road and makes sound follow the river shot', () => {
    for (const [x, z] of moorings) {
      assert.ok(channel(x, z) < 0);
      for (const size of [12, 18, 24] as const) {
        const { cities } = createLiteScenario('wei', size);
        for (const c of Object.values(cities)) {
          assert.ok(Math.hypot(c.position.x - x, c.position.y - z) > 39);
          for (const id of c.adjacentCityIds) {
            const d = cities[id].position;
            const dx = d.x - c.position.x,
              dz = d.y - c.position.y;
            const u = Math.max(
              0,
              Math.min(1, ((x - c.position.x) * dx + (z - c.position.y) * dz) / (dx * dx + dz * dz)),
            );
            assert.ok(Math.hypot(x - c.position.x - u * dx, z - c.position.y - u * dz) > 8);
          }
        }
      }
    }
    const input = {
      phase: '过桥',
      visible: true,
      elapsed: 7.7,
      weather: 'storm',
      inTown: false,
      distance: 6,
      paused: false,
      onBridge: true,
    };
    assert.ok(soundMix(input).current > soundMix({ ...input, distance: 65 }).current);
    assert.equal(soundMix({ ...input, onBridge: false }).current, 0);
    assert.equal(soundMix({ ...input, paused: true }).level, 0);
  });
});
