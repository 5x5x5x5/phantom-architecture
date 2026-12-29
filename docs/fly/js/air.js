// Sun, sky and haze, shared by everything that is drawn.
//
// The sky is one function of direction, `skyAt`. The dome shows it, water and
// glass reflect it, and distance fades towards it, so they always agree.
// World axes are the catalog's: x east, y north, z up, in metres.

import * as T from "../vendor/three.module.min.js";

const v = (...c) => new T.Vector3(...c);

export const air = {
  uSun: { value: v(0, -1, 0.3).normalize() },
  uZenith: { value: v() },
  uHorizon: { value: v() },
  uGlow: { value: v() },
  uDensity: { value: 1 / 2600 },
  uScale: { value: 260 },
  uStars: { value: 0 },
  uCloud: { value: 0.5 },
  uCloudLit: { value: v(1, 1, 1) },
  uNight: { value: 0 },
  uClock: { value: 0 },
  uTurn: { value: 0 },
  uMist: { value: new T.Vector4(0, 1, 0, 1) }, // a layer of cloud round the eye: foot, top, strength, reach
};

const START = Object.fromEntries(Object.entries(air).map(([k, u]) => [k, u.value.clone?.() ?? u.value]));

/** Back to the values above, before another building is loaded. */
export function clear() {
  for (const [k, value] of Object.entries(START)) air[k].value.copy ? air[k].value.copy(value) : (air[k].value = value);
}

// By the sun's height in degrees: zenith, horizon, glow round the sun, sunlight.
const HOURS = [
  [-18, [0.0028, 0.0050, 0.0130], [0.0085, 0.0115, 0.0220], [0, 0, 0], [0, 0, 0]],
  [-12, [0.0040, 0.0080, 0.0240], [0.0160, 0.0200, 0.0420], [0.03, 0.02, 0.04], [0, 0, 0]],
  [-6, [0.0140, 0.0270, 0.0780], [0.0850, 0.0820, 0.1270], [0.42, 0.16, 0.10], [0, 0, 0]],
  [-2, [0.0450, 0.0820, 0.1900], [0.2800, 0.2150, 0.2280], [1.15, 0.42, 0.16], [0, 0, 0]],
  [0.5, [0.0800, 0.1350, 0.2700], [0.4400, 0.3150, 0.2900], [1.55, 0.62, 0.24], [1.3, 0.50, 0.17]],
  [3, [0.1200, 0.1950, 0.3700], [0.5800, 0.4700, 0.4100], [1.45, 0.78, 0.38], [2.7, 1.45, 0.66]],
  [9, [0.1550, 0.2650, 0.4900], [0.6600, 0.6500, 0.6500], [1.05, 0.76, 0.50], [3.5, 2.55, 1.65]],
  [20, [0.1500, 0.2850, 0.5700], [0.6200, 0.7100, 0.8000], [0.70, 0.62, 0.52], [3.9, 3.35, 2.65]],
  [50, [0.1250, 0.2700, 0.6000], [0.5400, 0.6700, 0.8200], [0.45, 0.45, 0.42], [4.1, 3.80, 3.30]],
];

const mix = (a, b, k) => a + (b - a) * k;

function hour(alt, column) {
  let i = 0;
  while (i < HOURS.length - 2 && HOURS[i + 1][0] < alt) i++;
  const [a, b] = [HOURS[i], HOURS[i + 1]];
  const k = Math.min(Math.max((alt - a[0]) / (b[0] - a[0]), 0), 1);
  return a[column].map((c, n) => mix(c, b[column][n], k));
}

/** The sun's bearing for a latitude, a declination and an hour, as a unit vector. */
export function sunAt(latitude, declination, hourOfDay) {
  const r = Math.PI / 180;
  const [p, d, h] = [latitude * r, declination * r, (hourOfDay - 12) * 15 * r];
  return v(
    -Math.cos(d) * Math.sin(h),
    Math.sin(d) * Math.cos(p) - Math.cos(d) * Math.cos(h) * Math.sin(p),
    Math.sin(p) * Math.sin(d) + Math.cos(p) * Math.cos(d) * Math.cos(h),
  );
}

