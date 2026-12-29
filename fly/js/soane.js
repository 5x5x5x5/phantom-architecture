// A royal palace for Hyde Park, from the plate that John Soane published in 1828.

import { Air } from "./air.js";
import { Builder, TAU, dice } from "./build.js";
import { BARE, DRESS, T, Works, column, flight, flock, ground, hills, houses, mass, person, pitched, puffs, ramp, shade, shader, smooth, strollers, stuff, trees, wall } from "./kit.js";
import { Water } from "./water.js";

export const stops = [
  { t: 0, title: "An exercise", text: "John Soane was twenty-five, and in Rome on a travelling scholarship, when he designed this for Hyde Park in 1779. It had no client. No dimension is recorded, and this catalog guesses {side} m for each side of the triangle." },
  { t: 14, title: "The corner", text: "At each corner a round columned tower stands behind a triumphal entrance. The curved ramps and the pair of columns in front are in the plate." },
  { t: 26, title: "The front", text: "Three long colonnaded fronts enclose the plan. In the middle of each is a portico of eight Corinthian columns." },
  { t: 40, title: "“Similar to that of the Pantheon”", text: "Three ranges run inward from the porticoes to a rotunda. Soane says what its dome was to be like, but no drawing shows the inside. This one is the Pantheon’s, at the size that the outside allows." },
  { t: 54, title: "The Solar System", text: "A second dome was to be lit from a hidden source, and to show the planets “by aid of appropriate machinery”. In 1779 there were six of them. Uranus was found two years later." },
  { t: 67, title: "Three courts", text: "The outline came from Vignola’s pentagon at Caprarola. Soane also named Hadrian’s Villa, Diocletian’s palace at Split and the imperial baths, “exemplars of magnificence, intricacy, variety, and movement”." },
  { t: 80, title: "How to pay for it", text: "A series of “magnificent Hotels”, which then meant great private houses, was to run from Knightsbridge to Bayswater and meet the cost. We have had to imagine all of them." },
  { t: 92, title: "What he kept", text: "The dome lit from above and the hidden light stayed with him for fifty years. They are in the breakfast room of his own house, under a dome a few paces wide. In the palace they needed machinery. In the house they light a table." },
];

const STONE = [0.60, 0.565, 0.49];
const DARKER = shade(STONE, 0.86);
const LEAD = [0.27, 0.285, 0.30];
const [BASE, ORDER] = [6, 12];
const ROOF = BASE + ORDER + 3;
const RAD = Math.PI / 180;

