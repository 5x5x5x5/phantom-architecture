// Crystal Island: a glass tent hung on a net of ribs, with terraces standing inside it.
//
// The surface is one curve turned about the mast. The ribs and the panes lie on it along
// two families of lines, each of which winds a fixed angle for every metre it climbs. x
// runs east and y north, from the foot of the mast.

import { Air, air } from "./air.js";
import { Builder, TAU, cross, dice, sub, unit } from "./build.js";
import { CLAD, DRESS, LAMP, T, beacon, boat, flight, flock, ground, group, person, puffs, rooms, shade, shader, slice, smooth, strollers, stuff, traffic, trees } from "./kit.js";
import { from, sisters } from "./moscow.js";
import { buildings, shores, town } from "./newyork.js";
import { Water } from "./water.js";

export const stops = [
  { t: 0, title: "The largest building in the world", text: "At the end of 2007 Foster + Partners made public a design for the south of Moscow, and described it so. It has two and a half million square metres, more than half of them below ground." },
  { t: 12, title: "It is a tent", text: "A mast {height} m high stands in the middle of a circle {diameter} m across. Two sets of ribs sweep down from it in opposite directions, crossing as they go. The glass is hung on the net. The Eiffel Tower is to the same scale." },
  { t: 25, title: "A star", text: "The ribs spread at the bottom and meet the ground in pairs. The lines go on into the park." },
  { t: 35, title: "What was to be in it", text: "900 apartments, 3,000 hotel rooms, offices, shops, a school for 500 children, a cinema, a museum and three theatres. Which goes where is our guess. Below are some 14,000 cars." },
  { t: 48, title: "Two skins", text: "The buildings inside have walls of their own. The tent stands clear of them, and the space between keeps out the worst of the winter." },
  { t: 60, title: "January", text: "In the cold months the panels were to close and hold the warmth. It was to be a covered city, for a place where people spend much of the year hurrying between doors." },
  { t: 72, title: "July", text: "In summer they were to open, and the air would rise through. The streaks show the way it was meant to go." },
  { t: 83, title: "300 metres", text: "There were to be decks for looking out at 150 and 300 metres. The Kremlin is 7.5 km away, in front of us." },
  { t: 93, title: "October 2008", text: "Moscow’s boom depended on borrowed money. A few weeks after Lehman Brothers failed, the city withdrew the developer’s rights to the site. No work had been done on the ground." },
  { t: 104, title: "Dream Island", text: "An amusement park opened on part of the site in February 2020, with glass domes and a façade of fairy-tale castles. Both schemes were for a warm place to spend money in the winter. This one has rides." },
  { t: 114, title: "Neither indoors nor out", text: "Nobody has much experience of a public room on that scale. The nearest thing is Khan Shatyr, a tent a third as high that the same office finished in Astana in 2010. It has shops, and near the top a beach with sand from the Maldives." },
];

const GREY = [0.62, 0.62, 0.60];
const WHITE = [0.74, 0.75, 0.75];
const mix = (a, b, k) => a.map((v, i) => v + (b[i] - v) * k);
const uSnow = { value: 0 };
const uOpen = { value: 0 };
const uCut = { value: -1e5 }; // everything nearer than this is taken away
const TRENCH = "abs(vWorld.x) < 313.0 && vWorld.y < uCut && vWorld.y > uCut - 150.0"; // the ground taken out in front of the cut
const SNOWY = { snow: "uSnow", uniforms: { uSnow }, head: "uniform float uSnow;\n" };

/** Add a few lines to the start of a material's vertex shader. */
const bend = (m, key, decl, code, uniforms) => {
  const [was, old] = [m.onBeforeCompile, m.customProgramCacheKey?.() ?? ""];
  m.onBeforeCompile = (s, r) => {
    was?.call(m, s, r);
    Object.assign(s.uniforms, uniforms);
    s.vertexShader = s.vertexShader.replace("#include <common>", `#include <common>\n${decl}`).replace("#include <begin_vertex>", `#include <begin_vertex>\n${code}`);
  };
  m.customProgramCacheKey = () => old + key;
  return m;
};