export const GLSL = /* glsl */ `
uniform vec3 uSun, uZenith, uHorizon, uGlow, uCloudLit;
uniform float uDensity, uScale, uStars, uCloud, uNight, uClock, uTurn;
uniform vec4 uMist;

/* smoothstep, but defined whichever way round its edges are */
float ss(float a, float b, float x){ x = clamp((x - a) / (b - a), 0.0, 1.0); return x * x * (3.0 - 2.0 * x); }
float hash1(vec2 p){ p = fract(p * vec2(123.34, 345.45)); p += dot(p, p + 34.345); return fract(p.x * p.y); }
vec2 hash2(vec2 p){ float n = hash1(p); return vec2(n, hash1(p + n + 7.13)); }
float vnoise(vec2 p){
  vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash1(i), hash1(i + vec2(1, 0)), f.x), mix(hash1(i + vec2(0, 1)), hash1(i + vec2(1, 1)), f.x), f.y);
}
float fbm(vec2 p){ float a = 0.5, s = 0.0; for (int i = 0; i < 4; i++) { s += a * vnoise(p); p = mat2(1.6, 1.2, -1.2, 1.6) * p + 3.1; a *= 0.5; } return s; }

vec3 skyAt(vec3 d){
  float up = max(d.z, 0.0);
  float s = max(dot(d, uSun), 0.0);
  float low = exp(-up * 5.5);
  vec3 c = mix(uZenith, uHorizon, pow(1.0 - up, 3.2) * 0.72 + low * 0.28);
  vec2 dh = normalize(d.xy + 1e-5), sh = normalize(uSun.xy + 1e-5);
  float side = pow(max(dot(dh, sh) * 0.5 + 0.5, 0.0), 3.0);
  c += uGlow * (0.34 * side * exp(-up * 7.0) + 0.16 * pow(s, 6.0) + 0.30 * pow(s, 48.0));
  return c;
}
/* Distance: a haze that thins with height, the colour of the sky behind it. */
float hazeOf(vec3 from, vec3 to){
  vec3 r = to - from; float len = length(r);
  float a = max(from.z, 0.0) / uScale, b = max(to.z, 0.0) / uScale;
  float mean = abs(b - a) < 1e-3 ? exp(-a) : (exp(-a) - exp(-b)) / (b - a);
  return 1.0 - exp(-len * uDensity * mean);
}
/* Being inside a cloud: how much of it lies between two points, with soft edges above and below. */
float rampTo(float x){ x = max(x, 0.0); return x < 1.0 ? 0.5 * x * x : x - 0.5; }
vec3 misted(vec3 c, vec3 from, vec3 to){
  if (uMist.z <= 0.0) return c;
  vec3 r = to - from; float len = length(r), w = (uMist.y - uMist.x) * 0.4;
  r *= min(1.0, uMist.w / len); len = min(len, uMist.w);
  if (abs(r.z) < 0.05) r.z = 0.05;
  float a = from.z, b = from.z + r.z;
  float inside_ = w * (rampTo((b - uMist.x) / w) - rampTo((b - uMist.y) / w) - rampTo((a - uMist.x) / w) + rampTo((a - uMist.y) / w)) / r.z;
  vec3 white = uHorizon * 0.62 + uCloudLit * 0.42 + uGlow * 0.30 * pow(max(dot(r / len, uSun), 0.0), 3.0);
  return mix(white * (0.94 + 0.10 * r.z / len), c, exp(-len * uMist.z * max(inside_, 0.0)));
}
vec3 hazed(vec3 c, vec3 from, vec3 to){
  vec3 d = normalize(to - from);
  c = mix(c, skyAt(normalize(vec3(d.xy, max(d.z, 0.0) * 0.6 + 0.015))), hazeOf(from, to));
  return misted(c, from, to);
}
`;

