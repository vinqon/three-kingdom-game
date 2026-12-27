import { strideAt } from './stride.js';
import { marchDepth } from './ensemble.js';
const unit = (x) => Math.min(1, Math.max(0, x));
const smooth = (t, a, b) => {
  const u = unit((t - a) / (b - a));
  return u * u * (3 - 2 * u);
};
const mix = (a, b, t) => a + (b - a) * t;
const quarter = Math.PI * 0.5;
export function gateFrame(plan, heading) {
  const index = Math.round((heading - plan[5]) / quarter);
  return {
    angle: plan[5] + index * quarter,
    extent: index % 2 === 0 ? plan[1] : plan[0],
    crossExtent: index % 2 === 0 ? plan[0] : plan[1],
    index: ((index % 4) + 4) % 4,
  };
}
export function passage(plan, seconds, pace) {
  const { length, threshold, depth, reunion, end, gate, held, start, turn, shut } = plan;
  const elapsed = Math.max(0, seconds - reunion);
  const u = unit(elapsed / (end - reunion));
  const arc = plan.inbound.finish - pace * Math.max(0, elapsed - turn);
  const gait = strideAt(plan.inbound, arc);
  const anchor = length - gait.radius;
  const clear = anchor - (held ? 0 : depth) - threshold;
  return {
    u,
    threshold,
    depth,
    ...gate,
    arc,
    gait,
    regroup: turn ? smooth(elapsed, 0, turn) : 1,
    head: Math.min(length, anchor),
    extra: Math.max(0, anchor - length),
    clear,
    rest: smooth(seconds, shut + 0.66, end),
    turn: held ? smooth(elapsed, 0.05, turn * 0.85) : 0,
    returning: held,
    arriving: seconds >= reunion,
    closed: smooth(seconds, shut, shut + 2.4),
    banner: smooth(seconds, shut - 0.25, end - 0.1),
  };
}
export function gatePose(f, bearing, origin) {
  const gate = origin ? f.departure : f.entry;
  const cosine = Math.cos(bearing - gate.angle) * (origin ? 1 : -1);
  const main = cosine > 0.99999,
    opposite = cosine < -0.99999;
  if (!main && !opposite) return 0;
  if (origin) {
    const tail = f.front - marchDepth(Math.max(0, f.count - 1));
    if (opposite) return (1 - smooth(tail, -gate.extent + 1, -gate.extent + 3.3)) * (1 - f.entry.rest);
    return smooth(f.travelTime, 0, 1.52) * (1 - smooth(tail, gate.extent + 1.23, gate.extent + 2.05));
  }
  if (opposite) {
    if (!f.attack) return 0;
    const end = f.back + marchDepth(Math.max(0, f.guard - 1)) - f.length;
    return smooth(end, gate.extent - 4, gate.extent - 1) * (1 - f.entry.rest);
  }
  const open = smooth(f.travelTime, f.defenderStart - 2.32, f.defenderStart - 0.42);
  return open * (1 - f.entry.closed);
}
export function bannerPose(play, u, owner) {
  if (!play || play.outcome !== 'captured') return { owner, lift: 1 };
  return {
    owner: u < 0.5 ? play.beforeTargetOwner : play.afterTargetOwner,
    lift: 1 - smooth(u, 0.02, 0.497) + smooth(u, 0.5, 1),
  };
}
export function entryShot(f, portrait) {
  const { entry: e, angle, plan, travelTime: time } = f;
  if (!e.arriving || time < plan.firstPass - 3) return null;
  const along = e.returning ? f.back : f.front;
  const delta = e.angle - angle;
  const aim = (depth, side, y, turn, pitch, distance) => ({
    forward: f.length - along + (depth - e.extent) * Math.cos(delta) - side * Math.sin(delta),
    side: (depth - e.extent) * Math.sin(delta) + side * Math.cos(delta),
    y,
    turn: delta + turn,
    pitch,
    distance,
  });
  if (time < plan.lastPass - 0.95) {
    const u = smooth(time, plan.firstPass - 2.7, plan.firstPass + 3.4);
    return aim(-0.78, -0.48 + 0.46 * u, 1.25, Math.PI + 0.183 - 0.222 * u, 0.304, portrait ? 15.6 : 10.86);
  }
  if (time < plan.shut - 0.26) {
    const u = smooth(time, plan.lastPass - 0.93, plan.lastPass + 1.51);
    return aim(-1.15, 0.1, 1.4, Math.PI - 0.196 + 0.12 * u, 0.37, portrait ? 14.6 : 10.2);
  }
  const pull = smooth(time, plan.shut - 0.25, plan.end);
  return aim(
    0.35,
    0.52 * (1 - pull),
    2.98 + 2.17 * pull,
    Math.PI - 0.31 + 0.07 * pull,
    0.079 - 0.049 * pull,
    mix(portrait ? 22 : 12.35, portrait ? 32 : 16.2, pull),
  );
}
export function departureShot(f, t, portrait) {
  if (f.travelTime > 5.8) return null;
  const u = smooth(f.travelTime, 0, 5.8);
  return {
    forward: f.departure.extent - f.front + 0.1,
    side: -0.59 + 0.97 * u,
    y: mix(3.38, 1.63, u),
    turn: mix(0.33, -0.145, u),
    distance: mix(portrait ? 24 : 15.1, portrait ? 17 : 10.2, u),
    pitch: mix(0.135, 0.21, u),
  };
}

// The doorway is a threshold, not an exit on the opposite side of the city.
// If a returning column is longer than the central avenue, its front files
// turn into the cross street. The arc is tangent at both ends. This only
// affects movement inside the city, after crossing the gate.
export function cityTurn(plan, along, lane) {
  const z = along - plan.length;
  const half = 2.28,
    side = lane < 0 ? -1 : 1;
  const inner = Math.max(0.117, Math.min(1.93, Math.abs(lane))),
    radius = half - inner;
  if (plan.depth + 4.24 <= plan.gate.extent * 2 - 2.65 || z <= -half) return null;
  const mid = plan.gate.crossExtent - 2.32;
  const run = mid - half;
  const arc = Math.PI * radius * 0.5;
  let d = z + half;
  if (d < arc) {
    const angle = d / radius;
    return {
      forward: -half + radius * Math.sin(angle),
      across: side * (half - radius * Math.cos(angle)),
      heading: side * angle,
    };
  }
  d -= arc;
  if (d < run) return { forward: -inner, across: side * (half + d), heading: side * quarter };
  d -= run;
  if (d < Math.PI * inner) {
    const a = d / inner;
    return {
      forward: -inner * Math.cos(a),
      across: side * (mid + inner * Math.sin(a)),
      heading: side * (quarter + a),
    };
  }
  d -= Math.PI * inner;
  if (d < run) return { forward: inner, across: side * (mid - d), heading: side * 3 * quarter };
  d -= run;
  if (d < arc) {
    const a = d / radius;
    return {
      forward: half - radius * Math.cos(a),
      across: side * (half - radius * Math.sin(a)),
      heading: side * (3 * quarter + a),
    };
  }
  d -= arc;
  // Keep the main space clear for the next order. Companies beyond the
  // town's street capacity continue to the outer encampment.
  const forward = half + d;
  return {
    forward,
    across: side * inner,
    heading: side * 4 * quarter,
    overflow: forward > plan.gate.extent - 2.3,
  };
}
