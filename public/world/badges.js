// Rectangles are in CSS pixels. Only HTML badges move. The world, roads,
// pick coordinates and the position of every city remain unchanged.
export function badgeRect(x, y, width, height, w, h, placed) {
  const gap = 4,
    pad = 3;
  const maxX = Math.max(pad, w - width - pad),
    maxY = Math.max(pad, h - height - pad - 3);
  const left = Math.max(pad, Math.min(maxX, Math.round(x - width * 0.5)));
  const top = Math.max(pad, Math.min(maxY, Math.round(y - height)));
  let best = null,
    score = Infinity;
  function test(u, v) {
    if (u < pad || u > maxX || v < pad || v > maxY) return;
    const cost = (u - left) ** 2 + (v - top) ** 2 * 1.19;
    if (cost >= score) return;
    const right = u + width,
      bottom = v + height;
    for (const other of placed) {
      if (
        u < other.right + gap &&
        right > other.left - gap &&
        v < other.bottom + gap &&
        bottom > other.top - gap
      )
        return;
    }
    best = { left: u, top: v, right, bottom };
    score = cost;
  }
  test(left, top);
  if (best) return best;
  // A nearest free rectangle must touch a horizontal or vertical edge.
  // Test that edge and the corners, avoiding a full pixel-grid search.
  const candidates = new Set([top, pad, maxY]);
  for (const b of placed) {
    candidates.add(Math.floor(b.top - gap - height));
    candidates.add(Math.ceil(b.bottom + gap));
  }
  for (const v of candidates) {
    if (v < pad || v > maxY || (v - top) ** 2 * 1.19 >= score) continue;
    test(left, v);
    for (const b of placed)
      if (v < b.bottom + gap && v + height > b.top - gap) {
        test(Math.floor(b.left - gap - width), v);
        test(Math.ceil(b.right + gap), v);
      }
  }
  return best ?? { left, top, right: left + width, bottom: top + height };
}

export function placeBadges(region, list, w, h) {
  if (!list.length) return;
  const origin = region.getBoundingClientRect();
  const taken = [];
  for (const el of region.querySelectorAll(
    '.camera-tools,.film-title,.film-buttons,.continuous-hint,.camera-guide,.town-focus',
  )) {
    const r = el.getBoundingClientRect();
    if (r.width && r.height)
      taken.push({
        left: r.left - origin.left,
        top: r.top - origin.top,
        right: r.right - origin.left,
        bottom: r.bottom - origin.top,
      });
  }
  // Measure first so writing one label never forces reflow for the next.
  for (const b of list) {
    b.width = b.el.offsetWidth;
    b.height = b.el.offsetHeight;
  }
  for (const { el, x, y, width, height } of list) {
    if (!width || !height) continue;
    const slot = badgeRect(x, y, width, height, w, h, taken);
    taken.push(slot);
    const at = 'translate(' + slot.left + 'px, ' + slot.top + 'px)';
    if (el.style.transform !== at) el.style.transform = at;
    const pin = Math.round(Math.max(6, Math.min(width - 7, x - slot.left))) - 4;
    if (el.style.getPropertyValue('--pin-x') !== pin + 'px') el.style.setProperty('--pin-x', pin + 'px');
  }
}
