import { badgeRect } from '../../public/world/badges.js';
import { sunlight } from '../../public/world/sun.js';
import { movementPose, walkClock } from '../../public/world/cadence.js';
import { terrainPick, wheelStep, nearPlane } from '../../public/world/navigation.js';
import { surroundingRanges } from '../../public/world/backcountry.js';
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import * as T from '../../public/vendor/three/three.module.min.js';
import { horizonData } from '../../public/world/horizon.js';
import { cloudVolume } from '../../public/world/clouds.js';
import { guardianGeometry } from '../../public/world/guardians.js';
import { fieldSites } from '../../public/world/fields.js';
import { scatterPatch, bladeBundle, patchSide } from '../../public/world/meadow.js';
import { random } from '../../public/world/land.js';
import { sightLines } from '../../public/world/sight.js';
import { gaitAt, plantMarch, stanceStart, strideRate, soleHeight } from '../../public/world/gait.js';
import { PACE } from '../../public/world/march.js';

describe('landscape and moving camera', () => {
  it('tracks a boot through the handover as both soles support the body', () => {
    for (const id of [0, 3, 15, 72, 1088, 3870, 441, 762, 3467, 861, 135, 141, 1294, 62741, 99080, 888]) {
      for (const speed of [0.5, 1, 2, 5])
        for (const side of [0, 4]) {
          const rate = strideRate(id);
          let footprint = NaN;
          let shared = 0;
          for (let f = 0; f < 120; f++) {
            const phase = stanceStart + side * 0.125 + f / 120;
            const seconds = (phase + 60000 - id * 0.38196601125) / rate / 0.901 / speed;
            const at = seconds * speed * 0.901;
            const v = plantMarch(gaitAt(at, id, 1, 0), at, id, PACE / 0.901);
            const floor = (k: number) => soleHeight(v[k], v[k + 1], v[k + 2]) + v[11];
            const z =
              seconds * speed * PACE -
              0.00273 * (41 * Math.sin(v[side]) + 38 * Math.sin(v[side] + v[side + 1]));
            if (f === 0) footprint = z;
            if (f <= 66) {
              assert.ok(Math.abs(z - footprint) < 1e-5);
              assert.ok(Math.abs(floor(side)) < 0.001);
            }
            if (Math.max(floor(0), floor(4)) < 0.001) shared++;
            assert.ok(Math.abs(Math.min(floor(0), floor(4))) < 0.001);
            assert.ok(Math.max(floor(0), floor(4)) < 8);
          }
          assert.ok(shared >= 12 && shared <= 20);
        }
    }
  });
  it('keeps planted clumps reproducible, dry, off stone and inside their own cells', () => {
    for (const low of [true, false]) {
      const patch = (col: number) =>
        scatterPatch(
          col,
          3,
          low,
          (x: number) => (x < 1 ? -0.51 : 0),
          (x: number) => (x > 5 ? 1 : 0),
          () => 0.69,
        );
      const a = patch(0);
      patch(5);
      assert.deepEqual(patch(0), a);
      for (const buffer of [a.grass, a.rocks, a.rushes]) {
        assert.ok(buffer.length > 0 && buffer.length % 6 === 0);
        for (let k = 0; k < buffer.length; k += 6) {
          assert.ok(buffer[k] >= 1 && buffer[k] <= 5);
          assert.ok(buffer[k + 2] >= 3 * patchSide && buffer[k + 2] < 4 * patchSide);
          assert.ok(buffer[k + 3] > 0);
        }
      }
      for (const seed of [true, false]) {
        const geo = bladeBundle(low, seed);
        assert.equal(geo.attributes.position.count, geo.attributes.normal.count);
        assert.ok(geo.index.array.every((i: number) => i < geo.attributes.position.count));
        geo.dispose();
      }
    }
  });
  it('keeps crop plots out of the water, steep hills and reserved spaces', () => {
    const sample = (trial: (x: number, z: number) => number, free: (x: number, z: number) => boolean) =>
      fieldSites([], {}, trial, random, () => 0.66, free);
    assert.equal(
      sample(
        () => -1,
        () => true,
      ).length,
      0,
    );
    assert.equal(
      sample(
        () => 1,
        () => false,
      ).length,
      0,
    );
    assert.equal(
      sample(
        (x) => x,
        () => true,
      ).length,
      0,
    );
    const fields = sample(
      () => 0,
      (x) => x > 80,
    );
    assert.ok(fields.length > 50);
    assert.deepEqual(
      fields,
      sample(
        () => 0,
        (x) => x > 80,
      ),
    );
    for (const field of fields) {
      assert.equal(field.vertices.length, 4);
      for (const [x, z] of field.vertices) assert.ok(x > 80 && Number.isFinite(z));
    }
  });
  it('casts directional relief behind a ridge and preserves original heights', () => {
    const g = new T.PlaneGeometry(16, 16, 8, 8);
    g.rotateX(-Math.PI / 2);
    const pos = g.attributes.position;
    pos.setY(2 * 9 + 4, 15);
    const before = pos.array.slice();
    const texture = horizonData(g, new T.Vector3(0, 0.25, -1).normalize());
    const at = (row: number, col: number) => (texture.image.data[4 * (row * 9 + col)] / 255) * 96 - 8;
    assert.ok(at(4, 4) > 13 && at(0, 4) < 0 && at(4, 2) < 1);
    assert.deepEqual(pos.array, before);
    texture.dispose();
    g.dispose();
  });
  it('shares deterministic density while keeping GPU texture lifetimes separate', () => {
    const a = cloudVolume(),
      b = cloudVolume();
    assert.notEqual(a, b);
    assert.equal(a.image.data, b.image.data);
    assert.equal(a.image.data.length, a.image.width * a.image.height * a.image.depth);
    assert.ok(a.image.data.some((v: number) => v < 70) && a.image.data.some((v: number) => v > 170));
    assert.equal(a.wrapR, T.RepeatWrapping);
    a.dispose();
    b.dispose();
  });
  it('builds bounded, outward-facing sculpture meshes on both tiers', () => {
    for (const low of [true, false]) {
      const mesh = guardianGeometry(low);
      const points = mesh.attributes.position;
      mesh.computeBoundingBox();
      assert.ok(Math.abs(mesh.boundingBox.min.y) < 1e-5);
      assert.ok(mesh.boundingBox.max.y > 0.86 && mesh.boundingBox.max.y < 1);
      assert.ok(points.count > 2400 && points.count < 9500);
      assert.equal(points.count, mesh.attributes.color.count);
      assert.ok(mesh.attributes.normal.array.every(Number.isFinite));
      let sum = 0,
        count = 0;
      for (let i = 0; i < points.count; i++)
        if (points.getY(i) < 0.0001) {
          sum += mesh.attributes.normal.getY(i);
          count++;
        }
      assert.ok(sum / count < -0.7);
      mesh.dispose();
    }
  });
  it('raises automatic tracking only for a blocked sightline', () => {
    const clearance = sightLines(),
      at = { x: 0, y: 0.4, z: 0 };
    clearance.add(6, 7, 5, 0.9);
    assert.equal(clearance.elevation(at, 0, 15, 0.3), 0.3);
    clearance.add(0, 6, 7, 0.95);
    assert.ok(clearance.elevation(at, 0, 15, 0.3) > 0.7);
    assert.equal(clearance.elevation(at, Math.PI, 15, 0.3), 0.3);
    assert.equal(clearance.elevation(at, 0, 15, 1.25), 1.25);
  });
});

