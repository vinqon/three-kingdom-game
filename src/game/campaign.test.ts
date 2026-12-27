import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { campaign, forecast, UNIT_SIZE } from './campaign.ts';
import { createLiteScenario } from './scenario.ts';
import { attack, beginFactionTurn, transfer } from './actions.ts';
import { createActionPlayback } from './playback.ts';
import { runAiRoundUntilPlayer } from './ai-round.ts';
import { plans } from '../../public/world/cities.js';
import { formations } from '../../public/world/army.js';

const setup = () => campaign(beginFactionTurn(createLiteScenario('shu', 12, 'fair')), true);
const order = { originCityId: 'jiangling', targetCityId: 'xiangyang', troops: 6 };
describe('3D campaign', () => {
  it('provides an independent city plan for every scenario', () => {
    for (const count of [12, 18, 24] as const) {
      const state = campaign(createLiteScenario('wei', count));
      const layout = Object.keys(state.cities).map((id) => plans[id]);
      assert.ok(layout.every((v) => v?.length === 6));
      assert.equal(new Set(layout.map((v) => JSON.stringify(v))).size, count);
    }
  });
  it('plays a 600 against 400 capture with 100 left at home and 200 in the new city', () => {
    const before = setup(),
      after = attack(before, order).state;
    const p = createActionPlayback(before, after, 'attack', order);
    const start = formations(before, p, 0),
      finish = formations(before, p, 1);
    assert.equal(start.count, 600);
    assert.equal(start.guard, 400);
    assert.equal(finish.count, 200);
    assert.equal(finish.guard, 0);
    assert.equal(before.cities.jiangling.troops, 7);
    assert.equal(after.cities.jiangling.troops, 1);
    assert.equal(after.cities.xiangyang.owner, 'shu');
    assert.equal(after.cities.xiangyang.troops * UNIT_SIZE, finish.count);
    assert.equal(after.cities.xiangyang.garrison?.wall, 0);
    assert.equal(after.cities.jiangling.garrison?.morale, 1);
  });
  it('resolves terrain, fortifications, officer counter and morale including an underdog win', () => {
    const state = setup();
    const a = state.cities.jiangling,
      b = state.cities.xiangyang;
    const tie = forecast(a, b, 4);
    assert.equal(tie.terrainBonus, 1);
    assert.equal(tie.match, 1);
    assert.equal(tie.offense, 6);
    assert.equal(tie.defense, 6);
    assert.equal(tie.wins, false);
    const loss = attack(state, { ...order, troops: 4 }).state;
    assert.equal(loss.cities.xiangyang.garrison?.morale, 1);
    assert.equal(loss.cities.xiangyang.troops, 1);
    a.garrison!.morale = 2;
    const underdog = forecast(a, b, 3);
    assert.equal(underdog.wins, true);
    assert.equal(attack(state, { ...order, troops: 3 }).state.cities.xiangyang.troops, underdog.remaining);
    a.garrison!.role = b.garrison!.role;
    assert.equal(forecast(a, b, 3).wins, false);
  });
  it('never creates troops from bonuses and ends exactly on the preview for all legal sends', () => {
    for (const faction of ['wei', 'shu', 'wu'] as const) {
      const state = campaign(beginFactionTurn(createLiteScenario(faction, 24)));
      for (const a of Object.values(state.cities).filter((c) => c.owner === faction)) {
        for (const id of a.adjacentCityIds) {
          const b = state.cities[id];
          for (let troops = 1; troops < a.troops; troops++) {
            const cmd = { originCityId: a.id, targetCityId: id, troops };
            if (b.owner === faction) {
              const result = transfer(state, cmd).state;
              assert.equal(result.cities[id].troops, b.troops + troops);
              assert.deepEqual(result.cities[id].garrison, b.garrison);
            } else {
              const prediction = forecast(a, b, troops);
              const after = attack(state, cmd).state;
              assert.equal(after.cities[id].owner === faction, prediction.wins);
              assert.equal(after.cities[id].troops, prediction.remaining);
              assert.ok(
                prediction.remaining >= 1 && prediction.remaining <= (prediction.wins ? troops : b.troops),
              );
              const event = createActionPlayback(state, after, 'attack', cmd);
              const end = formations(state, event, 1);
              assert.equal(end.count + end.guard, prediction.remaining * UNIT_SIZE);
            }
          }
        }
      }
    }
  });
  it('replaying formations does not change the AI round', async () => {
    for (const level of ['normal', 'expert'] as const) {
      const state = setup();
      const silent = await runAiRoundUntilPlayer(
        state,
        () => {},
        level,
        () => 0.4,
      );
      const watched = await runAiRoundUntilPlayer(
        state,
        (e) => {
          if (e.type !== 'action') return;
          const p = createActionPlayback(e.beforeState, e.state, e.decision.mode, e.decision);
          for (const t of [0, 0.3, 0.5, 0.7, 1, 0, 0.4, 1]) formations(e.beforeState, p, t);
        },
        level,
        () => 0.4,
      );
      assert.deepEqual(silent, watched);
    }
  });
});