export async function make({ facts, load, stage }) {
  const f = facts["crystal-island"];
  const { height: H, diameter: D } = f.size;
  const { tent, twist, ribs: N, decks, storeys, lodge } = f.shape;
  const plan = await load("nagatino.json");
  stage.camera.far = 40000;
  const scene = new T.Scene();
  const sky = new Air(scene, { ground: [0.19, 0.20, 0.16], shadow: 900, map: 3072 });
  const rnd = dice(2007);
  const place = (...items) => { const g = group(...items); scene.add(g); return g; };
  const water = new Water({ size: 26000, height: -3, deep: [0.020, 0.034, 0.030], swell: 0.5, wide: 0.6, uniforms: { uCut }, head: "uniform float uCut;", hole: `uCut > -400.0 && ${TRENCH}` });
  scene.add(water.mesh);

  // --- the curve and the lines on it -----------------------------------------------------------------------------

  const top = tent.at(-1)[0];
  const round = (z) => { // the radius at a height
    let i = 0;
    while (i + 2 < tent.length && z > tent[i + 1][0]) i++;
    const [[z0, r0], [z1, r1]] = [tent[i], tent[i + 1]];
    return Math.exp(Math.log(r0) + ((Math.log(r1) - Math.log(r0)) * (z - z0)) / (z1 - z0));
  };
  const rad = Math.PI / 180;
  const W = twist * rad;
  const at = (a, z, k = 0) => { const r = round(z) + k; return [r * Math.cos(a), r * Math.sin(a), z]; };
  const point = (i) => (TAU * (i + 0.25)) / N; // where the points of the star are
  const ENTRY = point(8); // the one that we come in by
  const [ux, uy] = [Math.cos(ENTRY), Math.sin(ENTRY)];
  const levels = [0]; // heights a few metres apart along the curve
  while (levels.at(-1) < top) { const z = levels.at(-1); const slope = (round(z) - round(z + 0.1)) / 0.1; levels.push(Math.min(z + 7 / Math.hypot(1, slope), top)); }
  const upTo = (z0, z1) => [z0, ...levels.filter((z) => z > z0 + 0.2 && z < z1 - 0.2), z1];
  const GLSL_TENT = `float tent_(float z){ ${tent.slice(1).map(([z1, r1], i) => `if (z < ${z1.toFixed(1)}) return exp(mix(${Math.log(tent[i][1]).toFixed(5)}, ${Math.log(r1).toFixed(5)}, (z - ${tent[i][0].toFixed(1)}) / ${(z1 - tent[i][0]).toFixed(1)}));`).join(" ")} return ${tent.at(-1)[1].toFixed(1)}; }`;

  // The net goes up a family at a time: `born` says when, and `uNet` is how far on we are.
  const uNet = { value: 1e3 };
  const net = new Builder();
  const born = [];
  const rib = (a0, d, z0, z1, thick, when) => {
    const n = net.p.length / 3;
    const path = upTo(z0, z1);
    const line = path.map((z) => at(a0 + d * W * z, z, 0.3));
    if (z0 === 0) line.unshift(at(a0 - d * 0.004, 0, 9).map((v, i) => (i === 2 ? -2.2 : v))); // the foot runs into the ground
    net.tube(line, (k) => thick * (1.25 - 0.55 * k), thick > 1 ? 8 : 5);
    for (let i = n; i < net.p.length / 3; i++) born.push(when + (1 - net.p[i * 3 + 2] / top) * 3);
  };
  net.color = [0.80, 0.81, 0.81];
  for (const d of [-1, 1]) {
    for (let i = 0; i < N; i++) rib(point(i), d, 0, top, 1.35, d < 0 ? 0 : 3);
    for (let i = 0; i < 2 * N; i++) rib((TAU * (i + 0.5)) / (2 * N), d, 13, decks[0][0], 0.6, d < 0 ? 1.4 : 4.4);
  }
  for (const z of [24, 48, 72, 96, 120, 150, 175, 200, 225, 250, 275, top]) {
    const n = net.p.length / 3;
    net.tube(Array.from({ length: 96 }, (_, i) => at((TAU * i) / 96, z)), z === top || z === 150 ? 0.9 : 0.4, 5, true);
    for (let i = n; i < net.p.length / 3; i++) born.push(7.4 + (1 - z / top) * 2);
  }
  const lattice = net.geometry();
  lattice.setAttribute("born", new T.Float32BufferAttribute(born, 1));
  const RISE = [["uniform float uNet; attribute float born;", "if (uNet < born) transformed = vec3(0.0, 0.0, -9000.0);", { uNet }]][0];
  const netMesh = new T.Mesh(lattice, bend(stuff({ key: "net", rough: 0.03, gloss: 0.12, ...SNOWY, snow: "uSnow * 0.8" }), "net", ...RISE));
  netMesh.customDepthMaterial = bend(new T.MeshDepthMaterial(), "net", ...RISE);
  netMesh.castShadow = netMesh.receiveShadow = true;
  netMesh.frustumCulled = false;

  // The panes are the lozenges between the lines, sixty to a round.
  const step = 3 / twist; // the height from one crossing to the next
  const panes = new Builder();
  panes.color = [0.16, 0.20, 0.22];
  const hinge = [];
  const K = Math.floor(decks[0][0] / step) - 1;
  for (let k = 1; k <= K; k++)
    for (let m = (k + 1) % 2; m < 120; m += 2) {
      const off = Math.min(...Array.from({ length: N }, (_, i) => { const d = Math.abs(((m * 3 + 3 - 360 * ((i + 0.25) / N) + 540) % 360) - 180) / 3; return d; }));
      if (off > k - 1 + 0.01 || (k === 1 && off < 0.5)) continue; // open between the points, and at their tips
      const n = k < 12 ? 4 : 2;
      const here = (s, t) => at((m * 3 + 3 + 3 * (s - t)) * rad, Math.max(step * (k - 1 + s + t), 0.02));
      const L = Math.hypot(...sub(here(1, 0), here(0, 0)));
      const loose = k > 6 && rnd() < 0.42 ? rnd(0.05, 0.95) : -1;
      const face = unit(cross(sub(here(1, 0), here(0, 1)), sub(here(1, 1), here(0, 0))));
      const reach = Math.min(L * 0.42, 5);
      const c0 = panes.p.length / 3;
      for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) { const q = [[i, j], [i + 1, j], [i + 1, j + 1], [i, j + 1]].map(([a, b]) => [a / n, b / n]); panes.quad(...q.map(([s, t]) => here(s, t)), q.map(([s, t]) => [s * L, t * L, L, (k * 0.618 + m * 0.377) % 1])); }
      for (let i = c0; i < panes.p.length / 3; i++) hinge.push(face[0] * reach, face[1] * reach, face[2] * reach, loose < 0 ? -1 : loose);
    }
  // below each rib, down to the ground, and a wall with doors near the tip of each point
  const DOOR = 4.4;
  const curtain = new Builder();
  curtain.color = [0.16, 0.20, 0.22];
  for (let i = 0; i < N; i++) {
    for (const d of [-1, 1]) {
      const path = upTo(1.2, 180 / N / twist);
      let u = 0;
      for (let k = 0; k + 1 < path.length; k++) {
        const [p, q] = [path[k], path[k + 1]].map((z) => at(point(i) + d * W * z, z));
        const w = Math.hypot(q[0] - p[0], q[1] - p[1]);
        curtain.quad([p[0], p[1], 0], [q[0], q[1], 0], q, p, [[u, 0, 5, 0.3], [u + w, 0, 5, 0.3], [u + w, q[2], 5, 0.3], [u, p[2], 5, 0.3]]);
        u += w;
      }
    }
    const r = round(DOOR);
    for (let k = -8; k < 8; k++) {
      const [a, b] = [k, k + 1].map((v) => point(i) + (v / 8) * W * DOOR);
      const low = k === -1 || k === 0 ? 2.9 : 0;
      curtain.quad([r * Math.cos(a), r * Math.sin(a), low], [r * Math.cos(b), r * Math.sin(b), low], [r * Math.cos(b), r * Math.sin(b), DOOR], [r * Math.cos(a), r * Math.sin(a), DOOR], [[k * 2.4, low, 5, 0.3], [k * 2.4 + 2.4, low, 5, 0.3], [k * 2.4 + 2.4, DOOR, 5, 0.3], [k * 2.4, DOOR, 5, 0.3]]);
    }
  }
  const PANE = /* glsl */ `
    { float L = vAux.z, bars = L / ceil(L / 3.3); vec2 e = min(vAux.xy, L - vAux.xy); float hang = step(0.0, vAux.w);
      float frame = max(edge(0.16 - min(e.x, e.y), px), max(line(vAux.x, bars, 0.045, px), line(vAux.y, bars, 0.045, px)));
      float drift = uSnow * ss(0.62, 0.95, N.z + 0.25 * (fbm(vWorld.xy * 0.05) - 0.5)) * 0.85;
      c = mix(c * (0.75 + 0.5 * vAux.w), vec3(0.66, 0.67, 0.67), frame); c = mix(c, vec3(0.76, 0.79, 0.84), drift);
      diffuseColor.a = clamp(max(max(0.17 + 0.05 * vAux.w, frame * 0.95), drift), 0.0, 1.0); pane = 1.0 - max(frame, drift); under_ = drift * step(0.0, dot(vWorld - cameraPosition, N)); }`;
  const clear = (key, o = {}) => stuff({ key, rough: 0, transparent: true, depthWrite: false, side: T.DoubleSide, uniforms: { uSnow }, head: "uniform float uSnow; float under_ = 0.0;\n", color: PANE, glow: "outgoingLight += (uHorizon * 0.8 + uCloudLit * 0.25) * under_; { float g_ = pow(1.0 - abs(dot(look, worldN)), 4.0); diffuseColor.a = max(diffuseColor.a, 0.85 * g_ * pane); }", ...o });
  const SWING = ["uniform float uOpen, uNet; attribute vec4 hinge;", "{ float k = smoothstep(hinge.w * 0.6, hinge.w * 0.6 + 0.4, uOpen) * step(0.0, hinge.w); transformed += hinge.xyz * k * (1.0 - (aux.x + aux.y) / (2.0 * aux.z)); if (uNet < 10.0 + (1.0 - position.z / 150.0) * 2.6) transformed = vec3(0.0, 0.0, -9000.0); }", { uOpen, uNet }];
  const skin = panes.geometry();
  skin.setAttribute("hinge", new T.Float32BufferAttribute(hinge, 4));
  const skinMesh = new T.Mesh(skin, bend(clear("panes"), "swing", ...SWING));
  skinMesh.frustumCulled = false;
  skinMesh.renderOrder = 3;
  const curtains = curtain.mesh(clear("curtain", { color: /* glsl */ `
    { float frame = max(max(line(vAux.x, 2.4, 0.05, px), line(vAux.y, 4.4, 0.06, px)), edge(0.12 - vAux.y, px)); c = mix(c, vec3(0.66, 0.67, 0.67), frame); diffuseColor.a = max(0.2, frame * 0.95); pane = 1.0 - frame; }` }), { cast: false });
  curtains.renderOrder = 2;

  // --- the mast and the decks ----------------------------------------------------------------------------------------

  const mast = new Builder();
  const boards = new Builder();
  mast.color = [0.70, 0.71, 0.71];
  mast.lathe([[6, 0], [4, top], [4, 300]], [0, 0, 0], 24);
  mast.lathe([[3.4, 305], [2.2, 380], [0.4, H]], [0, 0, 0], 16);
  for (let i = 0; i < 3; i++) { mast.color = [0.55, 0.57, 0.58]; mast.lathe([[2.7 - i * 0.5, 335 + i * 32], [2.9 - i * 0.5, 336 + i * 32], [2.7 - i * 0.5, 337 + i * 32]], [0, 0, 0], 16); }
  for (const [z, r] of decks) {
    mast.color = [0.55, 0.56, 0.56];
    mast.lathe([[r - 1.4, z - 0.6], [r, z], [r, z + 0.5]], [0, 0, 0], 64);
    mast.lathe([[r, z + 4.4], [r, z + 5]], [0, 0, 0], 64);
    mast.lathe([[r - 1.4, z - 0.6], [z > 200 ? 3 : 21, z - 0.6]], [0, 0, 0], 64, { flip: 1 });
    boards.color = [0.36, 0.30, 0.235];
    boards.lathe([[r, z + 5], [z > 200 ? 3 : 21, z + 5]], [0, 0, 0], 64);
    mast.color = [0.70, 0.71, 0.71];
    const m = Math.round((TAU * r) / 1.6);
    for (let i = 0; i < m; i++) mast.beam([(r - 0.25) * Math.cos((TAU * i) / m), (r - 0.25) * Math.sin((TAU * i) / m), z + 5], [(r - 0.25) * Math.cos((TAU * i) / m), (r - 0.25) * Math.sin((TAU * i) / m), z + 6.15], 0.05, 0.05, undefined, false);
    for (const [q, thick] of [[1.15, 0.08], [0.6, 0.03]]) mast.tube(Array.from({ length: 64 }, (_, i) => [(r - 0.25) * Math.cos((TAU * i) / 64), (r - 0.25) * Math.sin((TAU * i) / 64), z + 5 + q]), thick / 2, 5, true);
  }
  const drum = new Builder(); // the rooms in the decks
  drum.color = GREY;
  for (const [z, r] of decks) for (let i = 0; i < 64; i++) { const [a, b] = [(TAU * i) / 64, (TAU * (i + 1)) / 64]; const w = (r - 0.15) * (b - a); const P = (q, h) => [(r - 0.15) * Math.cos(q), (r - 0.15) * Math.sin(q), h]; drum.quad(P(a, z + 0.5), P(b, z + 0.5), P(b, z + 4.4), P(a, z + 4.4), [[i * w, 0.12, 4, CLAD.FULL], [i * w + w, 0.12, 4, CLAD.FULL], [i * w + w, 0.98, 4, CLAD.FULL], [i * w, 0.98, 4, CLAD.FULL]]); }
  const wall = rooms("terraces", { rough: 0.05 });
  const mastMesh = group(mast.mesh(stuff({ key: "mast", rough: 0.05, ...SNOWY, snow: "uSnow * step(300.0, vWorld.z)" })), drum.mesh(wall), boards.mesh(stuff({ key: "boards", rough: 0.12, course: [2.4, 0.2, 0.45] })));
  const starry = beacon([5, 0.4, 0.25], { night: 1, day: 0.25 });
  const warn = new Builder();
  for (const z of [H - 1, 380, 330]) warn.lathe([[0, z - 1], [z > 440 ? 1.1 : 3.4, z], [0, z + 1]], [0, 0, 0], 8);
  mastMesh.add(warn.mesh(starry, { cast: false }));

  // --- the buildings inside -----------------------------------------------------------------------------------------------

  const WELL = 20; // the court down the middle
  const block = new Builder();
  const lawn = new Builder();
  const SIDES = 96;
  const spots = [];
  storeys.forEach((r, i) => {
    const z = i * 8;
    block.color = shade(GREY, 0.95 + 0.08 * (i % 2));
    for (let s = 0; s < SIDES; s++) {
      const [a, b] = [(TAU * s) / SIDES, (TAU * (s + 1)) / SIDES];
      const P = (q, h, k = r) => [k * Math.cos(q), k * Math.sin(q), h];
      const w = r * (b - a);
      block.quad(P(a, z), P(b, z), P(b, z + 8), P(a, z + 8), [[s * w, 0, 4, CLAD.FULL], [s * w + w, 0, 4, CLAD.FULL], [s * w + w, 2, 4, CLAD.FULL], [s * w, 2, 4, CLAD.FULL]]);
      const v = WELL * (b - a);
      block.quad(P(b, z, WELL), P(a, z, WELL), P(a, z + 8, WELL), P(b, z + 8, WELL), [[-s * v - v, 0, 4, CLAD.STRIP], [-s * v, 0, 4, CLAD.STRIP], [-s * v, 2, 4, CLAD.STRIP], [-s * v - v, 2, 4, CLAD.STRIP]]);
    }
    const next = storeys[i + 1] ?? WELL;
    if (next < r) { lawn.color = [0.5, 0.5, 0.5]; lawn.lathe([[r + 0.5, z + 8], [next, z + 8]], [0, 0, 0], SIDES); if (i < 17) spots.push([r, next, z + 8]); }
    block.color = WHITE;
    block.lathe([[r - 0.2, z + 7.3], [r + 0.6, z + 7.5], [r + 0.6, z + 8.5], [r + 0.3, z + 8.5], [r + 0.3, z + 8]], [0, 0, 0], SIDES);
  });
  const [n0, f0, wide, tall] = lodge;
  const lodges = new Builder();
  for (let i = 0; i < N; i++) {
    const mid = (TAU * (i + 0.75)) / N;
    const arc = (r, a, b, n) => Array.from({ length: n + 1 }, (_, k) => { const q = a + ((b - a) * k) / n; return [r * Math.cos(q), r * Math.sin(q)]; });
    const ring = [...arc(f0, mid - wide, mid + wide, 6), ...arc(n0, mid + wide, mid - wide, 6)];
    let u = 0;
    lodges.color = GREY;
    ring.forEach((p, k) => { const q = ring[(k + 1) % ring.length]; const w = Math.hypot(q[0] - p[0], q[1] - p[1]); lodges.quad([...p, 0], [...q, 0], [...q, tall], [...p, tall], [[u, 0, tall / 3, CLAD.FULL], [u + w, 0, tall / 3, CLAD.FULL], [u + w, 3, tall / 3, CLAD.FULL], [u, 3, tall / 3, CLAD.FULL]]); u += w; });
    lodges.color = [0.115, 0.13, 0.062];
    lodges.flat(ring, [], (q) => [...q, tall], [0, 0, 1], () => [0, 0, -1, 0]);
  }
  const terraces = group(
    block.mesh(wall),
    lawn.mesh(stuff({ key: "lawn", rough: 0.1, color: /* glsl */ `
      { float a = atan(vLocal.y, vLocal.x), r = length(vLocal.xy), bed = ss(0.42, 0.50, vnoise(vec2(a * 9.0, vLocal.z)) * 0.6 + 0.4 * vnoise(vec2(a * 31.0, r * 0.12)));
        vec3 deck_ = vec3(0.42, 0.34, 0.25) * (0.85 + 0.25 * hash1(vec2(floor(r / 0.3), vLocal.z))); vec3 grass = mix(vec3(0.075, 0.13, 0.035), vec3(0.13, 0.18, 0.055), vnoise(vLocal.xy * 0.4)) * (0.75 + 0.5 * vnoise(vLocal.xy * 2.5)); c = mix(deck_, grass, bed); }` })),
  );
  const lodgeMesh = lodges.mesh(rooms("lodges", { ...SNOWY, rough: 0.05, snow: "uSnow" }));
  const onRing = (r, a, z) => [r * Math.cos(a), r * Math.sin(a), z];
  const shrubs = [];
  for (const [r, next, z] of spots) { const n = Math.floor((TAU * r) / 15); for (let i = 0; i < n; i++) { const a = (TAU * (i + rnd(-0.3, 0.3))) / n; const room = Math.min(r - next, 9); if (room < 2.6) continue; const p = onRing(next + room * rnd(0.55, 0.85), a, z); shrubs.push([p[0], p[1], Math.min(rnd(2.6, 5.6), (round(Math.min(z + 6, 149)) - r) * 1.1 + 2.4), z]); } }
  const inTongue = (r, a) => { const d = Math.min(...Array.from({ length: N }, (_, i) => Math.abs(Math.atan2(Math.sin(a - point(i)), Math.cos(a - point(i)))))); const z = r > f0 - 20 ? 0 : 0; void z; let lo = 0; while (lo < 25 && round(lo) > r) lo += 0.5; return d < W * lo - 0.02 ? lo : 0; }; // the head room, or nothing
  const garden = [];
  const G0 = ENTRY - 0.95; // where the climb through the terraces starts
  for (let i = 0; i < 9000 && garden.length < 330; i++) {
    const [r, a] = [rnd(153, 262), rnd(0, TAU)];
    const high = r < 186 ? round(0) && 22 : inTongue(r, a);
    if (high < 6) continue;
    const near = Math.min(...Array.from({ length: N }, (_, k) => r * Math.abs(Math.sin(a - point(k)) * (Math.cos(a - point(k)) > 0 ? 1 : 9))));
    if (near < 4.6 || (r > 150 && r < 192 && a > G0 - 0.06 && a < G0 + 0.36) || (r > n0 - 3 && r < f0 + 3 && !inTongue(r, a))) continue;
    garden.push([r * Math.cos(a), r * Math.sin(a), Math.min(rnd(5, 13), high * 0.8), 0]);
  }
  const GREENS = [[0.085, 0.15, 0.04], [0.11, 0.17, 0.05], [0.07, 0.125, 0.035], [0.14, 0.19, 0.06]];
  const indoors = group(trees(garden, { tones: GREENS, fine: true }), trees(shrubs.filter((p) => p[3] < 60), { tones: GREENS, seed: 5, fine: true }), trees(shrubs.filter((p) => p[3] > 60), { tones: GREENS, seed: 5 }));
  const PEOPLE = [...DRESS.bright, ...DRESS.dark];
  const strolls = [];
  const along = (r, a, z, len) => { const b = a + len / r; strolls.push({ from: onRing(r, a, z), to: onRing(r, b, z), back: true, speed: rnd(0.8, 1.3), phase: rnd(), size: rnd(0.93, 1.06), tint: PEOPLE[Math.floor(rnd() * PEOPLE.length)] }); };
  for (const [r, next, z] of spots) if (r - next > 3) for (let i = 0; i < 24; i++) along(Math.min(r - 0.8, next + rnd(1, 2.4)), rnd(0, TAU), z + 0.02, rnd(3, 9));
  for (let i = 0; i < 260; i++) along(rnd(153, 180), rnd(0, TAU), 0.12, rnd(4, 16));
  for (let i = 0; i < N * 24; i++) { const a = point(i % N); const [r0, r1] = [rnd(170, 262), rnd(170, 262)]; const w = (rnd() < 0.5 ? -1 : 1) * rnd(1.6, 3.7); const P = (r) => [r * Math.cos(a) - w * Math.sin(a), r * Math.sin(a) + w * Math.cos(a), 0.12]; strolls.push({ from: P(r0), to: P(r1), back: true, speed: rnd(0.9, 1.4), phase: rnd(), tint: PEOPLE[Math.floor(rnd() * PEOPLE.length)] }); }
  const folk = traffic(person(), strolls, { shade: 0, bob: 0.04 });
  const lookers = [];
  for (const [z, r] of decks) for (let i = 0; i < (r > 20 ? 150 : 17); i++) { const a = rnd(0, TAU); if (r < 20 && Math.abs(Math.atan2(Math.sin(a - 2.09), Math.cos(a - 2.09))) < 0.34) continue; const q = r > 20 && i % 3 ? rnd(24, r - 1) : r - 0.75; lookers.push({ from: onRing(q, a, z + 5), turn: a + rnd(-0.5, 0.5), tint: PEOPLE[Math.floor(rnd() * PEOPLE.length)], size: rnd(0.93, 1.06) }); }
  const watchers = traffic(person(), lookers, { shade: 0 });
  const lampPosts = new Builder();
  const lampHeads = new Builder();
  const lampFor = (x, y, z = 0, h = 4) => { lampPosts.color = [0.16, 0.17, 0.18]; lampPosts.beam([x, y, z], [x, y, z + h], 0.1, 0.1); lampHeads.lathe([[0, -0.22], [0.24, 0], [0, 0.22]], [x, y, z + h + 0.15], 7); };
  for (let i = 0; i < N; i++) for (let k = 0; k < 8; k++) for (const s of [-1, 1]) { const r = 176 + k * 11; const a = point(i); lampFor(r * Math.cos(a) - s * 4.4 * Math.sin(a), r * Math.sin(a) + s * 4.4 * Math.cos(a)); }
  for (const [r, next, z] of spots) if (r - next > 3) for (let i = 0; i < 30; i++) lampFor(...onRing(next + 2.8, (TAU * i) / 30, z), 2.4);
  const lamps = group(lampPosts.mesh(stuff({ key: "posts" }), { cast: false }), lampHeads.mesh(beacon([3.4, 2.5, 1.4], { night: 1, day: 0.22 }), { cast: false }));
  const inner = group(indoors, folk, lamps);

  // --- the cut ------------------------------------------------------------------------------------------------------------------

  const REACH = 306; // the cellars run out under the whole circle
  const LEVELS = 5;
  const DEEP = LEVELS * 4;
  const steps = `float steps_(float z){ int i = int(floor(z / 8.0)); ${storeys.map((r, i) => `if (i == ${i}) return ${r.toFixed(2)};`).join(" ")} return 0.0; }`;
  const slab = new T.Mesh(new T.PlaneGeometry(D + 20, 180).rotateX(Math.PI / 2).translate(0, 0, 60), shader({
    uniforms: { uCut },
    vertexShader: "varying vec3 vWorld; uniform float uCut; void main(){ vWorld = vec3(position.x, uCut, position.z); gl_Position = projectionMatrix * viewMatrix * vec4(vWorld, 1.0); }",
    fragmentShader: /* glsl */ `
      varying vec3 vWorld; uniform float uCut; ${steps}
      void main(){
        float r = length(vWorld.xy), z = vWorld.z, px = max(length(fwidth(vWorld)) * 0.7, 1e-3); vec3 c;
        if (z < 0.0) {
          if (r > ${(REACH + 2).toFixed(1)}) { c = mix(vec3(0.20, 0.15, 0.10), vec3(0.28, 0.215, 0.145), fbm(vec2(vWorld.x * 0.03, z * 0.4))); }
          else if (z < ${(-DEEP - 1.5).toFixed(1)}) c = vec3(0.17, 0.13, 0.09);
          else { float f = fract(-z / 4.0) * 4.0; if (uCut > -3.0 && f > 0.35 && z > -${DEEP.toFixed(1)}) discard; c = f > 0.35 ? vec3(0.13, 0.13, 0.135) : vec3(0.55, 0.54, 0.52); }
          c *= 0.55 + uHorizon * 0.9;
        } else {
          float R = steps_(z); if (r > R || r < ${WELL.toFixed(1)}) discard;
          float s = floor(z / 4.0), f = fract(z / 4.0) * 4.0, hs = 4.0, x = vWorld.x, side = sign(x), W_ = 7.5;
          vec3 use; bool big = false;
          if (z < 24.0 && r > 48.0 && r < 92.0 && x < 0.0) { use = vec3(0.60, 0.07, 0.05); big = true; }                       /* theatres */
          else if (z < 16.0 && r > 52.0 && r < 80.0) { use = vec3(0.60, 0.07, 0.05); big = true; }
          else if (z < 16.0 && r > 84.0 && r < 104.0 && x > 0.0) { use = vec3(0.16, 0.09, 0.34); big = true; }                       /* the cinema */
          else if (z < 24.0 && z >= 8.0 && r > 104.0 && x < 0.0) use = vec3(0.36, 0.14, 0.42);                                       /* the museum */
          else if (z < 16.0 && r > 112.0 && x > 0.0) use = vec3(0.20, 0.46, 0.14);                                                /* the school */
          else if (z < 24.0) use = vec3(0.78, 0.42, 0.07);                                                                     /* shops */
          else if (z < 64.0) use = vec3(0.20, 0.36, 0.52);                                                                      /* offices */
          else if (z < 112.0) use = vec3(0.10, 0.46, 0.44);                                                                    /* hotels */
          else use = vec3(0.74, 0.26, 0.10);                                                                                     /* apartments */
          float zb = f, base = 0.35, zw = 16.0; if (big) { hs = x < 0.0 ? 24.0 : 16.0; zb = z; W_ = 1000.0; }
          vec3 d = normalize(vWorld - cameraPosition); d.y = max(d.y, 0.03); vec2 p = vec2(fract(x / W_ + 0.31 * s) * W_, zb);
          if (big) { float a0 = x < 0.0 ? -92.0 : (r > 83.0 ? 84.0 : 52.0), a1 = x < 0.0 ? -48.0 : (r > 83.0 ? 104.0 : 80.0); W_ = a1 - a0; p.x = x - a0; }
          float deep = big ? 26.0 : 9.0, ty = deep / d.y, tx = (d.x > 0.0 ? W_ - p.x : p.x) / max(abs(d.x), 1e-3), tz = max(d.z > 0.0 ? hs - p.y : p.y - base, 0.0) / max(abs(d.z), 1e-3), t = min(ty, min(tx, tz));
          vec3 h = vec3(p.x + d.x * t, d.y * t, p.y + d.z * t);
          vec3 a = t == tz ? (d.z > 0.0 ? vec3(0.62) : use * 0.45 + 0.10) : use * (t == tx ? 0.72 : 1.0);
          if (big) { float seat = 0.25 + 0.45 * (x < 0.0 ? 1.0 - h.x / W_ : h.x / W_) * hs * 0.8; if (h.z < seat) a = use * (0.35 + 0.3 * step(0.5, fract(h.x / 1.4))); }
          else if (t == ty && z > 24.0) a *= 0.72 + 0.5 * step(abs(fract(h.x / 2.5) - 0.5), 0.32) * step(1.0, h.z) * step(h.z, 2.7);
          float glowing = 0.55 + 0.45 * exp(-h.y / 6.0);
          c = a * (uHorizon * 0.55 + vec3(0.62, 0.50, 0.34)) * glowing * 1.35;
          float cutline = max(max(edgeOf(base - zb, px), edgeOf(0.16 - min(p.x, W_ - p.x), px)), edgeOf(0.5 - min(R - r, r - ${WELL.toFixed(1)}), px)); if (big) cutline = max(cutline, edgeOf(z - hs + 0.4, px));
          c = mix(c, vec3(0.80, 0.79, 0.76) * (uHorizon * 0.7 + uCloudLit * 0.35), cutline);
        }
        gl_FragColor = vec4(hazed(c, cameraPosition, vWorld), 1.0); }`.replace("varying vec3 vWorld; uniform float uCut;", "varying vec3 vWorld; uniform float uCut; float edgeOf(float d, float w){ return clamp(d / w + 0.5, 0.0, 1.0); }"),
    side: T.DoubleSide,
  }));
  slab.frustumCulled = false;
  const cellar = new Builder();
  for (let k = 0; k <= LEVELS; k++) { cellar.color = k ? [0.33, 0.33, 0.33] : [0.42, 0.42, 0.41]; cellar.box([0, 34, -k * 4 - (k ? 0 : 0.36)], [REACH * 2, 72, 0.34]); }
  cellar.color = [0.30, 0.30, 0.31];
  cellar.box([0, 70, -DEEP], [REACH * 2, 0.4, DEEP]);
  cellar.color = [0.55, 0.55, 0.54];
  for (let k = 0; k < LEVELS; k++) for (let x = -REACH + 4; x < REACH; x += 16) for (const y of [2, 19, 36]) cellar.box([x, y, -DEEP + k * 4], [0.8, 0.8, 4]);
  cellar.color = [1, 0.9, 0.7];
  for (let k = 0; k < LEVELS; k++) for (let x = -REACH + 12; x < REACH; x += 16) for (const y of [10, 27]) { cellar.box([x, y, -DEEP + k * 4 + 3.6], [6, 0.3, 0.06]); cellar.a.splice(-24 * 4, 96, ...Array(24).fill([0, 0, -3, 0]).flat()); }
  const under = cellar.mesh(stuff({ key: "cellar", rough: 0.05, glow: "outgoingLight += diffuseColor.rgb * vec3(1.0, 0.86, 0.66) * (0.35 + 0.35 * exp(-vWorld.y / 24.0)); if (vAux.z < -2.5) outgoingLight = vec3(2.6, 2.2, 1.6);" }), { cast: false });
  const auto = new Builder();
  auto.color = [1, 1, 1]; auto.box([0, 0, 0.35], [1.8, 4.4, 0.6]); auto.color = [0.06, 0.07, 0.08]; auto.box([0, 0.2, 0.95], [1.6, 2.3, 0.5]); auto.color = [1, 1, 1]; auto.box([0, 0.25, 1.45], [1.5, 1.9, 0.06]);
  const parked = [];
  for (let k = 0; k < LEVELS; k++) for (const y of [3.4, 15.6, 21, 33]) for (let x = -REACH + 5.4; x < REACH - 3; x += 2.67) if (Math.abs((((x + REACH - 4) % 16) + 16) % 16) > 1.3 && rnd() < 0.86) parked.push([x, y, -DEEP + k * 4 + 0.34, rnd() < 0.5 ? 0 : Math.PI]);
  const garage = flock(auto.geometry(), stuff({ key: "parked", rough: 0.03, gloss: 0.1, glow: "outgoingLight += diffuseColor.rgb * vec3(1.0, 0.86, 0.66) * 0.5;" }), parked, () => shade([...DRESS.bright, [0.6, 0.6, 0.6], [0.7, 0.7, 0.7], [0.08, 0.08, 0.09], [0.25, 0.26, 0.28]][Math.floor(rnd() * 12)], rnd(0.8, 1.1)));
  garage.castShadow = false;
  const pit = new Builder();
  pit.color = [0.20, 0.155, 0.105];
  { const [X, Y, Z] = [313, -150, -DEEP - 6]; pit.quad([-X, Y, Z], [X, Y, Z], [X, 0, Z], [-X, 0, Z]); for (const e of [-1, 1]) for (const [a, c] of [[0, -1.2], [-1.2, Z]]) { const q = [[e * X, Y, c], [e * X, 0, c], [e * X, 0, a], [e * X, Y, a]]; pit.color = a ? [0.20, 0.155, 0.105] : [0.13, 0.12, 0.06]; pit.quad(...(e < 0 ? q : [q[1], q[0], q[3], q[2]])); } }
  const trench = pit.mesh(stuff({ key: "pit", rough: 0.5, grain: 0.3 }), { cast: false });
  const section = place(slab, under, garage, trench);

  // --- the park, the river and the town ----------------------------------------------------------------------------------------

  const star = /* glsl */ `
    float r = length(w), a = atan(w.y, w.x), sector = ${(TAU / N).toFixed(6)}, near_ = abs(mod(a - ${(point(0) - Math.PI / N).toFixed(6)}, sector) - sector * 0.5), n1 = fbm(w * 0.019), n2 = vnoise(w * 0.5);`;
  const earth = /* glsl */ `${star}
    if (uCut > -400.0 && ${TRENCH}) discard;
    vec3 grass = meadow(w, px, d); vec3 pave = flags(w, px, 1.5) * vec3(1.05, 1.03, 1.0); vec3 waste = mix(grass * vec3(1.05, 0.95, 0.8), earth(w, px, d) * 0.62, ss(0.50, 0.60, n1));
    vec3 lawn = mix(vec3(0.085, 0.135, 0.04), vec3(0.14, 0.18, 0.06), n1) * (0.8 + 0.4 * n2);
    float out_ = r - ${(D / 2).toFixed(1)}, swerve = 0.05 + 0.00062 * max(out_, 0.0), way = min(abs(near_ - swerve), abs(near_ - swerve * 0.0)) * r;
    float line_ = edge(3.0 - abs(near_ - swerve) * r, px) * ss(230.0, 150.0, out_); line_ = max(line_, edge(4.0 - abs(out_ - 14.0), px)); line_ = max(line_, edge(2.6 - abs(out_ - 150.0), px));
    vec3 park = mix(mix(lawn, grass, 0.4), pave, line_); park = mix(park, vec3(0.05, 0.085, 0.03) * (0.8 + 0.5 * n2), ss(0.60, 0.66, fbm(w * 0.014 + 5.0)) * (1.0 - line_));
    float zr = r > 205.0 ? 31.43 * log(310.0 / max(r, 1.0)) : 13.0 + 72.08 * log(205.0 / max(r, 1.0)), inside_ = step(r, ${(D / 2).toFixed(1)}) * step(near_, ${W.toFixed(5)} * zr); /* under the glass */
    vec2 cell = vec2(a * ${(60 / TAU).toFixed(5)}, r / 12.0), e_ = (0.5 - abs(fract(cell) - 0.5)) * vec2(r * ${(TAU / 60).toFixed(5)}, 12.0); float bed = edge(min(e_.x, e_.y) - 1.3, px) * step(0.40, hash1(floor(cell))) * step(156.0, r) * step(5.2, near_ * r);
    vec3 hall = mix(pave * vec3(1.0, 0.96, 0.88) * mix(1.0, 0.8, line(near_ * r, 1.8, 0.05, px)), lawn * 1.1, bed);
    park = mix(park, hall, inside_);
    vec3 plain = mix(vec3(0.165, 0.16, 0.15) * (0.75 + 0.5 * fbm(w * 0.09)), grass, ss(0.40, 0.47, fbm(w * 0.0062 + 2.0)));
    float site = ss(560.0, 500.0, r); c = mix(plain, mix(waste, park, uBuilt), site);
    if (vWorld.z < -0.25) c = vec3(0.24, 0.22, 0.19) * (0.7 + 0.5 * n2) * mix(0.5, 1.0, ss(-2.5, 0.0, vWorld.z));
    { float q_ = r * near_, m_ = (fract((r - 176.0) / 11.0 + 0.5) - 0.5) * 11.0; float pool = exp(-(m_ * m_ + (q_ - 4.4) * (q_ - 4.4)) / 14.0) * ss(170.0, 176.0, r) * ss(258.0, 253.0, r); c *= 1.0 + 26.0 * vec3(1.0, 0.74, 0.44) * (pool + 0.10 * inside_) * uNight * uBuilt; }
    float cover = uSnow * (0.93 - 0.55 * line_ * step(0.5, uBuilt) * (1.0 - inside_)) * mix(1.0, 1.0 - inside_ * step(near_, ${W.toFixed(5)} * 24.0), uBuilt); c = mix(c, vec3(0.70, 0.735, 0.80) * (0.93 + 0.1 * n1), cover);`;
  const uBuilt = { value: 1 };
  const soil = ground({ key: "nagatino", land: ["flags", "meadow", "earth"], size: 1, uniforms: { uSnow, uBuilt, uCut }, head: "\nuniform float uSnow, uBuilt, uCut;\n", color: earth.replaceAll("earth(w, px, d)", "earth(w, px, d)") }).material;
  const shore = shores(plan, soil);
  shore.position.z = -2.5; // the land is level with the floor
  const farland = ground({
    key: "moscow", land: ["flags"], size: 26000, z: -0.3, hole: "length(w) < 2590.0", uniforms: { uSnow }, head: "\nuniform float uSnow;\n",
    color: /* glsl */ `vec2 q_ = mat2(0.9, 0.44, -0.44, 0.9) * w; vec2 b_ = q_ / vec2(230.0, 170.0); vec2 e_ = (0.5 - abs(fract(b_) - 0.5)) * vec2(230.0, 170.0); float h_ = hash1(floor(q_ / vec2(34.0, 26.0))), wood = ss(0.50, 0.58, fbm(w * 0.00042 + 3.0));
      vec3 yard = mix(vec3(0.085, 0.105, 0.045), vec3(0.16, 0.155, 0.13), vnoise(w * 0.05)); vec3 roof_ = mix(vec3(0.20, 0.20, 0.195), vec3(0.32, 0.30, 0.27), h_); c = mix(yard, roof_, step(0.52, h_) * step(14.0, min(e_.x, e_.y))); c = mix(c, vec3(0.13, 0.13, 0.135), step(min(e_.x, e_.y), 9.0)); c = mix(c, vec3(0.185, 0.18, 0.165), ss(8.0, 40.0, px)); c = mix(c, vec3(0.055, 0.078, 0.032) * (0.8 + 0.5 * vnoise(w * 0.02)), wood);
      c = mix(c, vec3(0.62, 0.65, 0.71) * mix(1.0, 0.45, wood), uSnow * 0.8); c += vec3(1.0, 0.62, 0.28) * uNight * (1.0 - wood) * 0.35 * (0.05 + 0.5 * step(0.95, h_) * ss(30.0, 6.0, px) + 0.35 * step(min(e_.x, e_.y), 9.0) * step(0.86, hash1(floor(q_ / 30.0))));`,
  });
  const paint = new Builder();
  const pairs = (r) => Array.from({ length: r.length / 2 }, (_, i) => [r[2 * i], r[2 * i + 1]]);
  paint.color = [0.10, 0.135, 0.05];
  for (const [o, ...h] of plan.parks) paint.flat(pairs(o), h.map(pairs), (q) => [...q, 0.15], [0, 0, 1], () => [0, 0, -1, 0]);
  paint.color = [0.125, 0.125, 0.13];
  for (const [o, ...h] of plan.roads) paint.flat(pairs(o), h.map(pairs), (q) => [...q, 0.35], [0, 0, 1], () => [0, 0, -1, 1]);
  const roads = paint.mesh(stuff({ key: "roads", rough: 0.3, ...SNOWY, snow: "uSnow * (vAux.w > 0.5 ? 0.45 : 1.0)", glow: "if (vAux.w > 0.5) outgoingLight += vec3(1.0, 0.6, 0.26) * 0.03 * uNight;" }), { cast: false });
  const PANEL = [[0.58, 0.57, 0.54], [0.52, 0.52, 0.52], [0.60, 0.55, 0.47], [0.46, 0.46, 0.46], [0.54, 0.44, 0.35], [0.56, 0.58, 0.60], [0.62, 0.61, 0.58], [0.42, 0.30, 0.23]];
  const blocks = town(buildings(plan), { paint: PANEL, facade: [3.2, 3, 0.45, 0.5], lit: 0.28, base: 0, uniforms: { uSnow }, head: "uniform float uSnow;" });
  const rings = plan.land.map((p) => p.map(pairs));
  const within = (x, y, p) => { let k = false; for (let i = 0, j = p.length - 1; i < p.length; j = i++) if (p[i][1] > y !== p[j][1] > y && x < ((p[j][0] - p[i][0]) * (y - p[i][1])) / (p[j][1] - p[i][1]) + p[i][0]) k = !k; return k; };
  const dry = (x, y) => rings.some(([o, ...h]) => within(x, y, o) && !h.some((q) => within(x, y, q)));
  const HERE = [55.69383, 37.67607];
  const far = from(HERE);
  const [kx, ky] = far([55.7520, 37.6175]); // the Kremlin
  // what was built on part of the site afterwards
  const SHEDS = pairs(plan.dream[0]);
  const area = SHEDS.reduce((s, p, i) => { const q = SHEDS[(i + 1) % SHEDS.length]; return s + p[0] * q[1] - q[0] * p[1]; }, 0);
  const hull = area < 0 ? [...SHEDS].reverse() : SHEDS;
  const long = hull.map((p, i) => { const q = hull[(i + 1) % hull.length]; return { p, q, L: Math.hypot(q[0] - p[0], q[1] - p[1]), n: unit([q[1] - p[1], p[0] - q[0], 0]) }; });
  const fronts = long.filter(({ n, L }) => n[1] < -0.35 && L > 14); // the side towards the gardens
  const apart = (x, y) => fronts.reduce((best, { p, q, n, L }) => { const u = ((x - p[0]) * (q[0] - p[0]) + (y - p[1]) * (q[1] - p[1])) / L; const v = (x - p[0]) * n[0] + (y - p[1]) * n[1]; return u > -20 && u < L + 20 && v > 7 ? Math.min(best, v) : best; }, 1e9); // from the castles
  const busy = (x, y) => apart(x, y) < 84 || within(x, y, hull);
  const lots = [];
  for (let i = 0; i < 40000 && lots.length < 7000; i++) {
    const [a, r] = [rnd(0, TAU), 2650 + 9500 * rnd() ** 1.4];
    const [x, y] = [r * Math.cos(a), r * Math.sin(a)];
    if (Math.hypot(x - kx, y - ky) < 950) continue;
    const tower = rnd() < 0.16;
    lots.push([x, y, 0, 0.45 + (rnd() < 0.5 ? Math.PI / 2 : 0), tower ? rnd(26, 40) : rnd(40, 120), tower ? rnd(48, 82) : rnd(14, 34)]);
  }
  for (let i = 0; i < 1500; i++) { // the old town round the Kremlin
    const [a, r] = [rnd(0, TAU), rnd(620, 2300)];
    lots.push([kx + r * Math.cos(a), ky + r * Math.sin(a), 0, a + (rnd() < 0.5 ? Math.PI / 2 : 0), rnd(26, 70), rnd(12, 25)]);
  }
  const cube = new Builder();
  cube.color = [1, 1, 1];
  cube.box([0, 0, 0], [1, 0.34, 1]);
  const beyond = flock(cube.geometry(), stuff({ key: "beyond", rough: 0.1, window: [3.4, 3.1, 1.6, 1.7], lit: 0.11, ...SNOWY }), lots, () => shade(PANEL[Math.floor(rnd() * 8)], rnd(0.8, 1.05)));
  beyond.castShadow = false;
  beyond.frustumCulled = false;
  const seven = sisters(HERE);
  { // the Kremlin, the towers going up in the west, and the television tower
    seven.color = [0.42, 0.12, 0.08];
    const walls = [[-380, -120], [-150, -330], [330, -260], [420, 160], [60, 420], [-250, 330]];
    walls.forEach((p, i) => { const q = walls[(i + 1) % 6]; const L = Math.hypot(q[0] - p[0], q[1] - p[1]); const t = Math.atan2(q[1] - p[1], q[0] - p[0]); seven.color = [0.42, 0.12, 0.08]; seven.box([kx + (p[0] + q[0]) / 2, ky + (p[1] + q[1]) / 2, 0], [L, 5, 14], t); for (const k of [0, 0.5]) { const c = [kx + p[0] + (q[0] - p[0]) * k, ky + p[1] + (q[1] - p[1]) * k]; seven.color = [0.42, 0.12, 0.08]; seven.box([...c, 0], [13, 13, k ? 34 : 46]); seven.color = [0.10, 0.20, 0.14]; seven.lathe([[8, k ? 34 : 46], [0, k ? 56 : 74]], [...c, 0], 4); } });
    for (const [x, y, w, z] of [[-120, -60, 120, 26], [140, 60, 90, 24], [60, -140, 60, 28]]) { seven.color = [0.66, 0.58, 0.36]; seven.box([kx + x, ky + y, 0], [w, 44, z]); }
    for (const [x, y, r, z] of [[40, -30, 8, 60], [0, -20, 7, 30], [-25, -40, 7, 32], [-40, -10, 6, 30], [15, 10, 6, 28]]) { seven.color = [0.74, 0.73, 0.69]; seven.lathe([[r * 0.8, 0], [r * 0.7, z]], [kx + x, ky + y, 0], 10); seven.color = [0.80, 0.55, 0.12]; seven.lathe([[r * 0.7, z], [r, z + r * 0.8], [r * 0.6, z + r * 1.8], [0, z + r * 2.8]], [kx + x, ky + y, 0], 12); }
    const [cx, cy] = far([55.7490, 37.5395]);
    for (const [x, y, w, z] of [[0, 0, 45, 243], [90, -60, 40, 207], [-90, 50, 40, 158], [120, 70, 34, 120], [-60, -90, 38, 85]]) { seven.color = [0.30, 0.36, 0.42]; seven.box([cx + x, cy + y, 0], [w, w, z]); }
    seven.color = [0.62, 0.62, 0.60]; seven.lathe([[30, 0], [9, 63], [4.5, 330], [9, 337], [9, 360], [3, 385], [1, 540]], [...far([55.8197, 37.6117]), 0], 14);
  }
  const skyline = seven.mesh(stuff({ key: "seven", rough: 0.08, window: [3.2, 3.6, 1.3, 2.0], lit: 0.4, ...SNOWY }));
  const grove = [];
  for (let i = 0; i < 26000 && grove.length < 900; i++) {
    const [r, a] = [rnd(326, 560), rnd(0, TAU)];
    const [x, y] = [r * Math.cos(a), r * Math.sin(a)];
    const near = Math.min(...Array.from({ length: N }, (_, k) => Math.abs(Math.atan2(Math.sin(a - point(k)), Math.cos(a - point(k))))));
    const off = Math.abs(near - 0.05 - 0.00062 * (r - D / 2)) * r;
    if ((ux * x + uy * y > 300 && Math.abs(ux * y - uy * x) < 34) || off < 5.5 || Math.abs(r - D / 2 - 14) < 6 || Math.abs(r - D / 2 - 150) < 5) continue;
    if (off > 11 && rnd() < 0.72) continue; // most of them stand along the lines
    if (!dry(x, y) || !dry(x + 8, y) || !dry(x - 8, y) || !dry(x, y + 8) || !dry(x, y - 8)) continue;
    grove.push([x, y, rnd(7, 12), 0]);
  }
  const wild = [];
  for (let i = 0; i < 9000 && wild.length < 520; i++) { const [x, y] = [rnd(-900, 800), rnd(-900, 700)]; const r = Math.hypot(x, y); if (r < 565 && !(r < 470 && Math.sin(x * 0.02) + Math.cos(y * 0.017 + x * 0.004) > 1.05)) continue; if (!busy(x, y) && dry(x, y) && dry(x + 9, y) && dry(x, y - 9) && dry(x, y + 9)) wild.push([x, y, rnd(5, 13), 0]); }
  const LEAVES = [[0.10, 0.145, 0.045], [0.13, 0.165, 0.055], [0.085, 0.12, 0.04]];
  const taken = ([x, y]) => Math.abs(x) < 322 && y < 6; // where the cut goes
  const front = trees([...grove, ...wild].filter(taken), { tones: LEAVES, seed: 4, ...SNOWY });
  const parkTrees = trees(grove.filter((p) => !taken(p)), { tones: LEAVES, ...SNOWY });
  const scrub = trees(wild.filter((p) => !taken(p)), { tones: LEAVES, seed: 12, ...SNOWY });
  const ambling = strollers(170, (r) => { const a = point(Math.floor(r(0, N))) + (r() < 0.5 ? 1 : -1) * 0.052; const q = r(322, 420); return [q * Math.cos(a), q * Math.sin(a), 0.02]; }, { seed: 6, tones: PEOPLE, stride: 12, still: 0.3 });
  const barges = traffic(boat({ long: 46, sail: false, hull: [0.55, 0.55, 0.53] }), [[[-700, -1010], [250, -700]], [[620, -480], [900, -160]], [[-900, -1060], [-200, -900]]].map(([p, q], i) => ({ from: [...p, -3], to: [...q, -3], speed: 3, back: true, phase: 0.2 + i * 0.3 })));
  const city = place(shore, farland, roads, blocks, beyond, skyline, scrub, barges);
  const park = place(parkTrees, ambling);
  place(front);
  const frame = place(netMesh, skinMesh, curtains, mastMesh);
  const guts = place(terraces, lodgeMesh, inner);
  place(watchers);

  // The Eiffel Tower to the same scale, in lines, as it stands beside the drawing.
  const eiffel = new Builder();
  {
    const run = [[0, 62.5, 26], [20, 50, 21], [40, 40, 18], [57, 33, 15], [85, 23, 11.5], [115, 16.5, 9], [160, 10, 6.5], [200, 6.5, 5], [276, 3.4, 3]];
    const E = [-455, 60];
    for (const [ex, ey] of [[1, 1], [-1, 1], [-1, -1], [1, -1]]) for (let i = 0; i + 1 < run.length; i++) {
      const leg = ([z, r, w]) => { const q = Math.max(r - w, 0); return [[r, r], [q, r], [q, q], [r, q]].map(([x, y]) => [E[0] + x * ex, E[1] + y * ey, z]); };
      const [lo, hi] = [leg(run[i]), leg(run[i + 1])];
      for (let k = 0; k < 4; k++) { eiffel.beam(lo[k], hi[k], 1, 1, undefined, false); eiffel.beam(lo[k], hi[(k + 1) % 4], 0.5, 0.5, undefined, false); eiffel.beam(lo[(k + 1) % 4], hi[k], 0.5, 0.5, undefined, false); }
    }
    for (const [z, r, h] of [[57, 36, 5], [115, 19, 5], [276, 5.5, 6]]) for (const q of [0, h]) for (let k = 0; k < 4; k++) { const c = [[-r, -r], [r, -r], [r, r], [-r, r]]; eiffel.beam([E[0] + c[k][0], E[1] + c[k][1], z + q], [E[0] + c[(k + 1) % 4][0], E[1] + c[(k + 1) % 4][1], z + q], 1, 1, undefined, false); }
    eiffel.beam([...E, 282], [...E, 330], 1.4, 1.4);
  }
  const other = place(eiffel.mesh(stuff({ key: "eiffel", rough: 0.02, glow: "outgoingLight = mix(outgoingLight, vec3(0.42, 0.24, 0.13), 0.5);" })));
  eiffel.color = [0.3, 0.2, 0.13];

  // --- the air going up, and the snow coming down ---------------------------------------------------------------------------------------

  const streak = new Builder();
  const SEG = 16;
  for (let i = 0; i < SEG; i++) streak.quad([i / SEG, -0.5, 0], [(i + 1) / SEG, -0.5, 0], [(i + 1) / SEG, 0.5, 0], [i / SEG, 0.5, 0]);
  const streams = new T.InstancedBufferGeometry();
  const sg = streak.geometry();
  streams.index = sg.index;
  streams.setAttribute("position", sg.attributes.position);
  const COUNT = 420;
  streams.setAttribute("seed", new T.InstancedBufferAttribute(new Float32Array(Array.from({ length: COUNT * 4 }, () => rnd())), 4));
  streams.instanceCount = COUNT;
  const uFlow = { value: 0 };
  const draught = new T.Mesh(streams, shader({
    uniforms: { uFlow }, transparent: true, depthWrite: false, side: T.DoubleSide, blending: T.AdditiveBlending,
    vertexShader: /* glsl */ `attribute vec4 seed; uniform float uClock; varying float vK, vS; varying vec3 vWorld; ${GLSL_TENT}
      vec3 at_(float s, float side){ float z = 2.0 + 188.0 * pow(s, 1.25); float r = tent_(z) * (0.90 + 0.05 * seed.w) - 2.0 + (z > 150.0 ? 0.0 : 0.0); float a = seed.x * 6.28319 + z * 0.0035 * (seed.y - 0.5) + side; return vec3(r * cos(a), r * sin(a), z); }
      void main(){ float run = fract(seed.y + uClock * (0.045 + 0.03 * seed.z)), tail = 0.10 + 0.06 * seed.w; float s = clamp(run * (1.0 + tail) - tail * (1.0 - position.x), 0.0, 1.0); vec3 p = at_(s, 0.0); p.xy += normalize(vec2(-p.y, p.x)) * position.y * (0.7 + 0.6 * seed.z); vK = position.x; vS = s; vWorld = p; gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0); }`,
    fragmentShader: "varying float vK, vS; varying vec3 vWorld; uniform float uFlow; void main(){ float a = vK * vK * ss(0.0, 0.05, vS) * ss(1.0, 0.86, vS); gl_FragColor = vec4(mix(vec3(0.30, 0.55, 0.85), vec3(1.0, 0.55, 0.22), ss(0.1, 0.8, vS)) * a * 2.6 * uFlow, 1.0); }",
  }));
  draught.frustumCulled = false;
  draught.renderOrder = 5;
  scene.add(draught);
  const flake = new Builder();
  flake.color = [1, 1, 1];
  flake.lathe([[0, -0.022], [0.022, 0], [0, 0.022]], [0, 0, 0], 4);
  const local = (u, v, z) => [ux * u - uy * v, uy * u + ux * v, z];
  const snowfall = traffic(flake.geometry(), Array.from({ length: 6500 }, () => { const [u, v] = [rnd(286, 358), rnd(-19, 15)]; let w = v + rnd(2, 5); if (Math.abs(w - 1) < 1.8) w += 4; const [p, q] = [local(u, w - 3, 15), local(u + rnd(-1, 2), w, 0)]; return { from: p, to: q, speed: rnd(1.4, 2.2), phase: rnd(), tint: [0.95, 0.96, 0.98] }; }), { shade: null });
  scene.add(snowfall);
  const coats = traffic(person("plain"), Array.from({ length: 26 }, (_, i) => { const v = (rnd() < 0.5 ? -1 : 1) * rnd(1.7, 3.6); const inn = i % 3; const [a, b] = [local(378, v * 1.3 + 1, 0.05), local(232, v, 0.05)]; return { from: inn ? a : b, to: inn ? b : a, speed: rnd(1.2, 1.7), phase: rnd(), tint: DRESS.dark[i % 6] }; }), { shade: 0.03, bob: 0.05 });
  scene.add(coats);

  // --- what stands there now ----------------------------------------------------------------------------------------------------------------

  const fun = new Builder();
  const shed = new Builder();
  shed.color = [0.50, 0.51, 0.52];
  shed.prism(hull, 0, 17);
  fun.color = [0.50, 0.50, 0.49];
  hull.forEach((p, i) => { const q = hull[(i + 1) % hull.length]; fun.beam([...p, 17.4], [...q, 17.4], 0.8, 0.8); });
  const TOY = [[0.72, 0.42, 0.40], [0.44, 0.56, 0.72], [0.76, 0.66, 0.40], [0.56, 0.42, 0.62], [0.46, 0.64, 0.52], [0.78, 0.74, 0.66]];
  const CONE = [[0.16, 0.24, 0.50], [0.50, 0.10, 0.14], [0.12, 0.36, 0.34], [0.40, 0.16, 0.42]];
  const windows = new Builder();
  for (const { p, q, L, n } of fronts) {
    const m = Math.max(1, Math.round(L / 13));
    const t = Math.atan2(q[1] - p[1], q[0] - p[0]);
    for (let i = 0; i < m; i++) {
      const c = mix(p, q, (i + 0.5) / m);
      const h = rnd(13, 23);
      const w = L / m;
      const tone = TOY[Math.floor(rnd() * 6)];
      windows.color = tone;
      windows.box([c[0] + n[0] * 1.6, c[1] + n[1] * 1.6, 0], [w - 0.4, 4.6, h], t);
      windows.color = CONE[Math.floor(rnd() * 4)];
      const P = (u, v, z) => [c[0] + Math.cos(t) * u + n[0] * v, c[1] + Math.sin(t) * u + n[1] * v, z];
      fun.color = windows.color; // a steep gable
      fun.tri(P(-w / 2, 4.1, h), P(w / 2, 4.1, h), P(0, 1.5, h + w * 0.62));
      fun.tri(P(w / 2, 4.1, h), P(w / 2, -1, h), P(0, 1.5, h + w * 0.62)); fun.tri(P(-w / 2, -1, h), P(-w / 2, 4.1, h), P(0, 1.5, h + w * 0.62));
      if (i % 2 === 0) { // and a turret at its corner
        const e = P(-w / 2, 3.6, 0);
        const k = h + rnd(3, 11);
        fun.color = shade(TOY[Math.floor(rnd() * 6)], 1.05); fun.lathe([[2.1, 0], [2.1, k], [2.7, k + 0.6], [2.7, k + 2.6]], e, 12);
        fun.color = CONE[Math.floor(rnd() * 4)]; fun.lathe([[3.1, k + 2.6], [0.3, k + 11], [0, k + 12.5]], e, 12);
        fun.color = [0.80, 0.62, 0.22]; fun.lathe([[0, k + 12.3], [0.3, k + 12.8], [0, k + 13.3]], e, 6);
      }
    }
  }
  const mid = hull.reduce((s, p) => [s[0] + p[0] / hull.length, s[1] + p[1] / hull.length], [0, 0]);
  const cupola = new Builder();
  for (const [dx, dy, r] of [[0, 0, 44], [-105, -26, 27], [98, 34, 27]]) { cupola.color = [0.22, 0.28, 0.31]; const pf = Array.from({ length: 9 }, (_, i) => [r * Math.cos((i * Math.PI) / 17), 17 + r * 0.62 * Math.sin((i * Math.PI) / 17)]); cupola.lathe(pf, [mid[0] + dx, mid[1] + dy, 0], 40); fun.color = WHITE; for (let k = 0; k < 20; k++) { const a = (TAU * k) / 20; for (let i = 0; i < 8; i++) fun.beam([mid[0] + dx + pf[i][0] * Math.cos(a), mid[1] + dy + pf[i][0] * Math.sin(a), pf[i][1]], [mid[0] + dx + pf[i + 1][0] * Math.cos(a), mid[1] + dy + pf[i + 1][0] * Math.sin(a), pf[i + 1][1]], 0.5, 0.5, undefined, false); } for (const i of [0, 2, 4, 6]) fun.tube(Array.from({ length: 40 }, (_, k) => [mid[0] + dx + pf[i][0] * Math.cos((TAU * k) / 40), mid[1] + dy + pf[i][0] * Math.sin((TAU * k) / 40), pf[i][1]]), 0.3, 4, true); }
  const visitors = strollers(260, (r) => { const [x, y] = [r(-420, 260), r(-420, 60)]; const e = apart(x, y); return e < 70 && !within(x, y, hull) ? [x, y, 0.05] : null; }, { seed: 21, tones: PEOPLE, stride: 10, still: 0.35, z: 0.05 });
  const forecourt = new Builder();
  forecourt.color = [0.42, 0.40, 0.37];
  for (const { p, q, n } of fronts) forecourt.quad([p[0] + n[0] * 80, p[1] + n[1] * 80, 0.12], [q[0] + n[0] * 80, q[1] + n[1] * 80, 0.12], [...q, 0.12], [...p, 0.12], Array(4).fill([0, 0, -1, 0]));
  const dream = place(fun.mesh(stuff({ key: "fun", rough: 0.08 })), windows.mesh(stuff({ key: "toy", rough: 0.05, window: [2.6, 4.2, 1.1, 2.3], lit: 0.4 })), shed.mesh(stuff({ key: "shed", rough: 0.1, color: /* glsl */ `if (N.z > 0.5) { vec2 g = vLocal.xy; float strip = step(0.80, fract(g.y / 34.0)) * step(0.12, fract(g.x / 22.0)); c = vec3(0.36, 0.37, 0.37) * (0.88 + 0.2 * vnoise(g * 0.06)); c *= 1.0 - 0.2 * max(line(g.x, 5.5, 0.08, px), line(g.y, 11.0, 0.08, px)); c = mix(c, vec3(0.10, 0.13, 0.15), strip); float h = hash1(floor(g / 17.0)); vec2 e = abs(fract(g / 17.0) - 0.5); c = mix(c, vec3(0.48), step(0.86, h) * step(max(e.x, e.y * 1.4), 0.24)); } else { c *= 1.0 - 0.25 * max(line(vLocal.x + vLocal.y, 6.0, 0.06, px), line(vLocal.z, 4.2, 0.06, px)); }` })), cupola.mesh(stuff({ key: "cupola", gloss: 0.8, rough: 0.02 })), forecourt.mesh(stuff({ key: "forecourt", rough: 0.1, course: [1.8, 1.8, 0.35] }), { cast: false }), visitors);
  const dreamAt = mid;

  // --- the way round ----------------------------------------------------------------------------------------------------------------------------

  const plane = new T.Plane(new T.Vector3(0, 1, 0), 1e6);
  slice(stage, scene, plane, (o) => { for (let p = o; p; p = p.parent) if (p === city || p === park || p === dream || p === section || p === other || p === mastMesh) return true; return false; });
  const uvat = (u, v, z, ...rest) => [...local(u, v, z), ...rest];
  const spin = (r, a, z) => [r * Math.cos(a), r * Math.sin(a), z];
  const shots = [
    [[0, 1750, -1500, 560, 0, 60, 120, 36], [6, 1240, -1180, 400, 0, 30, 125, 37], [12, 830, -860, 270, 0, 0, 130, 41]],
    [[12, -640, -860, 100, -110, 0, 188, 47], [19, -520, -930, 160, -100, 0, 186, 47], [25, -330, -980, 235, -80, 0, 180, 46]],
    [[25, 40, -420, 900, 0, -40, 0, 50], [30, 60, -190, 960, 0, -4, 0, 52], [35, 170, -330, 660, 20, -20, 0, 54]],
    [[35, -210, -800, 190, 0, 0, 72, 42], [41, -60, -760, 170, 0, 0, 66, 42], [48, 120, -520, 104, 18, 0, 46, 42]],
    [[48, ...spin(178, G0, 4), ...spin(150, G0 + 0.5, 22), 64], [52, ...spin(168, G0 + 0.30, 13), ...spin(136, G0 + 0.95, 34), 64], [56, ...spin(139.5, G0 + 0.62, 37), ...spin(104, G0 + 1.35, 52), 62], [60, ...spin(113, G0 + 0.95, 56), ...spin(66, G0 + 1.95, 78), 62]],
    [uvat(362, 1.2, 1.9, ...local(290, 0, 5), 52), uvat(318, 0.4, 1.9, ...local(250, 0, 6), 54), uvat(276, 0, 1.8, ...local(200, 0, 7), 60), uvat(236, 0.4, 2.6, ...local(150, 2, 17), 66), uvat(206, 0.8, 4, ...local(120, 3, 34), 68)].map((k, i) => [[60, 63, 66, 69, 72][i], ...k]),
    [[72, ...spin(164, -0.84, 62), ...spin(40, -0.9, 74), 52], [77, ...spin(150, -1.1, 78), ...spin(34, -1.2, 86), 54], [83, ...spin(262, -1.62, 122), 0, 0, 112, 54]],
    [[83, 2.2, 1.6, 307.1, kx, ky, 190, 46], [85.4, 0.4, 3.6, 307.2, kx, ky, 40, 34], [88, -1.4, 6.6, 307.3, kx, ky, 10, 9], [90, -2.6, 9.0, 307.6, kx, ky, 0, 9], [93, -5, 13.6, 308.8, kx * 0.085, ky * 0.085, -20, 54]],
    [[93, 760, -900, 190, 0, 0, 120, 44], [98, 620, -760, 150, 0, 0, 96, 44], [104, 420, -560, 96, 0, 0, 30, 46]],
    [[104, dreamAt[0] - 210, dreamAt[1] - 330, 84, dreamAt[0] - 20, dreamAt[1] - 30, 16, 46], [109, dreamAt[0] - 120, dreamAt[1] - 290, 58, dreamAt[0] - 20, dreamAt[1] - 40, 18, 46], [114, dreamAt[0] + 10, dreamAt[1] - 232, 20, dreamAt[0] + 10, dreamAt[1] - 40, 20, 48]],
    [uvat(228, 0.6, 2.7, ...local(150, 22, 15), 62), uvat(200, -0.6, 4.6, ...local(128, 36, 27), 64)].map((k, i) => [[114, 120][i], ...k]),
    [[120, 60, -560, 5, 0, 0, 122, 58], [124.5, 130, -720, 70, 0, 0, 126, 50], [130, 330, -1080, 250, 0, 0, 110, 42]],
  ];

  return flight({
    f, scene, sky, shots, water,
    fill: { height: H, diameter: D },
    near: (t) => ((t >= 48 && t < 72) || (t >= 83 && t < 93) || (t >= 114 && t < 120) ? 0.2 : 4),
    orbit: { target: [0, 0, 120], radius: [420, 3000], start: [1050, -1.0, 0.24], low: 6, fov: 42 },
    hours: [[0, 8.6], [12, 9.4], [12.1, 9.0], [25, 10.2], [25.1, 9.6], [35, 10.4], [35.1, 14.4], [48, 15], [48.1, 13], [60, 13.8], [60.1, 11.4], [72, 12.4], [72.1, 15.4], [83, 16.2], [83.1, 14.6], [93, 15.4], [93.1, 14.6], [104, 16.1], [104.1, 11], [114, 11.6], [114.1, 17.3], [120, 17.5], [120.1, 17.55], [130, 18.4]],
    declination: [[0, 14], [35, 14], [60, 14], [60.1, -20], [72, -20], [72.1, 21], [93, 18], [93.1, -10], [104, -10], [104.1, 12], [114, 12], [114.1, -10], [130, -10]],
    haze: [[0, 13000], [60, 13000], [60.1, 1500], [72, 2200], [72.1, 14000], [83, 14000], [83.1, 26000], [93, 26000], [93.1, 8000], [104, 9000], [104.1, 12000], [114, 12000], [114.1, 7000], [130, 7000]],
    exposure: [[0, 1.26], [48, 1.2], [48.1, 1.35], [60, 1.3], [60.1, 1.5], [66, 1.5], [72, 1.6], [72.1, 1.2], [93, 1.25], [93.1, 1.3], [104, 1.45], [104.1, 1.12], [114, 1.12], [114.1, 1.7], [120, 1.9], [120.1, 1.7], [130, 2.2]],
    light: { tint: 1.3 },
    each({ t, free }) {
      const on = (a, b) => !free && t >= a && t < b;
      const making = on(12, 25);
      const cutting = on(35, 48);
      const gone = on(93, 104);
      const now = on(104, 114);
      const snowed = on(60, 72);
      const sink = gone ? smooth(94.2, 100.5, t) : 0; // the tent is struck: it comes down the mast, and then the mast goes
      uNet.value = making ? (t - 14.2) * 1.3 : 1e3;
      mastMesh.scale.z = making ? Math.max(smooth(12.6, 15.4, t), 0.001) : gone ? Math.max(1 - smooth(98.5, 102.4, t), 0.001) : 1;
      const lower = Math.max(1 - sink, 0.001);
      netMesh.scale.set(1, 1, lower);
      skinMesh.scale.z = curtains.scale.z = lower;
      frame.visible = !now && !(gone && t > 102.4);
      netMesh.visible = skinMesh.visible = sink < 0.999;
      curtains.visible = sink < 0.999 && !(making && t < 22.6);
      guts.visible = !now && !gone && !(making && t < 19.8);
      guts.scale.z = making ? Math.max(smooth(20, 22.4, t), 0.01) : 1;
      watchers.visible = !making && !cutting && !gone && !now;
      inner.visible = !making && !cutting;
      park.visible = !gone && !now;
      ambling.visible = !cutting;
      other.visible = making;
      other.scale.z = making ? Math.max(smooth(14, 16.4, t), 0.01) : 1;
      dream.visible = now;
      uBuilt.value = gone ? 1 - smooth(96, 101, t) : now ? 0 : 1;
      uSnow.value = snowed ? 1 : 0;
      snowfall.visible = coats.visible = snowed;
      uCut.value = cutting ? -340 + 340 * smooth(36.4, 41.4, t) : -1e5;
      plane.constant = cutting ? -uCut.value : 1e6;
      section.visible = cutting;
      trench.position.y = uCut.value;
      front.visible = !cutting && !gone && !now;
      under.visible = garage.visible = cutting && uCut.value > -3.5;
      uOpen.value = on(72, 83) ? smooth(73.2, 78.5, t) : on(83, 93) ? 1 : 0;
      uFlow.value = on(72, 83) ? smooth(75.5, 78.5, t) : 0;
      draught.visible = uFlow.value > 0;
      water.material.uniforms.ice.value = snowed ? 0.9 : 0;
      air.uCloud.value = snowed ? 0.95 : gone ? 0.7 : 0.45;
      wall.userData.lit.value = on(114, 200) ? 0.8 : 0.62;
      const [focus, reach] = on(48, 60) ? [[0, 0, 30], 210] : snowed || on(114, 120) ? [local(255, 0, 8), 110] : on(83, 93) ? [[0, 0, 300], 60] : now ? [[dreamAt[0], dreamAt[1] - 40, 10], 260] : cutting ? [[0, 0, 40], 420] : on(72, 83) ? [[60, -80, 80], 280] : [[-60, 40, 100], 620];
      sky.focus.set(...focus);
      sky.reach = reach;
      sky.sun.shadow.normalBias = Math.min(1.2, reach * 0.002);
      return { shadows: making || cutting || (gone && t < 103) || on(72, 79) };
    },
  });
}
