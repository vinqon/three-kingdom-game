import { MIN_VIEW } from './navigation.js';
import { landmarkView } from './sites.js';
import { portalFor } from './portals.js';
// Positions here are in each city's own frame. +Z runs towards the market
// gate and the two main thoroughfares cross at the origin.
export function townPoint(city, plan, x, z) {
  const angle = plan[5],
    c = Math.cos(angle),
    s = Math.sin(angle);
  return { x: city.position.x + c * x + s * z, z: city.position.y - s * x + c * z };
}

// Keep a clear foreground between the first shopfront and the camera.
// Clockwise and counterclockwise walkers turn together inside the market.
const streetEnd = (plan) => Math.min(plan[1] - 2.6, 14.4);
export function streetCamera(city, plan) {
  const distance = MIN_VIEW;
  const pitch = 0.098;
  const eyeZ = streetEnd(plan);
  const target = townPoint(city, plan, 0, eyeZ - distance * Math.cos(pitch));
  return { ...target, y: 1.62 - distance * Math.sin(pitch), distance, pitch, yaw: plan[5] };
}

export function marketPlots(city, plan) {
  const count = plan[1] >= 16 ? 3 : 2;
  const seed = Array.from(city.id).reduce((s, c) => (s * 31 + c.charCodeAt(0)) >>> 0, 17);
  const result = [];
  for (const side of [-1, 1])
    for (let i = 0; i < count; i++) {
      const z = 4.32 + i * 2.84 + (side > 0 ? 0.22 : 0);
      result.push({ side, z, style: (seed + i + (side > 0 ? 3 : 0)) % 6 });
    }
  return result;
}

// Let the resident watch stand in the cross street during a march.
// The cursor only moves forward, so each available slot is used once.
export function reserveStreet(plan, routeAngle) {
  let cursor = 0;
  const northSouth = Math.abs(Math.cos(routeAngle - plan[5])) >= Math.SQRT1_2;
  return () => {
    for (;;) {
      const slot = billet(plan, cursor++);
      if (Math.abs(slot[northSouth ? 0 : 1]) > 2.32) return slot;
    }
  };
}

// Muster companies on three arms of the cross, preserving the southern
// market street. Leave a channel through the other gates for a procession.
export function billet(plan, index) {
  const [w, d] = plan;
  const perBlock = Math.floor((Math.min(w, d) - 4.8) / 0.329);
  const bankSize = perBlock * 6;
  const file = Math.floor(index / bankSize) % 6;
  const line = Math.floor((index % bankSize) / perBlock);
  const j = index % perBlock;
  const across = (file % 2 ? 1 : -1) * (0.49 + line * 0.295);
  const longitudinal = 2.6 + j * 0.329;
  const arm = Math.floor(file / 2);
  if (index < 6 * bankSize) {
    if (arm === 0) return [across, -longitudinal, 0];
    return [arm === 1 ? -longitudinal : longitudinal, across, arm === 1 ? Math.PI / 2 : -Math.PI / 2];
  }
  // Overflow occupies the inner walk along the walls, with openings at
  // the four gates. Very large armies spill out into an encampment.
  const extra = index - 6 * bankSize;
  const side = (extra % 2) * 2 - 1,
    k = Math.floor(extra / 2);
  const section = Math.floor(k / perBlock) % 4,
    stripe = Math.floor(k / (perBlock * 4));
  const u = side * (2.7 + (k % perBlock) * 0.328);
  const margin = stripe < 3 ? 1.08 + stripe * 0.29 : -(2.35 + (stripe - 3) * 0.39);
  if (section < 2) return [u, (section ? 1 : -1) * (d - margin), section ? Math.PI : 0];
  return [(section === 2 ? 1 : -1) * (w - margin), u, section === 2 ? -Math.PI / 2 : Math.PI / 2];
}

