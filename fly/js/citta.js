// Antonio Sant'Elia's new city: one stepped house, and then the street that it needs.

import { Air } from "./air.js";
import { Builder, TAU, dice } from "./build.js";
import { BARE, DRESS, LAMP, T, Works, beacon, car, flight, ground, hills, houses, person, puffs, ramp, shade, smooth, strollers, stuff, traffic } from "./kit.js";

export const stops = [
  { t: 0, title: "Sixteen drawings", text: "Antonio Sant’Elia was twenty-six when he showed these in Milan, in May 1914. He gave no site and no dimension. We have taken the size from the storeys, which makes this house about {height} m high, and set it down in the city he was drawing for." },
  { t: 13, title: "A house that leans back", text: "The front leans away from the street like the side of a dam. The lifts do not run inside it. They stand in front, in a tower of iron and glass." },
  { t: 26, title: "Going up", text: "A bridge joins the lifts to every floor. Because the wall leans away, each bridge is longer than the one below." },
  { t: 40, title: "Four levels of street", text: "Terraces for walkers are at the top. Decks for motor traffic step down below them, and a sunken road with rails runs along the bottom." },
  { t: 56, title: "One is not enough", text: "A single house of this kind could not have worked. Its lifts would have had only one street to stop at. The scheme begins to function when a whole district is built, and the drawings do not say who would build it." },
  { t: 71, title: "The power station", text: "He drew power stations with as much care as houses. This one is put together from several sheets, and its place at the end of the street is ours." },
  { t: 84, title: "Connections first", text: "Sant’Elia was killed near Monfalcone on 10 October 1916, aged twenty-eight. He had proposed to design the connections first, and to let the buildings lean back to make room." },
];

const RAKE = Math.tan((9 * Math.PI) / 180);
const S = 4; // a storey
const TOP = 13 * S;
const AXIS = -67; // the middle of the railway, about which the street is mirrored
const CONC = [0.44, 0.415, 0.37];
const PIER = [0.40, 0.345, 0.28];
const IRON = [0.115, 0.085, 0.07];
const RUST = [0.33, 0.13, 0.07];
const PANE = [0.035, 0.045, 0.055];

/** Things drawn in the house's own frame: x along the street, y away from it. */
const frame = (ox, oy, turn) => {
  const [c, s] = [Math.cos(turn), Math.sin(turn)];
  const at = (u, v, z) => [ox + c * u - s * v, oy + s * u + c * v, z];
  return { at, turn, box: (b, [u, v, z], d) => b.box(at(u, v, z), d, turn) };
};

/** The raked slab, 44 m long, its foot at y = 0. */
function slab(b, F, half = 22) {
  const { at } = F;
  const back = 27;
  b.color = CONC;
  const p = (x, y, z) => at(x, y, z);
  b.quad(p(-half, 0, 0), p(half, 0, 0), p(half, TOP * RAKE, TOP), p(-half, TOP * RAKE, TOP));
  b.quad(p(half, back, 0), p(-half, back, 0), p(-half, back, TOP), p(half, back, TOP));
  const bare = Array(4).fill(BARE);
  b.quad(p(half, 0, 0), p(half, back, 0), p(half, back, TOP), p(half, TOP * RAKE, TOP), bare);
  b.quad(p(-half, back, 0), p(-half, 0, 0), p(-half, TOP * RAKE, TOP), p(-half, back, TOP), bare);
  b.quad(p(-half, TOP * RAKE, TOP), p(half, TOP * RAKE, TOP), p(half, back, TOP), p(-half, back, TOP), bare);
}
function trim(b, F, half = 22) {
  const { at, box } = F;
  // the tall glass of the base, between ribs
  for (let i = 0; i < 16; i++) {
    const x = -half + 2.2 + ((2 * half - 4.4) * (i + 0.5)) / 16;
    b.color = PANE;
    b.quad(...[[x - 0.95, 0.7], [x + 0.95, 0.7], [x + 0.95, 11.2], [x - 0.95, 11.2]].map(([u, z]) => at(u, z * RAKE - 0.06, z)), Array(4).fill(i % 3 ? LAMP : BARE));
    b.color = CONC;
    b.beam(at(x + 1.24, -0.2, 0), at(x + 1.24, 11.6 * RAKE - 0.2, 11.6), 0.5, 0.42, [1, 0, 0]);
  }
  for (let j = 3; j <= 13; j++) {
    const z = j * S;
    b.color = shade(CONC, 1.06);
    box(b, [0, z * RAKE - 0.75, z - 0.25], [2 * half + 0.4, 1.7, 0.45]);
    if (j === 13) continue;
    b.color = shade(CONC, 0.94);
    box(b, [0, z * RAKE - 1.52, z + 0.2], [2 * half + 0.4, 0.14, 0.85]);
  }
  for (const s of [-1, 1]) for (const v of [9, 18]) { b.color = shade(CONC, 0.95); box(b, [s * (half + 0.3), v + 4, 0], [0.7, 1.6, TOP + 1.2]); }
}

