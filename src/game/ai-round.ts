import { forecast } from './campaign.ts';
import { attack, canDrawStratagem, drawStratagem, endFactionTurn, transfer, type StratagemResult } from './actions.ts';
import { chooseAiActionForLevel, chooseStratagemAttack, type AiDecision, type AiLevel } from './ai.ts';
import type { FactionId, GameState } from './types.ts';

export interface AiTurnStartEvent {
  type: 'turn-start';
  faction: FactionId;
  beforeState: GameState;
  state: GameState;
  reinforcedCityIds: string[];
}

export interface AiActionEvent {
  type: 'action';
  faction: FactionId;
  beforeState: GameState;
  state: GameState;
  decision: AiDecision;
  message: string;
}

export interface AiStratagemEvent extends StratagemResult {
  type: 'stratagem';
  faction: FactionId;
  beforeState: GameState;
}

export type AiRoundEvent = AiTurnStartEvent | AiActionEvent | AiStratagemEvent;

export type AiRoundObserver = (event: AiRoundEvent) => void | Promise<void>;

function reinforcedCityIds(
  before: GameState,
  after: GameState,
  faction: FactionId,
): string[] {
  return Object.values(after.cities)
    .filter((city) =>
      city.owner === faction
      && city.troops === before.cities[city.id].troops + 1,
    )
    .map((city) => city.id)
    .sort();
}

export async function runAiRoundUntilPlayer(
  state: GameState,
  observer: AiRoundObserver = () => {},
  aiLevel: AiLevel = 'normal',
  random = Math.random,
): Promise<GameState> {
  let beforeTurn = state;
  let next = endFactionTurn(state);
  let factionGuard = 0;

  while (next.status === 'playing' && next.turnFaction !== next.playerFaction && factionGuard < 3) {
    const actingFaction = next.turnFaction;
    await observer({
      type: 'turn-start',
      faction: actingFaction,
      beforeState: beforeTurn,
      state: next,
      reinforcedCityIds: reinforcedCityIds(beforeTurn, next, actingFaction),
    });

    while (next.status === 'playing') {
      const decision = next.stratagemAttackAvailable
        ? chooseStratagemAttack(next)
        : next.actionsRemaining > 0 ? chooseAiActionForLevel(next, aiLevel) : undefined;
      const favorableAttack = decision?.mode === 'attack' &&
        forecast(next.cities[decision.originCityId], next.cities[decision.targetCityId], decision.troops).wins;
      if (!favorableAttack && canDrawStratagem(next)) {
        const beforeState = next;
        const result = drawStratagem(beforeState, undefined, random);
        next = result.state;
        await observer({ type: 'stratagem', faction: actingFaction, beforeState, ...result });
        continue;
      }
      if (!decision) break;
      const beforeState = next;
      const result = decision.mode === 'attack'
        ? attack(next, decision)
        : transfer(next, decision);
      next = result.state;
      await observer({
        type: 'action',
        faction: actingFaction,
        beforeState,
        state: next,
        decision,
        message: result.message,
      });
    }

    if (next.status === 'playing') {
      beforeTurn = next;
      next = endFactionTurn(next);
    }
    factionGuard += 1;
  }

  return next;
}
