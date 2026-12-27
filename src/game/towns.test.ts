import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { createLiteScenario } from './scenario.ts';
import { plans } from '../../public/world/cities.js';
import { courtFrame, courtLights, landmarkView, sites } from '../../public/world/sites.js';
import { lotsFor, outerLots, rearCourt } from '../../public/world/neighbours.js';
import { harborBasins } from '../../public/world/districts.js';
import { portalFor } from '../../public/world/portals.js';
import { roofProfile } from '../../public/world/landmarks.js';
import { townPoint, townTour, TOUR_SECONDS } from '../../public/world/streets.js';
import { columnFrame } from '../../public/world/army.js';

describe('distinct urban courtyards and camera paths', () => {
  it('gives all 24 cities individually placed halls, court lights and a visible gateway', () => {
    const cities = Object.values(createLiteScenario('wei', 24).cities);
    const names = new Set(),
      drawings = new Set(),
      gates = new Set();
    for (const c of cities) {
      const site = sites[c.id],
        plan = plans[c.id];
      const { x, z, s } = courtFrame(plan);
      names.add(site.name);
      drawings.add(JSON.stringify(site.halls));
      const gate = portalFor(c.id);
      gates.add(gate.crest);
      assert.ok(gate.poles > gate.width / 2 + 1.6);
      assert.ok(site.halls.length >= 3);
      for (const [i, [u, v, w, d, floors, base, kind]] of site.halls.entries()) {
        assert.ok(floors >= 1 && base > 0 && w > 0 && d > 0);
        assert.ok(x + (u + w * 0.5) * s < -2.35 && z + (v + d * 0.5) * s < -2.35, c.name + ' road');
        assert.ok(
          x + (u - w * 0.5) * s > -plan[0] + 1.5 && z + (v - d * 0.5) * s > -plan[1] + 1.5,
          c.name + ' wall',
        );
        for (const [a, b, width, depth] of site.halls.slice(0, i)) {
          // Xuchang has a raised gallery joining the two towers.
          if (c.id === 'xuchang' && kind === 'p' && base > 4) continue;
          assert.ok(
            Math.abs(u - a) >= (w + width) / 2 || Math.abs(v - b) >= (d + depth) / 2,
            c.name + ' roofs',
          );
        }
      }
      const lights = courtLights(c.id);
      assert.equal(lights.length, 4);
      assert.ok(lights.flat().every(Number.isFinite));
    }
    assert.equal(names.size, 24);
    assert.equal(drawings.size, 24);
    assert.equal(gates.size, 6);
  });
  it('keeps the housing plots off the main streets and out of one another', () => {
    for (const [id, plan] of Object.entries(plans)) {
      const lots = lotsFor(id, plan);
      assert.ok(lots.length >= 6);
      assert.deepEqual(lots, lotsFor(id, plan));
      for (const [i, o] of lots.entries()) {
        const w = o.angle ? o.b : o.a,
          d = o.angle ? o.a : o.b;
        assert.ok(Math.abs(o.x) - w / 2 > 2.3 && Math.abs(o.z) - d / 2 > 2.3, id + ' street');
        for (const q of lots.slice(0, i))
          assert.ok(
            Math.abs(o.x - q.x) >= (w + (q.angle ? q.b : q.a)) / 2 ||
              Math.abs(o.z - q.z) >= (d + (q.angle ? q.a : q.b)) / 2,
            id + ' plot ' + i,
          );
      }
    }
  });
  it('leaves the river basins dry at all outer houses, and clears the entire width of each march', () => {
    let directions = 0;
    for (const count of [12, 18, 24] as const) {
      const all = createLiteScenario('wei', count).cities,
        towns = Object.values(all);
      const water = harborBasins(towns, plans);
      for (const city of towns) {
        const { id } = city,
          plan = plans[id],
          r = plan[5];
        const [x, z] = rearCourt(id, plan);
        const homes = outerLots(id, plan).concat([{ x, z, a: 6.2, b: 6.2 }]);
        for (const p of homes) {
          for (let i = 0; i <= 8; i++)
            for (let j = 0; j <= 8; j++) {
              const site = townPoint(city, plan, p.x + (i / 8 - 0.5) * p.a, p.z + (j / 8 - 0.5) * p.b);
              assert.ok(water(site.x, site.z) >= -0.05, id + ' wet foundation');
            }
        }
        for (const next of city.adjacentCityIds) {
          const target = all[next];
          const dx = target.position.x - city.position.x,
            dz = target.position.y - city.position.y;
          const length = Math.hypot(dx, dz),
            bearing = Math.atan2(dx, dz);
          for (let k = 0; k <= 230; k++) {
            const frame = columnFrame(city, target, length, bearing, 12 + k * 0.1);
            for (let lane = -10; lane <= 10; lane++) {
              const u = frame.x - city.position.x + lane * 0.195 * frame.uz;
              const v = frame.z - city.position.y - lane * 0.195 * frame.ux;
              const px = u * Math.cos(r) - v * Math.sin(r),
                pz = u * Math.sin(r) + v * Math.cos(r);
              for (const o of homes) {
                if (Math.abs(o.x - px) < o.a / 2 + 0.08 && Math.abs(o.z - pz) < o.b / 2 + 0.08)
                  assert.fail(count + ' ' + id + ' to ' + next + ' at ' + k);
              }
            }
          }
          directions++;
        }
      }
    }
    assert.equal(directions, 156);
  });
  it('frames the new roof shapes throughout the landmark pass without touching game state', () => {
    const cities = Object.values(createLiteScenario('wu', 24).cities);
    const initial = structuredClone(cities);
    assert.equal(TOUR_SECONDS, 30);
    for (const octagonal of [false, true]) {
      const g = roofProfile(octagonal);
      assert.ok(g.attributes.position.count > 100);
      assert.ok(g.attributes.normal.array.every(Number.isFinite));
      g.dispose();
    }
    for (const c of cities)
      for (const ratio of [1440 / 900, 390 / 844, 844 / 390, 320 / 568]) {
        const plan = plans[c.id];
        for (let step = 0; step < 60; step++) {
          const t = step / 60,
            shot = landmarkView(c, plan, ratio, t);
          const fromTour = townTour(c, plan, 18 + 6 * t, ratio);
          assert.equal(shot.name, '地标');
          assert.ok(Math.abs(shot.distance - fromTour.distance) < 1e-6);
          assert.ok(shot.y + shot.distance * Math.sin(shot.pitch) > 4);
          const { x, z, s, h } = courtFrame(plan);
          for (const [u, v, w, d, levels, base, type] of sites[c.id].halls) {
            const p = townPoint(c, plan, x + s * u, z + s * v);
            const x1 = p.x - shot.x,
              z1 = p.z - shot.z;
            const away = x1 * Math.sin(shot.yaw) + z1 * Math.cos(shot.yaw);
            const horizontal = x1 * Math.cos(shot.yaw) - z1 * Math.sin(shot.yaw);
            for (const y of [
              0,
              base + levels * (type === 's' ? 4.62 : type === 't' ? 3.29 : type === 'p' ? 1.92 : 2.43) + 0.49,
            ]) {
              const rise = y * h + 0.182 - shot.y;
              const depth = shot.distance - away * Math.cos(shot.pitch) - rise * Math.sin(shot.pitch);
              const vertical = rise * Math.cos(shot.pitch) - away * Math.sin(shot.pitch);
              assert.ok(
                depth > 0 &&
                  Math.abs(horizontal) < depth * 0.414 * ratio &&
                  Math.abs(vertical) < depth * 0.414,
                c.name,
              );
            }
          }
        }
      }
    assert.deepEqual(cities, initial);
  });
});
