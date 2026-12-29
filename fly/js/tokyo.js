// A Plan for Tokyo Bay: Tange's axis over the water, link by link.
//
// Everything is drawn along the axis: y runs back towards the city, x across,
// and the sun is turned to suit.

import { Air, air } from "./air.js";
import { Builder, TAU, dice } from "./build.js";
import { BARE, DRESS, LAMP, T, Works, beacon, boat, car, flight, flock, ground, group, houses, person, puffs, ramp, shader, shade, smooth, sprout, strollers, stuff, traffic, trees } from "./kit.js";
import { Water } from "./water.js";

export const stops = [
  { t: 0, title: "Tokyo, 1960", text: "The city had about ten million people and was adding several hundred thousand a year. Most of it was two storeys high." },
  { t: 12, title: "Rings", text: "On New Year’s Day 1961 Kenzo Tange went on national television. His objection was to the city’s shape more than its size. Tokyo grew in rings, and every ring sent its traffic through the middle." },
  { t: 24, title: "A line", text: "He proposed an axis instead. It would start among the old districts, run some eighteen kilometres over the water, and be extended a link at a time." },
  { t: 37, title: "One direction", text: "Each link is a loop of motorway hung from towers, forty metres above the bay. Cars go round in one direction only, and change from one loop to the next without crossing." },
  { t: 49, title: "Offices in the air", text: "Service cores stand {pitch} m apart inside the loops. Whole blocks of building bridge from one to another, high up, and leave the ground open." },
  { t: 61, title: "Housing", text: "Branch roads run out at right angles to housing on the water. The largest units are {wide} m wide and {high} m high, two curved leaves that lean together like the roof of a shrine." },
  { t: 73, title: "Build your own", text: "Every third level is a platform with services. Families would build their own houses on it as they liked. About five million people were to live on the bay." },
  { t: 84, title: "Under the leaves", text: "Between the leaves is a hall as long as a street, lit from the slot at the ridge." },
  { t: 94, title: "What the shore was for", text: "The government had promised to double incomes in ten years. It was filling the shore at great speed for steelworks and refineries. No ministry could have taken on a plan like this." },
  { t: 106, title: "Hung like a bridge", text: "In 1964 Tange finished the Olympic gymnasium at Yoyogi. Its roof hangs from two masts, as the motorways would have. It is perhaps the best evidence that the bay would have been worth seeing." },
];

// The shore of about 1960, drawn by hand, as latitudes and longitudes from Yokohama round to Futtsu.
const HARBOUR = [35.655, 139.777];
const SHORE = [[35.26, 139.74], [35.33, 139.65], [35.44, 139.655], [35.485, 139.70], [35.50, 139.735], [35.533, 139.765], [35.545, 139.797], [35.566, 139.778], [35.578, 139.745], [35.60, 139.748], [35.625, 139.750], [35.638, 139.758], [35.655, 139.763], [35.6625, 139.7735], [35.673, 139.789], [35.664, 139.800], [35.662, 139.815], [35.655, 139.835], [35.645, 139.850], [35.65, 139.862], [35.643, 139.880], [35.64, 139.896], [35.655, 139.908], [35.67, 139.94], [35.682, 139.985], [35.65, 140.03], [35.605, 140.095], [35.575, 140.105], [35.53, 140.055], [35.49, 140.01], [35.445, 139.965], [35.41, 139.90], [35.385, 139.905], [35.31, 139.785]];
const ISLES = [[[35.6715, 139.7855], [35.6625, 139.7765], [35.6560, 139.7755], [35.6475, 139.7785], [35.6455, 139.7850], [35.6560, 139.7890], [35.6660, 139.7885]], [[35.6600, 139.7930], [35.6500, 139.7890], [35.6420, 139.7930], [35.6430, 139.8010], [35.6560, 139.8030]]];
const [AX, AY] = [0.372, -0.928]; // the axis, towards Kisarazu
const plan = ([la, lo]) => { const [e, n] = [(lo - HARBOUR[1]) * 90400, (la - HARBOUR[0]) * 111000]; return [-e * AY + n * AX, -e * AX - n * AY]; };

const LINK = 2000;
const HALF = 475; // from the axis to its two roads
const DECK = 40;
const TOWER = 150;
const LINKS = 10; // the first over the old city, nine over the water
const from = (k) => 2000 - k * LINK;
const CONCRETE = [0.50, 0.485, 0.45];
const TINTS = [[0.62, 0.56, 0.46], [0.50, 0.32, 0.22], [0.60, 0.60, 0.57], [0.36, 0.40, 0.42], [0.66, 0.52, 0.30], [0.42, 0.29, 0.21], [0.56, 0.44, 0.38], [0.34, 0.42, 0.36]];

