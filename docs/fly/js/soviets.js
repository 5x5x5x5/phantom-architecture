// The Palace of the Soviets: a cathedral, the building that was to replace it, a pool, and
// the cathedral again.

import { Air, air } from "./air.js";
import { Builder, TAU, dice } from "./build.js";
import { land, raise, read, walls } from "./city.js";
import { BARE, DRESS, LAMP, T, Works, blend, car, clay, egg, flight, flock, ground, group, limb, puffs, ramp, shader, smooth, strollers, stuff, traffic, trees } from "./kit.js";
import { Water } from "./water.js";

export const stops = [
  { t: 0, title: "The cathedral", text: "The Cathedral of Christ the Saviour, on the Moskva river, in the winter of 1931. The House on the Embankment, across the water, was just finished, for the Soviet elite." },
  { t: 11, title: "5 December 1931", text: "It was blown up to make room for a hall in which the Supreme Soviet would meet. A competition for the building was already under way." },
  { t: 23, title: "Begun", text: "Excavation started in 1935. The concrete foundations were complete early in 1938, and the steel frame was above ground in 1939." },
  { t: 35, title: "What it was to be", text: "Boris Iofan’s palace would have risen {height} m, as three square terraces and a stack of ribbed cylinders. Nothing in the world was taller." },
  { t: 48, title: "The great hall", text: "It is 130 m across and 100 m high, with room for 21,000 people. They cannot deliberate in a round room of that size. They can listen, and they can applaud." },
  { t: 61, title: "A pedestal", text: "In Iofan’s first scheme the figure stood on a separate tower. In time it moved to the top, became Lenin and reached {statue} m. The index finger alone would have been six metres long." },
  { t: 74, title: "Low cloud", text: "Moscow is under low cloud for much of the winter. On many days nobody in the street could have seen the statue above the knees." },
  { t: 85, title: "Taken down", text: "After the German invasion the steel was dismantled, in 1941 and 1942. It went into the defence of Moscow and into railway bridges." },
  { t: 95, title: "The pool", text: "In 1960 the ring of the foundations became an open-air swimming pool, the largest in the country. It was heated, and people bathed in it in the snow." },
  { t: 107, title: "The cathedral again", text: "It was rebuilt as nearly as possible as it had been, and consecrated in 2000. The seven towers of Stalin’s last years stand round the city, looking inward at it." },
];

const TURN = (230.6 * Math.PI) / 180; // the plan is turned so that the palace faces -y
const UP = new T.Vector3(0, 0, 1);
const GOLD = [0.72, 0.47, 0.13];
const BRICK = [0.36, 0.125, 0.085];

const KREMLIN = [[-27, -637], [75, -640], [285, -975], [455, -1270], [365, -1289], [40, -1321], [-268, -1216], [-165, -1040], [-62, -878], [-42, -760]];
const TOWERS = [[-27, -637, 61, 1], [75, -640, 54, 0], [180, -807, 44, 0], [285, -975, 80, 0], [370, -1122, 38, 0], [455, -1270, 60, 1], [360, -1289, 70, 0], [205, -1305, 34, 0], [40, -1321, 71, 0], [-115, -1268, 32, 0], [-268, -1216, 46, 1], [-200, -1100, 32, 0], [-130, -988, 38, 0], [-62, -878, 32, 0], [-42, -760, 34, 0]];

const inPoly = (x, y, p) => { let k = false; for (let i = 0, j = p.length - 1; i < p.length; j = i++) if (p[i][1] > y !== p[j][1] > y && x < ((p[j][0] - p[i][0]) * (y - p[i][1])) / (p[j][1] - p[i][1]) + p[i][0]) k = !k; return k; };
const toEdge = (x, y, p) => Math.min(...p.map((a, i) => { const b = p[(i + 1) % p.length]; const [dx, dy] = [b[0] - a[0], b[1] - a[1]]; const t = Math.min(Math.max(((x - a[0]) * dx + (y - a[1]) * dy) / (dx * dx + dy * dy), 0), 1); return Math.hypot(x - a[0] - dx * t, y - a[1] - dy * t); }));
const hill = (x, y) => (inPoly(x, y, KREMLIN) ? 19 * smooth(6, 85, toEdge(x, y, KREMLIN)) : 0);

/** An onion dome on its drum. */
function onion(b, [x, y, z], r, drum, tone, { gold = GOLD, tall = 1, sides = 16, windows = true } = {}) {
  b.color = tone;
  b.lathe([[r * 0.88, 0], [r * 0.88, drum - r * 0.12], [r * 0.98, drum - r * 0.08], [r * 0.98, drum]], [x, y, z], sides);
  if (windows) for (let i = 0; i < 8; i++) { const a = (TAU * (i + 0.5)) / 8; b.color = [0.06, 0.065, 0.075]; b.box([x + r * 0.87 * Math.cos(a), y + r * 0.87 * Math.sin(a), z + drum * 0.22], [0.12 * r, 0.2 * r, drum * 0.55], a); }
  const prof = [[0.90, 0], [1.04, 0.16], [1.10, 0.38], [1.06, 0.62], [0.90, 0.88], [0.62, 1.14], [0.34, 1.36], [0.14, 1.58], [0.05, 1.82], [0, 1.9]].map(([u, v]) => [u * r, v * r * tall]);
  b.color = gold;
  b.lathe(prof, [x, y, z + drum], sides);
  b.color = GOLD;
  const top = z + drum + 1.86 * r * tall;
  b.box([x, y, top], [0.05 * r + 0.1, 0.05 * r + 0.1, 0.85 * r]);
  b.box([x, y, top + 0.48 * r], [0.05 * r + 0.1, 0.44 * r, 0.05 * r + 0.1]);
  return top + 0.85 * r;
}

/** A plain Russian church: a white cube, an apse, gables, one or five domes. */
function church(b, [x, y, z], s, { tone = [0.74, 0.72, 0.67], domes = 5, gold = GOLD, tower = false } = {}) {
  const [w, h] = [s * 0.82, s * 0.62];
  b.color = tone;
  b.box([x, y, z], [w, w, h]);
  b.box([x, y, z + h], [w + 0.7, w + 0.7, 0.5]);
  for (const e of [-1, 0, 1]) b.lathe([[w * 0.15, 0], [w * 0.15, h * 0.55], [0, h * 0.68]], [x - w / 2, y + e * w * 0.31, z], 10);
  b.color = [0.07, 0.07, 0.08];
  for (const e of [-1, 0, 1]) for (const d of [-1, 1]) { b.box([x + e * w * 0.3, y + (d * w) / 2, z + h * 0.45], [w * 0.05, 0.3, h * 0.3]); b.box([x + (d * w) / 2, y + e * w * 0.3, z + h * 0.45], [0.3, w * 0.05, h * 0.3]); }
  b.color = shade_(tone, 0.55);
  b.prism([[-0.5, -0.5], [0.5, -0.5], [0.5, 0.5], [-0.5, 0.5]].map(([u, v]) => [x + u * w * 1.02, y + v * w * 1.02]), z + h + 0.5, z + h + s * 0.09, { top: 0.6, about: [x, y] });
  if (domes > 1) for (const [u, v] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) onion(b, [x + u * w * 0.27, y + v * w * 0.27, z + h], s * 0.075, s * 0.18, tone, { gold, sides: 10, windows: false });
  onion(b, [x, y, z + h], s * 0.125, s * 0.27, tone, { gold, sides: 12 });
  if (tower) { b.color = tone; b.box([x + w * 0.95, y, z], [w * 0.4, w * 0.4, h * 1.7]); b.prism(Array.from({ length: 8 }, (_, i) => [x + w * 0.95 + w * 0.2 * Math.cos((TAU * i) / 8), y + w * 0.2 * Math.sin((TAU * i) / 8)]), z + h * 1.7, z + h * 2.7, { top: 0.12, about: [x + w * 0.95, y] }); }
}
const shade_ = (c, k) => c.map((v) => v * k);

