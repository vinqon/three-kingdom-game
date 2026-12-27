import { forecast } from './campaign.ts';
import { FACTION_ORDER } from './scenario.ts';
import {
  GameRuleError,
  type ActionMode,
  type ActionResult,
  type CityState,
  type FactionId,
  type GameState,
  type GameLogEntry,
  type MoveCommand,
} from './types.ts';

const FACTION_NAMES: Record<FactionId, string> = {
  wei: '魏',
  shu: '蜀',
  wu: '吴',
};

function cloneState(state: GameState): GameState {
  return structuredClone(state);
}

function appendLog(
  state: GameState,
  message: string,
  faction: FactionId,
  type: GameLogEntry['type'],
): void {
  state.log.push({
    id: `log-${state.log.length + 1}`,
    message,
    faction,
    type,
  });
}

function cityOrThrow(state: GameState, cityId: string): CityState {
  const city = state.cities[cityId];
  if (!city) throw new GameRuleError('CITY_NOT_FOUND');
  return city;
}

export function reinforceFaction(state: GameState, faction: FactionId): GameState {
  const next = cloneState(state);
  let reinforced = 0;
  for (const city of Object.values(next.cities)) {
    if (city.owner !== faction) continue;
    const threshold = city.capitalOf ? 8 : 6;
    if (city.troops < threshold) {
      city.troops += 1;
      reinforced += 1;
    }
  }
  appendLog(next, `${FACTION_NAMES[faction]}回合开始：${reinforced}座城市自动增兵。`, faction, 'reinforce');
  return next;
}

export function beginFactionTurn(state: GameState): GameState {
  const next = reinforceFaction(state, state.turnFaction);
  next.actionsRemaining = 2;
  next.stratagemAttackAvailable = false;
  return next;
}

function troopTotal(cities: CityState[]): number {
  return cities.reduce((total, city) => total + city.troops, 0);
}

export function canDrawStratagem(state: GameState): boolean {
  if (state.status !== 'playing' || state.actionsRemaining < 1 || state.stratagemUsed?.[state.turnFaction]) return false;
  const owned = Object.values(state.cities).filter((city) => city.owner === state.turnFaction);
  return owned.length > 0 && (owned.length < 3 || troopTotal(owned) < 10);
}

export function canUseAction(state: GameState, mode: ActionMode): boolean {
  return state.status === 'playing' &&
    (state.actionsRemaining > 0 || (mode === 'attack' && state.stratagemAttackAvailable === true));
}

const STRATAGEMS = [
  { id: 'reinforcements', title: '天降援军' },
  { id: 'fire', title: '火烧连营' },
  { id: 'last-stand', title: '绝地反击' },
] as const;

export interface StratagemResult extends ActionResult {
  card: (typeof STRATAGEMS)[number];
  detail: string;
}

export function drawStratagem(state: GameState, selectedCityId?: string, random = Math.random): StratagemResult {
  if (!canDrawStratagem(state)) throw new GameRuleError('STRATAGEM_UNAVAILABLE');
  const next = cloneState(state);
  const faction = next.turnFaction;
  const owned = Object.values(next.cities).filter((city) => city.owner === faction);
  const frontline = new Set(owned.flatMap((city) => city.adjacentCityIds)
    .map((id) => next.cities[id]).filter((city) => city.owner !== faction));
  const isFrontline = (city: CityState) => city.adjacentCityIds.some((id) => frontline.has(next.cities[id]));
  const preferred = (city: CityState) => Number(city.capitalOf === faction) + Number(isFrontline(city));
  owned.sort((a, b) => preferred(b) - preferred(a) || a.troops - b.troops);
  const selected = selectedCityId ? next.cities[selectedCityId] : undefined;
  const home = selected?.owner === faction ? selected : owned[0];

  next.stratagemUsed = { ...next.stratagemUsed, [faction]: true };
  next.actionsRemaining = 0;
  next.stratagemAttackAvailable = false;
  let detail: string;
  const card = STRATAGEMS[Math.floor(random() * STRATAGEMS.length)];
  if (card.id === 'reinforcements') {
    home.troops += 5;
    detail = `${home.name}增加 5 兵。`;
  } else if (card.id === 'fire') {
    const enemies = [...frontline].filter((city) => city.troops > 1);
    const losses = (enemy: FactionId) => enemies.reduce(
      (total, city) => total + (city.owner === enemy ? Math.floor(city.troops / 2) : 0), 0,
    );
    const targetFaction = selected && frontline.has(selected) && losses(selected.owner) > 0
      ? selected.owner
      : [...new Set(enemies.map((city) => city.owner))].sort((a, b) => losses(b) - losses(a))[0];
    const changes = enemies.filter((city) => city.owner === targetFaction).map((city) => {
      const before = city.troops;
      city.troops = Math.ceil(before / 2);
      return `${city.name} ${before} → ${city.troops} 兵`;
    });
    if (changes.length === 0) {
      home.troops += 3;
      changes.push(`${home.name}增加 3 兵`);
    }
    next.stratagemAttackAvailable = true;
    detail = `${changes.join('、')}。本回合可额外进攻 1 次。`;
  } else {
    const bonus = Math.max(3, 15 - troopTotal(owned));
    const allocations = new Map<CityState, number>();
    for (let i = 0; i < bonus; i += 1) {
      const city = owned[i % owned.length];
      city.troops += 1;
      allocations.set(city, (allocations.get(city) ?? 0) + 1);
    }
    const changes = [...allocations].map(([city, troops]) => `${city.name} +${troops}`);
    detail = `共增加 ${bonus} 兵（${changes.join('、')}）。`;
  }
  const message = `${FACTION_NAMES[faction]}军启用「${card.title}」，${detail}`;
  appendLog(next, message, faction, 'stratagem');
  return { state: next, message, card, detail };
}

