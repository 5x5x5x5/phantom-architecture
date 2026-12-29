// Walking City: five of Herron's hulls in the Hudson off Midtown, and in the desert.
//
// The hull, its shells, masts and legs follow the catalog's model, measured from the
// elevation of 1964. It travels on a cushion of air and puts its legs down on arrival.

import { Air, air } from "./air.js";
import { Builder, TAU, dice } from "./build.js";
import { city } from "./city.js";
import { BARE, DRESS, LAMP, T, beacon, car, flight, flock, ground, group, puffs, ramp, shade, shader, smooth, strollers, stuff, traffic } from "./kit.js";
import { BASE, buildings, midtown, midtown1960, steamer } from "./newyork.js";
import { Water } from "./water.js";

export const stops = [
  { t: 0, title: "Cities with legs", text: "In 1964 Archigram, a magazine made by six young architects in London, printed a set of drawings by Ron Herron. They showed cities that belonged to no place and could move on." },
  { t: 12, title: "How big?", text: "The drawings have no scale. If each row of windows is a storey, a hull is about {length} m long. That is the size of an ocean liner, on stilts." },
  { t: 24, title: "It doesn’t walk", text: "Herron explained that it travelled “like a giant hovercraft” and put its legs down only to level itself when it arrived. The critic Reyner Banham worked out that the geometry made any movement of the legs impossible." },
  { t: 37, title: "They meet", text: "Several come together, run out corridors to one another and exchange what they have. Each brings with it what a place needs." },
  { t: 49, title: "Off Manhattan", text: "In one of the best known drawings they have come up to New York and are standing in the water, with the skyline behind." },
  { t: 60, title: "Behind the windows", text: "The drawings printed in 1964 say little about the inside. These rooms are our guess." },
  { t: 72, title: "Folkestone, 1966", text: "Herron showed it at a conference two years later. There were shouts from the floor of “Fascism”, “war machine” and “totalitarian”. The audience had seen armour, with a population sealed up inside it." },
  { t: 84, title: "At the end of the street", text: "Venice has since had years of a very large hull standing over the rooftops, and in 2021 the biggest were kept out of the basin of St Mark’s. The drawing left out who would be complaining." },
  { t: 94, title: "It can leave", text: "A city that owes nothing to the ground it stands on need not ask before it arrives. It can also go when the bill comes." },
  { t: 106, title: "Anywhere", text: "Herron later drew them in the desert too. It made no difference to them, which was the idea." },
];

const LINES = 22; // rows of windows up each side
// half the hull's depth at stations from the snout to the stern, as a share of its height
const TABLE = [[0, 0.10], [0.03, 0.17], [0.08, 0.27], [0.16, 0.40], [0.26, 0.48], [0.4, 0.5], [0.62, 0.5], [0.8, 0.49], [0.9, 0.47], [0.96, 0.42], [1, 0.33]];
const HIPS = [[0.22, -33], [0.46, -10], [0.66, 10], [0.91, 33]];
const TONES = [[0.43, 0.44, 0.41], [0.47, 0.40, 0.29], [0.33, 0.38, 0.41], [0.36, 0.38, 0.29], [0.45, 0.33, 0.25]];
const [GC, GS] = [Math.cos((29 * Math.PI) / 180), Math.sin((29 * Math.PI) / 180)];
export const NORTH = Math.atan2(GC, GS); // up the avenues

/** The five cities, `L` metres long: their hulls, their legs and the corridors between them.
 *  `over` is let into every one of their materials. */