export async function make({ facts, stage }) {
  const f = facts["tokyo-bay"];
  const { width: WIDE, height: HIGH, small_width: WIDE2, small_height: HIGH2, core: CORE, pitch: PITCH } = f.size;
  stage.camera.far = 30000;
  const scene = new T.Scene();
  const sky = new Air(scene, { ground: [0.27, 0.28, 0.27], shadow: 1200, map: 3072 });
  const UP = new T.Vector3(0, 0, 1);
  const TURN = Math.atan2(-AX, -AY); // north lies this far round from +y
  const set = sky.set.bind(sky);
  sky.set = (sun, o) => set(sun.applyAxisAngle(UP, TURN), o);
  const rnd = dice(1960);

  // --- water and land ------------------------------------------------------------------------------------

  const water = new Water({ size: 60000, height: 0, deep: [0.022, 0.042, 0.045], swell: 0.55, wide: 0.6 });
  scene.add(water.mesh);
  const rough = (pts, closed) => { // a coast between points, a little uneven
    const out = [];
    pts.forEach((p, i) => {
      if (!closed && i === pts.length - 1) return out.push(p);
      const q = pts[(i + 1) % pts.length];
      const n = Math.max(1, Math.round(Math.hypot(q[0] - p[0], q[1] - p[1]) / (closed ? 200 : 420)));
      for (let k = 0; k < n; k++) { const j = k && !closed ? rnd(-55, 55) : 0; out.push([p[0] + ((q[0] - p[0]) * k) / n + j, p[1] + ((q[1] - p[1]) * k) / n + j]); }
      return 0;
    });
    return out;
  };
  const coast = rough(SHORE.map(plan), false);
  const isles = ISLES.map((r) => rough(r.map(plan), true));
  const rim = Array.from({ length: 25 }, (_, i) => { const a = Math.atan2(coast.at(-1)[1], coast.at(-1)[0]) + ((i + 0.5) / 25) * (TAU - 0.55); return [30000 * Math.cos(a), 30000 * Math.sin(a)]; });
  const mainland = [...coast, ...rim];
  const inside = (x, y, p) => { let k = false; for (let i = 0, j = p.length - 1; i < p.length; j = i++) if (p[i][1] > y !== p[j][1] > y && x < ((p[j][0] - p[i][0]) * (y - p[i][1])) / (p[j][1] - p[i][1]) + p[i][0]) k = !k; return k; };
  const dry = (x, y) => inside(x, y, mainland) || isles.some((r) => inside(x, y, r));
  const CENTRE = plan([35.681, 139.765]);
  const uRing = { value: 0 };
  const uLine = { value: 0 };
  const v2 = (p) => `vec2(${p.map((c) => c.toFixed(1))})`;
  const soil = ground({
    key: "tokyo", land: ["fields"], size: 1, uniforms: { uRing },
    head: "uniform float uRing;",
    color: /* glsl */ `
      vec2 o = w - ${v2(CENTRE)}; float r = length(o), ang = atan(o.y, o.x);
      vec2 q_ = mat2(0.94, 0.34, -0.34, 0.94) * w / vec2(9.0, 11.0) + 0.6 * vnoise(w * 0.004); vec2 id_ = floor(q_); float h_ = hash1(id_);
      vec3 roof_ = mix(vec3(0.115, 0.12, 0.13), vec3(0.23, 0.20, 0.175), h_ * h_) * (0.75 + 0.5 * step(0.5, fract(q_.x)));
      vec2 lane = abs(fract(q_ / vec2(9.0, 3.0) + 0.13 * hash1(floor(q_.yy / 3.0))) - 0.5) * vec2(9.0, 3.0); roof_ = mix(roof_, vec3(0.20, 0.19, 0.175), max(step(4.15, lane.x), step(1.3, lane.y)));
      roof_ = mix(vec3(0.155, 0.15, 0.145), roof_, ss(26.0, 6.0, px));
      vec3 green = vec3(0.075, 0.10, 0.04) * (0.7 + 0.6 * vnoise(w * 0.06));
      c = mix(roof_, green, ss(0.60, 0.66, fbm(w * 0.0016 + 4.0)) * 0.85);
      float built = ss(17000.0, 8000.0, r + 5000.0 * (fbm(w * 0.0003) - 0.5)); c = mix(fields(w, px, d) * 0.9, c, built);
      vec2 pal = o - vec2(-900.0, 250.0); float moat = length(pal * vec2(1.0, 0.85) + 60.0 * vnoise(w * 0.01)); c = mix(c, green, ss(760.0, 740.0, moat)); c = mix(c, vec3(0.03, 0.05, 0.05), ss(700.0, 710.0, moat) * ss(770.0, 760.0, moat));
      float road = 1e4; for (int i = 1; i < 5; i++) road = min(road, abs(r - 1700.0 * float(i) - 120.0 * sin(ang * 3.0 + float(i)))); float spoke = abs(fract(ang / 0.5236 + 0.12 * sin(r * 0.0004)) - 0.5) * 0.5236 * r; spoke = r > 900.0 ? 0.5236 * r * 0.5 - spoke : 1e4;
      c = mix(c, vec3(0.13, 0.13, 0.135), ss(11.0 + px, 9.0, min(road, spoke)) * built);
      if (uRing > 0.0) { /* each ring adds its traffic to the spokes, and it all comes in */
        float w_ = max(px * 1.6, 16.0), on = 0.0, jam = ss(7200.0, 500.0, r);
        for (int i = 1; i < 5; i++) { float ri = 1700.0 * float(i) + 120.0 * sin(ang * 3.0 + float(i)); on = max(on, ss(w_ * 1.6, w_ * 0.6, abs(r - ri)) * ss(0.0, 1.0, uRing * 5.0 - float(i))); }
        float reach = 1700.0 * clamp(uRing * 5.0 - 0.6, 0.0, 4.0); float pulse = 0.35 + 0.65 * ss(0.35, 0.65, abs(fract(r / 520.0 + uClock * 0.35) - 0.5) * 2.0);
        float in_ = ss(w_ * 1.4, w_ * 0.5, spoke) * step(r, reach) * pulse; float heart = ss(1000.0, 200.0, r) * ss(0.5, 1.0, uRing);
        c = mix(c, vec3(0.95, 0.72, 0.38), on * 0.85); c = mix(c, mix(vec3(0.95, 0.55, 0.22), vec3(1.0, 0.10, 0.04), jam), max(in_, heart * 0.9)); }`,
  }).material;
  const landshape = new Builder();
  landshape.flat(mainland, [], (q) => [...q, 3], [0, 0, 1]);
  for (const r of isles) landshape.flat(r, [], (q) => [...q, 3.2], [0, 0, 1]);
  const bank = (r, z) => r.forEach((p, i) => { const q = r[(i + 1) % r.length]; landshape.quad([...p, -3], [...q, -3], [...q, z], [...p, z]); landshape.quad([...q, -3], [...p, -3], [...p, z], [...q, z]); });
  bank(coast.slice(0, -1).flatMap((p, i) => [p, coast[i + 1]]), 3);
  isles.forEach((r) => bank(r, 3.2));
  const land = new T.Mesh(landshape.geometry(), soil);
  land.receiveShadow = true;
  scene.add(land);
  const fuji = new T.Mesh(new T.ConeGeometry(1, 1, 64, 12, true).rotateX(Math.PI / 2), shader({ // Fuji, a hundred kilometres off
    side: T.DoubleSide, depthWrite: false,
    vertexShader: "varying vec3 vWorld; varying float up; void main(){ up = position.z + 0.5; vec3 p = position; p.xy = vec2(cos(uv.x * 6.28319), sin(uv.x * 6.28319)) * (0.05 + 0.95 * pow(max(1.0 - up, 0.0), 1.9)); vWorld = vec3(-26000.0, 1300.0, 0.0) + vec3(p.xy * 5200.0, up * 960.0 - 60.0); gl_Position = projectionMatrix * viewMatrix * vec4(vWorld, 1.0); }",
    fragmentShader: "varying vec3 vWorld; varying float up; void main(){ float snow = ss(0.60, 0.68, up + 0.10 * (vnoise(vec2(vWorld.y * 0.004, up * 3.0)) - 0.5) + 0.05 * vnoise(vWorld.yz * 0.02)); vec3 c = mix(uZenith * 0.75 + uHorizon * 0.18, uCloudLit * 0.92 + uHorizon * 0.1, snow * 0.85); gl_FragColor = vec4(mix(c, uHorizon, 0.45 + 0.35 * ss(0.5, 0.0, up)), 1.0); }",
  }));
  fuji.frustumCulled = false;
  fuji.renderOrder = -5;
  scene.add(fuji);

  // --- the old city ------------------------------------------------------------------------------------------------

  const hut = new Builder();
  hut.color = [1, 1, 1];
  houses(hut, [[0, 0, 0, 0, 1, 1, 0.62, [1, 1, 1], [0.34, 0.37, 0.42]]], { chimney: null, pitch: 0.7 });
  const small = [];
  const blocky = [];
  const YOYOGI = [-6400, 5200];
  const plot = (x, y) => small.push([x, y, 3.1, 0.35 + (rnd() < 0.5 ? 0 : Math.PI / 2) + rnd(-0.05, 0.05), rnd(8, 12.5), rnd(8, 12)]);
  for (let i = -150; i < 150; i++) for (let j = -270; j < 150; j++) { // lots along lanes, close to where the flight starts
    if (i % 9 === 0 || j % 4 === 0 || rnd() < 0.06) continue;
    const [u, v] = [i * 11.5, j * 11.5];
    const [x, y] = [u * 0.94 - v * 0.342 + 200, u * 0.342 + v * 0.94];
    const island = isles.some((r) => inside(x, y, r));
    if (island ? false : y > 1350 || !dry(x, y) || rnd() < 0.35) continue;
    plot(x, y);
  }
  for (let i = 0; i < 60000 && small.length < 23000; i++) {
    const [x, y] = [rnd(-4600, 4200), 1000 + 4300 * rnd()];
    if (!dry(x, y) || !dry(x + 14, y - 14) || Math.hypot(x - CENTRE[0] + 900, y - CENTRE[1] - 250) < 860) continue;
    const c = Math.hypot(x - CENTRE[0], y - CENTRE[1]);
    if (c < 1500 && rnd() < 0.55 + 0.4 * (1 - c / 1500)) { if (blocky.length < 900) blocky.push([x, y, 3, 0.35, rnd(24, 60), rnd(14, 31)]); continue; }
    small.push([x, y, 3, 0.35 + (rnd() < 0.5 ? 0 : Math.PI / 2) + rnd(-0.06, 0.06), rnd(8, 14), rnd(8, 12)]);
  }
  const WOOD = [[0.36, 0.28, 0.20], [0.45, 0.40, 0.33], [0.30, 0.235, 0.18], [0.52, 0.48, 0.41]];
  const old = flock(hut.geometry(), stuff({ key: "hut", window: [0.3, 3, 0.13, 1.2], rough: 0.2 }), small, () => shade(WOOD[Math.floor(rnd() * 4)], rnd(0.8, 1.2)));
  const cube = new Builder();
  cube.color = [1, 1, 1];
  cube.box([0, 0, 0], [1, 0.7, 1]);
  const offices31 = flock(cube.geometry(), stuff({ key: "marunouchi", window: [3.2, 3.8, 1.7, 2.1], rough: 0.12, lit: 0.4 }), blocky, () => shade([[0.55, 0.51, 0.44], [0.42, 0.33, 0.27], [0.50, 0.50, 0.48]][Math.floor(rnd() * 3)], rnd(0.8, 1.1)));
  scene.add(old, offices31);
  const tall = new Builder(); // Tokyo Tower, finished in 1958
  {
    const [tx, ty] = plan([35.6586, 139.7454]);
    const RED = [0.62, 0.13, 0.05], WHITE = [0.66, 0.64, 0.60];
    const w = (z) => (z < 250 ? 40 * (1 - z / 262) ** 1.9 + 3.4 : 1.4);
    const zs = [0, 26, 50, 72, 92, 110, 126, 142, 158, 174, 190, 206, 222, 238, 252];
    for (let i = 0; i + 1 < zs.length; i++) {
      const [z0, z1] = [zs[i], zs[i + 1]];
      tall.color = z1 < 140 || i % 2 ? RED : WHITE;
      const P = (k, z) => { const a = (Math.PI / 2) * k + Math.PI / 4; return [tx + w(z) * 1.414 * Math.cos(a), ty + w(z) * 1.414 * Math.sin(a), 3 + z]; };
      for (let k = 0; k < 4; k++) { tall.beam(P(k, z0), P(k, z1), 2.6 - i * 0.12, 2.6 - i * 0.12); if (i) { tall.beam(P(k, z0), P(k + 1, z1), 0.9, 0.9); tall.beam(P(k + 1, z0), P(k, z1), 0.9, 0.9); } tall.beam(P(k, z1), P(k + 1, z1), 1, 1); }
    }
    tall.color = WHITE;
    tall.box([tx, ty, 123], [27, 27, 9]);
    tall.box([tx, ty, 226], [9, 9, 5]);
    for (let i = 0; i < 6; i++) { tall.color = i % 2 ? WHITE : RED; tall.box([tx, ty, 255 + i * 13.5], [2.6 - i * 0.35, 2.6 - i * 0.35, 13.5]); }
  }
  const mast = tall.mesh(stuff({ key: "mast", rough: 0.05 }));
  scene.add(mast);
  const junk = boat({ long: 18, sail: true, hull: [0.20, 0.14, 0.09], cloth: [0.62, 0.57, 0.47] });
  const fleet = [];
  for (let i = 0; i < 240; i++) { const [x, y] = [rnd(-5200, 5200), rnd(-17500, 500)]; if (dry(x, y) || Math.abs(Math.abs(x) - 475) < 60) continue; const a = rnd(0, TAU); fleet.push({ from: [x, y, 0], to: [x + 260 * Math.cos(a), y + 260 * Math.sin(a), 0], back: true, speed: rnd(1.5, 3), phase: rnd(), size: rnd(0.8, 2.2) }); }
  const sails = traffic(junk, fleet, { shade: null });
  scene.add(sails);
  const line = new T.Mesh(new T.PlaneGeometry(1, 1), shader({ // the axis as a stroke on the map
    transparent: true, depthWrite: false, depthTest: false, side: T.DoubleSide, uniforms: { uLine },
    vertexShader: `varying vec2 vUv; varying vec3 vWorld; void main(){ vUv = uv; vWorld = vec3(position.x * 230.0, mix(${(CENTRE[1] + 700).toFixed(1)}, -18000.0, uv.y), 6.0); gl_Position = projectionMatrix * viewMatrix * vec4(vWorld, 1.0); }`,
    fragmentShader: "varying vec2 vUv; varying vec3 vWorld; uniform float uLine; void main(){ if (vUv.y > uLine) discard; float e = ss(0.0, 0.12, vUv.x) * ss(1.0, 0.88, vUv.x); gl_FragColor = vec4(hazed(vec3(1.0, 0.95, 0.82) * (1.0 + 1.6 * ss(uLine - 0.03, uLine, vUv.y)), cameraPosition, vWorld), 0.92 * e); }",
  }));
  line.frustumCulled = false;
  line.renderOrder = 9;
  scene.add(line);

  // --- the axis ------------------------------------------------------------------------------------------------------------

  const works = new Works();
  const now = works.now;
  const strip = (b, pts, wide, thick = 4) => { // a road through points, level across
    const side = pts.map((p, i) => { const [a, c] = [pts[Math.max(i - 1, 0)], pts[Math.min(i + 1, pts.length - 1)]]; const l = Math.hypot(c[0] - a[0], c[1] - a[1]); return [-(c[1] - a[1]) / l, (c[0] - a[0]) / l]; });
    const at = (i, s, d) => [pts[i][0] + side[i][0] * s * wide * 0.5, pts[i][1] + side[i][1] * s * wide * 0.5, pts[i][2] - d];
    let run = 0;
    for (let i = 0; i + 1 < pts.length; i++) {
      const next = run + Math.hypot(pts[i + 1][0] - pts[i][0], pts[i + 1][1] - pts[i][1]);
      const road = [[run, wide / 2, 1, wide], [next, wide / 2, 1, wide], [next, -wide / 2, 1, wide], [run, -wide / 2, 1, wide]];
      b.quad(at(i, -1, 0), at(i + 1, -1, 0), at(i + 1, 1, 0), at(i, 1, 0), [road[3], road[2], road[1], road[0]]);
      b.quad(at(i, 1, thick), at(i + 1, 1, thick), at(i + 1, -1, thick), at(i, -1, thick));
      for (const s of [-1, 1]) { const q = [at(i, s, thick), at(i + 1, s, thick), at(i + 1, s, -1), at(i, s, -1)]; b.quad(...(s < 0 ? q : q.reverse())); b.quad(...(s < 0 ? [...q].reverse() : [...q].reverse())); }
      run = next;
    }
  };
  const corner = (sx, y, dir, r = 110) => Array.from({ length: 9 }, (_, i) => { const a = (i / 8) * (Math.PI / 2); return [sx * (HALF - r + r * Math.cos(a)), y + dir * (-r + r * Math.sin(a)), DECK]; });
  for (let k = 0; k < LINKS; k++) {
    const [y0, y1] = [from(k), from(k + 1)];
    works.add(k, 1.1, (b) => {
      for (const s of [-1, 1]) {
        b.color = shade(CONCRETE, 0.95);
        strip(b, [[s * HALF, y0, DECK], [s * HALF, y1, DECK]], 40);
        for (const [y, d] of [[y0 - 46, 1], [y1 + 46, -1]]) if (!(k === 0 && d > 0) || true) strip(b, [...corner(s, y, d), [0, y, DECK]], 24, 3);
      }
    }, { fall: 0, foot: DECK });
    works.add(k - 0.25, 0.8, (b) => {
      for (const s of [-1, 1]) for (let i = 0; i <= 2; i++) {
        const y = y0 + ((y1 - y0) * i) / 2;
        if (i === 2 && k < LINKS - 1) continue;
        b.color = shade(CONCRETE, 1.08);
        for (const e of [-1, 1]) b.box([s * HALF + e * 25, y, -6], [8, 12, TOWER + 6]);
        b.box([s * HALF, y, TOWER - 14], [44, 8, 8]);
        b.box([s * HALF, y, DECK - 9], [44, 9, 5]);
        b.color = shade(CONCRETE, 0.8);
        b.box([s * HALF, y, -6], [72, 30, 11]);
      }
    });
    works.add(k + 0.5, 0.7, (b) => {
      for (const s of [-1, 1]) for (let i = 0; i < 2; i++) for (const e of [-1, 1]) {
        const x = s * HALF + e * 25;
        const y = y0 - i * 1000;
        const at = (u) => [x, y - 1000 * u, DECK + 5 + (TOWER - DECK - 5) * (2 * u - 1) ** 2];
        b.color = [0.30, 0.31, 0.31];
        for (let j = 0; j < 24; j++) { b.beam(at(j / 24), at((j + 1) / 24), 1.5, 1.5, [1, 0, 0], false); if (j) b.beam(at(j / 24), [x - e * 5, y - (1000 * j) / 24, DECK], 0.5, 0.5, [1, 0, 0], false); }
      }
    }, { foot: DECK });
    if (k > 0) works.add(k + 0.1, 0.6, (b) => { b.color = [0.42, 0.40, 0.36]; b.box([0, (y0 + y1) / 2, -4], [800, LINK - 260, 9]); }, { foot: -4 });
  }
  // offices
  const beamblock = new Builder();
  {
    const [z0, z1] = [0, 65.32 * 0.72];
    const [lo, hi] = [-PITCH * 0.28 * 0.72, PITCH * 1.28];
    const w = CORE * 0.36;
    beamblock.color = [1, 1, 1];
    const P = (u, v, z) => [u, v, z];
    const [A, B] = [[lo, hi], [lo - 14, hi + 14]];
    for (const s of [-1, 1]) { const q = [P(A[0], s * w, z0), P(A[1], s * w, z0), P(B[1], s * w, z1), P(B[0], s * w, z1)]; beamblock.quad(...(s < 0 ? q : q.reverse())); }
    beamblock.quad(P(A[1], -w, z0), P(A[1], w, z0), P(B[1], w, z1), P(B[1], -w, z1));
    beamblock.quad(P(A[0], w, z0), P(A[0], -w, z0), P(B[0], -w, z1), P(B[0], w, z1));
    beamblock.quad(P(B[0], -w, z1), P(B[1], -w, z1), P(B[1], w, z1), P(B[0], w, z1), Array(4).fill(BARE));
    beamblock.quad(P(A[0], w, z0), P(A[1], w, z0), P(A[1], -w, z0), P(A[0], -w, z0), Array(4).fill(BARE));
    beamblock.color = [0.8, 0.8, 0.8];
    for (let i = 0; i < 5; i++) beamblock.box([20 + i * 38, 0, z1], [14, 12, 4 + (i % 2) * 3]);
  }
  const post = new Builder();
  post.color = [1, 1, 1];
  post.box([0, 0, 0], [CORE, CORE, 1]);
  post.color = [0.6, 0.6, 0.6];
  for (const s of [-1, 1]) for (const e of [-1, 1]) post.box([s * CORE * 0.5, e * CORE * 0.22, 0], [1.6, 5, 0.998]);
  const [cores, coreBorn, blocks, blockBorn] = [[], [], [], []];
  for (let k = 0; k < LINKS; k++) {
    const yc = from(k) - LINK / 2;
    const at = new Map();
    for (let i = 0; i < 4; i++) for (let j = 0; j < 9; j++) {
      const [x, y] = [(i - 1.5) * PITCH, yc + (j - 4) * PITCH];
      if (rnd() < (k === 0 ? 0.45 : 0.16 + 0.03 * Math.abs(k - 3)) || Math.abs(y - yc) > 850) continue;
      if (k === 0 && Math.hypot(x - CENTRE[0], y - CENTRE[1]) < 500) continue;
      const h = rnd(150, 250);
      at.set(`${i},${j}`, [x, y, h]);
      cores.push([x, y, 0, 0, 1, h]);
      coreBorn.push([k + 0.5 + rnd(0, 0.8), 0.7]);
    }
    for (const [id, [x, y]] of at) for (const [di, dj] of [[1, 0], [0, 1]]) {
      const [i, j] = id.split(",").map(Number);
      if (!at.has(`${i + di},${j + dj}`) || rnd() < 0.14) continue;
      const z = (i + j + di) % 2 ? 65.29 : 65.29 + 65.32 + 8;
      if (di && (x + PITCH * 1.28 + 14 > 440 || x - 60 < -440)) { if (Math.abs(x + PITCH / 2) > 210) continue; }
      blocks.push([x, y, z, di ? 0 : Math.PI / 2, 1, 1]);
      blockBorn.push([k + 1.3 + rnd(0, 1), 0.8, 0, 46]);
    }
  }
  const CORES = sprout(flock(post.geometry(), stuff({ key: "cores", rough: 0.14, course: [6, 3.6, 0.10], grime: 0.1 }), cores, () => shade(CONCRETE, rnd(0.92, 1.08))), now, coreBorn);
  const LATTICE = `if (abs(N.z) < 0.4 && vAux.z > -0.5) { vec2 g = vec2(q.x / 9.6, (q.y) / 3.92); vec2 e = abs(fract(g) - 0.5); float post_ = clamp((0.055 * 9.6 - (0.5 - e.x) * 9.6) / px + 0.5, 0.0, 1.0), slab_ = clamp((0.46 - (0.5 - e.y) * 3.92) / px + 0.5, 0.0, 1.0); float far2 = ss(1.5, 5.0, px); vec3 frame_ = diffuseColor.rgb; float r_ = hash1(floor(g) + floor(N.xy * 9.0)); vec3 pane_ = mix(vec3(0.035, 0.045, 0.055), vec3(0.30, 0.28, 0.24), step(0.75, r_) * 0.7); float keep = mix(max(post_, slab_), 0.33, far2); c = mix(mix(pane_, vec3(0.09, 0.095, 0.10), far2), frame_ * (0.95 + 0.1 * r_), keep); pane = (1.0 - keep); lit = (1.0 - max(post_, slab_)) * step(0.55, fract(r_ * 17.0)) * 0.8; }`;
  const BLOCKS = sprout(flock(beamblock.geometry(), stuff({ key: "blocks", rough: 0.08, color: LATTICE }), blocks, () => shade([0.56, 0.54, 0.50], rnd(0.9, 1.08))), now, blockBorn);
  scene.add(CORES, BLOCKS);

  // housing: shelves three storeys high, stepping out towards the water
  const profile = (wide, high) => { const ridge = high * 0.15; const a = wide / 2 - ridge; return { x: (z) => wide / 2 - a * Math.sqrt(Math.max(1 - (1 - z / high) ** 2, 0)), ridge, a }; };
  // x falls from the water's edge at z = 0 to the ridge at the top
  const PALE = [0.60, 0.58, 0.53];
  function leaves(b, wide, high, long, bays, { fine = false } = {}) {
    const p = profile(wide, high);
    const n = Math.round(high / 9.22);
    const h = high / n;
    const thick = high * 0.085;
    const bay = long / bays;
    const skin = 26; // how deep a shelf is
    const shelves = [];
    for (let i = 0; i < bays; i++) for (const s of [-1, 1]) {
      const [y0, y1] = [-long / 2 + bay * i + 3, -long / 2 + bay * (i + 1) - 3];
      const quad = (a, c, d, e, aux) => b.quad(...(s > 0 ? [a, c, d, e] : [e, d, c, a]), aux);
      for (let j = 0; j < n; j++) {
        const [z0, z1] = [j * h, (j + 1) * h];
        const inner = Math.max(p.x(z1) - 0.001, p.ridge); // the face of the houses
        const edge = Math.max(p.x(z0), inner + 6);
        const under_ = (z) => Math.max(Math.min(p.x(z) - Math.min(skin, thick * 2.1), p.x(Math.min(z + h, high)) - 3), 2);
        const back = under_(z0);
        shelves.push([s, y0, y1, z0 + 0.5, inner, edge]);
        b.color = PALE;
        quad([s * edge, y0, z0 - 0.6], [s * edge, y1, z0 - 0.6], [s * edge, y1, z0 + 1.5], [s * edge, y0, z0 + 1.5], Array(4).fill(BARE));
        b.color = [0.36, 0.36, 0.30];
        quad([s * edge, y0, z0 + 0.5], [s * edge, y1, z0 + 0.5], [s * inner, y1, z0 + 0.5], [s * inner, y0, z0 + 0.5], Array(4).fill([0, 0, -1, 1]));
        b.color = shade(PALE, 0.8);
        if (j) quad([s * back, y0, z0 - 0.6], [s * back, y1, z0 - 0.6], [s * edge, y1, z0 - 0.6], [s * edge, y0, z0 - 0.6], Array(4).fill([0, 0, -1, 0]));
        b.color = [0.55, 0.50, 0.42];
        if (!fine || j % 3 === 5) quad([s * inner, y0, z0 + 0.5], [s * inner, y1, z0 + 0.5], [s * inner, y1, z1 - 0.6], [s * inner, y0, z1 - 0.6], Array(4).fill([0, 0, 3, 0]));
        const [b0, b1] = [back, under_(z1)];
        b.color = shade(PALE, 0.9);
        quad([s * b1, y0, z1], [s * b1, y1, z1], [s * b0, y1, z0], [s * b0, y0, z0], Array(4).fill([0, 0, 4, 0]));
        for (const [y, e] of [[y0, -1], [y1, 1]]) { const q = [[s * back, y, z0 - 0.6], [s * edge, y, z0 - 0.6], [s * Math.max(inner, 0) + s * 1.2, y, z1 - 0.6], [s * b1, y, z1 - 0.6]]; b.color = shade(PALE, 0.95); b.quad(...(s * e < 0 ? q : q.reverse()), Array(4).fill(BARE)); }
      }
      b.color = PALE;
      b.box([s * (p.ridge - 5), (y0 + y1) / 2, high - 1], [14, y1 - y0, 3]);
    }
    b.color = [0.40, 0.385, 0.35];
    b.box([0, 0, -3], [wide * 0.56, long - 4, 7]);
    return shelves;
  }
  const HOMES = /* glsl */ `if (vAux.z > 2.5 && vAux.z < 3.5) { /* what people built */ vec2 g = vec2(vLocal.y / 7.4, vLocal.z / 3.07); float id = floor(g.x), r1_ = hash1(vec2(id, floor(vLocal.z / 9.2) + floor(vLocal.x / 90.0))); vec3 tone = r1_ < 0.2 ? vec3(0.62, 0.56, 0.46) : r1_ < 0.38 ? vec3(0.46, 0.29, 0.20) : r1_ < 0.55 ? vec3(0.60, 0.60, 0.56) : r1_ < 0.68 ? vec3(0.32, 0.37, 0.40) : r1_ < 0.8 ? vec3(0.62, 0.47, 0.27) : vec3(0.35, 0.40, 0.33); float top_ = step(2.0 + floor(fract(r1_ * 7.0) * 1.7), floor(mod(vLocal.z / 3.07, 3.0)) + 1.0);
        vec2 f = abs(fract(g * vec2(2.0, 1.0)) - 0.5); float win = step(f.x, 0.33) * step(f.y, 0.28) * (1.0 - top_), far2 = ss(1.0, 3.6, px); c = mix(tone, vec3(0.06, 0.062, 0.065), top_ * 0.9); c = mix(c, vec3(0.045, 0.05, 0.06), win); c = mix(c, vec3(0.21, 0.185, 0.155), far2 * 0.8); pane = win * (1.0 - far2); lit = win * step(0.45, fract(r1_ * 31.0)); }
      if (vAux.z > 3.5) { float rib = step(0.44, abs(fract(vLocal.y / 9.2) - 0.5)), fl = step(0.40, abs(fract(vLocal.z / 9.22) - 0.5)); c *= mix(1.0, 0.45, (1.0 - max(rib, fl)) * ss(4.0, 1.0, px)); }
      if (vAux.z < -0.5 && vAux.w > 0.5) c = mix(c, vec3(0.10, 0.145, 0.05) * (0.7 + 0.7 * vnoise(vLocal.xy * 0.9)), ss(0.42, 0.56, vnoise(vLocal.xy * 0.22 + vLocal.z)));`;
  const homes = () => stuff({ key: "homes", rough: 0.08, color: HOMES, side: T.DoubleSide });
  const [big, little] = [new Builder(), new Builder()];
  leaves(big, WIDE, HIGH, 640, 4);
  leaves(little, WIDE2, HIGH2, 490, 4);
  const SPOT = [-(HALF + 60 + WIDE / 2 + 480), from(3) - LINK / 2 - 415]; // the one the camera visits
  const units = [[], []];
  const branch = new Works();
  branch.now = now;
  for (let k = 1; k < LINKS; k++) for (const s of [-1, 1]) {
    const yc = from(k) - LINK / 2;
    const n = k === 1 ? 2 : 4 + Math.floor(rnd(0, 4)) - (k === LINKS - 1 ? 2 : 0);
    const X = (i) => s * (HALF + 60 + WIDE / 2 + i * 480);
    let far = 0;
    for (let i = 0; i < n; i++) for (const e of [-1, 1]) {
      const large = rnd() < 0.5 || (k === 3 && s < 0);
      const long = large ? 640 : 490;
      const [x, y] = [X(i), yc + e * (95 + long / 2)];
      if (dry(x, y) || dry(x - 200, y) || dry(x + 200, y) || dry(x, y + 330)) continue;
      far = Math.max(far, i + 0.7);
      if (Math.hypot(x - SPOT[0], y - SPOT[1]) < 40) continue;
      units[large ? 0 : 1].push([x, y, 0, 0, k + 2 + i * 0.35 + rnd(0, 0.4)]);
      branch.add(k + 1.8 + i * 0.35, 0.5, (b) => { b.color = [0.44, 0.43, 0.40]; b.box([x, yc + e * 60, 4], [22, 76, 6]); });
    }
    if (far) branch.add(k + 1.4, 0.6, (b) => { b.color = [0.46, 0.45, 0.42]; strip(b, [[s * HALF, yc, DECK], [s * (HALF + 260), yc, 14], [X(far), yc, 12]], 40, 5); for (let x = HALF + 300; x < Math.abs(X(far)); x += 90) for (const e of [-1, 1]) b.box([s * x, yc + e * 13, -4], [5, 5, 12]); });
  }
  const HOUSING = [big, little].map((b, i) => sprout(flock(b.geometry(), homes(), units[i].map((u) => u.slice(0, 4)), () => shade([1, 1, 1], rnd(0.92, 1.06))), now, units[i].map((u) => [u[4], 1])));
  scene.add(...HOUSING);
  const near1 = new Builder();
  const shelves = leaves(near1, WIDE, HIGH, 640, 4, { fine: true });
  const visit = near1.mesh(homes());
  visit.geometry.translate(SPOT[0], SPOT[1], 0);
  const own = new Builder(); // one house after another, no two alike
  const [greens, washing, dwellers] = [[], [], []];
  for (const [s, y0, y1, z, inner, edge] of shelves) {
    for (let y = y0 + 3; y < y1 - 4; ) {
      const long = rnd(5.6, 9.5);
      if (y + long > y1 - 2) break;
      const close = s < 0;
      const deep = rnd(6.5, 9);
      const [x, yy] = [SPOT[0] + s * (inner - deep / 2 + 0.6), SPOT[1] + y + long / 2];
      const tone = shade(TINTS[Math.floor(rnd() * 8)], rnd(0.85, 1.1));
      const storeys = rnd() < 0.62 ? 2 : 1;
      const high = storeys * 2.7 + 0.2;
      if (rnd() < 0.09) { y += long + 1; greens.push([SPOT[0] + s * inner, yy, rnd(4, 6.5), z]); continue; }
      if (rnd() < 0.55) houses(own, [[x, yy, z, rnd() < 0.5 ? 0 : Math.PI / 2, ...(rnd() < 0.5 ? [deep, deep] : [deep, long]).map((v, i) => (i ? Math.min(v, long) : v)), Math.min(high, 5.4), tone, rnd() < 0.5 ? [0.13, 0.14, 0.16] : [0.26, 0.13, 0.08]]], { chimney: null, pitch: 0.5 });
      else { own.color = tone; own.box([x, yy, z], [deep, long, high]); own.color = [0.30, 0.29, 0.27]; own.box([x, yy, z + high], [deep + 0.7, long + 0.4, 0.25]); }
      if (close || rnd() < 0.3) {
        const face = SPOT[0] + s * (inner + 0.6);
        for (let v = 0; v < storeys; v++) for (const u of [-0.27, 0.22]) { own.color = [0.05, 0.055, 0.065]; const w = long * 0.16; const zz = z + 0.3 + v * 2.7; own.box([face + s * 0.08, yy + u * long, zz], [0.12, w * 2, 1.9], 0); own.color = [0.60, 0.57, 0.50]; own.box([face + s * 0.12, yy + u * long, zz + 0.2], [0.12, 0.1, 1.7]); }
        if (edge - inner > 4.5) { if (rnd() < 0.5) greens.push([SPOT[0] + s * (inner + rnd(2.6, Math.min(edge - inner - 0.8, 12))), yy + rnd(-2, 2), rnd(1.6, 3.8), z]); if (rnd() < 0.32) washing.push([SPOT[0] + s * (inner + 2.2), yy, z, long * 0.7]); if (rnd() < 0.5) dwellers.push([SPOT[0] + s * (inner + rnd(1.6, Math.min(edge - inner - 0.6, 14))), yy + rnd(-2, 2), z]); }
      }
      y += long + rnd(0.3, 1.6);
    }
  }
  for (const [x, y, z, l] of washing) {
    own.color = [0.40, 0.32, 0.20];
    for (const e of [-1, 1]) own.box([x, y + (e * l) / 2, z], [0.08, 0.08, 2.1]);
    own.box([x, y, z + 2], [0.05, l, 0.05]);
    for (let u = -l / 2 + 0.3; u < l / 2 - 0.7; u += rnd(0.8, 1.2)) { own.color = [[0.80, 0.79, 0.75], [0.30, 0.38, 0.52], [0.66, 0.24, 0.18], [0.80, 0.79, 0.75]][Math.floor(rnd() * 4)]; own.box([x, y + u + 0.3, z + rnd(0.7, 1.1)], [0.04, 0.62, 1]); }
  }
  const LEAF = [[0.095, 0.145, 0.045], [0.13, 0.17, 0.05], [0.075, 0.115, 0.035]];
  const visitors = group(visit, own.mesh(stuff({ key: "own", rough: 0.1 })), trees(greens, { tones: LEAF, fine: true }), strollers(dwellers.length, (() => { let i = 0; return () => { const d = dwellers[i++]; return d ? [...d.slice(0, 2), d[2]] : null; }; })(), { seed: 3, tones: [...DRESS.bright, ...DRESS.dark], stride: 1.6, still: 0.7, shade: null }));
  scene.add(visitors);
  // the hall under the leaves
  const under = new Builder();
  under.color = [0.45, 0.43, 0.39];
  for (let i = 0; i < 5; i++) { const y = SPOT[1] - 260 + i * 130; under.color = TINTS[(i * 3) % 8]; under.box([SPOT[0] + (i % 2 ? 48 : -50), y, 4], [30, 54, 7]); under.color = [0.5, 0.48, 0.44]; under.box([SPOT[0] + (i % 2 ? 48 : -50), y, 11], [32, 56, 0.6]); }
  under.color = [0.50, 0.49, 0.45];
  under.box([SPOT[0], SPOT[1], 24], [9, 636, 1.2]); // a footway on props
  for (let y = -300; y <= 300; y += 40) under.box([SPOT[0], SPOT[1] + y, 4], [1.4, 1.4, 20]);
  for (const e of [-1, 1]) under.box([SPOT[0] + e * 4.4, SPOT[1], 25.2], [0.12, 636, 1]);
  const planted = trees(Array.from({ length: 130 }, () => [SPOT[0] + (rnd() < 0.5 ? -1 : 1) * rnd(8, 88), SPOT[1] + rnd(-305, 305), rnd(5, 11), 4]), { tones: LEAF, fine: true });
  const crowd = strollers(700, (r) => (r() < 0.12 ? [SPOT[0] + r(-3.4, 3.4), SPOT[1] + r(-310, 310), 25.2] : [SPOT[0] + r(-92, 92), SPOT[1] + r(-312, 312), 4]), { seed: 8, tones: [...DRESS.bright, ...DRESS.dark], stride: 12, shade: null });
  const interior = group(under.mesh(stuff({ key: "under", window: [3.4, 3.4, 2, 1.8], foot: 4, rough: 0.1 })), planted, crowd);
  scene.add(interior);

  const ROAD = /* glsl */ `if (lies && abs(vAux.z) < 0.5 && vLocal.z > 4.0 && vLocal.z < 6.0 && abs(vLocal.x) < 402.0) { vec2 w = vLocal.xy, g = abs(fract(w / 101.8 + 0.5) - 0.5) * 101.8; float slab = hash1(floor(w / 6.0)); c = vec3(0.36, 0.345, 0.31) * (0.9 + 0.16 * mix(slab, 0.5, ss(1.0, 4.0, px))); float bed = ss(0.44, 0.47, vnoise(w * 0.021 + 3.0)) * step(13.0, min(g.x, g.y)); c = mix(c, mix(vec3(0.085, 0.13, 0.04), vec3(0.15, 0.185, 0.065), vnoise(w * 0.09)), bed); c = mix(c, vec3(0.26, 0.20, 0.15), ss(5.4, 5.0, min(g.x, g.y)) * 0.6); }
    if (vAux.z > 0.5 && vAux.z < 1.5) { float lanes = vAux.w > 30.0 ? 5.0 : 3.0; c = vec3(0.105, 0.105, 0.11) * (0.85 + 0.3 * vnoise(vLocal.xy * 0.3)); float v = vAux.y, half_ = vAux.w * 0.5 - 2.2; float edge_ = clamp((0.11 - abs(abs(v) - half_)) / px + 0.5, 0.0, 1.0); float g = v / (half_ * 2.0 / lanes) + lanes * 0.5; float dash = clamp((0.1 - abs(fract(g + 0.5) - 0.5) * half_ * 2.0 / lanes) / px + 0.5, 0.0, 1.0) * step(abs(v), half_ - 1.0) * step(0.55, fract(vAux.x / 14.0)); c = mix(c, vec3(0.62, 0.61, 0.56), max(edge_, dash) * min(1.0, 0.3 / px)); c = mix(c, vec3(0.42, 0.41, 0.38), step(half_ + 0.8, abs(v))); }`;
  const concrete = () => stuff({ key: "axis", rough: 0.13, color: ROAD, grime: 0.05 });
  const axis = works.mesh(concrete());
  const arms = branch.mesh(concrete());
  scene.add(axis, arms);

  // cars: down one side and up the other
  const paint = [[0.55, 0.53, 0.48], [0.10, 0.12, 0.15], [0.42, 0.10, 0.07], [0.16, 0.28, 0.36], [0.60, 0.44, 0.12], [0.62, 0.62, 0.60]];
  const run = [];
  for (let k = 0; k < LINKS; k++) for (const s of [-1, 1]) for (let i = 0; i < 74; i++) {
    const lane = (Math.floor(rnd() * 5) - 2) * 7.1;
    const [a, b] = [from(k), from(k + 1)];
    run.push({ from: [s * HALF + lane, s < 0 ? a : b, DECK], to: [s * HALF + lane, s < 0 ? b : a, DECK], speed: 23 - Math.abs(lane) * 0.2, phase: (i + rnd()) / 74, tint: paint[Math.floor(rnd() * 6)] });
  }
  for (let k = 1; k < LINKS; k++) for (const [y, d] of [[from(k) - 46, 1], [from(k + 1) + 46, -1]]) for (let i = 0; i < 8; i++) { const v = rnd() < 0.5 ? -4 : 4; run.push({ from: [d * -360, y + v, DECK], to: [d * 360, y + v, DECK], speed: 18, phase: (i + rnd()) / 8, tint: paint[Math.floor(rnd() * 6)] }); }
  const cars = traffic(car({ long: 5 }), run, { shade: DECK });
  const boats2 = traffic(boat({ long: 11, sail: false, hull: [0.55, 0.53, 0.48] }), Array.from({ length: 46 }, () => { const y = SPOT[1] + rnd(-420, 420); const x = SPOT[0] - WIDE / 2 - rnd(20, 330); return { from: [x, y, 0], to: [x + rnd(-40, 40), y + rnd(-160, 160), 0], back: true, speed: 2.4, phase: rnd() }; }), { shade: null });
  const plaza = strollers(900, (r) => [r(-390, 390), from(3) - LINK / 2 + r(-820, 820), 5], { seed: 6, tones: [...DRESS.dark, ...DRESS.bright], stride: 30 });
  const parkTrees = trees(Array.from({ length: 520 }, () => [rnd(-385, 385), from(3) - LINK / 2 + rnd(-840, 840), rnd(7, 13), 5]), { tones: LEAF });
  scene.add(cars, boats2, plaza, parkTrees);

  // --- the shore being filled ---------------------------------------------------------------------------------------------------------

  const SEA = -1.03; // which way the shore faces
  const S = (x, y, z = 0) => [-7980 + x * Math.cos(SEA) - y * Math.sin(SEA), -13375 + x * Math.sin(SEA) + y * Math.cos(SEA), z];
  const [SX, SY] = S(0, 0);
  const fill = new Works();
  const RUST = [0.24, 0.13, 0.085];
  fill.add(-2, 0.1, (b) => { b.color = [0.36, 0.33, 0.28]; b.box([-900, 0, -4], [1500, 3000, 8]); });
  for (let i = 0; i < 9; i++) for (let j = 0; j < 7; j++) fill.add(1 + i * 0.75 + ((j * 5) % 7) * 0.16, 1.2, (b) => { b.color = shade([0.50, 0.41, 0.28], rnd(0.86, 1.08)); b.box([-150 + 130 * i + 65, -455 + 130 * j + 65, -4], [131, 131, 7.4 + rnd(0, 0.5)]); }, { foot: -8 });
  fill.add(-2, 0.1, (b) => {
    for (let i = 0; i < 4; i++) { // blast furnaces
      const [x, y] = [-520, -420 + i * 230];
      b.color = RUST;
      b.lathe([[13, 0], [13, 12], [9.5, 20], [10.5, 34], [7, 62], [4, 66], [4, 74], [0, 78]], [x, y, 4], 20);
      for (const [dx, dy] of [[14, 0], [-7, 12], [-7, -12]]) b.beam([x + dx, y + dy, 4], [x + dx * 0.4, y + dy * 0.4, 88], 1.6, 1.6);
      b.tube([[x, y, 82], [x + 26, y + 4, 90], [x + 34, y + 6, 30]], 3.2, 10);
      b.beam([x - 60, y, 5], [x, y, 84], 5, 3);
      b.color = [0.30, 0.27, 0.25];
      for (let k = 0; k < 3; k++) b.lathe([[5, 0], [5, 34], [0, 40]], [x + 48, y - 18 + k * 17, 4], 14);
      b.color = [0.40, 0.36, 0.32]; b.box([x + 100, y, 4], [44, 190, 24]);
    }
    for (let i = 0; i < 7; i++) { const [x, y] = [-350 + (i % 2) * 60, -560 + i * 180]; for (let k = 0; k < 7; k++) { b.color = k % 2 ? [0.60, 0.58, 0.54] : [0.52, 0.12, 0.07]; const r = (z) => 4.6 - z * 0.022; b.lathe([[r(k * 17), k * 17], [r(k * 17 + 17), k * 17 + 17]], [x, y, 4], 16); } }
    b.color = [0.33, 0.32, 0.30];
    for (let i = 0; i < 5; i++) { b.box([-960, -900 + i * 420, 4], [170, 360, 22]); for (let k = 0; k < 9; k++) b.box([-960, -900 + i * 420 - 160 + k * 40, 26], [172, 3, 5]); }
    for (let i = 0; i < 24; i++) { b.color = shade([0.62, 0.61, 0.58], rnd(0.8, 1)); const [x, y] = [-1420 + (i % 4) * 88, 260 + Math.floor(i / 4) * 92]; b.lathe([[34, 0], [34, 15], [0, 18]], [x, y, 4], 32); }
  });
  const site = fill.mesh(stuff({ key: "site", rough: 0.25, grime: 0.15 }));
  site.position.set(SX, SY, 0);
  site.rotation.z = SEA;
  site.updateMatrixWorld();
  const soot = puffs(Array.from({ length: 7 }, (_, i) => S(-350 + (i % 2) * 60, -560 + i * 180, 128)).flatMap((p) => Array.from({ length: 14 }, () => [p[0] + rnd(-2, 2), p[1] + rnd(-2, 2), p[2], rnd(70, 110), rnd(0.5, 0.9)])), { color: "mix(vec3(0.20, 0.17, 0.15), vec3(0.42, 0.33, 0.24), vSeed) * (uCloudLit + 0.1)", rise: 420, speed: 0.045, drift: [0.95, 0.35] });
  const dredge = new Builder();
  dredge.color = [0.30, 0.12, 0.08];
  dredge.box([0, 0, -1], [60, 16, 5]);
  dredge.color = [0.55, 0.53, 0.48];
  dredge.box([-14, 0, 4], [20, 11, 8]);
  dredge.color = [0.12, 0.12, 0.12];
  dredge.beam([20, 0, 4], [46, 0, 20], 2, 2);
  dredge.beam([10, 0, 4], [16, 0, 26], 1.6, 1.6);
  dredge.beam([16, 0, 26], [46, 0, 20], 0.4, 0.4);
  dredge.tube([[-30, 0, 3], [-120, 14, 0.8], [-240, -8, 0.8], [-420, 6, 1.4]], 1.6, 8);
  const dredgers = flock(dredge.geometry(), stuff({ key: "dredge", rough: 0.1 }), [[...S(1180, -200), SEA + 0.1, 1], [...S(1260, 180), SEA - 0.1, 1], [...S(940, -640), SEA + 1.2, 1]]);
  const jets = puffs(Array.from({ length: 24 }, (_, i) => [...S(760 + (i % 3) * 30, -200 + (i % 3) * 190, 4), 26, 0.7]), { color: "vec3(0.46, 0.38, 0.27) * (uCloudLit + 0.1)", rise: 10, speed: 0.5 });
  const tankers = traffic(boat({ long: 90, sail: false, hull: [0.12, 0.12, 0.13] }), [[S(1700, -1500), S(1500, 1200)], [S(2300, 900), S(2100, -1600)]].map(([p, q], i) => ({ from: p, to: q, speed: 4, phase: 0.3 + 0.3 * i })), { shade: null });
  const industry = group(site, soot, dredgers, jets, tankers);
  scene.add(industry);

  // --- Yoyogi --------------------------------------------------------------------------------------------------------------------------------------

  const [GX, GY] = YOYOGI;
  const gym = new Builder();
  const M = 63; // from the middle to each mast
  const cable = (x) => { const u = Math.abs(x) / M; return u <= 1 ? 24.5 + 15.5 * u * u : 40 - (40 - 5) * Math.min((u - 1) * M / 46, 1); };
  const lens = (x) => 8.4 * Math.max(1 - (x / M) ** 2, 0) + 0.7;
  const NU = 56, NV = 12;
  for (const s of [1, -1]) {
    // from the cable to a rim that swings wide of the building at one end
    const edge = (t) => { const a = Math.PI * t; return [s * (11 + 76 * Math.cos(a) + 9 * t), s * (5 + 58 * Math.sin(a) ** 0.92 + 8 * (1 - t) ** 3), 5.5 + 15 * Math.sin(a) ** 1.5]; };
    const top = (t) => { const x = s * (M + 17 * (1 - t) - 2 * t) * Math.cos(Math.PI * t); return [x, s * lens(x), cable(x)]; };
    const at = (i, j) => { const [p, q] = [top(i / NU), edge(i / NU)]; const v = j / NV; const sag = Math.min(p[2] - q[2], 14) * 0.42 + 1.4; return [p[0] + (q[0] - p[0]) * v, p[1] + (q[1] - p[1]) * v, p[2] + (q[2] - p[2]) * v - sag * 4 * v * (1 - v) * (1 - 0.35 * v)]; };
    for (let i = 0; i < NU; i++) for (let j = 0; j < NV; j++) {
      gym.color = shade([0.36, 0.40, 0.40], 0.96 + 0.05 * (i % 2));
      const q = [at(i, j), at(i, j + 1), at(i + 1, j + 1), at(i + 1, j)];
      gym.quad(...(s > 0 ? q : q));
    }
    for (let i = 0; i <= NU; i += 1) { gym.color = [0.30, 0.335, 0.335]; for (let j = 0; j < NV; j += 2) { const [p, q] = [at(i, j), at(i, j + 2)]; gym.beam([p[0], p[1], p[2] + 0.1], [q[0], q[1], q[2] + 0.1], 0.35, 0.3); } }
    gym.color = [0.50, 0.49, 0.45]; // the rim and the backs of the stands
    for (let i = 0; i < NU; i++) {
      const [p, q] = [edge(i / NU), edge((i + 1) / NU)];
      gym.beam(p, q, 2.6, 1.8);
      const low = (r) => [r[0] * 0.86, r[1] * 0.86, 3];
      gym.color = [0.46, 0.45, 0.41];
      gym.quad(low(p), low(q), [q[0], q[1], q[2] - 2.6], [p[0], p[1], p[2] - 2.6]);
      gym.color = [0.05, 0.05, 0.05];
      gym.quad([p[0] * 0.985, p[1] * 0.985, p[2] - 2.7], [q[0] * 0.985, q[1] * 0.985, q[2] - 2.7], [q[0] * 0.985, q[1] * 0.985, q[2] - 0.6], [p[0] * 0.985, p[1] * 0.985, p[2] - 0.6], Array(4).fill(LAMP));
      gym.color = [0.50, 0.49, 0.45];
    }
    gym.color = [0.54, 0.53, 0.49]; // mast, main cable, anchor
    gym.prism([[-3.2, -1.5], [0, -3.2], [3.2, -1.5], [3.2, 1.5], [0, 3.2], [-3.2, 1.5]].map(([u, v]) => [s * M + u, v]), 0, 42.5, { top: 0.72, about: [s * M, 0] });
    gym.box([s * (M + 47), 0, 0], [16, 13, 6]);
    gym.color = [0.42, 0.43, 0.42];
    for (const e of [-1, 1]) { for (let i = 0; i < 24; i++) { const [a, c] = [-M + (2 * M * i) / 24, -M + (2 * M * (i + 1)) / 24]; gym.beam([a, e * lens(a), cable(a) + 0.35], [c, e * lens(c), cable(c) + 0.35], 0.8, 0.8); } gym.beam([s * M, e * 1.2, 40.6], [s * (M + 46), e * 3, 5], 0.8, 0.8); }
    for (let i = 1; i < 24; i++) { const x = -M + (2 * M * i) / 24; gym.beam([x, -lens(x), cable(x) + 0.7], [x, lens(x), cable(x) + 0.7], 0.4, 0.4); }
  }
  for (let i = 0; i < 24; i++) { const [a, c] = [-M + (2 * M * i) / 24, -M + (2 * M * (i + 1)) / 24]; gym.color = [0.10, 0.115, 0.125]; gym.quad([a, -lens(a), cable(a) + 0.2], [c, -lens(c), cable(c) + 0.2], [c, lens(c), cable(c) + 0.2], [a, lens(a), cable(a) + 0.2], Array(4).fill(LAMP)); }
  const hall = gym.mesh(stuff({ key: "yoyogi", rough: 0.07, gloss: 0.06, lamp: [2.0, 1.45, 0.85], side: T.DoubleSide }));
  hall.position.set(GX, GY, 4);
  const court = ground({ key: "court", land: ["flags"], size: 330, z: 3.6, color: `w -= ${v2(YOYOGI)}; float r = length(w * vec2(0.8, 1.0)); c = flags(w, px, 3.2) * 1.02; vec3 lawn = vec3(0.095, 0.135, 0.045) * (0.8 + 0.4 * vnoise(w * 0.6)); c = mix(c, lawn, ss(112.0, 113.0, r)); float walk = min(abs(w.y + 0.25 * w.x + 128.0), abs(w.x - 150.0)); c = mix(vec3(0.42, 0.40, 0.36), c, ss(6.0, 6.4, max(walk, 113.0 - r)));` });
  court.position.x = GX;
  court.position.y = GY;
  const people = strollers(420, (r) => { const a = r(0, TAU); const d = r(94, 150); return [GX + d * 1.2 * Math.cos(a), GY + d * Math.sin(a), 3.6]; }, { seed: 21, tones: DRESS.bright, stride: 16 });
  const avenue = trees(Array.from({ length: 330 }, () => { const a = rnd(0, TAU); const d = rnd(146, 325); return [GX + d * 1.15 * Math.cos(a), GY + d * Math.sin(a), rnd(8, 15), 3.6]; }).filter(([x, y]) => Math.abs(y - GY + 0.25 * (x - GX) + 128) > 12 && Math.abs(x - GX - 150) > 12), { fine: true, tones: LEAF });
  const lamps = new Builder();
  for (let i = 0; i < 44; i++) { const a = (TAU * i) / 44; const [x, y] = [GX + 130 * Math.cos(a), GY + 106 * Math.sin(a)]; lamps.box([x, y, 7.4], [0.5, 0.5, 0.5]); }
  const town = [];
  for (let i = 0; i < 1500; i++) { const a = rnd(0, TAU); const d = 350 + 1400 * rnd() ** 1.3; town.push([GX + d * Math.cos(a), GY + d * Math.sin(a), 3, 0.35 + (rnd() < 0.5 ? 0 : Math.PI / 2), rnd(9, 20), rnd(8, 15)]); }
  const homes2 = flock(hut.geometry(), old.material, town, () => shade(WOOD[Math.floor(rnd() * 4)], rnd(0.8, 1.2)));
  const yoyogi = group(hall, court, people, avenue, lamps.mesh(beacon([3.4, 2.4, 1.2], { night: 1, day: 0 }), { cast: false }), homes2);
  scene.add(yoyogi);

  water.hide = [plaza, crowd, visitors, people, cars, parkTrees, interior];

  // --- the flight ----------------------------------------------------------------------------------------------------------------------------------------

  const L = from(3) - LINK / 2; // the middle of the link we stop at
  const [U, V] = SPOT;
  const face = U - WIDE / 2;
  const shots = [
    [
      [0, 1700, -2300, 150, -900, 1800, 60, 50],
      [12, 700, -1500, 330, -700, 2400, 40, 52],
    ],
    [
      [12, 200, -3600, 4200, 100, 2600, 0, 52],
      [18, 0, -2600, 6400, 60, 1200, 0, 56],
      [24, 0, -3200, 7400, 0, -1500, 0, 62],
    ],
    [
      [24, 3400, 2700, 1500, 300, -1800, 0, 52],
      [31, 4200, -1200, 1700, 0, -5200, 0, 54],
      [37, 4700, -4700, 1900, -300, -8600, 0, 56],
    ],
    [
      [37, -HALF + 7, L + 1500, 45, -HALF + 4, L + 1100, 47, 62],
      [43, -HALF + 10, L + 780, 52, -HALF + 40, L + 300, 58, 62],
      [49, -HALF + 90, L + 330, 96, 60, L - 200, 80, 62],
    ],
    [
      [49, -102, L + 760, 14, -40, L + 300, 70, 66],
      [55, 0, L + 330, 42, 30, L - 150, 96, 66],
      [61, 16, L - 90, 108, 60, L - 700, 120, 64],
    ],
    [
      [61, -4300, L + 620, 210, U, V + 100, 40, 48],
      [67, -3300, L - 60, 120, U, V + 60, 50, 50],
      [73, -2150, V - 330, 60, U - 30, V, 62, 56],
    ],
    [
      [73, face + 6, V - 250, 62, face + 85, V - 150, 50, 56],
      [79, face + 46, V - 110, 66, face + 118, V - 20, 60, 56],
      [84, face + 74, V + 40, 84, face + 140, V + 150, 78, 58],
    ],
    [
      [84, U + 12, V - 345, 16, U, V, 34, 66],
      [94, U + 14, V - 60, 40, U - 3, V + 320, 48, 70],
    ],
    [
      [94, ...S(980, -1050, 120), ...S(-160, -40, 30), 48],
      [106, ...S(560, -420, 190), ...S(-460, 100, 30), 54],
    ],
    [
      [106, GX + 215, GY - 190, 46, GX, GY, 16, 50],
      [112, GX + 50, GY - 205, 48, GX, GY, 19, 50],
      [120, GX - 140, GY - 156, 24, GX + 4, GY, 22, 52],
    ],
  ];

  return flight({
    f, scene, sky, shots, water,
    fill: { pitch: Math.round(PITCH), wide: Math.round(WIDE), high: Math.round(HIGH) },
    near: (t) => ((t > 37 && t < 61) || (t > 73 && t < 94) ? 0.8 : 6),
    orbit: { target: [0, L, 60], radius: [260, 9000], start: [3200, -2.4, 0.3], low: 6, fov: 50 },
    hours: [[0, 7.6], [12, 8.4], [12.1, 9.4], [24, 10.4], [24.1, 8.8], [37, 10.2], [37.1, 8.4], [49, 9], [49.1, 9.6], [61, 10.6], [61.1, 14.8], [73, 15.4], [73.1, 14.4], [84, 15], [84.1, 12.2], [94, 12.8], [94.1, 15.6], [106, 16.4], [106.1, 16.8], [120, 17.9]],
    declination: [[0, -4], [94, -4], [106, -4], [120, -4]],
    haze: [[0, 7000], [11.9, 7000], [12.1, 16000], [37, 16000], [37.1, 11000], [73, 11000], [94, 9000], [94.1, 6500], [106, 5200], [106.1, 6000], [120, 6000]],
    exposure: [[0, 1.15], [24, 1.1], [37, 1.1], [61, 1.15], [84, 1.15], [84.1, 1.9], [94, 1.7], [94.1, 1.15], [106, 1.15], [106.1, 1.2], [120, 2.1]],
    bloom: [[0, 0.3], [106, 0.3], [120, 0.6]],
    light: { tint: 1.45 },
    each({ t, free }) {
      const at = (a, b) => !free && t >= a && t < b;
      now.value = free || t > 37 ? 99 : t < 24 ? -9 : -0.6 + 15.5 * ((t - 24) / 11.5);
      const [works_, shore, end] = [at(24, 94), at(94, 106), at(106, 999)];
      for (const m of [axis, arms, CORES, BLOCKS, ...HOUSING]) m.visible = free || works_;
      cars.visible = free || at(36.9, 94);
      visitors.visible = free || at(33, 94);
      interior.visible = free || at(73, 94);
      plaza.visible = parkTrees.visible = free || at(37, 73);
      boats2.visible = at(61, 84);
      industry.visible = shore;
      fill.now.value = shore ? (t - 94) * 0.95 : -9;
      yoyogi.visible = end;
      old.visible = offices31.visible = mast.visible = free || t < 60 || end;
      sails.visible = !end;
      uRing.value = at(12, 24) ? smooth(12.6, 19.5, t) : 0;
      uLine.value = at(12, 24) ? smooth(20, 23.7, t) : 0;
      line.visible = uLine.value > 0;
      water.mesh.visible = !at(84, 94) && !end;
      air.uCloud.value = at(12, 37) ? 0.15 : 0.45;
      sky.focus.set(...(at(0, 12) ? [-300, 800, 0] : at(12, 24) ? [0, 2000, 0] : at(24, 37) ? [0, ramp([[24, 0], [37, -7000]], t), 0] : at(37, 61) ? [-100, L + 200, 0] : at(61, 73) ? [U, V, 0] : at(73, 94) ? [U, V, 40] : shore ? [SX, SY, 0] : end ? [GX, GY, 0] : [0, L, 0]));
      sky.reach = at(0, 12) ? 1500 : at(12, 24) ? 2600 : at(24, 37) ? 3600 : at(37, 61) ? 900 : at(61, 73) ? 900 : at(73, 94) ? 330 : shore ? 1300 : end ? 210 : 2600;
      return { shadows: at(24, 38) || shore };
    },
  });
}
