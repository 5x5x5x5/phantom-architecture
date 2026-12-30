// New York in 1960, with the four things in this catalog that were proposed for it or shown
// there. Each is the model its own flight is made from, set down in one plan of Manhattan.

import { Air, air } from "./air.js";
import { Builder, dice } from "./build.js";
import { city } from "./city.js";
import { T, flight, group, label, ramp, smooth, stuff, traffic, trees } from "./kit.js";
import { attraction } from "./hotel.js";
import { bubble } from "./manhattan.js";
import { marble, ruled } from "./monument.js";
import { BASE, buildings, harbour, midtown, midtown1960, singer, span, spires, steamer } from "./newyork.js";
import { NORTH, fleet } from "./walking.js";
import { Water } from "./water.js";

export const stops = [
  { t: 0, title: "New York, 1960", text: "This is Manhattan in 1960, from the city’s own survey of its buildings. Four entries in this catalog were proposed for New York, or were shown there. None of them has been added yet." },
  { t: 13, title: "1908", text: "The Hotel Attraction, said to be Gaudí’s, comes first. At {hotel} m it would have been taller than anything the city put up before the Empire State Building. Nobody recorded a site. We have used the blocks later cleared for the World Trade Center." },
  { t: 30, title: "1960", text: "Buckminster Fuller’s dome is two miles across and a mile high, and covers Midtown from river to river. The hotel would go under it with more than a kilometre to spare." },
  { t: 47, title: "1964", text: "Ron Herron showed his Walking Cities standing in the river off Manhattan. He gave no size. They are {city} m long here, which is our guess, and they stand just outside the dome." },
  { t: 62, title: "1969", text: "Superstudio’s Continuous Monument crosses the tip of the island, and leaves a few old skyscrapers standing in a gap. It was drawn as a warning. Where it goes on either side is ours." },
  { t: 79, title: "All at once", text: "Only Fuller was an American. The others imagined New York from Barcelona, London and Florence. Hugh Ferriss, who knew it best, gave his own city no site, so it is not here." },
  { t: 95, title: "As it is", text: "None of the four was built. Take them away, and what is left is what the gap in the Monument was meant to recall: a city that never had a single plan." },
];

const SOUTH = -2416; // where the plan of Midtown stops and the plan of downtown begins

