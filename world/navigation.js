// Limits are in world units. A person is about .48 units tall. Leave
// room to see a formation, even when the wheel is scrolled to its stop.
export const MIN_VIEW = 8;
export const MIN_EYE = 2.6;
export const MAX_PITCH = 1.55;
export const MIN_PITCH = -0.46;
export function constrainDistance(distance, aspect) {
  return Math.min(Math.max(2100, 1400 / aspect), Math.max(MIN_VIEW, distance));
}

// Convert a screen drag to the horizontal plane through the point being
// watched. The vertical scale is bounded near the horizon to avoid jumps.
export function mapDrag(dx, dy, height, distance, pitch) {
  const perPixel = (2 * Math.tan(Math.PI / 8) * distance) / Math.max(1, height);
  return [-dx * perPixel, (-dy * perPixel) / Math.max(0.38, Math.sin(pitch))];
}
export function rotates(event, controlDown) {
  return event.pointerType !== 'touch' && (event.ctrlKey || controlDown);
}

// Keep the cursor on the part of the landscape the player pointed at.
// Search only the short stretch where the ray can intersect the terrain.
// This is an input pick, independent of travel paths and unit positions.
export function terrainPick(origin, direction, level, range) {
  if (direction.y >= -0.16) return null;
  const hi = Math.min(range, (origin.y + 0.51) / -direction.y);
  let lo = Math.max(0, (origin.y - 96) / -direction.y);
  if (hi <= lo) return null;
  function height(t) {
    const x = origin.x + direction.x * t,
      z = origin.z + direction.z * t;
    return origin.y + direction.y * t - Math.max(-0.51, level(x, z));
  }
  const step = Math.max(0.21, (hi - lo) / 84);
  while (lo < hi) {
    let end = Math.min(hi, lo + step);
    if (height(end) <= 0.0001) {
      for (let i = 0; i < 13; i++) {
        const mid = (lo + end) * 0.5;
        if (height(mid) > 0) lo = mid;
        else end = mid;
      }
      return (lo + end) * 0.5;
    }
    lo = end;
  }
  return null;
}

export function wheelStep(distance, target, dt) {
  // Interpolate in log space. An interrupted wheel movement stops on
  // pointer-down instead of drifting while the map is being dragged.
  const error = Math.log(distance / target) * Math.exp(-dt * 29);
  return Math.abs(error) < 0.0022 ? target : target * Math.exp(error);
}

// The lens can sit on a bridge even with a distant focus. Scale the near
// plane by available ground clearance as well as focus distance to avoid
// depth interference between earth, water and paving at middle distances.
export function nearPlane(distance, clearance) {
  return Math.min(66, Math.max(0.035, Math.min(0.024 * distance, 0.101 * clearance)));
}
