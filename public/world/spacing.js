// The two shapes have different widths. Directly interpolating row-major
// indices makes one file cut through several others. Partition both shapes
// into matching neighbourhoods, then exchange destinations if two paths
// would cross. This runs when the order is built, never on a render tick.
export function arrange(rows, cols) {
  const n = rows.length;
  const to = Array.from({ length: n }, (_, slot) => ({
    x: (slot % 14) * 0.278,
    y: Math.floor(slot / 14) * 0.32,
    slot,
  }));
  const from = rows.map(({ file, depth }, index) => ({ x: file * 0.305, y: depth * 0.333, index }));
  const order = new Int32Array(n);
  function match(source, dest) {
    if (source.length <= 1) {
      if (source.length) order[source[0].index] = dest[0].slot;
      return;
    }
    let x1 = Infinity,
      x2 = -Infinity,
      y1 = Infinity,
      y2 = -Infinity;
    for (const p of source) {
      x1 = Math.min(x1, p.x);
      x2 = Math.max(x2, p.x);
      y1 = Math.min(y1, p.y);
      y2 = Math.max(y2, p.y);
    }
    const byWidth = ((x2 - x1) * 14) / cols > y2 - y1;
    const compare = byWidth ? (a, b) => a.x - b.x || a.y - b.y : (a, b) => a.y - b.y || a.x - b.x;
    source.sort(compare);
    dest.sort(compare);
    const mid = source.length >> 1;
    match(source.slice(0, mid), dest.slice(0, mid));
    match(source.slice(mid), dest.slice(mid));
  }
  match(from.slice(), to.slice());
  const byColumn = Array.from({ length: cols }, () => []);
  for (let i = 0; i < n; i++) byColumn[rows[i].file].push(i);
  const neighbours = [];
  for (let i = 0; i < n; i++) {
    const actor = rows[i];
    for (let k = Math.max(0, actor.file - 4); k <= actor.file; k++) {
      for (const j of byColumn[k]) {
        if (j === i || (k === actor.file && j > i)) continue;
        if (rows[j].depth > actor.depth + 4.01) break;
        if (Math.abs(actor.depth - rows[j].depth) <= 4.01) neighbours.push(i, j);
      }
    }
  }
  const inverse = new Int32Array(n);
  for (let pass = 0; pass < 14; pass++) {
    let changed = false;
    for (let q = 0; q < neighbours.length; q += 2) {
      const i = neighbours[q],
        j = neighbours[q + 1];
      const a = from[i],
        b = from[j],
        u = to[order[i]],
        v = to[order[j]];
      if ((a.x - b.x) * (u.x - v.x) + (a.y - b.y) * (u.y - v.y) < -0.00001) {
        const temp = order[i];
        order[i] = order[j];
        order[j] = temp;
        changed = true;
      }
    }
    // Losses can leave large gaps. Include nearby destinations as well
    // as neighbours in the original rows, even across an emptied file.
    for (let i = 0; i < n; i++) inverse[order[i]] = i;
    for (let q = 0; q < n; q++)
      for (let k = Math.max(0, q - 43); k < q; k++) {
        if (Math.abs((q % 14) - (k % 14)) > 3) continue;
        const i = inverse[q],
          j = inverse[k],
          a = from[i],
          b = from[j];
        if ((a.x - b.x) * (to[q].x - to[k].x) + (a.y - b.y) * (to[q].y - to[k].y) < -0.00001) {
          order[i] = k;
          order[j] = q;
          inverse[k] = i;
          inverse[q] = j;
          changed = true;
        }
      }
    if (!changed) break;
  }
  return order;
}

// A low travelling wave across the line of actors. The camera follows
// the exact same reference point as the two people in the outer file.
export function lineShift(column, clock) {
  return (
    0.173 * Math.sin(column * 0.37 + clock * 0.83) +
    0.067 * Math.cos(column * 0.94 - clock * 0.84) +
    0.032 * Math.sin(column * 14.3 + clock * 1.7)
  );
}