// Assign an individual path and phase without sharing IDs or counters with
// troops. People only use the pedestrian side of the southern boulevard.
export function streetLife(city, plan, time, alert = false) {
  const residents = [];
  const phase = (city.position.x * 17 + city.position.y * 31) % 257;
  function add(x, z, turn, kind, step, gesture, speed = 0) {
    const id = phase + residents.length * 17 + 47;
    const position = townPoint(city, plan, x, z);
    residents.push({
      x: position.x,
      z: position.z,
      heading: plan[5] + turn,
      id,
      kind,
      step,
      speed,
      gesture,
      ground: Math.abs(x) <= 2.45 ? 0.203 : 0.178,
    });
  }
  const plots = marketPlots(city, plan);
  for (const { side, z, style } of plots) {
    const a = time * 1.41 + z + phase;
    add(
      side * 2.75,
      z + 0.04,
      (-side * Math.PI) / 2 + 0.12 * Math.sin(a * 0.5),
      style % 2,
      0,
      0.43 + 0.32 * Math.sin(a),
    );
    if (!alert) {
      add(
        side * 1.77,
        z + 0.28,
        (side * Math.PI) / 2 + 0.16 * Math.sin(a * 0.35),
        2,
        0,
        0.3 + 0.22 * Math.cos(a * 0.68),
      );
      if (style % 2 === 0) add(side * 1.71, z - 0.26, (side * Math.PI) / 2 - 0.16, 0, 0, 0.22);
    }
  }
  if (alert) return residents;
  // Rounded loops avoid teleporting at the ends of the street. Each loop
  // has a constant headway and separate return lane.
  for (const side of [-1, 1]) {
    const radius = 0.29;
    const length = streetEnd(plan) - 3.92 - 2.06 - radius;
    const straight = length,
      arc = Math.PI * radius,
      total = 2 * (straight + arc);
    const num = side > 0 ? 9 : 8;
    const speed = side > 0 ? 0.361 : 0.325;
    for (let i = 0; i < num; i++) {
      const age = (time * speed + ((i + 0.19 * Math.sin(i * 47)) * total) / num + phase) % total;
      let x, z, turn;
      if (age < straight) {
        x = 1.18;
        z = 2.06 + age;
        turn = 0;
      } else if (age < straight + arc) {
        const t = (age - straight) / radius;
        x = 0.89 + radius * Math.cos(t);
        z = 2.06 + straight + radius * Math.sin(t);
        turn = -t;
      } else if (age < 2 * straight + arc) {
        x = 0.6;
        z = 2.06 + 2 * straight + arc - age;
        turn = Math.PI;
      } else {
        const t = (age - 2 * straight - arc) / radius;
        x = 0.89 - radius * Math.cos(t);
        z = 2.06 - radius * Math.sin(t);
        turn = Math.PI - t;
      }
      const drift = Math.sin(age * 1.12 + i * 0.44) * 0.045;
      add(
        side * (x + drift),
        z,
        side * turn,
        (i + phase + (side > 0 ? 1 : 0)) % 3,
        side > 0 ? 0.97 : 0.91,
        0,
        speed,
      );
    }
  }
  return residents;
}

export const TOUR_SECONDS = 30;
// The camera moves in the same local frame as the market. Each view is
// evaluated from elapsed seconds so throttling doesn't alter the path.
export function townTour(city, plan, seconds, aspect) {
  const d = plan[1],
    small = aspect < 0.9;
  const t = Math.max(0, Math.min(TOUR_SECONDS, seconds));
  const ease = (f) => f * f * (3 - 2 * f);
  const frame = (name, eyeX, eyeY, eyeZ, lookX, lookY, lookZ) => {
    const target = townPoint(city, plan, lookX, lookZ);
    const dx = eyeX - lookX,
      dz = eyeZ - lookZ,
      dy = eyeY - lookY;
    return {
      ...target,
      name,
      y: lookY,
      yaw: plan[5] + Math.atan2(dx, dz),
      pitch: Math.atan2(dy, Math.hypot(dx, dz)),
      distance: Math.hypot(dx, dz, dy),
    };
  };
  if (t < 5) {
    const u = t / 5;
    return frame(
      '城门',
      -6 + 10 * u,
      2.52 + u * 1.93,
      d + (small ? 26 : 15.8) - u * 3.2,
      0,
      portalFor(city.id).lookAt,
      d,
    );
  }
  if (t < 13) {
    const u = (t - 5) / 8;
    const z = streetEnd(plan) + 0.31 - 0.64 * ease(u);
    return frame(
      '长街',
      0.39 - 0.76 * ease(u),
      1.77 - 0.34 * u,
      z,
      -0.28 + 0.53 * u,
      0.92,
      z - (small ? 9.77 : 8.52),
    );
  }
  if (t < 18) {
    const u = ease((t - 13) / 5);
    const side = city.position.x % 2 === 0 ? 1 : -1;
    const z = d >= 16 ? 7.38 : 4.55;
    const eyeZ = streetEnd(plan) - 0.32 * u;
    return frame('商铺', -side * (1.41 - 0.56 * u), 1.83 - 0.26 * u, eyeZ, side * 2.34, 0.84, z + 0.46 * u);
  }
  if (t < 24) return landmarkView(city, plan, aspect, (t - 18) / 6);
  const u = (t - 24) / 6;
  const angle = 0.09 + u * 0.67;
  const radius = (small ? 45 : 28) + u * (small ? 34 : 22);
  return frame('全城', radius * Math.sin(angle), 15.4 + u * 26, radius * Math.cos(angle), 0, 2.46, 1.85);
}