export function fleet(scene, L, over = {}) {
  const H = L / 2.65;
  const BELLY = H * 0.44;
  const ZC = BELLY + H / 2;
  const DEEP = H * 0.46;

  // --- the hull ------------------------------------------------------------------------------------------------

  const smoothly = TABLE.map(([t], i) => (i && i < TABLE.length - 1 ? (TABLE[i + 1][1] - TABLE[i - 1][1]) / (TABLE[i + 1][0] - TABLE[i - 1][0]) : i ? -2.2 : 2.6));
  const girth = (t) => {
    let i = 0;
    while (i < TABLE.length - 2 && t > TABLE[i + 1][0]) i++;
    const [[t0, r0], [t1, r1]] = [TABLE[i], TABLE[i + 1]];
    const [k, d] = [(t - t0) / (t1 - t0), t1 - t0];
    const k2 = k * k, k3 = k2 * k;
    return ((2 * k3 - 3 * k2 + 1) * r0 + (k3 - 2 * k2 + k) * d * smoothly[i] + (3 * k2 - 2 * k3) * r1 + (k3 - k2) * d * smoothly[i + 1]) * H;
  };
  /** Angle a runs from the keel (a quarter turn down) up either side to the spine. */
  const skin = (t, a, k = 1) => {
    const r = girth(t) * k;
    const [c, s] = [Math.cos(a), Math.sin(a)];
    return [-L / 2 + L * t, ((Math.sign(c) * Math.abs(c) ** 0.7 * r) / (0.5 * H)) * DEEP, ZC + Math.sign(s) * Math.abs(s) ** 0.8 * r * (s < 0 ? 0.86 : 1) - (t < 0.3 ? H * 0.05 * (1 - t) : H * 0.035 * Math.max(0, 1 - (t - 0.3) * 6))];
  };
  const normal = (t, a) => {
    const e = 0.004;
    const [p, q, r, s] = [skin(Math.max(t - e, 0), a), skin(Math.min(t + e, 1), a), skin(t, a - e * 6), skin(t, a + e * 6)];
    const [u, v] = [[0, 1, 2].map((i) => q[i] - p[i]), [0, 1, 2].map((i) => s[i] - r[i])];
    const n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
    const l = Math.hypot(...n) || 1;
    const o = Math.sign(n[1] * Math.cos(a) + n[2] * Math.sin(a)) || 1;
    return n.map((x) => (x / l) * o);
  };
  const patch = (b, t0, t1, a0, a1, nt, na, k, aux) => {
    const at = [];
    for (let i = 0; i <= nt; i++) for (let j = 0; j <= na; j++) { const [t, a] = [t0 + ((t1 - t0) * i) / nt, a0 + ((a1 - a0) * j) / na]; at.push(b.vertex(skin(t, a, typeof k === "function" ? k(i / nt, j / na) : k), normal(t, a), aux(t, a))); }
    const id = (i, j) => at[i * (na + 1) + j];
    for (let i = 0; i < nt; i++) for (let j = 0; j < na; j++) b.i.push(id(i, j), id(i + 1, j + 1), id(i + 1, j), id(i, j), id(i, j + 1), id(i + 1, j + 1));
  };
  // Rooms behind the glass, worked out for each point of it: walls, a floor, a lamp, somebody at the window.
  const ROOMS = /* glsl */ `
    if (vAux.z > 9.5) {
      float u = vAux.x, v = vAux.y, side = vAux.w; c *= 0.93 + 0.14 * hash1(floor(vec2(u / 9.6, v * 0.5)) + side * 31.0);
      float seam = max(line(u, 9.6, 0.05, px), line(v * 4.4, 8.8, 0.05, px)); c *= 1.0 - 0.4 * seam;
      float row = floor(v), in_ = step(0.0, v) * step(v, ${LINES}.0) * step(${(0.05 * L).toFixed(1)}, u) * step(u, ${(0.97 * L).toFixed(1)}), blank = step(6.5, mod(row, 7.0));
      float skip = step(0.965, hash1(vec2(floor(u / 19.2), row + side * 40.0)));
      float deck = in_ * step(13.0, v) * step(v, 14.0) + in_ * step(17.0, v) * step(v, 18.0); /* promenades, glass from end to end */
      if (in_ * max((1.0 - blank) * (1.0 - skip), deck) > 0.5) {
        vec3 dp1 = dFdx(vWorld), dp2 = dFdy(vWorld), ng = normalize(cross(dp1, dp2)); vec3 a_ = cross(dp2, ng), b_ = cross(ng, dp1); float det = dot(dp1, a_); det = abs(det) < 1e-9 ? 1e-9 : det;
        vec3 gu = (a_ * dFdx(u) + b_ * dFdy(u)) / det, gv = (a_ * dFdx(v) + b_ * dFdy(v)) / det; float tall = clamp(1.0 / max(length(gv), 1e-3), 1.5, 6.0);
        vec3 look_ = normalize(vWorld - cameraPosition); float in2 = max(abs(dot(look_, ng)), 0.05), du = dot(gu, look_), dv = dot(gv, look_);
        const float W = 6.4, D = 6.5; float cell = floor(u / W), fu = fract(u / W) * W, fv = fract(v);
        vec2 f_ = vec2(abs(fract(u / 3.2) - 0.5) * 3.2, abs(fv - 0.52) * tall); float bay = edge(1.36 - f_.x, px), high = edge(tall * 0.33 - f_.y, px); bay = mix(bay, 1.0 - line(u, 4.8, 0.07, px), deck); high = mix(high, edge(tall * 0.42 - f_.y, px), deck); float open = bay * high, mean = 0.85 * 0.66, blur = ss(0.45, 1.4, px); open = mix(open, mean, blur);
        float h1 = hash1(vec2(cell, row) + side * 57.0), h2 = fract(h1 * 91.7), h3 = fract(h1 * 517.3); float on = max(step(0.42, h2), deck);
        float su = (du > 0.0 ? W - fu : fu) / max(abs(du), 1e-4) + deck * 1e3, sv = (dv > 0.0 ? 1.0 - fv : fv) / max(abs(dv), 1e-4), sd = D / in2; float s = min(min(su, sv), sd);
        float deep = s * in2 / D; vec2 q2 = vec2(fu + du * s, fv + dv * s);
        vec3 tone = h3 < 0.25 ? vec3(0.62, 0.56, 0.45) : h3 < 0.5 ? vec3(0.50, 0.58, 0.60) : h3 < 0.7 ? vec3(0.66, 0.42, 0.24) : h3 < 0.85 ? vec3(0.60, 0.61, 0.58) : vec3(0.60, 0.48, 0.18); tone = mix(tone, vec3(0.56, 0.50, 0.40), deck); if (deck > 0.5) q2.x = mod(q2.x, W);
        vec3 room = s == sd ? tone * (1.0 - 0.6 * step(abs(q2.x - W * (0.3 + 0.4 * h2)), 0.5) * step(q2.y * tall, 2.1)) * mix(1.0, 0.35 + h1, step(abs(q2.x - W * 0.8), 0.6) * step(abs(q2.y * tall - 1.7), 0.4)) : s == sv ? (dv > 0.0 ? vec3(0.62) : vec3(0.27, 0.19, 0.13)) : tone * 0.8;
        float lamp_ = s == sv && dv > 0.0 ? step(length(vec2(q2.x - W * 0.5, (deep - 0.5) * D)), 0.42) : 0.0;
        float far2 = (0.7 + 1.5 * mix(h2, 0.3, deck)) / in2; float pu = u + du * far2; if (deck > 0.5) { cell = floor(pu / W); h1 = hash1(vec2(cell, row) + side * 57.0) * 0.8; h2 = fract(h1 * 91.7); h3 = fract(h1 * 517.3); } vec2 p2 = vec2(pu - cell * W - W * (0.2 + 0.6 * h3) - 0.25 * sin(uClock * 0.3 + h1 * 40.0), (fv + dv * far2) * tall); float who = step(h1, 0.62);
        float body = who * max(step(length(p2 - vec2(0.0, 1.62)), 0.13), step(abs(p2.x), 0.24 - 0.06 * step(p2.y, 0.85)) * step(p2.y, 1.46) * step(0.0, p2.y)); body *= step(far2, s);
        room = mix(room, p2.y > 1.49 ? vec3(0.40, 0.27, 0.20) : 0.10 + 0.5 * vec3(fract(h1 * 7.1), fract(h1 * 13.3) * 0.7, fract(h1 * 29.9) * 0.8), body);
        room = mix(room, tone * 0.45, blur);
        float day = 0.42 * (1.0 - 0.75 * deep); vec3 seen = room * mix(day, 0.32, blur);
        c = mix(c * 0.86, seen, open); pane = open * 0.3; hall_ = open * on * (room * (1.5 - 1.0 * deep) + lamp_ * 6.0) * mix(1.0, 0.85, blur);
      }
    }`;
  const armour = () => stuff({
    key: "hull", rough: 0.14, gloss: 0.02, side: T.DoubleSide, ...over, head: `vec3 hall_ = vec3(0.0); ${over.head ?? ""}`, color: `${ROOMS} ${over.color ?? ""}`,
    glow: "outgoingLight += hall_ * vec3(0.86, 0.62, 0.38) * (0.05 + 0.95 * uNight);", lamp: [1.9, 1.3, 0.7],
  });
  const top = ZC + H / 2;
  const MASTS = [[0.3, -16, 26], [0.42, 14, 40], [0.61, -4, 32], [0.665, 12, 46], [0.79, -10, 34], [0.93, 8, 30]];
  const PORTS = [[0.13, 0.05], [0.13, 0.5], [0.24, -0.35], [0.5, -0.35], [0.545, -0.35], [0.5, 0.24], [0.55, 0.24], [0.76, 0.24], [0.76, -0.35], [0.9, 0]];

  /** One city's body, standing at the height the drawing gives it. */
  function hull(tone, k) {
    const b = new Builder();
    const r = dice(100 + k);
    const plain = (t, a) => [t * L, -9, 10, 0];
    for (const s of [1, -1]) { // each flank, with its rows; then the keel and the back
      const turn = (a) => (s > 0 ? a : Math.PI - a);
      b.color = tone;
      patch(b, 0, 1, ...(s > 0 ? [-1.15, 0.95] : [Math.PI - 0.95, Math.PI + 1.15]), 110, 44, 1, (t, a) => [t * L, ((turn(a) + 1.15) / 2.1) * LINES, 10, s > 0 ? k : k + 0.5]);
      b.color = shade(tone, 1.12);
      for (const t of [0.3, 0.46, 0.71, 0.86]) { // lifts climbing the outside
        const run = Array.from({ length: 15 }, (_, i) => skin(t, turn(-0.9 + (2.1 * i) / 14), 1.03));
        b.tube(run, H * 0.018, 10);
        for (let i = 1; i < 14; i += 2) { const [p, q] = [skin(t, turn(-0.9 + (2.1 * i) / 14), 1.05), skin(t, turn(-0.9 + (2.1 * (i + 0.8)) / 14), 1.05)]; const w = 0.7; b.color = [0.06, 0.06, 0.06]; b.quad([p[0] - w, p[1], p[2]], [p[0] + w, p[1], p[2]], [q[0] + w, q[1], q[2]], [q[0] - w, q[1], q[2]], Array(4).fill(LAMP)); b.color = shade(tone, 1.12); }
      }
      for (const [t, a] of PORTS) { // drums let into the side
        const c = skin(t, turn(a));
        b.color = shade(tone, 0.8); b.tube([[c[0], c[1] - s * 2, c[2]], [c[0], c[1] + s * 2.2, c[2]]], H * 0.026, 20);
        b.color = [0.10, 0.105, 0.11]; const m = b.p.length; b.tube([[c[0], c[1] + s * 2.1, c[2]], [c[0], c[1] + s * 2.3, c[2]]], H * 0.021, 16); for (let i = (m / 3) * 4; i < b.a.length; i += 4) b.a[i + 2] = -2;
      }
      for (const [t] of HIPS) { // the sockets of the legs
        const h = skin(t, turn(-0.62), 0.94);
        b.color = shade(tone, 0.72); b.tube([[h[0], h[1] - s * 5, h[2] + 1], [h[0], h[1] + s * 6, h[2] - 2]], H * 0.11, 28);
        b.color = shade(tone, 0.5); b.tube([[h[0], h[1] + s * 5.4, h[2] - 1.9], [h[0], h[1] + s * 6.8, h[2] - 2.2]], H * 0.085, 24);
      }
    }
    b.color = shade(tone, 0.8);
    patch(b, 0, 1, Math.PI + 1.15, 1.5 * Math.PI, 90, 6, 1, plain); patch(b, 0, 1, -Math.PI / 2, -1.15, 90, 6, 1, plain);
    b.color = shade(tone, 0.95);
    patch(b, 0, 1, 0.95, Math.PI - 0.95, 90, 14, 1, plain);
    for (const [t, d] of [[0, -1], [1, 1]]) { // the two flat ends
      const n = 40;
      const c = skin(t, 0); c[1] = 0;
      for (let i = 0; i < n; i++) { const [p, q] = [skin(t, (TAU * i) / n), skin(t, (TAU * (i + 1)) / n)]; b.color = shade(tone, 0.85); b.tri(...(d > 0 ? [c, p, q] : [c, q, p]), Array(3).fill(BARE)); }
      for (const [rr, m] of [[0.72, 0.5], [0.42, 0.12]]) { b.color = m < 0.2 ? [0.10, 0.10, 0.10] : shade(tone, m + 0.3); const g = girth(t) * rr; b.tube([[c[0], 0, c[2]], [c[0] + d * (m < 0.2 ? 2.4 : 1.6), 0, c[2]]], g, 32); }
    }
    // two shells of roof, ribbed, with the works standing in the gap
    for (const [t0, t1, up] of [[0.27, 0.62, 1.2], [0.69, 0.95, 1.16]]) {
      b.color = shade(tone, 1.18);
      const ks = Math.round((t1 - t0) * 26);
      for (let i = 0; i < ks; i++) {
        const [a, c] = [t0 + ((t1 - t0) * i) / ks, t0 + ((t1 - t0) * (i + 0.94)) / ks];
        const lift = up - 0.1 * Math.abs((i + 0.5) / ks - 0.45) * 2;
        for (const [e, z] of [[0, 1], [-0.035, 0.72]]) { b.color = shade(tone, 1.18 * z); patch(b, a, c, 0.38, Math.PI - 0.38, 1, 26, (_, j) => lift + e - 0.02 * Math.cos(j * TAU * 4), () => BARE); }
        for (const t of [a, c]) for (let j = 0; j < 26; j++) { const [p, q] = [0.38 + ((Math.PI - 0.76) * j) / 26, 0.38 + ((Math.PI - 0.76) * (j + 1)) / 26]; const kk = (x) => lift - 0.02 * Math.cos(((x - 0.38) / (Math.PI - 0.76)) * TAU * 4); b.color = shade(tone, 0.95); b.quad(skin(t, p, kk(p) - 0.035), skin(t, q, kk(q) - 0.035), skin(t, q, kk(q)), skin(t, p, kk(p)), Array(4).fill(BARE)); }
      }
      for (const s of [1, -1]) for (let i = 0; i < ks; i += 2) { const t = t0 + ((t1 - t0) * (i + 0.5)) / ks; const a = s > 0 ? 0.4 : Math.PI - 0.4; b.color = shade(tone, 0.6); b.beam(skin(t, a, 1), skin(t, a, up - 0.08), 1.2, 1.2); }
    }
    for (const [x, y, dx, dy, z1] of [[0.655, 0, 14, 30, 9], [0.655, 8, 9, 10, 16], [0.655, -9, 9, 9, 13], [0.225, 0, 16, 12, 1], [0.97, 0, 7, 14, -10]]) { b.color = shade(tone, 1.05); b.box([-L / 2 + L * x, y, top - (x > 0.9 ? 30 : 12)], [dx, dy, z1 + (x > 0.9 ? 30 : 12)]); b.color = [0.05, 0.05, 0.05]; b.box([-L / 2 + L * x, y, top + z1 - 4], [dx + 0.3, dy + 0.3, 1.7]); const m = b.a.length; for (let i = m - 24 * 4; i < m; i += 4) b.a[i + 2] = -2; }
    for (const [t, y, tall] of MASTS) {
      const x = -L / 2 + L * t;
      const h = tall * (0.85 + 0.3 * r());
      b.color = shade(tone, 0.7); b.tube([[x, y, top - 14], [x, y, top + h - 7]], 1.5, 10);
      b.color = shade(tone, 1.1); b.lathe([[1.5, h - 8], [2.9, h - 7], [3.3, h - 4], [2.6, h - 1], [0, h]].map(([q, z]) => [q, z + top]), [x, y, 0], 16);
      b.color = [0.06, 0.06, 0.06]; const m = b.a.length; b.lathe([[3.36, h - 5], [3.36, h - 3.8]].map(([q, z]) => [q, z + top]), [x, y, 0], 16); for (let i = m; i < b.a.length; i += 4) b.a[i + 2] = -2;
      b.color = [0.3, 0.3, 0.3]; b.beam([x, y, top + h], [x, y, top + h + 8 + 6 * r()], 0.25, 0.25);
      for (const e of [-1, 1]) b.beam([x, y, top + h * 0.7 - 6], [x + e * 9, y * 0.8, top - 8], 0.25, 0.25);
    }
    b.color = shade(tone, 0.75); // pods under the belly
    for (const [t, q] of [[0.3, 9], [0.5, 14], [0.72, 10]]) { const x = -L / 2 + L * t; b.lathe([[0, BELLY - 6.4], [q * 0.6, BELLY - 6], [q, BELLY - 2], [q, BELLY + 12]], [x, 0, 0], 28); b.color = [0.06, 0.06, 0.06]; const m = b.a.length; b.lathe([[q + 0.06, BELLY + 0.5], [q + 0.06, BELLY + 2.6]], [x, 0, 0], 28); for (let i = m; i < b.a.length; i += 4) b.a[i + 2] = -2; b.color = shade(tone, 0.75); }
    b.color = shade(tone, 0.45); // ducts along the keel, for the air it rides on
    for (const y of [-19, -11, 11, 19]) b.tube([[-L * 0.32, y * 0.8, ZC - H * 0.40], [-L * 0.2, y, ZC - H * 0.425], [L * 0.38, y, ZC - H * 0.425]], 2.6, 10);
    return b.geometry();
  }
  const metal = armour();
  const cities = TONES.map((tone, i) => {
    const m = new T.Mesh(hull(tone, i), metal);
    m.castShadow = m.receiveShadow = true;
    const bar = new Builder(); // a scanner on the last mast
    bar.color = shade(tone, 1.1);
    bar.box([0, 0, 0], [20, 2.4, 1.5]);
    bar.color = [0.2, 0.2, 0.2];
    bar.box([0, 0.9, 1.5], [18, 0.4, 2.2]);
    const scan = bar.mesh(metal);
    scan.position.set(-L / 2 + L * 0.93, 8, top + 30);
    const g = group(m, scan);
    scene.add(g);
    return { g, scan, tone };
  });

  // --- legs and corridors, drawn section by section ----------------------------------------------------------------------------

  const N = 7;
  const unitTube = (rings) => { const b = new Builder(); b.color = [1, 1, 1]; b.lathe(rings, [0, 0, 0], 20); return b.geometry(); };
  const legs = new T.InstancedMesh(unitTube([[0.94, 0], [0.94, 0.9], [1.05, 0.9], [1.05, 1], [0.7, 1]]), stuff({ key: "legs", rough: 0.05, gloss: 0.12, ...over }), 5 * 8 * N);
  const shoe = new Builder();
  shoe.color = [1, 1, 1];
  shoe.lathe([[H * 0.05, -4], [H * 0.075, -3.6], [H * 0.078, 1], [H * 0.06, 4], [H * 0.045, 5], [H * 0.03, 6.4]], [0, 0, 0], 28);
  const feet = new T.InstancedMesh(shoe.geometry(), stuff({ key: "feet", rough: 0.2, grime: 0, ...over }), 40);
  const way = new Builder(); // a length of corridor, along z
  way.color = [1, 1, 1];
  way.lathe([[0.94, 0], [0.94, 0.94], [1.06, 0.94], [1.06, 1]], [0, 0, 0], 20);
  way.color = [0.05, 0.05, 0.05];
  for (const e of [0, Math.PI]) for (let i = 0; i < 6; i++) { const [a0, a1] = [e - 0.2, e + 0.2]; const [z0, z1] = [0.05 + i * 0.148, 0.05 + i * 0.148 + 0.11]; const p = (a, z) => [0.955 * Math.cos(a), 0.955 * Math.sin(a), z]; way.quad(p(a0, z0), p(a1, z0), p(a1, z1), p(a0, z1), Array(4).fill(LAMP)); }
  const LINKS = [[0, 1], [0, 2], [0, 3], [2, 4], [3, 4], [1, 3]];
  const SECT = 6;
  const corridors = new T.InstancedMesh(way.geometry(), stuff({ key: "ways", rough: 0.05, gloss: 0.1, side: T.DoubleSide, ...over }), LINKS.length * SECT);
  for (const m of [legs, feet, corridors]) { m.castShadow = m.receiveShadow = true; m.frustumCulled = false; scene.add(m); }
  const ink = new T.Color();
  cities.forEach(({ tone }, i) => { for (let j = 0; j < 8; j++) { for (let q = 0; q < N; q++) legs.setColorAt((i * 8 + j) * N + q, ink.setRGB(...shade(tone, 0.82 + 0.05 * (q % 2)))); feet.setColorAt(i * 8 + j, ink.setRGB(...shade(tone, 0.6))); } });
  LINKS.forEach(([i], k) => { for (let q = 0; q < SECT; q++) corridors.setColorAt(k * SECT + q, ink.setRGB(...shade(cities[i].tone, 1 + 0.12 * (q % 2)))); });
  const o = new T.Object3D();
  const Z = new T.Vector3(0, 0, 1);
  const dir = new T.Vector3();
  const sections = (mesh, at, p, q, n, long, r0, r1) => { // n tubes sliding in one another, from p to q
    dir.set(q[0] - p[0], q[1] - p[1], q[2] - p[2]);
    const l = dir.length();
    dir.multiplyScalar(1 / (l || 1));
    o.quaternion.setFromUnitVectors(Z, dir);
    const each = Math.min(long, l);
    for (let i = 0; i < n; i++) {
      const s = ((l - each) * i) / (n - 1);
      const r = r0 + ((r1 - r0) * i) / (n - 1);
      o.position.set(p[0] + dir.x * s, p[1] + dir.y * s, p[2] + dir.z * s);
      o.scale.set(r, r, each);
      o.updateMatrix();
      mesh.setMatrixAt(at + i, o.matrix);
    }
  };
  const place = (c, [x, y, z]) => { const [co, si] = [Math.cos(c.head), Math.sin(c.head)]; return [c.x + x * co - y * si, c.y + x * si + y * co, c.z + z]; };
  const HIP = [];
  for (const s of [1, -1]) for (const [t, lean] of HIPS) {
    const h = skin(t, s > 0 ? -0.62 : Math.PI + 0.62, 0.94);
    const drop = h[2] - 4;
    HIP.push({ hip: [h[0], h[1] + s * 5, h[2] - 2], foot: [h[0] + drop * Math.tan((lean * Math.PI) / 180), h[1] + s * drop * 0.42, 4], up: [h[0] + Math.sign(lean) * 3, h[1] + s * 12, h[2] - 17] });
  }
  /** Put city i somewhere: `dz` is how far its hull has sunk from standing height, `out` how far its legs are down. */
  function stand(i, c) {
    const { g, scan } = cities[i];
    g.position.set(c.x, c.y, c.z + c.dz);
    g.rotation.set(c.roll ?? 0, c.pitch ?? 0, c.head);
    scan.rotation.z = air.uClock.value * 0.7 + i;
    HIP.forEach(({ hip, foot, up }, j) => {
      const h = place(c, [hip[0], hip[1], hip[2] + c.dz]);
      const a = place(c, [up[0], up[1], up[2] + c.dz]);
      const e = place(c, foot);
      if (c.floor) e[2] = c.floor(e[0], e[1]) + 4;
      const q = a.map((v, k) => v + (e[k] - v) * c.out);
      sections(legs, (i * 8 + j) * N, h, q, N, 17, H * 0.062, H * 0.034);
      o.position.set(...q);
      o.quaternion.identity();
      o.scale.set(1, 1, 1);
      o.updateMatrix();
      feet.setMatrixAt(i * 8 + j, o.matrix);
    });
    return c;
  }
  const port = (c, other) => { // the side drum nearest the other city
    let best = null;
    for (const t of [0.14, 0.38, 0.6, 0.82]) for (const s of [1, -1]) { const p = place(c, skin(t, s > 0 ? -0.12 : Math.PI + 0.12, 0.96)); const d = Math.hypot(p[0] - other.x, p[1] - other.y); if (!best || d < best[1]) best = [p, d]; }
    for (const t of [0, 1]) { const e = skin(t, 0); e[1] = 0; const p = place(c, e); const d = Math.hypot(p[0] - other.x, p[1] - other.y); if (d < best[1]) best = [p, d]; }
    return best[0];
  };
  return { BELLY, DEEP, MASTS, top, N, LINKS, SECT, Z, dir, cities, legs, feet, corridors, sections, place, stand, port };
}

