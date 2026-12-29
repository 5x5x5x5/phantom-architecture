// A royal palace for Hyde Park, from the plate that John Soane published in 1828.

import { Air } from "./air.js";
import { Builder, TAU, dice } from "./build.js";
import { BARE, DRESS, T, Works, column, flight, flock, ground, hills, houses, mass, person, pitched, puffs, ramp, shade, shader, smooth, strollers, stuff, trees, wall } from "./kit.js";
import { Water } from "./water.js";

export const stops = [
  { t: 0, title: "An exercise", text: "John Soane was twenty-five, and in Rome on a travelling scholarship, when he designed this for Hyde Park in 1779. It had no client. We know it from a bird’s-eye view that he published in 1828." },
  { t: 14, title: "The corner", text: "At each corner a round columned tower stands behind an entrance of ten columns, between two triumphal arches. The curved ramps with their rows of busts, and the tall pairs of columns, are in the view." },
  { t: 26, title: "How large?", text: "Soane gave no dimension. But he wrote that the portico was copied from the Pantheon’s, which is {portico} m wide. Measured by that, the view makes it about {side} m from one corner entrance to the next." },
  { t: 40, title: "A dome under a dome", text: "“Under this Dome is another of a smaller diameter, leaving a space for the admission of light.” Soane had seen it done at the Invalides in Paris. No drawing shows the inside. The ring of columns and the hidden windows are ours." },
  { t: 54, title: "The Solar System", text: "The inner dome was to show the planets “by aid of appropriate machinery”. In 1779 there were six of them. Uranus was found two years later." },
  { t: 67, title: "Three courts", text: "Three ranges run in from the porticoes and leave three courts, each with a fountain. The outline came from Vignola’s pentagon at Caprarola. Soane also named Hadrian’s Villa and Diocletian’s palace at Split." },
  { t: 80, title: "How to pay for it", text: "A series of “magnificent Hotels”, which then meant great private houses, was to run from Knightsbridge to Bayswater and meet the cost. We have had to imagine all of them." },
  { t: 92, title: "What he kept", text: "The dome lit from above and the hidden light stayed with him for fifty years. In the breakfast room of his own house a small dome hangs clear of the walls, and daylight comes down behind it. In the palace it lit the planets. In the house it lights a table." },
];

const STONE = [0.60, 0.565, 0.49];
const DARKER = shade(STONE, 0.86);
const LEAD = [0.27, 0.285, 0.30];
const RAD = Math.PI / 180;

