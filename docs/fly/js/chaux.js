// The royal saltworks at Arc-et-Senans, and the city that Ledoux drew round it.

import { Air } from "./air.js";
import { Builder, TAU, dice } from "./build.js";
import { DRESS, LAMP, T, Works, arcade, cart, flight, ground, hall, hills, houses, mass, noise, pitched, puffs, ramp, shade, smooth, strollers, stuff, traffic, trees, wall } from "./kit.js";
import { Water } from "./water.js";

export const stops = [
  { t: 0, title: "Salt water to the wood", text: "The brine rose at Salins, some twenty kilometres away. It was cheaper to bring the salt water to the wood than the wood to the salt water, so a double pipe of hollowed trunks was laid to the edge of the forest of Chaux." },
  { t: 13, title: "The entrance", text: "Eight heavy Doric columns without bases, six of them across the front, and behind them an artificial grotto. Ledoux began the works for the king in 1775." },
  { t: 25, title: "The Director’s House", text: "The drums of its columns are alternately round and square. It stands at the middle of the straight side, and every door on the arc can be seen from its steps." },
  { t: 37, title: "Boiling the brine", text: "A boiling hall eighty metres long stands on either side of the house. The brine was heated in wide iron pans over wood fires until the salt could be raked out. The timbers and the pans here are our arrangement." },
  { t: 48, title: "What was built", text: "A half-circle {diameter} m across, finished in 1779. The people who worked here lived here, inside a wall, with gardens behind their lodgings. All of this still stands." },
  { t: 60, title: "What was drawn", text: "In a book of 1804 Ledoux closed the ring and put a town about it, with houses, a church, a law court and a rampart of trees. Nobody had commissioned it. He had been in prison under the Terror, and there was nobody left to ask." },
  { t: 79, title: "A house for the river", text: "In the country beyond he drew houses for particular lives. The surveyors of the river Loue live in a tube, and the river runs through it. We have chosen where it stands." },
  { t: 91, title: "Closed at last", text: "Ledoux wrote of labour reconciled with nature. Michel Foucault saw a machine for watching people. In 2022 the works laid out a half-circle of gardens where the other half of the ring had been drawn." },
];

const STONE = [0.56, 0.50, 0.385];
const PALE = [0.60, 0.55, 0.45];
const TILE = [0.25, 0.115, 0.07];
const WOOD = [0.17, 0.115, 0.07];
const ARC = [18, 54, 90, 126, 162];
const RAD = Math.PI / 180;

/** The surveyors' house: a tube across the river between two wings, with its fall. */
function riverHouse(b, x, y, z) {
  // the river runs towards -x
  const [R0, R1, half] = [9.4, 6.3, 11];
  const n = 28;
  const p = (r, i, u) => { const a = -0.12 * Math.PI + (1.24 * Math.PI * i) / n; return [x + u, y + r * Math.cos(a), z + 6.4 + r * Math.sin(a)]; };
  for (let i = 0; i < n; i++) {
    b.color = STONE;
    b.quad(p(R0, i, -half), p(R0, i + 1, -half), p(R0, i + 1, half), p(R0, i, half));
    b.color = shade(STONE, 0.8);
    b.quad(p(R1, i, half), p(R1, i + 1, half), p(R1, i + 1, -half), p(R1, i, -half));
    b.color = PALE;
    b.quad(p(R0, i, half), p(R0, i + 1, half), p(R1, i + 1, half), p(R1, i, half));
    b.quad(p(R1, i, -half), p(R1, i + 1, -half), p(R0, i + 1, -half), p(R0, i, -half));
  }
  for (const s of [-1, 1]) {
    // the abutment, the wing on it and the stair down
    mass(b, [x, y + s * 15], [26, 14], z - 4, z + 3.6, 0, { tone: STONE, [s > 0 ? "back" : "front"]: [[0, 1.6, 4.2, 7.0]] });
    mass(b, [x, y + s * 14.5], [17, 11], z + 3.6, z + 9.6, 0, { tone: PALE, left: [[-3, 0.75, 1.2, 3.6], [0, 0.95, 0.1, 3.9], [3, 0.75, 1.2, 3.6]], right: [[-3, 0.75, 1.2, 3.6], [0, 0.95, 0.1, 3.9], [3, 0.75, 1.2, 3.6]], [s > 0 ? "back" : "front"]: [[-5, 0.8, 1.2, 3.6], [0, 1.6, 0.1, 4.4], [5, 0.8, 1.2, 3.6]] });
    b.color = PALE;
    b.box([x, y + s * 14.5, z + 9.6], [18.4, 12.4, 0.8]);
    for (let i = 0; i < 9; i++) b.box([x, y + s * (22.4 + i * 0.62), z - 0.4], [9, 0.64, 3.6 - i * 0.42]);
  }
  b.color = shade(STONE, 0.8);
  b.box([x + 1, y, z - 4], [20, 17, 6.2]);
}

