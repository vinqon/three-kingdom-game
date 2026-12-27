import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { describe, it } from 'node:test';
import { wardrobe, styles, uniformSlot, leadFile, castUniforms } from '../../public/world/wardrobe.js';
import { company, blockingAt, exchangeAt } from '../../public/world/ensemble.js';
import { costume } from '../../public/world/costume.js';
import { actorOffset } from '../../public/world/army.js';
import { gaitAt, groundStance, soleHeight } from '../../public/world/gait.js';
import { beardRoots } from '../../public/world/groom.js';

describe('costumes, crowd spacing and grounded poses', () => {
  it('draws four distinct silhouettes at each distance without reusing a civilian buffer', async () => {
    const data = await readFile(new URL('../../public/assets/people/portrait.bin', import.meta.url));
    const middle = await readFile(new URL('../../public/assets/people/mid.idx', import.meta.url));
    const n = data.readUInt32LE(0);
    const portrait = {
      vertices: new Float32Array(data.buffer, data.byteOffset + 8, n * 8),
      indices: new Uint16Array(data.buffer, data.byteOffset + 8 + n * 32, data.readUInt32LE(4)),
      mid: new Uint16Array(middle.buffer, middle.byteOffset, middle.length / 2),
    };
    const anchors = beardRoots(portrait.vertices, portrait.indices);
    assert.ok(anchors.some((p) => p.lip) && anchors.some((p) => p.chin));
    const used = new Set();
    for (const level of [0, 1, 2]) {
      const sizes = new Set();
      for (const [i, name] of styles.entries()) {
        const slot = uniformSlot(i, level);
        assert.ok(slot < 3 || slot > 8);
        assert.ok(!used.has(slot));
        used.add(slot);
        const g = costume(level, portrait, -1, name);
        assert.equal(g.userData.costume, name);
        assert.equal(g.userData.detail, level);
        const attrs = g.attributes,
          total = attrs.position.count;
        for (const v of Object.values(attrs)) {
          assert.equal(v.count, total);
          assert.ok(v.array.every(Number.isFinite), name);
        }
        assert.ok(g.index.array.every((idx) => idx < total));
        sizes.add(total);
        let fibers = 0,
          mantle = 0;
        for (let k = 0; k < total; k++) {
          const mat = attrs.joint.getY(k);
          if (mat === 11) mantle++;
          if (mat !== 18) continue;
          const root = attrs.ageDelta.getW(k);
          assert.ok(root >= 0 && root < n && Number.isInteger(root));
          for (let j = 0; j < 3; j++)
            assert.ok(
              Math.abs(attrs.ageDelta.array[k * 4 + j] - portrait.vertices[root * 8 + 3 + j] * 0.0273) < 1e-6,
            );
          fibers++;
        }
        assert.equal(fibers > 0, name === 'mantle' && level > 0);
        assert.equal(mantle > 0, name === 'mantle');
        g.dispose();
      }
      assert.equal(sizes.size, 4);
    }
    assert.equal(used.size, 12);
  });
  it('keeps one lead per side and the same wardrobe as a file empties', () => {
    const rosters = [company(600, 200, 27, false), company(400, 0, 27, true)];
    const cast = castUniforms(rosters, 1318, 4760);
    assert.deepEqual(cast, castUniforms(rosters, 1318, 4760));
    for (const [side, roster] of rosters.entries()) {
      const cuts = cast[side];
      assert.equal(cuts[leadFile], 3);
      assert.equal(cuts.filter((s) => s === 3).length, 1);
      assert.equal(new Set(cuts).size, 4);
      const initial = blockingAt(roster, 0, roster.initial);
      assert.equal(new Set(initial.map((actor) => actor.id)).size, roster.initial);
      for (let tick = 0; tick <= 40; tick++) {
        const poses = blockingAt(roster, tick / 40, roster.initial - Math.round((roster.losses * tick) / 40));
        for (const pose of poses) assert.ok(Number.isInteger(cuts[pose.id]));
      }
      assert.deepEqual(cast, castUniforms(rosters, 1318, 4760));
    }
    assert.notEqual(cast[0][rosters[0].performers[26].id], cast[1][rosters[1].performers[26].id]);
    assert.notEqual(wardrobe(10, true), wardrobe(10));
  });
  it('gives each survivor one return slot and avoids coincident centres in the transition', () => {
    for (const [size, end, cols, defend] of [
      [600, 200, 27, 0],
      [400, 0, 27, 1],
      [2000, 800, 46, 0],
      [3500, 1800, 54, 1],
    ]) {
      const roster = company(size, end, cols, !!defend);
      for (const last of [false, true]) {
        const poses = blockingAt(roster, last ? 1 : 0, last ? end : size);
        assert.deepEqual(
          poses.map((o) => o.marchSlot).sort((a, b) => a - b),
          Array.from({ length: poses.length }, (_, i) => i),
        );
        for (let step = 0; step <= 24; step++) {
          const weight = step / 24,
            clock = 17.6 * (last ? 0.907 - weight * 0.047 : 0.495 + weight * 0.045);
          const buckets = new Map();
          for (const actor of poses) {
            const { along, sideways } = actorOffset(actor, cols, weight, clock, !!defend, false);
            const u = Math.floor(sideways * 6),
              v = Math.floor(along * 6);
            for (let a = u - 1; a <= u + 1; a++)
              for (let b = v - 1; b <= v + 1; b++) {
                const candidates = buckets.get(a * 5000 + b);
                if (candidates)
                  for (const [x, y] of candidates)
                    assert.ok(
                      Math.hypot(x - sideways, y - along) > 0.16,
                      size + ' slot ' + actor.id + ' at ' + step,
                    );
              }
            const key = u * 5000 + v;
            if (!buckets.has(key)) buckets.set(key, []);
            buckets.get(key).push([sideways, along]);
          }
        }
      }
    }
  });
  it('recomputes support height after shifting weight in the close shot', () => {
    for (const side of [false, true])
      for (const weight of [0.12, 0.55, 1]) {
        for (let i = 0; i < 300; i++) {
          const clock = 9.5 + i / 60,
            curves = gaitAt(clock, 207, 0.67, 0);
          const a = exchangeAt(clock, 26, side, 0, 1);
          groundStance(curves, 207, weight, a, clock);
          const floor =
            Math.min(
              soleHeight(curves[0], curves[1], curves[2]),
              soleHeight(curves[4], curves[5], curves[6]),
            ) + curves[11];
          assert.ok(Math.abs(floor) < 0.0001);
        }
      }
  });
});
