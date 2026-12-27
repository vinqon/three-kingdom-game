// Coarse bounds of scenery, used only for a camera looking at a column.
// Roads and actor coordinates never depend on camera clearance.
const cellSize = 32;
const gridKey = (i, j) => i * 128 + j;
const clamp = (v) => Math.max(0, Math.min(1, v));
function fade(t) {
  t = clamp(t);
  return t * t * (3 - 2 * t);
}
export function sightLines() {
  const cells = new Map();
  function add(x, z, top, radius) {
    const key = gridKey(Math.floor(x / cellSize), Math.floor(z / cellSize));
    if (!cells.has(key)) cells.set(key, []);
    cells.get(key).push({ x, z, top, radius });
  }
  function elevation(at, yaw, distance, base, flank = 0) {
    const u = Math.sin(yaw),
      v = Math.cos(yaw);
    const extent = distance + 7;
    let result = base;
    for (let i = Math.floor((at.x - extent) / cellSize); i <= Math.floor((at.x + extent) / cellSize); i++)
      for (let j = Math.floor((at.z - extent) / cellSize); j <= Math.floor((at.z + extent) / cellSize); j++) {
        const bucket = cells.get(gridKey(i, j));
        if (!bucket) continue;
        for (const item of bucket) {
          const x = item.x - at.x,
            z = item.z - at.z;
          const len = x * u + z * v;
          if (len < 0.81 || len > distance + item.radius || item.top < at.y) continue;
          const side = Math.abs(x * v - z * u);
          const border = item.radius + 1.85 + flank * (1 - clamp(len / distance));
          if (side > border) continue;
          const rise = Math.atan2(item.top - at.y + 0.26, Math.max(0.71, len - item.radius * 0.37));
          if (rise <= result) continue;
          const blend =
            fade((border - side) / 1.74) * fade((distance + item.radius - len) / (1 + item.radius));
          result = Math.max(result, base + (Math.min(1.18, rise) - base) * blend);
        }
      }
    return result;
  }
  return { add, elevation };
}