export function legalTargets(
  state: GameState,
  originCityId: string,
  mode: ActionMode,
): CityState[] {
  const origin = state.cities[originCityId];
  if (!origin || origin.owner !== state.turnFaction) return [];
  return origin.adjacentCityIds
    .map((cityId) => state.cities[cityId])
    .filter((target) =>
      mode === 'transfer' ? target.owner === origin.owner : target.owner !== origin.owner,
    );
}

function validateMove(
  state: GameState,
  command: MoveCommand,
  mode: ActionMode,
): { origin: CityState; target: CityState } {
  if (state.status !== 'playing') throw new GameRuleError('GAME_OVER');
  if (!canUseAction(state, mode)) throw new GameRuleError('NO_ACTIONS_REMAINING');
  const origin = cityOrThrow(state, command.originCityId);
  const target = cityOrThrow(state, command.targetCityId);
  if (origin.owner !== state.turnFaction) throw new GameRuleError('CITY_NOT_OWNED');
  if (!origin.adjacentCityIds.includes(target.id)) throw new GameRuleError('CITY_NOT_ADJACENT');
  if (!Number.isInteger(command.troops) || command.troops < 1) {
    throw new GameRuleError('INVALID_TROOP_COUNT');
  }
  if (origin.troops - command.troops < 1) throw new GameRuleError('MUST_LEAVE_ONE_TROOP');
  if (mode === 'transfer' && target.owner !== origin.owner) {
    throw new GameRuleError('TARGET_NOT_FRIENDLY');
  }
  if (mode === 'attack' && target.owner === origin.owner) {
    throw new GameRuleError('TARGET_NOT_ENEMY');
  }
  return { origin, target };
}

export function transfer(state: GameState, command: MoveCommand): ActionResult {
  const { origin, target } = validateMove(state, command, 'transfer');
  const next = cloneState(state);
  next.cities[origin.id].troops -= command.troops;
  next.cities[target.id].troops += command.troops;
  next.actionsRemaining -= 1;
  const message = `${origin.name}向${target.name}调兵${command.troops}。`;
  appendLog(next, message, origin.owner, 'transfer');
  return { state: evaluateStatus(next), message };
}

export function attack(state: GameState, command: MoveCommand): ActionResult {
  const { origin, target } = validateMove(state, command, 'attack');
  const next = cloneState(state);
  next.cities[origin.id].troops -= command.troops;

  let message: string;
  const { wins, remaining } = forecast(origin, target, command.troops);
  const a = next.cities[origin.id].garrison;
  const d = next.cities[target.id].garrison;
  if (a && d) {
    a.morale = wins ? Math.min(2, a.morale + 1) : 0;
    d.morale = wins ? 0 : Math.min(2, d.morale + 1);
    d.wall = Math.max(0, d.wall - 1);
  }
  if (wins) {
    next.cities[target.id].owner = origin.owner;
    next.cities[target.id].troops = remaining;
    message = `${origin.name}出兵${command.troops}，攻占${target.name}，留下${remaining}兵。`;
  } else {

    next.cities[target.id].troops = remaining;
    message = `${origin.name}出兵${command.troops}进攻${target.name}失败，守军剩${remaining}兵。`;
  }

  if (next.actionsRemaining > 0) next.actionsRemaining -= 1;
  else next.stratagemAttackAvailable = false;
  appendLog(next, message, origin.owner, 'attack');
  return { state: evaluateStatus(next), message };
}

export function evaluateStatus(state: GameState): GameState {
  const next = cloneState(state);
  for (const faction of FACTION_ORDER) {
    const enemyCapitals = Object.values(next.cities).filter(
      (city) => city.capitalOf && city.capitalOf !== faction,
    );
    if (enemyCapitals.length === 2 && enemyCapitals.every((city) => city.owner === faction)) {
      next.winner = faction;
      next.status = faction === next.playerFaction ? 'victory' : 'defeat';
      return next;
    }
  }

  if (!Object.values(next.cities).some((city) => city.owner === next.playerFaction)) {
    next.status = 'defeat';
  }
  return next;
}

function ownsCity(state: GameState, faction: FactionId): boolean {
  return Object.values(state.cities).some((city) => city.owner === faction);
}

export function endFactionTurn(state: GameState): GameState {
  let next = evaluateStatus(state);
  if (next.status !== 'playing') return next;

  const currentIndex = FACTION_ORDER.indexOf(next.turnFaction);
  let candidate = next.turnFaction;
  for (let offset = 1; offset <= FACTION_ORDER.length; offset += 1) {
    const faction = FACTION_ORDER[(currentIndex + offset) % FACTION_ORDER.length];
    if (faction === next.playerFaction || ownsCity(next, faction)) {
      candidate = faction;
      break;
    }
  }

  if (candidate === next.playerFaction) next.round += 1;
  next.turnFaction = candidate;
  next.actionsRemaining = 0;
  return beginFactionTurn(next);
}