/** The tower for the lifts, clear of the wall, with a bridge to each floor. */
const [TY, TW, NECK, HEAD] = [-8, 7, 24, 57];
function liftTower(b, F) {
  const { at, box } = F;
  b.color = PIER;
  box(b, [0, TY, 0], [TW, TW, NECK]);
  for (const s of [-1, 1]) box(b, [s * (TW / 2 - 0.4), TY, 0], [1.2, TW + 0.8, NECK + 0.4]);
  b.color = IRON;
  const w = TW / 2 - 0.4;
  for (const [u, v] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) box(b, [u * w, TY + v * w, NECK], [0.42, 0.42, HEAD - NECK]);
  for (let z = NECK; z <= HEAD; z += S) for (const [a, c] of [[[-1, -1], [1, -1]], [[1, -1], [1, 1]], [[1, 1], [-1, 1]], [[-1, 1], [-1, -1]]]) {
    b.beam(at(a[0] * w, TY + a[1] * w, z), at(c[0] * w, TY + c[1] * w, z), 0.26, 0.2);
    if (z + S <= HEAD && a[1] === c[1] && a[1] > 0) continue;
    if (z + S <= HEAD && a[0] === c[0]) b.beam(at(a[0] * w, TY + a[1] * w, z), at(c[0] * w, TY + c[1] * w, z + S), 0.12, 0.12);
  }
  for (const u of [-1, 0, 1]) for (const v of [-1]) for (const e of [-0.95, 0.95]) box(b, [u * 2.15 + e, TY + v * (w - 0.1), NECK], [0.09, 0.12, HEAD - NECK]);
  b.color = PIER;
  box(b, [0, TY, HEAD], [TW + 0.6, TW + 0.6, 0.9]);
  b.color = IRON;
  for (const u of [-1, 0, 1]) b.lathe([[1.1, HEAD + 0.9], [1.1, HEAD + 4], [1.25, HEAD + 4.1], [1.25, HEAD + 4.4], [0, HEAD + 4.4]], at(u * 2.3, TY, 0), 14);
  for (let j = 5; j < 13; j++) {
    const z = j * S;
    const [y0, y1] = [TY + TW / 2 - 0.3, z * RAKE - 1.4];
    b.color = shade(CONC, 1.04);
    box(b, [0, (y0 + y1) / 2, z - 0.3], [3.2, y1 - y0, 0.42]);
    b.color = IRON;
    for (const t of [-1.5, 1.5]) {
      b.beam(at(t, y0, z + 1.1), at(t, y1, z + 1.1), 0.09, 0.09);
      b.beam(at(t, y0, z + 0.6), at(t, y1, z + 0.6), 0.05, 0.05);
      b.beam(at(t, y0, z - 1.5), at(t, y1, z - 0.4), 0.18, 0.18);
      const n = Math.max(2, Math.round((y1 - y0) / 1.5));
      for (let i = 0; i <= n; i++) b.beam(at(t, y0 + ((y1 - y0) * i) / n, z), at(t, y0 + ((y1 - y0) * i) / n, z + 1.1), 0.06, 0.06);
    }
  }
}
function towerGlass(b, F) {
  const { at } = F;
  const w = TW / 2 - 0.3;
  b.color = [0.5, 0.6, 0.62];
  for (const [a, c] of [[[-1, -1], [1, -1]], [[1, -1], [1, 1]], [[-1, 1], [-1, -1]]]) b.quad(at(a[0] * w, TY + a[1] * w, NECK), at(c[0] * w, TY + c[1] * w, NECK), at(c[0] * w, TY + c[1] * w, HEAD), at(a[0] * w, TY + a[1] * w, HEAD));
}

/** A pair of lattice trusses with a deck between, from (y0) to (y1) at height z. */
function girder(b, F, x, y0, y1, z, high, wide, bays) {
  const { at, box } = F;
  b.color = shade(CONC, 0.9);
  box(b, [x, (y0 + y1) / 2, z - 0.4], [wide, Math.abs(y1 - y0), 0.4]);
  b.color = RUST;
  for (const s of [-1, 1]) {
    const u = x + (s * wide) / 2;
    for (const h of [0.1, high]) b.beam(at(u, y0, z + h), at(u, y1, z + h), 0.32, 0.3);
    for (let i = 0; i < bays; i++) {
      const [a, c] = [i, i + 1].map((k) => y0 + ((y1 - y0) * k) / bays);
      b.beam(at(u, a, z + (i % 2 ? high : 0)), at(u, c, z + (i % 2 ? 0 : high)), 0.2, 0.2);
      b.beam(at(u, c, z), at(u, c, z + high), 0.14, 0.14);
    }
  }
}
function crossing(b, F) {
  const { at, box } = F;
  girder(b, F, 0, TY - TW / 2, -36.5, 15, 3.2, 4, 8);
  b.color = PIER;
  box(b, [0, -41, -10], [9, 9, 20]);
  b.color = IRON;
  box(b, [0, -41, 10], [8, 8, 0.4]);
  box(b, [0, -41, 21.4], [8.6, 8.6, 0.6]);
  for (let i = 0; i <= 4; i++) for (const s of [-1, 1]) { box(b, [-3.8 + 1.9 * i, -41 + s * 3.8, 10], [0.26, 0.26, 11.6]); box(b, [s * 3.8, -44.8 + 1.9 * i, 10], [0.26, 0.26, 11.6]); }
  b.color = PANE;
  b.quad(...[[-3.7, -44.7], [3.7, -44.7]].flatMap(([u, v]) => [at(u, v, 10.4)]), at(3.7, -44.7, 21.4), at(-3.7, -44.7, 21.4), Array(4).fill(LAMP));
  b.quad(at(3.7, -37.3, 10.4), at(-3.7, -37.3, 10.4), at(-3.7, -37.3, 21.4), at(3.7, -37.3, 21.4), Array(4).fill(LAMP));
  b.quad(at(3.7, -44.7, 10.4), at(3.7, -37.3, 10.4), at(3.7, -37.3, 21.4), at(3.7, -44.7, 21.4), Array(4).fill(LAMP));
  b.quad(at(-3.7, -37.3, 10.4), at(-3.7, -44.7, 10.4), at(-3.7, -44.7, 21.4), at(-3.7, -37.3, 21.4), Array(4).fill(LAMP));
  b.color = PIER;
  for (const s of [-1, 1]) b.lathe([[1.7, 22], [0.8, 31], [0.95, 31.2], [0.95, 31.8], [0, 31.8]], at(0, -41 + s * 2.2, 0), 4, { from: TAU / 8 + F.turn, to: TAU / 8 + F.turn + TAU });
  girder(b, F, 0, -45.5, AXIS, 2, 2.4, 3.2, 6);
}

