// Moscow's skyline, for the flights that look out over it.

import { Builder, TAU } from "./build.js";
import { shade } from "./kit.js";

/** One of the seven towers of 1947 to 1957. */
function sister(b, [x, y], h, turn) {
  const TONE = [0.60, 0.545, 0.46];
  const at = (u, v) => [x + u * Math.cos(turn) - v * Math.sin(turn), y + u * Math.sin(turn) + v * Math.cos(turn)];
  const k = h / 200;
  const box = (u, v, z, dx, dy, dz) => { b.color = TONE; b.box([...at(u * k, v * k), z * k], [dx * k, dy * k, dz * k], turn); b.color = shade(TONE, 1.12); b.box([...at(u * k, v * k), (z + dz) * k], [(dx + 1.4) * k, (dy + 1.4) * k, 1.4 * k], turn); };
  box(0, 0, 0, 150, 34, 38);
  for (const e of [-1, 1]) { box(e * 62, 0, 38, 24, 28, 16); box(e * 36, 0, 38, 30, 30, 42); }
  box(0, 0, 38, 46, 42, 66);
  box(0, 0, 104, 36, 34, 26);
  box(0, 0, 130, 24, 24, 18);
  b.color = TONE;
  const eight = (r) => Array.from({ length: 8 }, (_, i) => [x + r * k * Math.cos((TAU * i) / 8 + turn), y + r * k * Math.sin((TAU * i) / 8 + turn)]);
  b.prism(eight(9), 148 * k, 158 * k);
  b.prism(eight(7), 158 * k, 196 * k, { top: 0.08, about: [x, y] });
  for (const [u, v] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) b.prism(Array.from({ length: 6 }, (_, i) => { const [p, q] = at(u * 15 * k, v * 14 * k); return [p + 2.4 * k * Math.cos((TAU * i) / 6), q + 2.4 * k * Math.sin((TAU * i) / 6)]; }), 130 * k, 143 * k, { top: 0.05, about: at(u * 15 * k, v * 14 * k) });
}

// latitude, longitude, height and turn
const SEVEN = [[55.7030, 37.5308, 240, 0.8], [55.7515, 37.5657, 206, 1.2], [55.7462, 37.5842, 172, 0.5], [55.7592, 37.5807, 156, 2.0], [55.7739, 37.6519, 136, 0.4], [55.7693, 37.6490, 134, 1.0], [55.7472, 37.6432, 176, 0.9]];

/** Where a place is from another, in metres, in a plan turned by `turn`. */
export const from = ([la0, lo0], turn = 0) => ([la, lo]) => {
  const [e, n] = [(lo - lo0) * 62830, (la - la0) * 111340];
  return [e * Math.cos(turn) - n * Math.sin(turn), e * Math.sin(turn) + n * Math.cos(turn)];
};

/** All seven, seen from a place. */
export function sisters(place, turn = 0) {
  const b = new Builder();
  for (const [la, lo, h, a] of SEVEN) sister(b, from(place, turn)([la, lo]), h, a);
  return b;
}
