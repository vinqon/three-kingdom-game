import { turns } from './march-data.js';

// The fixed gate turn has already been measured offline. Linear interpolation
// here only selects the proper pose and pace for a given walking distance.
export function strideTrack(from, to, end) {
  const key = [from.id, from.position.x, from.position.y, to.id, to.position.x, to.position.y].join('/');
  const curve = turns[key]?.[Math.round(end * 1000)];
  if (!curve) throw Error('缺少行军动作 ' + key + ' (' + end + ')');
  return { curve, start: curve[1], end, extra: curve[0], finish: end + curve[0] };
}
export function strideAt(track, distance) {
  if (distance <= track.start) return { radius: distance, blend: 0, turn: 0 };
  if (distance >= track.finish)
    return { radius: distance - track.extra, blend: track.end === 32 ? 0 : 1, turn: 0 };
  const s = (32 * (distance - track.start)) / (track.finish - track.start);
  const index = Math.min(31, Math.floor(s)),
    q = s - index,
    i = 1 + index * 3,
    c = track.curve;
  const fade = Math.min(1, (distance - track.start) * 2.8, (track.finish - distance) * 2.8);
  return {
    radius: c[i] + q * (c[i + 3] - c[i]),
    blend: c[i + 1] + q * (c[i + 4] - c[i + 1]),
    turn: (c[i + 2] + q * (c[i + 5] - c[i + 2])) * fade,
  };
}
