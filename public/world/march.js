import { strideTrack } from './stride.js';
import { plans } from './cities.js';
import { spansFor } from './crossings.js';
import { gateFrame } from './arrival.js';
import { marchDepth } from './ensemble.js';
import { UNIT_SIZE } from '../game/campaign.js';

// The map's 0.48-unit human is 1.76 m tall. All columns travel just under
// one metre per second. Speed controls scale time, never the stride length.
export const PACE = 0.265;
const unit = (x) => Math.min(1, Math.max(0, x));
const mix = (a, b, t) => a + (b - a) * t;
export function planOrder(state, play) {
  const a = state.cities[play.command.originCityId],
    b = state.cities[play.command.targetCityId];
  const dx = b.position.x - a.position.x,
    dz = b.position.y - a.position.y;
  const length = Math.hypot(dx, dz),
    angle = Math.atan2(dx, dz);
  const departure = gateFrame(plans[a.id], angle);
  const gate = gateFrame(plans[b.id], angle);
  const attack = play.mode === 'attack',
    held = play.outcome === 'held';
  const first = departure.extent - 0.92,
    meet = length - 29;
  const threshold = length - gate.extent;
  const roadEnd = attack ? 0.54 : 0.88,
    split = attack ? 0.86 : 0.88;
  const spans = spansFor(a.id, b.id, length, !!state.cities.shouchun);
  const outbound = strideTrack(a, b, 32);
  const homeward = strideTrack(b, a, 28.706);
  const march = (meet - first + outbound.extra) / PACE;
  const fight = attack ? 7.1 : 0;
  const reunion = march + fight;
  const survivors = (attack ? play.afterTargetTroops : play.command.troops) * UNIT_SIZE;
  const depth = marchDepth(Math.max(0, survivors - 1));
  const push = attack ? (held ? -1 : 1) * Math.min(1, survivors / 300) * 2 : 0;
  const start = meet + push + (held ? 0.294 : 0);
  const inbound = strideTrack(b, a, length - start);
  const turn = attack ? Math.max(6, depth * 0.67) : 0;
  const firstPass =
    reunion +
    turn +
    Math.max(0, threshold - start + inbound.extra - (held ? Math.min(depth, threshold - start - 1) : 0)) /
      PACE;
  const lastPass = reunion + turn + (threshold - start + inbound.extra + (held ? 0 : depth)) / PACE;
  const shut = lastPass + 3.24 / PACE;
  const end = shut + 3.5;
  const crossingPoints = spans
    .map((span) => {
      const at = span[0] + 1.59,
        mid = (at - first + outbound.extra) / PACE;
      const start = ((mid - 2.1) / march) * roadEnd,
        finish = ((mid + 2.1) / march) * roadEnd;
      return { span, at, mid, start, end: finish };
    })
    .filter((c) => c.mid > 9 && c.mid < march - 9);
  const crossing =
    crossingPoints.slice().sort((a, b) => Math.abs(a.at - length / 2) - Math.abs(b.at - length / 2))[0] ??
    null;
  // Edits are explicit cuts between wide camera angles. Each window plays
  // the same real-time simulation as continuous follow mode. No speed ramps.
  const clips = [];
  function add(name, from, to) {
    from = Math.max(0, from);
    to = Math.min(end, to);
    const prev = clips.at(-1);
    if (prev && prev.to >= from) from = prev.to;
    if (to > from + 0.01) clips.push({ name, from, to });
  }
  add('出城', 0, 5.8);
  const mid = crossing?.mid ?? march * 0.46;
  const flank = mid * 0.56;
  if (flank > 9 && flank < mid - 5) add('沿途', flank - 1.65, flank + 1.65);
  add(crossing ? '过桥' : '行军', mid - 2.1, mid + 2.1);
  if (attack) add('列阵', march - 2.7, march);
  if (attack) add('交战', march, reunion);
  if (held) add('转身', reunion, reunion + turn);
  add(held ? '归城' : '入城', firstPass - 2.7, firstPass + 3.4);
  add('队尾', lastPass - 0.93, lastPass + 1.51);
  add(attack && !held ? '易帜' : '城门', shut - 0.25, end);
  return {
    length,
    angle,
    departure,
    gate,
    first,
    meet,
    threshold,
    roadEnd,
    split,
    spans,
    march,
    fight,
    reunion,
    outbound,
    homeward,
    inbound,
    survivors,
    depth,
    start,
    turn,
    firstPass,
    lastPass,
    shut,
    end,
    crossing,
    clips,
    held,
    attack,
  };
}

export function sceneProgress(plan, seconds) {
  if (seconds >= plan.end) return 1;
  if (seconds < plan.march) return plan.roadEnd * unit(seconds / plan.march);
  if (seconds < plan.reunion) return mix(plan.roadEnd, plan.split, (seconds - plan.march) / plan.fight);
  return mix(plan.split, 1, unit((seconds - plan.reunion) / (plan.end - plan.reunion)));
}
export function sceneSeconds(plan, t) {
  if (t < plan.roadEnd) return plan.march * unit(t / plan.roadEnd);
  if (t < plan.split) return plan.march + (plan.fight * (t - plan.roadEnd)) / (plan.split - plan.roadEnd);
  return plan.reunion + (plan.end - plan.reunion) * unit((t - plan.split) / (1 - plan.split));
}

export function advanceMarch(plan, cursor, delta, director, skipScene = false) {
  let next = cursor + Math.max(0, delta);
  if (skipScene) {
    const later = plan.clips.find((c) => c.from > cursor + 0.12);
    return later?.from ?? plan.end;
  }
  if (director) {
    let previous = cursor;
    for (const clip of plan.clips) {
      if (clip.to <= cursor) continue;
      if (previous < clip.from) next += clip.from - previous;
      if (next < clip.to) return next;
      previous = clip.to;
    }
  }
  return Math.min(next, plan.end);
}