/** One side of the street from x0 to x1: decks, retaining walls with splayed openings, lamps. */
const DECKS = [[27, -17, 0], [-17, -33, -5], [-33, -50, -10], [-50, AXIS, -15]];
function decks(b, F, x0, x1, lamps) {
  const { at, box } = F;
  const mid = (x0 + x1) / 2;
  DECKS.forEach(([y1, y0, z], i) => {
    b.color = i === 3 ? [0.20, 0.18, 0.155] : shade(CONC, 0.92 - 0.06 * i);
    b.quad(at(x0, y0, z), at(x1, y0, z), at(x1, y1, z), at(x0, y1, z));
    if (i === 3) return;
    const low = DECKS[i + 1][2];
    b.color = shade(CONC, 0.86);
    b.quad(at(x0, y0, low), at(x1, y0, low), at(x1, y0, z), at(x0, y0, z));
    box(b, [mid, y0 + 0.2, z], [x1 - x0, 0.3, 1.05]);
    const n = Math.round((x1 - x0) / 19);
    for (let k = 0; k < n; k++) {
      const x = x0 + ((k + 0.5) * (x1 - x0)) / n;
      b.color = [0.05, 0.045, 0.04];
      b.quad(at(x - 5, y0 - 0.06, low), at(x + 5, y0 - 0.06, low), at(x + 3.4, y0 - 0.06, z - 1.2), at(x - 3.4, y0 - 0.06, z - 1.2), Array(4).fill(k % 3 ? BARE : LAMP));
      b.color = shade(CONC, 1.05);
      for (const s of [-1, 1]) b.beam(at(x + s * 5.2, y0 - 0.2, low), at(x + s * 3.55, y0 - 0.2, z - 1.0), 0.5, 0.4, [1, 0, 0]);
      const u = x + 9.5;
      b.color = IRON;
      b.tube([at(u, y0 + 0.7, z), at(u, y0 + 0.7, z + 5.4)], (t) => 0.12 - 0.05 * t, 5);
      lamps.push(at(u, y0 + 0.7, z + 5.7));
    }
  });
  // rails and half the platform
  b.color = [0.30, 0.29, 0.28];
  for (const y of [-54, -55.5, -60, -61.5]) box(b, [mid, y, -15], [x1 - x0, 0.09, 0.16]);
  b.color = shade(CONC, 0.95);
  box(b, [mid, AXIS + 1.25, -15], [x1 - x0, 2.5, 0.85]);
}

