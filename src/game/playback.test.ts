import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { attack, beginFactionTurn, transfer } from './actions.ts';
import {
  createActionPlayback,
  nextPlaybackPhase,
  mapViewState,
  playbackDelay,
  visibleStateForPlayback,
} from './playback.ts';
import { createLiteScenario } from './scenario.ts';

describe('action playback model', () => {
  it('describes a successful attack without changing either input state', () => {
    const before = beginFactionTurn(createLiteScenario('wei'));
    before.cities.xiangyang.troops = 6;
    before.cities.chaisang.troops = 2;
    const command = { originCityId: 'xiangyang', targetCityId: 'chaisang', troops: 5 };
    const after = attack(before, command).state;

    const playback = createActionPlayback(before, after, 'attack', command);

    assert.equal(playback.outcome, 'captured');
    assert.equal(playback.originName, '襄阳');
    assert.equal(playback.targetName, '柴桑');
    assert.equal(playback.afterTargetTroops, 3);
    assert.equal(before.cities.chaisang.owner, 'wu');
    assert.equal(after.cities.chaisang.owner, 'wei');
  });

  it('distinguishes transfer and held-attack outcomes', () => {
    const beforeTransfer = beginFactionTurn(createLiteScenario('wei'));
    const transferCommand = { originCityId: 'xuchang', targetCityId: 'wan', troops: 2 };
    const afterTransfer = transfer(beforeTransfer, transferCommand).state;
    assert.equal(
      createActionPlayback(beforeTransfer, afterTransfer, 'transfer', transferCommand).outcome,
      'transferred',
    );

    const beforeAttack = beginFactionTurn(createLiteScenario('wei'));
    const attackCommand = { originCityId: 'xiangyang', targetCityId: 'chaisang', troops: 1 };
    const afterAttack = attack(beforeAttack, attackCommand).state;
    assert.equal(createActionPlayback(beforeAttack, afterAttack, 'attack', attackCommand).outcome, 'held');
  });

  it('skips directly to resolve and exposes exact timing', () => {
    assert.equal(nextPlaybackPhase('announce', false), 'move');
    assert.equal(nextPlaybackPhase('move', false), 'resolve');
    assert.equal(nextPlaybackPhase('announce', true), 'resolve');
    assert.equal(nextPlaybackPhase('resolve', false), null);
    assert.equal(playbackDelay('ai', 'announce', false), 600);
    assert.equal(playbackDelay('ai', 'move', false), 800);
    assert.equal(playbackDelay('player', 'move', false), 450);
    assert.equal(playbackDelay('ai', 'move', true), 150);
  });

  it('normal and skipped playback expose the exact same final state and log', () => {
    const before = beginFactionTurn(createLiteScenario('wei'));
    before.cities.xiangyang.troops = 6;
    before.cities.chaisang.troops = 2;
    const command = { originCityId: 'xiangyang', targetCityId: 'chaisang', troops: 5 };
    const after = attack(before, command).state;

    assert.equal(visibleStateForPlayback(before, after, 'announce'), before);
    assert.equal(visibleStateForPlayback(before, after, 'move'), before);
    const normalFinal = visibleStateForPlayback(before, after, 'resolve');
    const skippedPhase = nextPlaybackPhase('announce', true);
    assert.equal(skippedPhase, 'resolve');
    const skippedFinal = visibleStateForPlayback(before, after, skippedPhase);

    assert.deepEqual(skippedFinal, normalFinal);
    assert.deepEqual(skippedFinal.log, after.log);
  });
});

describe('map troop updates', () => {
  for (const variant of ['transfer', 'captured', 'held'] as const) {
    it('shows the departure once and settles ' + variant + ' from actual troop totals', () => {
      const before = beginFactionTurn(createLiteScenario('shu', 24));
      const targetCityId = variant === 'transfer' ? 'yongan' : 'xiangyang';
      const mode = variant === 'transfer' ? 'transfer' : 'attack';
      before.cities.jiangling.troops = 7;
      before.cities[targetCityId].troops = 4;
      const cmd = { originCityId: 'jiangling', targetCityId, troops: variant === 'held' ? 1 : 6 };
      const snapshot = structuredClone(before);
      const after = (mode === 'transfer' ? transfer : attack)(before, cmd).state;
      const event = createActionPlayback(before, after, mode, cmd);
      assert.equal(event.outcome, variant === 'transfer' ? 'transferred' : variant);
      assert.equal(event.beforeOriginTroops, 7);
      assert.equal(event.afterOriginTroops, 7 - cmd.troops);
      assert.equal(mapViewState(before, event), before);
      const walking = { ...event, phase: 'move' as const };
      const frame = mapViewState(before, walking);
      assert.equal(frame.cities.jiangling.troops, 7 - cmd.troops);
      assert.equal(frame.cities[targetCityId], before.cities[targetCityId]);
      assert.equal(frame.actionsRemaining, before.actionsRemaining);
      assert.deepEqual(mapViewState(frame, walking), frame);
      const resolved = mapViewState(after, { ...event, phase: 'resolve' });
      assert.equal(resolved, after);
      assert.equal(
        resolved.cities[targetCityId].troops,
        variant === 'held' ? 3 : variant === 'captured' ? 2 : 10,
      );
      assert.equal(resolved.cities[targetCityId].owner, variant === 'held' ? 'wei' : 'shu');
      assert.deepEqual(before, snapshot);
    });
  }
});
