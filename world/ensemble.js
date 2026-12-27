import { arrange } from './spacing.js';
// Persistent performers for a single order. The rules supply the sizes of
// both armies before and after the action. No pose can change those sizes.
const clamp = (x) => Math.max(0, Math.min(1, x));
const ramp = (x) => {
  x = clamp(x);
  return x * x * (3 - 2 * x);
};
function noise(i) {
  const v = Math.sin(i * 133.073 + 22.091) * 48605.7;
  return v - Math.floor(v);
}

export function company(initial, surviving, columns, defend, deploy = true) {
  const losses = initial - surviving;
  const performers = Array.from({ length: initial }, (_, id) => {
    const file = id % columns,
      rank = Math.floor(id / columns);
    // On the camera-side flank allow the first pair to stay together
    // during the tracking shot; the rest of the line advances past them.
    const featured = file === columns - 1 && rank === 0;
    const progress = rank / (initial / columns);
    const density =
      1 + (0.33 * Math.sin(1.74 * file + (defend ? 1.2 : 0)) + 0.18 * Math.sin(file * 0.67)) * (1 - progress);
    const interval = (rank + 0.09 + noise(file * 39 + rank * 7 + (defend ? 71 : 11)) * 0.82) * density;
    const key = featured ? interval * 0.22 + (initial / columns) * 0.731 : interval;
    return { id, file, rank, key, order: Infinity };
  });
  const staging = !deploy
    ? null
    : arrange(
        performers.map((p) => ({ file: p.file, depth: p.rank })),
        columns,
      );
  for (let i = 0; i < performers.length; i++) {
    performers[i].id = staging ? staging[i] : i;
    performers[i].exitSlot = performers[i].id;
  }
  const sequence = performers.slice().sort((a, b) => a.key - b.key || a.id - b.id);

  for (let i = 0; i < losses; i++) {
    const actor = sequence[i];
    actor.order = i;
  }
  const advancing = new Float32Array(columns);
  const pace = new Float32Array(columns);
  const roster = { initial, surviving, columns, losses, performers, advancing, pace };
  if (surviving && losses) {
    const last = blockingAt(roster, 1, surviving);
    const departure = arrange(last, columns);
    const kept = performers.filter((p) => p.order === Infinity);
    for (let i = 0; i < kept.length; i++) kept[i].exitSlot = departure[i];
  }
  return roster;
}

export function blockingAt(roster, combat, remaining) {
  // Integrate continuous replacement across the exact removal times.
  // Participants keep their original IDs even while changing rank.
  const { losses, advancing, pace } = roster;
  const elapsed = combat * losses,
    removed = roster.initial - remaining;
  const window = Math.max(0.54, losses * 0.049);
  advancing.fill(0);
  pace.fill(0);
  const visible = [];
  for (const actor of roster.performers) {
    const { rank, file, id, order } = actor;
    const depth = rank - advancing[file];
    if (order < removed) {
      // Only a departure ahead of an actor creates space for them.
      const t = clamp((elapsed - order - 0.5) / window);
      advancing[file] += ramp(t);
      pace[file] += 6 * t * (1 - t);
      continue;
    }
    const depart = ramp(1 - (order + 0.5 - elapsed) / window) * ramp(elapsed / window) * ramp(2.55 - depth);
    visible.push({
      id,
      file,
      depth,
      depart,
      marchSlot: combat === 1 ? actor.exitSlot : id,
      pace: Math.min(1, pace[file] * 0.67),
    });
  }
  return visible;
}

// Stagger action beats by file and let the second performer react after
// the first one. Pausing simply stops the clock, no simulation is queued.
export function exchangeAt(clock, file, defend, depth, intensity) {
  const phase = clock * (0.56 + 0.16 * noise(file + 21)) + noise(file + 83) * 4;
  const fraction = phase - Math.floor(phase);
  const beat = defend ? (fraction + 0.5) % 1 : fraction;
  const curve = (a, b, c) => ramp((beat - a) / (b - a)) * (1 - ramp((beat - b) / (c - b)));
  const advance = curve(0.02, 0.215, 0.41),
    watch = curve(0.48, 0.665, 0.92);
  const follow = curve(0.675, 0.76, 0.9);
  const weight = intensity * (1 - ramp(depth / 1.8));
  return {
    advance: advance * weight,
    brace: watch * weight,
    recoil: follow * weight,
    turn:
      ((noise(file * 19) - 0.5) * 0.19 + 0.14 * Math.sin(phase * 5.42) + 0.12 * advance - 0.14 * follow) *
      weight,
  };
}

export function marchDepth(slot) {
  return Math.floor(slot / 14) * 0.32;
}