/** Give a built-in material the shared air, and any extra shader text. */
export function dress(material, { uniforms = {}, vertex = "", vertexHead = "", head = "", color = "", glow = "", normal = "", light = "", begin = "", beginNormal = "", key = "" } = {}) {
  material.fog = false;
  material.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, air, uniforms);
    s.vertexShader = s.vertexShader
      .replace("#include <common>", `#include <common>\nvarying vec3 vWorld;\n${vertexHead}`)
      .replace("#include <beginnormal_vertex>", `#include <beginnormal_vertex>\n${beginNormal}`)
      .replace("#include <begin_vertex>", `#include <begin_vertex>\n${begin}`)
      .replace("#include <project_vertex>", `#include <project_vertex>
        vec4 vw = vec4(transformed, 1.0);
        #ifdef USE_INSTANCING
          vw = instanceMatrix * vw;
        #endif
        vWorld = (modelMatrix * vw).xyz;
        ${vertex}`);
    s.fragmentShader = s.fragmentShader
      .replace("#include <common>", `#include <common>\nvarying vec3 vWorld;\n${GLSL}\n${head}`)
      .replace("#include <color_fragment>", `#include <color_fragment>\n${color}`)
      .replace("#include <normal_fragment_maps>", `#include <normal_fragment_maps>\n${normal}`)
      .replace("#include <lights_fragment_end>", `#include <lights_fragment_end>\n${light}`)
      .replace("#include <opaque_fragment>", `
        vec3 look = normalize(vWorld - cameraPosition);
        vec3 worldN = normalize((vec4(normal, 0.0) * viewMatrix).xyz);
        ${glow}
        outgoingLight = hazed(outgoingLight, cameraPosition, vWorld);
        #include <opaque_fragment>`);
  };
  material.customProgramCacheKey = () => key + color.length + glow.length + vertex.length + light.length + begin.length;
  return material;
}

/** A plain shader with the same air. */
export function shader(options) {
  const { uniforms = {}, fragmentShader, ...rest } = options;
  const m = new T.ShaderMaterial({ ...rest, fragmentShader: GLSL + fragmentShader });
  m.uniforms = { ...air, ...uniforms }; // shared, not copied
  return m;
}

/** The dome, the sunlight and the light of the whole sky. */
export class Air {
  constructor(scene, { ground = [0.3, 0.29, 0.27], shadow = 900, map = 2048, clouds = "" } = {}) {
    this.sun = new T.DirectionalLight(0xffffff, 1);
    this.sky = new T.HemisphereLight(0xffffff, 0xffffff, 1);
    this.sky.position.set(0, 0, 1);
    this.ground = ground;
    this.moon = v(0.35, 0.55, 0.62).normalize();
    this.moonlight = 1;
    this.focus = v();
    this.reach = shadow;
    const s = this.sun.shadow;
    this.sun.castShadow = true;
    s.mapSize.set(map, map);
    s.camera.up.set(0, 0, 1);
    s.bias = -0.0004;
    s.normalBias = 0.9;
    scene.add(this.sun, this.sun.target, this.sky);
    this.dome = new T.Mesh(
      new T.SphereGeometry(1, 48, 32),
      shader({
        side: T.BackSide,
        depthWrite: false,
        depthTest: false,
        vertexShader: `varying vec3 vDir; void main(){ vDir = position; vec4 p = projectionMatrix * mat4(mat3(viewMatrix)) * vec4(position, 1.0); gl_Position = p.xyww; }`,
        fragmentShader: /* glsl */ `
          varying vec3 vDir;
          vec3 stars(vec3 d){
            float c = cos(uTurn), s = sin(uTurn);
            d = vec3(c * d.x - s * d.y, s * d.x + c * d.y, d.z);
            vec3 a = abs(d); vec2 uv; float f;
            if (a.z > a.x && a.z > a.y) { uv = d.xy / a.z; f = d.z > 0.0 ? 1.0 : 2.0; }
            else if (a.x > a.y) { uv = d.yz / a.x; f = d.x > 0.0 ? 3.0 : 4.0; }
            else { uv = d.xz / a.y; f = d.y > 0.0 ? 5.0 : 6.0; }
            vec3 sum = vec3(0.0);
            float size = length(fwidth(vDir)) * 0.62;
            for (int i = 0; i < 2; i++) {
              float n = i == 0 ? 15.0 : 46.0;
              vec2 g = uv * n, id = floor(g); vec2 h = hash2(id + f * 31.0 + float(i) * 97.0);
              float r = length(fract(g) - 0.2 - 0.6 * h);
              float m = pow(hash1(id * 1.7 + f * 13.0), 14.0);
              float w = size * n * (0.8 + 0.5 * m) + 0.004;
              sum += mix(vec3(0.75, 0.85, 1.0), vec3(1.0, 0.86, 0.7), h.y) * m * ss(w, w * 0.2, r) * (i == 0 ? 2.2 : 0.8);
            }
            return sum;
          }
          void main(){
            vec3 d = normalize(vDir);
            vec3 c = skyAt(d);
            float s = max(dot(d, uSun), 0.0);
            if (uStars > 0.001) c += stars(d) * uStars * ss(0.02, 0.35, d.z);
            ${clouds || /* glsl */ `
            float veil = 0.0;
            if (d.z > 0.0) {
              vec2 p = d.xy / (d.z + 0.16);
              float n = fbm(p * vec2(0.9, 2.1) + vec2(uClock * 0.004, 0.0));
              veil = ss(0.86 - uCloud * 0.62, 1.02 - uCloud * 0.35, n + 0.16 * fbm(p * 4.0)) * ss(0.0, 0.14, d.z);
              vec3 lit = uCloudLit * (0.75 + 0.9 * pow(s, 5.0)) + uGlow * 0.5 * pow(s, 10.0);
              c = mix(c, lit * mix(1.0, 1.6, uNight), veil * 0.86);
            }`}
            c += uGlow * 34.0 * ss(0.99990, 0.99997, s) * (1.0 - veil) * ss(-0.02, 0.0, d.z);
            gl_FragColor = vec4(misted(c, cameraPosition, cameraPosition + d * 9000.0), 1.0);
          }`,
      }),
    );
    this.dome.frustumCulled = false;
    this.dome.renderOrder = -10;
    scene.add(this.dome);
    this._was = v();
  }

