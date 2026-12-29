// The Mega-City Pyramid: a frame two kilometres high in Tokyo Bay, and what hangs in it.
//
// Every joint and strut is worked out in one place, `pose`, so that the same frame can be
// put up layer by layer and can be shaken. x runs east and y north, from the middle of
// the base. The shore is the present one.

import { Air, air } from "./air.js";
import { Builder, TAU, cross, dice, unit } from "./build.js";
import { DRESS, T, beacon, boat, car, flight, flock, ground, group, hills, houses, person, shade, shader, smooth, strollers, stuff, traffic, trees } from "./kit.js";
import { shores } from "./newyork.js";
import { Water } from "./water.js";

export const stops = [
  { t: 0, title: "Two kilometres high", text: "In 1992 an engineer at Shimizu, one of the largest building firms in Japan, published a paper on a pyramid {height} m high, to be built in Tokyo Bay on a base {base} m square." },
  { t: 12, title: "It has no faces", text: "It is a frame, and the wind blows through it. Eight layers of octahedra are stacked to a point, each made of struts about 350 m long. The Great Pyramid would fit inside one cell of the lowest layer." },
  { t: 24, title: "On bags of air", text: "The Italian architect Dante Bini had made his name by raising concrete domes on inflated balloons. He proposed to lift the frame into place in the same way, layer by layer." },
  { t: 38, title: "Inside a strut", text: "The struts are the obstacle. A steel member this long, lying at a slope, sags under its own weight before anything is hung from it. The frame waits for something like carbon fibre, by the million tonnes." },
  { t: 49, title: "A station at every joint", text: "Glass spheres fifty metres across sit at the joints. People change there from one travelling tube to another." },
  { t: 58, title: "Hung, not standing", text: "Each cell can hold towers, fixed to the joints above and below. A block of flats need only carry its own weight, and leaves the frame to deal with earthquakes and the wind." },
  { t: 69, title: "The frame shakes for it", text: "A building in an earthquake is in trouble because it stands on what is shaking. A building hung in a frame has the frame to shake for it. The movement here is many times too large." },
  { t: 79, title: "750,000 people", text: "That is the figure most often given. Other accounts say a quarter of a million. The lower layers were for homes and offices, and the upper ones for hotels, leisure and research." },
  { t: 90, title: "The price of land", text: "Several contractors drew such things when land in Tokyo cost so much that a second Tokyo, stacked, could be made to look like a saving. The price collapsed as the paper was going to press." },
  { t: 101, title: "2030 to 2110", text: "The pyramid is sometimes given that timetable. Japan’s population has been falling since about 2010. The crowding it was meant to relieve may be gone before the foundations are dry." },
];

const N = 8;
const LIFT = 16; // the foot of the frame, above the water
const R = 25; // of a station
const r = 7; // of a strut
const LAMPS = [2.6, 1.9, 1.05];

/** Things that only shine, each in its own colour. */
const glows = (night, day) => shader({
  vertexColors: true,
  vertexShader: "varying vec3 vWorld, vTone; void main(){ vTone = color; vec4 w = modelMatrix * vec4(position, 1.0); vWorld = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }",
  fragmentShader: `varying vec3 vWorld, vTone; void main(){ gl_FragColor = vec4(hazed(vTone * mix(${day.toFixed(2)}, ${night.toFixed(2)}, uNight), cameraPosition, vWorld), 1.0); }`,
});

/** A tube along x with its length and girth in metres as aux. */
function hose(b, x0, x1, radius, sides = 12) {
  for (let i = 0; i < sides; i++) {
    const [a, c] = [(TAU * i) / sides, (TAU * (i + 1)) / sides];
    const p = (x, q) => [x, radius * Math.cos(q), radius * Math.sin(q)];
    const n = (q) => [0, Math.cos(q), Math.sin(q)];
    const [u, v] = [a * radius, c * radius];
    b.quad(p(x0, a), p(x0, c), p(x1, c), p(x1, a), [[x0, u, 0, 0], [x0, v, 0, 0], [x1, v, 0, 0], [x1, u, 0, 0]], [n(a), n(c), n(c), n(a)]);
  }
}

