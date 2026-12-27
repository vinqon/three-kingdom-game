import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { createLiteScenario } from './scenario.ts';
import { campaign } from './campaign.ts';
import { attack, transfer } from './actions.ts';
import { createActionPlayback } from './playback.ts';
import { planOrder, sceneSeconds, sceneProgress, advanceMarch, PACE } from '../../public/world/march.js';
import { formations, walkPose, columnFrame } from '../../public/world/army.js';
import { gatePose, bannerPose } from '../../public/world/arrival.js';
import { gaitAt, plantMarch, soleHeight } from '../../public/world/gait.js';
import { trackingShot } from '../../public/world/scene.js';
import { MIN_VIEW, constrainDistance, rotates, mapDrag } from '../../public/world/navigation.js';
import { outerLots, rearCourt } from '../../public/world/neighbours.js';
import { plans } from '../../public/world/cities.js';

function* orders() {
  for (const n of [12, 18, 24] as const) {
    const original = campaign(createLiteScenario('wei', n));
    for (const a of Object.values(original.cities))
      for (const id of a.adjacentCityIds) {
        const attackMode = a.owner !== original.cities[id].owner;
        for (const troops of attackMode ? [1, 8] : [4]) {
          const before = structuredClone(original);
          before.turnFaction = a.owner;
          before.actionsRemaining = 2;
          before.cities[a.id].troops = 9;
          before.cities[id].troops = 3;
          const order = { originCityId: a.id, targetCityId: id, troops };
          const after = (attackMode ? attack : transfer)(before, order).state;
          const event = createActionPlayback(before, after, attackMode ? 'attack' : 'transfer', order);
          const plan = planOrder(before, event);
          yield {
            before,
            after,
            play: { ...event, plan },
            plan,
            name: n + ' ' + a.id + '/' + id + ' ' + event.outcome,
          };
        }
      }
  }
}
describe('walking speed, camera controls and settlement', () => {
  it('uses Ctrl for orbit and a bounded, height-sensitive default pan', () => {
    assert.equal(rotates({ pointerType: 'mouse', ctrlKey: false }, false), false);
    assert.equal(rotates({ pointerType: 'mouse', ctrlKey: true }, false), true);
    assert.equal(rotates({ pointerType: 'mouse', ctrlKey: false }, true), true);
    assert.equal(rotates({ pointerType: 'touch', ctrlKey: true }, true), false);
    const [a, b] = mapDrag(82, 108, 600, 15, 0.72);
    const [u, v] = mapDrag(82, 108, 600, 30, 0.72);
    assert.ok(a < 0 && b < 0);
    assert.equal(2 * a, u);
    assert.equal(2 * b, v);
    for (const aspect of [390 / 844, 1440 / 900, 844 / 390]) {
      assert.equal(constrainDistance(0.01, aspect), MIN_VIEW);
      assert.equal(constrainDistance(50, aspect), 50);
      assert.ok(Number.isFinite(constrainDistance(Infinity, aspect)));
    }
  });
  it('keeps a planted foot stationary as the body travels at either playback rate', () => {
    for (const speed of [0.5, 1, 2, 5])
      for (const id of [0, 3, 15, 72, 1088, 3870]) {
        const rate = ((0.96 + 0.083 * ((id * 0.31830989) % 1)) * 120) / 130;
        for (const side of [0, 4]) {
          let first = NaN;
          for (let i = 0; i < 45; i++) {
            const phase = (side === 0 ? 0.2 : 0.7) + i * 0.011;
            const time = (phase + 2000 - id * 0.38196601125) / rate / 0.901 / speed;
            const at = time * speed * 0.901;
            const v = plantMarch(gaitAt(at, id, 1, 0), at, id, PACE / 0.901);
            const ankle =
              time * speed * PACE - 0.00273 * (41 * Math.sin(v[side]) + 38 * Math.sin(v[side] + v[side + 1]));
            if (i === 0) first = ankle;
            assert.ok(Math.abs(ankle - first) < 1e-5);
            const low = Math.min(soleHeight(v[0], v[1], v[2]), soleHeight(v[4], v[5], v[6]));
            assert.ok(Math.abs(low + v[11]) < 0.0001);
          }
        }
      }
  });
  it('uses time cuts only in director mode and leaves continuous travel at walking pace', () => {
    let samples = 0;
    for (const { before, play, plan, name } of orders()) {
      const tick = (seconds) => formations(before, play, sceneProgress(plan, seconds));
      assert.ok(plan.clips.length >= 5);
      assert.equal(plan.clips[0].from, 0);
      assert.equal(plan.clips.at(-1).to, plan.end);
      assert.ok(Math.abs(sceneSeconds(plan, sceneProgress(plan, plan.firstPass)) - plan.firstPass) < 1e-6);
      const t = plan.march - (plan.meet - 32) / (2 * PACE);
      assert.ok(Math.abs(tick(t + 1).front - tick(t).front - PACE) < 1e-5, name);
      for (const c of plan.clips) {
        const m = 0.5 * (c.from + c.to);
        assert.equal(advanceMarch(plan, m, 0, false), m);
        assert.equal(advanceMarch(plan, m, 0.025, false), m + 0.025);
        assert.ok(Math.abs(advanceMarch(plan, m, 0.025, true) - m - 0.025) < 1e-5);
        const f = tick(m);
        for (const mode of ['follow', 'close', 'director'])
          for (const aspect of [390 / 844, 16 / 9]) {
            const shot = trackingShot(f, sceneProgress(plan, m), mode, aspect);
            assert.ok(shot.distance >= MIN_VIEW);
          }
      }
      const first = plan.clips[0],
        next = plan.clips[1];
      assert.ok(Math.abs(advanceMarch(plan, first.to - 0.01, 0.04, true) - next.from - 0.03) < 1e-5);
      assert.equal(advanceMarch(plan, 2, 0, false, true), next.from);
      assert.equal(advanceMarch(plan, 2, 0, false), 2);
      assert.ok(advanceMarch(plan, first.to, 0.04, false) < next.from);
      samples++;
    }
    assert.equal(samples, 194);
  });
  it('keeps both directions of gate turns at walking pace without crossing the houses', () => {
    for (const { before, play, plan, name } of orders()) {
      for (const from of [true, false]) {
        const town = before.cities[from ? play.command.originCityId : play.command.targetCityId];
        const spec = plans[town.id],
          r = spec[5];
        const [x, z] = rearCourt(town.id, spec);
        const plots = outerLots(town.id, spec).concat([{ x, z, a: 6.2, b: 6.2 }]);
        let prev = null;
        const start = from ? 0 : plan.reunion + plan.turn;
        const end = from ? Math.min(plan.march, 113) : plan.lastPass;
        for (let time = start; time <= end; time += 0.25) {
          const f = formations(before, play, sceneProgress(plan, time));
          const path = walkPose(f, !from && plan.held, 0);
          const pos = columnFrame(f.a, f.b, f.length, f.routeAngle, path.along, path.blend);
          if (prev) {
            const dx = pos.x - prev.x,
              dz = pos.z - prev.z;
            const speed = Math.hypot(dx, dz) / 0.25;
            assert.ok(speed <= 0.3 && speed > 0.18, name + ' speed ' + speed);
          }
          prev = pos;
          for (const lane of [-1.95, 0, 1.95]) {
            const dx = pos.x + lane * pos.uz - town.position.x,
              dz = pos.z - lane * pos.ux - town.position.y;
            const u = dx * Math.cos(r) - dz * Math.sin(r),
              v = dx * Math.sin(r) + dz * Math.cos(r);
            for (const lot of plots) {
              if (Math.abs(u - lot.x) < lot.a * 0.5 + 0.12 && Math.abs(v - lot.z) < lot.b * 0.5 + 0.12)
                assert.fail(name + ' blocked gate');
            }
          }
        }
      }
    }
  });
  it('keeps follow cameras above the main avenue at the start of every order', () => {
    let n = 0;
    for (const { before, play, plan } of orders()) {
      const f = formations(before, play, sceneProgress(plan, 0.2));
      for (const aspect of [390 / 844, 16 / 9]) {
        const shot = trackingShot(f, 0, 'follow', aspect);
        assert.ok(shot.pitch >= 0.84);
        assert.ok(Math.abs(shot.turn - Math.PI) < 0.1);
        const side = trackingShot(f, 0, 'close', aspect);
        assert.ok(side.pitch > 1);
        assert.ok(side.distance >= 8);
      }
      n++;
    }
    assert.equal(n, 194);
  });
  it('waits for the last rank, turns the returning side, and changes banners only on capture', () => {
    const outcomes = new Set();
    for (const { before, play, plan, name } of orders()) {
      outcomes.add(play.outcome);
      const state = structuredClone(before);
      const at = (seconds) => formations(before, play, sceneProgress(plan, seconds));
      const door = plan.gate.angle + Math.PI;
      for (const second of [plan.firstPass, plan.lastPass, plan.shut]) {
        const f = at(second);
        assert.ok(gatePose(f, door, false) > 0.999, name);
        assert.ok(gatePose(f, door + Math.PI / 2, false) === 0);
        assert.equal(f.entry.turn, plan.held ? 1 : 0);
      }
      const end = at(plan.end);
      assert.ok(end.entry.clear > 3);
      assert.equal(gatePose(end, door, false), 0);
      assert.equal(bannerPose(play, 0, play.beforeTargetOwner).owner, play.beforeTargetOwner);
      assert.equal(bannerPose(play, 1, play.beforeTargetOwner).owner, play.afterTargetOwner);
      assert.equal(bannerPose(play, 0.5, play.beforeTargetOwner).lift, play.outcome === 'captured' ? 0 : 1);
      assert.deepEqual(before, state);
    }
    assert.equal(outcomes.size, 3);
  });
});