export async function make({ facts }) {
  const f = facts["soane-royal-palace"];
  const P = f.size.portico;
  const [BASE, ORDER] = [5, 0.4275 * P]; // the Pantheon's columns, against the width of its portico
  const ROOF = BASE + ORDER + 2.9;
  const ENTRY = f.size.side / Math.sqrt(3); // from the centre to a corner entrance
  const K = ENTRY / 161.7;
  const [MID, FACE, BACK, BEND, FRONT, DOME] = [61, 69.5, 54, 84, 82.2, 47].map((v) => v * K);
  const scene = new T.Scene();
  const sky = new Air(scene, { ground: [0.27, 0.26, 0.18], shadow: 200, map: 3072 });
  const rnd = dice(1779);

  // --- Hyde Park ------------------------------------------------------------------------------------

  const LAKE = "abs(w.y + 520.0 - (w.x < -100.0 ? 0.0009 * (w.x + 100.0) * (w.x + 100.0) : -0.00016 * (w.x + 100.0) * (w.x + 100.0))) < 42.0 * sqrt(max(0.0, 1.0 - pow(abs(w.x + 90.0) / 640.0, 4.0)))";
  const lake = (x, y, more = 0) => Math.abs(y + 520 - (x < -100 ? 0.0009 : -0.00016) * (x + 100) ** 2) < 42 * Math.sqrt(Math.max(0, 1 - (Math.abs(x + 90) / 640) ** 4)) + more;
  const uRow = { value: 0 };
  scene.add(ground({
    key: "soane", land: ["meadow", "earth", "flags"], size: 15000, uniforms: { uRow }, hole: LAKE,
    head: "uniform float uRow; float tri(vec2 p){ float m = -1e9; for (int i = 0; i < 3; i++) { float a = -0.5235988 + float(i) * 2.0943951; m = max(m, dot(p, vec2(cos(a), sin(a)))); } return m; }",
    color: /* glsl */ `
      vec3 grass = meadow(w, px, d), way = mix(earth(w, px, d), vec3(0.42, 0.37, 0.28), 0.5) * 1.05;
      float r = length(w), t_ = tri(w), a = atan(w.y, w.x);
      c = grass;
      c = mix(c, way, ss(${(FACE + 48).toFixed(1)}, ${(FACE + 44).toFixed(1)}, t_) * ss(${(FACE + 2).toFixed(1)}, ${(FACE + 4).toFixed(1)}, t_) * 0.9);
      float court = ss(${FACE.toFixed(1)}, ${(FACE - 1).toFixed(1)}, t_); vec2 h = w; float best = 1e9;
      for (int i = 0; i < 3; i++) { float b = 0.5235988 + float(i) * 2.0943951; best = min(best, length(w - ${(45 * K).toFixed(1)} * vec2(cos(b), sin(b)))); }
      vec3 yard = mix(way * 1.08, grass, ss(10.0, 10.5, best) * ss(25.0, 24.5, best) * (0.5 + 0.5 * step(0.12, abs(fract(atan(w.y, w.x) * 3.0) - 0.5))));
      c = mix(c, yard, court);
      for (int i = 0; i < 3; i++) { float b = 0.5235988 + float(i) * 2.0943951; vec2 e = vec2(cos(b), sin(b)); float u = dot(w, e), v = dot(w, vec2(-e.y, e.x)); c = mix(c, way, ss(15.0, 14.0, abs(v)) * step(${(ENTRY + 14).toFixed(1)}, u) * step(u, 560.0)); }
      c = mix(c, way, ss(4.0, 3.2, abs(w.y - 250.0 - 40.0 * sin(w.x * 0.006))) * step(abs(w.x), 740.0) * ss(${(FACE + 80).toFixed(1)}, ${(FACE + 84).toFixed(1)}, t_));
      c = mix(c, way, max(ss(9.0, 8.0, abs(w.x + 775.0)) * step(abs(w.y), 760.0), ss(36.0, 34.0, abs(w.x + 838.0)) * step(abs(w.y), 700.0) * 0.6) * uRow);
      float town = max(ss(745.0, 750.0, w.x), max(ss(-745.0, -750.0, w.y), ss(760.0, 765.0, w.y) * step(w.x, 1200.0) * step(-200.0, w.x)));
      c = mix(c, vec3(0.24, 0.22, 0.19) * (0.85 + 0.3 * fbm(w * 0.02)), town * ss(5200.0, 3200.0, r));`,
  }));
  scene.add(hills({ from: 7000, to: 12000, high: 210, seed: 11, color: [0.13, 0.15, 0.09] }));
  const water = new Water({ size: 3000, height: -1.2, deep: [0.02, 0.034, 0.034], swell: 0.35 });
  scene.add(water.mesh);

  // --- one side and one corner of the palace, facing south ---------------------------------------------
  // Measured off the plate of 1828 by fitting a camera to it. The same figures are in the drawing's model.

  const plain = new Builder(); // walls
  const fine = new Builder(); // columns and mouldings
  const lead = new Builder(); // roofs and domes
  const statues = [];
  const slab = (b, x0, x1, y0, y1, z0, z1, tone = STONE) => { b.color = tone; b.box([(x0 + x1) / 2, (y0 + y1) / 2, z0], [x1 - x0, y1 - y0, z1 - z0]); };
  /** Two ridged roofs side by side with a gutter between, and rows of chimneys across them. */
  const double = (b, c, [x0, x1, y0, y1], along) => {
    slab(b, x0, x1, y0, y1, ROOF - 0.35, ROOF, LEAD);
    for (const s of [-1, 1]) {
      const at = along ? [(x0 + x1) / 2 + (s * (x1 - x0)) / 4, (y0 + y1) / 2, ROOF] : [(x0 + x1) / 2, (y0 + y1) / 2 + (s * (y1 - y0)) / 4, ROOF];
      const size = along ? [(x1 - x0) / 2 - 1.5, y1 - y0] : [x1 - x0, (y1 - y0) / 2 - 1.5];
      pitched(b, at, size, 1.8, 0, { along, inset: 0, over: 0, tone: LEAD, gable: STONE });
    }
    c.color = DARKER;
    const long = along ? y1 - y0 : x1 - x0;
    const n = Math.max(1, Math.round(long / 20));
    for (let i = 0; i < n; i++) {
      const u = (along ? y0 : x0) + (long * (i + 0.5)) / n;
      const [w, d] = along ? [x1 - x0 - 3, 1.5] : [1.5, y1 - y0 - 3];
      const at = along ? [(x0 + x1) / 2, u] : [u, (y0 + y1) / 2];
      c.box([...at, ROOF], [w, d, 2.7]);
      for (let k = 0; k < 7; k++) { const v = ((k - 3) / 3.4) * ((along ? w : d) / 2); c.box([at[0] + (along ? v : 0), at[1] + (along ? 0 : v), ROOF + 2.7], [0.8, 0.8, 0.9]); }
    }
  };
  const cornice = (b, x0, x1, y0, y1, z = BASE + ORDER) => { slab(b, x0, x1, y0, y1, z, z + 1.7); slab(b, x0 - 0.6, x1 + 0.6, y0 - 0.6, y1 + 0.6, z + 1.7, z + 2.3); };
  /** Two rows of windows for a wall of a given length, less those that `skip`. */
  const rows = (long, step = 4.4, skip = () => false) => {
    const n = Math.max(1, Math.round(long / step));
    return Array.from({ length: n }, (_, i) => ((i + 0.5) * long) / n).filter((u) => !skip(u)).flatMap((u) => [[u, 0.95, 1.2, 6.4, true], [u, 0.8, 9.6, 11.8, true]]);
  };
  for (const s of [-1, 1]) {
    const [a, b] = [s * (P / 2 + 1), s * BEND].sort((p, q) => p - q);
    const L = b - a;
    const n = Math.round(L / 4.4);
    slab(plain, a, b, -FACE - 0.9, -BACK + 0.6, 0, BASE, DARKER);
    wall(plain, [a, -FACE + 2.4], [b, -FACE + 2.4], BASE, BASE + ORDER, Array.from({ length: n }, (_, i) => [((i + 0.5) * L) / n, 1.05, i % 2 ? 1.1 : 0.05, i % 2 ? 6.6 : 8]), { tone: STONE, deep: 0.8 });
    wall(plain, [b, -BACK], [a, -BACK], BASE, BASE + ORDER, rows(L, 4.4, (u) => Math.abs(b - u - s * DOME) < 7.6), { tone: STONE, deep: 0.6 });
    fine.color = STONE;
    for (let i = 0; i <= n; i++) column(fine, [a + (i * L) / n, -FACE, BASE], ORDER, 0.64, { sides: 9 });
    cornice(fine, a, b, -FACE - 0.7, -BACK + 0.2);
    slab(fine, a, b, -FACE - 0.3, -FACE + 0.3, BASE + ORDER + 2.3, ROOF + 0.4);
    double(lead, plain, [a, b, -FACE + 0.8, -BACK], 0);
    for (let i = 0; i < 10; i++) statues.push([a + (L * (i + 0.5)) / 10, -FACE, ROOF + 0.4, -Math.PI / 2, 1.5, 1]);
    // a small dome on a square attic, with a round bay of columns to the court
    const c = [s * DOME, -MID];
    mass(plain, c, [17.6, 17], ROOF, ROOF + 3.4, 0, { tone: STONE, front: [-6, -2, 2, 6].map((u) => [u, 0.6, 0.9, 2.3, true]), back: [-6, -2, 2, 6].map((u) => [u, 0.6, 0.9, 2.3, true]) });
    slab(fine, c[0] - 9.2, c[0] + 9.2, c[1] - 8.9, c[1] + 8.9, ROOF + 3.1, ROOF + 3.6);
    lead.color = LEAD;
    lead.lathe([[8.2, ROOF + 3.6], [8.2, ROOF + 4.5], [7.6, ROOF + 4.6], [7.4, ROOF + 5.6], [6.5, ROOF + 7.5], [5.0, ROOF + 9.0], [2.8, ROOF + 10.0], [2.8, ROOF + 10.7], [0, ROOF + 10.7]], [...c, 0], 36);
    plain.color = DARKER;
    plain.lathe([[7.6, 0], [7.6, BASE], [5.6, BASE], [5.6, BASE + ORDER]], [c[0], -BACK, 0], 28);
    fine.color = STONE;
    for (let i = 0; i < 9; i++) { const t = (Math.PI * i) / 8; column(fine, [c[0] + 6.9 * Math.cos(t), -BACK + 6.9 * Math.sin(t), BASE], ORDER, 0.6, { sides: 9 }); }
    for (let i = 0; i < 8; i++) { const t = (Math.PI * (i + 0.5)) / 8; plain.color = [0.05, 0.042, 0.035]; plain.box([c[0] + 5.6 * Math.cos(t), -BACK + 5.6 * Math.sin(t), BASE + 1], [0.3, 1.5, 6.4], t); }
    fine.lathe([[7.5, BASE + ORDER], [7.5, BASE + ORDER + 1.7], [8.1, BASE + ORDER + 1.8], [8.1, BASE + ORDER + 2.4], [0, ROOF]], [c[0], -BACK, 0], 28);
  }
  // the portico, and the block behind it
  slab(plain, -P / 2, P / 2, -FRONT, -MID, 0, BASE, DARKER);
  const over = [-13, -8, -3, 3, 8, 13].map((u) => [u, 0.8, ORDER + 4.6, ORDER + 7.2, true]);
  mass(plain, [0, -MID - 0.5], [P + 2.4, 22], BASE, ROOF + 6.4, 0, { tone: STONE, front: [[0, 1.9, 0.05, 9.5], ...[-13.5, -9, -4.5, 4.5, 9, 13.5].map((u) => [u, 1, 0.05, 6.6])], back: [...over, [-12, 0.95, 1.2, 6.4, true], [12, 0.95, 1.2, 6.4, true]], left: [[8, 0.8, ORDER + 4.6, ORDER + 7.2, true], [3, 0.8, ORDER + 4.6, ORDER + 7.2, true]], right: [[-8, 0.8, ORDER + 4.6, ORDER + 7.2, true], [-3, 0.8, ORDER + 4.6, ORDER + 7.2, true]] });
  slab(plain, -(P + 2.4) / 2, (P + 2.4) / 2, -MID - 11.5, -MID + 10.5, 0, BASE, DARKER);
  slab(fine, -P / 2 - 2, P / 2 + 2, -MID - 12.3, -MID + 11.3, ROOF + 5.8, ROOF + 6.4);
  pitched(lead, [0, -MID - 0.5, ROOF + 6.4], [P + 2.4, 22], 5, 0, { tone: LEAD, inset: 12, over: 0.8 });
  mass(plain, [0, -MID - 0.5], [9, 5.4], ROOF + 9.8, ROOF + 13.4, 0, { tone: STONE });
  slab(fine, -5, 5, -MID - 3.7, -MID + 2.7, ROOF + 13.4, ROOF + 14);
  fine.color = STONE;
  for (let i = 0; i < 8; i++) for (let j = 0; j < 3; j++) {
    if (j && (i === 1 || i === 3 || i === 4 || i === 6)) continue; // the inner rows stand in line with every third, as in Rome
    column(fine, [-P / 2 + 0.75 + ((P - 1.5) * i) / 7, -FRONT + 1.3 + 4.5 * j, BASE], ORDER, 0.75, { sides: 18 });
  }
  slab(fine, -P / 2, P / 2, -FRONT + 0.5, -FRONT + 2.1, BASE + ORDER, BASE + ORDER + 1.9);
  for (const s of [-1, 1]) slab(fine, s * (P / 2 - 0.8) - 0.8, s * (P / 2 - 0.8) + 0.8, -FRONT + 2.1, -MID - 11, BASE + ORDER, BASE + ORDER + 1.9);
  slab(fine, -P / 2 - 0.8, P / 2 + 0.8, -FRONT - 0.3, -MID - 11, BASE + ORDER + 1.9, ROOF);
  pitched(lead, [0, -(FRONT + MID + 11) / 2 + 0.3, ROOF], [P, FRONT - MID - 11.6], 6.8, 0, { along: 1, inset: 0, over: 0.8, tone: LEAD, gable: STONE, trim: 0.9 });
  for (let i = 0; i < 12; i++) slab(plain, -12.5, 12.5, -FRONT - 0.83 * (i + 1), -FRONT - 0.83 * i, 0, BASE - 0.415 * i - 0.1, STONE);
  for (const s of [-1, 1]) {
    slab(plain, s * 14.6 - 2.1, s * 14.6 + 2.1, -FRONT - 11, -FRONT, 0, BASE * 0.9);
    statues.push([s * 14.6, -FRONT - 9, BASE * 0.9, -Math.PI / 2, 2.2, 1], [s * (P / 2 - 1), -FRONT + 0.8, ROOF + 0.3, -Math.PI / 2, 1.7, 1]);
  }
  statues.push([0, -FRONT + 0.6, ROOF + 7.3, -Math.PI / 2, 2, 1]);
  // the range inward to the rotunda
  {
    const [y0, y1] = [-(MID - 10.5), -16.4];
    slab(plain, -7.6, 7.6, y0, y1, 0, BASE, DARKER);
    wall(plain, [7, y0], [7, y1], BASE, BASE + ORDER, rows(y1 - y0), { tone: STONE, deep: 0.6 });
    wall(plain, [-7, y1], [-7, y0], BASE, BASE + ORDER, rows(y1 - y0), { tone: STONE, deep: 0.6 });
    cornice(fine, -7.2, 7.2, y0, y1);
    double(lead, plain, [-6.8, 6.8, y0, y1], 1);
  }

  // the corner, drawn facing south
  const cp = new Builder();
  const cf = new Builder();
  const cl = new Builder();
  const cs = [];
  const TOWER = [0, -115 * K];
  {
    const [y0, y1] = [-149 * K, -100 * K];
    const D = y1 - y0;
    slab(cp, -18.6, 18.6, y0, y1 + 0.5, 0, BASE, DARKER);
    const side = (u) => u < 25; // the arches stand before this part
    wall(cp, [18, y0], [18, y1], BASE, BASE + ORDER, rows(D, 4.4, side), { tone: STONE, deep: 0.6 });
    wall(cp, [-18, y1], [-18, y0], BASE, BASE + ORDER, rows(D, 4.4, (u) => side(D - u)), { tone: STONE, deep: 0.6 });
    wall(cp, [18, y1], [-18, y1], BASE, BASE + ORDER, rows(36, 4.4), { tone: STONE, deep: 0.6 });
    wall(cp, [-18, y0], [18, y0], BASE, BASE + ORDER, [[18, 1.9, 0.05, 9], ...[6, 10, 14, 22, 26, 30].map((u) => [u, 0.95, 0.05, 6.4])], { tone: STONE, deep: 0.8 });
    cornice(cf, -18.4, 18.4, y0, y1);
    slab(cl, -18, 18, y0, y1, BASE + ORDER + 2.3, ROOF, LEAD);
    cf.color = STONE;
    for (const s of [-1, 1]) for (let i = 0; i < 5; i++) { column(cf, [s * 19, -108.5 * K - 4.3 * i, BASE], ORDER, 0.62, { sides: 9 }); }
    for (const s of [-1, 1]) { slab(cp, s > 0 ? 18 : -20, s > 0 ? 20 : -18, -128 * K, -107.5 * K, 0, BASE, DARKER); slab(cf, s > 0 ? 18 : -19.7, s > 0 ? 19.7 : -18, -128 * K, -107.5 * K, BASE + ORDER, BASE + ORDER + 1.7); for (let i = 0; i < 4; i++) cs.push([s * 19, -110.5 * K - 4.6 * i, BASE + ORDER + 1.7, s > 0 ? 0 : Math.PI, 1.5, 1]); }
    // the round tower
    mass(cp, TOWER, [24, 24], ROOF, ROOF + 2.4, 0, { tone: STONE });
    cf.lathe([[10, ROOF + 2.4], [10, ROOF + 4.4], [6.4, ROOF + 4.4], [6.4, ROOF + 16]], [...TOWER, 0], 40);
    for (let i = 0; i < 16; i++) { const t = (TAU * i) / 16; column(cf, [8 * Math.cos(t), TOWER[1] + 8 * Math.sin(t), ROOF + 4.4], 11.5, 0.52, { sides: 9 }); const v = t + TAU / 32; cp.color = [0.05, 0.042, 0.035]; if (i % 2) cp.box([6.4 * Math.cos(v), TOWER[1] + 6.4 * Math.sin(v), ROOF + 5.6], [0.3, 1.3, 5.4], v); }
    cf.color = STONE;
    cf.lathe([[7.2, ROOF + 15.9], [8.7, ROOF + 15.9], [8.7, ROOF + 18.3], [9.4, ROOF + 18.8], [9.4, ROOF + 19.4], [7.8, ROOF + 19.4], [7.8, ROOF + 21], [6.1, ROOF + 21], [6.1, ROOF + 22.6], [4.4, ROOF + 22.6], [4.4, ROOF + 23.8], [0, ROOF + 23.8]], [...TOWER, 0], 40);
    for (let i = 0; i < 7; i++) { const t = (TAU * i) / 7; cs.push([3.2 * Math.cos(t), TOWER[1] + 3.2 * Math.sin(t), ROOF + 23.8, t, 1.9, 1]); }
    // a small round lantern on the way in to the court
    cf.lathe([[4, ROOF], [4, ROOF + 5.4], [4.6, ROOF + 5.7], [4.6, ROOF + 6.3]], [0, -97 * K, 0], 26);
    cl.color = LEAD;
    cl.lathe([[4.5, ROOF + 6.3], [3, ROOF + 7.4], [0, ROOF + 7.8]], [0, -97 * K, 0], 26);
    // a triumphal arch at each end, with its trophies
    for (const s of [-1, 1]) {
      const c = [s * 17.4, -140.5 * K];
      mass(cp, c, [7.4, 25 * K], 0, ROOF + 4.6, 0, { tone: STONE, [s > 0 ? "right" : "left"]: [[0, 3.2, 0.05, 11.5], [-7.4, 1, 6, 12], [7.4, 1, 6, 12]], front: [[0, 1.4, BASE, BASE + 8]] });
      const x = s * 21.9;
      for (const v of [-10.6, -5.4, 5.4, 10.6]) {
        slab(cp, x - 1.1, x + 1.1, c[1] + v - 1.1, c[1] + v + 1.1, 0, BASE);
        cf.color = STONE;
        column(cf, [x, c[1] + v, BASE], ORDER, 0.75, { sides: 14 });
        slab(cf, Math.min(x + s * 0.9, x - s * 1.4), Math.max(x + s * 0.9, x - s * 1.4), c[1] + v - 0.9, c[1] + v + 0.9, BASE + ORDER, ROOF);
        cs.push([x, c[1] + v, ROOF, s > 0 ? 0 : Math.PI, 1.5, 1]);
      }
      slab(cf, c[0] - 4.2, c[0] + 4.2, c[1] - 12.9 * K, c[1] + 12.9 * K, ROOF - 0.7, ROOF);
      slab(cf, c[0] - 4.3, c[0] + 4.3, c[1] - 13 * K, c[1] + 13 * K, ROOF + 4.2, ROOF + 4.8);
      slab(cp, c[0] - 1.8, c[0] + 1.8, c[1] - 3.5, c[1] + 3.5, ROOF + 4.8, ROOF + 6.4);
      for (const v of [-2.4, 0, 2.4]) cs.push([c[0], c[1] + v, ROOF + 6.4, s > 0 ? 0 : Math.PI, 1.7, 1]);
    }
    pitched(cl, [0, -140 * K, ROOF], [27, 18], 3.6, 0, { along: 0, inset: 0, over: 0, tone: LEAD, gable: STONE });
    // the entrance: ten columns, two deep, between the arches
    slab(cp, -14.5, 14.5, -ENTRY, -149 * K, 0, BASE, DARKER);
    cf.color = STONE;
    for (let i = 0; i < 10; i++) for (const v of [-160.6 * K, -156.4 * K]) column(cf, [-13.1 + (26.2 * i) / 9, v, BASE], ORDER, 0.68, { sides: 14 });
    slab(cf, -14, 14, -ENTRY + 0.3, -148 * K, BASE + ORDER, BASE + ORDER + 1.9);
    slab(cf, -14.7, 14.7, -ENTRY - 0.4, -148 * K, BASE + ORDER + 1.9, ROOF);
    for (let i = 0; i < 10; i++) cs.push([-13.1 + (26.2 * i) / 9, -160.6 * K, ROOF, -Math.PI / 2, 1.6, 1]);
    for (let i = 0; i < 12; i++) slab(cp, -9.5, 9.5, -ENTRY - 0.9 * (i + 1), -ENTRY - 0.9 * i, 0, BASE - 0.415 * i - 0.1, STONE);
    for (const s of [-1, 1]) {
      slab(cp, s * 11.4 - 1.9, s * 11.4 + 1.9, -ENTRY - 12, -ENTRY, 0, BASE * 0.9);
      cf.color = STONE;
      cf.lathe([[1.5, BASE * 0.9], [1.3, BASE * 0.9 + 1.8], [1.6, BASE * 0.9 + 2]], [s * 11.4, -ENTRY - 9.6, 0], 16);
      cs.push([s * 11.4, -ENTRY - 9.6, BASE * 0.9 + 2, -Math.PI / 2, 1.8, 1]);
    }
  }

  // the fountain in the court behind the corner
  const basin = new Builder();
  basin.color = STONE;
  basin.lathe([[6.4, 0], [6.4, 0.8], [5.2, 0.8], [5.2, 1.5], [4.4, 1.5], [4.4, 0.6]], [0, 0, 0], 48);
  basin.lathe([[1.0, 0], [0.6, 2.0], [2.4, 3.2], [2.4, 3.5], [0, 3.3]], [0, 0, 0], 24);
  basin.color = [0.12, 0.18, 0.18];
  basin.lathe([[4.4, 1.2], [0, 1.2]], [0, 0, 0], 48);

  const ashlar = (key, o = {}) => stuff({ key: `soane${key}`, course: [2.1, 0.75, 0.32], rough: 0.22, grain: 0.6, grime: 0.12, ...o });
  const mats = { plain: ashlar("p"), fine: stuff({ key: "soanef", rough: 0.2, grain: 0.8, grime: 0.08 }), lead: stuff({ key: "lead", rough: 0.3, grain: 0.5, color: "{ float a = atan(vLocal.y, vLocal.x); c *= 1.0 - 0.18 * line(q.x, 1.1, 0.03, px); }" }) };
  const outside = new T.Group();
  const bodies = [];
  const place = (b, m, a) => {
    const mesh = new T.Mesh(b.geometry().rotateZ(a), m);
    mesh.castShadow = mesh.receiveShadow = true;
    outside.add(mesh);
  };
  const JETS = [];
  for (let k = 0; k < 3; k++) {
    const a = (120 * k + 60) * RAD;
    place(plain, mats.plain, a);
    place(fine, mats.fine, a);
    place(lead, mats.lead, a);
    for (const [b, m] of [[cp, mats.plain], [cf, mats.fine], [cl, mats.lead]]) place(b, m, a + 60 * RAD);
    const [c, s] = [Math.cos(a), Math.sin(a)];
    for (const [x, y_, z, t, k_, h] of statues) bodies.push([x * c - y_ * s, x * s + y_ * c, z, t + a, k_, h]);
    const e = a + 60 * RAD;
    for (const [x, y_, z, t, k_, h] of cs) bodies.push([x * Math.cos(e) - y_ * Math.sin(e), x * Math.sin(e) + y_ * Math.cos(e), z, t + e, k_, h]);
    const at = [45 * K * Math.sin(e), -45 * K * Math.cos(e)];
    const g = basin.geometry().translate(at[0], at[1], 0);
    const m = new T.Mesh(g, mats.fine);
    m.receiveShadow = m.castShadow = true;
    outside.add(m);
    for (let i = 0; i < 16; i++) JETS.push([at[0], at[1], 3.4, rnd(0.4, 0.9), rnd(0.6, 1)]);
  }
  for (let i = 0; i < 6; i++) { const t = (TAU * i) / 6; bodies.push([15.6 * Math.cos(t), 15.6 * Math.sin(t), ROOF + 1.6, t, 1.6, 1], [1.8 * Math.cos(t), 1.8 * Math.sin(t), ROOF + 18.2, t, 1.7, 1]); }

  // the ramps before the southern corner, between rows of busts, and the tall columns at their ends
  {
    const b = new Builder();
    for (const s of [-1, 1]) for (const d of [0, 11]) {
      const at = (i) => { const t = (52 * RAD * i) / 15; return [s * (22 + (62 + 0.8 * d) * Math.sin(t)) * K, -(135 + d + 58 * (1 - Math.cos(t))) * K]; };
      for (let i = 0; i < 15; i++) {
        b.color = DARKER;
        b.beam([...at(i), 0.55], [...at(i + 1), 0.55], 1.5, 1.1);
        if (i < 2) continue;
        const [x, y_] = at(i);
        b.color = STONE;
        b.box([x, y_, 0], [1.7, 1.7, 2.1]);
        b.lathe([[0.55, 2.1], [0.8, 2.6], [0.75, 3.0], [0.3, 3.3], [0.45, 3.65], [0.3, 4.1], [0, 4.2]], [x, y_, 0], 8);
      }
      const [x, y_] = at(15);
      b.color = STONE;
      b.box([x, y_, 0], [4, 4, 3.2]);
      column(b, [x, y_, 3.2], 16, 1.15, { sides: 18 });
      b.box([x, y_, 12.6], [3.8, 0.8, 0.8]);
      b.box([x, y_, 19.2], [2.8, 2.8, 0.7]);
      bodies.push([x, y_, 19.9, -Math.PI / 2, 2.2, 1]);
    }
    place(b, mats.fine, 0);
  }

  // the rotunda from outside: six sides, a low drum with a frieze, a stepped dome and a group on top
  {
    const [w, b, l] = [new Builder(), new Builder(), new Builder()];
    const hex = Array.from({ length: 6 }, (_, i) => [19.5 * Math.cos((TAU * i) / 6), 19.5 * Math.sin((TAU * i) / 6)]);
    hex.forEach((p, i) => {
      const q = hex[(i + 1) % 6];
      wall(w, p, q, BASE, BASE + ORDER, i % 2 ? [] : [3, 6.5, 13, 16.5].flatMap((u) => [[u, 0.95, 1.2, 6.4, true], [u, 0.8, 9.6, 11.8, true]]).concat([[9.75, 1.3, 0.05, 7]]), { tone: STONE, deep: 0.7 });
      const [e, n] = [[(q[0] - p[0]) / 19.5, (q[1] - p[1]) / 19.5], [(q[1] - p[1]) / 19.5, -(q[0] - p[0]) / 19.5]];
      b.color = STONE;
      if (i % 2 === 0) for (let k = 0; k < 6; k++) { const u = 1.4 + (16.7 * k) / 5; column(b, [p[0] + e[0] * u + n[0] * 1.3, p[1] + e[1] * u + n[1] * 1.3, BASE], ORDER, 0.62, { sides: 9 }); }
    });
    const solid = (r, z0, z1, tone) => { b.color = tone; b.lathe([[r, z0], [r, z1], [0, z1]], [0, 0, 0], 6); };
    solid(22.4, 0, BASE, DARKER);
    solid(22.2, BASE + ORDER, BASE + ORDER + 1.7, STONE);
    solid(22.9, BASE + ORDER + 1.7, BASE + ORDER + 2.3, STONE);
    solid(21.6, BASE + ORDER + 2.3, ROOF, LEAD);
    b.color = STONE;
    b.lathe([[16.6, ROOF], [16.6, ROOF + 1.6], [14.4, ROOF + 1.6], [14.4, ROOF + 6], [15.2, ROOF + 6.4], [15.2, ROOF + 7], [13, ROOF + 7]], [0, 0, 0], 64);
    b.color = shade(STONE, 1.08);
    for (let i = 0; i < 40; i++) { const t = (TAU * (i + 0.5)) / 40; b.lathe([[0.55, 0], [0.75, 0.25], [0.4, 0.5], [0, 0.5]].map(([r, z]) => [r, z + ROOF + 3 + 0.7 * (i % 2)]), [14.35 * Math.cos(t), 14.35 * Math.sin(t), 0], 8); }
    l.color = shade(LEAD, 1.15);
    const prof = [];
    for (let i = 0; i < 3; i++) prof.push([14.3 - i, ROOF + 7 + i], [14.3 - i, ROOF + 8 + i]);
    for (let i = 0; i < 8; i++) prof.push([11.6 * Math.cos(10.2 * i * RAD), ROOF + 10 + 7.9 * Math.sin(10.2 * i * RAD)]);
    prof.push([3.4, ROOF + 18.2], [0, ROOF + 18.2]);
    l.lathe(prof, [0, 0, 0], 64);
    place(w, mats.plain, 0);
    place(b, mats.fine, 0);
    place(l, mats.lead, 0);
  }
  const figures = flock(person("robe"), stuff({ key: "statue", rough: 0.2, color: "c = vec3(0.52, 0.49, 0.43) * (0.8 + 0.3 * blot);" }), bodies, () => STONE);
  outside.add(figures);
  scene.add(outside);
  const spout = puffs(JETS, { color: "uHorizon * 0.9 + vec3(0.1)", rise: 4.4, speed: 0.55, drift: [0.3, 0.15], strength: 0.5 });
  scene.add(spout);

  // --- a dome under a dome ---------------------------------------------------------------------------------
  // Soane describes it in two sentences. The outer shell fits inside the dome of the plate; the
  // smaller dome stands on a ring of columns, and low windows between the two are out of sight from below.

  const R = 12.4;
  const r2 = 7.7;
  const FLOOR = BASE;
  const CAP = FLOOR + 10.2; // the top of the columns
  const RIM = CAP + 1.7; // where the inner dome springs
  const SPRING = 26.2; // and the outer
  const LIGHTS = [SPRING - 4.6, SPRING - 0.9];
  const HUNG = RIM - 0.4;
  const rotunda = new T.Group();
  const orrery = new T.Group();
  const arms = [];
  {
    const b = new Builder();
    const warm = [0.60, 0.54, 0.43];
    const pale = [0.66, 0.60, 0.49];
    b.color = [0.36, 0.32, 0.26];
    b.lathe([[R + 2.4, FLOOR], [0, FLOOR]], [0, 0, 0], 64);
    const arc = (r, a0, a1, z0, z1, m, tone) => {
      b.color = tone;
      for (let i = 0; i < m; i++) {
        const [p, q] = [a0 + ((a1 - a0) * i) / m, a0 + ((a1 - a0) * (i + 1)) / m];
        const at = (t, z) => [r * Math.cos(t), r * Math.sin(t), z];
        const nrm = (t) => [-Math.cos(t), -Math.sin(t), 0];
        b.quad(at(q, z0), at(p, z0), at(p, z1), at(q, z1), null, [nrm(q), nrm(p), nrm(p), nrm(q)]);
      }
    };
    // the outer wall: twelve bays between pilasters, with niches; three of the bays are doors
    for (let k = 0; k < 12; k++) {
      const mid = ((k + 0.5) * TAU) / 12;
      const half = 0.13;
      const at = (r, t, z) => [r * Math.cos(t), r * Math.sin(t), z];
      const head = FLOOR + 7;
      const dark = k % 4 === 1;
      arc(R, mid + half, mid + TAU / 12 - half, FLOOR, CAP, 4, [0.46, 0.27, 0.19]);
      arc(R, mid - half, mid + half, head, CAP, 4, warm);
      arc(R + 1.5, mid - half, mid + half, FLOOR, head, 4, dark ? [0.10, 0.08, 0.07] : shade(warm, 0.66));
      b.color = pale;
      for (const e of [-1, 1]) {
        const t = mid + e * half;
        const q = [at(R, t, FLOOR), at(R + 1.5, t, FLOOR), at(R + 1.5, t, head), at(R, t, head)];
        b.quad(...(e > 0 ? q.reverse() : q));
        b.box([(R - 0.15) * Math.cos(mid + e * 0.215), (R - 0.15) * Math.sin(mid + e * 0.215), FLOOR], [0.4, 0.75, CAP - FLOOR], mid + e * 0.215);
      }
      b.quad(at(R, mid + half, head), at(R + 1.5, mid + half, head), at(R + 1.5, mid - half, head), at(R, mid - half, head));
      if (!dark) { b.color = pale; b.box([(R + 0.75) * Math.cos(mid), (R + 0.75) * Math.sin(mid), FLOOR], [0.9, 1.1, 1.3], mid); }
    }
    arc(R, 0, TAU, CAP + 1.2, LIGHTS[0], 64, shade(warm, 0.97));
    // low windows round the foot of the outer dome, left open to the sun
    const panes = 24;
    for (let k = 0; k < panes; k++) {
      const [a0, a1] = [((k - 0.2) * TAU) / panes, ((k + 0.2) * TAU) / panes];
      arc(R, a0, a1, ...LIGHTS, 2, warm);
      b.color = shade(warm, 0.9);
      for (const t of [a0, a1]) b.quad(...[[R, LIGHTS[0]], [R + 1.8, LIGHTS[0]], [R + 1.8, LIGHTS[1]], [R, LIGHTS[1]]].map(([r, z]) => [r * Math.cos(t), r * Math.sin(t), z]));
      b.lathe([[R + 1.8, LIGHTS[0]], [R + 1.8, LIGHTS[1]]], [0, 0, 0], 2, { from: a0, to: a1 });
    }
    b.lathe([[R + 1.8, LIGHTS[0]], [R, LIGHTS[0]]], [0, 0, 0], 72);
    b.lathe([[R, LIGHTS[1]], [R + 1.8, LIGHTS[1]]], [0, 0, 0], 72, { flip: -1 });
    arc(R, 0, TAU, LIGHTS[1], SPRING, 64, warm);
    // solid masonry behind, so that no daylight comes in but by the windows
    b.color = [0.12, 0.10, 0.08];
    b.lathe([[R + 1.7, FLOOR], [R + 1.7, LIGHTS[0] - 0.02], [R + 0.02, LIGHTS[0] - 0.02]], [0, 0, 0], 72);
    b.lathe([[R + 0.02, LIGHTS[1] + 0.02], [R + 1.9, LIGHTS[1] + 0.02], [R + 1.9, SPRING + 3], [6, SPRING + R + 0.6], [0, SPRING + R + 1.2]], [0, 0, 0], 72);
    b.color = pale;
    for (const [z, h, d] of [[CAP, 1.2, 0.7], [SPRING - 0.6, 0.6, 0.5]]) b.lathe([[R + 1, z + h], [R - d, z + h], [R - d, z + h * 0.6], [R - d * 0.35, z + h * 0.35], [R - d * 0.35, z], [R + 1, z]], [0, 0, 0], 72);
    // coffers: five rows of twenty-eight, each set back in two steps
    const at3 = (r, a, t) => [r * Math.cos(a) * Math.cos(t), r * Math.cos(a) * Math.sin(t), SPRING + r * 0.92 * Math.sin(a)];
    const rows = [[3, 16], [18, 30], [32, 43], [45, 55], [57, 65.5]].map((r) => r.map((v) => v * RAD));
    const cols = 28;
    let below = 0;
    const cell = (r0, a0, a1, t0, t1, tone, flat = false) => {
      b.color = tone;
      const q = [at3(r0, a0, t1), at3(r0, a0, t0), at3(r0, a1, t0), at3(r0, a1, t1)];
      const nr = (a, t) => [-Math.cos(a) * Math.cos(t), -Math.cos(a) * Math.sin(t), -Math.sin(a)];
      b.quad(...q, null, flat ? undefined : [nr(a0, t1), nr(a0, t0), nr(a1, t0), nr(a1, t1)]);
    };
    for (const [a0, a1] of rows) {
      for (let k = 0; k < cols * 2; k++) cell(R, below, a0, (k * TAU) / cols / 2, ((k + 1) * TAU) / cols / 2, warm);
      for (let k = 0; k < cols; k++) {
        const [t0, t1] = [(k * TAU) / cols, ((k + 1) * TAU) / cols];
        const g = 0.026;
        cell(R, a0, a1, t0, t0 + g, warm);
        cell(R, a0, a1, t1 - g, t1, warm);
        let box = [a0, a1, t0 + g, t1 - g];
        for (let s = 0; s < 2; s++) {
          const [r0, r1] = [R + s * 0.42, R + (s + 1) * 0.42];
          const [p0, p1, u0, u1] = box;
          const ring = (r) => [at3(r, p0, u1), at3(r, p0, u0), at3(r, p1, u0), at3(r, p1, u1)];
          const [near, far] = [ring(r0), ring(r1)];
          b.color = shade(warm, 0.9 - s * 0.08);
          for (let i = 0; i < 4; i++) b.quad(near[i], near[(i + 1) % 4], far[(i + 1) % 4], far[i]);
          const [da, dt] = [(p1 - p0) * 0.15, (u1 - u0) * 0.15];
          const next = [p0 + da * 1.2, p1 - da * 0.8, u0 + dt, u1 - dt];
          if (s === 1) { cell(r1, p0, p1, u0, u1, shade(warm, 0.62)); break; }
          cell(r1, p0, next[0], u0, u1, shade(warm, 0.86));
          cell(r1, next[1], p1, u0, u1, shade(warm, 0.86));
          cell(r1, next[0], next[1], u0, next[2], shade(warm, 0.86));
          cell(r1, next[0], next[1], next[3], u1, shade(warm, 0.86));
          box = next;
        }
      }
      below = a1;
    }
    for (let k = 0; k < cols * 2; k++) for (let j = 0; j < 3; j++) cell(R, below + ((Math.PI / 2 - below) * j) / 3, below + ((Math.PI / 2 - below) * (j + 1)) / 3, (k * TAU) / cols / 2, ((k + 1) * TAU) / cols / 2, warm);
    // the ring of columns that carries the inner dome, and the back of that dome
    b.color = [0.70, 0.62, 0.48];
    for (let i = 0; i < 16; i++) { const a = ((i + 0.5) * TAU) / 16; column(b, [(r2 + 0.45) * Math.cos(a), (r2 + 0.45) * Math.sin(a), FLOOR], CAP - FLOOR, 0.42, { sides: 14 }); }
    b.color = pale;
    b.lathe([[r2 + 1, CAP], [r2 + 1, CAP + 1], [r2 + 1.5, CAP + 1.3], [r2 + 1.5, RIM], [r2 + 0.6, RIM]], [0, 0, 0], 72);
    b.lathe(Array.from({ length: 13 }, (_, i) => { const a = ((Math.PI / 2) * i) / 12; return [(r2 + 0.6) * Math.cos(a), RIM + (r2 + 0.5) * 0.9 * Math.sin(a)]; }), [0, 0, 0], 64);
    rotunda.add(b.mesh(stuff({
      key: "soaneRotunda", rough: 0.24, grain: 0.9, side: T.DoubleSide,
      color: `if (lies && vLocal.z < ${(FLOOR + 0.2).toFixed(1)}) { float r = length(vLocal.xy), a = atan(vLocal.y, vLocal.x); vec2 g = vec2(a * 16.0 / 6.2831853, r / 1.55); vec2 id = floor(g); float k = mod(id.x + id.y, 2.0); c = mix(vec3(0.42, 0.385, 0.32), k > 0.5 ? vec3(0.25, 0.10, 0.075) : vec3(0.13, 0.15, 0.13), 0.75 * ss(0.5, 0.2, px) * step(3.0, r)); c = mix(c, vec3(0.42, 0.385, 0.32), max(step(abs(fract(g.x) - 0.5), 0.0) , ss(0.42, 0.46, abs(fract(g.y) - 0.5)))); c *= 0.85 + 0.3 * blot; }`,
      glow: `{ float r = length(vLocal.xy); float gap = ss(${(r2 + 0.3).toFixed(1)}, ${(r2 + 2).toFixed(1)}, r); float high_ = ss(${RIM.toFixed(1)}, ${(RIM + 3).toFixed(1)}, vLocal.z);
        float off = abs(vLocal.z - ${((LIGHTS[0] + LIGHTS[1]) / 2).toFixed(1)});
        float day = mix(0.30 + 0.14 * gap, 0.08 + 0.5 * exp(-off * 0.2), high_) + 0.14 * gap * exp(-off * 0.1);
        outgoingLight += diffuseColor.rgb * vec3(1.0, 0.88, 0.70) * day; }`,
    })));
    // what is seen of the inner dome from below, with its stars
    const u = new Builder();
    u.color = [0.62, 0.55, 0.42];
    u.lathe([[r2 + 1, CAP], [r2 - 0.1, CAP], [r2 - 0.1, CAP + 0.5], [r2 - 0.5, CAP + 1], [r2 - 0.5, RIM], [r2, RIM]], [0, 0, 0], 72, { flip: -1 });
    u.color = [0.075, 0.105, 0.21];
    u.lathe(Array.from({ length: 13 }, (_, i) => { const a = ((Math.PI / 2) * i) / 12; return [r2 * Math.cos(a), RIM + r2 * 0.9 * Math.sin(a)]; }).reverse(), [0, 0, 0], 72);
    rotunda.add(u.mesh(stuff({
      key: "soaneStars", rough: 0.2, grain: 1.2, side: T.DoubleSide,
      color: `if (c.b > c.r * 1.4) { vec3 v = normalize(vLocal - vec3(0.0, 0.0, ${RIM.toFixed(2)})); vec2 g = vec2(atan(v.y, v.x) * 9.0, asin(clamp(v.z, 0.0, 1.0)) * 11.0); vec2 id = floor(g); float h = hash1(id); vec2 o = fract(g) - 0.5 - 0.6 * (vec2(hash1(id + 3.0), hash1(id + 7.0)) - 0.5); lit = step(0.35, h) * ss(0.05 + 0.07 * h * h, 0.0, length(o * vec2(max(0.25, sqrt(1.0 - v.z * v.z)), 1.0))); }`,
      glow: `{ float up = vLocal.z - ${RIM.toFixed(2)}; float rim = up > 0.0 ? 1.5 * exp(-up * 0.4) : 0.5;
        vec3 to = vec3(0.0, 0.0, ${HUNG.toFixed(2)}) - vLocal; float near_ = 9.0 / (4.0 + dot(to, to)) * (0.35 + 0.65 * abs(dot(normalize(to), worldN)));
        outgoingLight = diffuseColor.rgb * (vec3(1.0, 0.88, 0.68) * rim + vec3(1.0, 0.72, 0.40) * 0.75 * near_) + vec3(1.3, 1.1, 0.8) * lit; }`,
    })));
    const brass = stuff({ key: "brass", gloss: 0.35, rough: 0.1, glow: "outgoingLight = outgoingLight * 0.15 + diffuseColor.rgb * vec3(1.0, 0.75, 0.42) * (0.55 + 0.45 * worldN.z);" });
    const rod = new Builder();
    rod.color = [0.52, 0.36, 0.13];
    rod.tube([[0, 0, RIM - HUNG + r2 * 0.9], [0, 0, 0.9]], 0.06, 8);
    rod.lathe([[0.1, 0.9], [0.4, 1.1], [0.42, 1.5], [0.12, 1.9]], [0, 0, 0], 18);
    orrery.add(rod.mesh(brass, { cast: false }));
    // period in years, distance along its arm, size, colour
    for (const [years, long, size, tone] of [[0.241, 1.5, 0.13, [0.5, 0.45, 0.4]], [0.615, 2.3, 0.2, [0.75, 0.66, 0.45]], [1, 3.2, 0.22, [0.16, 0.32, 0.5]], [1.881, 4.1, 0.17, [0.6, 0.22, 0.12]], [11.86, 5.4, 0.52, [0.66, 0.5, 0.36]], [29.46, 6.7, 0.42, [0.7, 0.6, 0.38]]]) {
      const g = new Builder();
      g.color = [0.52, 0.36, 0.13];
      g.tube([[0, 0, 1.2], [long * 0.5, 0, 1.28], [long, 0, 1.0], [long, 0, size]], 0.028, 6);
      g.color = tone;
      const ball = (x, y_, z, r, m = 14) => g.lathe(Array.from({ length: m + 1 }, (_, i) => [r * Math.sin((Math.PI * i) / m), -r * Math.cos((Math.PI * i) / m)]), [x, y_, z], m + 4);
      ball(long, 0, 0, size);
      if (years > 20) { g.color = [0.62, 0.52, 0.33]; for (const e of [1, -1]) g.lathe(e > 0 ? [[size * 2.1, 0.012], [size * 1.35, 0.012]] : [[size * 1.35, -0.012], [size * 2.1, -0.012]], [long, 0, 0], 40); }
      g.color = [0.6, 0.6, 0.58];
      if (years === 1) ball(long + 0.42, 0, 0.05, 0.06, 8);
      if (years === 11.86) for (let i = 0; i < 4; i++) ball(long + (0.8 + i * 0.14) * Math.cos(i * 2), (0.8 + i * 0.14) * Math.sin(i * 2), 0.05, 0.05, 6);
      if (years > 20) for (let i = 0; i < 5; i++) ball(long + (1.05 + i * 0.1) * Math.cos(i * 1.4), (1.05 + i * 0.1) * Math.sin(i * 1.4), 0.05, 0.045, 6);
      const m = g.mesh(stuff({ key: "planet", rough: 0.35, grain: 6, glow: "{ vec3 to = normalize(vec3(" + `0.0, 0.0, ${HUNG.toFixed(2)}` + ") - vWorld); outgoingLight = diffuseColor.rgb * vec3(1.0, 0.85, 0.6) * (0.12 + 1.9 * max(0.0, dot(to, worldN))); }" }), { cast: false });
      arms.push([m, years, rnd(0, TAU)]);
      orrery.add(m);
    }
    const sun = new T.Mesh(new T.SphereGeometry(0.62, 32, 20), beaconLike());
    orrery.add(sun);
    orrery.position.set(0, 0, HUNG);
    rotunda.add(orrery);
    rotunda.add(strollers(30, (r) => { const a = r(0, TAU); const q = r() < 0.5 ? r(1.5, r2 - 1.2) : r(r2 + 1.6, R - 1); return [q * Math.cos(a), q * Math.sin(a), FLOOR]; }, { seed: 7, era: "hat", tones: DRESS.dark, stride: 1.4, still: 0.7, z: FLOOR, shade: null }));
  }
  // the sun coming in by the windows, seen in the dust
  const motes = dust(RIM, r2 + 0.55);
  const shafts = Array.from({ length: 24 }, (_, k) => ((k + 0.5) * TAU) / 24).map((a) => {
    const m = new T.Mesh(SHAFT, motes);
    m.position.set((R + 0.4) * Math.cos(a), (R + 0.4) * Math.sin(a), LIGHTS[0] + 1.3);
    m.scale.set(0.8, 1.0, 11);
    m.up.set(0, 0, 1);
    m.frustumCulled = false;
    m.userData.out = [Math.cos(a), Math.sin(a)];
    rotunda.add(m);
    return m;
  });
  scene.add(rotunda);

  // --- the hotels ---------------------------------------------------------------------------------------------------------

  const START = 81;
  const row = new Works();
  const rowLead = new Works();
  for (let i = 0; i < 15; i++) {
    const at = -616 + i * 88;
    const [x, kind] = [-840, i % 3];
    const s = START + Math.abs(i - 1) * 0.42;
    const L = (n, step, half, sill, crown) => Array.from({ length: n }, (_, k) => [(k - (n - 1) / 2) * step, half, sill, crown]);
    row.add(s, 1.6, (b) => {
      const tone = shade(STONE, 0.94 + 0.05 * kind);
      const [w, d] = [[30, 58], [34, 50], [26, 62]][kind]; // deep, wide
      mass(b, [x, at], [w, d], 0, 17, 0, { tone, right: [...L(11, 4.6, 0.9, 1, 4.4), ...L(11, 4.6, 1, 6.4, 10.6), ...L(11, 4.6, 0.8, 12.4, 14.8)], left: [...L(11, 4.6, 0.9, 1, 4.4), ...L(11, 4.6, 1, 6.4, 10.6)], front: L(5, 4.8, 0.9, 6.4, 10), back: L(5, 4.8, 0.9, 6.4, 10) });
      b.color = tone;
      b.box([x, at, 16], [w + 1.4, d + 1.4, 1]);
      const [px, pw] = [x + w / 2, kind === 1 ? 32 : 24];
      b.box([px + 3, at, 0], [7, pw, 5.6]);
      const n = kind === 1 ? 8 : 6;
      for (let k = 0; k < n; k++) column(b, [px + 5.4, at - pw / 2 + 1.4 + ((pw - 2.8) * k) / (n - 1), 5.6], 10.4, 0.62, { sides: 9 });
      b.box([px + 3, at, 16], [7.4, pw + 0.8, 1.5]);
      for (const e of [-1, 1]) b.box([x + 8, at + e * (d / 2 + 7), 0], [2, 14.2, 4.4]);
      if (kind === 2) b.lathe([[8, 17], [8, 23], [8.6, 23.3], [8.6, 24]], [x, at, 0], 28);
    });
    rowLead.add(s, 1.6, (b) => {
      const [w, d] = [[30, 58], [34, 50], [26, 62]][kind];
      pitched(b, [x, at, 17], [w, d], 4, 0, { tone: LEAD });
      pitched(b, [x + w / 2 - 1, at, 17.5], [15, kind === 1 ? 32 : 24], 5, 0, { along: 0, inset: 0, over: 0.5, tone: LEAD, gable: STONE, trim: 0.7 });
      if (kind === 2) { b.color = LEAD; b.lathe([[8.4, 24], [7, 27], [4, 29], [0, 29.8]], [x, at, 0], 28); }
    });
  }
  const hotels = row.mesh(ashlar("p"));
  const hotelTops = rowLead.mesh(mats.lead);
  scene.add(hotels, hotelTops);

  // --- London, and the park ------------------------------------------------------------------------------------------------------

  const BRICK = [[0.27, 0.19, 0.13], [0.24, 0.175, 0.125], [0.30, 0.225, 0.155], [0.33, 0.27, 0.19]];
  const SLATE = [[0.13, 0.135, 0.145], [0.19, 0.12, 0.085], [0.15, 0.145, 0.14]];
  const terrace = [];
  const block = (x0, y0, w, d) => {
    if (rnd() < 0.08) return;
    const tone = BRICK[Math.floor(rnd() * 4)];
    for (const [x, y_, long, t] of [[x0 + w / 2, y0 + 6, w, 0], [x0 + w / 2, y0 + d - 6, w, 0], [x0 + 6, y0 + d / 2, d - 24, Math.PI / 2], [x0 + w - 6, y0 + d / 2, d - 24, Math.PI / 2]]) {
      const n = Math.max(1, Math.round(long / 26));
      for (let i = 0; i < n; i++) {
        const u = (i + 0.5) * (long / n) - long / 2;
        terrace.push([x + u * Math.cos(t), y_ + u * Math.sin(t), 0, t, long / n - 0.02, 12, rnd(9, 14), shade(tone, rnd(0.85, 1.12)), SLATE[Math.floor(rnd() * 3)]]);
      }
    }
  };
  for (let i = 0; i < 17; i++) for (let j = -14; j < 10; j++) if (rnd() < 1.25 - Math.hypot(i / 17, j / 14) * 0.9) block(770 + i * 104, j * 168 + (i % 3) * 14, 88, 148);
  for (let i = -8; i < 8; i++) for (let j = 0; j < 3; j++) if (rnd() < 0.75 - 0.2 * j) block(i * 104, -920 - j * 130, 86, 104);
  const roofs = new Builder();
  houses(roofs, terrace, { pitch: 0.7, chimney: [0.23, 0.15, 0.1] });
  const town = roofs.mesh(stuff({ key: "london", window: [3.0, 3.3, 1.05, 1.9], lit: 0.42 }));
  scene.add(town);
  water.hide.push(town);
  // St Paul's and a few spires, far to the east
  {
    const b = new Builder();
    b.color = [0.40, 0.39, 0.37];
    const [x, y_] = [4300, 260];
    b.box([x, y_, 0], [150, 40, 34]);
    b.lathe([[20, 34], [20, 58], [17, 60], [17, 66], [15, 78], [9, 87], [3, 90], [3, 100], [0, 111]], [x, y_, 0], 28);
    for (let i = 0; i < 34; i++) {
      const [u, v] = [rnd(1500, 4600), rnd(-1500, 1300)];
      b.box([u, v, 0], [8, 8, rnd(28, 42)]);
      b.lathe([[4.6, 30], [0, rnd(52, 76)]], [u, v, 0], 4);
    }
    for (const e of [-1, 1]) b.box([2650, -1050 + e * 9, 0], [9, 9, 68]);
    b.box([2700, -1050, 0], [110, 26, 32]);
    scene.add(b.mesh(stuff({ key: "spires" })));
  }
  const grove = [];
  const near = [];
  for (let i = 0; i < 20000 && grove.length < 1500; i++) {
    const [x, y_] = [rnd(-740, 735), rnd(-735, 750)];
    const r = Math.hypot(x, y_);
    if (lake(x, y_, 9)) continue;
    let deep = -1e9;
    for (const k of [0, 1, 2]) deep = Math.max(deep, x * Math.cos((k * 120 - 30) * RAD) + y_ * Math.sin((k * 120 - 30) * RAD));
    if (deep < FACE + 70) continue;
    if ([0, 1, 2].some((k) => { const b = (30 + 120 * k) * RAD; const [u, v] = [x * Math.cos(b) + y_ * Math.sin(b), -x * Math.sin(b) + y_ * Math.cos(b)]; return u > 0 && Math.abs(v) < (r < 260 ? 92 : 19); }) && r < 590) continue;
    const clump = Math.sin(x * 0.012 + 1) * Math.sin(y_ * 0.013) + Math.sin((x + y_) * 0.021) * 0.4;
    if (clump < rnd(-0.1, 1.2) || Math.abs(x + 120 + 0.5 * (y_ + 700)) < 40) continue;
    const by_ = Math.min(Math.hypot(x + 60, y_ + 560), Math.hypot(x + 380, y_ + 450), Math.hypot(x + 540, y_ - 60), Math.hypot(x + 480, y_ - 400));
    (by_ < 150 ? near : grove).push([x, y_, rnd(12, 20)]);
  }
  for (let i = 0; i < 260; i++) grove.push([rnd(-1700, -900), rnd(-1100, 1100), rnd(12, 19)]);
  for (let k = 0; k < 3; k++) { // avenues to each corner
    const b = (30 + 120 * k) * RAD;
    for (let u = 240; u < 560; u += 15) for (const v of [-24, 24]) { const p = [u * Math.cos(b) - v * Math.sin(b), u * Math.sin(b) + v * Math.cos(b)]; if (!lake(...p, 9) && u > (k === 2 ? 1e9 : 0)) near.push([...p, 13]); }
  }
  for (let i = 0; i < 40; i++) { const [x, y_] = [rnd(-420, 380), rnd(-690, -360)]; if (!lake(x, y_, 9) && Math.abs(x) > 120) near.push([x, y_, rnd(13, 19)]); }
  scene.add(trees(grove, { seed: 3 }), trees(near, { seed: 4, fine: true }));
  const crowd = strollers(240, (r) => {
    const k = Math.floor(r() * 3);
    const a = (120 * k + 60) * RAD;
    const [u, v] = r() < 0.65 ? [r(-80, 80), -r(FACE + 4, FACE + 42)] : [r(-24, 24), -r(FRONT + 14, 200)];
    if (Math.abs(u) < P / 2 + 4 && v > -FRONT - 13) return null;
    return [u * Math.cos(a) - v * Math.sin(a), u * Math.sin(a) + v * Math.cos(a), 0];
  }, { seed: 6, era: "hat", tones: [...DRESS.dark, ...DRESS.old] });
  scene.add(crowd);
  water.hide.push(crowd, figures);

  // --- the flight --------------------------------------------------------------------------------------------------------------------

  // along the south-eastern front: s towards the east, o outwards from its line
  const [n1, t1] = [[Math.cos(-30 * RAD), Math.sin(-30 * RAD)], [Math.cos(60 * RAD), Math.sin(60 * RAD)]];
  const by = (s, o) => [n1[0] * (MID + o) + t1[0] * s, n1[1] * (MID + o) + t1[1] * s];
  const shots = [
    [
      [0, -300, -590, 118, 10, -40, 0, 42],
      [7, -110, -470, 52, 8, -110, 10, 46],
      [14, 20, -292, 9.5, 0, -170, 14, 50],
      [18, 15, -240, 4.6, 0, -176, 14, 56],
      [22, 52, -215, 12, 12, -140, 13, 56],
      [26, ...by(-84, 74), 15, ...by(-42, 8), 12, 54],
      [32, ...by(-46, 84), 11, ...by(-2, 16), 14, 52],
      [36, ...by(-8, 72), 8, ...by(0, 6), 14, 54],
      [40, ...by(2.3, 27), 6.9, ...by(0.4, 0), 12, 60],
    ],
    [
      [40, -2.6, -11.2, FLOOR + 1.8, 3.2, -7, FLOOR + 6, 70],
      [45, -10.4, -1.6, FLOOR + 4, -6.5, 8.5, RIM + 3, 72],
      [49.5, -7.2, 8.8, RIM + 2.4, -9, -2, RIM + 4, 74],
      [54, -5.0, 10.2, RIM + 5.0, -9.4, -5, RIM + 3.8, 74],
    ],
    [
      [54, -5.0, -4.0, FLOOR + 1.8, 0.6, 0.8, HUNG + 1.6, 68],
      [60, 3.4, -5.4, FLOOR + 4.4, 0, 0, HUNG + 1.4, 66],
      [67, 5.4, 1.8, FLOOR + 8.4, -0.8, 0, HUNG + 1.2, 64],
    ],
    [
      [67, 21, -47, 8, -4, 0, 24, 58],
      [71, 30, -92, 46, 0, -16, 12, 54],
      [76, 50, -236, 200, 0, 0, 0, 48],
      [80, 30, -360, 270, -160, 0, 0, 48],
      [86, -330, -430, 140, -840, -80, 0, 50],
      [92, -520, -90, 92, -840, 230, 6, 50],
      [96, -440, 200, 112, -200, 110, 0, 50],
      [103, -235, 320, 98, 30, -10, 4, 46],
    ],
  ];

  return flight({
    f, scene, sky, shots, water,
    near: (t) => (t > 13 && t < 70 ? 0.15 : 1),
    orbit: { target: [0, 0, 12], radius: [80, 1500], start: [390, -1.9, 0.5], low: 3, fov: 46 },
    hours: [[0, 8.2], [20, 10.2], [39.9, 11], [40.1, 14.7], [66.9, 15.2], [67.1, 15.2], [80, 16.6], [103, 19.85]],
    declination: 23,
    haze: [[0, 3600], [40, 4200], [103, 3600]],
    exposure: [[0, 1.12], [39.9, 1.12], [40.1, 1.6], [53.9, 1.5], [54.1, 1.5], [66.9, 1.5], [67.1, 1.2], [103, 1.3]],
    bloom: [[0, 0.32], [53.9, 0.34], [54.1, 0.7], [66.9, 0.7], [67.1, 0.32], [92, 0.35], [103, 0.6]],
    light: { fill: [[0, 1], [39.9, 1], [40.1, 0.25], [66.9, 0.25], [67.1, 1], [103, 1]] },
    each({ t, w, free, sun }) {
      const under = !free && t > 40 && t < 67;
      rotunda.visible = under;
      outside.visible = spout.visible = crowd.visible = !under;
      row.now.value = rowLead.now.value = free ? 1e9 : t;
      uRow.value = smooth(START, START + 4, free ? 1e9 : t);
      hotels.visible = hotelTops.visible = free || t > START - 0.5;
      if (under) {
        for (const [m, years, a] of arms) m.rotation.z = a + ((w * 0.16) / years) * TAU * 0.25;
        for (const m of shafts) {
          const { x, y, z } = m.position;
          m.visible = m.userData.out[0] * sun.x + m.userData.out[1] * sun.y > 0.35;
          m.lookAt(x + sun.x * 100, y + sun.y * 100, z + sun.z * 100);
        }
        sky.focus.set(0, 0, 20);
        sky.reach = 30;
      } else if (!free && t > 12 && t < 40) {
        const at = t < 20 ? [0, -170] : by(ramp([[20, -90], [40, 0]], t), 20);
        sky.focus.set(Math.round(at[0] / 15) * 15, Math.round(at[1] / 15) * 15, 10);
        sky.reach = 90;
      } else {
        sky.focus.set(t > 80 && !free ? -250 : 0, 0, 0);
        sky.reach = t > 80 && !free ? 680 : 260;
      }
      return { shadows: under || (!free && t > START - 1 && t < START + 9) };
    },
  });
}