/** The Cathedral of Christ the Saviour: 103 m to the top of the cross. */
function cathedral() {
  const b = new Builder();
  const WHITE = [0.80, 0.77, 0.70];
  const DARK = [0.055, 0.055, 0.065];
  b.color = [0.52, 0.50, 0.46];
  b.box([0, 0, 0], [112, 112, 2.2]);
  b.box([0, 0, 2.2], [104, 104, 1.6]);
  b.color = WHITE;
  const arch = (cx, s, z0, half, top, tone, off) => { // a round-headed panel on each face; s: 0..3
    const [c, n] = [Math.cos((s * TAU) / 4), Math.sin((s * TAU) / 4)];
    const pts = [[-half, z0], [half, z0], ...Array.from({ length: 11 }, (_, i) => [half * Math.cos((Math.PI * i) / 10), top - half + half * Math.sin((Math.PI * i) / 10)])];
    b.color = tone;
    b.flat(pts, [], ([u, z]) => [c * off - n * (cx + u), n * off + c * (cx + u), z], [c, n, 0], () => BARE);
  };
  b.box([0, 0, 3.8], [83, 83, 11]); // the gallery that goes round
  b.box([0, 0, 14.8], [84.4, 84.4, 1]);
  b.color = [0.42, 0.42, 0.41];
  b.prism([[-41, -41], [41, -41], [41, 41], [-41, 41]], 15.8, 18, { top: 0.8, about: [0, 0] });
  b.color = WHITE;
  for (const [dx, dy] of [[78, 34], [34, 78], [62, 62]]) { b.box([0, 0, 15.8], [dx, dy, dx === 62 ? 20 : 22.2]); }
  for (let s = 0; s < 4; s++) {
    const [c, n] = [Math.cos((s * TAU) / 4), Math.sin((s * TAU) / 4)];
    const face = (cx, half, top, off, depth) => { // a gable shaped like a pointed arch
      const line = [[-half, 0], [half, 0], ...Array.from({ length: 13 }, (_, i) => { const a = (Math.PI * i) / 12; return [half * Math.cos(a), top * Math.sin(a) * (1 + 0.22 * Math.max(0, 1 - Math.abs(i - 6) / 2.2))]; })];
      const z0 = off === 39 ? 38 : 35.8;
      for (const [k, sg] of [[off, 1], [off - depth, -1]]) b.flat(line, [], ([u, z]) => [c * k - n * (cx + u), n * k + c * (cx + u), z0 + z], [c * sg, n * sg, 0], () => BARE);
      for (let i = 2; i + 1 < line.length; i++) { const p = ([u, z], k) => [c * k - n * (cx + u), n * k + c * (cx + u), z0 + z]; b.quad(p(line[i], off), p(line[i + 1], off), p(line[i + 1], off - depth), p(line[i], off - depth)); }
    };
    b.color = WHITE;
    face(0, 17, 12.5, 39, 14);
    for (const e of [-1, 1]) face(e * 24, 7, 6.5, 31, 6);
    arch(0, s, 5, 4.4, 15.4, DARK, 41.62);
    for (const e of [-1, 1]) { arch(e * 13, s, 5, 2.4, 12.6, DARK, 41.62); for (const v of [23, 32]) arch(e * v, s, 6.4, 1.5, 11.8, DARK, 41.62); }
    for (const e of [-1, 0, 1]) arch(e * 9.6, s, 20, 2.3, 34.5, DARK, 39.08);
    for (const e of [-1, 1]) arch(e * 24, s, 21, 1.8, 32, DARK, 31.08);
    b.color = shade_(WHITE, 1.06);
    for (const u of [-16.4, -5, 5, 16.4]) b.box([c * 39.4 - n * u, n * 39.4 + c * u, 15.8], [1.1, 1.3, 22.4], (s * TAU) / 4);
    b.box([c * 39 - 0, n * 39, 37.4], [1.8, 35.4, 1.1], (s * TAU) / 4);
  }
  b.color = [0.42, 0.42, 0.41];
  b.lathe([[31, 35.8], [17.4, 47]], [0, 0, 0], 8);
  for (const [u, v] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { b.color = WHITE; b.box([u * 24, v * 24, 35.8], [13.4, 13.4, 5]); onion(b, [u * 24, v * 24, 40.8], 6.3, 12.5, WHITE, { sides: 20 }); }
  b.color = WHITE;
  b.lathe([[16.6, 44], [16.6, 48.5], [15.4, 49.4], [15.4, 65], [16.8, 66.4], [16.8, 67.6]], [0, 0, 0], 40);
  for (let i = 0; i < 16; i++) { const a = (TAU * i) / 16; b.color = DARK; b.box([15.35 * Math.cos(a), 15.35 * Math.sin(a), 51], [0.35, 2.3, 12.6], a); b.color = shade_(WHITE, 1.05); const e = a + TAU / 32; b.box([15.6 * Math.cos(e), 15.6 * Math.sin(e), 49.4], [1, 1.1, 16], e); }
  b.color = GOLD;
  b.lathe([[14.6, 0], [15.6, 2.6], [15.9, 6], [15.2, 9.8], [13.2, 13.4], [9.8, 17], [5.6, 20.4], [2.6, 23.4], [1.1, 26.2], [0.4, 28]], [0, 0, 67.6], 40);
  b.box([0, 0, 95], [0.7, 0.7, 8.5]);
  b.box([0, 0, 100.2], [0.6, 4.6, 0.6]);
  b.box([0, 0, 98.4], [0.6, 2.4, 0.5]);
  return b;
}

/** Lenin, 100 m from boot to crown, facing -y with the right arm raised. */
function lenin(b, z0) {
  const parts = {
    legs: [limb([-5.6, -2.5, 4], [-5.2, 0, 44], 4.0, 6.0), limb([6.6, 2, 4], [5.0, 0, 44], 4.0, 6.0), egg([-6, -5.4, 2.4], [3.4, 6.8, 2.9]), egg([7.2, -0.8, 2.4], [3.4, 6.8, 2.9])],
    coat: limb([0, 3.4, 27], [0, 0.5, 58], 14.5, 12.0, [1.08, 0.80, 1]),
    chest: limb([0, 0.4, 50], [0, 0, 70], 12.4, 14.2, [1.02, 0.68, 1]),
    yoke: limb([-10.5, 0.6, 75.4], [10.5, 0.6, 75.4], 5.4, 5.4),
    neck: limb([0, 0.3, 78], [0, -0.8, 87], 4.2, 3.9),
    skull: egg([0, 0.2, 94.4], [5.3, 6.4, 5.7]),
    face: egg([0, -1.6, 90.4], [4.6, 5.2, 5.4]),
    cheeks: [egg([-2.7, -4.2, 90.4], [1.7, 1.8, 1.5]), egg([2.7, -4.2, 90.4], [1.7, 1.8, 1.5])],
    lip: limb([-1.7, -6.2, 88.5], [1.7, -6.2, 88.5], 0.75, 0.75),
    beard: limb([0, -4.9, 87.0], [0, -5.9, 84.2], 1.9, 0.7),
    nose: limb([0, -6.2, 92.6], [0, -7.35, 90.2], 0.5, 0.95),
    brow: limb([-2.9, -5.5, 93.2], [2.9, -5.5, 93.2], 0.75, 0.75),
    ears: [egg([-5.4, 0.2, 90.8], [0.7, 1.4, 1.9]), egg([5.4, 0.2, 90.8], [0.7, 1.4, 1.9])],
    right: [limb([-13.5, 0.4, 75.2], [-25.5, -7, 82], 5.0, 4.1), limb([-25.5, -7, 82], [-37, -14, 92.4], 4.1, 2.7), egg([-39.0, -15.2, 94.4], [2.6, 2.4, 2.6]), limb([-39.6, -15.6, 95.2], [-44.0, -18.6, 98.4], 0.95, 0.62), limb([-38.2, -16.8, 93.8], [-40.0, -18.6, 95.6], 0.9, 0.7)],
    left: [limb([13.6, 0.8, 74.6], [18.0, 1.0, 57], 5.0, 4.2), limb([18.0, 1.0, 57], [12.0, -10.2, 49], 4.2, 3.0), egg([11.0, -11.4, 48.2], [2.7, 2.3, 2.4]), egg([10.0, -12.8, 45.6], [4.2, 1.9, 2.6])],
  };
  const min = (l, x, y, z, k) => l.reduce((d, g) => blend(d, g(x, y, z), k), 1e3);
  const carve = (a, c, k) => -blend(-a, c, k);
  const field = (x, y, z) => {
    let coat = blend(parts.coat(x, y, z), parts.chest(x, y, z), 5);
    // the skirts part in front, and swing back
    const open = Math.max(0, 1 - Math.max(0, z - 30) / 26) * 6.2;
    const cut = Math.max(Math.abs(x) - open - 0.12 * Math.max(0, 40 - z), y - 1, 26 - z);
    coat = carve(coat, cut, 2.2);
    coat = carve(coat, z - 25.5 - 0.9 * Math.sin(x * 0.5), 1.8);
    coat += 0.42 * Math.sin(x * 0.72 + 0.6 * Math.sin(z * 0.1)) * Math.max(0, 1 - Math.max(0, z - 26) / 38) + 0.2 * Math.sin(z * 0.42 + x * 0.3);
    let d = blend(coat, parts.yoke(x, y, z), 5);
    d = blend(d, Math.min(...parts.right.slice(0, 2).map((g) => g(x, y, z))) + 0.22 * Math.sin((x + z) * 0.62), 3);
    d = blend(d, Math.min(...parts.left.slice(0, 2).map((g) => g(x, y, z))) + 0.22 * Math.sin(z * 0.62), 3);
    d = carve(d, Math.max((Math.abs(x) - (z - 60) * 0.26) * 0.96, y + 2.5), 1.6); // the open collar
    const shirt = limb([0, 0.6, 56], [0, 0.2, 80], 11.6, 5.0, [1, 0.66, 1])(x, y, z);
    d = blend(d, shirt, 0.6);
    d = blend(d, limb([0, -5.4, 80], [0, -7.6, 62], 0.9, 1.5, [1, 0.7, 1])(x, y, z), 0.5);
    d = blend(d, parts.neck(x, y, z), 1.5);
    d = Math.min(d, min(parts.legs, x, y, z, 2));
    let head = blend(parts.skull(x, y, z), parts.face(x, y, z), 2);
    head = blend(head, min(parts.cheeks, x, y, z, 0.5), 1.5);
    for (const e of [-1, 1]) head = Math.max(head, 0.95 - Math.hypot(x - e * 2.1, (y + 6.6) * 0.8, (z - 91.9) * 1.5));
    head = blend(head, parts.beard(x, y, z), 1.2);
    head = blend(head, parts.lip(x, y, z), 0.5);
    head = blend(head, parts.brow(x, y, z), 0.9);
    head = blend(head, parts.nose(x, y, z), 0.6);
    head = blend(head, min(parts.ears, x, y, z, 0.3), 0.6);
    d = blend(d, head, 0.8);
    d = blend(d, min(parts.right.slice(2), x, y, z, 0.7), 1);
    return blend(d, min(parts.left.slice(2), x, y, z, 0.7), 1);
  };
  const n = b.p.length;
  b.color = [0.50, 0.505, 0.51];
  clay(b, field, [-47, -22, -1], [25, 17, 102], 0.72);
  for (let i = n + 2; i < b.p.length; i += 3) b.p[i] += z0;
  return b;
}

/** One of the seven towers of 1947 to 1957. */
function sister(b, [x, y], h, turn) {
  const TONE = [0.60, 0.545, 0.46];
  const at = (u, v) => [x + u * Math.cos(turn) - v * Math.sin(turn), y + u * Math.sin(turn) + v * Math.cos(turn)];
  const k = h / 200;
  const box = (u, v, z, dx, dy, dz) => { b.color = TONE; b.box([...at(u * k, v * k), z * k], [dx * k, dy * k, dz * k], turn); b.color = shade_(TONE, 1.12); b.box([...at(u * k, v * k), (z + dz) * k], [(dx + 1.4) * k, (dy + 1.4) * k, 1.4 * k], turn); };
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

export async function make({ facts, load, stage }) {
  const f = facts["palace-of-soviets"];
  const { height: H, statue: STATUE } = f.size;
  const { square: SQUARE, round: ROUND, ribs: RIBS } = f.shape;
  const plan = await load("moscow.json");
  stage.camera.far = 22000;
  const scene = new T.Scene();
  const sky = new Air(scene, { ground: [0.34, 0.32, 0.29], shadow: 1200, map: 3072 });
  const set = sky.set.bind(sky);
  sky.set = (sun, o) => set(sun.applyAxisAngle(UP, TURN), o);
  const rnd = dice(1931);
  const uSnow = { value: 1 };
  const winter = { uniforms: { uSnow }, head: "uniform float uSnow;", snow: "uSnow" };

  // --- Moscow ------------------------------------------------------------------------------------------

  const PAINT = [[0.66, 0.54, 0.33], [0.62, 0.47, 0.30], [0.70, 0.66, 0.56], [0.55, 0.38, 0.27], [0.60, 0.55, 0.44], [0.50, 0.23, 0.15], [0.67, 0.58, 0.40], [0.52, 0.50, 0.44]];
  const facade = () => walls({ paint: PAINT, facade: [2.7, 3.5, 0.40, 0.56], litShare: 0.3, snow: uSnow, roof: [0.20, 0.19, 0.175], cap: "if (fract(vAux.z * 57.0) < 0.35) c = mix(c, vec3(0.13, 0.20, 0.13) * (0.8 + 0.4 * n), 1.0 - 0.8 * snow);" });
  const mid = (r) => [r.reduce((a, p) => a + p[0], 0) / r.length, r.reduce((a, p) => a + p[1], 0) / r.length];
  const [town, way] = [new Builder(), new Builder()]; // `way` stands where the palace would
  for (const o of read(plan)) {
    const [x, y] = mid(o.rings[0]);
    if (o.rings[0].every(([a, c]) => toEdge(a, c, KREMLIN) < 14)) continue;
    if (Math.max(Math.abs(x), Math.abs(y)) < 105) continue; // on the ground of the cathedral
    const up = hill(x, y);
    if (Math.hypot(x - 8, y + 893) < 25) o.height = 27;
    raise(o.rings[0].some(([a, c]) => a > -200 && a < (c < -240 ? 215 : 175) && c > -610 && c < 320) ? way : town, o, up > 0.5 ? up - 0.5 : 0, 0.8);
  }
  scene.add(town.mesh(facade()));
  const inWay = way.mesh(facade());
  scene.add(inWay);

  const old = new Builder();
  for (const [x, y, s] of plan.churches) {
    const z = hill(x, y);
    const royal = z > 3;
    if (Math.hypot(x + 30, y + 1403) < 12) continue; // St Basil's
    if (royal && s < 15 && Math.hypot(x - 11, y + 1042) < 5) { // the bell tower of Ivan the Great
      const W = [0.78, 0.76, 0.71];
      old.color = W;
      for (const [r, a, c] of [[8.4, 0, 27], [7.0, 27, 44], [5.8, 44, 56]]) { old.lathe([[r, a], [r, c - 1], [r + 0.6, c - 0.6], [r + 0.6, c], [r - 1.4, c]], [x, y, z], 8); }
      old.color = [0.07, 0.07, 0.08];
      for (let i = 0; i < 8; i++) for (const [r, h] of [[7.8, 18], [6.5, 36]]) { const a = (TAU * (i + 0.5)) / 8; old.box([x + r * Math.cos(a) * 0.96, y + r * Math.sin(a) * 0.96, z + h], [0.6, 1.8, 6], a); }
      onion(old, [x, y, z + 56], 5.4, 9, W, { sides: 20 });
      continue;
    }
    church(old, [x, y, z], s, { gold: royal || rnd() < 0.35 ? GOLD : [[0.10, 0.20, 0.13], [0.08, 0.13, 0.24], [0.19, 0.20, 0.21]][Math.floor(rnd() * 3)], tone: royal ? [0.78, 0.76, 0.71] : [[0.74, 0.72, 0.67], [0.68, 0.50, 0.32], [0.62, 0.27, 0.19]][Math.floor(rnd() * 2.6)], domes: royal || s > 24 ? 5 : 1, tower: !royal && s > 20 });
  }
  { // St Basil's
    const [x, y] = [-30, -1403];
    old.color = BRICK;
    old.lathe([[24, 0], [24, 7], [21, 8.5], [14, 9]], [x, y, 0], 8);
    old.lathe([[8, 8], [8, 28], [6.6, 30], [1.6, 50]], [x, y, 0], 8);
    onion(old, [x, y, 49], 2.4, 3, BRICK, { sides: 12, windows: false });
    const D = [[0.10, 0.30, 0.16], [0.50, 0.12, 0.08], [0.10, 0.18, 0.42], [0.55, 0.42, 0.10], [0.14, 0.34, 0.30], [0.45, 0.16, 0.10], [0.12, 0.26, 0.36], [0.40, 0.36, 0.14]];
    for (let i = 0; i < 8; i++) { const a = (TAU * i) / 8; const big = i % 2 === 0; const r = big ? 17 : 13.5; onion(old, [x + r * Math.cos(a), y + r * Math.sin(a), 8], big ? 4.6 : 3.3, big ? 17 : 11, i % 3 ? BRICK : [0.72, 0.68, 0.62], { gold: D[i], sides: 14 }); }
  }
  { // the wall and the towers of the Kremlin
    KREMLIN.forEach((p, i) => {
      const q = KREMLIN[(i + 1) % KREMLIN.length];
      const L = Math.hypot(q[0] - p[0], q[1] - p[1]);
      const turn = Math.atan2(q[1] - p[1], q[0] - p[0]);
      old.color = BRICK;
      old.box([(p[0] + q[0]) / 2, (p[1] + q[1]) / 2, -0.5], [L, 4.6, 12.5], turn);
      const n = Math.floor(L / 3.4);
      for (let k = 0; k < n; k++) { const t = (k + 0.5) / n; old.box([p[0] + (q[0] - p[0]) * t - Math.sin(turn) * -1.9, p[1] + (q[1] - p[1]) * t + Math.cos(turn) * -1.9, 12], [2.1, 0.8, 2.4], turn); }
    });
    for (const [x, y, h, roundish] of TOWERS) {
      const a = Math.PI / 6;
      old.color = BRICK;
      if (roundish) old.lathe([[8, 0], [7.4, h * 0.44], [8.2, h * 0.47], [8.2, h * 0.52], [5, h * 0.52], [5, h * 0.64]], [x, y, -0.5], 16);
      else { old.box([x, y, -0.5], [16, 14, h * 0.42], a); old.box([x, y, h * 0.42 - 0.5], [17, 15, 2.4], a); old.box([x, y, h * 0.42], [11, 10, h * 0.22], a); }
      old.color = [0.10, 0.17, 0.115];
      old.prism(Array.from({ length: 8 }, (_, i) => [x + (roundish ? 5.6 : 6.6) * Math.cos((TAU * i) / 8 + a), y + (roundish ? 5.6 : 6.6) * Math.sin((TAU * i) / 8 + a)]), h * 0.64 - 0.5, h * 0.95, { top: 0.09, about: [x, y] });
      old.color = GOLD;
      old.lathe([[0, 0], [0.7, 0.8], [0, h * 0.05 + 1]], [x, y, h * 0.94], 6);
    }
  }
  scene.add(old.mesh(stuff({ key: "sacred", ...winter, rough: 0.16, course: null })));

  // ground, green and river
  const uHole = { value: 0 };
  const uSite = { value: 0 };
  const uBare = { value: 0 };
  const uGarden = { value: 1 };
  const grounds = { uSnow, uHole, uSite, uBare, uGarden };
  const gHead = "uniform float uSnow, uHole, uSite, uBare, uGarden;";
  const dirt = /* glsl */ `
    c = mix(vec3(0.20, 0.19, 0.175), vec3(0.28, 0.265, 0.235), vnoise(w * 0.07)) * (0.82 + 0.36 * vnoise(w * 1.1));
    float r_ = length(w);
    { float away = ss(1900.0, 2300.0, length(w - vec2(0.0, -350.0))); vec3 roofs = mix(vec3(0.27, 0.245, 0.21), vec3(0.18, 0.18, 0.17), ss(0.4, 0.6, vnoise(w * 0.02))) * (0.75 + 0.5 * fbm(w * 0.05)); roofs = mix(roofs, vec3(0.105, 0.135, 0.07), ss(0.52, 0.64, fbm(w * 0.0011 + 4.0))); c = mix(c, roofs, away); }
    { vec3 mud = mix(vec3(0.27, 0.20, 0.13), vec3(0.18, 0.135, 0.09), fbm(w * 0.05)) * (0.75 + 0.5 * vnoise(w * 0.9)); c = mix(c, mud, uSite * ss(190.0, 150.0, r_ + 26.0 * vnoise(w * 0.03))); }
    if (uBare > 0.0) { vec3 sq = flags(w, px, 3.2) * 1.05; c = mix(c, sq, uBare * step(abs(w.x + 5.0), 215.0) * step(-600.0, w.y) * step(w.y, 330.0)); }
    float white = uSnow * ss(0.16, 0.42, fbm(w * 0.05) * 0.8 + 0.22 * vnoise(w * 0.7)); c = mix(c, vec3(0.70, 0.735, 0.79) * (0.9 + 0.12 * vnoise(w * 0.3)), white * 0.92);
    { vec2 a = abs(w); float path_ = max(ss(5.0 + px, 4.5, abs(max(a.x, a.y) - 64.0)), max(ss(3.4 + px, 3.0, min(a.x, a.y)) * step(max(a.x, a.y), 150.0), ss(3.0 + px, 2.6, abs(length(w) - 118.0)))) * step(56.0, max(a.x, a.y)) * uGarden; c = mix(c, vec3(0.40, 0.37, 0.33) * (0.85 + 0.3 * vnoise(w * 0.8)), path_ * 0.75); }`;
  const soil = ground({ key: "moscow", land: ["flags"], size: 1, uniforms: grounds, head: gHead, hole: "length(w) < uHole", color: dirt }).material;
  const floor_ = ground({ key: "beyond", land: ["flags"], size: 20000, z: -0.1, uniforms: grounds, head: gHead, hole: "length(w - vec2(0.0, -350.0)) < 1930.0", color: dirt });
  const quays = land(plan, soil, { top: 0, foot: -6 });
  quays.receiveShadow = true;
  scene.add(floor_, quays);
  const lawn = new Builder();
  const planted = [];
  for (const rings of plan.green) {
    const [outer, ...holes] = rings.map((r) => Array.from({ length: r.length / 2 }, (_, i) => [r[2 * i], r[2 * i + 1]]));
    if (outer.length < 3) continue;
    const c = mid(outer);
    if (Math.hypot(...c) < 210 || hill(...c) > 0) continue;
    lawn.flat(outer, holes, (q) => [...q, 0.12], [0, 0, 1]);
    const [x0, x1, y0, y1] = [Math.min(...outer.map((p) => p[0])), Math.max(...outer.map((p) => p[0])), Math.min(...outer.map((p) => p[1])), Math.max(...outer.map((p) => p[1]))];
    for (let i = 0; i < ((x1 - x0) * (y1 - y0)) / 170; i++) { const [x, y] = [rnd(x0, x1), rnd(y0, y1)]; if (inPoly(x, y, outer) && !holes.some((h) => inPoly(x, y, h))) planted.push([x, y, rnd(8, 14)]); }
  }
  const slope = []; // the hill inside the walls
  for (let i = -23; i < 40; i++) for (let j = -112; j < -52; j++) {
    const p = [[i, j], [i + 1, j], [i + 1, j + 1], [i, j + 1]].map(([u, v]) => [u * 12, v * 12]);
    if (p.every(([x, y]) => inPoly(x, y, KREMLIN))) slope.push(p.map(([x, y]) => [x, y, hill(x, y) + 0.05]));
    const [x, y] = [i * 12 + rnd(0, 12), j * 12 + rnd(0, 12)];
    const up = hill(x, y);
    if (up > 1 && up < 15 && rnd() < 0.5) planted.push([x, y, rnd(7, 12), up]);
  }
  const paved = new Builder();
  for (const p of slope) (p[0][2] > 17.6 ? paved : lawn).quad(...p);
  const top = new T.Mesh(paved.geometry(), soil);
  top.receiveShadow = true;
  scene.add(top);
  for (let y = -620; y < 260; y += 13) { const x = y > -300 ? -40 - (y + 300) * 0.24 : -40 + (y + 300) * 0.05; if (Math.hypot(x, y) > 150 && !(y > -240 && Math.abs(x) < 175)) planted.push([x, y, rnd(6, 9)]); }
  const green = ground({ key: "lawn", land: ["meadow"], size: 1, uniforms: { uSnow }, head: "uniform float uSnow;", color: "c = mix(vec3(0.11, 0.15, 0.055), vec3(0.16, 0.19, 0.075), vnoise(w * 0.05)) * (0.85 + 0.3 * vnoise(w * 0.5)); c = mix(c, vec3(0.74, 0.77, 0.82), uSnow * (0.75 + 0.25 * vnoise(w * 0.2)));" }).material;
  const grass = new T.Mesh(lawn.geometry(), green);
  grass.receiveShadow = true;
  scene.add(grass);
  const leafy = trees(planted, { kind: "far", tones: [[0.11, 0.155, 0.05], [0.14, 0.18, 0.06], [0.09, 0.13, 0.04]], snow: "0.0" });
  const bareTree = new Builder(); // the same trees without their leaves
  bareTree.color = [0.10, 0.085, 0.075];
  bareTree.beam([0, 0, 0], [0, 0, 0.55], 0.035, 0.035);
  for (let i = 0; i < 11; i++) { const [a, h] = [i * 2.4, 0.22 + 0.045 * i]; const l = 0.42 - 0.022 * i; bareTree.beam([0, 0, h], [l * 0.7 * Math.cos(a), l * 0.7 * Math.sin(a), h + l * 0.85], 0.014, 0.014); }
  const bare = flock(bareTree.geometry(), stuff({ key: "twigs" }), planted.map(([x, y, h, z = 0]) => [x, y, z, x, h, h]));
  const round = [];
  while (round.length < 240) { const [x, y] = [rnd(-150, 128), rnd(-150, 128)]; const m = Math.max(Math.abs(x), Math.abs(y)); if (m > 72 && Math.min(Math.abs(x), Math.abs(y)) > 7 && Math.abs(Math.hypot(x, y) - 118) > 5 && (x > -112 || y > 20)) round.push([x, y, 0, x, rnd(6, 10)]); }
  const garden = flock(bareTree.geometry(), stuff({ key: "twigs" }), round);
  scene.add(leafy, bare, garden);
  const water = new Water({ size: 5200, height: -4.2, swell: 0.4, deep: [0.026, 0.034, 0.032] });
  water.mesh.geometry = new T.RingGeometry(106, 2600, 72); // no water under the pit
  scene.add(water.mesh);

  const blocks = [];
  const plain = new Builder();
  plain.color = [1, 1, 1];
  plain.prism([[-0.5, -0.5], [0.5, -0.5], [0.5, 0.5], [-0.5, 0.5]], 0, 0.86);
  plain.color = [0.45, 0.46, 0.45];
  plain.prism([[-0.5, -0.5], [0.5, -0.5], [0.5, 0.5], [-0.5, 0.5]], 0.86, 1, { top: 0.8 });
  for (let i = 0; blocks.length < 5200 && i < 30000; i++) { const [a, r] = [rnd(0, TAU), 1960 + 4600 * rnd() ** 1.4]; const cell = Math.floor((r * Math.cos(a)) / 500) * 7 + Math.floor((r * Math.sin(a)) / 500) * 13; blocks.push([r * Math.cos(a), -350 + r * Math.sin(a), 0, ((cell * 0.618) % 1) * 1.57, rnd(26, 70), rnd(9, 24)]); }
  const beyond = flock(plain.geometry(), stuff({ key: "beyond", ...winter, rough: 0.2, window: [3, 3.6, 1.1, 2.0], lit: 0.25 }), blocks, () => shade_(PAINT[Math.floor(rnd() * 8)], rnd(0.75, 1)));
  beyond.castShadow = false;
  scene.add(beyond);

  const span = new Builder(); // the Great Stone Bridge, of 1938
  const deck_ = (t) => [-14 - 190 * t, -578, 1 + 5.5 * Math.sin(Math.PI * t)];
  for (let i = 0; i < 24; i++) {
    const [p, q] = [deck_(i / 24), deck_((i + 1) / 24)];
    const off = (o, y, z) => [o[0], o[1] + y, o[2] + z];
    span.color = [0.17, 0.165, 0.16];
    span.beam(p, q, 22, 1.2);
    span.color = [0.44, 0.43, 0.40];
    for (const e of [-1, 1]) { span.beam(off(p, e * 13, 0.2), off(q, e * 13, 0.2), 4.4, 1.2); span.beam(off(p, e * 15, 1.4), off(q, e * 15, 1.4), 0.4, 1.5); if (i % 2) { span.box(off(p, e * 11.6, 0.6), [0.24, 0.24, 7]); span.box(off(p, e * 11, 7.4), [0.4, 1.6, 0.3]); } }
    span.color = [0.30, 0.33, 0.33];
    if (i > 3 && i < 20) for (const y of [-13, -5, 5, 13]) { const arc = (t) => [deck_(t)[0], -578 + y, -3.4 + 7.4 * Math.sin((Math.PI * (t - 1 / 6)) / (2 / 3))]; span.beam(arc(i / 24), arc((i + 1) / 24), 1, 1.7); span.beam(arc(i / 24), off(p, y, -0.5), 0.5, 0.5); }
  }
  span.color = [0.46, 0.44, 0.40];
  for (const t of [1 / 6, 5 / 6]) span.box([deck_(t)[0], -578, -6], [9, 33, 8]);
  const stoneBridge = group(span.mesh(stuff({ key: "bridge", ...winter, snow: "uSnow * 0.6" })), traffic(car({ long: 4.8 }), Array.from({ length: 10 }, (_, i) => { const e = i % 2 ? 1 : -1; const [a, c] = e > 0 ? [0.16, 0.84] : [0.84, 0.16]; return { from: [...deck_(a).slice(0, 1), -578 + e * 5, 4.6], to: [...deck_(c).slice(0, 1), -578 + e * 5, 4.6], speed: 10, phase: i / 10, tint: [[0.04, 0.04, 0.05], [0.2, 0.06, 0.05], [0.1, 0.13, 0.17]][i % 3] }; }), { shade: null }));
  scene.add(stoneBridge);

  // --- the cathedral ----------------------------------------------------------------------------------------

  const church_ = cathedral().mesh(stuff({ key: "saviour", rough: 0.10, course: [2.4, 1.0, 0.12], ...winter, snow: "uSnow * step(diffuseColor.b, 0.45) * step(0.25, diffuseColor.b)", color: "if (c.r > 2.2 * c.b && c.r > 0.3) { pane = 0.30; }" }));
  scene.add(church_);
  const rubble = new Builder();
  rubble.color = [0.55, 0.51, 0.46];
  for (let i = 0; i < 900; i++) { const [a, r] = [rnd(0, TAU), 62 * Math.sqrt(rnd())]; const h = 13 * (1 - (r / 62) ** 1.6) * rnd(0.4, 1); const s = rnd(2, 8); rubble.color = shade_([0.60, 0.55, 0.49], rnd(0.55, 1.05)); rubble.beam([r * Math.cos(a), r * Math.sin(a), h - s * 0.7], [r * Math.cos(a) + rnd(-3, 3), r * Math.sin(a) + rnd(-3, 3), h + s * 0.4], s, s * rnd(0.5, 1)); }
  const heap = rubble.mesh(stuff({ key: "rubble", rough: 0.5 }));
  scene.add(heap);
  const cloudOf = (n, spread, size, lift) => Array.from({ length: n }, () => { const [a, r] = [rnd(0, TAU), spread * Math.sqrt(rnd())]; return [r * Math.cos(a), r * Math.sin(a), rnd(0, lift), rnd(size * 0.6, size * 1.3), rnd(0.5, 1)]; });
  const dust = puffs(cloudOf(90, 88, 80, 26), { color: "vec3(0.62, 0.56, 0.49) * (uCloudLit * 0.55 + uHorizon * 0.45)" });
  scene.add(dust);

  // --- foundations and steel ------------------------------------------------------------------------------------

  const site = new Builder();
  site.color = [0.30, 0.225, 0.15];
  site.lathe([[106, 0.05], [96, -13], [0, -13]].reverse(), [0, 0, 0], 48);
  site.color = [0.52, 0.51, 0.48];
  for (const [r0, r1] of [[66, 73], [78, 86]]) site.lathe([[r1, -13], [r1, -7], [r0, -7], [r0, -13]], [0, 0, 0], 64);
  site.color = [0.31, 0.22, 0.13];
  for (let i = 0; i < 16; i++) { const a = rnd(0, TAU); const r = rnd(112, 140); site.box([r * Math.cos(a), r * Math.sin(a), 0], [rnd(8, 18), 6, 4.4], a + 1.57); }
  const pit = site.mesh(stuff({ key: "pit", rough: 0.35, ...winter, side: T.DoubleSide }));
  scene.add(pit);
  const steel = new Works();
  const RED = [0.32, 0.115, 0.075];
  const N = 32;
  const tops = Array.from({ length: N }, (_, i) => 3 + Math.round(1.6 + 1.6 * Math.sin(i * 0.7) + rnd(-0.6, 0.6)));
  const post = (i, r, z) => { const a = (TAU * (i + 0.5)) / N; const k = r - Math.max(0, z) * 0.06; return [k * Math.cos(a), k * Math.sin(a), z]; };
  for (let level = 0; level < 7; level++) for (let i = 0; i < N; i++) {
    const j = (i + 1) % N;
    if (level > tops[i]) continue;
    const [z0, z1] = [-7 + level * 11, 4 + level * 11];
    const when = level * 1.0 + rnd(0, 0.7);
    steel.add(when, 0.3, (b) => {
      b.color = RED;
      const a = (TAU * (i + 0.5)) / N;
      for (const r of [69.5, 82]) for (const e of [-1, 1]) { const off = (p) => [p[0] - Math.sin(a) * e, p[1] + Math.cos(a) * e, p[2]]; b.beam(off(post(i, r, z0)), off(post(i, r, z1)), 0.7, 2.4); }
      for (const r of [69.5, 82]) b.beam(post(i, r, z0), post(i, r, z1), 1.6, 0.5);
      b.beam(post(i, 69.5, z1), post(i, 82, z1), 0.7, 1.3);
      b.beam(post(i, 69.5, z0), post(i, 82, z1), 0.5, 0.5);
      if (level <= tops[j]) for (const r of [69.5, 82]) { b.beam(post(i, r, z1), post(j, r, z1), 0.7, 1.4); if ((i + level) % 3 === 0) { b.beam(post(i, r, z0), post(j, r, z1), 0.4, 0.4); b.beam(post(j, r, z0), post(i, r, z1), 0.4, 0.4); } }
    }, { fall: 14 });
  }
  const frame = steel.mesh(stuff({ key: "steel", rough: 0.3, grain: 1, ...winter }));
  scene.add(frame);
  const crane = new Builder();
  crane.color = [1, 1, 1];
  const lattice = (p, q, w) => { const n = 9; for (const [u, v] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) crane.beam([p[0] + u * w, p[1] + v * w, p[2]], [q[0] + u * w * 0.5, q[1] + v * w * 0.5, q[2]], 0.28, 0.28); for (let i = 0; i < n; i++) { const m = (t, u, v) => [p[0] + (q[0] - p[0]) * t + u * w * (1 - t / 2), p[1] + (q[1] - p[1]) * t + v * w * (1 - t / 2), p[2] + (q[2] - p[2]) * t]; const s = i % 2 ? 1 : -1; crane.beam(m(i / n, -s, -1), m((i + 1) / n, s, -1), 0.16, 0.16); crane.beam(m(i / n, -s, 1), m((i + 1) / n, s, 1), 0.16, 0.16); } };
  lattice([0, 0, 0], [0, 0, 62], 1.6);
  lattice([1, 0, 14], [46, 0, 72], 1.1);
  crane.beam([0, 0, 62], [46, 0, 72], 0.14, 0.14);
  crane.beam([0, 0, 62], [-30, 16, 0], 0.14, 0.14);
  crane.beam([0, 0, 62], [-30, -16, 0], 0.14, 0.14);
  crane.beam([46, 0, 72], [46, 0, 26], 0.12, 0.12);
  crane.box([46, 0, 25], [0.8, 5, 0.8]);
  const cranes = [0, 1, 2, 3, 4, 5].map((i) => { const a = (TAU * i) / 6 + 0.3; const m = new T.Mesh(crane.geometry(), stuff({ key: "crane", rough: 0.3 })); m.position.set(96 * Math.cos(a), 96 * Math.sin(a), -0.5); m.castShadow = true; m.userData.a = a + Math.PI; return m; });
  const jib = group(...cranes);
  for (const m of cranes) { const c = m.geometry.attributes.color; for (let i = 0; i < c.count; i++) c.setXYZ(i, 0.20, 0.215, 0.20); }
  scene.add(jib);
  const gang = strollers(160, (r) => { const a = r(0, TAU); const k = r() < 0.5 ? r(110, 150) : r(20, 62); return [k * Math.cos(a), k * Math.sin(a), k < 100 ? -13 : 0]; }, { seed: 4, era: "hat", tones: DRESS.dark, stride: 12 });
  const lorries = [];
  for (let i = 0; i < 14; i++) { const x = -165 + rnd(-6, 6); lorries.push({ from: [x, 300, 0], to: [x + 25, -240, 0], speed: 7, phase: i / 14, tint: [[0.16, 0.18, 0.14], [0.25, 0.22, 0.16]][i % 2] }); }
  const loads = traffic(car({ long: 6, roof: null }), lorries, { shade: 0 });
  scene.add(gang, loads);

  // --- the palace -------------------------------------------------------------------------------------------------------

  const palace = new Works();
  const STONE = [0.63, 0.555, 0.465];
  const TRIM = [0.70, 0.63, 0.54];
  const step = (k) => 0.8 + k * 0.95;
  SQUARE.forEach(([w, z1], k) => {
    const z0 = k ? SQUARE[k - 1][1] : 0;
    const long = w + (k === 0 ? 150 : k === 1 ? 118 : 0);
    const cy = (long - w) / 2;
    palace.add(step(k), 0.95, (b) => {
      b.color = STONE;
      b.box([0, cy, z0], [w, long, z1 - z0]);
      b.color = TRIM;
      b.box([0, cy, z1 - 2.6], [w + 3, long + 3, 2.6]);
      b.box([0, cy, z0], [w + 2.4, long + 2.4, 2]);
      const side = (n, at, turn) => { // pilasters, with tall dark windows between them
        for (let i = 0; i <= n; i++) { const [x, y] = at(i / n, 0.9); b.color = TRIM; b.box([x, y, z0 + 2], [2.6, 2.2, z1 - z0 - 4.6], turn); if (i < n) { const [u, v] = at((i + 0.5) / n, 0.12); b.color = [0.05, 0.055, 0.065]; const [c, s] = [Math.cos(turn), Math.sin(turn)]; const h = (k === 0 ? 0.24 : 0.27) * (w / 30); b.quad([u - c * h, v - s * h, z0 + 4], [u + c * h, v + s * h, z0 + 4], [u + c * h, v + s * h, z1 - 5], [u - c * h, v - s * h, z1 - 5], Array(4).fill(LAMP)); } }
      };
      const n = 30;
      const nl = Math.round((long / w) * n);
      side(n, (t, o) => [-w / 2 + w * t, -w / 2 - o], 0);
      side(n, (t, o) => [w / 2 - w * t, long - w / 2 + o], Math.PI);
      side(nl, (t, o) => [w / 2 + o, -w / 2 + long * t], Math.PI / 2);
      side(nl, (t, o) => [-w / 2 - o, long - w / 2 - long * t], -Math.PI / 2);
    }, { foot: z0 });
  });
  ROUND.forEach(([d, z1], k) => {
    const z0 = k ? ROUND[k - 1][1] : SQUARE.at(-1)[1];
    const r = d / 2;
    const next = (ROUND[k + 1]?.[0] ?? 0) / 2;
    palace.add(step(SQUARE.length + k), 0.95, (b) => {
      b.color = STONE;
      b.lathe([[r, z0], [r, z1 - 3], [r + 1.6, z1 - 3], [r + 1.6, z1], [Math.max(next - 1, 0), z1]], [0, 0, 0], 96);
      const n = RIBS[k] || Math.round((TAU * r) / 9);
      const plain_ = !RIBS[k];
      for (let i = 0; i < n; i++) {
        const [a, e] = [(TAU * i) / n, (TAU * (i + 0.5)) / n];
        b.color = TRIM;
        if (plain_) b.box([(r + 0.5) * Math.cos(a), (r + 0.5) * Math.sin(a), z0], [1.6, 2.2, z1 - z0 - 3], a);
        else { b.box([r * Math.cos(a), r * Math.sin(a), z0], [3.4, 2.6, z1 - z0 - 5], a); b.box([(r - 0.2) * Math.cos(a), (r - 0.2) * Math.sin(a), z1 - 5], [2.6, 2.0, 7.4], a); }
        const h = ((TAU * r) / n) * 0.27;
        const [c, s] = [Math.cos(e), Math.sin(e)];
        const o = r + 0.12;
        b.color = [0.05, 0.055, 0.065];
        b.quad([c * o + s * h, s * o - c * h, z0 + 3], [c * o - s * h, s * o + c * h, z0 + 3], [c * o - s * h, s * o + c * h, z1 - 6], [c * o + s * h, s * o - c * h, z1 - 6], Array(4).fill(LAMP));
      }
    }, { foot: z0 });
  });
  palace.add(0.8, 0.95, (b) => {
    for (let i = 0; i < 6; i++) { b.color = shade_(TRIM, 0.94 + 0.02 * i); b.box([0, -132 - 4.5 * (6 - i), 0], [150, 9 * (6 - i), 2.6 * (i + 1)]); }
    for (let i = 0; i < 24; i++) { b.color = shade_(TRIM, 0.98); b.box([0, -133 - 1.1 * (24 - i), 0], [90, 2.2 * (24 - i), 0.65 * (i + 1)]); }
    for (const s of [-1, 1]) {
      b.color = STONE;
      b.box([s * 104, -168, 0], [46, 72, 21.5]);
      b.color = TRIM;
      b.box([s * 104, -168, 19], [49, 75, 2.6]);
      for (let i = 0; i < 9; i++) { b.box([s * 104 - s * 23.9, -200 + i * 8, 2], [2, 2.6, 17]); b.box([s * 104 + s * 23.9, -200 + i * 8, 2], [2, 2.6, 17]); }
      for (let i = 0; i < 6; i++) b.box([s * 104 - 20 + i * 8, -204.9, 2], [2.6, 2, 17]);
      b.box([s * 104, -204, 21.5], [20, 12, 5]);
    }
  });
  const tall = "if (vAux.z < -1.5) { float g = line(vWorld.z, 5.2, 0.6, px); c = mix(vec3(0.05, 0.058, 0.07), vec3(0.24, 0.17, 0.09), g); pane = 0.75 * (1.0 - g); }";
  const marble = () => stuff({ key: "granite", ...winter, rough: 0.13, course: [3.2, 1.6, 0.16], grain: 0.25, lit: 0.6, color: tall });
  const pile = palace.mesh(marble());
  const uTop = { value: 1e4 };
  const figure = lenin(new Builder(), H - STATUE).mesh(stuff({ key: "metal", uniforms: { uSnow, uTop }, head: "uniform float uSnow, uTop;", snow: "uSnow * 0.6", rough: 0.06, gloss: 0.24, color: "if (vWorld.z > uTop) discard; { vec2 g = vec2(vWorld.x + vWorld.y, vWorld.z); float j = max(line(g.x, 3.4, 0.03, px), line(g.y, 3.0, 0.03, px)); c *= 1.0 - 0.35 * j; }" }));
  const works = group(pile, figure);
  scene.add(works);
  const court = strollers(700, (r) => { const y = r(-400, -215); return Math.abs(y + 200) > 8 ? [r(-165, 180), y, 0] : null; }, { seed: 3, era: "plain", tones: [...DRESS.dark, ...DRESS.bright], stride: 20 });
  const parade = traffic(car({ long: 5 }), Array.from({ length: 24 }, (_, i) => ({ from: i % 2 ? [195, -430, 0] : [-150, -424, 0], to: i % 2 ? [-150, -430, 0] : [195, -424, 0], speed: 11, phase: rnd(), tint: [[0.03, 0.03, 0.035], [0.08, 0.09, 0.12], [0.16, 0.05, 0.04]][i % 3] })), { shade: 0 });
  scene.add(court, parade);

  // --- the great hall ----------------------------------------------------------------------------------------------------------

  const LIGHT = /* glsl */ `{ vec3 to = vec3(0.0, 0.0, 96.0) - vWorld; float down = 1.0 * max(dot(worldN, normalize(to)), 0.0); float cove = vWorld.z > 43.0 ? 1.25 * exp(-(vWorld.z - 43.0) / 24.0) * (0.55 + 0.45 * max(dot(worldN, -normalize(vec3(vWorld.xy, 0.0) + 1e-4)), 0.0)) : 0.0; float box_ = 0.55 * exp(-abs(vWorld.z - 24.0) / 5.0) * ss(56.0, 64.0, length(vWorld.xy)); outgoingLight = diffuseColor.rgb * (vec3(1.0, 0.86, 0.66) * (0.26 + down * 0.85 + cove + box_) + vec3(0.02, 0.03, 0.05)); }`;
  const room = new Builder();
  const CREAM = [0.70, 0.62, 0.49];
  room.color = [0.33, 0.055, 0.04];
  room.lathe([[21.2, 0.3], [0, 0.3]], [0, 0, 0], 64);
  for (let i = 0; i < 32; i++) { const [r0, r1] = [21 + i * 1.3, 22.3 + i * 1.3]; const z = 1.2 + i * 0.72; room.color = [0.42, 0.33, 0.22]; room.lathe([[r0, z - 0.72], [r0, z]], [0, 0, 0], 72, { flip: -1 }); room.color = [0.34, 0.06, 0.045]; room.lathe([[r1, z], [r0, z]], [0, 0, 0], 72); }
  room.color = CREAM;
  room.lathe([[62.6, 23.4], [62.6, 25], [65, 25], [65, 43], [62, 43.6], [62, 45.4], [64, 45.6]], [0, 0, 0], 96, { flip: -1 });
  const vault = Array.from({ length: 15 }, (_, i) => { const a = (i / 14) * 1.36; return [13 + 51 * Math.cos(a) ** 0.8 * 1, 45.6 + 53 * Math.sin(a) / Math.sin(1.36)]; });
  room.color = [0.66, 0.58, 0.46];
  room.lathe(vault, [0, 0, 0], 96, { flip: -1 });
  for (let i = 0; i < 32; i++) { // the columns, and their arms leaning in over the room
    const a = (TAU * (i + 0.5)) / 32;
    const at = ([r, z], d = 0) => [(r - d) * Math.cos(a), (r - d) * Math.sin(a), z];
    room.color = [0.76, 0.68, 0.54];
    room.lathe([[1.25, 0], [1.1, 18]], at([62.4, 25]), 14);
    for (let k = 0; k + 1 < vault.length; k++) room.beam(at(vault[k], 0.5), at(vault[k + 1], 0.5), 1.7 - k * 0.08, 1.5);
    room.color = [0.09, 0.06, 0.045];
    const e = (TAU * i) / 32;
    room.box([64.7 * Math.cos(e), 64.7 * Math.sin(e), 27], [0.6, 5.6, 13], e);
    room.color = [0.55, 0.37, 0.12];
    room.box([64.4 * Math.cos(e), 64.4 * Math.sin(e), 33], [0.4, 6.4, 0.7], e);
  }
  { // the platform
    room.color = [0.40, 0.055, 0.04];
    room.box([0, 13, 0], [22, 9, 1.8]);
    room.color = [0.30, 0.16, 0.08];
    room.box([0, 9.6, 1.8], [18, 1, 1]);
    room.box([0, 5.6, 0], [3, 2.4, 2.6]);
  }
  const inside = room.mesh(stuff({ key: "hall", rough: 0.08, side: T.DoubleSide, glow: LIGHT }), { cast: false });
  const crown = new Builder();
  crown.color = [1, 1, 1];
  crown.lathe([[28, 0], [0, 0]], [0, 0, 98.4], 48, { flip: -1 });
  const oculus = crown.mesh(stuff({ key: "oculus", side: T.DoubleSide, glow: "{ float r = length(vWorld.xy); float ring_ = line(r, 6.0, 0.35, 0.1), ray = line(atan(vWorld.y, vWorld.x) * 20.0, 3.927, 0.12, 0.05); outgoingLight = vec3(2.3, 1.8, 1.2) * (1.0 - 0.75 * max(ring_, ray)); }" }), { cast: false });
  const sitter = new Builder();
  sitter.color = [1, 1, 1];
  sitter.lathe([[0.24, 0], [0.25, 0.42], [0.07, 0.62]], [0, 0, 0], 5);
  sitter.color = [0.60, 0.42, 0.31];
  sitter.lathe([[0.05, 0.56], [0.115, 0.72], [0, 0.90]], [0, 0, 0], 5);
  const seated = [];
  for (let i = 0; i < 32; i++) { const r = 21.75 + i * 1.3; const n = Math.floor((TAU * r) / 0.52); for (let k = 0; k < n; k++) { const a = (TAU * k) / n; if (k % Math.floor(n / 16) < 2 || rnd() < 0.03) continue; seated.push([r * Math.cos(a), r * Math.sin(a), 1.55 + i * 0.72, a, rnd(0.94, 1.06)]); } }
  const COATS = [[0.10, 0.11, 0.13], [0.17, 0.14, 0.11], [0.30, 0.28, 0.24], [0.14, 0.16, 0.12], [0.24, 0.07, 0.055], [0.55, 0.52, 0.46], [0.09, 0.09, 0.10]];
  const crowd = flock(sitter.geometry(), stuff({ key: "sitting", rough: 0.05, glow: LIGHT }), seated, () => shade_(COATS[Math.floor(rnd() * 7)], rnd(0.8, 1.2)));
  crowd.castShadow = false;
  const bench = flock(sitter.geometry(), stuff({ key: "sitting", rough: 0.05, glow: LIGHT }), Array.from({ length: 21 }, (_, i) => [-10 + i, 12, 2.1, 0, 1.05]), () => COATS[0]);
  const speaker = flock(sitter.geometry(), stuff({ key: "sitting", rough: 0.05, glow: LIGHT }), [[0, 6.6, 1.6, 0, 1.6]], () => COATS[0]);
  const great = group(inside, oculus, crowd, bench, speaker);
  scene.add(great);

  // --- cloud, pool, towers -----------------------------------------------------------------------------------------------------------

  const layers = new Builder(); // a low ceiling of cloud, from the statue's knees up
  for (let i = 0; i < 14; i++) layers.lathe([[9000, 0], [0, 0]], [0, 0, 338 + i * 5], 48, { flip: -1 });
  const veil = new T.Mesh(layers.geometry(), shader({
    transparent: true, depthWrite: false, side: T.DoubleSide,
    vertexShader: "varying vec3 vWorld; void main(){ vWorld = position; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0); }",
    fragmentShader: `varying vec3 vWorld; void main(){ vec2 p = vWorld.xy + vec2(uClock * 5.0, uClock * 1.5); float n = fbm(p * 0.0052 + vWorld.z * 0.013) * 0.72 + 0.28 * fbm(p * 0.021 - vWorld.z * 0.03); float k = (vWorld.z - 338.0) / 65.0; float a = ss(0.46 - 0.42 * k, 0.66 - 0.36 * k, n) * (0.42 + 0.45 * k); if (a < 0.004) discard; vec3 c = uHorizon * mix(0.62, 1.0, 0.5 * k + 0.7 * n); gl_FragColor = vec4(hazed(c, cameraPosition, vWorld), a); }`,
  }));
  veil.frustumCulled = false;
  veil.renderOrder = 6;
  scene.add(veil);
  const flakes = new Builder();
  flakes.color = [1, 1, 1];
  flakes.lathe([[0, -0.022], [0.022, 0], [0, 0.022]], [0, 0, 0], 4);
  const snowing = traffic(flakes.geometry(), Array.from({ length: 5200 }, () => { const [x, y] = [rnd(-60, 80), rnd(-480, -330)]; return { from: [x, y, 40], to: [x + rnd(6, 14), y + rnd(-3, 5), 0], speed: rnd(1.6, 2.4), phase: rnd(), tint: [0.8, 0.82, 0.86] }; }), { shade: null });
  snowing.castShadow = false;
  scene.add(snowing);

  const R = 64.5;
  const basin = new Builder();
  basin.color = [0.55, 0.545, 0.52];
  basin.lathe([[R, -2.4], [R, 0.35], [R + 1.2, 0.35], [R + 1.2, 0.12], [96, 0.12], [96, 0.02], [128, 0.02]].reverse(), [0, 0, 0], 96);
  basin.lathe([[R, 0.35], [R, -2.4]], [0, 0, 0], 96);
  for (let i = 0; i < 8; i++) { const a = (TAU * i) / 8; basin.color = [0.60, 0.59, 0.56]; basin.beam([20 * Math.cos(a), 20 * Math.sin(a), 0], [R * Math.cos(a), R * Math.sin(a), 0], 1.4, 0.8); }
  basin.color = [0.62, 0.61, 0.58];
  basin.lathe([[10, -2], [10, 0.6], [8, 0.6], [8, 3.2], [0, 3.2]], [0, 0, 0], 8);
  basin.lathe([[20.6, -2], [20.6, 0.2], [19.4, 0.2], [19.4, -2]], [0, 0, 0], 48);
  for (let i = 0; i < 5; i++) for (const z of [3.2 + i * 2.4]) { basin.box([0, 0, z], [6 - i * 0.5, 6 - i * 0.5, 0.3]); for (const [u, v] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) basin.box([u * 2, v * 2, z], [0.3, 0.3, 2.4]); }
  for (let i = 0; i < 8; i++) { const a = (TAU * (i + 0.5)) / 8; const [x, y] = [104 * Math.cos(a), 104 * Math.sin(a)]; basin.color = [0.58, 0.60, 0.60]; basin.box([x, y, 0], [9, 30, 3.8], a); basin.color = [0.05, 0.06, 0.07]; basin.box([x, y, 1], [9.2, 27, 1.8], a); basin.color = [0.45, 0.46, 0.46]; const [p, q] = [90 * Math.cos(a), 90 * Math.sin(a)]; basin.beam([p, q, 0], [p, q, 16], 0.35, 0.35); basin.box([p, q, 16], [1.2, 2.6, 0.9], a); }
  const deck = basin.mesh(stuff({ key: "deck", ...winter, snow: "uSnow * ss(68.0, 76.0, length(vWorld.xy)) * 0.9", rough: 0.15, side: T.DoubleSide }));
  const sheet = new Builder();
  sheet.lathe([[R, -0.55], [0, -0.55]], [0, 0, 0], 96);
  const warm = sheet.mesh(stuff({ key: "warm", rough: 0, color: "{ float r = length(vWorld.xy); vec2 g = vWorld.xy + 0.7 * vec2(vnoise(vWorld.xy * 0.8 + uClock * 0.5), vnoise(vWorld.yx * 0.8 - uClock * 0.4)); float tile = max(line(g.x, 2.0, 0.07, px), line(g.y, 2.0, 0.07, px)); float web = pow(1.0 - abs(vnoise(g * 0.7 + uClock * 0.25) * 2.0 - 1.0), 5.0); c = mix(vec3(0.10, 0.40, 0.44), vec3(0.05, 0.27, 0.36), ss(20.0, 5.0, r)) * (0.9 + 0.5 * web - 0.2 * tile); float a = atan(vWorld.y, vWorld.x) * 8.0 / 6.28318; }", glow: "{ vec3 n = normalize(vec3(0.10 * (vnoise(vWorld.xy * 1.1 + uClock * 0.8) - 0.5), 0.10 * (vnoise(vWorld.yx * 1.1 - uClock * 0.7) - 0.5), 1.0)); vec3 rr = reflect(look, n); rr.z = abs(rr.z); outgoingLight = mix(outgoingLight, skyAt(rr), 0.05 + 0.85 * pow(1.0 - max(dot(-look, n), 0.0), 4.0)); }" }), { cast: false });
  const swim = new Builder();
  swim.color = [0.62, 0.43, 0.33];
  swim.lathe([[0.22, -0.22], [0.2, -0.05], [0.07, 0.04]], [0, 0, 0], 7);
  swim.color = [1, 1, 1];
  swim.lathe([[0.07, 0.02], [0.13, 0.14], [0.10, 0.26], [0, 0.32]], [0.04, 0, 0], 7);
  swim.color = [0.62, 0.43, 0.33];
  for (const e of [-1, 1]) swim.beam([0, e * 0.18, -0.1], [0.55, e * 0.36, -0.04], 0.08, 0.08);
  const laps = [];
  while (laps.length < 420) { const [a, r] = [rnd(0, TAU), rnd(23, 62)]; const sector = Math.abs(((a / TAU) * 8 + 8.5) % 1 - 0.5) * (TAU / 8) * r; if (sector < 3) continue; const b = rnd(0, TAU); const l = rnd(1.5, 5); laps.push({ from: [r * Math.cos(a), r * Math.sin(a), -0.5], to: [r * Math.cos(a) + l * Math.cos(b), r * Math.sin(a) + l * Math.sin(b), -0.5], back: true, speed: rnd(0.3, 0.8), phase: rnd(), tint: [[0.75, 0.74, 0.70], [0.6, 0.10, 0.07], [0.10, 0.22, 0.45], [0.09, 0.07, 0.05], [0.72, 0.55, 0.12]][Math.floor(rnd() * 5)] }); }
  const swimmers = traffic(swim.geometry(), laps, { shade: null, bob: 0.03 });
  const steam = puffs(Array.from({ length: 420 }, () => { const [a, r] = [rnd(0, TAU), 63 * Math.sqrt(rnd())]; return [r * Math.cos(a), r * Math.sin(a), 0, rnd(15, 32), rnd(0.10, 0.26)]; }), { rise: 15, speed: 0.10, drift: [0.9, 0.4] });
  const walkers = strollers(70, (r) => { const a = r(0, TAU); const k = r(68, 94); return [k * Math.cos(a), k * Math.sin(a), 0.12]; }, { seed: 12, era: "plain", tones: DRESS.dark, stride: 9 });
  const pool = group(deck, warm, swimmers, steam, walkers);
  scene.add(pool);

  const seven = new Builder();
  for (const [la, lo, h, a] of [[55.7030, 37.5308, 240, 0.8], [55.7515, 37.5657, 206, 1.2], [55.7462, 37.5842, 172, 0.5], [55.7592, 37.5807, 156, 2.0], [55.7739, 37.6519, 136, 0.4], [55.7693, 37.6490, 134, 1.0], [55.7472, 37.6432, 176, 0.9]]) {
    const [e, n] = [(lo - 37.6055) * 62830, (la - 55.7447) * 111340];
    sister(seven, [e * Math.cos(TURN) - n * Math.sin(TURN), e * Math.sin(TURN) + n * Math.cos(TURN)], h, a);
  }
  const retinue = seven.mesh(stuff({ key: "seven", ...winter, rough: 0.1, window: [3.2, 3.6, 1.3, 2.0], lit: 0.5 }));
  scene.add(retinue);
  const folk = strollers(140, (r) => { const a = r(0, TAU); const k = r(60, 74); const [x, y] = [k * Math.sign(Math.cos(a)) * (Math.abs(Math.cos(a)) > 0.7 ? 1 : Math.abs(Math.cos(a)) / 0.7), k * Math.sign(Math.sin(a)) * (Math.abs(Math.sin(a)) > 0.7 ? 1 : Math.abs(Math.sin(a)) / 0.7)]; return [x, y, 0]; }, { seed: 9, era: "plain", tones: DRESS.dark, stride: 14 });
  scene.add(folk);
  water.hide = [steam, dust, swimmers, walkers, gang, court, crowd, veil, snowing];

  // --- the flight ----------------------------------------------------------------------------------------------------------------------------

  const shots = [
    [
      [0, -96, -560, 10, 0, 0, 58, 46],
      [5, -112, -400, 15, 0, 0, 56, 48],
      [11, -168, -205, 30, 4, 0, 50, 54],
    ],
    [
      [11, -222, -120, 36, 0, 0, 46, 52],
      [23, -206, -186, 48, 6, 0, 30, 52],
    ],
    [
      [23, -205, -120, 62, 0, 4, 0, 52],
      [29, -60, -205, 58, 0, 6, 8, 52],
      [35, 120, -178, 74, 0, 4, 14, 52],
    ],
    [
      [35, 26, -1480, 74, 0, -40, 150, 46],
      [41, -50, -1180, 96, 0, -20, 180, 48],
      [48, -196, -790, 62, 0, 0, 205, 52],
    ],
    [
      [48, 30, -46, 27, -14, 30, 20, 62],
      [54, 14, -30, 14, -6, 22, 26, 66],
      [61, 2, -12, 3.6, -1, 6, 40, 74],
    ],
    [
      [61, 84, -330, 5, 0, -40, 110, 60],
      [66, 150, -240, 190, 0, 0, 250, 56],
      [70, 48, -146, 372, -4, 0, 372, 56],
      [74, -78, -78, 420, -14, -6, 405, 54],
    ],
    [
      [74, 30, -462, 2.2, 0, -80, 150, 62],
      [85, 4, -404, 2.2, 0, -60, 205, 62],
    ],
    [
      [85, -128, -166, 34, 0, 0, 22, 54],
      [95, -48, -198, 46, 0, 4, 6, 54],
    ],
    [
      [95, -62, -30, 5.2, 0, 4, -1, 58],
      [101, -58, -66, 13, 2, 4, -2, 56],
      [107, -14, -158, 66, 0, 8, 0, 54],
    ],
    [
      [107, -120, -330, 26, 4, 0, 46, 50],
      [113, -140, -470, 78, 60, 60, 46, 52],
      [121, -170, -720, 178, 330, 500, 40, 54],
    ],
  ];

  return flight({
    f, scene, sky, shots, water,
    fill: { height: H, statue: STATUE },
    near: (t) => ((t > 48 && t < 61) || (t > 74 && t < 85) || (t > 95 && t < 107) ? 0.3 : 3),
    orbit: { target: [0, 20, 170], radius: [120, 2400], start: [860, -2.0, 0.22], low: 5, fov: 50 },
    hours: [[0, 9.6], [11, 10.1], [11.1, 11.0], [23, 11.4], [23.1, 8.6], [35, 9.8], [35.1, 6.4], [48, 8.6], [61, 8.0], [74, 9.4], [74.1, 11], [85, 11.4], [85.1, 14.2], [95, 15.6], [95.1, 10.0], [107, 10.8], [107.1, 14.9], [121, 15.95]],
    declination: [[0, -22], [23, -22], [23.1, 14], [73.9, 14], [74.1, -20], [84.9, -20], [85.1, -8], [94.9, -8], [95.1, -17], [106.9, -17], [107.1, -18], [121, -18]],
    haze: [[0, 4200], [23, 4600], [23.1, 5200], [35, 6500], [73.9, 8000], [74.1, 1500], [84.9, 1500], [85.1, 2400], [95, 3000], [95.1, 2600], [107, 3400], [107.1, 9000], [121, 15000]],
    exposure: [[0, 1.25], [11, 1.1], [11.1, 1.05], [23, 1.05], [35, 1.1], [47.9, 1.08], [48, 1.15], [60.9, 1.15], [61, 1.05], [73.9, 1.05], [74.1, 1.0], [85, 1.0], [85.1, 1.25], [95, 1.35], [95.1, 1.1], [107, 1.1], [107.1, 1.2], [116, 1.5], [121, 1.6]],
    light: { tint: 1.4, fill: [[0, 1], [73.9, 1], [74.1, 1.25], [84.9, 1.25], [85.1, 1], [121, 1]] },
    each({ t, w, free }) {
      const at = (a, b) => !free && t >= a && t < b;
      const first = at(0, 23);
      const design = free || at(35, 85);
      const indoor = at(48, 61);
      uSnow.value = first ? 1 : at(74, 85) ? 1 : at(85, 95) ? 0.35 : at(95, 107) ? 1 : at(107, 200) ? 0.85 : 0;
      const k = Math.max(0, t - 14.2) / 4.6;
      church_.visible = at(0, 19) || at(107, 200);
      church_.position.z = first ? -108 * Math.min(k, 1) ** 1.9 : 0;
      church_.rotation.set(first ? 0.05 * Math.min(k, 1) : 0, first ? -0.07 * Math.min(k, 1) : 0, 0);
      heap.visible = at(16.5, 23);
      heap.scale.z = Math.max(0.01, smooth(16.5, 19, t));
      dust.visible = at(13.6, 23);
      dust.userData.show.value = smooth(13.7, 15.2, t) * (1 - 0.86 * smooth(17.5, 23, t));
      dust.scale.set(0.72 + 0.5 * smooth(13.7, 20, t), 0.72 + 0.5 * smooth(13.7, 20, t), 0.3 + 1.7 * smooth(13.7, 19, t));
      const site_ = at(23, 35) || at(85, 95);
      pit.visible = frame.visible = jib.visible = gang.visible = loads.visible = site_;
      steel.now.value = at(85, 95) ? ramp([[85, 8], [94.5, -0.2]], t) : ramp([[23, 0.2], [34, 8]], t);
      cranes.forEach((m, i) => { m.rotation.z = m.userData.a + 0.5 * Math.sin(w * 0.12 + i * 2); });
      uSite.value = site_ || at(16, 23) ? 1 : 0;
      uHole.value = site_ ? 105 : indoor ? 64 : at(95, 107) ? 66 : 0;
      uBare.value = design ? 1 : 0;
      uGarden.value = at(0, 16) || at(107, 200) ? 1 : 0;
      garden.visible = at(0, 23) || at(107, 200);
      works.visible = design && !indoor;
      const built = free || t > 47 ? 99 : (t - 35.3) * 1.4;
      palace.now.value = built;
      uTop.value = built > 11.5 ? 1e4 : H - STATUE + STATUE * smooth(9.4, 11.4, built);
      figure.visible = built > 9.4;
      inWay.visible = !design;
      court.visible = parade.visible = design && !indoor;
      great.visible = indoor;
      veil.visible = snowing.visible = at(74, 85);
      pool.visible = at(95, 107);
      retinue.visible = folk.visible = at(107, 200);
      leafy.visible = uSnow.value < 0.2;
      bare.visible = !leafy.visible;
      stoneBridge.visible = free || t > 23;
      water.mesh.visible = !indoor && !at(74, 85);
      air.uCloud.value = at(74, 85) ? 1.25 : first ? 0.62 : at(85, 95) ? 0.9 : 0.5;
      const close = at(23, 35) || at(85, 107);
      sky.focus.set(...(close ? [0, 0, 0] : at(74, 85) ? [0, -330, 0] : at(35, 48) ? [40, -560, 0] : [0, -90, 40]));
      sky.reach = close ? 230 : at(74, 85) ? 330 : at(35, 48) ? 900 : design ? 520 : at(107, 200) ? 420 : 330;
      return { shadows: at(13, 20) || site_ || at(35, 48) };
    },
  });
}