  /** Set the hour by the sun's direction. Returns true when shadows must be redrawn. */
  set(sun, { density, tint = 1, moonlight = this.moonlight, fill = 1, lift = 0 } = {}) {
    air.uSun.value.copy(sun);
    const alt = (Math.asin(sun.z) * 180) / Math.PI;
    const [zenith, horizon, glow] = [1, 2, 3].map((c) => hour(alt, c));
    const light = hour(alt + lift, 4); // from a height the sun stands higher
    air.uZenith.value.set(...zenith);
    air.uHorizon.value.set(...horizon);
    air.uGlow.value.set(...glow);
    if (density) air.uDensity.value = density;
    const night = Math.min(Math.max((-alt - 1) / 9, 0), 1);
    air.uNight.value = Math.min(Math.max((2.5 - alt) / 8, 0), 1);
    air.uStars.value = Math.min(Math.max((-alt - 7) / 7, 0), 1);
    air.uCloudLit.value.set(...horizon.map((c, i) => c * 1.05 + light[i] * 0.09 + glow[i] * 0.12));
    const day = light[0] > 0.01;
    const dir = day ? sun : this.moon;
    this.sun.color.setRGB(...(day ? light : [0.10 * night * moonlight, 0.135 * night * moonlight, 0.21 * night * moonlight]));
    this.sun.intensity = tint;
    const sky = zenith.map((c, i) => (c * 1.35 + horizon[i] * 0.85) * fill);
    this.sky.color.setRGB(...sky);
    this.sky.groundColor.setRGB(...this.ground.map((g, i) => g * (sky[i] * 0.75 + light[i] * 0.22 * Math.max(sun.z, 0.12))));
    // Keep the shadow map still until the light has moved enough to show.
    const moved = this._was.distanceTo(dir) > 0.0035 || this._focus !== this.focus.toArray() + "|" + this.reach;
    if (moved) {
      this._was.copy(dir);
      this._focus = this.focus.toArray() + "|" + this.reach;
      const r = this.reach;
      const c = this.sun.shadow.camera;
      this.sun.position.copy(this.focus).addScaledVector(dir, r * 2.2);
      this.sun.target.position.copy(this.focus);
      Object.assign(c, { left: -r, right: r, top: r, bottom: -r, near: r * 0.2, far: r * 4.4 });
      c.updateProjectionMatrix();
    }
    return moved;
  }
}
