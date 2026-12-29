// Sforzinda, the star city of Filarete's treatise, and its House of Virtue and Vice.

import { Air, air } from "./air.js";
import { Builder, TAU, dice } from "./build.js";
import { DRESS, T, Works, arcade, boat, flight, ground, hall, hills, houses, label, person, ramp, shade, smooth, strollers, stuff, traffic, trees } from "./kit.js";
import { Water } from "./water.js";

export const stops = [
  { t: 0, title: "A city in a book", text: "Filarete wrote his treatise on architecture in Milan in the early 1460s, as a talk between an architect and his patron. Its main subject is a new city in an invented valley, named after the Duke, Francesco Sforza." },
  { t: 8, title: "Two squares", text: "One square lies over another, turned through forty-five degrees. That gives eight points, with a tower at each, and eight inner corners, with a gate in each. He makes it 28 stadia across, about six kilometres." },
  { t: 24, title: "In at a gate", text: "Sixteen streets run to the centre, eight from the gates and eight from the towers. Every other one is a canal, for goods, between two arcaded walks. The blocks between the streets are ours, because he does not describe them." },
  { t: 34, title: "A market halfway", text: "Each street opens halfway along into a small square, with a market on the gate streets and a church on the others." },
  { t: 45, title: "The piazza", text: "It is twice as long as it is wide, with the cathedral at one end and the prince’s palace at the other. The merchants have a square to the north and the food market is to the south." },
  { t: 60, title: "The House of Virtue and Vice", text: "Ten round storeys stand on a square base. The brothel and the taverns are at the bottom, and seven floors go to the liberal arts. One door leads to a steep stair, and the other to an easy way down." },
  { t: 82, title: "What became of it", text: "The treatise stayed in manuscript until the nineteenth century. In 1593 the Venetians laid out a star of nine points at Palmanova. It was a fortress, and few who had a choice went to live there." },
];

const RAD = Math.PI / 180;
const BRICK = [[0.47, 0.27, 0.18], [0.52, 0.33, 0.22], [0.42, 0.23, 0.16], [0.56, 0.42, 0.29], [0.50, 0.38, 0.27]];
const TILE = [[0.36, 0.155, 0.085], [0.32, 0.14, 0.08], [0.39, 0.19, 0.11], [0.30, 0.15, 0.10]];
const STONE = [0.60, 0.52, 0.41];
const FLOORS = ["Taverns and the brothel", "Lodgings", "The guards", "Logic", "Rhetoric", "Grammar", "Arithmetic", "Geometry", "Music", "Astrology"];

const PLAN = /* glsl */ `
uniform float uSquares, uTurned, uRing, uWave;
/* metres to the edge of the star, positive inside; its long reach is R, a is half a side */
float square_(vec2 w, float a){ return a - max(abs(w.x), abs(w.y)); }
float star(vec2 w){ float a = R * 0.70711; vec2 u = vec2(w.x + w.y, w.x - w.y) * 0.70711; return max(square_(w, a), square_(u, a)); }
/* along and across the nearest of the sixteen streets, and whether it is a gate street */
vec3 street(vec2 w){ float a = atan(w.y, w.x), k = floor(a / 0.392699 + 0.5), c = cos(k * 0.392699), s = sin(k * 0.392699); return vec3(w.x * c + w.y * s, w.y * c - w.x * s, mod(k, 2.0)); }
bool wet(vec2 w){ float r = length(w); if (r > uWave) return false; vec3 q = street(w); return (r > R + 30.0 && r < R + 100.0) || (q.z > 0.5 && abs(q.y) < 6.0 && q.x > 330.0 && q.x < R * 0.735 && abs(q.x - 0.57 * R) > MARKET); }`;