export async function make({ facts }) {
  const f = facts.chaux;
  const R = f.size.diameter / 2;
  const CITY = f.size.city / 2;
  const scene = new T.Scene();
  const sky = new Air(scene, { ground: [0.17, 0.18, 0.09], shadow: 200, map: 3072 });
  const rnd = dice(1804);
  const wob = noise(7);
  const on = (a, q) => [q * R * Math.cos((180 + a) * RAD), q * R * Math.sin((180 + a) * RAD)];

  // the river Loue, north of the town
  const course = (x) => 560 + 46 * Math.sin(x * 0.0052 + 0.4) + 26 * Math.sin(x * 0.0127);
  const river = `(560.0 + 46.0 * sin(w.x * 0.0052 + 0.4) + 26.0 * sin(w.x * 0.0127))`;
  const WIDE = 15;
  const HOUSE = [-150, course(-150)];
  const LEVEL = -1.6;

  const uTown = { value: 0 };
  scene.add(ground({
    key: "chaux", land: ["fields", "meadow", "earth", "flags"], size: 15000, uniforms: { uTown }, head: "uniform float uTown;",
    hole: `abs(w.y - ${river}) < ${WIDE.toFixed(1)}`,
    color: /* glsl */ `
      float r = length(w), a = atan(w.y, w.x), bank = abs(w.y - ${river}) - ${WIDE.toFixed(1)};
      vec3 grass = meadow(w, px, d), way = earth(w, px, d) * 1.18;
      c = mix(fields(w, px, d), grass, ss(620.0, 450.0, r) * 0.8);
      c = mix(c, vec3(0.06, 0.08, 0.03) * (0.7 + 0.7 * vnoise(w * 0.11)), ss(${(WIDE + 60).toFixed(1)}, ${(WIDE + 130).toFixed(1)}, w.y - ${river}) * (1.0 - ss(0.52, 0.6, fbm(w * 0.0011 + 2.0)) * ss(1500.0, 2500.0, r)));
      float south = step(w.y, 82.0), ring = max(south, uTown), inside_ = ss(${(R + 0.5).toFixed(1)}, ${(R - 0.5).toFixed(1)}, r) * ring;
      /* the court, its paths, and the gardens behind the lodgings */
      float q = r / ${R.toFixed(1)}, step_ = a / 0.62831853; float ray = abs(fract(step_) - 0.5) * 0.62831853 * r;
      vec3 yard = mix(grass * 1.05, way, max(ss(3.6, 3.2, ray) * step(0.12, q), max(ss(0.02, 0.014, abs(q - 0.51)), ss(0.16, 0.15, q))));
      float plots = mod(a * r * 0.0 + a * 90.0, 1.0); vec3 crop = mix(vec3(0.10, 0.145, 0.04), vec3(0.24, 0.19, 0.11), step(0.5, hash1(vec2(floor(a * 28.0), floor(q * 14.0))))) * (0.85 + 0.3 * mix(step(0.5, fract(r * 0.8)), 0.5, ss(0.3, 0.9, px)));
      yard = mix(yard, crop, step(0.71, q) * step(q, 0.9) * ss(0.02, 0.05, abs(fract(a * 28.0 / 4.0) - 0.0)));
      yard = mix(yard, way * 0.96, ss(0.02, 0.012, abs(q - 0.7)) + ss(0.022, 0.014, abs(q - 0.915)) + ss(-6.0, 4.0, w.y) * ss(88.0, 80.0, abs(w.y)) * step(q, 0.98) * 0.75);
      c = mix(c, yard, inside_);
      /* the roads, and the streets of the town */
      c = mix(c, way, ss(5.0, 4.2, abs(w.x + 6.0 * sin(w.y * 0.013) * ss(-300.0, -600.0, w.y))) * step(w.y, -${(R * 0.7).toFixed(1)}));
      float e = length(w / vec2(1.0, 0.92)) / ${CITY.toFixed(1)}, spoke = abs(fract(a / 6.2831853 * 14.0) - 0.5) / 14.0 * 6.2831853 * r;
      float street = max(ss(0.022, 0.016, abs(e - 0.625)), max(ss(0.016, 0.01, abs(e - 0.9)), ss(5.0, 4.0, spoke) * step(0.62, e))) * step(e, 0.965) * step(1.0, q);
      c = mix(c, way, street * uTown * 0.9); c = mix(c, vec3(0.3, 0.27, 0.2), ss(3.0, 0.5, bank) * 0.7);`,
  }));
  scene.add(hills({ from: 7600, to: 12600, high: 520, seed: 5, color: [0.10, 0.125, 0.07] }));
  const water = new Water({ size: 9000, height: LEVEL, deep: [0.020, 0.036, 0.030], swell: 0.6 });
  scene.add(water.mesh);

  // --- the works as built ---------------------------------------------------------------------------

  const b = new Builder(); // walls with their openings
  const rock = new Builder();
  const roofs = new Builder();
  const roof = (w, at, d, rise, turn, o = {}) => pitched(w, at, d, rise, turn, { tone: shade(TILE, rnd(0.9, 1.12)), ...o });
  const lights = (n, step, half, sill, crown) => Array.from({ length: n }, (_, i) => [(i - (n - 1) / 2) * step, half, sill, crown]);

  // the Director's House
  mass(b, [0, 21], [24, 26], 0, 15, 0, { tone: STONE, front: [...lights(3, 7, 1.15, 2.1, 6.2), ...lights(3, 7, 1.0, 9, 12)], right: [...lights(4, 6, 0.9, 1.5, 4.6), ...lights(4, 6, 0.9, 8.6, 11.8)], left: [...lights(4, 6, 0.9, 1.5, 4.6), ...lights(4, 6, 0.9, 8.6, 11.8)], back: [...lights(3, 7, 1.0, 1.5, 5.2), ...lights(3, 7, 1.0, 8.6, 11.8)] });
  b.color = PALE;
  b.box([0, 21, 14.6], [25.4, 27.4, 0.7]);
  roof(roofs, [0, 21, 15.3], [24, 26], 4, 0, { inset: 9 });
  mass(b, [0, 21], [9, 9], 16, 24.4, 0, { tone: PALE, front: [[0, 1.5, 4, 7.4]], right: [[0, 1.5, 4, 7.4]], back: [[0, 1.5, 4, 7.4]], left: [[0, 1.5, 4, 7.4]] });
  roof(roofs, [0, 21, 24.4], [9, 9], 2.2, 0, {});
  b.color = PALE;
  b.box([0, 0.6, 0], [25, 8.4, 2]);
  for (let i = 0; i < 8; i++) b.box([0, -3.9 - 0.45 * i, 0], [25, 0.5, 1.75 - 0.25 * i]);
  const columns = new Builder();
  for (let i = 0; i < 6; i++) {
    const x = -9.6 + 3.84 * i;
    columns.color = PALE;
    columns.lathe([[0.95, 2], [0.95, 13], [1.25, 13.4], [1.25, 14]], [x, -1.4, 0], 20);
    for (let k = 0; k < 7; k += 2) columns.box([x, -1.4, 2.02 + 1.6 * k], [2.3, 2.3, 1.6]);
  }
  b.box([0, 1.2, 14], [25, 9.2, 1.3]);
  roof(roofs, [0, 2.6, 15.3], [25, 12], 4.6, 0, { along: 1, inset: 0, gable: PALE, over: 0.7, trim: 0.7 });
  mass(b, [0, 58], [46, 12], 0, 7, 0, { tone: STONE, front: lights(9, 4.8, 1.0, 0, 3.4), back: lights(9, 4.8, 0.8, 1.2, 3.4) });
  roof(roofs, [0, 58, 7], [46, 12], 5, 0, { inset: 5 });

  // the boiling halls and the clerks' pavilions
  const vents = [];
  const outside = new Builder(); // what would show through from inside
  for (const s of [-1, 1]) {
    const x = s * 71;
    const side = [-34, -28, -20, -13.5, 13.5, 20, 28, 34].map((u) => [u, 1.3, 1, 5.4]);
    mass(b, [x, 6], [80, 28], 0, 8, 0, { tone: STONE, front: side, back: [...side, [0, 2.4, 0, 5.6]], right: [[-8, 1.3, 1, 5.4], [0, 2.2, 0, 5.8], [8, 1.3, 1, 5.4]], left: [[-8, 1.3, 1, 5.4], [0, 2.2, 0, 5.8], [8, 1.3, 1, 5.4]] });
    roof(roofs, [x, 6, 8], [80, 28], 12, 0, { inset: 14, over: 1.4 });
    mass(b, [x, -9.6], [15, 3.2], 0, 10, 0, { tone: PALE, front: [[-4.6, 1.7, 0, 6.6], [0, 1.7, 0, 6.6], [4.6, 1.7, 0, 6.6]], });
    outside.color = PALE;
    outside.box([x, -5, 9.6], [16, 13, 0.7]);
    roof(roofs, [x, -4, 10.3], [15, 14], 4.8, 0, { along: 1, inset: 0, gable: PALE, trim: 0.55 });
    for (const u of [-28, -20, 20, 28]) for (const e of [-1, 1]) {
      mass(outside, [x + u, 6 + e * 8.6], [3, 3.4], 9, 13.4, 0, { tone: PALE, [e < 0 ? "front" : "back"]: [[0, 0.9, 1.2, 3.8]] });
      roof(roofs, [x + u, 6 + e * 8.0, 13.4], [3, 4.6], 1.3, 0, { along: 1, inset: 0, gable: PALE, over: 0.3 });
    }
    for (const u of [-21, 0, 21]) {
      mass(outside, [x + u, 6], [7, 3.4], 18.4, 21.2, 0, { tone: WOOD, front: lights(3, 2, 0.7, 0.5, 2.2), back: lights(3, 2, 0.7, 0.5, 2.2) });
      roof(roofs, [x + u, 6, 21.2], [7, 3.4], 1.5, 0, {});
      vents.push([x + u, 6, 22]);
    }
    mass(b, [s * 146, 4], [18, 26], 0, 9, 0, { tone: STONE, front: [...lights(3, 5, 0.9, 1.2, 4), ...lights(3, 5, 0.8, 5.6, 8)], right: lights(4, 5.6, 0.9, 1.2, 4.2), left: lights(4, 5.6, 0.9, 1.2, 4.2), back: lights(3, 5, 0.9, 1.2, 4) });
    roof(roofs, [s * 146, 4, 9], [18, 26], 5.4, 0, {});
  }

  /** One of the five on the arc; `north` mirrors it into the half that was only drawn. */
  const lodging = (w, r_, a, north = false) => {
    const spot = (d) => { const [x, y] = on(a + d, 0.635); return [x, north ? -y : y]; };
    const turn = (d) => (north ? Math.PI - (a + d + 270) * RAD : (a + d + 270) * RAD);
    for (const [d, long, deep, eaves, top] of [[0, 20, 17, 9, 14.5], [-8.2, 21, 13, 6, 10.5], [8.2, 21, 13, 6, 10.5]]) {
      const [x, y] = spot(d);
      const t = turn(d); // its back to the wall, its front to the court
      const mid = d === 0;
      const court = mid ? [...lights(3, 3.6, 1.3, 0, 5.2), ...lights(3, 5, 0.8, 6, 8.2)] : lights(4, 4.6, 0.85, 1, 3.8);
      const rear = mid ? lights(4, 4.4, 0.8, 1.2, 4) : lights(4, 4.6, 0.8, 1, 3.6);
      const gate = a === 90 && mid && !north;
      const o = { tone: mid ? PALE : STONE, back: court, front: rear };
      if (gate) for (const e of [-1, 1]) {
        mass(w, [x + e * 6.2, y], [7.6, 17], 0, eaves, 0, { tone: PALE, back: [[0, 1.2, 1, 5], [0, 0.8, 6, 8.2]], front: [], left: e > 0 ? [[0, 1.1, 0, 3]] : [], right: e < 0 ? [[0, 1.1, 0, 3]] : [] });
      }
      if (gate) mass(w, [x, y], [4.8, 17], 5.6, eaves, 0, { tone: PALE, back: [[0, 0.8, 0.6, 2.6]], floor: true });
      if (gate) { w.color = shade(PALE, 0.7); w.quad([x - 2.4, y + 8.5, 5.6], [x + 2.4, y + 8.5, 5.6], [x + 2.4, y - 8.5, 5.6], [x - 2.4, y - 8.5, 5.6]); }
      if (!gate) mass(w, [x, y], [long, deep], 0, eaves, t, o);
      w.color = PALE;
      if (!gate) w.box([x, y, eaves - 0.5], [long + 0.9, deep + 0.9, 0.5], t);
      roof(r_, [x, y, eaves], [long, deep], top - eaves, t, { inset: mid ? 7 : 4 });
    }
  };
  for (const a of ARC) lodging(b, roofs, a);

  // the porch and its grotto
  const GY = -0.7 * R;
  for (const e of [-1, 1]) {
    mass(b, [e * 7.45, GY + 4.6], [10.1, 9.8], 0, 11.5, 0, { tone: STONE });
    columns.color = PALE;
    // six across the front and one behind each corner, as on Ledoux's plate 34
    for (const [x, y] of [[2.2, GY - 6], [6.6, GY - 6], [11, GY - 6], [11, GY - 1.7]]) {
      columns.lathe([[1.02, 0], [1.0, 3.6], [0.78, 9.9], [0.82, 10.1], [1.3, 10.7], [1.3, 10.8]], [e * x, y, 0], 24);
      columns.box([e * x, y, 10.8], [2.7, 2.7, 0.7]);
    }
  }
  mass(b, [0, GY + 4.6], [4.8, 9.8], 5.6, 11.5, 0, { tone: STONE });
  b.color = shade(STONE, 0.7);
  b.quad([-2.4, GY + 9.5, 5.6], [2.4, GY + 9.5, 5.6], [2.4, GY - 0.3, 5.6], [-2.4, GY - 0.3, 5.6]);
  b.color = PALE;
  b.box([0, GY + 1.2, 11.5], [27, 17, 1.5]);
  b.box([0, GY - 5.4, 13], [27, 5, 1.5]);
  b.box([0, GY + 1.1, 13], [25.6, 16, 2.4]);
  b.box([0, GY - 2.5, 0], [28, 10.4, 0.25]);
  // boulders heaped round the opening
  for (let i = 0; i < 150; i++) {
    const a = rnd(-0.2, Math.PI + 0.2);
    const r = 3.4 + 5.8 * rnd() ** 1.2;
    const x = Math.cos(a) * r * 1.25;
    const z = Math.max(0, Math.sin(a) * r * 1.15);
    if (z > 10.2 || (Math.abs(x) < 3 && z < 5.8)) continue;
    const s = rnd(0.7, 1.6);
    rock.color = shade([0.40, 0.37, 0.30], rnd(0.7, 1.15));
    const y = GY + 0.1 - (9 - r) * 0.12;
    rock.lathe([[0, -0.8], [0.8, -0.4], [1, 0.1], [0.65, 0.6], [0, 0.8]].map(([u, v]) => [u * s, v * s]), [x, y, z], 6, { from: rnd(0, 1), to: rnd(0, 1) + TAU });
  }
  // the wall, with its opening on the road
  const ringWall = (w, from, to) => {
    for (let i = from; i < to; i++) {
      const [p, q] = [i, i + 1].map((k) => [R * Math.cos((180 + 3 * k) * RAD), R * Math.sin((180 + 3 * k) * RAD)]);
      const m = [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2, 0];
      const t = Math.atan2(q[1] - p[1], q[0] - p[0]);
      w.color = shade(STONE, 0.92);
      w.box(m, [Math.hypot(q[0] - p[0], q[1] - p[1]) + 0.1, 0.7, 2.8], t);
      w.color = PALE;
      w.box([m[0], m[1], 2.8], [Math.hypot(q[0] - p[0], q[1] - p[1]) + 0.1, 1.0, 0.3], t);
    }
  };
  ringWall(b, 0, 29);
  ringWall(b, 31, 60);
  for (const e of [-1, 1]) {
    b.color = PALE;
    b.box([e * 9.7, -R + 0.4, 0], [2.4, 2.4, 5]);
    b.lathe([[0, 5], [1.1, 5.6], [1.3, 6.3], [1.0, 7.2], [0, 7.6]], [e * 9.7, -R + 0.4, 0], 12);
  }
  const straight = new Builder(); // the wall that goes when the ring is closed
  straight.color = shade(STONE, 0.92);
  straight.box([0, 82, 0], [2 * R, 0.8, 3.1]);
  for (const e of [-1, 1]) straight.box([e * R, 41, 0], [0.8, 82, 3.1]);

  // --- the half that was only drawn, and the town ------------------------------------------------------

  const START = 61.5;
  const wave = (x, y) => START + 1 + 9.5 * Math.hypot(x, y - 60) / 420;
  const town = new Works();
  const tops = new Works();
  for (const a of ARC) {
    const [x, y] = on(a, 0.635);
    const w = wave(x, -y);
    const hold = new Builder();
    // the two halves of each building share one start, so walls and roof grow together
    town.add(w, 1.6, (g) => lodging(g, hold, a, true));
    tops.add(w, 1.6, (g) => lodging({ ...g, flat() {}, quad() {}, box() {} }, g, a, true));
  }
  for (let i = 0; i < 60; i++) town.add(START + 0.6 + 0.05 * Math.min(i, 60 - i), 1, (g) => ringWall(g, 60 + i, 61 + i));

  const colonnade = (g, x, y, z, long, n, high, r, turn = 0) => {
    const [c, s] = [Math.cos(turn), Math.sin(turn)];
    for (let i = 0; i < n; i++) {
      const u = (i / (n - 1) - 0.5) * long;
      g.lathe([[r, 0], [r * 0.82, high - 0.6], [r * 1.25, high - 0.2], [r * 1.25, high]], [x + u * c, y + u * s, z], 10);
    }
  };
  // houses, each block a variation on a cube
  for (let i = 0; i < 28; i++) {
    const a = ((360 * (i + 0.5)) / 28) * RAD;
    const [x, y] = [CITY * 0.79 * Math.cos(a), CITY * 0.79 * 0.92 * Math.sin(a)];
    const deg = (a / RAD + 360) % 360;
    if (Math.abs(deg - 270) < 9 || Math.abs(deg - 90) < 9 || Math.abs(Math.sin(a)) < 0.12) continue;
    const t = a - Math.PI / 2;
    const kind = (i * 5) % 4;
    const w = wave(x, y);
    const [c, s] = [Math.cos(t), Math.sin(t)];
    const at = (u, v) => [x + u * c - v * s, y + u * s + v * c];
    const tone = shade([STONE, PALE, [0.62, 0.58, 0.50], [0.52, 0.44, 0.33]][i % 4], 1);
    const row = (n, step, hz) => lights(n, step, 0.95, hz, hz + 3);
    town.add(w, 1.7, (g) => {
      if (kind === 0) {
        mass(g, [x, y], [44, 18], 0, 9.5, t, { tone, front: [...row(8, 5, 0.8), ...row(8, 5, 5.4)], back: [...row(8, 5, 0.8), ...row(8, 5, 5.4)] });
        mass(g, [x, y], [16, 26], 0, 13, t, { tone: PALE, front: [[0, 2.6, 0, 7], ...row(3, 4.6, 8.4)], back: [[0, 2.6, 0, 7], ...row(3, 4.6, 8.4)] });
      } else if (kind === 1) {
        for (const e of [-1, 1]) mass(g, at(e * 14.5, 0), [15, 26], 0, 11, t, { tone, front: [...row(3, 4.4, 0.8), ...row(3, 4.4, 6)], back: [...row(3, 4.4, 0.8), ...row(3, 4.4, 6)], left: row(4, 5, 0.8), right: row(4, 5, 0.8) });
        g.color = PALE;
        for (const v of [-10, 10]) { colonnade(g, ...at(0, v), 0, 14, 5, 7, 0.6, t); g.box([...at(0, v), 7], [15, 3, 1.4], t); }
      } else if (kind === 2) {
        mass(g, [x, y], [26, 26], 0, 12, t, { tone, front: [...lights(3, 6.6, 2, 0, 6.6), ...row(5, 4.6, 8)], back: [...lights(3, 6.6, 2, 0, 6.6), ...row(5, 4.6, 8)], left: [...lights(3, 6.6, 2, 0, 6.6), ...row(5, 4.6, 8)], right: [...lights(3, 6.6, 2, 0, 6.6), ...row(5, 4.6, 8)] });
        g.color = PALE;
        g.lathe([[8, 12], [8, 18], [8.8, 18.2], [8.8, 19]], [x, y, 0], 28);
      } else {
        mass(g, [x, y], [36, 14], 0, 8, t, { tone, front: row(7, 4.8, 1), back: row(7, 4.8, 1) });
        g.color = tone;
        for (const e of [-1, 1]) g.lathe([[8, 0], [8, 11], [8.7, 11.3], [8.7, 12]], [...at(e * 17, 0), 0], 24);
      }
    });
    tops.add(w, 1.7, (g) => {
      if (kind === 0) { roof(g, [x, y, 9.5], [44, 18], 4, t, { inset: 6 }); roof(g, [x, y, 13], [16, 26], 5, t, { inset: 0, gable: PALE }); }
      else if (kind === 1) for (const e of [-1, 1]) roof(g, [...at(e * 14.5, 0), 11], [15, 26], 5, t, {});
      else if (kind === 2) { roof(g, [x, y, 12], [26, 26], 3.4, t, {}); g.color = shade(TILE, 0.9); g.lathe([[8.6, 19], [6.5, 22], [0, 24.4]], [x, y, 0], 28); }
      else { roof(g, [x, y, 8], [30, 14], 4, t, { inset: 0 }); g.color = shade(TILE, 1); for (const e of [-1, 1]) g.lathe([[8.8, 12], [0, 17]], [...at(e * 17, 0), 0], 24); }
    });
  }
  // the church: a cross with a porch on every side and a low dome
  {
    const [x, y] = [-CITY * 0.76, 0];
    town.add(wave(x, y), 2.2, (g) => {
      g.color = PALE;
      g.box([x, y, 0], [64, 64, 1.6]);
      mass(g, [x, y], [50, 22], 1.6, 17, 0, { tone: PALE, front: [[-19, 1.5, 4, 9], [19, 1.5, 4, 9]], back: [[-19, 1.5, 4, 9], [19, 1.5, 4, 9]], left: [[0, 2, 0, 8, 1]], right: [[0, 2, 0, 8, 1]] });
      mass(g, [x, y], [22, 50], 1.6, 17, 0, { tone: PALE, front: [[0, 2, 0, 8, 1]], back: [[0, 2, 0, 8, 1]], left: [[-19, 1.5, 4, 9], [19, 1.5, 4, 9]], right: [[-19, 1.5, 4, 9], [19, 1.5, 4, 9]] });
      g.color = PALE;
      for (const k of [0, 1, 2, 3]) {
        const t = (k * TAU) / 4;
        const [c, s] = [Math.cos(t), Math.sin(t)];
        colonnade(g, x + s * 28.5, y - c * 28.5, 1.6, 19, 6, 11.6, 1.05, t);
        g.box([x + s * 27, y - c * 27, 13.2], [22.6, 6, 2.2], t);
      }
      g.lathe([[15, 17], [15, 27], [16, 27.4], [16, 28.6], [14, 28.6]], [x, y, 0], 40);
      for (let k = 0; k < 24; k++) g.lathe([[0.7, 18], [0.6, 26.8]], [x + 16.4 * Math.cos((k * TAU) / 24), y + 16.4 * Math.sin((k * TAU) / 24), 0], 7);
      g.lathe([[17.4, 17], [17.4, 18]], [x, y, 0], 40);
      g.lathe([[14.4, 28.6], [13.4, 33], [10, 37], [5, 39.4], [0, 40]], [x, y, 0], 40);
    });
    tops.add(wave(x, y), 2.2, (g) => {
      for (const t of [0, 1]) roof(g, [x, y, t ? 17 : 17.02], t ? [24, 60] : [60, 24], 5, 0, { along: t, inset: 0, gable: PALE, over: 0.7 });
    });
  }
  // the law court: a cube on a flight of steps
  {
    const [x, y] = [CITY * 0.76, 0];
    town.add(wave(x, y), 2.2, (g) => {
      for (let i = 0; i < 10; i++) { g.color = PALE; g.box([x, y, 0], [62 - i * 2.2, 62 - i * 2.2, 0.6 * (i + 1)]); }
      const side = [[0, 2.4, 0.2, 9], ...lights(2, 18, 1.1, 1.6, 5.6), ...lights(5, 6.4, 1.1, 13.5, 17.5)];
      mass(g, [x, y], [36, 36], 6, 30, 0, { tone: PALE, front: side, right: side, back: side, left: side });
      g.color = STONE;
      for (const z of [16.5, 28.4]) g.box([x, y, z], [37.4, 37.4, 0.9]);
      g.box([x, y, 30], [38, 38, 1.3]);
      g.lathe([[9, 31.3], [9, 37], [10, 37.3], [10, 38.4], [8.6, 38.4], [7.4, 41.5], [4.4, 43.6], [0, 44.4]], [x, y, 0], 32);
    });
  }

  // --- the surveyors' house -----------------------------------------------------------------------------

  const far = new Builder();
  riverHouse(far, ...HOUSE, 0);
  const fall = new T.Mesh(new T.PlaneGeometry(1, 1, 10, 24), stuff({
    key: "fall", vertexColors: false, side: T.DoubleSide, rough: 0, gloss: 0.25,
    color: "float s = vnoise(vec2(vLocal.y * 2.6, vLocal.z * 0.8 - vLocal.x * 0.9 + uClock * 4.5)) * 0.6 + vnoise(vec2(vLocal.y * 7.0, vLocal.z * 2.0 - vLocal.x * 2.0 + uClock * 9.0)) * 0.4; c = mix(vec3(0.10, 0.17, 0.155), vec3(0.72, 0.78, 0.78), ss(0.32, 0.8, s) * ss(-9.0, -13.0, vLocal.x - " + HOUSE[0].toFixed(1) + "));",
  }));
  {
    const p = fall.geometry.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const [u, v] = [p.getX(i) + 0.5, 0.5 - p.getY(i)]; // v runs downstream
      const s = -10 + v * 25;
      const drop = Math.max(0, s - 10.4);
      p.setXYZ(i, HOUSE[0] - s, HOUSE[1] + (u - 0.5) * 11.6, Math.max(LEVEL - 0.3, 2.6 - 0.5 * drop * drop));
    }
    fall.geometry.computeVertexNormals();
  }

  // --- inside a boiling hall ----------------------------------------------------------------------------------

  const room = new Builder();
  const fire = new Builder();
  const X = 71;
  const steamAt = [];
  {
    const [x0, x1, y0, y1] = [X - 39.4, X + 39.4, -7.4, 19.4];
    const o = { tone: shade(STONE, 0.75), open: true, inside: true, deep: 0.6 };
    const side = [5.4, 11.4, 19.4, 25.9, 52.9, 59.4, 67.4, 73.4].map((u) => [u, 1.3, 1, 5.4]);
    wall(room, [x0, y0], [x1, y0], 0, 8.6, side, o);
    wall(room, [x1, y0], [x1, y1], 0, 8.6, [[5.4, 1.3, 1, 5.4], [13.4, 2.2, 0, 5.8], [21.4, 1.3, 1, 5.4]], o);
    wall(room, [x1, y1], [x0, y1], 0, 8.6, side, o);
    wall(room, [x0, y1], [x0, y0], 0, 8.6, [[5.4, 1.3, 1, 5.4], [13.4, 2.2, 0, 5.8], [21.4, 1.3, 1, 5.4]], o);
    room.color = [0.27, 0.235, 0.19];
    room.quad([x0, y0, 0.05], [x1, y0, 0.05], [x1, y1, 0.05], [x0, y1, 0.05]);
    // the underside of the roof
    room.color = [0.085, 0.075, 0.065];
    const top = 19.2;
    room.quad([x0 - 1, y0 - 1, 7.8], [x0 + 13, 6, top], [x1 - 13, 6, top], [x1 + 1, y0 - 1, 7.8]);
    room.quad([x1 + 1, y1 + 1, 7.8], [x1 - 13, 6, top], [x0 + 13, 6, top], [x0 - 1, y1 + 1, 7.8]);
    room.tri([x1 + 1, y0 - 1, 7.8], [x1 - 13, 6, top], [x1 + 1, y1 + 1, 7.8]);
    room.tri([x0 - 1, y1 + 1, 7.8], [x0 + 13, 6, top], [x0 - 1, y0 - 1, 7.8]);
    room.color = WOOD;
    for (let x = X - 24; x <= X + 24; x += 8) {
      room.beam([x, y0, 8.4], [x, y1, 8.4], 0.42, 0.42);
      room.beam([x, 6, 8.4], [x, 6, top], 0.36, 0.36, [1, 0, 0]);
      room.beam([x, 0.2, 13.4], [x, 11.8, 13.4], 0.3, 0.32);
      for (const e of [-1, 1]) {
        room.beam([x, 6 + e * 13.4, 8.4], [x, 6, top - 0.2], 0.34, 0.4, [1, 0, 0]);
        room.beam([x, 6 + e * 5.4, 0], [x, 6 + e * 5.4, 8.4], 0.44, 0.44, [1, 0, 0]);
        room.beam([x, 6 + e * 5.4, 6.4], [x, 6 + e * 8.2, 8.4], 0.26, 0.26, [1, 0, 0]);
        room.beam([x, 6 + e * 5.4, 6.4], [x, 6 + e * 2.6, 8.4], 0.26, 0.26, [1, 0, 0]);
      }
    }
    for (const e of [-1, 0, 1]) room.beam([X - 27, 6 + e * 6.5, e ? 13.4 : top - 0.2], [X + 27, 6 + e * 6.5, e ? 13.4 : top - 0.2], 0.24, 0.3);
    // the pans, hung on rods over their furnaces
    for (const s of [-1, 1]) {
      const c = X + s * 18;
      const [w, d] = [21, 8.6];
      room.color = [0.33, 0.2, 0.145];
      room.box([c, 6, 0], [w, d, 1.0]);
      room.color = [0.075, 0.07, 0.068];
      for (const [px, py, dx, dy] of [[c, 6 - d / 2, w, 0.14], [c, 6 + d / 2, w, 0.14], [c - w / 2, 6, 0.14, d], [c + w / 2, 6, 0.14, d]]) room.box([px, py, 1.0], [dx, dy, 0.55]);
      for (let i = -2; i <= 2; i++) for (const e of [-1, 0, 1]) room.beam([c + i * 4.2, 6 + e * 3.2, 1.2], [c + i * 4.2, 6 + e * 3.2, 8.3], 0.05, 0.05);
      for (const e of [-1, 1]) for (let i = -2; i <= 2; i++) {
        fire.color = [1, 1, 1];
        const y = 6 + e * (d / 2 + 0.02);
        const q = [[c + i * 4.2 - 0.75, y, 0.08], [c + i * 4.2 + 0.75, y, 0.08], [c + i * 4.2 + 0.75, y, 0.85], [c + i * 4.2 - 0.75, y, 0.85]];
        fire.quad(...(e < 0 ? q : q.reverse()));
      }
      for (let i = 0; i < 26; i++) steamAt.push([c + rnd(-w / 2, w / 2) * 0.9, 6 + rnd(-3.6, 3.6), 1.6, rnd(2.2, 4.6), rnd(0.3, 0.7)]);
      // salt drained in heaps, and the logs for the fires
      room.color = [0.82, 0.82, 0.8];
      for (const [u, v, r] of [[-6, 9.4, 1.5], [-2, 9.9, 1.2], [5, 9.6, 1.6]]) room.lathe([[r, 0], [r * 0.6, r * 0.55], [0, r * 0.9]], [c + u, 6 + v, 0.05], 14);
      room.color = [0.26, 0.18, 0.11];
      for (let i = 0; i < 22; i++) room.tube([[c - 6 + (i % 8) * 0.42 + Math.floor(i / 8) * 0.2, -5.6, 0.25 + 0.36 * Math.floor(i / 8)], [c - 6 + (i % 8) * 0.42 + Math.floor(i / 8) * 0.2, -3.2, 0.25 + 0.36 * Math.floor(i / 8)]], 0.2, 6);
    }
  }
  const pans = new T.Group();
  for (const s of [-1, 1]) {
    const m = new T.Mesh(new T.PlaneGeometry(20.8, 8.4), stuff({ key: "brine", vertexColors: false, gloss: 0.6, color: "c = mix(vec3(0.13, 0.14, 0.13), vec3(0.42, 0.42, 0.40), 0.75 * ss(0.5, 0.72, fbm(vLocal.xy * 0.7 + 0.05 * uClock)));" }));
    m.position.set(X + s * 18, 6, 1.36);
    pans.add(m);
  }
  const rake = strollers(18, (r) => { const s = r() < 0.5 ? -1 : 1; return [X + s * 18 + r(-9, 9), 6 + (r() < 0.5 ? -1 : 1) * r(5.6, 8), 0.05]; }, { seed: 4, tones: [[0.42, 0.37, 0.28], [0.30, 0.26, 0.2], [0.5, 0.47, 0.4]], stride: 3, still: 0.5, shade: null });
  const steam = puffs(steamAt, { color: "uHorizon * 0.7 + vec3(0.10, 0.07, 0.04)", rise: 13, speed: 0.07, drift: [0.6, 0.2], strength: 0.7 });

  // --- finishes ------------------------------------------------------------------------------------------------------

  const ashlar = (key, o = {}) => stuff({ key: `chaux${key}`, course: [1.7, 0.62, 0.62], rough: 0.3, grain: 0.7, grime: 0.12, ...o });
  const tiles = (key) => stuff({ key: `tile${key}`, rough: 0.4, grain: 0.9, color: "{ float h = line(vLocal.z, 0.24, 0.02, px); c *= 1.0 - 0.35 * h; c = mix(c, c * vec3(0.75, 0.9, 0.7), ss(0.55, 0.8, blot)); }" });
  const shell = b.mesh(ashlar("a"));
  const trims = outside.mesh(ashlar("a"));
  const lids = roofs.mesh(tiles("a"));
  const posts = columns.mesh(stuff({ key: "post", rough: 0.25, grain: 1.2 }));
  const rocks = rock.mesh(stuff({ key: "rock", rough: 0.8, grain: 2.6 }));
  const plain = straight.mesh(ashlar("a"));
  const drawn = town.mesh(ashlar("t"));
  const drawnTops = tops.mesh(tiles("t"));
  const tube = far.mesh(ashlar("r"));
  const inner = room.mesh(stuff({ key: "room", rough: 0.4, grain: 1.2, side: T.DoubleSide }));
  const glow = fire.mesh(stuff({ key: "fire", glow: "outgoingLight = vec3(3.4, 1.15, 0.25) * (0.7 + 0.5 * vnoise(vec2(uClock * 6.0, vLocal.x * 2.0)));" }), { cast: false });
  scene.add(shell, trims, lids, posts, rocks, plain, drawn, drawnTops, tube, fall, inner, glow, pans, rake, steam);
  const emberL = [-1, 1].map((s) => { const l = new T.PointLight([1, 0.42, 0.12], 90, 34, 1.7); l.color.setRGB(1, 0.55, 0.26); l.position.set(X + s * 18, -0.5, 1.6); scene.add(l); return l; });

  // --- trees, people, wagons ---------------------------------------------------------------------------------------------

  const built = [];
  const later = [];
  for (let a = 6; a < 175; a += 4) for (const [q, h] of [[0.93, 9], [0.535, 7]]) {
    if (Math.abs(a - 90) < 6) continue;
    const [x, y] = on(a, q);
    built.push([x, y, h]);
    later.push([x, -y, h]);
  }
  for (let i = 0; i < 230; i++) for (const k of [0.965, 1.0]) { // the rampart of trees
    const a = (TAU * i) / 230;
    if (Math.abs(Math.cos(a)) < 0.028) continue;
    later.push([CITY * k * Math.cos(a), CITY * 0.92 * k * Math.sin(a), 11]);
  }
  for (let y = -R - 14; y > -640; y -= 13) for (const e of [-1, 1]) built.push([e * 9 - 6 * Math.sin(y * 0.013) * smooth(-300, -600, y), y, 11]);
  const woods = [];
  const close = [];
  for (let i = 0; i < 9000 && woods.length < 2400; i++) {
    const x = rnd(-1500, 1500);
    const y = course(x) + WIDE + 14 + 900 * rnd() ** 1.5;
    const by = Math.hypot(x - HOUSE[0] + 30, y - HOUSE[1]);
    if (wob(x * 0.004, y * 0.004) > 0.35 || by < 62) continue;
    (by < 150 ? close : woods).push([x, y, rnd(13, 19)]);
  }
  for (let i = 0; i < 420; i++) {
    const a = rnd(0, TAU);
    const r = rnd(470, 1300);
    const [x, y] = [r * Math.cos(a), r * Math.sin(a)];
    if (y < course(x) - WIDE - 8 && Math.abs(x) > 24 && Math.hypot(x - HOUSE[0] + 30, y - HOUSE[1]) > 75) woods.push([x, y, rnd(8, 15)]);
  }
  for (let i = 0; i < 26; i++) {
    const [x, y] = [HOUSE[0] + rnd(-170, 90), HOUSE[1] + (i % 3 ? 1 : -1) * rnd(34, 70)];
    if (Math.abs(y - course(x)) > WIDE + 9) close.push([x, y, rnd(9, 15)]);
  }
  const grove = trees(built, { fine: true });
  const rampart = trees(later, { seed: 5 });
  scene.add(grove, rampart, trees(woods, { seed: 6 }), trees(close, { seed: 12, fine: true }));

  const village = [];
  for (const [cx, cy, n] of [[430, -820, 46], [-760, -690, 40]]) for (let i = 0; i < n; i++) {
    const a = rnd(0, TAU);
    const r = 20 + 150 * Math.sqrt(rnd());
    village.push([cx + r * Math.cos(a) * 1.4, cy + r * Math.sin(a), 0, rnd(0, 3), rnd(11, 20), rnd(7, 10), rnd(4.5, 7), shade([0.5, 0.45, 0.36], rnd(0.8, 1.1)), shade(TILE, rnd(0.8, 1.2))]);
  }
  const homes = new Builder();
  houses(homes, village, { pitch: 0.95 });
  scene.add(homes.mesh(stuff({ key: "village", window: [3.4, 2.9, 0.95, 1.3], lit: 0.4 })));

  const labour = [[0.30, 0.25, 0.18], [0.24, 0.26, 0.32], [0.38, 0.33, 0.26], [0.30, 0.14, 0.10], [0.17, 0.15, 0.13]];
  scene.add(strollers(150, (r) => { const a = r(4, 176); const [x, y] = on(a, r(0.14, 0.56)); return Math.abs(x) < 3 && y < -80 ? null : [x, y, 0]; }, { seed: 2, era: "hat", tones: [...labour, ...DRESS.dark] }));
  const townsfolk = strollers(200, (r) => { const a = r(0, TAU); const e = r() < 0.6 ? r(0.6, 0.65) : r(0.88, 0.92); const [x, y] = [CITY * e * Math.cos(a), CITY * 0.92 * e * Math.sin(a)]; return [x, y, 0]; }, { seed: 8, era: "hat", tones: [...labour, ...DRESS.old] });
  scene.add(townsfolk);
  const wagons = [];
  for (let i = 0; i < 12; i++) wagons.push({ from: i % 2 ? [2.4, -150, 0] : [-2.4, -340, 0], to: i % 2 ? [2.4, -340, 0] : [-2.4, -150, 0], speed: 1.3, phase: i / 12, tint: [0.33, 0.24, 0.15] });
  for (let i = 0; i < 10; i++) { const a = [30, 75, 105, 150][i % 4]; wagons.push({ from: [...on(a, 0.2), 0], to: [...on(a, 0.49), 0], speed: 1.2, phase: rnd(), back: true, tint: [0.7, 0.68, 0.62] }); }
  scene.add(traffic(cart(), wagons, { shade: 0 }));

  const smoke = puffs(vents.flatMap(([x, y, z]) => Array.from({ length: 9 }, () => [x + rnd(-2, 2), y, z, rnd(5, 9), rnd(0.5, 1)])), { rise: 46, speed: 0.05, drift: [1.1, 0.35], strength: 0.36 });
  const spray = puffs(Array.from({ length: 26 }, () => [HOUSE[0] - 15 - rnd(0, 5), HOUSE[1] + rnd(-6, 6), LEVEL + 0.2, rnd(1.6, 3), rnd(0.4, 0.8)]), { rise: 2.6, speed: 0.4, drift: [-1, 0], strength: 0.32 });
  scene.add(smoke, spray);

  // --- the flight ------------------------------------------------------------------------------------------------------------

  const [hx, hy] = HOUSE;
  const shots = [
    [
      [0, -470, -700, 150, -20, 20, 0, 44],
      [6, -250, -540, 78, 0, -40, 4, 46],
      [10, -70, -440, 44, 0, -80, 5, 48],
      [13, 0, -335, 20, 0, -130, 7, 50],
      [15.5, 0, -262, 8.5, 0, -130, 7, 53],
      [18, -0.6, -200, 3.2, 0, -130, 7, 56],
      [21.5, -0.4, -146, 2.4, 0, -118, 4.2, 60],
      [25, 0, -112, 2.5, 0, 0, 8.5, 60],
      [30, 6, -62, 3.4, 0, 0, 9, 54],
      [34, 17, -25, 4.4, -1, 0, 9, 54],
      [37, 24, -17, 5.0, -4, 0, 8.6, 54],
    ],
    [
      [37, X - 35, 15.4, 2.0, X, 6, 4, 64],
      [43, X - 16, 14.8, 2.5, X + 20, 5, 4, 64],
      [48, X + 4, 15.6, 3.6, X + 34, 2, 5.4, 64],
    ],
    [
      [48, 128, -150, 34, 0, -30, 4, 48],
      [54, 60, -330, 150, 0, -20, 0, 48],
      [60, -110, -520, 300, 0, 20, 0, 48],
      [68, -420, -480, 340, 0, 40, 0, 50],
      [75, -520, -120, 210, -40, 10, 0, 50],
      [79, -470, 150, 105, -120, 20, 0, 50],
    ],
    [
      [79, hx - 92, hy - 20, 11, hx, hy, 5, 46],
      [85, hx - 44, hy + 3, 3.4, hx, hy, 5.4, 52],
      [89, hx - 52, hy + 14, 12, hx + 6, hy - 6, 6, 52],
      [95, hx - 130, hy + 180, 130, 0, 100, 0, 48],
      [102, -120, 860, 330, 0, 60, 0, 48],
    ],
  ];

  return flight({
    f, scene, sky, shots, water,
    near: (t) => (t > 13 && t < 48 ? 0.15 : 1),
    orbit: { target: [0, 0, 6], radius: [60, 1300], start: [560, -1.9, 0.6], low: 3, fov: 46 },
    hours: [[0, 6.3], [13, 7.4], [30, 9.4], [36.9, 10], [37.1, 9], [47.9, 9.2], [48.1, 10.4], [60, 13], [78.9, 16], [79.1, 16.6], [91, 17.3], [102, 18.5]],
    declination: 14,
    haze: [[0, 2600], [20, 5000], [60, 7500], [102, 5200]],
    exposure: [[0, 1.3], [20, 1.2], [36.9, 1.2], [37.1, 2.5], [47.9, 2.4], [48.1, 1.15], [102, 1.25]],
    light: { fill: [[0, 1], [36.9, 1], [37.1, 0.7], [47.9, 0.7], [48.1, 1], [102, 1]] },
    each({ t, w, free }) {
      const time = free ? 1e9 : t;
      town.now.value = tops.now.value = time;
      uTown.value = smooth(START, START + 5, time);
      plain.visible = time < START + 1.2;
      plain.scale.z = Math.max(0.001, 1 - smooth(START - 0.4, START + 1.2, time));
      rampart.scale.z = Math.max(0.001, smooth(START + 5, START + 11, time));
      rampart.visible = time > START + 5;
      townsfolk.visible = time > START + 11;
      const within = !free && t > 37 && t < 48;
      for (const o of [inner, glow, pans, rake, steam, ...emberL]) o.visible = within;
      lids.visible = trims.visible = !within;
      smoke.visible = !within;
      emberL.forEach((l, i) => (l.intensity = 95 + 26 * Math.sin(w * 7 + i * 2) * Math.sin(w * 3.1)));
      const river_ = !free && t > 79 && t < 91;
      if (within) { sky.focus.set(X, 6, 4); sky.reach = 55; }
      else if (!free && t > 14 && t < 37) { sky.focus.set(0, Math.round(ramp([[14, -170], [24, -110], [30, -30], [37, -10]], t) / 15) * 15, 5); sky.reach = 80; }
      else if (river_) { sky.focus.set(hx, hy, 4); sky.reach = 80; }
      else { sky.focus.set(0, 0, 0); sky.reach = 430; }
      return { shadows: within || (!free && t > START - 1 && t < START + 14) };
    },
  });
}