export async function make({ facts, load, stage }) {
  const f = facts["new-york"];
  const { hotel: H, dome: R, city: L, square: u } = f.size;
  const { hotel: WARD, monument: M } = f.shape; // the hotel's blocks, from Times Square
  const ward = (x, y) => [WARD[0] + x, WARD[1] + y];
  const [upper, lower] = await Promise.all([load("midtown.json"), load("lower.json")]);
  stage.camera.far = 30000;
  const scene = new T.Scene();
  const sky = new Air(scene, { ground: [0.29, 0.27, 0.24], shadow: 900, map: 3072 });
  const rnd = dice(1960);
  const water = new Water({ size: 30000, height: 0, deep: [0.018, 0.034, 0.036], swell: 0.5 });
  scene.add(water.mesh);

  // --- where the Monument runs ----------------------------------------------------------------------------

  const TURN = M.turn; // from New Jersey to Brooklyn, across the point
  const [MC, MS] = [Math.cos(TURN), Math.sin(TURN)];
  const MID = M.mid; // among the towers round Wall Street
  const along = (p, q) => [MID[0] + p * MC - q * MS, MID[1] + p * MS + q * MC];
  const { half: HALF, high: HIGH, under: UNDER } = M; // in squares: half its width, its height, and how far it clears the water
  const [G0, G1, GQ] = M.gap;
  const [P0, P1] = [-440, 440]; // and how far it goes, which is out of sight
  const uFront = { value: -1e5 }; // how far it has come, in metres
  const LINE = `vec2 m_ = vec2((vWorld.x - ${MID[0].toFixed(1)}) * ${MC.toFixed(5)} + (vWorld.y - ${MID[1].toFixed(1)}) * ${MS.toFixed(5)}, -(vWorld.x - ${MID[0].toFixed(1)}) * ${MS.toFixed(5)} + (vWorld.y - ${MID[1].toFixed(1)}) * ${MC.toFixed(5)});`;
  // whatever it runs over is gone, save in the gap
  const over = `{ ${LINE} if (vWorld.z > 3.1 && m_.x < uFront && abs(m_.y) < ${(HALF * u).toFixed(1)} && !(m_.x > ${(G0 * u).toFixed(1)} && m_.x < ${(G1 * u).toFixed(1)} && abs(m_.y) < ${(GQ * u).toFixed(1)})) discard; }`;

  // --- the city ------------------------------------------------------------------------------------------------

  const near = (x, y) => { const [p, q] = [x - WARD[0], y - WARD[1]]; return Math.abs(p * 0.9746 - q * 0.224) < 82 && Math.abs(p * 0.224 + q * 0.9746) < 98; };
  const head = "uniform float uFront;";
  const uniforms = { uFront };
  const { skin, dry, outskirts } = midtown1960(scene, upper, dice(1960), {
    uniforms, head, wall: over, cap: over, plain: over, dock: over,
    known: (x, y) => x > -2830 && x < 1090 && y < SOUTH && y > -6200,
    earth: `if (w.y < ${SOUTH}.0 && w.x > -2900.0 && w.x < 1090.0 && w.y > -6200.0) { c = mix(vec3(0.115, 0.112, 0.108), vec3(0.17, 0.162, 0.15), vnoise(w * 0.05)) * (0.88 + 0.24 * vnoise(w * 0.9)); float g_ = 1.0; ${[[-2744, -5719, 170, 120], [-1815, -4675, 60, 120], [-1081, -2665, 120, 80], [236, -3143, 95, 110]].map(([x, y, a, b]) => `g_ = min(g_, length((w - vec2(${x}.0, ${y}.0)) / vec2(${a}.0, ${b}.0)));`).join(" ")} c = mix(c, vec3(0.10, 0.14, 0.05) * (0.8 + 0.4 * vnoise(w * 0.5)), ss(1.0, 0.94, g_)); }`,
  });
  const ground = buildings(upper);
  const edge = (o) => { const d = o.rings[0].map((p) => Math.hypot(...p)); return Math.min(...d) < R + 9 && Math.max(...d) > R - 9; };
  const uptown = city(ground.filter((o) => !edge(o)), skin, { base: BASE, tile: 800 });
  scene.add(uptown);
  const rim = city(ground.filter(edge), skin, { base: BASE, tile: 1700 }); // what is in the way of the dome's foot
  // buildings that would stand through the Monument, or halfway out of its side
  const beneath = (x, y, o) => {
    const [p, q] = [(x - MID[0]) * MC + (y - MID[1]) * MS, (y - MID[1]) * MC - (x - MID[0]) * MS];
    const side = o.rings[0].map(([a, b]) => Math.abs((b - MID[1]) * MC - (a - MID[0]) * MS) < HALF * u);
    return (o.height > HIGH * u - 8 && Math.abs(q) < HALF * u && !(p > G0 * u && p < G1 * u && Math.abs(q) < GQ * u)) || (side.includes(true) && side.includes(false));
  };
  const out = (x, y) => near(x, y) || Math.hypot(x - WARD[0] - 221, y - WARD[1] + 222) < 24; // the hotel's site, and the Singer Tower's
  const high = city(buildings(lower, (...o) => !beneath(...o)), skin, { base: BASE, tile: 1700 });
  scene.add(rim, high, city(buildings(lower, (...o) => out(...o) || beneath(...o)), skin, { base: BASE, tile: 800 }));
  const here = city(buildings(lower, (x, y) => !near(x, y)), skin, { base: BASE, tile: 1700 }); // and of the hotel
  scene.add(here);

  const tall = new Builder();
  spires(tall);
  singer(tall, WARD);
  scene.add(tall.mesh(stuff({ key: "spires", window: [2.9, 3.7, 1.3, 2.2], lit: 0.34, rough: 0.14, foot: BASE, uniforms, head, color: over })));
  const civil = new Builder();
  const slips = harbour(civil, WARD);
  scene.add(civil.mesh(stuff({ key: "harbour", rough: 0.3, grain: 0.4, side: T.DoubleSide, uniforms, head, color: over }), { cast: false }));
  const steel = new Builder();
  span(steel, [-520, -5250], [0.398, -0.917], { main: 448, side: 221 }); // the Manhattan Bridge
  span(steel, [1010, -4590], [0.938, -0.346], { main: 488, side: 182, tone: [0.33, 0.33, 0.31] }); // the Williamsburg
  scene.add(steel.mesh(stuff({ key: "steel", rough: 0.1, side: T.DoubleSide })));
  const leaves = [];
  for (const [x, y, a, b, n] of [[-2744, -5719, 160, 110, 170], [-1815, -4675, 55, 110, 60], [-1081, -2665, 112, 74, 80], [236, -3143, 90, 102, 90]]) for (let i = 0; i < n; i++) { const [r, t] = [Math.sqrt(rnd()), rnd(0, 6.283)]; const [p, q] = [x + a * r * Math.cos(t), y + b * r * Math.sin(t)]; if (dry(p, q)) leaves.push([p, q, rnd(9, 15), BASE]); }
  scene.add(trees(leaves, { kind: "far", uniforms, head, seed: 60 }));

  const liner = steamer({ long: 260, stacks: 2, decks: 4, hull: [0.045, 0.05, 0.06], stack: [0.45, 0.10, 0.05] });
  const freighter = steamer({ long: 110, stacks: 1, decks: 1, hull: [0.14, 0.12, 0.10], stack: [0.08, 0.08, 0.08] });
  const ferry = steamer({ long: 80, stacks: 1, decks: 2, hull: [0.50, 0.33, 0.10], stack: [0.06, 0.06, 0.06] });
  const cruise = (list, speed) => list.map(([x0, y0, x1, y1, phase]) => ({ from: [x0, y0, 0], to: [x1, y1, 0], speed, phase }));
  const ships = [
    traffic(liner, cruise([[-3700, -8600, -4150, -6500, 0.3]], 7), { bob: 0 }),
    traffic(freighter, [...cruise([[-5600, -8900, -3900, -6700, 0.6], [-3300, -9800, -3000, -6900, 0.2]], 4), ...slips.filter((s) => s[3] < 0.35).map(([x, y, turn]) => ({ from: [x, y, 0], turn }))]),
    traffic(ferry, cruise([[-2560, -6080, -3650, -9900, 0.12], [-3750, -9900, -2640, -6080, 0.55], [-4350, -3650, -2720, -3500, 0.4]], 8)),
  ];
  scene.add(...ships);

  // --- 1908 -----------------------------------------------------------------------------------------------------------

  const uUp = { value: 1e4 }; // how much of the hotel there is
  const a = attraction(H, dice(1908));
  const cut = "if (vWorld.z > uUp) discard;";
  const known = { head: `${a.head} uniform float uUp;`, uniforms: { ...a.uniforms, uUp } };
  const inn = group(
    a.shell.mesh(stuff({ key: "attraction", rough: 0.3, grain: 0.7, grime: 0.12, side: T.DoubleSide, ...known, color: cut + a.mosaic })),
    a.lining.mesh(stuff({ key: "attrlining", rough: 0.2, grain: 0.6, ...known, color: cut + a.joined })),
    a.panes.mesh(stuff({ key: "attrpanes", gloss: 0.8, ...known, color: cut + a.ghost + a.joined }), { cast: false }),
    a.star.mesh(stuff({ key: "star", gloss: 0.3, rough: 0, ...known, color: cut + a.ghost, glow: "outgoingLight += vec3(2.6, 1.8, 0.8) * uNight * 1.6 + diffuseColor.rgb * 0.25;" })),
  );
  inn.position.set(...WARD, 0);
  scene.add(inn);

  // --- 1960 -----------------------------------------------------------------------------------------------------------

  const dome = bubble(R, dice(1960));
  dome.uMirror.value = 0.62;
  scene.add(dome.back, dome.front, dome.edge);

  // --- 1964 -----------------------------------------------------------------------------------------------------------

  const uAway = { value: 0 }; // how much of the cities has gone
  const walkers = fleet(scene, L, { uniforms: { uAway }, head: "uniform float uAway;", color: "if (uAway > 0.001 && hash1(floor(vWorld.xz * 0.5) + floor(vWorld.y * 0.5) * 0.37) < uAway * 1.02) discard;" });
  const { BELLY, LINKS, SECT, N, cities, legs, feet, corridors, sections, stand, port } = walkers;
  const river = (t) => f.shape.berths.map(([p, q, turn], i) => {
    const [x, y] = midtown(p, q);
    const head_ = NORTH + turn;
    const s = t - 47 - [0, 1.2, 0.6, 2.2, 1.7][i];
    const [gone, out, up] = [620 * (1 - smooth(-3, 5, s)), smooth(4.4, 6.4, s), smooth(6, 9, s)];
    const back = turn === -0.1 ? -1 : 1;
    return { x: x + Math.cos(head_) * back * gone, y: y + Math.sin(head_) * back * gone, z: -4, head: head_, out, dz: -(BELLY - 7) * (1 - up) };
  });

  // --- 1969 -----------------------------------------------------------------------------------------------------------

  const bars = new Builder();
  const put = (p, q, z, [np, nq, nz]) => ruled(bars, u, [p * u, q * u, z * u], [np, nq, nz], TURN, along);
  const EACH = 10;
  for (let p = P0; p < P1; p += EACH) {
    let land = 0;
    for (let i = 0; i < 4; i++) for (let j = 0; j < 7; j++) land += dry(...along((p + 1 + 2.7 * i) * u, (j - 3) * 3 * u)) ? 1 / 28 : 0;
    const foot = land > 0.6 || Math.abs(p) > 170 ? 0 : UNDER;
    if (p + EACH <= G0 || p >= G1) put(p, -HALF, foot, [EACH, 2 * HALF, HIGH - foot]);
    else { // round the gap
      const [a0, a1] = [Math.max(p, G0), Math.min(p + EACH, G1)];
      if (a0 > p) put(p, -HALF, 0, [a0 - p, 2 * HALF, HIGH]);
      if (a1 < p + EACH) put(a1, -HALF, 0, [p + EACH - a1, 2 * HALF, HIGH]);
      put(a0, -HALF, 0, [a1 - a0, HALF - GQ, HIGH]);
      put(a0, GQ, 0, [a1 - a0, HALF - GQ, HIGH]);
    }
    if (foot) for (const q of [-HALF, -4, 3, HALF - 1]) put(p, q, -0.2, [1, 1, UNDER + 0.2]);
  }
  const white = bars.mesh(marble({ key: "bars", gloss: 0.5, uniforms, head, side: T.DoubleSide, color: `{ ${LINE} if (m_.x > uFront) discard; }` }));
  const face = new Builder(); // the end that moves
  ruled(face, u, [0, -HALF * u, UNDER * u], [0.02, 2 * HALF, HIGH - UNDER], 0);
  const end = face.mesh(marble({ key: "end" }));
  end.rotation.z = TURN;
  scene.add(white, end);

  // --- names ---------------------------------------------------------------------------------------------------------

  const names = new T.Group();
  for (const [lines, at, size] of [
    [["Hotel Attraction", "1908"], [...ward(0, 0), H + 260], 230],
    [["Dome over Manhattan", "1960"], [0, 0, R + 400], 370],
    [["Walking City", "1964"], [...midtown(-2560, -120), 760], 330],
    [["Continuous Monument", "1969"], [...along(-1300, -1500), 240], 190],
  ]) {
    const o = label(lines, { tall: size });
    o.material.opacity = 0;
    o.position.set(...at);
    names.add(o);
  }
  scene.add(names);
  const crowd = [...cities.map(({ g }) => g), legs, feet, corridors];

  // --- the flight ----------------------------------------------------------------------------------------------------------

  const eye = (p, q, z) => [...midtown(p, q), z];
  const shots = [
    [
      [0, -5480, -7900, 105, -2350, -4900, 175, 34],
      [13, -4050, -6900, 230, -2000, -4700, 170, 42],
    ],
    [
      [13, ...ward(-980, -560), 150, ...ward(0, 20), 150, 46],
      [21, ...ward(-720, -120), 190, ...ward(10, 0), 185, 48],
      [30, ...ward(-560, 420), 330, ...ward(90, -110), 170, 50],
    ],
    [
      [30, -3270, -6050, 470, -1450, -2700, 420, 50],
      [39, -2990, -5700, 560, -900, -1800, 560, 52],
      [47, -2150, -4350, 760, -200, -600, 640, 56],
    ],
    [
      [47, ...eye(-2690, -1800, 40), ...eye(-2430, -300, 130), 50],
      [55, ...eye(-2800, -1210, 30), ...eye(-2430, -180, 170), 56],
      [62, ...eye(-2985, -640, 130), ...eye(-2380, 20, 190), 64],
    ],
    [
      [62, -4600, -7700, 900, -2300, -5250, 60, 46],
      [71, -3750, -6750, 800, -2250, -5280, 70, 46],
      [79, -2990, -5640, 470, -2330, -5230, 120, 48],
    ],
    [
      [79, -5700, -8600, 980, -1650, -3500, 430, 42],
      [95, -7000, -7500, 1250, -1500, -3100, 430, 42],
    ],
    [
      [95, -5700, -8300, 820, -1500, -3500, 380, 44],
      [104, -4900, -7600, 520, -1750, -4100, 240, 42],
      [114, -3900, -6900, 250, -1950, -4600, 170, 42],
    ],
  ];

  let still = null;
  return flight({
    f, scene, sky, shots, water,
    near: () => 8,
    orbit: { target: [-1300, -2900, 200], radius: [700, 11000], start: [8200, -2.35, 0.24], low: 12, fov: 48 },
    hours: [[0, 8.4], [13, 9], [13.1, 14.6], [30, 16], [30.1, 10], [47, 12.6], [47.1, 16.6], [62, 17.8], [62.1, 11], [79, 13.5], [79.1, 15.2], [95, 17], [95.1, 18.1], [105, 19.0], [114, 19.6]],
    declination: 14,
    haze: [[0, 11000], [30, 10000], [30.1, 15000], [79, 15000], [79.1, 20000], [114, 16000]],
    exposure: [[0, 1.15], [79, 1.12], [95, 1.15], [104, 1.35], [114, 1.7]],
    bloom: [[0, 0.3], [95, 0.32], [114, 0.75]],
    light: { tint: 1.4, moon: 0.25 },
    each({ t, free }) {
      // from a distance the cities need neither shadows nor reflections
      const close = t < 62 && !free;
      water.hide = close ? [names, ...ships] : [names, ...ships, ...crowd, uptown, ...outskirts];
      if (close !== crowd.close) for (const m of [...crowd, inn]) m.traverse((o) => { o.castShadow = (close || m === inn) && o !== inn.children[1] && o !== inn.children[2]; });
      crowd.close = close;
      const gone = free ? 0 : smooth(98, 106, t);
      // the hotel
      uUp.value = free || t > 30 ? 1e4 : BASE - 1 + (H + 12) * smooth(15, 24, t);
      a.uGone.value = gone;
      inn.visible = free || (t > 13 && gone < 1);
      here.visible = !free && (t < 15.2 || gone > 0.5);
      // the dome
      const shut = free ? 2 : t < 30 ? -1 : t < 60 ? -0.1 + 1.25 * smooth(31.5, 43, t) : gone > 0 ? 1.2 - 1.4 * smooth(97.5, 106, t) : 2;
      dome.uBuilt.value = shut;
      for (const m of [dome.back, dome.front]) m.visible = shut > -0.05;
      dome.edge.visible = shut > -0.05;
      rim.visible = shut < 0.02;
      // the cities
      const afoot = free || (t >= 47 && gone < 1);
      uAway.value = gone;
      for (const { g } of cities) g.visible = afoot;
      legs.visible = feet.visible = afoot;
      const pose = free || t > 63 ? 99 : t;
      if (afoot && pose !== still) {
        still = pose;
        const now = river(pose).map((c, i) => stand(i, c));
        legs.instanceMatrix.needsUpdate = feet.instanceMatrix.needsUpdate = true;
        LINKS.forEach(([i, j], k) => {
          const s = Math.max(smooth(57 + 0.5 * k, 60 + 0.5 * k, pose), 0.001);
          const [p, q] = [port(now[i], now[j]), port(now[j], now[i])];
          sections(corridors, k * SECT, p, p.map((v, d) => v + (q[d] - v) * s), SECT, Math.max(Math.hypot(q[0] - p[0], q[1] - p[1], q[2] - p[2]) * 0.21, 8), 5.4, 3.9);
        });
        corridors.instanceMatrix.needsUpdate = true;
      }
      corridors.visible = afoot && (free || t > 57);
      // the Monument
      const front = free ? 1e5 : t < 62 ? -1e5 : t < 79 ? ramp([[62, -4200], [71, 4200], [75, 1e5]], t) : ramp([[97, 1e5], [98, 6000], [105, -6500], [106, -1e5]], t);
      uFront.value = front;
      white.visible = front > P0 * u;
      high.visible = front < 700;
      end.visible = white.visible && front < P1 * u;
      end.position.set(...along(front, 0), 0);
      // the names
      const shown = free ? 0 : smooth(80.5, 82.5, t) * (1 - smooth(93, 94.6, t));
      names.visible = shown > 0.01;
      for (const o of names.children) o.material.opacity = shown;
      ships[0].visible = free || t < 62 || t > 79;
      air.uCloud.value = t < 47 || free ? 0.42 : t < 62 ? 0.5 : 0.4;
      const focus = free ? [-1500, -3000, 0] : t < 13 ? [-2100, -5000, 0] : t < 30 ? [...ward(40, 0), 0] : t < 47 ? [...(t < 39 ? ward(0, 0) : [-700, -2200]), 0] : t < 62 ? [...midtown(-2450, -100), 0] : t < 79 ? [-2150, -5300, 0] : [-2100, -4700, 0];
      sky.focus.set(...focus);
      sky.reach = free ? 2600 : t < 13 ? 1300 : t < 30 ? 620 : t < 47 ? 1500 : t < 62 ? 900 : t < 79 ? 1100 : 2600;
      return { shadows: free || (t > 13 && t < 30) || (t > 47 && t < 79) || gone > 0 };
    },
  });
}
