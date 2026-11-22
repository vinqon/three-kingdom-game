import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as actions from './actions.ts';
import { runAiRoundUntilPlayer, type AiRoundEvent } from './ai-round.ts';
import { createLiteScenario } from './scenario.ts';
import type { FactionId } from './types.ts';

function weakPosition(faction: FactionId = 'shu') {
  const state = actions.beginFactionTurn(createLiteScenario('shu'));
  for (const city of Object.values(state.cities)) {
    if (city.owner === faction) city.troops = 2;
  }
  state.turnFaction = faction;
  return state;
}

test('uses live strict thresholds and requires a remaining regular action', () => {
  assert.equal(typeof actions.canDrawStratagem, 'function');
  const state = weakPosition();
  state.actionsRemaining = 0;
  assert.equal(actions.canDrawStratagem(state), false);
  state.stratagemAttackAvailable = true;
  assert.throws(() => actions.drawStratagem(state), /STRATAGEM_UNAVAILABLE/);
  state.stratagemAttackAvailable = false;
  state.actionsRemaining = 1;
  assert.equal(actions.canDrawStratagem(state), true);
  state.cities.chengdu.troops += 2;
  assert.equal(actions.canDrawStratagem(state), false);
  state.cities.yongan.owner = 'wu';
  state.cities.chengdu.troops += 2;
  assert.equal(actions.canDrawStratagem(state), false);
  const other = Object.values(state.cities).find((city) => city.owner === 'shu' && city.id !== 'chengdu')!;
  other.owner = 'wu';
  state.cities.chengdu.troops = 16;
  assert.equal(actions.canDrawStratagem(state), true);
  state.status = 'defeat';
  assert.equal(actions.canDrawStratagem(state), false);
});

test('reinforcements apply immediately to the selected city and can only be drawn once', () => {
  const state = weakPosition();
  const { state: next } = actions.drawStratagem(state, 'yongan', () => 0);
  assert.equal(next.cities.yongan.troops, 7);
  assert.equal(state.cities.yongan.troops, 2);
  assert.equal(next.actionsRemaining, 0);
  assert.equal(actions.canDrawStratagem(next), false);
  assert.equal(actions.canDrawStratagem(actions.beginFactionTurn(next)), false);
  assert.throws(() => actions.drawStratagem(next), /STRATAGEM_UNAVAILABLE/);
});

test('fire halves one enemy frontline and grants only one extra attack', () => {
  const state = weakPosition();
  const origin = state.cities.yongan;
  const target = state.cities.chaisang;
  origin.troops = 8;
  for (const city of Object.values(state.cities)) {
    if (city.id !== origin.id && city.owner === 'shu') city.owner = 'wei';
  }
  target.troops = 9;
  state.cities.jianye.troops = 12;
  const result = actions.drawStratagem(state, target.id, () => 0.5);
  assert.equal(result.state.cities.chaisang.troops, 5);
  assert.equal(result.state.cities.chaisang.owner, target.owner);
  assert.equal(result.state.cities.jianye.troops, 12);
  assert.equal(result.state.actionsRemaining, 0);
  assert.equal(result.state.stratagemAttackAvailable, true);
  assert.throws(() => actions.transfer(result.state, { originCityId: origin.id, targetCityId: target.id, troops: 6 }), /NO_ACTIONS_REMAINING/);
  const attack = actions.attack(result.state, { originCityId: origin.id, targetCityId: target.id, troops: 6 });
  assert.equal(attack.state.cities.chaisang.owner, 'shu');
  assert.equal(attack.state.stratagemAttackAvailable, false);
  assert.equal(actions.beginFactionTurn(result.state).stratagemAttackAvailable, false);
});

test('last stand reaches fifteen and still benefits a two-city faction already above fifteen', () => {
  const state = weakPosition();
  const total = (position: typeof state) => Object.values(position.cities)
    .filter((city) => city.owner === 'shu').reduce((sum, city) => sum + city.troops, 0);
  assert.equal(total(actions.drawStratagem(state, undefined, () => 0.9).state), 15);
  for (const city of Object.values(state.cities)) {
    if (city.owner === 'shu' && !['chengdu', 'yongan'].includes(city.id)) city.owner = 'wei';
  }
  state.cities.chengdu.troops = 20;
  assert.equal(total(actions.drawStratagem(state, undefined, () => 0.9).state), total(state) + 3);
});

test('a weak AI resolves its own stratagem and emits the result in the opponent turn', async () => {
  const state = weakPosition('wu');
  state.turnFaction = 'shu';
  for (const city of Object.values(state.cities)) {
    if (city.owner === 'wu' && city.id !== 'jianye') city.owner = 'wei';
  }
  const events: AiRoundEvent[] = [];
  const result = await runAiRoundUntilPlayer(state, (event) => { events.push(event); }, 'normal', () => 0);
  const draw = events.find((event) => event.type === 'stratagem' && event.faction === 'wu');
  assert.ok(draw);
  assert.match(draw.message, /天降援军/);
  assert.equal(result.stratagemUsed?.wu, true);
});
