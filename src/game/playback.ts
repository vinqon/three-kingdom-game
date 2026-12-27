import type {
  ActionMode,
  ActionPlayback,
  GameState,
  MoveCommand,
  PlaybackPhase,
} from './types.ts';

export function createActionPlayback(
  before: GameState,
  after: GameState,
  mode: ActionMode,
  command: MoveCommand,
): ActionPlayback {
  const origin = before.cities[command.originCityId];
  const beforeTarget = before.cities[command.targetCityId];
  const afterTarget = after.cities[command.targetCityId];

  return {
    faction: origin.owner,
    mode,
    command: { ...command },
    phase: 'announce',
    originName: origin.name,
    beforeOriginTroops: origin.troops,
    afterOriginTroops: after.cities[origin.id].troops,
    targetName: beforeTarget.name,
    beforeTargetOwner: beforeTarget.owner,
    afterTargetOwner: afterTarget.owner,
    beforeTargetTroops: beforeTarget.troops,
    afterTargetTroops: afterTarget.troops,
    outcome: mode === 'transfer'
      ? 'transferred'
      : beforeTarget.owner !== afterTarget.owner
        ? 'captured'
        : 'held',
  };
}

export function nextPlaybackPhase(
  phase: PlaybackPhase,
  skip: boolean,
): PlaybackPhase | null {
  if (phase === 'resolve') return null;
  if (skip) return 'resolve';
  return phase === 'announce' ? 'move' : 'resolve';
}

export function playbackDelay(
  actor: 'player' | 'ai',
  phase: PlaybackPhase,
  reducedMotion: boolean,
): number {
  if (reducedMotion) return 150;
  if (actor === 'ai') return phase === 'announce' ? 600 : 800;
  return phase === 'announce' ? 300 : 450;
}

export function visibleStateForPlayback(
  before: GameState,
  after: GameState,
  phase: PlaybackPhase,
): GameState {
  return phase === 'resolve' ? after : before;
}

// A marching column has already left the origin. The target changes only
// at settlement. This is a display snapshot, never input to the rules.
export function mapViewState(state: GameState, action: ActionPlayback | null): GameState {
  if (!action || action.phase !== 'move') return state;
  const id = action.command.originCityId;
  return {
    ...state,
    cities: {
      ...state.cities,
      [id]: { ...state.cities[id], troops: action.afterOriginTroops },
    },
  };
}