export async function make({ facts }) {
  const f = facts.sforzinda;
  const R = f.size.diameter / 2;
  const br = f.size.braccio;
  const { star, blocks, house } = f.shape;
  const scene = new T.Scene();
  const sky = new Air(scene, { ground: [0.36, 0.33, 0.22], shadow: 900, map: 2048 });
  air.uScale.value = 700;
  const rnd = dice(1464);
  const plan = { uSquares: { value: 0 }, uTurned: { value: 0 }, uRing: { value: 0 }, uWave: { value: 0 } };
  const [mL, mW] = [80 * br, 40 * br]; // half a market square
  const PLAN_ = PLAN.replaceAll("MARKET", (mL + 4).toFixed(1)).replaceAll("R ", `${R.toFixed(1)} `).replaceAll("R)", `${R.toFixed(1)})`);

  // --- the ground, on which the plan is drawn first --------------------------------------------

  scene.add(ground({
    key: "sforzinda", land: ["fields", "meadow", "earth", "flags"], size: 15000, uniforms: plan, head: PLAN_, hole: "wet(w)",
    color: /* glsl */ `
      float r = length(w), in_ = star(w), a = ${(R * Math.SQRT1_2).toFixed(1)}, wide = max(px * 1.3, 5.0);
      c = fields(w, px, d); { vec3 q = street(w); if (q.z > 0.5 && uWave > 1.0) c = mix(c, earth(w, px, d), ss(6.0, 4.5, abs(q.y + 3.0 * sin(q.x * 0.011))) * ss(2400.0, 2500.0, q.x) * 0.9); }
      if (r < ${(R + 400).toFixed(1)}) {
        vec3 q = street(w); float on = ss(uWave + 40.0, uWave - 60.0, r);
        vec3 yard = mix(meadow(w, px, d), earth(w, px, d) * 0.9, 0.62 + 0.38 * ss(0.36, 0.56, fbm(w * 0.013)));
        vec3 paved = flags(w, px, 2.4) * 0.92;
        float way = max(ss(13.0, 12.0, abs(q.y)), ss(330.0, 300.0, r));
        way = max(way, ss(${(mL + 3).toFixed(1)}, ${(mL + 1).toFixed(1)}, abs(q.x - ${(0.57 * R).toFixed(1)})) * ss(${(mW + 3).toFixed(1)}, ${(mW + 1).toFixed(1)}, abs(q.y)));
        way = max(way, ss(98.0, 95.0, length(w - vec2(${house[0].toFixed(1)}, ${house[1].toFixed(1)}))));
        float round_ = 1.0 - ss(5.0, 8.0, abs(mod(r - 330.0 + 12.0, 151.0) - 6.0));
        vec3 town = mix(yard, paved, way); town = mix(town, earth(w, px, d) * 1.05, round_ * (1.0 - way) * 0.8);
        c = mix(c, town, on * ss(-2.0, 2.0, in_));
        c = mix(c, earth(w, px, d), on * ss(14.0, 6.0, abs(r - ${(R + 65).toFixed(1)}) - 35.0) * step(in_, 0.0));
        /* the setting out */
        float t = uTurned * 0.785398; vec2 u = vec2(cos(t) * w.x + sin(t) * w.y, cos(t) * w.y - sin(t) * w.x);
        float one = abs(max(abs(w.x), abs(w.y)) - a), two = abs(max(abs(u.x), abs(u.y)) - a);
        float go = atan(w.y, w.x) / 6.28318 + 0.5, go2 = atan(u.y, u.x) / 6.28318 + 0.5;
        float ink = ss(wide, wide * 0.45, one) * step(go, uSquares) + ss(wide, wide * 0.45, two) * step(0.001, uTurned) + ss(wide, wide * 0.45, abs(r - ${R.toFixed(1)})) * step(go, uRing);
        for (int i = 0; i < 1; i++) ink += ss(wide, wide * 0.45, abs(q.y)) * step(r, (uRing - 1.0) * ${(R * 1.0).toFixed(1)}) * ss(-10.0, 10.0, in_);
        c = mix(c, vec3(1.25, 1.18, 0.98), clamp(ink, 0.0, 1.0) * (1.0 - on));
      }`,
  }));
  scene.add(hills({ from: 8600, to: 13500, high: 640, seed: 8, color: [0.15, 0.17, 0.11] }));

  const water = new Water({ size: 13500, height: -1.3, deep: [0.02, 0.036, 0.034], swell: 0.35 });
  scene.add(water.mesh);

  // --- the city --------------------------------------------------------------------------------

  const wave = (r) => 11 + (9 * r) / R; // when the building reaches this far out
  const town = new Works(); // houses
  const works = new Works(); // everything with arches and domes of its own
  const green = [];
  const polar = (r, a) => [r * Math.cos(a * RAD), r * Math.sin(a * RAD)];
  for (const [q0, q1, b0, b1, high] of blocks) {
    const c = [polar(q0, b0), polar(q1, b0), polar(q1, b1), polar(q0, b1)];
    const [mx, my] = [0, 1].map((d) => c.reduce((s, p) => s + p[d], 0) / 4);
    const near = Math.hypot(mx - house[0], my - house[1]) < 420 || Math.hypot(mx, my) < 640;
    const list = [];
    c.forEach((p, i) => {
      const q = c[(i + 1) % 4];
      const L = Math.hypot(q[0] - p[0], q[1] - p[1]);
      const [ex, ey] = [(q[0] - p[0]) / L, (q[1] - p[1]) / L];
      const turn = Math.atan2(ey, ex);
      const deep = 11;
      const n = Math.max(1, Math.round((L - deep) / (near ? 15 : 22)));
      for (let j = 0; j < n; j++) {
        const l = (L - deep) / n;
        const u = (i % 2 ? deep : 0) + (j + 0.5) * l;
        const w = deep / 2;
        const big = rnd() < 0.06 ? 1.35 : 1;
        list.push([p[0] + ex * u - ey * w, p[1] + ey * u + ex * w, 0, turn, l - 0.05, deep, high * big * rnd(0.72, 1.0) - 2, shade(BRICK[Math.floor(rnd() * 5)], rnd(0.88, 1.1)), shade(TILE[Math.floor(rnd() * 4)], rnd(0.85, 1.12))]);
      }
    });
    town.add(wave(Math.hypot(mx, my)) + rnd(0, 0.7), 0.9, (b) => houses(b, list, { pitch: 0.42, chimney: near ? [0.4, 0.22, 0.14] : null }));
    for (let i = 0; i < (near ? 6 : 3); i++) green.push([mx + rnd(-26, 26), my + rnd(-26, 26), rnd(6, 11)]);
  }

  // the rows that face the streets, each over an arcaded walk
  const ringRoad = 0.57 * R;
  const rings = [...new Map(blocks.map((b) => [b[0], b[1]])).entries()].sort((a, b) => a[0] - b[0]);
  rings.push(...rings.slice(1).map(([q], i) => [rings[i][1], q]).filter(([a, b]) => b - a > 40).map(([a, b]) => [a + 20, b - 20])); // past the markets
  const street = [new Works(), new Works()]; // the one the flight comes in by, which the canal mirrors
  const inside = (x, y) => Math.max(Math.min(R * 0.7071 - Math.abs(x), R * 0.7071 - Math.abs(y)), Math.min(R - Math.abs(x + y), R - Math.abs(x - y)) * 0.7071) > 130;
  const [inner, outer] = [10 * br, 20 * br]; // the walk, across the street from its middle
  for (let i = 0; i < 16; i++) for (const [q0, q1] of rings) for (const e of [-1, 1]) {
    const a = 22.5 * i * RAD;
    const [ca, sa] = [Math.cos(a), Math.sin(a)];
    const put = (u, v) => [u * ca - v * sa, u * sa + v * ca];
    const mine = i === 13; // the street the flight comes in by
    const n = Math.round((q1 - q0) / (mine ? 11.4 : 15));
    const l = (q1 - q0) / n;
    const list = [];
    for (let j = 0; j < n; j++) {
      const u = q0 + (j + 0.5) * l;
      const by = Math.abs(u - ringRoad) < mL + l / 2;
      const [x, y] = put(u, e * ((by ? mW : outer) + 6));
      if (inside(x, y) && Math.hypot(x - house[0], y - house[1]) > 130) list.push([x, y, 0, a, l - 0.05, 12, rnd(9, 15.5), shade(BRICK[Math.floor(rnd() * 5)], rnd(0.88, 1.1)), shade(TILE[Math.floor(rnd() * 4)], rnd(0.85, 1.12)), u, by]);
    }
    if (!list.length) continue;
    (mine ? street[0] : town).add(wave(q0) + rnd(0, 0.6), 0.9, (b) => houses(b, list, { pitch: 0.42, chimney: mine ? [0.4, 0.22, 0.14] : null }));
    (mine ? street[1] : works).add(wave(q0) + rnd(0, 0.6), 0.9, (b) => list.forEach(([, , , , , , , wall, roof, u, by]) => {
      const [near, far] = by ? [mW - 5.9, mW] : [inner, outer];
      const p = (s, v, z) => [...put(u + s * l * 0.5, e * v), z];
      b.color = roof;
      const lid = [p(-1, near - 0.5, 5.0), p(1, near - 0.5, 5.0), p(1, far, 6.6), p(-1, far, 6.6)];
      b.quad(...(e > 0 ? lid : lid.reverse()));
      if (!mine) {
        b.color = shade(wall, 0.45);
        const f_ = [p(-1, near, 0), p(1, near, 0), p(1, near, 5.1), p(-1, near, 5.1)];
        b.quad(...(e > 0 ? f_ : f_.reverse()));
        return;
      }
      for (let k = 0; k < 3; k++) arcade(b, (s, z, deep) => [...put(u + (e > 0 ? 1 : -1) * (-l / 2 + (k * l) / 3 + s), e * (near + deep)), z], l / 3, 5.15, { half: l / 7.4, crown: 4.5, deep: 0.45, tone: STONE, open: true, edge: [0, 1] });
      b.color = shade(wall, 0.42);
      const back = [p(-1, far - 0.02, 0), p(1, far - 0.02, 0), p(1, far - 0.02, 6), p(-1, far - 0.02, 6)];
      b.quad(...(e > 0 ? back : back.reverse()));
    }));
  }

  // the walls, the towers at the points and the gates in the corners
  const [gateR, tall] = [Math.hypot(...star[1]), 24 * br];
  star.forEach((p, i) => {
    const q = star[(i + 1) % 16];
    const L = Math.hypot(q[0] - p[0], q[1] - p[1]);
    const [ex, ey] = [(q[0] - p[0]) / L, (q[1] - p[1]) / L];
    const thick = 60 * br * 0.4;
    const [from, run] = [i % 2 ? 27 : 0, L - 27];
    for (let k = 0; k < 8; k++) {
      const at0 = from + run * ((k + 0.5) / 8);
      const m = [p[0] + ex * at0 - ey * thick * 0.5, p[1] + ey * at0 + ex * thick * 0.5];
      works.add(wave(R) + 0.35 * (i % 2 ? 7 - k : k), 0.8, (b) => {
        b.color = shade(BRICK[0], 1.0);
        const [c, s] = [ex, ey];
        const l = run / 8;
        b.box([...m, 0], [l, thick, tall], Math.atan2(s, c));
        b.color = shade(BRICK[3], 1.0);
        for (let j = 0; j < 14; j++) {
          const u = (j + 0.5) * (l / 14) - l / 2;
          b.box([m[0] + c * u + s * (thick / 2 - 0.6), m[1] + s * u - c * (thick / 2 - 0.6), tall], [l / 14 - 3.4, 1.2, 2.2], Math.atan2(s, c));
        }
      });
    }
    if (i % 2 === 0) works.add(wave(R) + 1, 1.2, (b) => {
      const at = [p[0] * 0.985, p[1] * 0.985, 0];
      b.color = BRICK[1];
      b.lathe([[52, 0], [50, 38], [53, 39], [53, 42], [40, 42], [40, 60]], at, 40);
      b.color = TILE[0];
      b.lathe([[42, 60], [0, 74]], at, 40);
    });
    else works.add(wave(gateR) + 0.6, 1.2, (b) => {
      const a = Math.atan2(p[1], p[0]);
      const [c, s] = [Math.cos(a), Math.sin(a)];
      const w = 45 * br; // half its width, with a way through for the street and the canal
      const at = (u, v) => [p[0] * 0.99 + c * u - s * v, p[1] * 0.99 + s * u + c * v];
      for (const e of [-1, 1]) {
        b.color = BRICK[0];
        b.box([...at(0, e * (w + 13) * 0.5), 0], [2 * w, w - 13, 40], a);
        b.color = STONE;
        b.box([...at(0, e * (w + 13) * 0.5), 40], [2 * w + 2, w - 11, 2.4], a);
        const out = (u, v, deep) => [...at(e * (w - deep), e * (u - 13)), v];
        arcade(b, out, 26, 40, { half: 10.5, crown: 25, foot: 0, deep: w, tone: BRICK[1], open: true });
      }
    });
  });

  // a church on every tower street, stalls on every gate street
  const stalls = [];
  for (let i = 0; i < 16; i++) {
    const a = 22.5 * i * RAD;
    const [c, s] = [Math.cos(a), Math.sin(a)];
    if (i % 2 === 0) works.add(wave(ringRoad) + 0.5, 1.4, (b) => {
      const at = [(ringRoad + 90) * c, (ringRoad + 90) * s, 0];
      hall(b, at, [90, 44], [22], a, { bay: 9, tone: STONE, rise: 0.3 });
      b.color = STONE;
      b.lathe([[20, 0], [20, 44]], at, 24);
      b.color = [0.33, 0.30, 0.27];
      b.lathe([[21, 44], [18.6, 51], [12, 57], [2, 61], [2, 65], [0, 66]], at, 24);
      b.color = BRICK[1];
      b.box([at[0] + 34 * c + 30 * s, at[1] + 34 * s - 30 * c, 0], [8, 8, 50], a);
      b.color = TILE[0];
      b.lathe([[6.2, 50], [0, 60]], [at[0] + 34 * c + 30 * s, at[1] + 34 * s - 30 * c, 0], 4);
    });
    else for (let j = 0; j < 46; j++) {
      const [u, v] = [ringRoad + (Math.floor(j / 2) - 11) * 3.9, (j % 2 ? 1 : -1) * rnd(7, mW - 9)];
      stalls.push([u * c - v * s, u * s + v * c, a]);
    }
  }
  const market = new Works();
  market.add(wave(ringRoad) + 1, 0.6, (b) => stalls.forEach(([x, y, a]) => {
    b.color = [0.26, 0.17, 0.1];
    b.box([x, y, 0], [2.6, 1.3, 0.95], a);
    for (const [u, v] of [[-1.5, -1.2], [1.5, -1.2], [1.5, 1.2], [-1.5, 1.2]]) b.box([x + u * Math.cos(a) - v * Math.sin(a), y + u * Math.sin(a) + v * Math.cos(a), 0], [0.12, 0.12, 2.3], a);
    b.color = [[0.62, 0.50, 0.32], [0.50, 0.16, 0.10], [0.66, 0.62, 0.52], [0.24, 0.30, 0.34]][Math.floor(rnd() * 4)];
    b.lathe([[2.5, 2.2], [0, 3.1]], [x, y, 0], 4, { from: a + TAU / 8, to: a + TAU / 8 + TAU });
  }));

  // --- the piazza --------------------------------------------------------------------------------

  const [px, py] = [150 * br, 75 * br]; // half its length and width
  works.add(11, 1.5, (b) => {
    // the cathedral
    const c = [px + 60, 0, 0];
    hall(b, c, [110, 62], [15, 13], 0, { bay: 8.8, tone: STONE, rise: 0.3 });
    b.color = STONE;
    b.lathe([[27, 24], [27, 48], [28.4, 48.6], [28.4, 50]], [px + 66, 0, 0], 48);
    b.color = [0.36, 0.33, 0.30];
    b.lathe(Array.from({ length: 11 }, (_, i) => [27 * Math.cos((i / 10) * 1.42), 50 + 23 * Math.sin((i / 10) * 1.42)]), [px + 66, 0, 0], 48);
    b.color = STONE;
    b.lathe([[4, 72], [4, 78], [0, 84]], [px + 66, 0, 0], 12);
    for (let i = 0; i < 8; i++) b.beam([px + 66 + 27.2 * Math.cos((TAU * i) / 8), 27.2 * Math.sin((TAU * i) / 8), 24], [px + 66 + 27.2 * Math.cos((TAU * i) / 8), 27.2 * Math.sin((TAU * i) / 8), 48], 2.6, 2.6, [Math.cos((TAU * i) / 8), Math.sin((TAU * i) / 8), 0]);
    // the palace, round a court
    hall(b, [-px - 60, 0, 0], [108, 96], [11, 10, 9], 0, { bay: 7.2, tone: BRICK[3], court: [58, 46] });
    // the merchants to the north, food to the south
    for (const s of [-1, 1]) {
      hall(b, [-44, s * (150 * br + 40), 0], [130 * 0.62, 44], [11, 9], 0, { bay: 6.8, tone: BRICK[4] });
      hall(b, [44, s * (150 * br + 40), 0], [130 * 0.62, 44], [11, 9], 0, { bay: 6.8, tone: BRICK[1] });
    }
    // and the sides of both their squares
    for (const s of [-1, 1]) for (const e of [-1, 1]) {
      hall(b, [e * 104, s * 196, 0], [34, 118], [10, 8], 0, { bay: 6.8, tone: BRICK[2 + e] });
      hall(b, [e * 182, s * 118, 0], [92, 34], [10, 9], 0, { bay: 6.6, tone: BRICK[3 + e] });
      hall(b, [e * 205, s * 190, 0], [70, 60], [9, 8], 0, { bay: 7, tone: BRICK[3], court: [30, 22] });
    }
    // the tower in the middle
    b.color = BRICK[1];
    b.box([0, 0, 0], [12, 12, 78]);
    b.color = STONE;
    for (const z of [18, 38, 58, 77]) b.box([0, 0, z], [13.2, 13.2, 1.2]);
    b.box([0, 0, 0], [16, 16, 3]);
    hall(b, [0, 0, 78.2], [10.6, 10.6], [9.5], 0, { bay: 5.3, tone: STONE, rise: 0.1 });
    b.color = TILE[0];
    b.lathe([[7.2, 0], [0, 8]], [0, 0, 87.6], 4, { from: TAU / 8, to: TAU / 8 + TAU });
  });

  // --- the House of Virtue and Vice -----------------------------------------------------------------

  const turn = 11.25 * RAD;
  const [hc, hs] = [Math.cos(turn), Math.sin(turn)];
  const [side, rr, high, base] = [200 * br, 75 * br, 150 * br, 30 * br];
  const storey = high / 10;
  const top = base + high;
  works.add(wave(1000), 2.2, (b) => {
    hall(b, [house[0], house[1], 0], [side, side], [base * 0.6, base * 0.4], turn, { bay: side / 15, tone: STONE, rise: 0.02, roof: [0.44, 0.40, 0.33] });
    for (let k = 0; k < 10; k++) for (let j = 0; j < 28; j++) {
      const wide = (TAU * rr) / 28;
      const at = (u, v, deep) => {
        const a = turn + ((j + u / wide) / 28) * TAU;
        return [house[0] + (rr - deep) * Math.cos(a), house[1] + (rr - deep) * Math.sin(a), base + k * storey + v];
      };
      arcade(b, at, wide, storey, { half: 3.1, foot: 0.9, crown: 7.4, deep: 2.6, tone: shade(k < 3 ? BRICK[1] : STONE, 0.98 + 0.05 * (k % 2)), behind: [0.10, 0.075, 0.055], mark: [0, 0, -2, 0], edge: [0, 0.5, 1] });
    }
    const at = [house[0], house[1], 0];
    for (let k = 0; k <= 10; k++) {
      b.color = shade(STONE, 1.05);
      const z = base + k * storey;
      b.lathe([[rr, z - 0.6], [rr + 1.1, z - 0.35], [rr + 1.1, z + 0.25], [rr - 0.1, z + 0.45]], at, 84);
    }
    b.color = [0.42, 0.38, 0.31];
    b.lathe([[rr, top], [rr * 0.4, top + 0.1]], at, 84);
    b.color = STONE;
    b.lathe([[rr * 0.44, top], [rr * 0.44, top + 7], [rr * 0.46, top + 7.4], [rr * 0.3, top + 13], [4, top + 17], [4, top + 20], [0, top + 20]], at, 48);
  });
  // Virtue, armed, on the summit
  const virtue = new Builder();
  virtue.color = [0.62, 0.44, 0.16];
  virtue.lathe([[1.7, 0], [2.0, 3], [1.1, 6.4], [1.5, 8.4], [0.6, 10.4], [0.55, 11], [0.95, 11.6], [0.9, 12.6], [0, 13.4]], [house[0], house[1], top + 20], 14);
  virtue.tube([[house[0] + 2.8, house[1], top + 20], [house[0] + 2.8, house[1], top + 37]], 0.13, 6);
  virtue.tube([[house[0] + 0.9, house[1], top + 29], [house[0] + 2.8, house[1], top + 30.4]], 0.35, 6);
  virtue.lathe([[0, -0.2], [1.6, 0], [0, 0.4]], [house[0] - 1.9, house[1], top + 26.6], 14);

  const walls = (key) => stuff({ key: `sforz${key}`, window: [3.4, 3.7, 1.05, 1.7, 0.1], foot: 0.6, lit: 0.3, rough: 0.3, grain: 0.8, grime: 0.12 });
  const plain = (key) => stuff({ key: `sforz${key}`, course: [1.4, 0.7, 0.3], rough: 0.3, grain: 0.8, grime: 0.12 });
  const buildings = [town.mesh(walls("a")), works.mesh(plain("b")), market.mesh(plain("c")), street[0].mesh(walls("d")), street[1].mesh(plain("e"))];
  water.hide.push(buildings[0], buildings[1]);
  const figure = virtue.mesh(stuff({ key: "gilt", gloss: 0.5, rough: 0.2, grain: 2 }));
  scene.add(...buildings, figure);
  const leaves = trees(green);
  scene.add(leaves);
  water.hide.push(leaves);

  // bridges over the canals
  {
    const b = new Works();
    for (let i = 1; i < 16; i += 2) for (let r = 480; r < R * 0.72; r += 151) {
      if (Math.abs(r - ringRoad) < mL + 12) continue;
      const a = 22.5 * i * RAD;
      b.add(wave(r) + 0.5, 0.6, (o) => {
        o.color = STONE;
        for (let k = -4; k < 4; k++) {
          const q = (v) => [r * Math.cos(a) - v * 1.55 * Math.sin(a), r * Math.sin(a) + v * 1.55 * Math.cos(a), 2.6 - v * v * 0.155];
          o.beam(q(k), q(k + 1), 5, 0.8, [Math.cos(a), Math.sin(a), 0]);
          for (const e of [-2.4, 2.4]) o.beam([q(k)[0] + e * Math.cos(a), q(k)[1] + e * Math.sin(a), q(k)[2] + 0.8], [q(k + 1)[0] + e * Math.cos(a), q(k + 1)[1] + e * Math.sin(a), q(k + 1)[2] + 0.8], 0.35, 0.9);
        }
      });
    }
    scene.add(b.mesh(stuff({ key: "bridge", course: [1.1, 0.5] })));
    buildings.push(b.now);
  }

  // --- people, carts and boats ------------------------------------------------------------------------

  const IN = 292.5 * RAD; // the street the flight comes in by
  const [ic, is] = [Math.cos(IN), Math.sin(IN)];
  const robe = { era: "robe", tones: DRESS.old };
  const life = [
    strollers(520, (r) => [r(-px, px), r(-py, py)], { seed: 2, ...robe }),
    strollers(420, (r) => {
      const [u, v] = [r(ringRoad - mL + 5, ringRoad + mL - 5), (r() < 0.5 ? -1 : 1) * r(2, mW - 2)];
      return [u * ic - v * is, u * is + v * ic];
    }, { seed: 3, stride: 4, ...robe }),
    traffic(person("robe"), Array.from({ length: 420 }, () => {
      const [u, v, l] = [rnd(340, gateR - 90), (rnd() < 0.5 ? -1 : 1) * rnd(inner + 1, outer - 0.8), rnd(20, 60)];
      return { from: [u * ic - v * is, u * is + v * ic, 0], to: [(u + l) * ic - v * is, (u + l) * is + v * ic, 0], speed: rnd(0.9, 1.5), phase: rnd(), back: true, tint: DRESS.old[Math.floor(rnd() * 7)] };
    }).filter(({ from }) => Math.abs(Math.hypot(...from) - ringRoad) > mL + 50), { shade: 0 }),
    strollers(260, (r) => {
      const [a, d] = [r(0, TAU), r(side * 0.56, side * 0.95)];
      return [house[0] + d * Math.cos(a), house[1] + d * Math.sin(a)];
    }, { seed: 5, ...robe }),
  ];
  const boats = [];
  for (let i = 1; i < 16; i += 2) {
    const a = 22.5 * i * RAD;
    for (let k = 0; k < (i === 13 ? 16 : 5); k++) {
      const v = k % 2 ? 2.8 : -2.8;
      const [from, to] = [350, ringRoad - mL - 14].map((r) => [r * Math.cos(a) - v * Math.sin(a), r * Math.sin(a) + v * Math.cos(a), -1.25]);
      const [f2, t2] = [ringRoad + mL + 14, R * 0.72].map((r) => [r * Math.cos(a) - v * Math.sin(a), r * Math.sin(a) + v * Math.cos(a), -1.25]);
      const [p, q] = k % 4 < 2 ? [from, to] : [f2, t2];
      boats.push({ from: k % 2 ? p : q, to: k % 2 ? q : p, speed: 1.6, phase: rnd(), size: rnd(0.8, 1.2) });
    }
  }
  const fleet = traffic(boat({ long: 9, sail: false, hull: [0.22, 0.13, 0.08] }), boats);
  scene.add(...life, fleet);

  // the ten floors, named
  const names = new T.Group();
  const climb = (k) => 200 + 46 * k; // the bearing the camera has at floor k, in degrees
  FLOORS.forEach((s, k) => {
    const o = label([s], { tall: 5.2 });
    const a = (climb(k + 0.9) - 8) * RAD;
    o.position.set(house[0] + (rr + 9) * Math.cos(a), house[1] + (rr + 9) * Math.sin(a), base + storey * (k + 0.5));
    names.add(o);
  });
  scene.add(names);

  // --- the flight ------------------------------------------------------------------------------------

  const along = (r, v, z) => [r * ic - v * is, r * is + v * ic, z];
  const spiral = (k, r, z) => [house[0] + r * Math.cos(climb(k) * RAD), house[1] + r * Math.sin(climb(k) * RAD), z];
  const [T0, T1] = [60, 80];
  const rise = Array.from({ length: 9 }, (_, i) => {
    const k = (i / 8) * 9.6;
    return [T0 + 2 + (i / 8) * (T1 - T0 - 2), ...spiral(k, 112 - 26 * (i / 8), base + storey * (k + 0.35) + 4), house[0], house[1], base + storey * (k + 0.5) - 3 * (i / 8), 58];
  });
  const shots = [
    [
      [0, -700, -5900, 2500, 0, -200, 0, 44],
      [12, 250, -5300, 3300, 0, -350, 0, 46],
      [24, 1300, -4300, 1900, 150, -500, 0, 46],
    ],
    [
      [24, ...along(2740, 0, 34), ...along(2200, 0, 14), 58],
      [28.4, ...along(2420, 0, 10), ...along(2000, 0, 10), 60],
      [31.4, ...along(2130, 0, 8), ...along(1800, 0, 9), 62],
      [35, ...along(1866, 1, 7), ...along(1700, -4, 6), 62],
      [40, ...along(1770, 6, 6.5), ...along(1600, -5, 7), 62],
      [45, ...along(1560, 0, 11), ...along(1200, 0, 11), 58],
    ],
    [
      [45, -px + 4, -24, 4.5, 40, 2, 20, 62],
      [51, -14, -34, 12, 110, 10, 22, 60],
      [56, 34, -56, 62, 30, 60, 26, 58],
      [60, -30, -96, 128, -420, -90, 20, 54],
    ],
    [[60, ...spiral(-0.6, 108, 27), house[0], house[1], 52, 60], ...rise, [84, ...spiral(11.0, 128, top + 62), house[0], house[1], top - 6, 52], [90, -1080, -1500, 760, -500, 100, 40, 48], [98, -900, -4700, 2350, 0, -300, 0, 46]],
  ];

  return flight({
    f, scene, sky, shots, water,
    fill: {},
    near: (t) => (t < 24 || t > 88 ? 20 : t < 60 ? 0.8 : 2),
    orbit: { target: [0, 0, 0], radius: [260, 6200], start: [4600, -1.9, 0.5], low: 30, fov: 46 },
    hours: [[0, 7.3], [24, 8.6], [25, 9.4], [60, 11.2], [61, 16.2], [80, 18.05], [98, 18.6]],
    declination: 14,
    haze: [[0, 17000], [24, 15000], [25, 3800], [60, 5000], [84, 6500], [98, 20000]],
    exposure: [[0, 1.25], [24, 1.15], [80, 1.2], [98, 1.35]],
    light: { fill: 1.05 },
    each({ t, free }) {
      const now = free || t >= 24 ? 1e9 : t;
      const still = town.now.value === now;
      for (const w of [town, works, market, ...street]) w.now.value = now;
      water.hide.length = 3;
      if (free || t < 24 || t > 60) water.hide.push(...buildings.slice(2, 5), ...life);
      buildings.at(-1).value = now;
      plan.uSquares.value = free ? 1 : ramp([[0.8, 0], [4.5, 1]], t);
      plan.uTurned.value = free ? 1 : smooth(8, 10.5, t);
      plan.uRing.value = free ? 2 : ramp([[4.5, 0], [8, 1], [10, 1], [12, 2]], t);
      plan.uWave.value = free ? 1e5 : t < 24 ? Math.max(0, ((t - 10.6) / 9) * R) : 1e5;
      leaves.visible = free || t > 19.5;
      figure.visible = free || t > 24;
      const low = !free && t > 24 && t < 86;
      for (const g of life) g.visible = low;
      fleet.visible = free || t > 24;
      names.visible = !free && t > 60 && t < 84;
      names.children.forEach((o, k) => (o.material.opacity = names.visible ? smooth(0, 0.7, 1.35 - Math.abs((t - T0 - 2) / ((T1 - T0 - 2) / 9.6) - (k + 0.9))) : 0));
      if (free || t < 24 || t > 86) {
        sky.focus.set(0, 0, 0);
        sky.reach = 3300;
      } else if (t < 45) {
        const p = shots[1];
        const r = ramp(p.map((k) => [k[0], -k[2] / Math.sin(-IN)]), t);
        sky.focus.set(...along(Math.round((r - 170) / 60) * 60, 0, 10));
        sky.reach = 330;
      } else if (t < 60) {
        sky.focus.set(0, 0, 20);
        sky.reach = 260;
      } else {
        sky.focus.set(house[0], house[1], 60);
        sky.reach = 210;
      }
      return { shadows: !still };
    },
  });
}
