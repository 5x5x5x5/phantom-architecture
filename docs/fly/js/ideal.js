// Leonardo's city on two levels, from the pages of Manuscript B.

import { Air } from "./air.js";
import { Builder, TAU, dice } from "./build.js";
import { BARE, DRESS, T, arcade, boat, cart, flight, ground, label, person, ramp, shade, shader, slice, smooth, strollers, stuff, traffic } from "./kit.js";
import { Water } from "./water.js";

export const stops = [
  { t: 0, title: "A cleaner city", text: "Plague came to Milan in the middle of the 1480s. Leonardo was living there, and soon afterwards he filled a few pages of a notebook with another kind of town. He names no site. It should stand near the sea or a large river." },
  { t: 14, title: "The high street", text: "“By the high streets no vehicles and similar objects should circulate, but they are exclusively for the use of gentlemen.” It is {street} m wide, and its houses are to be as high as the street is broad." },
  { t: 29, title: "Round stairs", text: "Spiral stairs, 300 braccia apart, join the two levels. He explains the shape: the corners of square ones “are always fouled”. The wall is taken away here to show the steps." },
  { t: 41, title: "The low street", text: "Carts and loads go below, {drop} m down. The paving above falls towards slots along its middle, which let the rain out and the daylight into the vaults." },
  { t: 53, title: "Boats in the cellars", text: "On other sheets he brings canals up to the houses, so that goods can be landed straight into the cellars." },
  { t: 65, title: "Cut through", text: "Walkers, carts, boats and drains have a level each. No single sheet shows them together. This section, like every picture of the whole scheme, has been put together from several." },
  { t: 85, title: "The cheaper half", text: "In the nineteenth century cities did fight epidemics with drains, under streets that stayed at one level. Streets in the air were tried in the twentieth, and many of them have come down again." },
];

const PLASTER = [[0.60, 0.50, 0.37], [0.57, 0.44, 0.31], [0.52, 0.38, 0.27], [0.62, 0.55, 0.43], [0.50, 0.34, 0.24]];
const TILE = [0.35, 0.155, 0.088];
const STONE = [0.55, 0.50, 0.42];
const VAULT = [0.33, 0.215, 0.15];
const CUT = [0.40, 0.085, 0.045]; // the red of the drawing's cut faces
const BAY = 4.6;