export async function make({ facts, load, stage }) {
  const f = facts["walking-city"];
  const L = f.size.length;
  const plan = await load("midtown.json");
  stage.camera.far = 26000;
  const scene = new T.Scene();
  const sky = new Air(scene, { ground: [0.26, 0.26, 0.25], shadow: 900, map: 3072 });
  const rnd = dice(1964);
  const P = midtown;

  const { BELLY, DEEP, MASTS, top, N, LINKS, SECT, Z, dir, cities, legs, feet, corridors, sections, place, stand, port } = fleet(scene, L);

  // --- New York ------------------------------------------------------------------------------------------------------------------

  const york = new T.Group();
  scene.add(york);
  const water = new Water({ size: 26000, height: 0, deep: [0.022, 0.036, 0.034], swell: 0.5 });
  york.add(water.mesh);
  const { skin: brick } = midtown1960(york, plan, dice(1960));
  york.add(city(buildings(plan), brick, { base: BASE, tile: 700 }));
  const liner = steamer({ long: 260, stacks: 2, decks: 4, hull: [0.045, 0.05, 0.06], stack: [0.45, 0.10, 0.05] });
  const queen = new T.Mesh(liner, stuff({ key: "queen", window: [2.4, 3.1, 0.9, 0.9], lit: 0.7, rough: 0.05 }));
  queen.castShadow = true;
  york.add(queen);
  const CABS = [[0.62, 0.40, 0.04], [0.05, 0.05, 0.055], [0.10, 0.16, 0.24], [0.40, 0.09, 0.06], [0.50, 0.48, 0.43], [0.62, 0.40, 0.04]];
  const jam = [];
  for (const v of [-5.2, -2, 2, 5.2]) for (let i = 0; i < 26; i++) { const [from, to] = [[...P(-1630, 26 + v), BASE], [...P(-900, 26 + v), BASE]]; jam.push({ from: v < 0 ? to : from, to: v < 0 ? from : to, speed: 6, phase: (i + rnd() * 0.6) / 26, tint: CABS[Math.floor(rnd() * 6)] }); }
  const cars = traffic(car({ long: 5.2 }), jam, { shade: BASE });
  const lookers = strollers(520, (r) => [...P(r(-1560, -1240), 26 + (r() < 0.5 ? -1 : 1) * r(9.4, 12.6)), BASE], { seed: 3, era: "hat", tones: [...DRESS.dark, ...DRESS.bright], stride: 9, still: 0.6 });
  york.add(cars, lookers);
  // small boats come out to look
  const launch = steamer({ long: 24, stacks: 1, decks: 1, hull: [0.45, 0.43, 0.38] });
  const craft = traffic(launch, Array.from({ length: 34 }, () => { const [a, b] = [rnd(-2900, -2060), rnd(-1300, 900)]; const t = rnd(0, TAU); return { from: [...P(a, b), 0.2], to: [...P(a + 160 * Math.cos(t), b + 160 * Math.sin(t)), 0.2], back: true, speed: rnd(2, 5), phase: rnd(), size: rnd(0.6, 1.6) }; }), { shade: null });
  york.add(craft);

  // --- air, light and spray -------------------------------------------------------------------------------------------------------------

  const skirt = (color) => cities.map((_, i) => {
    const r = dice(40 + i);
    return puffs(Array.from({ length: 84 }, () => { const a = r(0, TAU); return [150 * Math.cos(a) * Math.abs(Math.cos(a)) ** 0.2 + r(-8, 8), 38 * Math.sin(a) + r(-8, 8), 2, r(28, 52), r(0.35, 0.8)]; }).map(([x, y, ...q]) => { const h = NORTH; return [x * Math.cos(h) - y * Math.sin(h), x * Math.sin(h) + y * Math.cos(h), ...q]; }), { color, rise: 20, speed: 0.35, drift: [0.2, -0.3], strength: 0 });
  });
  const spray = skirt("uCloudLit * 0.95 + uHorizon * 0.3");
  const dust = skirt("vec3(0.80, 0.58, 0.36) * (uCloudLit * 0.8 + uHorizon * 0.25)");
  scene.add(...spray, ...dust);
  const fogs = puffs(Array.from({ length: 46 }, () => { const [a, b] = [rnd(-2950, -1900), rnd(-2300, 900)]; return [...P(a, b), rnd(34, 60), rnd(240, 460), rnd(0.2, 0.42)]; }), { color: "uHorizon * 0.9 + uCloudLit * 0.12", flat: 0.22, strength: 0 });
  scene.add(fogs);
  const cone = new T.ConeGeometry(1, 1, 40, 1, true).translate(0, -0.5, 0).rotateX(-Math.PI / 2); // from the lamp out along +z
  const uBeam = { value: 0 };
  const beamPaint = shader({
    uniforms: { uBeam }, transparent: true, depthWrite: false, side: T.DoubleSide, blending: T.AdditiveBlending,
    vertexShader: "varying vec3 vWorld, vN; varying float vZ; void main(){ vZ = position.z; vWorld = (modelMatrix * vec4(position, 1.0)).xyz; vN = normalize(mat3(modelMatrix) * vec3(normal.xy, 0.0)); gl_Position = projectionMatrix * viewMatrix * vec4(vWorld, 1.0); }",
    fragmentShader: "varying vec3 vWorld, vN; varying float vZ; uniform float uBeam; void main(){ float e = pow(abs(dot(normalize(cameraPosition - vWorld), vN)), 1.6); gl_FragColor = vec4(vec3(0.85, 0.92, 1.0) * uBeam * e * pow(1.0 - vZ, 1.5) * 0.32, 1.0); }",
  });
  const lights = [];
  for (let i = 0; i < 5; i++) for (const m of [1, 4]) { const b = new T.Mesh(cone, beamPaint); b.frustumCulled = false; b.renderOrder = 6; scene.add(b); lights.push({ b, i, m, phase: rnd(0, TAU), swing: rnd(0.10, 0.2) }); }
  const lamp = new Builder();
  for (const [t, y, tall] of MASTS) lamp.box([-L / 2 + L * t, y, top + tall * 1.02 + 12], [1.4, 1.4, 1.4]);
  for (const { g } of cities) g.add(lamp.mesh(beacon([5, 0.35, 0.2], { night: 1, day: 0.3 }), { cast: false }));
  const flood = [0, 1].map(() => { const l = new T.PointLight(0xffd9a0, 0, 420, 1.6); scene.add(l); return l; });

  // --- the desert -----------------------------------------------------------------------------------------------------------------------------

  const wave = (x, y) => { const [u, v] = [x * 0.94 + y * 0.34, -x * 0.34 + y * 0.94]; const s = 0.5 + 0.5 * Math.sin(u * 0.0105 + 1.4 * Math.sin(v * 0.0042) + 0.6 * Math.sin(v * 0.011 + 2)); const t = 0.5 + 0.5 * Math.sin(u * 0.031 + 1.1 * Math.sin(v * 0.013) + 1); return 34 * s ** 1.7 + 6 * t * s + 9 * Math.sin(x * 0.0021 + 1) * Math.cos(y * 0.0026); };
  const dune = (x, y) => wave(x, y) * (0.34 + 0.66 * smooth(300, 1000, Math.hypot(x, y)));
  const M = 240;
  const field = new T.PlaneGeometry(1, 1, M, M);
  {
    const p = field.attributes.position;
    for (let i = 0; i < p.count; i++) { const g = (v) => Math.sign(v) * (Math.abs(v * 2) ** 1.7) * 6500; const [x, y] = [g(p.getX(i)), g(p.getY(i))]; p.setXYZ(i, x, y, dune(x, y)); }
    field.computeVertexNormals();
  }
  const sands = new T.Mesh(field, ground({ key: "dunes", land: ["sand"], size: 1, color: "c = sand(w, px, d) * vec3(1.04, 0.92, 0.80); float rip = sin(w.x * 1.7 + w.y * 0.5 + 5.0 * vnoise(w * 0.12)); c *= 0.97 + 0.05 * rip * ss(0.4, 0.05, px);" }).material);
  sands.receiveShadow = true;
  const mesa = new Builder();
  for (let i = 0; i < 9; i++) { const a = 0.5 + i * 0.36; const d = rnd(3400, 5600); const [x, y, w, h] = [d * Math.cos(a), d * Math.sin(a), rnd(220, 620), rnd(170, 330)]; mesa.color = shade([0.46, 0.25, 0.15], rnd(0.85, 1.1)); const ring = Array.from({ length: 26 }, (_, k) => { const t = (TAU * k) / 26; const q = w * (0.7 + 0.3 * Math.sin(t * 3 + i) * Math.cos(t * 2) + rnd(-0.06, 0.06)); return [x + q * Math.cos(t), y + q * 0.62 * Math.sin(t)]; }); mesa.prism(ring, -20, h * 0.45, { top: 0.78, about: [x, y] }); const up = ring.map(([p, q]) => [x + (p - x) * 0.74, y + (q - y) * 0.74]); mesa.prism(up, h * 0.45, h, { top: 0.95, about: [x, y] }); }
  const rocks = mesa.mesh(stuff({ key: "mesa", rough: 0.3, color: "c *= 0.82 + 0.3 * vnoise(vec2(vLocal.z * 0.07, floor(vLocal.x * 0.01))) + 0.12 * step(0.5, fract(vLocal.z * 0.021));" }));
  const party = strollers(60, (r) => { const [x, y] = [r(-260, 0), r(-230, -90)]; return [x, y, dune(x, y)]; }, { seed: 9, tones: DRESS.bright, stride: 6, still: 0.6, shade: null });
  const desert = group(sands, rocks, party);
  scene.add(desert);

  water.hide = [cars, lookers, sands, ...dust, fogs];

  // --- who is where ------------------------------------------------------------------------------------------------------------------------------

  const GLIDE = -(BELLY - 7);
  const { berths } = facts["new-york"].shape; // along the streets, up the avenues, and which way the snout points
  const river = (t) => berths.map(([a, b, turn], i) => {
    const [x, y] = P(a, b);
    const head = NORTH + turn;
    // how far each still has to come, then the legs, then the lift
    let [gone, out, up] = [0, 1, 1];
    if (t < 12) gone = 900 - 30 * t + [0, 200, 480, 0, 760][i] + (i === 3 ? 260 : 0);
    else if (t < 24) gone = i ? 5000 : 720 - 23 * (t - 12);
    else if (t < 37) gone = i === 0 ? 150 * (1 - smooth(23, 29.5, t)) : 260 + 170 * i + 14 * (37 - t);
    if (t < 24) [out, up] = [0, 0];
    else if (t < 37 && i === 0) [out, up] = [smooth(28.5, 31.6, t), smooth(31.4, 35.6, t)];
    else if (t < 37) [out, up] = [0, 0];
    if (t >= 94) { const s = t - 94 - [2.2, 0.6, 3.2, 0, 1.4][i]; up = 1 - smooth(0.2, 2.8, s); out = 1 - smooth(2.5, 4.4, s); gone = -26 * Math.max(s - 3.6, 0) ** 1.25; }
    const along = turn === -0.1 ? -1 : 1; // the one that points the other way backs out
    const d = [-Math.cos(head) * along, -Math.sin(head) * along];
    const swell = (1 - up) * 0.012;
    return { x: x - d[0] * gone, y: y - d[1] * gone, z: -4, head, out, dz: GLIDE * (1 - up), hover: 1 - up, roll: swell * Math.sin(air.uClock.value * 0.6 + i * 2), pitch: swell * 0.5 * Math.sin(air.uClock.value * 0.43 + i) };
  });
  const sandy = (t) => {
    const k = t - 106;
    return [[60, 60, 2.7, 0], [420, 330, 3.3, 0], [380 - 16 * k, 1150, 0.12, 1], [950 - 15 * k, 1900, 0.1, 1], [-250 - 16 * k, 1750, 0.16, 1]].map(([x, y, head, moving], i) => {
      const z = moving ? 26 : dune(x, y);
      return { x, y, z, head, out: moving ? 0 : 1, dz: moving ? GLIDE : 0, hover: moving, floor: dune, roll: moving * 0.01 * Math.sin(t * 0.7 + i) };
    });
  };

  // --- the flight ---------------------------------------------------------------------------------------------------------------------------------------

  const eye = (a, b, z) => [...P(a, b), z];
  const W = -DEEP; // the near flank of the first city, towards the west
  const shots = [
    [
      [0, ...eye(-2150, 150, 16), ...eye(-2420, -700, 46), 46],
      [12, ...eye(-2110, 60, 26), ...eye(-2430, -500, 50), 48],
    ],
    [
      [12, ...eye(-2960, -800, 96), ...eye(-2400, -590, 40), 44],
      [18, ...eye(-2930, -640, 74), ...eye(-2400, -520, 44), 44],
      [24, ...eye(-2890, -470, 58), ...eye(-2400, -440, 46), 44],
    ],
    [
      [24, ...eye(-2072, -240, 9), ...eye(-2370, -20, 34), 58],
      [30, ...eye(-2078, -190, 8), ...eye(-2370, 10, 48), 60],
      [37, ...eye(-2086, -150, 9), ...eye(-2370, 20, 78), 64],
    ],
    [
      [37, ...eye(-3080, -760, 330), ...eye(-2470, -120, 60), 50],
      [43, ...eye(-2960, -860, 290), ...eye(-2470, -120, 66), 50],
      [49, ...eye(-2820, -930, 240), ...eye(-2460, -140, 74), 50],
    ],
    [
      [49, ...eye(-4350, -1020, 236), ...eye(-2400, -250, 156), 19],
      [60, ...eye(-4250, -560, 226), ...eye(-2400, -150, 160), 18],
    ],
    [
      [60, ...eye(-2370 + W - 58, 96, 84), ...eye(-2370 + W + 4, 52, 90), 50],
      [66, ...eye(-2370 + W - 19, 44, 97), ...eye(-2370 + W + 4, 33, 98), 48],
      [72, ...eye(-2370 + W - 17, 4, 106), ...eye(-2370 + W + 5, -9, 106), 48],
    ],
    [
      [72, ...eye(-2190, 210, 5), ...eye(-2370, 20, 66), 64],
      [78, ...eye(-2310, 205, 6), ...eye(-2374, 0, 62), 68],
      [84, ...eye(-2372, 118, 7), ...eye(-2372, -90, 48), 72],
    ],
    [
      [84, ...eye(-1180, 24, 5), ...eye(-2370, 22, 92), 24],
      [94, ...eye(-1330, 25, 7), ...eye(-2370, 22, 88), 28],
    ],
    [
      [94, ...eye(-1900, -900, 210), ...eye(-2420, -80, 60), 50],
      [100, ...eye(-1880, -760, 230), ...eye(-2430, 60, 40), 52],
      [106, ...eye(-1900, -640, 260), ...eye(-2480, 560, 20), 52],
    ],
    [
      ...[[106, -190, -300, 14, 20, 60, 84, 56], [109, -250, -302, 15, 28, 110, 84, 54], [112, -310, -312, 17, 40, 160, 84, 52], [116, -405, -350, 25, 60, 290, 80, 49], [120, -500, -400, 36, 80, 420, 76, 46]].map(([t, x, y, z, ...to]) => [t, x, y, z + dune(x, y), ...to]),
    ],
  ];

  return flight({
    f, scene, sky, shots, water,
    near: (t) => ((t > 60 && t < 94) || (t > 24 && t < 37) ? 0.6 : 5),
    orbit: { target: [...P(-2420, -60), 70], radius: [210, 5000], start: [1500, -2.7, 0.2], low: 4, fov: 50 },
    hours: [[0, 6.3], [12, 6.9], [12.1, 9.6], [24, 10.2], [24.1, 14.6], [37, 15.4], [37.1, 15.6], [49, 16.6], [49.1, 17.2], [60, 18.0], [60.1, 18.35], [72, 18.9], [72.1, 19.3], [84, 19.9], [84.1, 13.4], [94, 14], [94.1, 7.2], [106, 7.9], [106.1, 16.6], [120, 18.2]],
    declination: [[0, 10], [120, 10]],
    haze: [[0, 1300], [12, 2100], [12.1, 7000], [49, 9000], [49.1, 15000], [60, 14000], [60.1, 8000], [84, 6000], [94, 5000], [94.1, 3600], [106, 5000], [106.1, 5200], [120, 5200]],
    exposure: [[0, 1.5], [12, 1.4], [12.1, 1.15], [60, 1.25], [60.1, 1.3], [72, 1.7], [72.1, 2.2], [84, 2.8], [84.1, 1.2], [94, 1.2], [94.1, 1.35], [106, 1.25], [106.1, 1.1], [120, 1.6]],
    bloom: [[0, 0.35], [60, 0.35], [72, 0.6], [84, 0.7], [84.1, 0.3], [120, 0.45]],
    light: { tint: 1.45, moon: 0.4 },
    each({ t, w, free }) {
      const at = (a, b) => !free && t >= a && t < b;
      const dry = at(106, 999);
      const now = (dry ? sandy(t) : river(free ? 60 : t)).map((c, i) => stand(i, c));
      legs.instanceMatrix.needsUpdate = feet.instanceMatrix.needsUpdate = true;
      const shown = [true, !at(12, 24), !at(12, 24), !at(12, 24), !at(12, 24)];
      cities.forEach(({ g }, i) => { g.visible = shown[i]; });
      legs.count = 8 * N * (at(12, 24) ? 1 : 5);
      feet.count = 8 * (at(12, 24) ? 1 : 5);
      // corridors, run out once everyone is standing
      const reach = free ? 1 : dry ? 0 : t < 37 ? 0 : t < 94 ? 1 : 1 - smooth(94, 95.6, t);
      let n = 0;
      LINKS.forEach(([i, j], k) => {
        const e = at(37, 49) ? smooth(38 + k * 0.7, 42.5 + k * 0.7, t) : reach;
        const [p, q] = [port(now[i], now[j]), port(now[j], now[i])];
        const far = Math.hypot(q[0] - p[0], q[1] - p[1], q[2] - p[2]);
        const s = Math.max(e, 0.001);
        sections(corridors, k * SECT, p, p.map((v, d) => v + (q[d] - v) * s), SECT, Math.max(far * 0.21, 8), 5.4, 3.9);
        n += e;
      });
      if (dry) { const [p, q] = [port(now[0], now[1]), port(now[1], now[0])]; sections(corridors, 0, p, q, SECT, Math.hypot(q[0] - p[0], q[1] - p[1]) * 0.21, 5.4, 3.9); }
      corridors.count = dry ? SECT : LINKS.length * SECT;
      corridors.visible = dry || n > 0.001;
      corridors.instanceMatrix.needsUpdate = true;
      now.forEach((c, i) => {
        for (const [set, on] of [[spray, !dry], [dust, dry]]) {
          const m = set[i];
          m.visible = on && shown[i] && c.hover > 0.01;
          m.userData.show.value = c.hover * (dry ? 0.8 : 0.75);
          m.userData.at.set(c.x, c.y, dry ? 14 : 0);
        }
      });
      york.visible = !dry;
      desert.visible = dry;
      fogs.visible = at(0, 12) || at(94, 106);
      fogs.userData.show.value = at(0, 12) ? 1 : 0.4;
      cars.visible = lookers.visible = at(84, 94);
      queen.visible = at(12, 24);
      queen.position.set(...P(-2540, -480), 0.3);
      queen.rotation.z = NORTH;
      water.mesh.visible = !at(84, 94);
      const night = at(72, 84) ? smooth(72, 76, t) : at(0, 12) ? 0.35 : at(60, 72) ? 0.0 : 0;
      uBeam.value = night;
      for (const { b, i, m, phase, swing } of lights) {
        b.visible = night > 0 && shown[i];
        if (!b.visible) continue;
        const [t0, y, tall] = MASTS[m];
        const c = now[i];
        b.position.set(...place({ ...c, z: c.z + c.dz }, [-L / 2 + L * t0, y, top + tall]));
        const a = phase + Math.sin(w * swing + phase) * 1.7;
        const down = at(0, 12) ? 0.02 : 0.1 + 0.22 * Math.sin(w * 0.23 + phase * 2);
        dir.set(Math.cos(a), Math.sin(a), -down).normalize();
        b.quaternion.setFromUnitVectors(Z, dir);
        b.scale.set(70, 70, 900);
      }
      flood.forEach((l, i) => { l.intensity = at(72, 84) ? 3200 : 0; l.position.set(...P(-2372, i ? -60 : 90), BELLY - 22); });
      air.uCloud.value = at(0, 12) ? 0.7 : at(49, 72) ? 0.55 : dry ? 0.25 : 0.45;
      const c = dry ? [120, 120, 0] : at(84, 94) ? [...P(-1450, 26), 0] : at(0, 12) ? [...P(-2400, -500), 0] : [...P(-2440, -100), 0];
      sky.focus.set(...c);
      sky.reach = at(60, 84) ? 260 : at(84, 94) ? 380 : at(24, 37) ? 330 : dry ? 700 : 760;
      return { shadows: at(0, 49) || at(94, 999) || free };
    },
  });
}
