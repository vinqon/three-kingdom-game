import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { plans } from '../../public/world/cities.js';
import {
  marketPlots,
  streetLife,
  streetCamera,
  billet,
  townTour,
  TOUR_SECONDS,
} from '../../public/world/streets.js';
import { formations, columnFrame } from '../../public/world/army.js';
import { harborBasins } from '../../public/world/districts.js';
import { createLiteScenario } from './scenario.ts';
import { campaign } from './campaign.ts';
import { attack, beginFactionTurn, transfer } from './actions.ts';
import { createActionPlayback } from './playback.ts';

describe('street-level camera and crowd', () => {
  it('lands in the clear section of the local market street in every city', () => {
    for (const city of Object.values(createLiteScenario('wei', 24).cities)) {
      const plan = plans[city.id],
        shot = streetCamera(city, plan);
      const eyeX = shot.x - city.position.x + Math.sin(shot.yaw) * Math.cos(shot.pitch) * shot.distance;
      const eyeZ = shot.z - city.position.y + Math.cos(shot.yaw) * Math.cos(shot.pitch) * shot.distance;
      const x = eyeX * Math.cos(plan[5]) - eyeZ * Math.sin(plan[5]);
      const z = eyeX * Math.sin(plan[5]) + eyeZ * Math.cos(plan[5]);
      assert.ok(Math.abs(x) < 1e-8, city.name);
      assert.ok(z > 10 && z < plan[1] - 2.4, city.name);
      assert.ok(shot.distance >= 8);
      assert.ok(shot.y + Math.sin(shot.pitch) * shot.distance >= 1.6);
      for (let n = 0; n < 62; n++) {
        const walkers = streetLife(city, plan, n * 0.45).filter((a) => a.step > 0);
        assert.equal(walkers.length, 17);
        for (const person of walkers) {
          const dx = person.x - city.position.x - eyeX,
            dz = person.z - city.position.y - eyeZ;
          assert.ok(Math.hypot(dx, dz) >= 3.9, city.id + ' walker too close to street camera');
        }
      }
      for (const aspect of [390 / 844, 844 / 390, 16 / 9]) {
        const stages = new Set();
        for (let i = 0; i <= TOUR_SECONDS * 10; i++) {
          const { name, ...key } = townTour(city, plan, i * 0.1, aspect);
          stages.add(name);
          assert.ok(Object.values(key).every(Number.isFinite));
          assert.ok(key.distance > 0);
        }
        assert.deepEqual([...stages], ['城门', '长街', '商铺', '地标', '全城']);
      }
    }
  });
  it('keeps residents independent of city strength, clears the street during marches and freezes poses on pause', () => {
    for (const city of Object.values(createLiteScenario('wei', 24).cities)) {
      const plan = plans[city.id],
        shops = marketPlots(city, plan);
      const snapshot = structuredClone(city);
      const residents = streetLife(city, plan, 3.3);
      assert.ok(residents.length > shops.length * 2);
      assert.deepEqual(residents, streetLife(city, plan, 3.3));
      assert.notDeepEqual(residents, streetLife(city, plan, 3.8));
      const vendors = streetLife(city, plan, 4.1, true);
      assert.equal(vendors.length, shops.length);
      assert.ok(vendors.every((a) => !a.step));
      assert.deepEqual(city, snapshot);
      const keys = new Set();
      for (let j = 0; j < 800; j++) {
        const [x, z] = billet(plan, j);
        assert.ok(Math.abs(x) > 2.46 || z < 1.6, city.name);
        keys.add(x.toFixed(3) + '/' + z.toFixed(3));
      }
      assert.equal(keys.size, 800);
    }
  });
  it('uses the same street heading for the camera and the leading rank in every direction', () => {
    let directions = 0;
    for (const n of [12, 18, 24] as const) {
      const state = campaign(beginFactionTurn(createLiteScenario('wei', n)));
      const cities = Object.values(state.cities);
      const harbor = harborBasins(cities, plans);
      for (const a of cities) {
        state.turnFaction = a.owner;
        a.troops = 8;
        for (const id of a.adjacentCityIds) {
          const b = state.cities[id];
          const cmd = { originCityId: a.id, targetCityId: b.id, troops: 6 };
          const friendly = a.owner === b.owner;
          const result = (friendly ? transfer : attack)(state, cmd);
          const event = createActionPlayback(state, result.state, friendly ? 'transfer' : 'attack', cmd);
          directions++;
          for (const t of [0.003, 0.023, 0.125, 0.171, 0.21, 0.264, 0.58, 0.675, 0.768, 0.92, 0.95, 1]) {
            const f = formations(state, event, t);
            const at = f.attack && event.outcome === 'held' && f.arrival > 0 ? f.back : f.front;
            const p = columnFrame(f.a, f.b, f.length, f.routeAngle, at, f.streetBlend);
            assert.ok(Math.hypot(p.x - f.x, p.z - f.z) < 0.0001, a.id + ' to ' + b.id);
            assert.equal(p.angle, f.angle);
            if (t >= 0.17 && t < 0.265) assert.ok(at > f.departure.extent && at < f.length - 29);
          }
          const dx = a.position.x - b.position.x,
            dz = a.position.y - b.position.y,
            len = Math.hypot(dx, dz);
          for (let r = 20; r < 39; r += 0.5)
            for (let side = -4.5; side <= 4.5; side += 0.5) {
              if (Math.abs(side) < 2.2) continue;
              const x = b.position.x + (dx * r + dz * side) / len;
              const z = b.position.y + (dz * r - dx * side) / len;
              assert.ok(harbor(x, z) > -0.3, a.id + ' to ' + b.id);
            }
        }
      }
    }
    assert.equal(directions, 156);
  });
});