export async function make({ facts, stage }) {
  const f = facts["ideal-city"];
  const { street: W, drop: D } = f.size;
  const { house, canal, section } = f.shape;
  const [H2, E0] = [W / 2, W / 2 + D];
  const E1 = E0 + house;
  const TOP = D + W;
  const [Y0, N] = [-190, 70];
  const Y1 = Y0 + N * BAY;
  const LEVEL = -2.6;
  const scene = new T.Scene();
  const sky = new Air(scene, { ground: [0.42, 0.37, 0.28], shadow: 120, map: 3072 });
  const rnd = dice(1487);

  // Going east: a high street between its houses, a canal, another, a cart street, and so on.
  const PERIOD = 4 * E1 + W + canal[0];
  const units = [-1, 0, 1].flatMap((k) => [PERIOD * k, PERIOD * k + 2 * E1 + canal[0]]).slice(0, 6);
  const rows = [Y0, Y1 + 18, Y1 + 36 + N * BAY];

  // --- one stretch of high street and its houses ------------------------------------------------

  const near = new Builder(); // with every arch modelled
  const far = new Builder(); // with windows drawn on
  const paving = new Builder();

  const facade = (b, X, s, x, out, rowsOf, y0, n) => {
    // a wall at x (on side s), facing `out` along x, of storeys [foot, tall, half, sill, crown, options]
    for (let i = 0; i < n; i++) {
      const yc = y0 + (i + 0.5) * BAY;
      const wall = PLASTER[Math.floor((i / 3 + s + X) * 7.3) % 5 < 0 ? 0 : Math.abs(Math.floor(Math.floor(i / 3 + 40) * 2.7 + X + s)) % 5];
      for (const [z, tall, half, foot, crown, o = {}] of rowsOf) {
        const at = (u, v, deep) => [X + x - out * deep, yc + out * (u - BAY / 2), z + v];
        arcade(b, at, BAY, tall, { tone: o.tone ?? wall, half, foot, crown, deep: 0.4, pair: false, behind: [0.05, 0.043, 0.036], mark: [0, 0, rnd() < 0.4 ? -2 : -1, 0], edge: [0, 1], ...o });
      }
    }
  };
  const roof = (b, X, s, y0, y1) => {
    const [a, c] = [H2 - 0.5, E1 + 0.5].map((x) => X + s * x);
    const m = (a + c) / 2;
    const z = [TOP - 0.05, TOP + 4.2];
    b.color = TILE;
    const [l, r] = s > 0 ? [a, c] : [c, a];
    const flag = Array(4).fill(BARE);
    b.quad([l, y1 + 0.4, z[0]], [l, y0 - 0.4, z[0]], [m, y0 - 0.4, z[1]], [m, y1 + 0.4, z[1]], flag);
    b.quad([r, y0 - 0.4, z[0]], [r, y1 + 0.4, z[0]], [m, y1 + 0.4, z[1]], [m, y0 - 0.4, z[1]], flag);
    b.color = PLASTER[0];
    b.tri([l + 0.5, y0, z[0]], [r - 0.5, y0, z[0]], [m, y0, z[1] - 0.2]);
    b.tri([r - 0.5, y1, z[0]], [l + 0.5, y1, z[0]], [m, y1, z[1] - 0.2]);
    for (let y = y0 + 6; y < y1; y += rnd(9, 17)) {
      b.color = [0.36, 0.2, 0.14];
      b.box([m + s * rnd(-4, 4), y, TOP + 1.5], [0.8, 1.1, rnd(3.2, 4.2)]);
    }
  };
  const deck = (X, y0, y1) => {
    const q = (x0, z0, x1, z1) => paving.quad([X + x0, y0, z0], [X + x1, y0, z1], [X + x1, y1, z1], [X + x0, y1, z0]);
    paving.color = STONE;
    q(-H2, D, 0, D - 0.3);
    q(0, D - 0.3, H2, D);
    paving.color = shade(STONE, 0.88);
    q(-E0, D, -H2, D);
    q(H2, D, E0, D);
  };

  const flank = (b, X, s, y0, y1, outer) => {
    // plain walls for the distance
    b.color = PLASTER[Math.abs(Math.round(X + s)) % 5];
    const x = X + s * H2;
    const wall = (xx, out, z0, z1) => b.quad(...(out > 0 ? [[xx, y0, z0], [xx, y1, z0], [xx, y1, z1], [xx, y0, z1]] : [[xx, y1, z0], [xx, y0, z0], [xx, y0, z1], [xx, y1, z1]]));
    wall(x, -s, D + 4.6, TOP);
    if (outer) wall(X + s * E1, s, -3.6, TOP);
    b.color = [0.12, 0.095, 0.075];
    wall(X + s * E0, -s, D, D + 4.6);
  };
  const ends = (b, X, s, y0, y1) => {
    b.color = PLASTER[2];
    const [l, r] = [X + s * (s > 0 ? E0 : E1), X + s * (s > 0 ? E1 : E0)];
    const [l2, r2] = [X + s * (s > 0 ? H2 : E1), X + s * (s > 0 ? E1 : H2)];
    for (const [a, c, z0, z1] of [[l, r, -3.6, D + 4.6], [l2, r2, D + 4.6, TOP]]) {
      b.quad([a, y0, z0], [c, y0, z0], [c, y0, z1], [a, y0, z1]);
      b.quad([c, y1, z0], [a, y1, z0], [a, y1, z1], [c, y1, z1]);
    }
  };

  const inner = [
    [D + 4.6, 3.7, 0.68, 1.0, 3.05],
    [D + 8.3, 3.7, 0.68, 0.9, 2.85],
  ];
  units.forEach((X) => rows.forEach((y0, row) => {
    const home = X === 0 && row === 0;
    const y1 = y0 + N * BAY;
    deck(X, y0, y1);
    for (const s of [-1, 1]) {
      roof(home ? near : far, X, s, y0, y1);
      ends(far, X, s, y0, y1);
      const wet = Math.abs(((X + s * (E1 + 1) - E1) % PERIOD + PERIOD) % PERIOD) < canal[0]; // a canal behind, or carts
      const back = [
        [0, D, 1.3, 0, 2.95, { tone: STONE }],
        [D, 4.6, 0.68, 1.2, 3.3],
        ...inner,
      ];
      const beside = row === 0 && Math.abs(X + s * E1) < E1 + W + 3;
      if (home) {
        facade(near, X, s, s * H2, -s, [[D, 4.6, 2.03, 0, 4.35, { open: true, deep: 0.5, tone: STONE }], ...inner], y0, N);
        facade(near, X, s, s * E0, -s, [[D, 4.6, 1.15, 0, 3.4]], y0, N);
        near.color = shade(PLASTER[3], 0.7);
        const [a, c] = s > 0 ? [H2, E0] : [-E0, -H2];
        near.quad([a, y1, D + 4.55], [c, y1, D + 4.55], [c, y0, D + 4.55], [a, y0, D + 4.55]);
        near.color = STONE;
        for (const z of [D + 4.6, D + 8.3, TOP - 0.2]) near.beam([s * H2, y0, z], [s * H2, y1, z], 0.24, 0.34, [0, 0, 1]);
      } else flank(far, X, s, y0, y1, !beside);
      if (beside) {
        facade(near, X, s, s * E1, s, back, y0, N);
        if (wet) {
          // the quay: an arch every four bays, for boats
          for (let i = 0; i + 4 <= N; i += 4) {
            const at = (u, v, deep) => [X + s * (E1 - deep), y0 + (i + 2) * BAY + s * (u - 2 * BAY), canal[1] + v];
            arcade(near, at, 4 * BAY, -canal[1], { tone: shade(STONE, 0.8), half: 2.4, foot: 0, crown: 3.3, deep: 4.2, open: true, edge: [0, 1] });
            if (!home) {
              near.color = [0.02, 0.018, 0.016];
              near.quad(...[[-1, 0], [1, 0], [1, 1], [-1, 1]].map(([u, v]) => at(2 * BAY + u * 2.4, v * 3.3, 4.1)));
            }
          }
        }
      }
    }
  }));
  // the far bank of the canal and the quays of the others
  for (const y0 of rows) for (const X of units) for (const s of [-1, 1]) {
    far.color = shade(STONE, 0.8);
  }
  // bridges carry the high streets over the cross canals
  for (const X of units) for (const y0 of rows.slice(0, 2)) {
    const [a, c] = [y0 + N * BAY, y0 + N * BAY + 18];
    paving.color = STONE;
    paving.quad([X - H2, a, D], [X + H2, a, D], [X + H2, c, D], [X - H2, c, D]);
    for (const s of [-1, 1]) {
      arcade(paving, (u, v, deep) => [X + s * (H2 - deep), a + 9 + s * (u - 9), canal[1] + v], 18, D - canal[1] + 0.9, { tone: STONE, half: 6.4, foot: 0, crown: 6.6, deep: H2, open: true });
    }
  }

  // --- what the cut shows ------------------------------------------------------------------------------

  const inside = new Builder(); // vaults, rooms, cellar and drain, all the way along
  const bright = new Builder(); // the light wells' cheeks
  const cap = new Builder(); // the cut faces themselves, at y = 0
  cap.color = CUT;
  const LIGHT = 1.6; // how wide the light wells are
  const wells = Array.from({ length: Math.floor((N * BAY) / (2 * BAY)) }, (_, i) => Y0 + (2 * i + 1) * BAY);
  const doors = Array.from({ length: Math.floor(N / 4) }, (_, i) => Y0 + (4 * i + 2) * BAY);
  for (const [name, outline, holes] of section) {
    cap.flat(outline, holes, ([x, z]) => [x, 0, z], [0, -1, 0]);
    holes.forEach((ring, h) => {
      const room = name === "house";
      const cellar = name === "ground" && h === 1;
      const middle = name === "deck" && h < 2;
      ring.forEach((p, i) => {
        const q = ring[(i + 1) % ring.length];
        const mx = (p[0] + q[0]) / 2;
        const mz = (p[1] + q[1]) / 2;
        const flat = Math.abs(p[1] - q[1]) < 0.01;
        inside.color = room ? shade(PLASTER[3], flat && mz < ring[2][1] - 0.1 ? 0.5 : 0.62) : shade(VAULT, cellar ? 0.55 : name === "ground" ? 0.4 : 0.8);
        // a run of wall along y, facing into the void
        const run = (a, b) => inside.quad([p[0], a, p[1]], [p[0], b, p[1]], [q[0], b, q[1]], [q[0], a, q[1]]);
        const gaps = middle && Math.abs(mx) < 2.7 && !flat ? wells.map((y) => [y - LIGHT / 2, y + LIGHT / 2]) : cellar && mx > 17 && mz < -0.6 && !flat ? doors.map((y) => [y - 2.4, y + 2.4]) : [];
        let a = Y0;
        for (const [g0, g1] of gaps) {
          run(a, g0);
          a = g1;
        }
        for (; a < Y1 - 0.01; a += gaps.length ? Y1 : BAY * 2) run(a, Math.min(gaps.length ? Y1 : a + BAY * 2, Y1));
      });
      if (room) for (let k = 0; k < N / 2; k++) {
        const y = Y0 + (k * 2 + 2) * BAY - 0.2;
        inside.color = shade(PLASTER[k % 5], 0.66);
        inside.flat(ring, [], ([x, z]) => [x, y, z], [0, -1, 0]);
        inside.flat(ring, [], ([x, z]) => [x, y + 0.2, z], [0, 1, 0]);
      }
    });
  }
  for (const s of [-1, 1]) {
    const [a, c] = [s * (H2 - 0.5), s * (E1 + 0.5)];
    cap.flat(s > 0 ? [[a, TOP], [c, TOP], [(a + c) / 2, TOP + 4.2]] : [[c, TOP], [a, TOP], [(a + c) / 2, TOP + 4.2]], [], ([x, z]) => [x, 0, z], [0, -1, 0]);
  }
  {
    const [bank, bed] = canal;
    const box = (x0, x1, z0, z1) => cap.quad([x0, 0, z0], [x1, 0, z0], [x1, 0, z1], [x0, 0, z1]);
    for (let k = -4; k <= 4; k++) {
      const [a, c] = [E1 + PERIOD * k, E1 + PERIOD * (k + 1)];
      cap.color = CUT;
      if (k) box(a, a + bank, -6, bed);
      box(k ? a + bank : a + bank + 3, k === -1 ? c - 2 * E1 - W - 5 : c, -6, 0);
      cap.color = [0.10, 0.19, 0.17];
      box(a, a + bank, bed, LEVEL);
    }
    const r = section[0][2][1];
    const [l, m] = [Math.min(...r.map((p) => p[0])), Math.max(...r.map((p) => p[0]))];
    cap.quad([l, -0.005, bed], [m, -0.005, bed], [m, -0.005, LEVEL], [l, -0.005, LEVEL]);
  }
  // the wells under the slots: two cheeks and a bright gap overhead
  {
    const [, , holes] = section.find(([n]) => n === "deck");
    const edge = holes[1].filter(([x, z]) => x < 4.6 && z < 2.75).sort((a, b) => a[1] - b[1]);
    const shape = [...edge, ...[...edge].reverse().map(([x, z]) => [-x, z])];
    for (const y of wells) for (const e of [-1, 1]) {
      bright.color = shade(STONE, 0.95);
      bright.flat(shape, [], ([x, z]) => [x, y + (e * LIGHT) / 2, z], [0, -e, 0]);
    }
    inside.color = shade(STONE, 0.4);
    inside.quad([-2.6, Y1, 2.72], [2.6, Y1, 2.72], [2.6, Y0, 2.72], [-2.6, Y0, 2.72]);
    bright.color = shade(STONE, 0.8);
    for (const y of wells) bright.quad([-1.6, y - LIGHT / 2, 0.03], [1.6, y - LIGHT / 2, 0.03], [1.6, y + LIGHT / 2, 0.03], [-1.6, y + LIGHT / 2, 0.03]);
    inside.color = shade(STONE, 0.6);
    inside.quad([-1.6, Y0, 0.02], [1.6, Y0, 0.02], [1.6, Y1, 0.02], [-1.6, Y1, 0.02]);
  }
  paving.color = [0.03, 0.028, 0.025];
  for (let y = Y0 + 1; y < Y1; y += 1.15) paving.quad([-0.13, y, D - 0.285], [0.13, y, D - 0.285], [0.13, y + 0.7, D - 0.285], [-0.13, y + 0.7, D - 0.285]);

  // furniture where the section will be, so that the rooms are lived in
  for (const s of [-1, 1]) for (const [x, z] of [[14.5, D + 0.05], [12, D + 4.9], [16.5, D + 8.6], [18.5, D + 4.9]]) for (const y of [2.6, 11]) {
    inside.color = [0.24, 0.15, 0.09];
    inside.box([s * x, y, z + 0.72], [2.2, 1.0, 0.08]);
    for (const [u, v] of [[-0.95, -0.4], [0.95, -0.4], [0.95, 0.4], [-0.95, 0.4]]) inside.box([s * x + u, y + v, z], [0.1, 0.1, 0.72]);
    inside.color = [0.36, 0.10, 0.07];
    inside.box([s * x + s * 3.4, y + 0.8, z], [1.2, 2.1, 0.6]);
  }

  // --- the round stairs -------------------------------------------------------------------------------

  const stair = new Builder();
  const skin = new Builder();
  const STAIRS = [30, 30 - 300 * 0.59 + 0.3];
  const C = -E1 - 3.2;
  for (const y of STAIRS) {
    const shell = (b, from, to) => {
      const ring = (z0, z1, a, c) => {
        b.color = STONE;
        b.lathe([[2.6, z0], [2.6, z1]], [C, y, 0], 24, { from: a * TAU, to: c * TAU });
        b.lathe([[2.32, z1], [2.32, z0]], [C, y, 0], 24, { from: a * TAU, to: c * TAU });
        b.color = shade(STONE, 0.7);
        for (const t of [a, c]) {
          const p = (r, z) => [C + r * Math.cos(t * TAU), y + r * Math.sin(t * TAU), z];
          b.quad(p(2.32, z0), p(2.6, z0), p(2.6, z1), p(2.32, z1));
        }
      };
      ring(0, D, from, to);
      if (from < 1 && to > 1) {
        ring(D, D + 2.2, from, 0.94);
        ring(D, D + 2.2, 1.06, to);
      } else ring(D, D + 2.2, from, to);
      ring(D + 2.2, D + 3.4, from, to);
      b.color = TILE;
      b.lathe([[2.95, D + 3.4], [0, D + 5.4]], [C, y, 0], 24, { from: from * TAU, to: to * TAU });
    };
    // the side towards the flight's camera comes off
    shell(stair, 0.89, 1.39);
    shell(skin, 0.39, 0.89);
    if (y === STAIRS[0]) {
      stair.color = STONE;
      stair.tube([[C, y, 0], [C, y, D + 3]], 0.2, 10);
      const STEPS = 21;
      for (let i = 0; i < STEPS; i++) {
        const [a, b] = [i, i + 1.12].map((k) => (0.75 - 1.25 + (k / STEPS) * 1.25) * TAU);
        const z = (D * (i + 1)) / STEPS;
        const p = (r, t, h) => [C + r * Math.cos(t), y + r * Math.sin(t), h];
        stair.color = shade(STONE, i % 2 ? 0.95 : 1.05);
        stair.quad(p(0.2, a, z), p(2.34, a, z), p(2.34, b, z), p(0.2, b, z));
        stair.quad(p(2.34, b, z - 0.17), p(2.34, a, z - 0.17), p(0.2, a, z - 0.17), p(0.2, b, z - 0.17));
        stair.quad(p(0.2, a, z - 0.17), p(2.34, a, z - 0.17), p(2.34, a, z), p(0.2, a, z));
        stair.quad(p(2.34, a, z - 0.17), p(2.34, b, z - 0.17), p(2.34, b, z), p(2.34, a, z));
      }
    }
    stair.color = STONE;
    stair.box([-E1 - 0.55, y, D - 0.3], [1.5, 1.8, 0.3]);
  }

  // --- putting it up -----------------------------------------------------------------------------------

  const wash = (key, o = {}) => stuff({
    key: `ideal${key}`, rough: 0.35, grain: 1.3, grime: 0.16, ...o,
    color: `if (c.r > c.g * 1.9 && N.z > 0.2) { float r = line(vLocal.y, 0.26, 0.05, px), h = line(vLocal.z, 0.2, 0.012, px); c *= (1.0 - 0.4 * r) * (1.0 - 0.3 * h) * (0.86 + 0.28 * mix(hash1(floor(vec2(vLocal.y / 0.26, vLocal.z / 0.2))), 0.5, ss(0.05, 0.4, px))); }${o.color ?? ""}`,
  });
  const homes = near.mesh(wash("a"));
  const others = far.mesh(wash("b", { window: [BAY, 3.7, 1.35, 1.9, 0.1], foot: D + 4.6 - 11.1, lit: 0.25 }));
  const floor_ = paving.mesh(stuff({ key: "idealp", course: [1.25, 0.8, 0.5], rough: 0.3, grain: 1.2 }));
  const voids = inside.mesh(stuff({ key: "ideali", rough: 0.4, grain: 1.1, side: T.DoubleSide, course: [0.5, 0.17, 0.25] }), { cast: false });
  const cheeks = bright.mesh(stuff({ key: "cheeks", course: [0.5, 0.25, 0.4], side: T.DoubleSide, glow: "outgoingLight += diffuseColor.rgb * uHorizon * 1.6 * mix(0.35, 1.0, ss(0.0, 2.8, vWorld.z)) * ss(2.2, 0.6, abs(vWorld.x));" }), { cast: false });
  floor_.material.shadowSide = T.DoubleSide;
  const steps = stair.mesh(wash("s", { course: [1.1, 0.5, 0.4], side: T.DoubleSide }));
  const casing = skin.mesh(wash("s", { course: [1.1, 0.5, 0.4], side: T.DoubleSide }));
  const face = cap.mesh(stuff({ key: "cut", rough: 0.12, grain: 2, glow: "outgoingLight = outgoingLight * 0.55 + diffuseColor.rgb * 0.5 * uHorizon;" }), { cast: false });
  face.visible = false;
  const paper = new T.Mesh(new T.PlaneGeometry(5000, 3000), stuff({ key: "paper", vertexColors: false, rough: 0.05, grain: 1 }));
  paper.material.color.setRGB(0.62, 0.55, 0.42);
  paper.material.userData.whole = true;
  paper.receiveShadow = true;
  scene.add(homes, others, floor_, voids, cheeks, steps, casing, face, paper);

  // the ground, with the canals left out of it
  const uCut = { value: -1e4 };
  const wet = `w.y < ${(Y0 - 16).toFixed(1)} || (abs(w.x - ${(PERIOD / 4).toFixed(1)}) < 330.0 && w.y < ${(rows[2] + N * BAY + 14).toFixed(1)} && ((w.y > ${(Y0 - 2).toFixed(1)} && mod(w.x - ${E1.toFixed(2)}, ${PERIOD.toFixed(2)}) < ${canal[0].toFixed(1)}) || mod(w.y - ${(Y1 + 2.5).toFixed(1)}, ${(N * BAY + 18).toFixed(1)}) < 13.0))`;
  scene.add(ground({
    key: "ideal", land: ["flags", "earth", "fields"], size: 9000, uniforms: { uCut }, head: "uniform float uCut;",
    hole: `w.y < uCut || ${wet} || (abs(w.x) < ${(E1 - 0.05).toFixed(2)} && w.y > ${Y0.toFixed(1)} && w.y < ${Y1.toFixed(1)})`,
    color: /* glsl */ `c = mix(earth(w, px, d) * 0.95, flags(w, px, 1.1), 0.35 + 0.5 * vnoise(w * 0.4));
      vec2 rut = abs(vec2(mod(w.x + ${(E1 + W / 2).toFixed(2)}, ${PERIOD.toFixed(2)}) - vec2(2.2, 3.6))); c *= 1.0 - 0.22 * ss(0.25, 0.08, min(rut.x, rut.y)) * ss(0.4, 0.1, px);
      float off_ = max(abs(w.x - 60.0) - 260.0, w.y - 830.0); c = mix(c, fields(w, px, d), ss(0.0, 30.0, off_));`,
  }));
  // the banks of the canals
  {
    const b = new Builder();
    b.color = shade(STONE, 0.75);
    for (let k = -1; k <= 1; k++) for (const [x, out] of [[E1, 1], [E1 + canal[0], -1]]) for (const y0 of [Y0 - 14, ...rows.slice(1)]) {
      const X = x + PERIOD * k;
      if (k === 0 && y0 < 0) continue;
      const [a, c] = [y0, y0 + N * BAY + 14];
      b.quad(...(out > 0 ? [[X, a, -5], [X, c, -5], [X, c, 0], [X, a, 0]] : [[X, c, -5], [X, a, -5], [X, a, 0], [X, c, 0]]));
    }
    for (const y of [Y0 - 16]) b.box([60, y, -5], [900, 1.2, 5.6]);
    for (const y0 of rows) for (const e of [2.2, 15.8]) b.box([60, y0 + N * BAY + e, -5], [900, 0.6, 5.02]);
    scene.add(b.mesh(stuff({ key: "quay", course: [1.3, 0.55, 0.5], rough: 0.4, grain: 1 })));
  }

  const water = new Water({ size: 12000, height: LEVEL, deep: [0.024, 0.040, 0.034], swell: 0.3, uniforms: { uCut }, head: `uniform float uCut; float kept(){ vec2 w = vWorld.xy; if (w.y < uCut && w.y > -400.0) discard; return 1.0; }`, lit: "kept()" });
  scene.add(water.mesh);
  const drain = new T.Mesh(new T.PlaneGeometry(2.6, N * BAY), stuff({ key: "drain", gloss: 0.5, vertexColors: false }));
  drain.position.set(0, (Y0 + Y1) / 2, -3.9);
  drain.material.color.setRGB(0.05, 0.06, 0.05);
  scene.add(drain);

  // light through the slots
  const shafts = [];
  for (const y of wells) shafts.push([0, y]);
  const beamGeo = new T.BufferGeometry();
  {
    const p = [];
    const u = [];
    for (const [x, y] of shafts) for (const a of [0, 1, 2]) {
      const [c, s] = [Math.cos((a * Math.PI) / 3), Math.sin((a * Math.PI) / 3)];
      const q = [[-0.28, 2.7, 0], [0.28, 2.7, 0], [1.1, 0.03, 1], [-1.1, 0.03, 1]];
      for (const k of [0, 1, 2, 0, 2, 3]) {
        p.push(x + q[k][0] * c, y + q[k][0] * s, q[k][1]);
        u.push(k === 0 || k === 3 ? -1 : 1, q[k][2]);
      }
    }
    beamGeo.setAttribute("position", new T.Float32BufferAttribute(p, 3));
    beamGeo.setAttribute("uv", new T.Float32BufferAttribute(u, 2));
  }
  const rays = new T.Mesh(beamGeo, shader({
    transparent: true, depthWrite: false, side: T.DoubleSide, blending: T.AdditiveBlending,
    vertexShader: "varying vec2 vUv; varying vec3 vWorld; void main(){ vUv = uv; vWorld = position; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0); }",
    fragmentShader: "varying vec2 vUv; varying vec3 vWorld; void main(){ float a = ss(1.0, 0.2, abs(vUv.x)) * mix(0.55, 0.12, vUv.y) * (0.8 + 0.4 * vnoise(vWorld.xz * 3.0 + uClock * 0.2)); gl_FragColor = vec4(uHorizon * a * 1.1, 1.0); }",
  }));
  rays.frustumCulled = false;
  scene.add(rays);

  // --- people, carts and boats ---------------------------------------------------------------------------

  const lane = -E1 - W / 2;
  const walkers = strollers(230, (r) => [r(-E0 + 0.6, E0 - 0.6), r(Y0 + 2, Y1 - 2), D - 0.02], { seed: 3, era: "robe", tones: DRESS.old, stride: 16, z: D, shade: D });
  for (const u of units.slice(0, 6)) if (u) scene.add(strollers(40, (r) => [u + r(-H2, H2), r(Y0, Y1), D], { seed: 9 + Math.round(u), era: "robe", tones: DRESS.old, stride: 16, z: D, shade: null }));
  const plain = [[0.30, 0.24, 0.17], [0.22, 0.19, 0.15], [0.36, 0.30, 0.22], [0.26, 0.17, 0.12], [0.18, 0.2, 0.19]];
  const porters = strollers(120, (r) => [r(-E1 - W + 0.8, -E1 - 0.8), r(Y0, Y1), 0], { seed: 5, tones: plain, stride: 14, shade: 0 });
  const under = strollers(46, (r) => [(r() < 0.5 ? -1 : 1) * r(2.4, 6.6), r(Y0, Y1), 0.03], { seed: 6, tones: plain, stride: 12, shade: null });
  const homebodies = strollers(60, (r) => [(r() < 0.5 ? -1 : 1) * r(E0 + 1.4, E1 - 1.6), r(0.8, 60), [D + 0.05, D + 4.9, D + 8.6][Math.floor(r() * 3)]], { seed: 7, era: "robe", tones: DRESS.old, stride: 1.6, still: 0.7, shade: null });
  const onStairs = traffic(person("robe"), Array.from({ length: 5 }, () => ({ from: [0, 0, 0], tint: DRESS.old[Math.floor(rnd() * 7)] })));
  scene.add(walkers, porters, under, homebodies);

  const loads = [[0.45, 0.34, 0.18], [0.55, 0.48, 0.36], [0.30, 0.16, 0.10], [0.4, 0.4, 0.36]];
  const carts = [];
  for (let i = 0; i < 26; i++) {
    const up = i % 2;
    const x = lane + (up ? 2.6 : -1.4);
    carts.push({ from: [x, up ? Y0 : Y1, 0], to: [x, up ? Y1 : Y0, 0], speed: 1.35, phase: (i * 0.618) % 1, tint: loads[i % 4] });
  }
  const vaulted = [];
  for (let i = 0; i < 16; i++) {
    const x = i % 2 ? 5.6 : -5.6;
    vaulted.push({ from: [x, i % 2 ? Y0 : Y1, 0.03], to: [x, i % 2 ? Y1 : Y0, 0.03], speed: 1.3, phase: (i * 0.618) % 1, tint: loads[i % 4] });
  }
  scene.add(traffic(cart(), carts, { shade: 0 }), traffic(cart(), vaulted));

  const canals = E1 + canal[0] / 2;
  const boats = [];
  for (let i = 0; i < 14; i++) {
    const up = i % 2;
    const x = canals + (up ? 2.6 : -2.2);
    boats.push({ from: [x, up ? Y0 - 10 : Y1, LEVEL], to: [x, up ? Y1 : Y0 - 10, LEVEL], speed: 1.2, phase: (i * 0.618) % 1, size: rnd(0.9, 1.1) });
  }
  const inBoat = boats.map((b) => ({ ...b, tint: plain[Math.floor(rnd() * 5)], from: [b.from[0], b.from[1] - 0.4, LEVEL + 0.3], to: [b.to[0], b.to[1] - 0.4, LEVEL + 0.3], size: 1 }));
  for (let i = 0; i < 6; i++) boats.push({ from: [15.1, doors[i * 3 % doors.length], LEVEL], turn: Math.PI / 2 });
  for (let i = 0; i < 12; i++) boats.push({ from: [rnd(-240, 380), rnd(-420, -225), LEVEL], to: [rnd(-240, 380), rnd(-420, -225), LEVEL], speed: 1.1, phase: rnd(), back: true });
  // the one that the flight follows into a cellar
  const DOOR = doors.reduce((a, y) => (Math.abs(y + 62) < Math.abs(a + 62) ? y : a));
  const guest = traffic(boat({ long: 7.5, sail: false, hull: [0.24, 0.15, 0.09] }), [{ from: [0, 0, 0] }]);
  const rower = traffic(person(), [{ from: [0, 0, 0], tint: [0.32, 0.12, 0.08] }]);
  const party = new T.Group();
  scene.add(traffic(boat({ long: 7.5, sail: false, hull: [0.22, 0.14, 0.085] }), boats), traffic(person(), inBoat));
  const barrels = new Builder();
  barrels.color = [0.30, 0.19, 0.11];
  for (const [x, y] of [[1.4, 0], [0.5, 0.3], [2.3, 0.1]]) barrels.lathe([[0.27, 0], [0.34, 0.35], [0.27, 0.72], [0, 0.72]], [x, y, 0.35], 9);
  const cargo = barrels.mesh(stuff({ key: "barrel" }));
  party.add(cargo);

  // its passengers move by hand, because their way bends
  const place = (g, [x, y, z], turn) => {
    const a = g.children[0].geometry.attributes.place;
    a.setXYZW(0, x, y, z, turn);
    a.needsUpdate = true;
  };
  scene.add(guest, rower, party, onStairs);

  // --- names on the section -----------------------------------------------------------------------------------

  const names = new T.Group();
  for (const [s, x, z] of [["Walkers", 0, D + 6.2], ["Carts", 4.6, 1.2], ["Carts", lane, 5.6], ["Boats", 15.1, -1.7], ["Drain", 0, -2.7], ["Stables", -E0 - 4.6, 1.2], ["Boats", canals, 1.6]]) {
    const o = label([s], { tall: s === "Walkers" ? 2.2 : 1.6 });
    o.position.set(x, -0.6, z);
    names.add(o);
  }
  scene.add(names);

  const plane = new T.Plane(new T.Vector3(0, 1, 0), 1e4);
  slice(stage, scene, plane, (o) => o.material.userData.whole);

  // --- the flight ----------------------------------------------------------------------------------------------

  const eye = D + 1.75;
  const shots = [
    [
      [0, -95, -430, 74, 20, -60, 0, 46],
      [7, -34, -318, 34, 4, -100, 6, 48],
      [14, -1, -214, 8.5, 0, -90, 7, 56],
      [19, -2.4, -170, eye, 0, -90, eye + 1, 62],
      [25, 1.6, -118, eye, 1, -40, eye + 0.8, 62],
      [29, 2.6, -84, eye, -4, -40, eye + 1, 62],
    ],
    [
      [29, -33.4, 16, 9.2, C, 30, 3.4, 56],
      [35, -33.4, 21.5, 6.4, C, 30, 3.0, 58],
      [41, -33.2, 21, 2.3, C - 0.5, 31, 2.4, 60],
      [46.5, lane - 2.4, 33, 1.9, lane, 70, 2.4, 60],
    ],
    [
      [46.5, 3.6, -52, 1.7, 3.4, -20, 1.6, 66],
      [53, 3.2, -26, 1.7, 1.6, 0, 1.6, 66],
    ],
    [
      [53, canals + 1.5, DOOR - 58, -0.2, canals - 1, DOOR, 0.4, 58],
      [58.5, canals + 3.4, DOOR - 13, -0.5, E1, DOOR + 1, -1.2, 58],
      [62, canals + 2.6, DOOR - 3.5, -0.9, E1 - 4, DOOR + 0.3, -1.5, 60],
      [65, canals - 1.2, DOOR - 0.6, -1.0, 14, DOOR + 0.8, -1.5, 62],
    ],
    [
      [65, -26, -66, 34, 0, 4, 4, 42],
      [72, -25, -50, 25, 0, 2, 5, 42],
      [79, 2, -47, 15, 1, 0, 4.5, 42],
      [85, 34, -50, 27, 2, 4, 4, 42],
      [92, 60, -190, 92, 15, 20, 0, 46],
      [98, 30, -390, 165, 40, 60, 0, 48],
    ],
  ];

  return flight({
    f, scene, sky, shots, water,
    fill: { street: W, drop: D },
    near: (t) => (t < 14 || t > 65 ? 1 : 0.12),
    orbit: { target: [0, -40, 6], radius: [40, 520], start: [150, -1.95, 0.42], low: 3, fov: 46 },
    hours: [[0, 8.6], [14, 9.6], [28.9, 12.4], [29, 14.2], [46, 14.8], [65, 13.4], [84, 13.6], [98, 18.0]],
    declination: 12,
    haze: [[0, 2600], [98, 3400]],
    exposure: [[0, 1.2], [28.9, 1.2], [29, 1.25], [46.4, 1.25], [46.6, 2.1], [52.9, 2.1], [53.1, 1.35], [64.9, 1.5], [65.1, 1.2], [98, 1.25]],
    light: { fill: [[0, 1.1], [46.4, 1.15], [46.6, 0.75], [52.9, 0.75], [53.1, 1.1], [98, 1.1]] },
    each({ t, w, free }) {
      const open = free ? 0 : smooth(65.4, 70.5, t) * (1 - smooth(85, 89, t));
      const cutting = !free && t > 65.2 && t < 89;
      const y = cutting ? Y0 - 30 + (0 - Y0 + 30) * open : -1e4;
      plane.constant = -y;
      uCut.value = y;
      face.visible = cutting && y > Y0;
      face.position.y = y + 0.01;
      paper.visible = face.visible;
      paper.position.set(0, y - 1500, -6);
      names.visible = cutting && open > 0.999;
      names.children.forEach((o) => (o.material.opacity = smooth(71, 72.2, t) * (1 - smooth(83.6, 84.8, t))));
      casing.visible = free || t < 28.9 || t > 46.5;
      rays.visible = !free && t > 46 && t < 53.2;
      water.hide.length = 0;
      if (free || t < 53 || t > 65) water.hide.push(voids, cheeks);

      // up and down the round stair
      const a = onStairs.children[0].geometry.attributes.place;
      for (let i = 0; i < 5; i++) {
        const down = i % 2;
        const k = (w * 0.055 + i * 0.2) % 1;
        const u = down ? 1 - k : k;
        const g = (0.75 - 1.25 + u * 1.25) * TAU;
        a.setXYZW(i, C + 1.35 * Math.cos(g), STAIRS[0] + 1.35 * Math.sin(g), D * u + 0.06, g + (down ? -Math.PI / 2 : Math.PI / 2));
      }
      a.needsUpdate = true;

      // one boat turns in at a cellar door
      const k = free ? 1 : ramp([[53, 0], [59, 0.55], [65, 1]], t);
      const turn = Math.PI / 2 + (Math.PI / 2) * smooth(0.42, 0.68, k);
      const bx = canals + 0.4 - 5.4 * smooth(0.62, 1, k) - 0.8 * smooth(0.3, 0.62, k);
      const by = DOOR - 34 * (1 - smooth(-0.35, 0.66, k));
      place(guest, [bx, by, LEVEL], turn);
      place(rower, [bx - 1.6 * Math.cos(turn), by - 1.6 * Math.sin(turn), LEVEL + 0.3], turn);
      party.position.set(bx, by, LEVEL);
      party.rotation.z = turn;

      // sharp shadows close to, broad ones from above
      if (!free && t > 14 && t < 65) {
        const p = t < 29 ? [0, ramp([[14, -190], [29, -60]], t)] : t < 46.5 ? [-26, 40] : [20, DOOR];
        sky.focus.set(p[0], Math.round(p[1] / 12) * 12, 5);
        sky.reach = 62;
      } else if (cutting) {
        sky.focus.set(0, 20, 5);
        sky.reach = 80;
      } else {
        sky.focus.set(30, -40, 0);
        sky.reach = 250;
      }
      return { shadows: cutting };
    },
  });
}