export async function make({ facts, stage }) {
  void stage;
  const f = facts["citta-nuova"];
  const scene = new T.Scene();
  const sky = new Air(scene, { ground: [0.30, 0.27, 0.22], shadow: 200, map: 3072 });
  const rnd = dice(1914);
  const GROW = 56.5;
  const [L0, L1] = [-62, 110]; // the stretch in the drawing
  const LONG = 482;

  // --- the first stretch, as drawn, and the rest that comes later -----------------------------------

  const early = 0;
  const set = { conc: new Works(), trim: new Works(), glass: new Works() };
  const lamps = [];
  const later = [];
  const HOUSES = [[-8, 0, early], [62, 0, early]];
  for (let i = -6; i <= 6; i++) for (const side of [0, 1]) {
    const x = -8 + 70 * i;
    if (!side && (i === 0 || i === 1)) continue;
    HOUSES.push([side ? -x - 16 + 0 : x, side, GROW + 1 + 0.32 * Math.abs(i) + 0.5 * side + rnd(0, 0.3)]);
  }
  const spots = [];
  for (const [x, side, start] of HOUSES) {
    const F = side ? frame(x, 2 * AXIS, Math.PI) : frame(x, 0, 0);
    const span = start ? 1.8 : 0.01;
    set.conc.add(start, span, (b) => slab(b, F));
    set.trim.add(start, span, (b) => { trim(b, F); liftTower(b, F); });
    set.glass.add(start, span, (b) => towerGlass(b, F));
    spots.push([F, start]);
    if (Math.round((x + 8) / 70) % 2 === 0) set.trim.add(start ? start + 1.2 : 0, span, (b) => crossing(b, F), { foot: -15 });
  }
  // decks: the drawn stretch, and then the street in both directions and its other side
  const stretch = (start, F, x0, x1) => {
    const mine = [];
    set.trim.add(start, start ? 1.2 : 0.01, (b) => decks(b, F, x0, x1, mine), { foot: -15 });
    (start ? later : lamps).push(...mine);
  };
  const [north, south] = [frame(0, 0, 0), frame(0, 2 * AXIS, Math.PI)];
  stretch(0, north, L0, L1);
  stretch(GROW + 0.2, south, L0, L1);
  for (const F of [north, south]) { stretch(GROW + 0.5, F, L1, LONG); stretch(GROW + 0.5, F, -LONG, L0); }
  // the high-level street on its pylons
  const high = (x0, x1, y, start) => {
    set.trim.add(start, start ? 1.4 : 0.01, (b) => {
      b.color = shade(CONC, 0.96);
      b.box([(x0 + x1) / 2, y, 8], [x1 - x0, 6.4, 1.6]);
      for (const s of [-1, 1]) b.box([(x0 + x1) / 2, y + s * 3.1, 9.6], [x1 - x0, 0.25, 1.1]);
      for (let x = x0 + 18; x < x1; x += 62) {
        b.color = PIER;
        const q = (k, w) => [[x - w, y - w * 0.9, k], [x + w, y - w * 0.9, k], [x + w, y + w * 0.9, k], [x - w, y + w * 0.9, k]];
        const [a, c] = [q(-10, 5), q(17, 4.2)];
        for (let i = 0; i < 4; i++) b.quad(a[i], a[(i + 1) % 4], c[(i + 1) % 4], c[i]);
        b.quad(...c);
        b.color = IRON;
        b.box([x, y, 17], [5, 5, 6.4]);
        b.color = PIER;
        b.box([x, y, 23.4], [5.8, 5.8, 0.7]);
      }
    }, { foot: -10 });
  };
  high(12, 110, -41, 0);
  high(110, LONG, -41, GROW + 2);
  high(-LONG, -62 + 12, 2 * AXIS + 41, GROW + 2.4);
  high(-50, LONG, 2 * AXIS + 41, GROW + 2.6);

  // the raw sides of the cutting: round the first stretch, and then at the far ends
  const raw = (x0, x1, y0) => {
    const b = new Builder();
    b.color = shade(CONC, 0.8);
    if (y0 > -100) b.quad([x1, y0, -15], [x0, y0, -15], [x0, y0, 0.02], [x1, y0, 0.02]);
    b.quad([x0, y0, -15], [x0, 27, -15], [x0, 27, 0], [x0, y0, 0], Array(4).fill(BARE));
    b.quad([x1, 27, -15], [x1, y0, -15], [x1, y0, 0], [x1, 27, 0], Array(4).fill(BARE));
    if (y0 > -100) for (let x = x0 + 9; x < x1; x += 19) { b.color = shade(CONC, 0.95); b.beam([x, y0 + 1.6, -15], [x, y0 + 0.2, 0], 1.2, 0.9, [1, 0, 0]); }
    b.color = shade(CONC, 1.05);
    if (y0 > -100) b.box([(x0 + x1) / 2, y0 - 0.2, 0], [x1 - x0, 0.4, 1.1]);
    return b.mesh(stuff({ key: "raw", rough: 0.4, grain: 0.6, grime: 0.2, color: "{ float h = line(q.y, 0.9, 0.012, px); c *= 1.0 - 0.14 * h; }" }));
  };
  const [cut, ends] = [raw(L0, L1, AXIS), raw(-LONG, LONG, 2 * AXIS - 27)];
  scene.add(cut, ends);

  // --- taller blocks behind, and the power station ------------------------------------------------------

  const back = set.conc;
  for (let i = -5; i <= 5; i++) for (const side of [0, 1]) {
    if (rnd() < 0.18) continue;
    const F = side ? frame(-(-8 + 74 * i), 2 * AXIS - 70, Math.PI) : frame(-8 + 74 * i, 70, 0);
    const s = GROW + 2.6 + 0.34 * Math.abs(i) + 0.4 * side;
    back.add(s, 2, (b) => slab(b, F, 24));
    set.trim.add(s, 2, (b) => { trim(b, F, 24); liftTower(b, F); });
  }
  const PX = 640;
  const PS = GROW + 4;
  const station = (b) => {
    const wall = (x, y, w, d, h, lean = 0.09, tone = CONC) => {
      const q = (z) => { const k = z * lean; return [[x - w / 2 + k, y - d / 2 + k, z], [x + w / 2 - k, y - d / 2 + k, z], [x + w / 2 - k, y + d / 2 - k, z], [x - w / 2 + k, y + d / 2 - k, z]]; };
      const [a, c] = [q(0), q(h)];
      b.color = tone;
      for (let i = 0; i < 4; i++) b.quad(a[i], a[(i + 1) % 4], c[(i + 1) % 4], c[i], Array(4).fill(BARE));
      b.quad(...c, Array(4).fill(BARE));
    };
    wall(PX, AXIS, 90, 150, 26, 0.12, PIER);
    wall(PX + 6, AXIS, 62, 112, 58, 0.1);
    wall(PX + 14, AXIS, 40, 74, 84, 0.07);
    for (const s of [-1, 1]) wall(PX - 26, AXIS + s * 40, 34, 26, 66, 0.07);
    // a round turbine hall in front, between buttresses, with tall lights
    b.color = shade(CONC, 1.04);
    b.lathe([[30, 0], [30, 34], [31, 34.4], [31, 36], [26, 36], [24, 43], [16, 49], [0, 51.5]], [PX - 40, AXIS, 0], 48);
    for (let i = 0; i < 15; i++) {
      const a = Math.PI / 2 + (Math.PI * (i + 0.5)) / 15;
      const at = (r, t, z) => [PX - 40 + r * Math.cos(t), AXIS + r * Math.sin(t), z];
      b.color = PANE;
      b.quad(at(30.2, a - 0.062, 6), at(30.2, a + 0.062, 6), at(30.2, a + 0.062, 31), at(30.2, a - 0.062, 31), Array(4).fill(LAMP));
      const e = a + Math.PI / 30;
      b.color = shade(CONC, 0.95);
      b.beam(at(34, e, 0), at(30.4, e, 34), 1.5, 2.4, [-Math.sin(e), Math.cos(e), 0]);
    }
    // four chimneys
    b.color = PIER;
    for (const [u, v] of [[10, -20], [10, 20], [30, -20], [30, 20]]) b.lathe([[7.2, 60], [5.2, 150], [6, 150.6], [6, 154], [4.8, 154], [4.8, 150]], [PX + u, AXIS + v, 0], 24);
    // the pipes that feed it, and the pylons that carry the current away
    b.color = RUST;
    for (const s of [-1, 1]) for (const k of [0, 1, 2]) b.tube([[PX + 60, AXIS + s * (30 + 7 * k), 2], [PX + 46, AXIS + s * (30 + 7 * k), 10], [PX + 32, AXIS + s * (28 + 6 * k), 40]], 2.3, 10);
    b.color = IRON;
    for (const s of [-1, 1]) for (const x of [PX - 70, PX - 150, PX - 240]) {
      const y = AXIS + s * 112;
      for (const [u, v] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) b.beam([x + 4 * u, y + 4 * v, 0], [x + 0.6 * u, y + 0.6 * v, 74], 0.4, 0.4);
      for (let z = 0; z < 70; z += 7) { const [k, l] = [4 - 3.4 * (z / 74), 4 - 3.4 * ((z + 7) / 74)]; for (const e of [-1, 1]) { b.beam([x - k, y + e * k, z], [x + l, y + e * l, z + 7], 0.2, 0.2); b.beam([x + e * k, y - k, z], [x + e * l, y + l, z + 7], 0.2, 0.2); } }
      for (const z of [58, 66]) b.beam([x, y - 9, z], [x, y + 9, z], 0.5, 0.6);
    }
  };
  set.trim.add(PS, 2.6, station);
  const wires = new Works();
  wires.add(PS + 2, 1.4, (b) => {
    b.color = [0.06, 0.05, 0.05];
    for (const s of [-1, 1]) for (const z of [58, 66]) for (const e of [-8.6, -4.6, 4.6, 8.6]) for (const [p, q] of [[PX - 20, PX - 70], [PX - 70, PX - 150], [PX - 150, PX - 240]]) {
      const y = AXIS + s * 112 + e;
      const n = 6;
      for (let i = 0; i < n; i++) { const h = (k) => z - 0.6 - 9 * (k / n) * (1 - k / n) * 2; b.beam([p + ((q - p) * i) / n, y, h(i)], [p + ((q - p) * (i + 1)) / n, y, h(i + 1)], 0.12, 0.12, [0, 0, 1], false); }
    }
  }, { foot: 58 });

  // --- finishes ----------------------------------------------------------------------------------------------

  const board = "{ float h = line(q.y, 0.9, 0.012, px); c *= 1.0 - 0.14 * h; }";
  const pools = `if (lies) { float yy = abs(vLocal.y - ${AXIS.toFixed(1)}), best = min(abs(yy - 49.3), min(abs(yy - 33.3), abs(yy - 16.3))); float sx = abs(fract((vLocal.x - 0.5) / 19.1) - 0.5) * 19.1; outgoingLight += diffuseColor.rgb * vec3(2.6, 1.7, 0.85) * uNight * exp(-(sx * sx + best * best) * 0.022) * step(vLocal.z, 1.0); }`;
  const conc = set.conc.mesh(stuff({ key: "nuova", window: [3.3, S, 1.75, 2.35, 0.35], foot: 12, lit: 0.42, rough: 0.35, grain: 0.7, grime: 0.24, color: board }));
  const rest = set.trim.mesh(stuff({ key: "nuovat", rough: 0.35, grain: 0.8, grime: 0.18, side: T.DoubleSide, color: board, glow: pools }));
  const glass = set.glass.mesh(stuff({ key: "liftglass", gloss: 0.7, transparent: true, opacity: 0.22, depthWrite: false, side: T.DoubleSide }), { cast: false });
  const cable = wires.mesh(stuff({ key: "wire" }), { cast: false });
  scene.add(conc, rest, glass, cable);
  const works = [set.conc, set.trim, set.glass, wires];

  const bulb = (list) => {
    const b = new Builder();
    for (const p of list) b.lathe([[0, -0.32], [0.3, 0], [0, 0.32]], p, 6);
    return b.mesh(beacon([1.0, 0.72, 0.4], { night: 5, day: 0.5 }), { cast: false });
  };
  const [bulbs, moreBulbs] = [bulb(lamps), bulb(later)];
  const tops = [];
  for (const [F] of spots) for (const u of [-2.3, 0, 2.3]) tops.push(F.at(u, TY, HEAD + 4.8));
  const heads = bulb(tops.slice(0, 6));
  const moreHeads = bulb(tops.slice(6));
  const chimneys = bulb([[10, -20], [10, 20], [30, -20], [30, 20]].flatMap(([u, v]) => [0, 1, 2, 3].map((k) => [PX + u + 6 * Math.cos((k * TAU) / 4), AXIS + v + 6 * Math.sin((k * TAU) / 4), 152])));
  scene.add(bulbs, moreBulbs, heads, moreHeads, chimneys);

  // --- Milan ---------------------------------------------------------------------------------------------------

  const uCut = { value: new T.Vector4(L0, L1, AXIS, 27) };
  scene.add(ground({
    key: "citta", land: ["flags", "earth", "fields"], size: 26000, uniforms: { uCut }, head: "uniform vec4 uCut;",
    hole: "w.x > uCut.x && w.x < uCut.y && w.y > uCut.z && w.y < uCut.w",
    color: /* glsl */ `float r = length(w); vec3 town = mix(vec3(0.27, 0.25, 0.215), earth(w, px, d) * 0.8, 0.35) * (0.8 + 0.4 * fbm(w * 0.03)); c = mix(town, fields(w, px, d), ss(3300.0, 4300.0, r + 500.0 * vnoise(w * 0.002)));
      vec3 paved = flags(w, px, 1.6) * 0.95; c = mix(c, paved, ss(${(LONG + 14).toFixed(1)}, ${(LONG + 8).toFixed(1)}, abs(w.x)) * ss(150.0, 145.0, abs(w.y - ${AXIS.toFixed(1)})) * step(uCut.z, -100.0));`,
  }));
  scene.add(hills({ from: 11000, to: 17500, high: 1250, seed: 4, color: [0.18, 0.20, 0.22], gap: (a) => 0.12 + 0.88 * smooth(-0.1, 0.5, Math.sin(a)) }));
  const WALLS = [[0.52, 0.40, 0.25], [0.50, 0.44, 0.34], [0.46, 0.33, 0.22], [0.55, 0.47, 0.34], [0.42, 0.37, 0.30]];
  const TILES = [[0.32, 0.15, 0.09], [0.28, 0.14, 0.09], [0.36, 0.19, 0.12]];
  const old = [];
  const doomed = [];
  const [cs, sn] = [Math.cos(0.22), Math.sin(0.22)];
  for (let i = -30; i <= 34; i++) for (let j = -30; j <= 30; j++) {
    const [u, v] = [i * 92 + 14 * Math.sin(j * 1.7), j * 78 + 12 * Math.sin(i * 1.3)];
    const [cx, cy] = [u * cs - v * sn + 60, u * sn + v * cs - 60];
    const r = Math.hypot(cx, cy);
    if (r > 2600 + 300 * Math.sin(i * 0.9 + j * 0.5) || rnd() < 0.05 + r / 7000) continue;
    const [w, d] = [rnd(62, 78), rnd(50, 64)];
    const high = rnd(12, 21);
    const wall = WALLS[Math.floor(rnd() * 5)];
    const parts = [[0, -d / 2 + 6, w, 0], [0, d / 2 - 6, w, 0], [-w / 2 + 6, 0, d - 24, Math.PI / 2], [w / 2 - 6, 0, d - 24, Math.PI / 2]];
    for (const [a, b_, long, t] of parts) {
      const n = Math.max(1, Math.round(long / 24));
      for (let k = 0; k < n; k++) {
        const e = (k + 0.5) * (long / n) - long / 2;
        const [p, q] = [a + e * Math.cos(t), b_ + e * Math.sin(t)];
        const [x, y] = [cx + p * cs - q * sn, cy + p * sn + q * cs];
        const item = [x, y, 0, t + 0.22, long / n - 0.02, 12, high * rnd(0.85, 1.1), shade(wall, rnd(0.85, 1.12)), shade(TILES[Math.floor(rnd() * 3)], rnd(0.85, 1.15))];
        if (x > L0 - 20 && x < L1 + 20 && y > AXIS - 14 && y < 44) continue;
        (Math.abs(x) < LONG + 30 && y > 2 * AXIS - 108 && y < 108) || (x > 400 && x < PX + 90 && Math.abs(y - AXIS) < 130) ? doomed.push(item) : old.push(item);
      }
    }
  }
  const quarter = (list, key) => {
    const b = new Builder();
    houses(b, list, { pitch: 0.45, chimney: [0.34, 0.2, 0.14] });
    return b.mesh(stuff({ key, window: [2.9, 3.6, 1.0, 1.9], lit: 0.24, rough: 0.35, grain: 0.6, grime: 0.12 }));
  };
  const milan = quarter(old, "milan");
  const gone = quarter(doomed, "milan");
  scene.add(milan, gone);
  {
    // the cathedral and a few bell towers
    const b = new Builder();
    b.color = [0.60, 0.555, 0.50];
    const [x, y] = [-1150, 900];
    b.box([x, y, 0], [150, 62, 42]);
    b.box([x + 25, y, 0], [38, 88, 42]);
    b.lathe([[15, 42], [13, 65], [5, 74], [3, 90], [0, 108]], [x + 25, y, 0], 8);
    for (let i = 0; i < 60; i++) b.lathe([[1.3, 38], [0, rnd(50, 60)]], [x - 75 + (i % 15) * 10.7, y + [-31, -16, 16, 31][Math.floor(i / 15)], 0], 5);
    b.color = [0.42, 0.24, 0.16];
    for (let i = 0; i < 26; i++) { const [u, v] = [rnd(-2100, 2100), rnd(-2100, 2100)]; if (Math.abs(v + 60) < 180) continue; b.box([u, v, 0], [7, 7, rnd(30, 46)], 0.22); b.lathe([[5, 38], [0, rnd(48, 56)]], [u, v, 0], 4); }
    scene.add(b.mesh(stuff({ key: "duomo", rough: 0.3 })));
  }

  // --- lifts, trains, trams, cars, people -------------------------------------------------------------------------

  const cabin = new Builder();
  cabin.color = IRON;
  cabin.box([0, 0, 0], [1.75, 1.9, 0.14]);
  cabin.box([0, 0, 2.3], [1.75, 1.9, 0.16]);
  cabin.color = [0.95, 0.8, 0.42];
  cabin.box([0, 0, 0.14], [1.5, 1.6, 2.16]);
  const cars_ = (list) => traffic(cabin.geometry(), list, { lit: [1.6, 1.1, 0.55], glow: "outgoingLight += diffuseColor.rgb * 0.2;" });
  const liftsOf = (from, to) => spots.slice(from, to).flatMap(([F], i) => [-1, 0, 1].map((u) => { const [x, y] = F.at(u * 2.15, TY - 0.6, 0); return { from: [x, y, 0.5], to: [x, y, 49.5], speed: 2.8, phase: (i * 0.37 + (u + 1) * 0.29) % 1, back: true }; }));
  const lifts = cars_(liftsOf(0, 2));
  const moreLifts = cars_(liftsOf(2));
  const old14 = { roof: [0.05, 0.05, 0.05], long: 4.2 };
  const tints = [[0.10, 0.10, 0.12], [0.22, 0.05, 0.04], [0.06, 0.12, 0.09], [0.32, 0.28, 0.2], [0.05, 0.07, 0.14]];
  const lane = (y, z, dir, n, x0, x1, speed = 9) => Array.from({ length: n }, (_, i) => ({ from: [dir > 0 ? x0 : x1, y, z], to: [dir > 0 ? x1 : x0, y, z], speed: speed * rnd(0.96, 1.04), phase: (i + rnd(0, 0.4)) / n, tint: tints[Math.floor(rnd() * 5)] }));
  const m = (y) => 2 * AXIS - y;
  const cars = traffic(car(old14), [...lane(-21, -5, 1, 5, L0, L1), ...lane(-28, -5, -1, 5, L0, L1), ...lane(-41, 9.6, 1, 3, 12, L1)], { shade: null, lit: [2.4, 1.9, 1.1], gloss: 0.4 });
  const moreCars = traffic(car(old14), [-21, -28].flatMap((y, i) => [...lane(y, -5, i ? -1 : 1, 26, -LONG, LONG), ...lane(m(y), -5, i ? 1 : -1, 26, -LONG, LONG)]).concat(lane(-40, 9.6, 1, 10, 12, LONG), lane(m(-41), 9.6, -1, 18, -LONG, LONG)), { shade: null, lit: [2.4, 1.9, 1.1], gloss: 0.4 });
  const tram = new Builder();
  tram.color = [0.62, 0.55, 0.36];
  tram.box([0, 0, 0.55], [10.5, 2.3, 1.1]);
  tram.color = [0.95, 0.78, 0.40];
  tram.box([0, 0, 1.65], [10.2, 2.2, 1.0]);
  tram.color = [0.34, 0.33, 0.30];
  tram.box([0, 0, 2.65], [10.8, 2.4, 0.3]);
  tram.box([0, 0, 0.12], [7, 1.9, 0.45]);
  tram.beam([0, 0, 2.95], [-2.6, 0, 5.3], 0.08, 0.08);
  const trams = traffic(tram.geometry(), [...lane(-38, -10, 1, 2, L0, L1, 7), ...lane(-46, -10, -1, 2, L0, L1, 7)].map((o) => ({ ...o, tint: [1, 1, 1] })), { lit: [1.5, 1.0, 0.45] });
  const moreTrams = traffic(tram.geometry(), [...lane(-38, -10, 1, 7, -LONG, LONG, 7), ...lane(-46, -10, -1, 7, -LONG, LONG, 7), ...lane(m(-38), -10, -1, 7, -LONG, LONG, 7), ...lane(m(-46), -10, 1, 7, -LONG, LONG, 7)], { lit: [1.5, 1.0, 0.45] });
  const train = new Builder();
  for (let i = 0; i < 6; i++) {
    const x = -i * 19.2;
    train.color = i ? [0.13, 0.16, 0.12] : [0.09, 0.09, 0.10];
    train.box([x, 0, 0.9], [18.4, 2.9, 1.3]);
    train.color = i ? [0.95, 0.76, 0.38] : [0.09, 0.09, 0.10];
    train.box([x, 0, 2.2], [18.0, 2.82, 0.95]);
    train.color = i ? [0.13, 0.16, 0.12] : [0.09, 0.09, 0.10];
    for (let k = 0; k <= 9; k++) train.box([x - 9 + 2 * k, 0, 2.2], [0.5, 2.9, 0.95]);
    train.box([x, 0, 3.15], [18.4, 2.9, 0.25]);
    train.color = [0.28, 0.27, 0.25];
    train.box([x, 0, 3.4], [18.2, 2.2, 0.35]);
    train.color = [0.05, 0.05, 0.05];
    for (const u of [-6, 6]) train.box([x + u, 0, 0.15], [3.4, 2.3, 0.75]);
    if (!i) { train.color = [0.95, 0.85, 0.4]; for (const y of [-0.8, 0.8]) train.box([9.25, y, 1.5], [0.12, 0.35, 0.35]); train.color = [0.09, 0.09, 0.1]; for (const u of [-4, 4]) { train.beam([x + u - 1.4, 0, 3.7], [x + u, 0, 5.2], 0.1, 1.4); train.beam([x + u, 0, 5.2], [x + u - 1.2, 0, 6.2], 0.1, 1.4); } }
  }
  const run = (y, dir, phase, n = 1) => Array.from({ length: n }, (_, i) => ({ from: [dir > 0 ? -900 : 900, y, -14.85], to: [dir > 0 ? 900 : -900, y, -14.85], speed: 19, phase: (phase + i / n) % 1, tint: [1, 1, 1] }));
  const trains = traffic(train.geometry(), [...run(-54.75, 1, 0.1, 5), ...run(-60.75, -1, 0.35, 5)], { lit: [1.7, 1.15, 0.5] });
  const moreTrains = traffic(train.geometry(), [...run(-73.25, 1, 0.6, 4), ...run(-79.25, -1, 0.85, 4)], { lit: [1.7, 1.15, 0.5] });
  const folk = (n, seed, x0, x1, bands, still = 0.35) => strollers(n, (r) => { const [y0, y1, z] = bands[Math.floor(r() * bands.length)]; return [r(x0, x1), r(y0, y1), z]; }, { seed, era: "hat", tones: DRESS.dark, shade: null, still });
  const people = folk(130, 3, L0, L1, [[-16, -12.5, 0], [-16, -12.5, 0], [-4, -0.8, 0], [-32, -30.5, -5], [-36, -34, -10]]);
  const waiting = folk(34, 4, L0, L1, [[AXIS + 0.4, AXIS + 2.2, -14.15]], 0.8);
  const morePeople = folk(420, 5, -LONG, LONG, [[-16, -12.5, 0], [-4, -0.8, 0], [m(-12.5), m(-16), 0], [m(-0.8), m(-4), 0], [m(-30.5), m(-32), -5], [m(-34), m(-36), -10]]);
  const onBridges = traffic(person("hat"), HOUSES.slice(0, 2).flatMap(([x]) => Array.from({ length: 12 }, (_, i) => { const z = (5 + (i % 8)) * S + 0.12; return { from: [x + rnd(-1, 1), TY + TW / 2, z], to: [x + rnd(-1, 1), z * RAKE - 0.4, z], speed: 0.9, phase: rnd(), back: true, tint: DRESS.dark[i % 6] }; })), { bob: 0.05 });
  scene.add(lifts, moreLifts, cars, moreCars, trams, moreTrams, trains, moreTrains, people, waiting, morePeople, onBridges);
  const smoke = puffs([[10, -20], [10, 20], [30, -20], [30, 20]].flatMap(([u, v]) => Array.from({ length: 12 }, () => [PX + u + rnd(-2, 2), AXIS + v + rnd(-2, 2), 154, rnd(20, 34), rnd(0.5, 1)])), { rise: 130, speed: 0.035, drift: [0.9, 0.5], strength: 0.4, color: "uCloudLit * 0.55 + uHorizon * 0.3 + vec3(0.10, 0.05, 0.02) * uNight" });
  scene.add(smoke);
  const news = [moreBulbs, moreHeads, moreLifts, moreCars, moreTrams, moreTrains, morePeople];

  // --- the flight ----------------------------------------------------------------------------------------------------

  const X = 62; // the house whose lift is ridden
  const shots = [
    [
      [0, -190, -330, 128, 20, -20, 14, 40],
      [7, -132, -196, 52, 14, -14, 18, 44],
      [13, -66, -108, 16, 8, -8, 22, 50],
      [18, -38, -26, 2.2, -4, -6, 21, 62],
      [23, -21, -13.8, 1.8, -6, 1, 34, 66],
      [26, -13, -14.6, 2.4, -7, 2, 40, 66],
    ],
    [
      [26, X - 19, -19, 13, X, -3, 25, 54],
      [31, X - 15, -11, 27, X + 1, 0, 33, 58],
      [36, X - 14.5, -7, 44, X + 2, 1, 45, 60],
      [40.5, X - 12, -17, 61, X - 34, -46, 0, 60],
    ],
    [
      [40.5, -45, -27.6, -2.6, 20, -26, -2.6, 58],
      [44.5, 6, -27, -2.7, 70, -30, -3.5, 58],
      [48.5, 52, -25, -2.9, 110, -42, -8, 58],
    ],
    [
      [48.5, 98, -57.7, -11.4, 0, -60, -11.6, 58],
      [56, 34, -64.9, -12.3, -70, -58, -11, 58],
    ],
    [
      [56, -150, AXIS - 26, 46, 40, AXIS + 14, 0, 52],
      [61, -300, AXIS - 10, 96, 60, AXIS, 0, 52],
      [66, -390, AXIS + 30, 118, 60, AXIS, 0, 50],
      [71, -200, AXIS + 4, 62, 200, AXIS, 10, 50],
    ],
    [
      [71, 270, AXIS + 32, 34, PX, AXIS, 50, 50],
      [77, 430, AXIS + 14, 22, PX - 10, AXIS, 56, 54],
      [84, 392, AXIS - 34, 74, PX, AXIS, 60, 54],
      [89, 210, AXIS - 42, 104, PX, AXIS, 30, 54],
      [100, -420, AXIS - 26, 128, 160, AXIS, 0, 50],
    ],
  ];

  return flight({
    f, scene, sky, shots,
    fill: { height: f.size.height },
    near: (t) => (t > 13 && t < 56 ? 0.12 : 1),
    orbit: { target: [30, AXIS, 6], radius: [60, 1500], start: [430, -2.2, 0.45], low: -8, fov: 46 },
    hours: [[0, 8.4], [13, 9.4], [25.9, 10.6], [26.1, 9.6], [40, 11.4], [48.4, 12], [48.6, 13.4], [56, 14.4], [71, 17.8], [77, 18.9], [84, 19.4], [100, 19.95]],
    declination: 16,
    haze: [[0, 4200], [56, 5000], [100, 4600]],
    exposure: [[0, 1.2], [39.9, 1.2], [40.1, 1.35], [55.9, 1.35], [56.1, 1.15], [77, 1.5], [100, 2.2]],
    each({ t, w, free }) {
      const time = free ? 1e9 : t;
      for (const k of works) k.now.value = time;
      const grown = smooth(GROW, GROW + 1.4, time);
      uCut.value.set(free || grown > 0.01 ? -LONG : L0, free || grown > 0.01 ? LONG : L1, grown > 0.01 ? 2 * AXIS - 27 : AXIS, 27);
      cut.visible = grown <= 0.01;
      ends.visible = !cut.visible;
      gone.visible = time < GROW + 1.2;
      gone.scale.z = Math.max(0.001, 1 - smooth(GROW - 0.5, GROW + 1.1, time));
      for (const o of news) o.visible = time > GROW + 6;
      lifts.userData.show.value = 1;
      smoke.visible = chimneys.visible = time > PS + 2.6;
      if (!free && t > 13 && t < 56) {
        const p = t < 26 ? [-8, -10] : t < 40 ? [50, -30] : [10, -40];
        sky.focus.set(p[0], p[1], 10);
        sky.reach = 88;
      } else {
        sky.focus.set(free || t > 56 ? 120 : 20, AXIS + 20, 0);
        sky.reach = free || t > 56 ? 620 : 190;
      }
      return { shadows: !free && t > GROW - 1 && t < GROW + 10 };
    },
  });
}