export async function make({ facts, load, stage }) {
  const f = facts["mega-city-pyramid"];
  const plan = await load("tokyobay.json");
  const [H, B] = [f.size.height, f.size.base];
  const [edge, rise] = [B / N, H / N];
  const L = Math.hypot(edge / Math.SQRT2, rise); // the same for every strut
  stage.camera.far = 60000;
  const scene = new T.Scene();
  const sky = new Air(scene, { ground: [0.20, 0.215, 0.225], shadow: 2400, map: 3072 });
  const rnd = dice(2004);
  const place = (...items) => { const g = group(...items); scene.add(g); return g; };
  const node = (k, i, j) => [(i - (N - k) / 2) * edge, (j - (N - k) / 2) * edge, LIFT + k * rise];
  const water = new Water({ size: 60000, height: 0, deep: [0.018, 0.038, 0.045], swell: 0.6, wide: 0.7 });
  scene.add(water.mesh);

  // --- the bay, the city round it and the mountain behind ------------------------------------------------------------------------

  const TOKYO = [-10700, 12100]; // the main station
  const roofs = /* glsl */ `
    vec2 q_ = mat2(0.94, 0.34, -0.34, 0.94) * w / vec2(10.0, 13.0); vec2 id_ = floor(q_); float h_ = hash1(id_);
    vec3 roof_ = mix(vec3(0.17, 0.17, 0.175), vec3(0.30, 0.285, 0.265), h_) * (0.8 + 0.3 * step(0.2, fract(q_.x))); vec2 lane = abs(fract(q_ / vec2(9.0, 3.0)) - 0.5) * vec2(9.0, 3.0); roof_ = mix(roof_, vec3(0.14, 0.14, 0.145), max(step(4.1, lane.x), step(1.3, lane.y)));
    vec3 green = mix(vec3(0.085, 0.115, 0.045), vec3(0.13, 0.145, 0.065), vnoise(w * 0.02)) * (0.7 + 0.6 * vnoise(w * 0.06));
    float town = ss(23000.0, 11000.0, length(w - vec2(${TOKYO})) + 9000.0 * (fbm(w * 0.00022) - 0.5)); c = mix(green, mix(roof_, vec3(0.225, 0.22, 0.21), ss(5.0, 24.0, px)), mix(0.45, 1.0, town) * ss(0.70, 0.60, fbm(w * 0.0013 + 4.0)));
    c += vec3(1.0, 0.62, 0.28) * uNight * (0.05 + 0.4 * step(0.86, h_) * ss(30.0, 6.0, px)) * mix(0.4, 1.0, town);`;
  const soil = ground({ key: "tokyobay", land: ["flags"], size: 1, color: roofs }).material;
  const land = shores(plan, soil);
  land.position.z = 0.5;
  const rings = plan.land.map((q) => q.map((p) => Array.from({ length: p.length / 2 }, (_, i) => [p[2 * i], p[2 * i + 1]])));
  const all = plan.land.flatMap((q) => q[0]);
  const span = (i) => { let [a, b] = [1e9, -1e9]; for (let k = i; k < all.length; k += 2) { a = Math.min(a, all[k]); b = Math.max(b, all[k]); } return [a, b]; };
  const [[W0, W1], [S0, S1]] = [span(0), span(1)];
  const beyond = ground({ key: "beyond", land: ["flags"], size: 44000, z: 2.9, color: roofs, hole: `w.x > ${(W0 + 1).toFixed(1)} && w.x < ${(W1 - 1).toFixed(1)} && w.y > ${(S0 + 1).toFixed(1)} && w.y < ${(S1 - 1).toFixed(1)}` });
  const inside = (x, y, p) => { let k = false; for (let i = 0, j = p.length - 1; i < p.length; j = i++) if (p[i][1] > y !== p[j][1] > y && x < ((p[j][0] - p[i][0]) * (y - p[i][1])) / (p[j][1] - p[i][1]) + p[i][0]) k = !k; return k; };
  const dry = (x, y) => rings.some(([o, ...h]) => inside(x, y, o) && !h.some((q) => inside(x, y, q)));
  const LANE = [-8850, 8350]; // a street of small houses near the water
  const HIGH = [[TOKYO, 1900, 130], [[-17500, 13100], 1300, 210], [[-15900, 9000], 1200, 120], [[-12600, 6400], 1300, 110], [[-9750, 6500], 900, 95], [[13600, 8450], 1300, 105], [[-22800, -13000], 1500, 150], [[20200, 4300], 1300, 80]]; // Marunouchi, Shinjuku, Shibuya, Shinagawa, Daiba, Makuhari, Yokohama, Chiba
  const lots = [];
  for (let i = 0; i < 90000 && lots.length < 15000; i++) {
    const [x, y] = [rnd(W0, W1), rnd(S0, S1)];
    const c = i % 5 === 0 ? HIGH[Math.floor(rnd() * HIGH.length)] : null;
    const [px, py] = c ? [c[0][0] + c[1] * rnd(-1, 1) * rnd(), c[0][1] + c[1] * rnd(-1, 1) * rnd()] : [x, y];
    if (Math.hypot(px - TOKYO[0], py - TOKYO[1]) > 26000 * Math.sqrt(rnd()) + 3000 || Math.hypot(px - LANE[0], py - LANE[1]) < 700 || !dry(px, py)) continue;
    const high = c ? rnd(0.25, 1) * c[2] : rnd(8, 26) * (rnd() < 0.05 ? 3.4 : 1);
    lots.push([px, py, 2.5, 0.35 + (rnd() < 0.5 ? Math.PI / 2 : 0), c ? rnd(32, 58) : rnd(26, 72), high]);
  }
  const cube = new Builder();
  cube.color = [1, 1, 1];
  cube.box([0, 0, 0], [1, 0.66, 1]);
  const TOWN = [[0.52, 0.51, 0.48], [0.45, 0.44, 0.43], [0.58, 0.56, 0.52], [0.38, 0.37, 0.37], [0.50, 0.44, 0.38], [0.42, 0.45, 0.48]];
  const city = flock(cube.geometry(), stuff({ key: "city", window: [4, 3.6, 2.2, 1.8], lit: 0.4, rough: 0.15 }), lots, () => shade(TOWN[Math.floor(rnd() * 6)], rnd(0.8, 1.05)));
  city.castShadow = false;
  const fuji = new T.Mesh(new T.ConeGeometry(1, 1, 64, 12, true).rotateX(Math.PI / 2), shader({ // Fuji, a hundred kilometres off, brought nearer and made smaller
    side: T.DoubleSide, depthWrite: false,
    vertexShader: "varying vec3 vWorld; varying float up; void main(){ up = position.z + 0.5; vec3 p = position; p.xy = vec2(cos(uv.x * 6.28319), sin(uv.x * 6.28319)) * (0.05 + 0.95 * pow(max(1.0 - up, 0.0), 1.9)); vWorld = vec3(-38000.0, -9200.0, 0.0) + vec3(p.xy * 7800.0, up * 1420.0 - 60.0); gl_Position = projectionMatrix * viewMatrix * vec4(vWorld, 1.0); }",
    fragmentShader: "varying vec3 vWorld; varying float up; void main(){ float snow = ss(0.60, 0.68, up + 0.10 * (vnoise(vec2(vWorld.y * 0.003, up * 3.0)) - 0.5) + 0.05 * vnoise(vWorld.yz * 0.015)); vec3 c = mix(uZenith * 0.75 + uHorizon * 0.18, uCloudLit * 0.92 + uHorizon * 0.1, snow * 0.85); gl_FragColor = vec4(mix(c, uHorizon, 0.45 + 0.35 * ss(0.5, 0.0, up)), 1.0); }",
  }));
  fuji.frustumCulled = false;
  fuji.renderOrder = -5;
  const range = hills({ from: 30000, to: 42000, high: 900, seed: 5, color: [0.13, 0.15, 0.12], z: -20, gap: (a) => (a > 2.2 && a < 4.6 ? 1 : 0.12) });
  const around = place(land, beyond, city, fuji, range);

  // --- ships --------------------------------------------------------------------------------------------------------------------------

  const ship = new Builder();
  ship.color = [0.10, 0.12, 0.17];
  const hull = [[-120, -14], [70, -15], [104, -8], [122, 0], [104, 8], [70, 15], [-120, 14]];
  ship.prism(hull.map(([x, y]) => [x * 0.97, y * 0.84]), -2, 13, { top: 1.06, lid: true });
  const BOXES = [[0.40, 0.10, 0.07], [0.08, 0.18, 0.34], [0.46, 0.40, 0.30], [0.10, 0.26, 0.22], [0.42, 0.22, 0.06], [0.36, 0.37, 0.38]];
  for (let i = 0; i < 13; i++) for (let j = -2; j < 3; j++) for (let k = 0; k < 2 + Math.floor(rnd() * 3); k++) { ship.color = shade(BOXES[Math.floor(rnd() * 6)], rnd(0.8, 1.1)); ship.box([-66 + i * 12.6, j * 5, 13 + k * 2.7], [12.1, 4.8, 2.6]); }
  ship.color = [0.66, 0.66, 0.63];
  ship.box([-96, 0, 13], [15, 26, 21]);
  ship.color = [0.45, 0.10, 0.05];
  ship.box([-109, 0, 13], [7, 9, 27]);
  const fleet = traffic(ship.geometry(), [[[-2900, -7000], [-4200, 3000]], [[4200, -6500], [2300, 2400]], [[-6800, -9000], [-6000, 1000]], [[6200, 1000], [2600, -9000]]].map(([p, q], i) => ({ from: [...p, 0], to: [...q, 0], speed: 7, phase: [0.42, 0.55, 0.7, 0.3][i], size: [1, 0.85, 1.15, 1][i] })));
  const small = traffic(boat({ long: 22, sail: false, hull: [0.6, 0.6, 0.57] }), Array.from({ length: 46 }, () => { const a = rnd(0, TAU); const d = rnd(1700, 4200); const c = a + rnd(-1, 1) + Math.PI; return { from: [d * Math.cos(a), d * Math.sin(a), 0.3], to: [d * Math.cos(a) + 2600 * Math.cos(c), d * Math.sin(a) + 2600 * Math.sin(c), 0.3], speed: rnd(6, 13), phase: rnd(), back: true, size: rnd(0.8, 2) }; }));
  const ships = place(fleet, small);

  // --- the frame ----------------------------------------------------------------------------------------------------------------------------

  const key = (k, i, j) => `${k},${i},${j}`;
  const joints = [];
  const index = new Map();
  for (let k = 0; k <= N; k++) for (let i = 0; i <= N - k; i++) for (let j = 0; j <= N - k; j++) { index.set(key(k, i, j), joints.length); joints.push({ k, i, j, at: node(k, i, j), now: node(k, i, j), size: 1 }); }
  const J = (k, i, j) => index.get(key(k, i, j));
  const struts = [];
  for (const { k, i, j } of joints) {
    for (const [di, dj] of [[1, 0], [0, 1]]) if (i + di <= N - k && j + dj <= N - k) struts.push({ a: J(k, i, j), b: J(k, i + di, j + dj), k });
    if (k) for (const [di, dj] of [[0, 0], [1, 0], [0, 1], [1, 1]]) struts.push({ a: J(k - 1, i + di, j + dj), b: J(k, i, j), k });
  }
  const HERO = { a: J(3, 0, 1), b: J(3, 0, 2) }; // the tube to ride, and the station it runs into
  const cut = 23; // how far from a joint a strut starts
  const tube = new Builder();
  tube.color = [1, 1, 1];
  hose(tube, -L / 2 + cut, L / 2 - cut, r);
  const strutStuff = stuff({
    key: "strut", rough: 0, lamp: LAMPS, lit: 1,
    color: /* glsl */ `{ float ph = c.r * 7.0 + c.g * 3.0; vec2 a = vAux.xy; float wide_ = 0.42;
      float bars = max(line(a.x + a.y, 8.7965, wide_, px), line(a.x - a.y, 8.7965, wide_, px)); bars = max(bars, line(a.x, 8.7965, 0.34, px)); bars = max(bars, ss(${(L / 2 - cut - 9).toFixed(1)}, ${(L / 2 - cut - 7).toFixed(1)}, abs(a.x)));
      float way = a.y < ${(Math.PI * r).toFixed(2)} ? 1.0 : -1.0, go = fract(a.x / 118.0 * way - uClock * 0.32 + ph); float pod = ss(0.0, 0.012 + px / 118.0, go) * ss(0.13, 0.118 - px / 118.0, go) * step(0.35, abs(fract(a.y / ${(Math.PI * r).toFixed(2)}) - 0.5) < 0.36 ? 1.0 : 0.0);
      c = mix(vec3(0.075, 0.10, 0.12), vec3(0.62, 0.64, 0.65), pod); c = mix(c, vec3(0.62, 0.64, 0.65), bars); pane = (1.0 - bars) * 0.30 * (1.0 - pod); lit = (1.0 - bars) * (0.045 * step(fract(ph * 3.7), uShare) + 0.9 * pod * step(fract(ph * 5.3), uShare)); }`,
  });
  const strutMesh = new T.InstancedMesh(tube.geometry(), strutStuff, struts.length);
  const ball = new Builder();
  ball.color = [1, 1, 1];
  ball.lathe(Array.from({ length: 13 }, (_, i) => { const a = (Math.PI * i) / 12 - Math.PI / 2; return [R * Math.cos(a), R * Math.sin(a)]; }), [0, 0, 0], 20);
  const ballStuff = stuff({
    key: "ball", rough: 0, lamp: LAMPS, lit: 1, side: T.DoubleSide,
    color: /* glsl */ `{ vec3 d = N; float la = asin(clamp(d.z, -1.0, 1.0)) * ${R}.0, lo = atan(d.y, d.x) * ${R}.0; float bars = max(line(la, 6.545, 0.3, px), line(lo, 7.854, 0.3 / max(length(d.xy), 0.15), px)); bars = max(bars, line(la + lo * 0.8333, 6.545, 0.18, px)); float deck = ss(1.0, 0.3, abs(d.z * ${R}.0 + 3.6)) + ss(1.0, 0.3, abs(d.z * ${R}.0 - 5.0));
      c = mix(vec3(0.10, 0.125, 0.14), vec3(0.62, 0.64, 0.65), clamp(bars + deck * 0.8, 0.0, 1.0)); pane = (1.0 - bars) * 0.45 * (1.0 - min(deck, 1.0)); lit = (1.0 - bars) * 0.6 * (0.7 + 0.5 * vnoise(vec2(lo * 0.3, la))) * step(hash1(floor(vWorld.xy / 170.0) + floor(vWorld.z / 250.0)), uShare); }`,
  });
  const ballMesh = new T.InstancedMesh(ball.geometry(), ballStuff, joints.length);
  const pier = new Builder();
  pier.color = [0.42, 0.42, 0.41];
  pier.lathe([[31, -12], [31, 5], [29, 6.5], [15, 7], [10, 13], [10, 16], [0, 16.2]], [0, 0, 0], 20);
  const pierMesh = new T.InstancedMesh(pier.geometry(), stuff({ key: "pier", rough: 0.3, grain: 0.1 }), 81);
  // bags of air, one to a cell, each the shape of the cell it fills
  const bag = new Builder();
  bag.color = [1, 1, 1];
  bag.lathe([[0, 0.02], [0.62, 0.0], [0.86, 0.07], [0.94, 0.2], [0.86, 0.36], [0.62, 0.58], [0.34, 0.8], [0.13, 0.93], [0.05, 0.98], [0, 0.99]], [0, 0, 0], 24);
  const bagMesh = new T.InstancedMesh(bag.geometry(), stuff({ key: "bag", rough: 0.05, around: true, color: "{ float gore = atan(N.y, N.x) * 3.8197; float s_ = abs(fract(gore) - 0.5); c = mix(vec3(0.80, 0.79, 0.75), vec3(0.62, 0.20, 0.07), step(0.5, fract(gore * 0.25)) * 0.9); c *= 0.8 + 0.2 * ss(0.5, 0.4, s_); }" }), 204);
  const bags = joints.map((p, n) => ({ ...p, n })).filter((p) => p.k);

  // the towers, in threes, and what holds them
  const clusters = [];
  for (const p of joints) {
    const side = N - p.k;
    const inner = p.i > 0 && p.i < side && p.j > 0 && p.j < side;
    const corner = (p.i === 0 || p.i === side) && (p.j === 0 || p.j === side);
    const n = J(p.k, p.i, p.j);
    if ((p.k === 1 || p.k === 2) && (p.i + p.j + p.k) % 2 === 0 && !corner) clusters.push({ n, k: p.k, long: 0.8 * rise - 32, tint: [0.62, 0.60, 0.56] });
    else if (p.k === 6 && p.i < 2 && p.j < 2) clusters.push({ n, k: 6, long: 0.8 * rise - 32, tint: [0.55, 0.60, 0.63] });
    else if ((p.k === 4 || p.k === 5) && inner) clusters.push({ n, k: p.k, long: 0.7 * rise - 32, tint: [0.50, 0.55, 0.58] });
  }
  const trio = new Builder();
  const TALL = 0.8 * rise - 32;
  const hexes = [90, 210, 330].map((a) => [26 * Math.cos((a * Math.PI) / 180), 26 * Math.sin((a * Math.PI) / 180)]);
  const hex = ([x, y], q) => Array.from({ length: 6 }, (_, i) => [x + q * Math.cos((TAU * i) / 6), y + q * Math.sin((TAU * i) / 6)]);
  hexes.forEach((c, h) => {
    trio.color = shade([1, 1, 1], [1, 0.93, 0.87][h]);
    trio.prism(hex(c, 23.4), -TALL, 0, { lid: true });
    trio.color = [0.86, 0.87, 0.88];
    for (let z = -TALL; z < 0.1; z += TALL / 14) trio.prism(hex(c, 24.9), z - 0.35, z + 0.35, { lid: true });
    trio.color = [0.30, 0.31, 0.32];
    trio.prism(hex(c, 9), 0, 5, { lid: true });
    trio.color = [0.5, 0.5, 0.5];
    trio.lathe([[0, -TALL - 9], [10, -TALL - 4], [18, -TALL]], [...c, 0], 10);
  });
  trio.color = [0.40, 0.42, 0.44];
  trio.lathe([[9, -TALL - 6], [9, 1], [16, 1.5], [9, 7], [4, 10]], [0, 0, 0], 12);
  const trioStuff = stuff({ key: "trio", rough: 0.08, window: [3.9, 4, 2.9, 2.2], lit: 0.5, lamp: LAMPS });
  const trioMesh = new T.InstancedMesh(trio.geometry(), trioStuff, clusters.length);
  clusters.forEach((c, i) => trioMesh.setColorAt(i, new T.Color().setRGB(...shade(c.tint, rnd(0.9, 1.1)))));
  const rod = new Builder();
  rod.color = [0.34, 0.36, 0.38];
  rod.tube([[0, 0, 0], [1, 0, 0]], 1, 6);
  const rods = [];
  clusters.forEach((c, i) => {
    const p = joints[c.n];
    rods.push({ c: i, from: c.n, neck: true, wide: 4.5 });
    for (const [di, dj] of [[0, 0], [1, 0], [0, 1], [1, 1]]) rods.push({ c: i, from: J(p.k - 1, p.i + di, p.j + dj), wide: 0.8 });
  });
  const rodMesh = new T.InstancedMesh(rod.geometry(), stuff({ key: "rod", rough: 0.1 }), rods.length);
  for (const m of [strutMesh, ballMesh, pierMesh, bagMesh, trioMesh, rodMesh]) { m.frustumCulled = false; m.castShadow = m.receiveShadow = true; }
  rodMesh.castShadow = false;
  struts.forEach((_, i) => strutMesh.setColorAt(i, new T.Color().setRGB(rnd(), rnd(), rnd())));

  // the great dishes under the third layer
  const PARKS = [];
  for (let i = 1; i < 5; i++) for (let j = 1; j < 5; j++) PARKS.push(J(3, i, j));
  const VIEW = J(3, 1, 3); // the one to visit
  const dish = new Builder();
  dish.color = [0.52, 0.54, 0.55];
  dish.lathe([[0, -62], [22, -59], [56, -48], [79, -40], [81, -38.6], [81, -37.2], [79.4, -37.2], [79.4, -38]], [0, 0, 0], 48);
  dish.color = [0.115, 0.15, 0.055];
  dish.lathe([[79.4, -38], [46, -32.9], [20, -29]], [0, 0, 0], 48);
  dish.color = [0.42, 0.40, 0.35];
  dish.lathe([[20, -29], [0, -26]], [0, 0, 0], 32);
  dish.color = [0.30, 0.31, 0.32];
  for (let i = 0; i < 6; i++) { const a = (TAU * i) / 6; dish.tube([[70 * Math.cos(a), 70 * Math.sin(a), -38], [19 * Math.cos(a), 19 * Math.sin(a), 14]], 0.5, 5); }
  const parkStuff = stuff({
    key: "dish", rough: 0.12,
    color: /* glsl */ `if (N.z > 0.9 && c.g > c.r) { vec2 p = vLocal.xy; float d = length(p), a = atan(p.y, p.x); float n = fbm(p * 0.09 + 3.0); c = mix(vec3(0.085, 0.125, 0.04), vec3(0.16, 0.18, 0.07), n) * (0.85 + 0.3 * vnoise(p * 2.1));
        float walk = min(abs(d - 73.0), abs(d - 48.0 - 3.0 * sin(a * 5.0))); walk = min(walk, abs(fract(a / 0.7854 + 0.05 * sin(d * 0.1)) - 0.5) * 0.7854 * d); float w_ = d > 71.0 ? 2.4 : 1.6; c = mix(vec3(0.40, 0.37, 0.31) * (0.9 + 0.2 * vnoise(p * 1.7)), c, ss(w_ - 0.05, w_ + 0.05 + px, walk)); }`,
  });
  const dishes = new T.InstancedMesh(dish.geometry(), parkStuff, 16);
  const onDish = (d) => (d > 20 ? -29 - ((d - 20) * 9) / 59.4 : -26 - (d * 3) / 20);
  const spotOn = (q) => { for (;;) { const [a, d] = [q(0, TAU), q(24, 69)]; const way = Math.abs((((a / 0.7854 + 0.05 * Math.sin(d * 0.1)) % 1) + 1) % 1 - 0.5) * 0.7854 * d; if (way > 3.4 && Math.abs(d - 48 - 3 * Math.sin(a * 5)) > 3.4) return [d * Math.cos(a), d * Math.sin(a), onDish(d)]; } };
  const wood = new Builder();
  const LEAFS = [[0.10, 0.145, 0.045], [0.14, 0.17, 0.06], [0.42, 0.20, 0.22], [0.08, 0.115, 0.05]];
  for (let i = 0; i < 70; i++) { const [x, y, z] = spotOn(rnd); const h = rnd(6, 12); wood.color = shade(LEAFS[Math.floor(rnd() * 4)], rnd(0.8, 1.2)); wood.lathe([[0, 0.22], [0.36, 0.46], [0.33, 0.74], [0, 1]].map(([a, b]) => [a * h, b * h]), [x, y, z], 6); }
  const woods = new T.InstancedMesh(wood.geometry(), stuff({ key: "woods", rough: 0.5, grain: 2 }), 16);
  for (const m of [dishes, woods]) { m.frustumCulled = false; m.castShadow = m.receiveShadow = true; }
  const frame = place(strutMesh, ballMesh, pierMesh, bagMesh, trioMesh, rodMesh, dishes, woods);

  // --- where everything is: `built` counts layers up, and `quake` moves the ground --------------------------------------------------------------------

  const m4 = new T.Matrix4();
  const put = (mesh, i, [x, y, z], [ax, ay, az], [bx, by, bz], [cx, cy, cz]) => mesh.setMatrixAt(i, m4.set(ax, bx, cx, x, ay, by, cy, y, az, bz, cz, z, 0, 0, 0, 1));
  const NIL = [0, 0, 0];
  const none = (mesh, i) => put(mesh, i, NIL, NIL, NIL, NIL);
  const along = (mesh, i, a, b, grow, wide = 1) => {
    const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
    const n = Math.hypot(...d) || 1;
    const x = d.map((v) => v / n);
    const y = unit([-x[1], x[0], 0].some(Boolean) ? [-x[1], x[0], 0] : [0, 1, 0]);
    const z = cross(x, y);
    put(mesh, i, grow.from(a, d), x.map((v) => v * grow.k(n)), y.map((v) => v * wide), z.map((v) => v * wide));
  };
  const middle = { from: (a, d) => a.map((v, i) => v + d[i] / 2), k: (n) => (n - 2 * cut) / (L - 2 * cut) };
  const whole = { from: (a) => a, k: (n) => n };
  const G = (t, w = 6.4) => { const e = smooth(0.6, 1.8, t) * smooth(9.6, 7.2, t); return [9.5 * e * (Math.sin(t * w) + 0.4 * Math.sin(t * w * 1.7 + 1)), 4 * e * Math.sin(t * w * 0.83 + 2)]; };
  let was = "";
  function pose(built, quake, hero) {
    const now = `${built.toFixed(3)},${quake.toFixed(3)},${hero}`;
    if (now === was) return false;
    was = now;
    const part = (k) => (k ? Math.min(Math.max(built - k + 1, 0), 1) : 1);
    const up = (k) => (k ? smooth(0.12, 0.8, part(k)) : 1);
    for (const p of joints) {
      const z = p.k ? p.at[2] - rise * (1 - up(p.k)) + 14 * (1 - up(p.k)) : p.at[2];
      const [gx, gy] = quake > 0 ? G(quake - p.at[2] / 2600).map((v) => v * (1 + p.at[2] / 2600)) : [0, 0];
      p.now = [p.at[0] + gx, p.at[1] + gy, z];
      p.size = part(p.k) > 0.03 ? smooth(0.03, 0.12, part(p.k)) : 0;
    }
    joints.forEach((p, i) => { const s = p.k && !(hero && i === HERO.b) ? p.size : 0; put(ballMesh, i, p.now, [s, 0, 0], [0, s, 0], [0, 0, s]); });
    joints.slice(0, 81).forEach((p, i) => put(pierMesh, i, [p.now[0], p.now[1], 0], [1, 0, 0], [0, 1, 0], [0, 0, 1]));
    struts.forEach((s, i) => { const [a, b] = [joints[s.a], joints[s.b]]; if (a.size * b.size < 0.99 || (hero && s.a === HERO.a && s.b === HERO.b)) none(strutMesh, i); else along(strutMesh, i, a.now, b.now, middle); });
    bags.forEach((p, i) => {
      const a = part(p.k);
      const flat = part(p.k + 1);
      const fill = built < 90 ? smooth(0.06, 0.4, a) * (1 - smooth(0.05, 0.6, p.k === N ? smooth(N, N + 0.5, built) : flat)) : 0;
      if (fill < 0.01) return none(bagMesh, i);
      const foot = LIFT + (p.k - 1) * rise + 6;
      return put(bagMesh, i, [p.now[0], p.now[1], foot], [118 * Math.sqrt(fill), 0, 0], [0, 118 * Math.sqrt(fill), 0], [0, 0, Math.max(joints[p.n].now[2] - R - foot, 6) * fill]);
    });
    const hang = clusters.map((c, i) => {
      const p = joints[c.n];
      const g = built > 90 ? 1 : smooth(c.k + 1.25, c.k + 2.1, built);
      // the tower keeps nearly still while its joint is thrown about
      const top = [p.at[0] + 0.12 * (p.now[0] - p.at[0]), p.at[1] + 0.12 * (p.now[1] - p.at[1]), p.now[2] - 32];
      if (g < 0.01) none(trioMesh, i);
      else put(trioMesh, i, top, [1, 0, 0], [0, 1, 0], [0, 0, (g * c.long) / TALL]);
      return { g, top, foot: [top[0], top[1], top[2] - g * c.long - 6] };
    });
    rods.forEach((q, i) => {
      const h = hang[q.c];
      const a = joints[q.from].now;
      if (h.g < 0.99) none(rodMesh, i);
      else if (q.neck) along(rodMesh, i, [a[0], a[1], a[2] - R + 1], [h.top[0], h.top[1], h.top[2] + 6], whole, q.wide);
      else { const d = unit(h.foot.map((v, k) => v - a[k])); along(rodMesh, i, a.map((v, k) => v + d[k] * (R - 1)), h.foot, whole, q.wide); }
    });
    PARKS.forEach((n, i) => { const p = joints[n].now; const g = built > 90 ? 1 : smooth(4.3, 5, built); for (const m of [dishes, woods]) { if (g < 0.01 || (m === woods && hero === 2 && n === VIEW)) none(m, i); else put(m, i, [p[0], p[1], p[2]], [g, 0, 0], [0, g, 0], [0, 0, 1]); } });
    for (const m of [ballMesh, pierMesh, strutMesh, bagMesh, trioMesh, rodMesh, dishes, woods]) m.instanceMatrix.needsUpdate = true;
    return true;
  }
  pose(99, 0, 0);

  // --- the Great Pyramid, for size ---------------------------------------------------------------------------------------------------------------------------

  const giza = new Builder();
  giza.color = [0.50, 0.41, 0.28];
  const g0 = node(1, 0, 0);
  for (let i = 0; i < 46; i++) { const q = (k) => 115.2 * (1 - k / 46); giza.box([0, 0, i * 3.02], [2 * q(i), 2 * q(i), 3.02]); }
  giza.color = [0.46, 0.40, 0.30];
  giza.box([0, 0, -14], [252, 252, 14]);
  const old = place(giza.mesh(stuff({ key: "giza", rough: 0.3, course: [3.4, 1.0, 0.4], grain: 0.2 })));

  // --- inside a strut ----------------------------------------------------------------------------------------------------------------------------------------------

  const S = joints[HERO.b].at; // the station
  const pipe = new Builder();
  const METAL = [0.46, 0.48, 0.50];
  const [y0, y1] = [-edge + 20, -20]; // from the station, along y
  pipe.color = METAL;
  for (let y = y0; y <= y1 + 0.1; y += 8.8) pipe.tube(Array.from({ length: 20 }, (_, i) => { const a = (TAU * i) / 20; return [(r - 0.2) * Math.cos(a), y, (r - 0.2) * Math.sin(a)]; }), 0.24, 5, true);
  pipe.color = [0.10, 0.11, 0.12]; // the carbon
  for (const way of [-1, 1]) for (let h = 0; h < 5; h++) pipe.tube(Array.from({ length: Math.round((y1 - y0) / 1.1) + 1 }, (_, i) => { const y = y0 + i * 1.1; const a = (TAU * h) / 5 + (way * (y - y0)) / r; return [r * Math.cos(a), y, r * Math.sin(a)]; }), 0.22, 5);
  const GUIDE = 3.1;
  for (let y = y0 - 6; y < y1 + 5; y += 9.4) {
    const n = 9.3;
    pipe.color = [0.27, 0.28, 0.29];
    pipe.box([0, y + n / 2, -4.6], [10.4, n, 0.3]);
    pipe.color = [0.50, 0.50, 0.48];
    pipe.box([0, y + n / 2, -4.3], [1.5, n, 0.5]);
    for (const s of [-1, 1]) { pipe.color = [0.62, 0.63, 0.62]; pipe.box([s * GUIDE, y + n / 2, -4.3], [0.7, n, 0.45]); }
  }
  const strip = new Builder();
  strip.color = [1, 1, 1];
  for (let y = y0; y < y1; y += 8.8) for (const s of [-1, 1]) strip.box([s * 2.2, y + 4.4, 6.1], [0.35, 5.2, 0.1]);
  // a pod: aux.z -1 keeps windows off
  const pod = new Builder();
  const oval = (k, z0) => Array.from({ length: 16 }, (_, i) => { const a = (TAU * i) / 16; const [c, s] = [Math.cos(a), Math.sin(a)]; return [k * 1.65 * Math.sign(c) * Math.abs(c) ** 0.7, z0 + k * 1.75 * Math.sign(s) * Math.abs(s) ** 0.7]; });
  const bodies = [[-7.2, 0.35], [-6.9, 0.7], [-6, 0.93], [-5, 1], [5, 1], [6, 0.93], [6.9, 0.7], [7.2, 0.35]];
  for (let i = 0; i + 1 < bodies.length; i++) { const [[a, k], [b, q]] = [bodies[i], bodies[i + 1]]; const [p0, p1] = [oval(k, -0.1), oval(q, -0.1)]; for (let j = 0; j < 16; j++) { const m = (j + 1) % 16; const mid = (p0[j][1] + p0[m][1]) / 2; pod.color = mid > -0.4 && mid < 1.15 && Math.abs(p0[j][0]) + Math.abs(p0[m][0]) > 2 ? [0.05, 0.065, 0.08] : [0.80, 0.80, 0.78]; pod.quad([p0[m][0], a, p0[m][1]], [p0[j][0], a, p0[j][1]], [p1[j][0], b, p1[j][1]], [p1[m][0], b, p1[m][1]]); } }
  for (const e of [-1, 1]) { pod.color = [0.05, 0.065, 0.08]; const o = oval(0.35, -0.1).map(([x, z]) => [x, e * 7.2, z]); pod.flat(o.map(([x, , z]) => [x, z]), [], ([x, z]) => [x, e * 7.2, z], [0, e, 0]); }
  pod.color = [0.05, 0.36, 0.42];
  for (const s of [-1, 1]) pod.box([s * 1.66, 0, -1.05], [0.05, 11, 0.32]);
  const podStuff = stuff({ key: "pod", rough: 0, gloss: 0.12, side: T.DoubleSide, light: "" });
  const pods = Array.from({ length: 5 }, () => { const m = pod.mesh(podStuff); return m; });
  const ride = place(pipe.mesh(stuff({ key: "pipe", rough: 0.06 })), strip.mesh(beacon([1.5, 1.5, 1.4], { night: 1, day: 0.75 }), { cast: false }), ...pods);
  ride.position.set(...S);

  // --- a station -----------------------------------------------------------------------------------------------------------------------------------------------------------

  const DECK = -3.05;
  const inside_ = new Builder();
  const slice_ = (c, z, thick, tone, side) => { // the part of a disc beyond x = c
    const rad = Math.sqrt((R - 0.6) ** 2 - z * z);
    const a = Math.acos(c / rad);
    const pts = Array.from({ length: 25 }, (_, i) => { const q = -a + (2 * a * i) / 24; return [side * rad * Math.cos(q), rad * Math.sin(q)]; });
    inside_.color = tone;
    inside_.prism(side > 0 ? pts : pts.reverse(), z - thick, z, { lid: true });
  };
  for (const s of [-1, 1]) slice_(5.3, DECK, 1.6, [0.52, 0.50, 0.46], s);
  inside_.color = [0.25, 0.26, 0.27];
  inside_.box([0, 0, -4.9], [10.6, 48, 0.3]);
  for (const s of [-1, 1]) { inside_.color = [0.62, 0.63, 0.62]; inside_.box([s * GUIDE, 0, -4.6], [0.7, 47, 0.45]); inside_.color = [0.72, 0.60, 0.12]; inside_.box([s * 5.75, 0, DECK], [0.4, 42, 0.02]); }
  const ring = (r0, r1, z, thick, tone) => { inside_.color = tone; inside_.lathe([[r1, z], [r0, z]], [0, 0, 0], 48); inside_.lathe([[r0, z - thick], [r1, z - thick]], [0, 0, 0], 48); inside_.lathe([[r1, z - thick], [r1, z]], [0, 0, 0], 48); inside_.lathe([[r0, z], [r0, z - thick]], [0, 0, 0], 48); };
  ring(16.5, 23.4, 5.2, 0.5, [0.56, 0.55, 0.52]);
  inside_.color = [0.70, 0.71, 0.71];
  for (const [d, z] of [[16.6, 6.25]]) inside_.tube(Array.from({ length: 48 }, (_, i) => [d * Math.cos((TAU * i) / 48), d * Math.sin((TAU * i) / 48), z]), 0.05, 5, true);
  for (let i = 0; i < 96; i++) { const a = (TAU * i) / 96; inside_.beam([16.6 * Math.cos(a), 16.6 * Math.sin(a), 5.2], [16.6 * Math.cos(a), 16.6 * Math.sin(a), 6.25], 0.05, 0.05); }
  for (let i = 0; i < 12; i++) { const a = (TAU * (i + 0.5)) / 12; if (Math.abs(16.9 * Math.cos(a)) < 7) continue; inside_.color = [0.60, 0.61, 0.62]; inside_.tube([[16.9 * Math.cos(a), 16.9 * Math.sin(a), DECK], [16.9 * Math.cos(a), 16.9 * Math.sin(a), 4.8]], 0.28, 10); }
  // escalators, one on each platform
  for (const s of [-1, 1]) {
    const [p, q] = [[s * 10.4, -s * 9.5, DECK], [s * 14.2, s * 5.8, 5.2]];
    inside_.color = [0.34, 0.35, 0.36];
    inside_.beam([p[0], p[1], p[2] - 0.2], [q[0], q[1], q[2] - 0.2], 2, 0.5);
    inside_.color = [0.10, 0.10, 0.11];
    for (const e of [-1, 1]) inside_.beam([p[0] + e * 1.05, p[1], p[2] + 0.75], [q[0] + e * 1.05, q[1], q[2] + 0.75], 0.14, 0.12);
    inside_.color = [0.55, 0.66, 0.70];
    for (const e of [-1, 1]) inside_.beam([p[0] + e * 1.05, p[1], p[2] + 0.35], [q[0] + e * 1.05, q[1], q[2] + 0.35], 0.05, 0.7);
  }
  // seats, planters, kiosks and boards
  const greens = [];
  for (const s of [-1, 1]) for (const y of [-14, -4, 6, 15]) { if (s * 10.4 * 0 + Math.hypot(8.2, y) > 20) continue; inside_.color = [0.40, 0.40, 0.38]; inside_.lathe([[0.7, 0], [1, 0.75], [0.85, 0.75], [0.8, 0.6], [0, 0.6]], [s * 8.2, y, DECK], 14); greens.push([s * 8.2, y, rnd(2.6, 3.6), DECK + 0.5]); inside_.color = [0.45, 0.30, 0.16]; inside_.box([s * 7.6, y + 4.4, DECK + 0.38], [0.6, 3, 0.1]); inside_.color = [0.35, 0.36, 0.37]; for (const e of [-1, 1]) inside_.box([s * 7.6, y + 4.4 + e, DECK], [0.4, 0.1, 0.38]); }
  for (const [x, y, c] of [[17.5, -7, [0.55, 0.12, 0.06]], [-17.5, 8, [0.05, 0.30, 0.34]], [17, 9.5, [0.52, 0.42, 0.12]]]) { inside_.color = [0.60, 0.59, 0.56]; inside_.box([x, y, DECK], [3, 4.4, 2.7]); inside_.color = c; inside_.box([x, y, DECK + 2.3], [3.5, 5, 0.55]); }
  const signs = new Builder(); // a map of the lines on a hanging board
  for (const s of [-1, 1]) for (const y of [-9, 9]) { inside_.color = [0.09, 0.10, 0.11]; inside_.box([s * 7.4, y, DECK + 3.3], [0.16, 5.4, 1.1]); inside_.beam([s * 7.4, y, DECK + 4.4], [s * 7.4, y, 9], 0.06, 0.06); for (const e of [-1, 1]) { signs.color = [0.12, 0.85, 1.0]; signs.box([s * 7.4 + e * 0.1, y, DECK + 3.8], [0.02, 4.4, 0.1]); signs.color = [1.2, 1.15, 1.0]; for (let i = -3; i < 4; i++) signs.box([s * 7.4 + e * 0.11, y + i * 0.68, DECK + 3.74], [0.02, 0.2, 0.22]); signs.color = [1.3, 0.35, 0.08]; signs.box([s * 7.4 + e * 0.12, y + 0.68, DECK + 3.7], [0.02, 0.3, 0.3]); } }
  // the shell: an icosahedron divided, with collars where the struts come in
  const doors = [[0, 1, 0], [0, -1, 0], [1, 0, 0], ...[-1, 1].flatMap((y) => [[-edge / 2, (y * edge) / 2, -rise], [edge / 2, (y * edge) / 2, -rise], [edge / 2, (y * edge) / 2, rise]])].map(unit);
  const ico = new T.EdgesGeometry(new T.IcosahedronGeometry(R - 0.1, 4), 0.1).attributes.position;
  const shell = new Builder();
  shell.color = [0.58, 0.60, 0.61];
  for (let i = 0; i < ico.count; i += 2) { const [p, q] = [i, i + 1].map((k) => [ico.getX(k), ico.getY(k), ico.getZ(k)]); const m = unit([p[0] + q[0], p[1] + q[1], p[2] + q[2]]); if (doors.some((d) => d[0] * m[0] + d[1] * m[1] + d[2] * m[2] > 0.958)) continue; shell.beam(p, q, 0.13, 0.26, m, false); }
  for (const d of doors) {
    const s = unit(cross(d, Math.abs(d[2]) < 0.9 ? [0, 0, 1] : [1, 0, 0]));
    const u = cross(d, s);
    const loop = (rad, out) => Array.from({ length: 24 }, (_, i) => { const a = (TAU * i) / 24; return d.map((v, k) => v * out + rad * (s[k] * Math.cos(a) + u[k] * Math.sin(a))); });
    shell.color = [0.50, 0.52, 0.53];
    shell.tube(loop(r + 0.1, 24.2), 0.45, 6, true);
    if (Math.abs(d[2]) > 0.1) { shell.color = [0.12, 0.13, 0.14]; const [a, b] = [loop(r - 0.3, 23.6), loop(r - 0.3, 30)]; a.forEach((p, i) => { const j = (i + 1) % 24; shell.quad(p, a[j], b[j], b[i]); shell.quad(a[j], p, b[i], b[j]); }); }
  }
  const glass = new T.Mesh(new T.SphereGeometry(R, 48, 32), shader({ transparent: true, depthWrite: false, side: T.DoubleSide, vertexShader: "varying vec3 vWorld, vN; void main(){ vN = normal; vec4 w = modelMatrix * vec4(position, 1.0); vWorld = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }", fragmentShader: "varying vec3 vWorld, vN; void main(){ vec3 look = normalize(vWorld - cameraPosition); vec3 n = normalize(vN); float f = pow(1.0 - abs(dot(look, n)), 4.0); vec3 q = reflect(look, n); q.z = abs(q.z); gl_FragColor = vec4(skyAt(q), 0.05 + 0.5 * f); }" }));
  glass.renderOrder = 4;
  const platform = (q) => { const x = q(6.5, 22) * (q() < 0.5 ? -1 : 1); const y = q(-20, 20); if (Math.hypot(x, y) > 22.6 || [[17.5, -7], [-17.5, 8], [17, 9.5]].some(([a, b]) => Math.hypot(a - x, b - y) < 3.6) || (Math.abs(Math.abs(x) - 12.3) < 3.4 && Math.abs(y) < 11)) return null; return [x, y, DECK]; };
  const gallery = (q) => { const a = q(0, TAU); const d = q(17.4, 22.4); return [d * Math.cos(a), d * Math.sin(a), 5.2]; };
  const crowd = group(strollers(110, platform, { seed: 5, tones: [...DRESS.dark, ...DRESS.bright], stride: 5, still: 0.5, z: DECK }), strollers(46, gallery, { seed: 6, tones: DRESS.bright, stride: 2, still: 0.6, z: 5.2 }), flock(person(), stuff({ key: "rider", rough: 0.1 }), [-1, 1].flatMap((s) => Array.from({ length: 7 }, (_, i) => { const k = (i + 0.6) / 7.4; return [s * (10.4 + 3.8 * k), -s * 9.5 + s * 15.3 * k, DECK + 8.25 * k, s > 0 ? 1.3 : -1.8]; })), () => shade(DRESS.bright[Math.floor(rnd() * 8)], 1)));
  const hall = place(inside_.mesh(stuff({ key: "hall", rough: 0.06 })), shell.mesh(stuff({ key: "shell", rough: 0.04 })), signs.mesh(glows(1.4, 1), { cast: false }), glass, trees(greens, { seed: 3, fine: true }), crowd);
  hall.position.set(...S);

  // --- a park in the air ----------------------------------------------------------------------------------------------------------------------------------------------------------

  const V = joints[VIEW].at;
  const lawnTrees = [];
  for (let i = 0; i < 74; i++) { const p = spotOn(rnd); if (p[0] < -52 && Math.abs(p[1]) < 42) continue; lawnTrees.push([p[0], p[1], rnd(6, 11), p[2]]); }
  const rail = new Builder();
  rail.color = [0.62, 0.63, 0.63];
  for (const z of [-36.9, -36.35]) rail.tube(Array.from({ length: 72 }, (_, i) => [78.9 * Math.cos((TAU * i) / 72), 78.9 * Math.sin((TAU * i) / 72), z]), 0.045, 5, true);
  for (let i = 0; i < 216; i++) { const a = (TAU * i) / 216; rail.beam([78.9 * Math.cos(a), 78.9 * Math.sin(a), -38], [78.9 * Math.cos(a), 78.9 * Math.sin(a), -36.3], 0.05, 0.05); }
  rail.color = [0.42, 0.29, 0.17];
  for (let i = 0; i < 40; i++) { const a = (TAU * i) / 40 + 0.05; rail.box([69.6 * Math.cos(a), 69.6 * Math.sin(a), onDish(69.6) + 0.42], [0.5, 2.2, 0.1], a); rail.box([69.8 * Math.cos(a), 69.8 * Math.sin(a), onDish(69.8)], [0.3, 1.7, 0.42], a); }
  const walk = (q) => { const d = q() < 0.7 ? q(71, 75.6) : q(24, 70); const a = q(0, TAU); return [d * Math.cos(a), d * Math.sin(a), onDish(d)]; };
  const pink = [[0.66, 0.36, 0.33], [0.72, 0.46, 0.42], [0.12, 0.15, 0.05], [0.15, 0.175, 0.06]];
  const park = place(trees(lawnTrees, { seed: 21, fine: true, tones: pink }), rail.mesh(stuff({ key: "rail", rough: 0.1 })), strollers(150, walk, { seed: 12, tones: DRESS.bright, stride: 3, still: 0.55 }));
  park.position.set(...V);

  // --- a tower that stands on the ground ---------------------------------------------------------------------------------------------------------------------------------------

  const floor = new Builder();
  floor.color = [0.66, 0.60, 0.50];
  floor.box([0, 0, 0], [26, 30, 4.02]);
  floor.color = [0.40, 0.37, 0.32];
  floor.box([0, 0, -0.2], [27.4, 31.4, 0.5]);
  const FLOORS = 42;
  const stack = new T.InstancedMesh(floor.geometry(), stuff({ key: "stack", rough: 0.08, window: [3.75, 4, 2.6, 2.1], lit: 0.3 }), FLOORS);
  const quay = new Builder();
  quay.color = [0.40, 0.40, 0.385];
  quay.box([0, 0, -14], [120, 150, 20]);
  const quayMesh = quay.mesh(stuff({ key: "quay", rough: 0.3, grain: 0.1 }));
  stack.frustumCulled = false; stack.castShadow = stack.receiveShadow = true;
  const STAND = [-1640, -430];
  const standing = place(stack, quayMesh, trees(Array.from({ length: 26 }, (_, i) => [STAND[0] + (i % 2 ? 48 : -48), STAND[1] - 66 + i * 5.2, rnd(6, 9), 6]), { seed: 8 }));
  const sway = (t) => {
    const [gx, gy] = G(t);
    quayMesh.position.set(STAND[0] + gx, STAND[1] + gy, 0);
    const e = smooth(1, 4.5, t) * smooth(11, 7.6, t);
    for (let i = 0; i < FLOORS; i++) { const h = i / FLOORS; const s = 23 * e * h ** 1.5 * Math.sin(t * 6.4 - 1.2) + 7 * e * Math.sin(h * 4.2) * Math.sin(t * 11); put(stack, i, [STAND[0] + gx + s, STAND[1] + gy + 0.35 * s, 6 + i * 4], [1, 0, 0], [0, 1, 0], [0, 0, 1]); }
    stack.instanceMatrix.needsUpdate = true;
  };
  sway(0);

  // --- a street where land is dear --------------------------------------------------------------------------------------------------------------------------------------------------

  const turn = Math.atan2(-LANE[1], -LANE[0]); // the lane points at the pyramid
  const lane = new T.Group();
  lane.position.set(LANE[0], LANE[1], 3.2);
  lane.rotation.z = turn;
  const homes = new Builder();
  const PAINTS = [[0.52, 0.48, 0.40], [0.46, 0.40, 0.32], [0.58, 0.56, 0.50], [0.36, 0.33, 0.30], [0.50, 0.50, 0.48], [0.44, 0.34, 0.25]];
  const TILES = [[0.13, 0.15, 0.20], [0.16, 0.16, 0.17], [0.22, 0.13, 0.10], [0.11, 0.17, 0.17]];
  const rows = [];
  const flats = [];
  for (let j = -9; j < 10; j++) for (let i = -4; i < 34; i++) {
    if (i % 8 === 7) continue; // a cross lane
    const y = j === 0 ? null : (j > 0 ? 1 : -1) * (2.9 + 4.2 + (Math.abs(j) - 1) * 9.6 + (Math.abs(j) > 2 ? 3 : 0) + (Math.abs(j) > 5 ? 3.4 : 0));
    if (y === null) continue;
    const x = i * 7.4 - 12;
    const front = Math.abs(j) === 1;
    const p = rnd();
    if (p < 0.13 && !(front && i < 1)) flats.push([x, y, rnd(6.2, 6.8), rnd(7, 8), front && i > 2 && i < 12 ? rnd(14, 22) : rnd(11, 25)]);
    else rows.push([x, y, 0, Math.PI / 2 + rnd(-0.02, 0.02), rnd(7.6, 8.6), rnd(6.1, 6.8), rnd(5.2, 6.4), shade(PAINTS[Math.floor(rnd() * 6)], rnd(0.8, 1.1)), TILES[Math.floor(rnd() * 4)]]);
  }
  houses(homes, rows, { pitch: 0.62, chimney: null });
  for (const [x, y, w, d, h] of flats) { homes.color = shade(PAINTS[Math.floor(rnd() * 6)], rnd(0.9, 1.15)); homes.box([x, y, 0], [w, d, h]); }
  const bits = new Builder(); // what fills a lane: poles, wires, pots, machines, awnings
  const shining = new Builder();
  for (const [x, y, w, d, h] of flats) { bits.color = [0.32, 0.33, 0.34]; bits.box([x, y, h], [w * 0.4, d * 0.4, 2.4]); bits.color = [0.42, 0.42, 0.40]; bits.lathe([[1.1, 0], [1.1, 2], [0, 2.3]], [x + w * 0.2, y - d * 0.36, h], 10); }
  for (let i = 0; i < 12; i++) {
    const x = -14 + i * 21; const s = i % 2 ? 1 : -1; const y = s * 2.55;
    bits.color = [0.40, 0.39, 0.37]; bits.lathe([[0.17, 0], [0.12, 10.6], [0, 10.6]], [x, y, 0], 8);
    bits.color = [0.30, 0.31, 0.31]; bits.box([x, y, 9.6], [0.12, 2.2, 0.12]); bits.box([x, y, 8.6], [0.12, 1.6, 0.12]); bits.lathe([[0.34, 0], [0.34, 1.1], [0, 1.2]], [x + 0.45, y, 7.3], 9);
    bits.color = [0.04, 0.04, 0.045];
    const next = -s * 2.55;
    for (const [o, z] of [[-0.9, 9.75], [0, 9.75], [0.9, 9.75], [-0.6, 8.7], [0.6, 8.7], [0, 6.9]]) bits.tube(Array.from({ length: 9 }, (_, k) => { const q = k / 8; return [x + 21 * q, y + o + (next - y) * q, z - 2.2 * q * (1 - q)]; }), 0.022, 3);
    if (i < 9) for (const [dx, dy] of [[4, -s * 1.9], [9, s * 3.6], [-5, s * 3.4]]) bits.tube(Array.from({ length: 6 }, (_, k) => { const q = k / 5; return [x + dx * q, y + dy * q, 8.6 - 3.2 * q - 1.2 * q * (1 - q)]; }), 0.018, 3);
    bits.color = [0.35, 0.36, 0.36]; bits.beam([x, y, 5.6], [x, y - s * 1.1, 5.8], 0.07, 0.07);
    shining.color = [2.6, 2.3, 1.7]; shining.lathe([[0.2, -0.1], [0.24, 0.05], [0, 0.12]], [x, y - s * 1.1, 5.7], 8);
  }
  for (let i = 0; i < 150; i++) { const x = rnd(-16, 200); const s = rnd() < 0.5 ? -1 : 1; const [h, w] = [rnd(0.25, 0.6), rnd(0.12, 0.24)]; bits.color = shade([0.34, 0.17, 0.09], rnd(0.7, 1.2)); bits.lathe([[w * 0.8, 0], [w, 0.28], [0, 0.28]], [x, s * 2.6, 0], 7); bits.color = shade([0.09, 0.15, 0.05], rnd(0.7, 1.3)); bits.lathe([[0, 0.22], [w * 1.5, 0.28 + h * 0.4], [w, 0.28 + h * 0.8], [0, 0.3 + h]], [x, s * 2.6, 0], 7); }
  for (const [x, s, c] of [[6, 1, [0.55, 0.06, 0.04]], [7.2, 1, [0.62, 0.62, 0.60]], [34, -1, [0.06, 0.18, 0.42]], [58, 1, [0.62, 0.62, 0.60]]]) { bits.color = c; bits.box([x, s * 2.55, 0], [1.05, 0.7, 1.9]); shining.color = [1.7, 1.85, 2.0]; shining.box([x, s * 2.19, 0.95], [0.86, 0.02, 0.75]); for (let k = 0; k < 6; k++) { shining.color = [[2, 0.4, 0.2], [0.4, 1.6, 0.6], [1.9, 1.5, 0.3], [0.3, 0.7, 2]][k % 4]; shining.box([x - 0.33 + k * 0.13, s * 2.17, 1.15], [0.07, 0.02, 0.2]); } }
  for (let i = 0; i < 60; i++) { const x = rnd(-14, 190); const s = rnd() < 0.5 ? -1 : 1; bits.color = [0.55, 0.55, 0.53]; bits.box([x, s * 2.75, rnd(2.8, 4.6)], [0.85, 0.34, 0.62]); }
  for (let i = 0; i < 16; i++) { const x = -8 + i * 11.3; const s = i % 3 ? 1 : -1; bits.color = [[0.40, 0.08, 0.05], [0.10, 0.17, 0.32], [0.46, 0.42, 0.32], [0.10, 0.23, 0.14]][i % 4]; const q = [[x - 1.6, s * 2.9, 2.75], [x + 1.6, s * 2.9, 2.75], [x + 1.6, s * 1.9, 2.4], [x - 1.6, s * 1.9, 2.4]]; bits.quad(...q); bits.quad(...[...q].reverse()); bits.box([x, s * 1.9, 2.15], [3.2, 0.03, 0.26]); }
  // signs down the fronts of the narrow blocks: plain bars of light, no words
  const NEON = [[2.4, 0.25, 0.15], [0.2, 1.4, 2.2], [2.2, 1.6, 0.3], [0.3, 1.8, 0.7], [2.2, 0.5, 1.4]];
  for (const [x, y, w, d, h] of flats) if (Math.abs(y) < 9) { const s = Math.sign(y); bits.color = [0.10, 0.10, 0.11]; bits.box([x - w / 2 + 0.5, s * 2.55, 3], [0.22, 0.9, h - 5]); for (let z = 3.4; z < h - 2.8; z += 1.5) for (const e of [-1, 1]) { shining.color = NEON[Math.floor(rnd() * 5)]; shining.box([x - w / 2 + 0.5 + e * 0.12, s * 2.55, z], [0.02, 0.62, rnd(0.6, 1.1)]); } }
  const tar = ground({ key: "lane", land: ["flags"], size: 900, color: "c = vec3(0.115, 0.115, 0.12) * (0.85 + 0.3 * vnoise(vLane * 1.4)) * (1.0 - 0.25 * step(0.55, fbm(vLane * 0.35)));  c = mix(c, vec3(0.34, 0.33, 0.31), step(abs(abs(vLane.y) - 2.2), 0.05)); ", head: `\n#define vLane (mat2(${Math.cos(turn).toFixed(5)}, ${(-Math.sin(turn)).toFixed(5)}, ${Math.sin(turn).toFixed(5)}, ${Math.cos(turn).toFixed(5)}) * (w - vec2(${LANE[0].toFixed(1)}, ${LANE[1].toFixed(1)})))\n` });
  const back = (n, t0, t1) => Array.from({ length: n }, () => ({ from: [rnd(t0, t1), rnd(-1.6, 1.6), 0] }));
  const walkers = traffic(person(), [...back(8, 6, 40), ...back(12, 40, 170)].map((p, i) => ({ ...p, to: [p.from[0] + (i % 2 ? -30 : 30), p.from[1] + rnd(-0.4, 0.4), 0], speed: rnd(1, 1.4), phase: rnd(), back: true, tint: [...DRESS.dark, ...DRESS.bright][i % 13] })), { bob: 0.05 });
  lane.add(homes.mesh(stuff({ key: "homes", rough: 0.16, window: [2.5, 2.8, 1.35, 1.25, 0.2], lit: 0.55, lamp: LAMPS })), bits.mesh(stuff({ key: "bits", rough: 0.1 })), shining.mesh(glows(1.1, 0.7), { cast: false }), tar, walkers, traffic(car({ long: 3.4 }), [{ from: [96, 3, 0], to: [96, -40, 0], speed: 0, tint: [0.7, 0.7, 0.68] }]));
  const bulbs = [0, 1, 2, 3].map((i) => { const l = new T.PointLight(0xffd9a0, 0, 24, 1.6); l.position.set(-14 + i * 21, (i % 2 ? 1 : -1) * 1.4, 5.4); lane.add(l); return l; });
  // the rest of the neighbourhood, down to the water
  const near = [];
  for (let i = 0; i < 5200; i++) { const [u, v] = [rnd(-120, 700), rnd(-520, 520)]; if (Math.abs(v) < (u < 262 ? 98 : 8)) continue; const [x, y] = [LANE[0] + u * Math.cos(turn) - v * Math.sin(turn), LANE[1] + u * Math.sin(turn) + v * Math.cos(turn)]; if (dry(x, y)) near.push([u, v, 0, rnd() < 0.5 ? 0 : Math.PI / 2, rnd(8, 13), rnd() < 0.12 && Math.abs(v) > 40 + u * 0.13 ? rnd(12, 27) : rnd(5.5, 8.5)]); }
  lane.add(flock(cube.geometry(), stuff({ key: "near", window: [2.6, 2.8, 1.3, 1.2], lit: 0.5, rough: 0.2, lamp: LAMPS }), near, () => shade(PAINTS[Math.floor(rnd() * 6)], rnd(0.6, 1))));
  scene.add(lane);

  // --- the flight ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------

  const st = (x, y, z) => [S[0] + x, S[1] + y, S[2] + z];
  const pk = (x, y, z) => [V[0] + x, V[1] + y, V[2] + z];
  const ln = (u, v, z) => [LANE[0] + u * Math.cos(turn) - v * Math.sin(turn), LANE[1] + u * Math.sin(turn) + v * Math.cos(turn), 3.2 + z];
  const shots = [
    [
      [0, 6900, -900, 300, 0, -250, 860, 40],
      [6, 6500, 500, 430, 0, -250, 860, 40],
      [12, 5700, 1900, 640, 0, -200, 860, 41],
    ],
    [
      [12, -2750, -2350, 210, -900, -900, 330, 56],
      [18, -2280, -2050, 170, -1000, -1000, 220, 58],
      [24, -1980, -1900, 330, -700, -700, 560, 60],
    ],
    [
      [24, -3100, -3900, 760, 0, 0, 420, 50],
      [31, -2500, -4300, 1050, 0, 0, 700, 50],
      [38, -1800, -4900, 1500, 0, 0, 880, 50],
    ],
    [
      [38, ...st(-GUIDE, -edge + 30, -0.6), ...st(-GUIDE, -edge + 80, -0.5), 70],
      [43, ...st(-GUIDE, -190, -0.6), ...st(-GUIDE - 3, -140, -0.2), 72],
      [46.8, ...st(-GUIDE, -44, -0.6), ...st(-GUIDE + 1, 6, 0.4), 72],
      [49, ...st(-GUIDE, -16, -0.2), ...st(3, 26, 1.5), 72],
    ],
    [
      [49, ...st(17.6, -11.5, 7.4), ...st(-6, 4, -0.8), 68],
      [54, ...st(19.4, -2, 7.5), ...st(-8, 6, 0.4), 68],
      [58, ...st(18.6, 7.5, 7.6), ...st(-12, 2, 2.4), 66],
    ],
    [
      [58, -1440, -640, 300, -1050, -340, 400, 48],
      [63.5, -1370, -520, 420, -1050, -345, 425, 48],
      [69, -1270, -300, 545, -1040, -330, 440, 50],
    ],
    [
      [69, -1920, -790, 128, -1330, -330, 150, 50],
      [79, -1890, -830, 140, -1330, -330, 152, 50],
    ],
    [
      [79, ...pk(-74, -20, -31.5), ...pk(-96, 40, -34), 62],
      [84, ...pk(-71, 14, -31), ...pk(-78, 90, -36), 62],
      [90, ...pk(-112, 62, -8), ...pk(-20, 12, -30), 60],
    ],
    [
      [90, ...ln(-15, -0.5, 2.0), ...ln(60, 0, 8.2), 34],
      [94.5, ...ln(-9, 0.1, 2.8), ...ln(60, 0, 9.0), 32],
      [101, ...ln(-3, 0.2, 24), ...ln(400, 0, 48), 30],
    ],
    [
      [101, 4300, -5200, 900, 0, 0, 860, 40],
      [108, 5300, -4300, 760, -100, 0, 840, 42],
      [116, 6600, -3500, 620, -200, 100, 800, 44],
    ],
  ];

  return flight({
    f, scene, sky, shots, water,
    fill: { height: H.toLocaleString("en-US"), base: B.toLocaleString("en-US") },
    near: (t) => ((t >= 38 && t < 58) || (t >= 79 && t < 101) ? 0.3 : 12),
    orbit: { target: [0, 0, 820], radius: [900, 9000], start: [5200, -1.9, 0.12], low: 8, fov: 44 },
    hours: [[0, 8.4], [12, 9.2], [12.1, 9.4], [24, 10.2], [24.1, 8.2], [38, 16.4], [38.1, 15.4], [58, 16.1], [58.1, 15.2], [69, 15.9], [69.1, 14.2], [79, 14.4], [79.1, 9.6], [90, 10.4], [90.1, 18.15], [101, 18.5], [101.1, 18.4], [116, 20.6]],
    declination: 4,
    haze: [[0, 17000], [38, 19000], [58, 15000], [79, 15000], [79.1, 19000], [90, 19000], [90.1, 52000], [101, 52000], [101.1, 20000]],
    exposure: [[0, 1.12], [24, 1.12], [38, 1.15], [38.1, 1.35], [49, 1.3], [58, 1.3], [58.1, 1.15], [79, 1.15], [90, 1.15], [90.1, 1.6], [101, 1.9], [101.1, 1.6], [109, 2.0], [116, 2.1]],
    light: { tint: 1.3 },
    each({ t, free }) {
      const on = (a, b) => !free && t >= a && t < b;
      const built = on(24, 38) ? 0.02 + 8.7 * smooth(24.6, 37, t) * 0.5 + 8.7 * 0.5 * Math.min(Math.max((t - 24.6) / 12.4, 0), 1) : 99;
      const moved = pose(built > 8.71 ? 99 : built, on(69, 79) ? t - 69 : 0, on(38, 58) ? 1 : on(79, 90) ? 2 : 0);
      bagMesh.visible = on(24, 38);
      ride.visible = on(38, 58);
      hall.visible = on(38, 58);
      park.visible = on(79, 90);
      standing.visible = on(69, 79);
      lane.visible = on(90, 101);
      old.visible = on(12, 24);
      old.position.set(g0[0], g0[1], 3 - 160 * smooth(17, 13.2, t));
      frame.visible = ships.visible = around.visible = true;
      if (on(69, 79)) sway(t - 69);
      if (on(38, 58)) {
        // the pod ahead, one coming the other way, and those standing at the platforms
        const go = (m, x, y) => { m.position.set(x, y, -2.1); m.visible = true; };
        const cam = t < 49 ? shots[3].reduce((a, [q, , y], i, l) => (t >= q && i + 1 < l.length ? y - S[1] + ((l[i + 1][2] - y) * (t - q)) / (l[i + 1][0] - q) : a), -300) : -14;
        go(pods[0], GUIDE, -30 - 62 * ((t * 1.0) % 9 - 3));
        go(pods[1], GUIDE, -260 + 40 * ((t + 3) % 7 - 3));
        go(pods[2], -GUIDE, t < 49 ? Math.min(cam + 48 + 4 * (t - 38), 9) : 9 + 26 * Math.max(t - 52, 0) ** 1.7);
        go(pods[3], GUIDE, 9 - 26 * Math.max(t - 55, 0) ** 1.7);
        go(pods[4], -GUIDE, -30 + (t > 49 ? 0 : -900));
        pods[0].visible = t < 47 && pods[0].position.y < -30 && pods[0].position.y > -edge + 8;
        pods[1].visible = t < 47 && pods[1].position.y < -30 && pods[1].position.y > -edge + 8;
        pods[4].visible = false;
      }
      bulbs.forEach((l) => { l.intensity = on(90, 101) ? 34 * air.uNight.value : 0; });
      const night = on(101, 200) ? 1 - 0.86 * smooth(108.5, 116, t) : 1;
      trioStuff.userData.lit.value = 0.55 * night;
      strutStuff.userData.lit.value = ballStuff.userData.lit.value = night;
      water.material.uniforms.swell.value = on(69, 79) ? 0.9 : 0.6;
      air.uCloud.value = on(101, 200) ? 0.25 : 0.42;
      const [focus, reach] = on(12, 24) ? [[-1000, -1000, 200], 900] : on(38, 58) ? [S, 60] : on(58, 69) ? [[-700, -500, 350], 900] : on(69, 79) ? [[-1450, -430, 120], 420] : on(79, 90) ? [pk(-10, 10, -30), 120] : on(90, 101) ? [ln(60, 0, 5), 110] : [[0, 0, 600], 2300];
      sky.focus.set(...focus);
      sky.reach = reach;
      sky.sun.shadow.normalBias = Math.min(1.6, reach * 0.0016);
      return { shadows: moved || on(69, 79) || on(38, 58) };
    },
  });
}
