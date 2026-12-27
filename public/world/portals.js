import { sites } from './sites.js';

export function portalFor(id) {
  const { crest } = sites[id];
  const twin = crest === 'twin',
    crown = crest === 'crown',
    open = crest === 'open',
    pass = crest === 'pass',
    step = crest === 'step';
  return {
    crest,
    width: twin ? 4.14 : open ? 4.61 : crown ? 6.56 : step ? 5.84 : 5.4,
    floors: crown || pass ? 2 : 1,
    poles: twin ? 7.22 : crown ? 6.89 : open ? 6.21 : 5.42,
    lookAt: pass || crown ? 4.57 : twin || step ? 4.18 : 3.43,
  };
}

// All decorations remain above the passage or outside the central avenue.
export function gatehouse(id, side, d, wall, { part, box, hall, trim, illuminate }) {
  const { width, floors, crest } = portalFor(id);
  const { color: tile, accent } = sites[id];
  const z = side * d,
    deck = wall + 0.48;
  const dark = 0x543323,
    brass = 0xc89650;
  hall(0, z, deck, width, 2.36, floors, true);
  if (crest === 'twin') {
    for (const k of [-1, 1]) {
      const x = 4.69 * k;
      box(x, wall + 0.62, z, 2.68, 1.14, 2.25, 0x988871);
      hall(x, z, wall + 1.19, 2.02, 1.98, 2);
      box(x, wall + 1.12, z + side * 1.16, 2.84, 0.14, 0.21, dark);
      box(x, wall + 1.08, z + side * 1.31, 2.84, 0.036, 0.117, brass);
      for (let i = -1; i <= 1; i++) trim.lantern(x + 0.69 * i, wall + 0.69, z + 1.51 * side, 0.79);
    }
  } else if (crest === 'step') {
    const y = deck + 3.18;
    part(2, 0, y + 0.66, z, 1.46, 1.68, 1.46, accent);
    for (let i = 0; i < 8; i++) {
      const a = (Math.PI * i) / 4;
      part(2, 1.55 * Math.sin(a), y + 0.76, z + 1.55 * Math.cos(a), 0.078, 1.61, 0.078, dark);
      box(
        1.419 * Math.sin(a + 0.393),
        y + 0.83,
        z + 1.419 * Math.cos(a + 0.393),
        1.01,
        0.76,
        0.057,
        0x443323,
        a + 0.393,
      );
    }
    part(6, 0, y + 1.47, z, 4.47, 1.26, 4.47, tile);
    part(2, 0, y + 2.79, z, 0.06, 0.51, 0.06, brass);
    part(4, 0, y + 3.09, z, 0.124, 0.16, 0.124, brass);
  } else if (crest === 'street' || crest === 'crown' || crest === 'open') {
    for (const k of [-1, 1]) {
      const x = k * (crest === 'crown' ? 5.12 : 4.12);
      const base = wall + 0.22;
      const red = crest === 'street' ? 0x8d4627 : accent;
      box(x, base - 0.13, z, 2.6, 0.26, 1.84, 0x8c775c);
      for (const tx of [-1, 1])
        for (const tz of [-1, 1]) {
          part(2, x + tx * 0.92, base + 0.61, z + tz * 0.66, 0.069, 1.3, 0.069, red);
          box(x + tx * 0.92, base + 1.16, z + tz * 0.66, 0.26, 0.144, 0.28, brass);
        }
      part(crest === 'open' ? 6 : 1, x, base + 1.25, z, 2.87, 0.83, 2.33, tile);
      if (crest === 'open') part(2, x, base + 2.12, z, 0.071, 0.34, 0.071, brass);
      else box(x, base + 2.12, z, 1.43, 0.101, 0.101, brass);
      for (let i = -1; i <= 1; i++) {
        trim.lantern(x + 0.68 * i, base + 0.81, z + side * 0.83, 0.83);
        if (side > 0 && i === 0) illuminate(x, base + 0.81, z + side * 1.02, 0.856);
      }
      if (crest === 'street')
        for (const dx of [-0.54, 0.54]) {
          box(x + dx, wall - 0.14, z + side * 0.84, 0.77, 1.16, 0.053, dx < 0 ? 0x206062 : 0x983c2b);
          box(x + dx, wall - 0.61, z + side * 0.88, 0.74, 0.081, 0.037, brass);
        }
    }
  }
}
