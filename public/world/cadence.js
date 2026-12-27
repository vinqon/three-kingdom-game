import { marchDepth } from './ensemble.js';
import { PACE } from './march.js';

export const WALK_CLOCK = 0.901;
export const PATROL_SPEED = 0.22;
const clamp = (x) => Math.min(1, Math.max(0, x));
const ease = (x) => {
  x = clamp(x);
  return x * x * (3 - 2 * x);
};
export const walkClock = (time, speed = PACE) => (time * WALK_CLOCK * speed) / PACE;

// The same endpoints are used to animate the actor and to choose the
// length of a walk cycle. No position or combat outcome is changed here.
export function movementPose(formation, actor, defend, clock) {
  if (!formation.attack) return null;
  const { travelTime: t, plan, entry, cols } = formation;
  const spreading = t < plan.march && t > plan.march - 22;
  const gathering = entry.arriving && plan.turn > 0 && t < plan.reunion + plan.turn;
  if (!spreading && !gathering) return null;
  const { marchSlot: slot, file, depth } = actor;
  const offset = ((slot % 14) - 6.5) * 0.278 + 0.038 * Math.sin(32.3 * slot);
  const across = (file - (cols - 1) * 0.5) * 0.305 - offset;
  const along = marchDepth(slot) - depth * 0.333;
  const sign = defend ? -1 : 1;
  if (spreading) {
    // During the 22-second change of formation each file has a different
    // distance to cover. The clock is linear through this movement.
    const elapsed = t - plan.march + 22;
    const forward = PACE + along / 22;
    const lateral = (sign * across) / 22;
    const ratio = Math.min(1.88, Math.hypot(forward, lateral) / PACE);
    const face = ease(elapsed / 1.3) * ease((22 - elapsed) / 1.4);
    return {
      turn: face * Math.atan2(lateral, forward),
      clock: walkClock(clock + elapsed * (ratio - 1)),
      amount: 1,
    };
  }

  // A short weight transfer precedes the first step and follows the last.
  // For a stationary person there is nothing to march against. Integrate
  // the smoothstep analytically so pause, rate changes and replay agree.
  const u = clamp((t - plan.reunion) / plan.turn);
  const stride = Math.hypot(along, across);
  const speed = (6 * u * (1 - u) * stride) / plan.turn;
  const stepAmount = ease(speed / (PACE * 0.65));
  const face = ease(u / 0.18) * ease((1 - u) / 0.21) * ease(stride / 0.31);
  const heading = Math.atan2(-across, -sign * along);
  const current = defend ? Math.PI * (1 - entry.turn) : 0;
  const diff = Math.atan2(Math.sin(heading - current), Math.cos(heading - current));
  const walkSeconds = Math.min(stride / PACE, plan.turn * 1.39);
  const remaining = (1 - u) * plan.turn;
  const at = clock + remaining - walkSeconds * (1 - entry.regroup);
  return { turn: diff * face, clock: walkClock(at), amount: stepAmount };
}