describe('wide view, placement and terrain controls', () => {
  it('keeps focus-relative scrolling smooth and consistent across frame rates', () => {
    for (const target of [8, 97, 1577]) {
      const wheel = (dt: number, n: number) => {
        let d = 490;
        for (let i = 0; i < n; i++) d = wheelStep(d, target, dt);
        return d;
      };
      assert.ok(Math.abs(wheel(0.01, 8) - wheel(0.02, 4)) < 1e-8);
      assert.equal(wheel(1 / 60, 25), target);
    }
    const eye = { x: 0, y: 100, z: 20 };
    const clear = { x: 0, y: -0.8, z: -0.6 };
    assert.ok(Math.abs(terrainPick(eye, clear, () => 20, 250) - 100) < 0.001);
    assert.equal(
      terrainPick(eye, clear, () => 20, 66),
      null,
    );
    assert.equal(
      terrainPick(eye, { ...clear, y: 0.1 }, () => 50, 250),
      null,
    );
    assert.ok(nearPlane(212, 195) > 4);
    assert.ok(nearPlane(212, 2.6) < 0.3);
  });
  it('keeps a crowded badge layer inside a narrow viewport without covering the controls', () => {
    const occupied = [{ left: 0, top: 239, right: 308, bottom: 278 }];
    for (let j = 0; j < 24; j++) {
      const r = badgeRect(95 + (j % 5) * 29, 78 + Math.floor(j / 5) * 19, 45, 20, 308, 278, occupied);
      assert.ok(r.left >= 0 && r.right <= 308 && r.top >= 0 && r.bottom <= 239);
      for (const prior of occupied)
        assert.ok(
          r.left >= prior.right || r.right <= prior.left || r.top >= prior.bottom || r.bottom <= prior.top,
        );
      occupied.push(r);
    }
  });
  it('stitches external ridges to every boundary sample without moving the original mesh', () => {
    const g = new T.PlaneGeometry(24, 18, 8, 6);
    g.rotateX(-Math.PI / 2);
    g.translate(500, 0, 365);
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) p.setY(i, Math.sin(i * 0.34));
    g.setAttribute('color', new T.Float32BufferAttribute(new Float32Array(p.count * 3).fill(0.46), 3));
    g.computeVertexNormals();
    const source = p.array.slice();
    for (const low of [false, true]) {
      const edges = surroundingRanges(
        g,
        low,
        () => 1,
        () => {},
      );
      for (const [k, mesh] of edges.entries()) {
        const n = mesh.attributes.position;
        const ids = [
          [0, 1, 8],
          [8, 9, 6],
          [62, -1, 8],
          [54, -9, 6],
        ][k];
        for (let j = 0; j <= ids[2]; j++) {
          const i = ids[0] + j * ids[1];
          assert.deepEqual([n.getX(j), n.getY(j), n.getZ(j)], [p.getX(i), p.getY(i), p.getZ(i)]);
        }
        assert.ok(mesh.attributes.normal.array.every(Number.isFinite));
        assert.ok(mesh.attributes.normal.getY(ids[2] + 3) > 0);
        mesh.dispose();
      }
    }
    assert.deepEqual(source, p.array);
    g.dispose();
  });
  it('reuses the strategic shadow until the lens leaves and comes back', () => {
    const light = new T.DirectionalLight(),
      dir = new T.Vector3(0.062, 0.231, -1).normalize();
    const frame = sunlight(light, dir, false, false),
      focus = new T.Vector3(60, 2, 90);
    frame(focus, 900);
    assert.ok(light.shadow.needsUpdate && !light.shadow.autoUpdate);
    light.shadow.needsUpdate = false;
    frame(focus, 940);
    assert.equal(light.shadow.needsUpdate, false);
    frame(focus, 20);
    assert.ok(light.shadow.autoUpdate && light.castShadow);
    assert.deepEqual(light.target.position, focus);
    frame(focus, 540);
    assert.ok(light.shadow.needsUpdate && !light.shadow.autoUpdate);
    light.dispose();
  });
  it('synchronizes steps with each actor while widening the column and returning to the avenue', () => {
    const formation = {
      attack: true,
      plan: { march: 80, reunion: 87.1, turn: 6 },
      cols: 20,
      entry: { arriving: false, regroup: 0, turn: 0 },
      travelTime: 65,
    };
    const a = { marchSlot: 40, file: 18, depth: 1 },
      b = { marchSlot: 0, file: 0, depth: 0 };
    const wide = movementPose(formation, a, false, 65);
    assert.notEqual(wide.turn, 0);
    assert.deepEqual(movementPose(formation, a, false, 65), wide);
    assert.ok(wide.clock > walkClock(65));
    assert.equal(movementPose({ ...formation, attack: false }, a, false, 65), null);
    formation.entry.arriving = true;
    formation.travelTime = 87.1;
    assert.equal(movementPose(formation, b, false, 87.1).amount, 0);
    formation.entry.regroup = 0.5;
    formation.travelTime += 3;
    for (const defend of [true, false]) {
      const mid = movementPose(formation, a, defend, 90.1);
      assert.ok(mid.amount > 0 && Number.isFinite(mid.clock) && Math.abs(mid.turn) <= Math.PI);
    }
    formation.travelTime = 93.1;
    assert.equal(movementPose(formation, b, false, 93.1), null);
  });
});