export async function make({ facts }) {
  const f = facts["soane-royal-palace"];
  const SIDE = f.size.side;
  const BIG = SIDE / Math.sqrt(3); // from the centre to a corner
  const MID = BIG / 2; // and to the middle of a side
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
      c = mix(c, way, ss(${(MID + 62).toFixed(1)}, ${(MID + 58).toFixed(1)}, t_) * ss(${(MID + 8).toFixed(1)}, ${(MID + 10).toFixed(1)}, t_) * 0.9);
      float court = ss(${MID.toFixed(1)}, ${(MID - 1).toFixed(1)}, t_); vec2 h = w; float best = 1e9;
      for (int i = 0; i < 3; i++) { float b = 0.5235988 + float(i) * 2.0943951; best = min(best, length(w - ${(0.44 * BIG).toFixed(1)} * vec2(cos(b), sin(b)))); }
      vec3 yard = mix(way * 1.08, grass, ss(17.0, 17.5, best) * ss(34.0, 33.5, best) * (0.5 + 0.5 * step(0.12, abs(fract(atan(w.y, w.x) * 3.0) - 0.5))));
      c = mix(c, yard, court);
      for (int i = 0; i < 3; i++) { float b = 0.5235988 + float(i) * 2.0943951; vec2 e = vec2(cos(b), sin(b)); float u = dot(w, e), v = dot(w, vec2(-e.y, e.x)); c = mix(c, way, ss(15.0, 14.0, abs(v)) * step(${(BIG + 40).toFixed(1)}, u) * step(u, 560.0)); }
      c = mix(c, way, ss(4.0, 3.2, abs(w.y - 250.0 - 40.0 * sin(w.x * 0.006))) * step(abs(w.x), 740.0) * ss(${(MID + 100).toFixed(1)}, ${(MID + 104).toFixed(1)}, t_));
      c = mix(c, way, max(ss(9.0, 8.0, abs(w.x + 775.0)) * step(abs(w.y), 760.0), ss(36.0, 34.0, abs(w.x + 838.0)) * step(abs(w.y), 700.0) * 0.6) * uRow);
      float town = max(ss(745.0, 750.0, w.x), max(ss(-745.0, -750.0, w.y), ss(760.0, 765.0, w.y) * step(w.x, 1200.0) * step(-200.0, w.x)));
      c = mix(c, vec3(0.24, 0.22, 0.19) * (0.85 + 0.3 * fbm(w * 0.02)), town * ss(5200.0, 3200.0, r));`,
  }));
  scene.add(hills({ from: 7000, to: 12000, high: 210, seed: 11, color: [0.13, 0.15, 0.09] }));
  const water = new Water({ size: 3000, height: -1.2, deep: [0.02, 0.034, 0.034], swell: 0.35 });
  scene.add(water.mesh);

  // --- one side and one corner of the palace, facing south ---------------------------------------------

  const plain = new Builder(); // walls
  const fine = new Builder(); // columns and mouldings
  const lead = new Builder(); // roofs and domes
  const statues = [];
  const y = -MID;
  const slab = (b, x0, x1, y0, y1, z0, z1, tone = STONE) => { b.color = tone; b.box([(x0 + x1) / 2, (y0 + y1) / 2, z0], [x1 - x0, y1 - y0, z1 - z0]); };

  /** A colonnaded range along x: a wall set back behind columns, an entablature and a balustrade. */
  const range = (x0, x1, yf, yb, both = false) => {
    const n = Math.round((x1 - x0) / 4.4);
    const step = (x1 - x0) / n;
    const bays = Array.from({ length: n }, (_, i) => [(i + 0.5) * step, 1.05, i % 2 ? 1.1 : 0.05, i % 2 ? 6.4 : 7.4]);
    slab(plain, x0, x1, yf - 1, yb + (both ? 1 : 0), 0, BASE, DARKER);
    wall(plain, [x0, yf + 2.6], [x1, yf + 2.6], BASE, BASE + ORDER, bays, { tone: STONE, deep: 0.8 });
    const back = both ? yb - 2.6 : yb;
    wall(plain, [x1, back], [x0, back], BASE, BASE + ORDER, bays, { tone: STONE, deep: 0.8 });
    const rows = both ? [[yf + 0.5, 1], [yb - 0.5, -1]] : [[yf + 0.5, 1]];
    fine.color = STONE;
    for (const [at] of rows) for (let i = 0; i <= n; i++) column(fine, [x0 + i * step, at, BASE], ORDER, 0.62, { sides: 9 });
    slab(fine, x0, x1, yf - 0.5, yb + (both ? 0.5 : 0), BASE + ORDER, BASE + ORDER + 1.5);
    slab(fine, x0 - 0.2, x1 + 0.2, yf - 1.1, yb + (both ? 1.1 : 0.4), BASE + ORDER + 1.5, BASE + ORDER + 2.1);
    for (const [at] of both ? rows : [...rows, [yb - 0.4]]) slab(fine, x0, x1, at - 0.25, at + 0.25, BASE + ORDER + 2.1, ROOF);
    slab(lead, x0, x1, yf + 1, yb - 1, BASE + ORDER + 2.1, BASE + ORDER + 2.5, LEAD);
  };
  for (const s of [-1, 1]) {
    const [a, b] = [s * 27, s * (SIDE / 2 - 30)].sort((p, q) => p - q);
    range(a, b, y - 9, y + 9);
    for (let i = 0; i < 12; i++) statues.push([a + ((b - a) * (i + 0.5)) / 12, y - 8.5, ROOF, -Math.PI / 2, 1.75, 1]);
    // the two small domes
    for (const [cx, cy, w, top, r] of [[s * 78, y, 24, ROOF + 3, 9], [s * 78, y + 24, 25, ROOF - 4, 9.6]]) {
      mass(plain, [cx, cy], [w, w], 0, top, 0, { tone: STONE, front: cy === y ? [[0, 2.6, BASE, BASE + 9.5], [-8, 1.1, BASE + 1, BASE + 6.6], [8, 1.1, BASE + 1, BASE + 6.6]] : [], back: [[0, 2, BASE, BASE + 7]], left: cy === y ? [] : [[2, 1.6, BASE, BASE + 6]], right: cy === y ? [] : [[2, 1.6, BASE, BASE + 6]] });
      slab(fine, cx - w / 2 - 0.7, cx + w / 2 + 0.7, cy - w / 2 - 0.7, cy + w / 2 + 0.7, top - 0.9, top);
      fine.color = STONE;
      fine.lathe([[r + 0.6, top], [r + 0.6, top + 2.6], [r + 1, top + 2.8], [r + 1, top + 3.3]], [cx, cy, 0], 32);
      lead.color = LEAD;
      lead.lathe([[r + 0.8, top + 3.3], [r * 0.93, top + 5.6], [r * 0.72, top + 8.2], [r * 0.4, top + 10.2], [0, top + 11]], [cx, cy, 0], 32);
      if (cy === y) for (const u of [-9, 9]) statues.push([cx + u, cy - 9.5, top, -Math.PI / 2, 1.9, 1]);
    }
  }
  // the portico
  const W = 0.33 * BIG;
  const FRONT = 0.7 * BIG;
  slab(plain, -W / 2, W / 2, -FRONT, y + 4, 0, BASE, DARKER);
  mass(plain, [0, y + 3], [W + 6, 30], BASE, ROOF + 6, 0, { tone: STONE, front: [[0, 3, 0.05, 10], [-9, 1.6, 0.05, 6.4], [9, 1.6, 0.05, 6.4], [-18, 1.4, 1.2, 6], [18, 1.4, 1.2, 6], [-27, 1.4, 1.2, 6], [27, 1.4, 1.2, 6]], back: [[-16, 1.6, 1.2, 6.4], [16, 1.6, 1.2, 6.4], [-24, 1.6, 1.2, 6.4], [24, 1.6, 1.2, 6.4]], left: [[-9, 1.4, 1.2, 6]], right: [[9, 1.4, 1.2, 6]] });
  slab(plain, -(W + 6) / 2, (W + 6) / 2, y - 12, y + 18, 0, BASE, DARKER);
  slab(fine, -(W + 6) / 2 - 0.8, (W + 6) / 2 + 0.8, y - 12.8, y + 18.8, ROOF + 5, ROOF + 6);
  pitched(lead, [0, y + 3, ROOF + 6], [W + 6, 30], 6, 0, { tone: LEAD, inset: 14, over: 0.5 });
  const H = 14.6;
  for (let i = 0; i < 8; i++) for (let j = 0; j < 3; j++) {
    if (j && i > 1 && i < 6 && j === 2) continue;
    fine.color = STONE;
    column(fine, [-W / 2 + 2.2 + ((W - 4.4) * i) / 7, -FRONT + 2.4 + 6.6 * j, BASE], H, 0.95, { sides: 18 });
  }
  slab(fine, -W / 2, W / 2, -FRONT + 1.2, -FRONT + 3.6, BASE + H, BASE + H + 2.4);
  for (const s of [-1, 1]) slab(fine, s * (W / 2 - 2.2) - 1.2, s * (W / 2 - 2.2) + 1.2, -FRONT + 3.6, y - 9, BASE + H, BASE + H + 2.4);
  slab(fine, -W / 2 - 0.9, W / 2 + 0.9, -FRONT - 0.2, y - 9, BASE + H + 2.4, BASE + H + 3.2);
  pitched(lead, [0, (-FRONT + y - 9) / 2 + 0.4, BASE + H + 3.2], [W, y - 9 + FRONT - 1], 8.2, 0, { along: 1, inset: 0, over: 1, tone: LEAD, gable: STONE, trim: 1 });
  fine.color = [0.66, 0.63, 0.56];
  fine.quad([-W / 2, y - 9, BASE + H + 2.38], [W / 2, y - 9, BASE + H + 2.38], [W / 2, -FRONT, BASE + H + 2.38], [-W / 2, -FRONT, BASE + H + 2.38]);
  for (let i = 0; i < 12; i++) slab(plain, -W * 0.275, W * 0.275, -FRONT - 0.42 * (i + 1), -FRONT - 0.42 * i, 0, BASE - 0.5 * i - 0.1, STONE);
  for (const s of [-1, 1]) {
    slab(plain, s * W * 0.36 - 3.5, s * W * 0.36 + 3.5, -FRONT - 12, -FRONT, 0, BASE * 0.8);
    statues.push([s * W * 0.36, -FRONT - 9, BASE * 0.8, -Math.PI / 2, 2.8, 1], [s * (W / 2 - 1), -FRONT + 1, BASE + H + 3.4, -Math.PI / 2, 1.9, 1]);
  }
  statues.push([0, -FRONT + 0.6, BASE + H + 12.2, -Math.PI / 2, 2.2, 1]);
  // the range inward to the rotunda (columns on both sides), turned to run along y
  const spine = new Builder();
  const spineFine = new Builder();
  const spineLead = new Builder();
  {
    const [x0, x1] = [-(MID - 16), -0.19 * BIG + 2];
    const n = Math.round((x1 - x0) / 4.4);
    const step = (x1 - x0) / n;
    const bays = Array.from({ length: n }, (_, i) => [(i + 0.5) * step, 1.05, 0.9, 6.4]);
    slab(spine, x0, x1, -9.4, 9.4, 0, BASE, DARKER);
    wall(spine, [x0, -5.6], [x1, -5.6], BASE, BASE + ORDER - 1, bays, { tone: STONE, deep: 0.7 });
    wall(spine, [x1, 5.6], [x0, 5.6], BASE, BASE + ORDER - 1, bays, { tone: STONE, deep: 0.7 });
    spineFine.color = STONE;
    for (const v of [-8.2, 8.2]) for (let i = 0; i <= n; i++) column(spineFine, [x0 + i * step, v, BASE], ORDER - 1, 0.6, { sides: 8 });
    slab(spineFine, x0, x1, -9, 9, BASE + ORDER - 1, BASE + ORDER + 0.4);
    slab(spineFine, x0, x1, -9.6, 9.6, BASE + ORDER + 0.4, BASE + ORDER + 1);
    slab(spineLead, x0, x1, -8, 8, BASE + ORDER + 1, BASE + ORDER + 1.5, LEAD);
  }

  // the corner, drawn facing south with its tower at the origin
  const cp = new Builder();
  const cf = new Builder();
  const cl = new Builder();
  const cs = [];
  mass(cp, [0, 0], [46, 46], 0, ROOF, 0, { tone: STONE, left: [[8, 1.4, BASE + 1, BASE + 6.4], [-8, 1.4, BASE + 1, BASE + 6.4]], right: [[8, 1.4, BASE + 1, BASE + 6.4], [-8, 1.4, BASE + 1, BASE + 6.4]], back: [[0, 2, BASE, BASE + 8]] });
  slab(cf, -23.8, 23.8, -23.8, 23.8, ROOF - 1, ROOF);
  cf.color = STONE;
  cf.lathe([[15.4, ROOF], [15.4, ROOF + 1], [11.6, ROOF + 1], [11.6, ROOF + 15]], [0, 0, 0], 40);
  for (let i = 0; i < 16; i++) column(cf, [14 * Math.cos((TAU * i) / 16), 14 * Math.sin((TAU * i) / 16), ROOF + 1], 14, 0.72, { sides: 9 });
  cf.lathe([[13.2, ROOF + 15], [15, ROOF + 15], [15, ROOF + 16.4], [15.6, ROOF + 16.7], [15.6, ROOF + 17.3], [12.4, ROOF + 17.3]], [0, 0, 0], 40);
  cl.color = LEAD;
  cl.lathe([[12.6, ROOF + 17.3], [11.4, ROOF + 19.6], [8.4, ROOF + 21.8], [4, ROOF + 23.2], [0, ROOF + 23.6]], [0, 0, 0], 40);
  cs.push([0, 0, ROOF + 23.4, -Math.PI / 2, 2.6, 1]);
  slab(cp, -26, 26, -65, -23, 0, BASE, DARKER);
  mass(cp, [0, -38], [44, 34], BASE, BASE + ORDER, 0, { tone: STONE, front: [[0, 2.6, 0.05, 9], [-8, 1.4, 0.05, 6.4], [8, 1.4, 0.05, 6.4], [-15, 1.4, 1, 6], [15, 1.4, 1, 6]] });
  cf.color = STONE;
  for (let i = 0; i < 10; i++) for (const v of [-61, -57]) column(cf, [-20 + (40 * i) / 9, v, BASE], ORDER, 0.78, { sides: 14 });
  slab(cf, -25, 25, -63, -21, BASE + ORDER, BASE + ORDER + 2.2);
  slab(cf, -25.6, 25.6, -63.6, -21, BASE + ORDER + 2.2, BASE + ORDER + 3);
  for (let i = 0; i < 8; i++) cs.push([-19 + (38 * i) / 7, -62, BASE + ORDER + 3, -Math.PI / 2, 1.7, 1]);
  for (const s of [-1, 1]) {
    // a triumphal arch at each end
    mass(cp, [s * 29, -50], [11, 26], 0, BASE + ORDER + 4, 0, { tone: STONE, front: [[0, 2.7, 0.05, 11.5]], [s > 0 ? "right" : "left"]: [[0, 4, 0.05, 13], [-9, 1.3, 2, 7], [9, 1.3, 2, 7]] });
    slab(cf, s * 29 - 6.2, s * 29 + 6.2, -63.8, -36.2, BASE + ORDER + 0.6, BASE + ORDER + 1.6);
    slab(cf, s * 29 - 3, s * 29 + 3, -55, -45, BASE + ORDER + 4, BASE + ORDER + 7.4);
    for (const v of [-53, -50, -47]) cs.push([s * 29, v, BASE + ORDER + 7.4, -Math.PI / 2, 1.9, 1]);
    cf.color = STONE;
    for (const v of [-61.5, -38.5]) for (const u of [-4.6, 4.6]) column(cf, [s * 29 + u, v - 2.2 * Math.sign(-50 - v) * -1, BASE], ORDER - 0.4, 0.62, { sides: 9 });
  }
  for (let i = 0; i < 12; i++) slab(cp, -15, 15, -65 - 0.9 * (i + 1), -65 - 0.9 * i, 0, BASE - 0.5 * i - 0.1, STONE);

  // the fountain in the court behind the corner
  const basin = new Builder();
  basin.color = STONE;
  basin.lathe([[12.6, 0], [12.6, 1], [11.6, 1], [11.6, 0.1]], [0, 0, 0], 48);
  basin.lathe([[1.4, 0], [0.8, 2.4], [3.6, 4.4], [3.6, 4.7], [0, 4.5]], [0, 0, 0], 24);
  basin.color = [0.12, 0.18, 0.18];
  basin.lathe([[11.6, 0.62], [0, 0.62]], [0, 0, 0], 48);

  const ashlar = (key, o = {}) => stuff({ key: `soane${key}`, course: [2.1, 0.75, 0.32], rough: 0.22, grain: 0.6, grime: 0.12, ...o });
  const mats = { plain: ashlar("p"), fine: stuff({ key: "soanef", rough: 0.2, grain: 0.8, grime: 0.08 }), lead: stuff({ key: "lead", rough: 0.3, grain: 0.5, color: "{ float a = atan(vLocal.y, vLocal.x); c *= 1.0 - 0.18 * line(q.x, 1.1, 0.03, px); }" }) };
  const outside = new T.Group();
  const bodies = [];
  const place = (b, m, a, move = [0, 0]) => {
    const g = b.geometry();
    g.translate(move[0], move[1], 0);
    g.rotateZ(a);
    const mesh = new T.Mesh(g, m);
    mesh.castShadow = mesh.receiveShadow = true;
    outside.add(mesh);
  };
  const JETS = [];
  for (let k = 0; k < 3; k++) {
    const a = (120 * k + 60) * RAD;
    place(plain, mats.plain, a);
    place(fine, mats.fine, a);
    place(lead, mats.lead, a);
    for (const [b, m] of [[spine, mats.plain], [spineFine, mats.fine], [spineLead, mats.lead]]) place(b, m, a + Math.PI / 2);
    for (const [b, m] of [[cp, mats.plain], [cf, mats.fine], [cl, mats.lead]]) place(b, m, a + 60 * RAD, [0, -BIG]);
    const [c, s] = [Math.cos(a), Math.sin(a)];
    for (const [x, y_, z, t, k_, h] of statues) bodies.push([x * c - y_ * s, x * s + y_ * c, z, t + a, k_, h]);
    const e = a + 60 * RAD;
    for (const [x, y_, z, t, k_, h] of cs) bodies.push([x * Math.cos(e) - (y_ - BIG) * Math.sin(e), x * Math.sin(e) + (y_ - BIG) * Math.cos(e), z, t + e, k_, h]);
    const at = [0.44 * BIG * Math.sin(e), -0.44 * BIG * Math.cos(e)];
    const g = basin.geometry().translate(at[0], at[1], 0);
    const m = new T.Mesh(g, mats.fine);
    m.receiveShadow = m.castShadow = true;
    outside.add(m);
    for (let i = 0; i < 16; i++) JETS.push([at[0], at[1], 4.6, rnd(0.5, 1.2), rnd(0.6, 1)]);
  }
  const figures = flock(person("robe"), stuff({ key: "statue", rough: 0.2, color: "c = vec3(0.52, 0.49, 0.43) * (0.8 + 0.3 * blot);" }), bodies, () => STONE);
  outside.add(figures);

  // the ramps and the pair of columns before the southern corner
  {
    const b = new Builder();
    for (const s of [-1, 1]) {
      for (const d of [0, 9]) for (let i = 0; i < 14; i++) {
        const [p, q] = [i, i + 1].map((k) => { const t = ((Math.PI / 2) * k) / 14; return [s * (16 + d + 70 * (1 - Math.cos(t))), -1.36 * BIG - 71 * Math.sin(t)]; });
        b.color = DARKER;
        b.beam([...p, 0.9], [...q, 0.9], 1.9, 0.9);
        if (i % 2) { b.color = STONE; b.box([...q, 0], [2.4, 3.2, 2.9]); b.lathe([[0, 2.9], [0.9, 3.4], [0, 4.6]], [...q, 0], 8); }
      }
      b.color = STONE;
      b.box([s * 34, -1.36 * BIG - 78, 0], [7, 7, 3]);
      column(b, [s * 34, -1.36 * BIG - 78, 3], 27, 2.1, { sides: 20 });
      b.box([s * 34, -1.36 * BIG - 78, 30], [5.4, 5.4, 1.2]);
    }
    place(b, mats.fine, 0);
  }
  const big = flock(person("robe"), stuff({ key: "statue", rough: 0.2, color: "c = vec3(0.52, 0.49, 0.43) * (0.8 + 0.3 * blot);" }), [-1, 1].map((s) => [s * 34, -1.36 * BIG - 78, 31.2, -Math.PI / 2, 2.6, 1]), () => STONE);
  outside.add(big);

  // the rotunda
  const Q = 0.12 * BIG;
  {
    const [b, l] = [new Builder(), new Builder()];
    const hex = Array.from({ length: 6 }, (_, i) => [0.19 * BIG * Math.cos((TAU * i) / 6), 0.19 * BIG * Math.sin((TAU * i) / 6)]);
    hex.forEach((p, i) => wall(b, p, hex[(i + 1) % 6], 0, ROOF, [[7, 1.3, BASE + 1, BASE + 7], [29, 1.3, BASE + 1, BASE + 7]], { tone: STONE }));
    b.color = STONE;
    b.flat(hex, [], ([u, v]) => [u, v, ROOF], [0, 0, 1], () => BARE);
    b.lathe([[Q + 4, ROOF], [Q + 4, ROOF + 3], [Q, ROOF + 3], [Q, ROOF + 15]], [0, 0, 0], 64);
    for (let i = 0; i < 28; i++) column(b, [(Q + 1.6) * Math.cos((TAU * i) / 28), (Q + 1.6) * Math.sin((TAU * i) / 28), ROOF + 3], 10.8, 0.62, { sides: 9 });
    b.lathe([[Q, ROOF + 13.8], [Q + 2.6, ROOF + 13.8], [Q + 2.6, ROOF + 15.2], [Q + 3, ROOF + 15.5], [Q + 3, ROOF + 16.2], [Q, ROOF + 16.2]], [0, 0, 0], 64);
    l.color = shade(LEAD, 1.15);
    const prof = [[Q + 0.9, ROOF + 16.2], [Q + 0.9, ROOF + 16.8]];
    for (let i = 0; i < 4; i++) prof.push([Q * (0.95 - 0.07 * i), ROOF + 16.8 + 1.25 * i], [Q * (0.95 - 0.07 * i), ROOF + 18 + 1.25 * i]);
    for (let i = 0; i < 9; i++) prof.push([Q * 0.7 * Math.cos(11 * i * RAD), ROOF + 21.8 + Q * 0.34 * Math.sin(11 * i * RAD)]);
    l.lathe(prof, [0, 0, 0], 64);
    place(b, mats.fine, 0);
    place(l, mats.lead, 0);
  }
  scene.add(outside);
  const spout = puffs(JETS, { color: "uHorizon * 0.9 + vec3(0.1)", rise: 6, speed: 0.55, drift: [0.4, 0.2], strength: 0.5 });
  scene.add(spout);

  // --- under the great dome ---------------------------------------------------------------------------------

  const R = Q - 2.4;
  const [FLOOR, SPRING] = [BASE, BASE + R];
  const TOP = SPRING + R;
  const EYE = R * 0.2; // the opening, as large as the Pantheon's beside its dome
  const rotunda = new T.Group();
  {
    const b = new Builder();
    const warm = [0.60, 0.54, 0.43];
    b.color = [0.36, 0.32, 0.26];
    b.lathe([[R + 3, FLOOR], [0, FLOOR]], [0, 0, 0], 64);
    // the wall: eight recesses with columns across them, and panels between
    const n = 8;
    const [low, high] = [FLOOR + 10.2, SPRING];
    for (let k = 0; k < n; k++) {
      const mid = ((k + 0.5) * TAU) / n;
      const half = 0.25;
      const arc = (r, a0, a1, z0, z1, m, tone, inward = true) => {
        b.color = tone;
        for (let i = 0; i < m; i++) {
          const [p, q] = [a0 + ((a1 - a0) * i) / m, a0 + ((a1 - a0) * (i + 1)) / m];
          const at = (t, z) => [r * Math.cos(t), r * Math.sin(t), z];
          const nrm = (t) => [-Math.cos(t), -Math.sin(t), 0];
          b.quad(at(q, z0), at(p, z0), at(p, z1), at(q, z1), null, [nrm(q), nrm(p), nrm(p), nrm(q)]);
        }
      };
      arc(R, mid + half, mid + TAU / n - half, FLOOR, low, 5, [0.50, 0.34, 0.24]);
      arc(R + 2.8, mid - half, mid + half, FLOOR, low, 8, shade(warm, 0.7));
      for (const e of [-1, 1]) {
        const t = mid + e * half;
        const at = (r, z) => [r * Math.cos(t), r * Math.sin(t), z];
        b.color = warm;
        const q = [at(R, FLOOR), at(R + 2.8, FLOOR), at(R + 2.8, low), at(R, low)];
        b.quad(...(e > 0 ? q.reverse() : q));
        for (const u of [0.34, 0.72]) column(b, [(R + 0.5) * Math.cos(mid + e * half * u), (R + 0.5) * Math.sin(mid + e * half * u), FLOOR], 10.2, 0.6, { sides: 14 });
        b.color = [0.62, 0.56, 0.45];
        for (const u of [0.32, 0.6]) b.box([(R - 0.25) * Math.cos(t + e * u * 0.27), (R - 0.25) * Math.sin(t + e * u * 0.27), FLOOR], [0.7, 0.9, 10.2], t);
      }
      arc(R, 0 + (k * TAU) / n, ((k + 1) * TAU) / n, low + 1.3, high - 1, 6, k % 2 ? shade(warm, 0.96) : warm);
      for (const u of [-0.24, 0, 0.24]) {
        const t = mid + u;
        b.color = [0.10, 0.09, 0.08];
        b.box([(R + 0.18) * Math.cos(t), (R + 0.18) * Math.sin(t), low + 2.8], [0.5, 1.7, 3.0], t);
        b.color = [0.66, 0.60, 0.49];
        b.box([(R + 0.05) * Math.cos(t), (R + 0.05) * Math.sin(t), low + 6.1], [0.6, 2.4, 0.35], t);
      }
    }
    b.color = [0.66, 0.60, 0.49];
    for (const [z, h, d] of [[low, 1.3, 0.8], [high - 1, 1, 0.9]]) b.lathe([[R + 3, z + h], [R - d, z + h], [R - d, z + h * 0.6], [R - d * 0.35, z + h * 0.35], [R - d * 0.35, z], [R + 3, z]], [0, 0, 0], 72);
    // coffers: five rows of twenty-eight, each set back in two steps
    const P = (r, a, t) => [r * Math.cos(a) * Math.cos(t), r * Math.cos(a) * Math.sin(t), SPRING + r * Math.sin(a)];
    const rows = [[3, 16], [18, 30], [32, 43], [45, 55], [57, 65.5]].map((r) => r.map((v) => v * RAD));
    const cols = 28;
    let below = 0;
    const cell = (r0, a0, a1, t0, t1, tone, flat = false) => {
      b.color = tone;
      const q = [P(r0, a0, t1), P(r0, a0, t0), P(r0, a1, t0), P(r0, a1, t1)];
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
          const ring = (r) => [P(r, p0, u1), P(r, p0, u0), P(r, p1, u0), P(r, p1, u1)];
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
    const last = Math.acos(EYE / R);
    for (let k = 0; k < cols * 2; k++) for (let j = 0; j < 2; j++) cell(R, below + ((last - below) * j) / 2, below + ((last - below) * (j + 1)) / 2, (k * TAU) / cols / 2, ((k + 1) * TAU) / cols / 2, warm);
    b.color = warm;
    b.lathe([[EYE, SPRING + R * Math.sin(last)], [EYE, TOP + 1.4]], [0, 0, 0], 56, { flip: -1 });
    b.lathe([[EYE, TOP + 1.4], [R + 6, TOP + 1.4]], [0, 0, 0], 56, { flip: -1 });
    b.lathe([[R + 6, FLOOR], [R + 6, TOP + 1.4]], [0, 0, 0], 56);
    rotunda.add(b.mesh(stuff({
      key: "pantheon", rough: 0.24, grain: 0.9, side: T.DoubleSide,
      color: `if (lies && vLocal.z < ${(FLOOR + 0.2).toFixed(1)}) { vec2 g = vLocal.xy / 3.4; vec2 id = floor(g), f = fract(g) - 0.5; float round_ = step(length(f), 0.36), k = mod(id.x + id.y, 2.0); float in_ = k > 0.5 ? round_ : step(max(abs(f.x), abs(f.y)), 0.3); c = mix(vec3(0.42, 0.385, 0.32), k > 0.5 ? vec3(0.25, 0.10, 0.075) : vec3(0.13, 0.15, 0.13), in_ * ss(0.6, 0.2, px)); c *= 0.85 + 0.3 * blot; }`,
      glow: `outgoingLight += diffuseColor.rgb * vec3(1.0, 0.84, 0.62) * (0.24 + 0.2 * ss(40.0, 4.0, vLocal.z));`,
    })));
  }
  const beam = new T.Mesh(new T.CylinderGeometry(1, 1, 1, 48, 1, true).rotateX(Math.PI / 2).translate(0, 0, -0.5), shader({
    transparent: true, depthWrite: false, side: T.DoubleSide, blending: T.AdditiveBlending,
    vertexShader: "varying vec3 vWorld, vN; varying float vDown; void main(){ vDown = -position.z; vec4 w = modelMatrix * vec4(position, 1.0); vWorld = w.xyz; vN = normalize(mat3(modelMatrix) * vec3(normal.xy, 0.0)); gl_Position = projectionMatrix * viewMatrix * w; }",
    fragmentShader: "varying vec3 vWorld, vN; varying float vDown; void main(){ vec3 look = normalize(vWorld - cameraPosition); float edge_ = pow(abs(dot(look, normalize(vN))), 1.6); float dust = 0.7 + 0.6 * vnoise(vWorld.xz * 0.5 + uClock * 0.05) * vnoise(vWorld.yz * 0.7 - uClock * 0.04); gl_FragColor = vec4(vec3(1.0, 0.9, 0.7) * edge_ * dust * 0.24 * ss(0.0, 0.04, vDown), 1.0); }",
  }));
  beam.frustumCulled = false;
  rotunda.add(beam);
  rotunda.add(strollers(34, (r) => { const a = r(0, TAU); const q = r(3, R - 2); return [q * Math.cos(a), q * Math.sin(a), FLOOR]; }, { seed: 7, era: "hat", tones: DRESS.dark, stride: 7, z: FLOOR, shade: null }));
  scene.add(rotunda);

  // --- the second dome and its planets ------------------------------------------------------------------------------

  const r2 = 8.8;
  const planets = new T.Group();
  const [cx, cy] = (() => { const a = 60 * RAD; return [78 * Math.cos(a) + MID * Math.sin(a), 78 * Math.sin(a) - MID * Math.cos(a)]; })();
  const COVE = 18.4;
  const HUNG = 13.6;
  const orrery = new T.Group();
  const arms = [];
  {
    const b = new Builder();
    b.color = [0.30, 0.26, 0.21];
    b.lathe([[r2 + 1, FLOOR], [0, FLOOR]], [cx, cy, 0], 48);
    b.color = [0.44, 0.20, 0.13];
    b.lathe([[r2, COVE - 1.2], [r2, FLOOR]], [cx, cy, 0], 64);
    b.color = [0.62, 0.55, 0.42];
    for (let i = 0; i < 12; i++) { const a = ((i + 0.5) * TAU) / 12; column(b, [cx + (r2 - 0.5) * Math.cos(a), cy + (r2 - 0.5) * Math.sin(a), FLOOR], COVE - 1.2 - FLOOR, 0.42, { sides: 14 }); }
    // the cornice hides the lamps
    b.lathe([[r2, COVE - 1.2], [r2 - 1.1, COVE - 1.2], [r2 - 1.3, COVE - 0.4], [r2 - 1.6, COVE], [r2 - 1.6, COVE + 0.35], [r2 - 1.4, COVE + 0.35], [r2 - 1.4, COVE - 0.1], [r2 + 0.6, COVE - 0.1]], [cx, cy, 0], 72);
    b.color = [0.075, 0.105, 0.21];
    b.lathe(Array.from({ length: 13 }, (_, i) => { const a = ((Math.PI / 2) * i) / 12; return [(r2 + 0.6) * Math.cos(a), COVE - 0.1 + (r2 + 0.6) * 0.86 * Math.sin(a)]; }).reverse(), [cx, cy, 0], 72);
    b.color = [0.5, 0.45, 0.35];
    b.lathe([[3.2, FLOOR], [3.2, FLOOR + 1.0], [3.0, FLOOR + 1.0]], [cx, cy, 0], 40);
    planets.add(b.mesh(stuff({
      key: "orrery", rough: 0.2, grain: 1.2, side: T.DoubleSide,
      head: `const vec3 MIDDLE = vec3(${cx.toFixed(2)}, ${cy.toFixed(2)}, ${HUNG.toFixed(2)});`,
      color: "if (vLocal.z > 18.3 && c.b > c.r * 1.4) { vec3 v = normalize(vLocal - vec3(MIDDLE.xy, 18.3)); vec2 g = vec2(atan(v.y, v.x) * 9.0, asin(clamp(v.z, 0.0, 1.0)) * 11.0); vec2 id = floor(g); float h = hash1(id); vec2 o = fract(g) - 0.5 - 0.6 * (vec2(hash1(id + 3.0), hash1(id + 7.0)) - 0.5); lit = step(0.35, h) * ss(0.05 + 0.07 * h * h, 0.0, length(o * vec2(max(0.25, sqrt(1.0 - v.z * v.z)), 1.0))); }",
      glow: `{ float up = vLocal.z - ${COVE.toFixed(1)}; vec3 gold = vec3(1.0, 0.72, 0.40);
        float cove = up > 0.0 ? 1.7 * exp(-up * 0.42) : 0.10 + 0.22 * exp(up * 0.5);
        vec3 to = MIDDLE - vLocal; float near_ = 9.0 / (4.0 + dot(to, to)) * (0.35 + 0.65 * max(0.0, dot(normalize(to), worldN)));
        outgoingLight = diffuseColor.rgb * gold * (cove + 0.55 * near_) + vec3(1.3, 1.1, 0.8) * lit; }`,
    }), { cast: false }));
    const brass = stuff({ key: "brass", gloss: 0.35, rough: 0.1, glow: "outgoingLight = outgoingLight * 0.15 + diffuseColor.rgb * vec3(1.0, 0.75, 0.42) * (0.55 + 0.45 * worldN.z);" });
    const rod = new Builder();
    rod.color = [0.52, 0.36, 0.13];
    rod.tube([[0, 0, 4.2 + r2 * 0.86], [0, 0, 0.9]], 0.06, 8);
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
      const m = g.mesh(stuff({ key: "planet", rough: 0.35, grain: 6, glow: "{ vec3 to = normalize(vec3(" + `${cx.toFixed(2)}, ${cy.toFixed(2)}, ${HUNG.toFixed(2)}` + ") - vWorld); outgoingLight = diffuseColor.rgb * vec3(1.0, 0.85, 0.6) * (0.12 + 1.9 * max(0.0, dot(to, worldN))); }" }), { cast: false });
      arms.push([m, years, rnd(0, TAU)]);
      orrery.add(m);
    }
    const sun = new T.Mesh(new T.SphereGeometry(0.62, 32, 20), beaconLike());
    orrery.add(sun);
    orrery.position.set(cx, cy, HUNG);
    planets.add(orrery);
    planets.add(strollers(22, (r) => { const a = r(0, TAU); const q = r(3.8, r2 - 1.4); return [cx + q * Math.cos(a), cy + q * Math.sin(a), FLOOR]; }, { seed: 5, era: "hat", tones: DRESS.dark, stride: 1.2, still: 0.8, z: FLOOR, shade: null }));
  }
  scene.add(planets);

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
    if (deep < MID + 90) continue;
    if ([0, 1, 2].some((k) => { const b = (30 + 120 * k) * RAD; const [u, v] = [x * Math.cos(b) + y_ * Math.sin(b), -x * Math.sin(b) + y_ * Math.cos(b)]; return u > 0 && Math.abs(v) < (r < 430 ? 95 : 19); }) && r < 590) continue;
    const clump = Math.sin(x * 0.012 + 1) * Math.sin(y_ * 0.013) + Math.sin((x + y_) * 0.021) * 0.4;
    if (clump < rnd(-0.1, 1.2) || Math.abs(x + 120 + 0.5 * (y_ + 700)) < 40) continue;
    const by_ = Math.min(Math.hypot(x + 60, y_ + 560), Math.hypot(x + 380, y_ + 450), Math.hypot(x + 540, y_ - 60), Math.hypot(x + 480, y_ - 400));
    (by_ < 150 ? near : grove).push([x, y_, rnd(12, 20)]);
  }
  for (let i = 0; i < 260; i++) grove.push([rnd(-1700, -900), rnd(-1100, 1100), rnd(12, 19)]);
  for (let k = 0; k < 3; k++) { // avenues to each corner
    const b = (30 + 120 * k) * RAD;
    for (let u = 330; u < 560; u += 15) for (const v of [-24, 24]) { const p = [u * Math.cos(b) - v * Math.sin(b), u * Math.sin(b) + v * Math.cos(b)]; if (!lake(...p, 9) && u > (k === 2 ? 1e9 : 0)) near.push([...p, 13]); }
  }
  for (let i = 0; i < 40; i++) { const [x, y_] = [rnd(-420, 380), rnd(-690, -360)]; if (!lake(x, y_, 9) && Math.abs(x) > 120) near.push([x, y_, rnd(13, 19)]); }
  scene.add(trees(grove, { seed: 3 }), trees(near, { seed: 4, fine: true }));
  const crowd = strollers(240, (r) => {
    const k = Math.floor(r() * 3);
    const a = (120 * k + 60) * RAD;
    const [u, v] = r() < 0.65 ? [r(-120, 120), -r(MID + 14, MID + 56)] : [r(-30, 30), -r(160, 300)];
    if (Math.abs(u) < W / 2 + 4 && v > -FRONT - 14) return null;
    return [u * Math.cos(a) - v * Math.sin(a), u * Math.sin(a) + v * Math.cos(a), 0];
  }, { seed: 6, era: "hat", tones: [...DRESS.dark, ...DRESS.old] });
  scene.add(crowd);
  water.hide.push(crowd, figures);

  // --- the flight --------------------------------------------------------------------------------------------------------------------

  // along the south-eastern front: s towards the east, o outwards from its line
  const [n1, t1] = [[Math.cos(-30 * RAD), Math.sin(-30 * RAD)], [Math.cos(60 * RAD), Math.sin(60 * RAD)]];
  const by = (s, o) => [n1[0] * (MID + o) + t1[0] * s, n1[1] * (MID + o) + t1[1] * s];
  const mid = by(0, 20);
  const shots = [
    [
      [0, -380, -900, 150, 40, -60, 0, 44],
      [7, -120, -620, 64, 10, -150, 10, 46],
      [14, 20, -372, 11, 0, -215, 18, 50],
      [18, 16, -318, 6, 0, -230, 18, 56],
      [22, 52, -282, 12, ...by(-90, 0), 14, 56],
      [26, ...by(-140, 78), 15, ...by(-40, 6), 14, 54],
      [32, ...by(-58, 92), 12, ...mid, 17, 52],
      [36, ...by(-10, 72), 9.5, ...by(0, 0), 17, 56],
      [40, ...by(3.3, 41), 9, ...by(0.5, 0), 14, 60],
    ],
    [
      [40, 0, -R + 2, FLOOR + 1.8, 0, 8, FLOOR + 13, 66],
      [46, 9, -9, FLOOR + 3.4, -3, 6, SPRING + 8, 70],
      [54, 10, 6, FLOOR + 10, -2, -2, TOP - 4, 72],
    ],
    [
      [54, cx - 5.6, cy - 4.4, FLOOR + 1.9, cx, cy, HUNG + 1, 66],
      [60, cx + 3.6, cy - 6.2, FLOOR + 3.6, cx, cy, HUNG + 1.4, 66],
      [67, cx + 6.2, cy + 1.6, FLOOR + 8.4, cx - 0.6, cy, HUNG + 1.2, 62],
    ],
    [
      [67, 24, -72, 9, -4, 0, 30, 58],
      [71, 34, -120, 60, 0, -20, 14, 54],
      [76, 60, -300, 270, 0, 0, 0, 48],
      [80, 40, -430, 330, -220, 0, 0, 48],
      [86, -330, -470, 150, -840, -80, 0, 50],
      [92, -520, -90, 92, -840, 230, 6, 50],
      [96, -540, 230, 130, -300, 170, 0, 50],
      [103, -410, 520, 190, 60, -20, 0, 46],
    ],
  ];

  return flight({
    f, scene, sky, shots, water,
    fill: { side: SIDE },
    near: (t) => (t > 13 && t < 70 ? 0.15 : 1),
    orbit: { target: [0, 0, 14], radius: [90, 1500], start: [470, -1.9, 0.5], low: 3, fov: 46 },
    hours: [[0, 8.2], [20, 10.2], [39.9, 11], [40.1, 11.6], [53.9, 12.5], [54.1, 13], [80, 15.4], [103, 19.85]],
    declination: 23,
    haze: [[0, 3600], [40, 4200], [103, 3600]],
    exposure: [[0, 1.12], [39.9, 1.12], [40.1, 1.75], [53.9, 1.75], [54.1, 1.5], [66.9, 1.5], [67.1, 1.08], [103, 1.3]],
    bloom: [[0, 0.32], [53.9, 0.34], [54.1, 0.7], [66.9, 0.7], [67.1, 0.32], [92, 0.35], [103, 0.6]],
    light: { fill: [[0, 1], [39.9, 1], [40.1, 0.55], [66.9, 0.55], [67.1, 1], [103, 1]] },
    each({ t, w, free, sun }) {
      const under = !free && t > 40 && t < 54;
      const starry = !free && t > 54 && t < 67;
      rotunda.visible = under;
      planets.visible = starry;
      outside.visible = spout.visible = crowd.visible = !under && !starry;
      row.now.value = rowLead.now.value = free ? 1e9 : t;
      uRow.value = smooth(START, START + 4, free ? 1e9 : t);
      hotels.visible = hotelTops.visible = free || t > START - 0.5;
      if (starry) for (const [m, years, a] of arms) m.rotation.z = a + ((w * 0.16) / years) * TAU * 0.25;
      if (under) {
        const long = Math.min((TOP - FLOOR + 1.4) / sun.z, 70);
        beam.position.set(0, 0, TOP + 1.3);
        beam.up.set(0, 0, 1);
        beam.lookAt(sun.x * 100, sun.y * 100, TOP + 1.3 + sun.z * 100);
        beam.scale.set(EYE * 0.93, EYE * 0.8, long);
        sky.focus.set(0, 0, 20);
        sky.reach = 42;
      } else if (!free && t > 12 && t < 40) {
        const at = t < 20 ? [0, -250] : by(ramp([[20, -120], [40, 0]], t), 20);
        sky.focus.set(Math.round(at[0] / 15) * 15, Math.round(at[1] / 15) * 15, 10);
        sky.reach = 105;
      } else {
        sky.focus.set(t > 80 && !free ? -250 : 0, 0, 0);
        sky.reach = t > 80 && !free ? 680 : 330;
      }
      return { shadows: under || (!free && t > START - 1 && t < START + 9) };
    },
  });
}

const beaconLike = () => new T.MeshBasicMaterial({ color: new T.Color(5.2, 3.4, 1.5) });