const beaconLike = () => new T.MeshBasicMaterial({ color: new T.Color(5.2, 3.4, 1.5) });
const SHAFT = new T.CylinderGeometry(1, 1, 1, 24, 1, true).rotateX(Math.PI / 2).translate(0, 0, -0.5);
const dust = (rim, r) => shader({
  uniforms: { uHung: { value: new T.Vector4(rim, r, 0, 0) } }, transparent: true, depthWrite: false, side: T.DoubleSide, blending: T.AdditiveBlending,
  vertexShader: "varying vec3 vWorld, vN; varying float vDown; void main(){ vDown = -position.z; vec4 w = modelMatrix * vec4(position, 1.0); vWorld = w.xyz; vN = normalize(mat3(modelMatrix) * vec3(normal.xy, 0.0)); gl_Position = projectionMatrix * viewMatrix * w; }",
  fragmentShader: "uniform vec4 uHung; varying vec3 vWorld, vN; varying float vDown; void main(){ if (length(vec3(vWorld.xy, (vWorld.z - uHung.x) / 0.9)) < uHung.y) discard; vec3 look = normalize(vWorld - cameraPosition); float edge_ = pow(abs(dot(look, normalize(vN))), 1.6); float dust = 0.7 + 0.6 * vnoise(vWorld.xz * 0.5 + uClock * 0.05) * vnoise(vWorld.yz * 0.7 - uClock * 0.04); gl_FragColor = vec4(vec3(1.0, 0.9, 0.7) * edge_ * dust * 0.16 * ss(0.0, 0.05, vDown) * ss(1.0, 0.4, vDown) * ss(0.5, 4.0, distance(vWorld, cameraPosition)), 1.0); }",
});
