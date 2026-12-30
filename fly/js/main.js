// The page: choosing a flight, loading it, flying it, and letting go of the wheel.

import * as T from "../vendor/three.module.min.js";
import { clear } from "./air.js";
import { Stage, smooth } from "./stage.js";

// In catalog order, and then the ones with several buildings in them.
const FLIGHTS = {
  babel: { file: "./babel.js", need: [], minutes: "2 min" },
  sforzinda: { file: "./sforzinda.js", need: [], minutes: "1½ min" },
  "ideal-city": { file: "./ideal.js", need: [], minutes: "1½ min" },
  "newton-cenotaph": { file: "./newton.js", need: ["stars.json"], minutes: "2 min" },
  chaux: { file: "./chaux.js", need: [], minutes: "1½ min" },
  "soane-royal-palace": { file: "./soane.js", need: [], minutes: "1½ min" },
  "citta-nuova": { file: "./citta.js", need: [], minutes: "1½ min" },
  "hotel-attraction": { file: "./hotel.js", need: ["downtown.json"], minutes: "2 min" },
  "tribune-column": { file: "./tribune.js", need: ["michigan.json"], minutes: "1½ min" },
  tatlin: { file: "./tatlin.js", need: ["petrograd.json"], minutes: "2 min" },
  ferriss: { file: "./ferriss.js", need: [], minutes: "2 min" },
  "plan-voisin": { file: "./voisin.js", need: ["paris.json"], minutes: "2 min" },
  broadacre: { file: "./broadacre.js", need: [], minutes: "2 min" },
  "mile-high": { file: "./mile.js", need: ["chicago.json"], minutes: "2½ min" },
  "palace-of-soviets": { file: "./soviets.js", need: ["moscow.json"], minutes: "2 min" },
  volkshalle: { file: "./volkshalle.js", need: ["berlin.json"], minutes: "2 min" },
  "dome-over-manhattan": { file: "./manhattan.js", need: ["midtown.json"], minutes: "2 min" },
  "tokyo-bay": { file: "./tokyo.js", need: [], minutes: "2 min" },
  "fun-palace": { file: "./funpalace.js", need: ["lea.json"], minutes: "2 min" },
  "walking-city": { file: "./walking.js", need: ["midtown.json"], minutes: "2 min" },
  "plug-in-city": { file: "./plugin.js", need: [], minutes: "2 min" },
  "continuous-monument": { file: "./monument.js", need: ["midtown.json"], minutes: "2 min" },
  "mega-city-pyramid": { file: "./pyramid.js", need: ["tokyobay.json"], minutes: "2 min" },
  "cardiff-opera": { file: "./cardiff.js", need: ["cardiff.json"], minutes: "2 min" },
  "crystal-island": { file: "./crystal.js", need: ["nagatino.json"], minutes: "2 min" },
  "new-york": { file: "./skyline.js", need: ["midtown.json", "lower.json"], minutes: "2 min" },
};
const ORDER = Object.keys(FLIGHTS);
const $ = (id) => document.getElementById(id);
const calm = matchMedia("(prefers-reduced-motion: reduce)");
const { site } = document.body.dataset;
const [hub, show, say, wait, over, time, marks] = ["hub", "show", "say", "wait", "over", "time", "marks"].map($);
const facts = fetch("data/facts.json").then((r) => r.json());

for (const a of document.querySelectorAll("[data-to]")) a.href = site + a.dataset.to;

facts.then((all) => {
  const make = (tag, props) => Object.assign(document.createElement(tag), props);
  const parts = Map.groupBy ? Map.groupBy(ORDER, (slug) => all[slug].part) : new Map([["", ORDER]]);
  $("cards").replaceChildren(
    ...[...parts].flatMap(([part, slugs]) => {
      const row = make("div", {});
      row.append(
        ...slugs.map((slug) => {
          const f = all[slug];
          const a = make("a", { href: `#${slug}` });
          const words = make("div", {});
          words.append(make("h3", { textContent: f.name }), make("p", { textContent: `${f.by}, ${f.dates}` }), make("span", { textContent: FLIGHTS[slug].minutes }));
          a.append(make("img", { src: `posters/${slug}.webp`, alt: "", loading: "lazy", width: 1000, height: 1300 }), words);
          return a;
        }),
      );
      return [make("h2", { textContent: part }), row];
    }),
  );
  route();
});
addEventListener("hashchange", route);

let flight = null;
let from = null;

async function route() {
  const slug = location.hash.slice(1);
  flight?.stop();
  flight = null;
  const known = slug in FLIGHTS;
  hub.hidden = known;
  show.hidden = !known;
  document.title = known ? `${(await facts)[slug].name}: a fly-through` : "Fly-throughs";
  if (known) {
    from ??= scrollY;
    flight = new Flight(slug);
  } else {
    scrollTo(0, from ?? 0); // back to the same place among the cards
    from = null;
  }
}

/** Fetch with a report of how much has come. */
async function get(url, on) {
  const r = await fetch(url);
  if (!r.ok) throw new Error(`${url}: ${r.status}`);
  const [reader, parts] = [r.body.getReader(), []];
  for (let n = 0; ; ) {
    const { done, value } = await reader.read();
    if (done) break;
    parts.push(value);
    on((n += value.length));
  }
  return JSON.parse(await new Blob(parts).text());
}

class Flight {
  constructor(slug) {
    this.slug = slug;
    this.t = 0;
    this.clock = 0;
    this.look = [0, 0]; // how far the viewer has turned from the flight's own view
    this.zoom = 1;
    this.end = new AbortController();
    this.playing = !calm.matches;
    this.start().catch((e) => {
      console.error(e);
      if (this.gone) return;
      $("entry").href += "#tour"; // where the captions are in print
      wait.classList.add("failed");
      wait.classList.remove("done");
      wait.querySelector("p").textContent = /WebGL|context/i.test(String(e)) ? "This browser cannot draw 3D (WebGL 2) at the moment. The catalog entry has drawings of the building, and the words of this flight." : "The flight could not be loaded. Check the connection and try again.";
    });
  }

  on(target, name, fn, options = {}) {
    target.addEventListener(name, fn, { signal: this.end.signal, ...options });
  }

  async start() {
    const f = (await facts)[this.slug];
    const old = $("view");
    const canvas = old.cloneNode(); // a canvas keeps its first context for good
    old.replaceWith(canvas);
    this.canvas = canvas;
    wait.className = "";
    wait.querySelector("h2").textContent = f.name;
    wait.querySelector("p").textContent = `${f.by}, ${f.dates}`;
    const bar = (k) => (wait.querySelector("b").style.width = `${k * 100}%`);
    bar(0.04);
    say.className = "off";
    over.hidden = true;
    $("entry").href = site + f.page;
    $("credit").textContent = "";

    const { file, need } = FLIGHTS[this.slug];
    const got = {};
    const load = (name) =>
      get(`data/${name}`, (n) => {
        got[name] = n;
        bar(0.1 + 0.6 * Math.min(Object.values(got).reduce((a, b) => a + b, 0) / (need.length * 520_000 || 1), 1));
      });
    const module = await import(file);
    if (this.gone) return;
    this.stage = new Stage(canvas);
    clear();
    this.tour = await module.make({ facts: await facts, load, stage: this.stage });
    if (this.gone) return this.stage.dispose();
    this.stops = module.stops.map((s) => ({ ...s, text: s.text.replace(/\{(\w+)\}/g, (_, k) => f.words[k]) }));
    bar(0.8);
    await new Promise((r) => setTimeout(r, 30));
    this.pose();
    this.draw(); // compiles the shaders while the title still shows
    bar(1);
    this.controls();
    $("credit").textContent = this.tour.credit ?? "";
    wait.classList.add("done");
    this.last = performance.now();
    const loop = (now) => {
      if (this.gone) return;
      this.frame = requestAnimationFrame(loop);
      const ms = now - this.last;
      this.last = now;
      if (ms < 250 && !document.hidden) this.stage.pace(ms);
      this.step(Math.min(ms, 100) / 1000);
    };
    this.frame = requestAnimationFrame(loop);
  }

  stop() {
    this.gone = true;
    cancelAnimationFrame(this.frame);
    this.end.abort();
    this.tour?.scene.traverse((o) => {
      o.geometry?.dispose();
      for (const m of [o.material].flat()) m?.dispose();
    });
    this.stage?.dispose();
  }

  // --- each frame

  step(dt) {
    this.clock += calm.matches && !this.playing ? 0 : dt;
    if (this.playing && !this.free) {
      this.t = Math.min(this.t + dt, this.tour.length);
      if (this.t >= this.tour.length) this.finish();
      if (!this.held) this.look = this.look.map((a) => a * Math.exp(-dt * 1.4)); // ease back to the flight's view
      time.value = this.t;
    }
    if (this.free && !this.held && !calm.matches) this.free.az += dt * this.free.drift;
    if (this.cut > 0) this.cut = Math.max(0, this.cut - dt * 2.2);
    this.pose();
    this.draw();
    this.caption();
  }

  pose() {
    const c = this.stage.camera;
    if (this.free) {
      const { target, r, az, el } = this.free;
      c.position.set(target[0] + r * Math.cos(el) * Math.cos(az), target[1] + r * Math.cos(el) * Math.sin(az), target[2] + r * Math.sin(el));
      c.position.z = Math.max(c.position.z, this.tour.orbit.low ?? 2);
      this.stage.lens(this.tour.orbit.fov ?? 46, 1);
      c.lookAt(...target);
      return;
    }
    const k = this.tour.path.at(this.t);
    c.position.set(k[0], k[1], k[2]);
    this.stage.lens(k[6] * this.zoom, this.tour.near?.(this.t) ?? 1);
    c.lookAt(k[3], k[4], k[5]);
    if (this.look[0] || this.look[1]) {
      const d = new T.Vector3(k[3] - k[0], k[4] - k[1], k[5] - k[2]);
      const flat = Math.hypot(d.x, d.y);
      const az = Math.atan2(d.y, d.x) + this.look[0];
      const el = Math.min(Math.max(Math.atan2(d.z, flat) + this.look[1], -1.5), 1.5);
      c.lookAt(k[0] + Math.cos(el) * Math.cos(az), k[1] + Math.cos(el) * Math.sin(az), k[2] + Math.sin(el));
    }
  }

  draw() {
    this.stage.size();
    const o = this.tour.update(this.t, this.clock, this.stage.camera, !!this.free);
    const fade = Math.max(o.fade ?? 0, this.cut ?? 0, this.free ? 0 : 1 - smooth(0, 1.4, this.t + (this.playing ? 0 : 9)));
    this.stage.draw(this.tour.scene, { water: this.tour.water, clock: this.clock, ...o, fade, shadows: o.shadows || !this.drawn });
    this.drawn = true;
  }

  caption() {
    if (this.free) return;
    let i = this.stops.length - 1;
    while (i && this.stops[i].t > this.t + 0.01) i--;
    marks.childNodes.forEach((m, j) => {
      const from = this.stops[j].t;
      const to = this.stops[j + 1]?.t ?? this.tour.length;
      m.style.setProperty("--done", `${100 * Math.min(Math.max((this.t - from) / (to - from), 0), 1)}%`);
    });
    const next = this.stops[i + 1]?.t ?? Infinity;
    if (this.at !== i) {
      this.at = i;
      say.querySelector("h2").textContent = this.stops[i].title;
      say.querySelector("p").textContent = this.stops[i].text;
      time.setAttribute("aria-valuetext", this.stops[i].title);
    }
    const hidden = this.mute || (this.playing && (next - this.t < 0.5 || this.t < 1)) || !over.hidden;
    say.classList.toggle("off", hidden);
  }

  // --- the wheel

  controls() {
    const { canvas } = this;
    const L = this.tour.length;
    time.max = L;
    time.value = 0;
    marks.replaceChildren(
      ...this.stops.map((s, i) => {
        const m = document.createElement("i");
        m.style.flex = `${(this.stops[i + 1]?.t ?? L) - s.t} 0 0`;
        return m;
      }),
    );
    this.set(this.playing);
    const jump = (to) => {
      this.leave();
      const t = Math.min(Math.max(to, 0), L - 0.01);
      if (Math.abs(t - this.t) > 1.5) this.cut = 1; // a cut, not a lurch
      this.t = t;
      this.look = [0, 0];
      over.hidden = true;
      time.value = t;
    };
    const step = (d) => {
      const i = this.at ?? 0;
      if (d < 0) jump(this.t - this.stops[i].t > 2.5 ? this.stops[i].t : (this.stops[i - 1]?.t ?? 0));
      else jump(this.stops[i + 1]?.t ?? L);
      if (calm.matches) this.t = Math.min(this.t + 3, L); // well into the stop, as a still
    };
    this.on($("play"), "click", () => {
      if (this.free || this.t >= L - 0.02) jump(0);
      this.set(!this.playing || !!this.free);
    });
    this.on($("prev"), "click", () => step(-1));
    this.on($("skip"), "click", () => step(1));
    this.on(time, "input", () => {
      this.leave();
      this.t = +time.value;
      over.hidden = true;
    });
    this.on($("words"), "click", () => {
      this.mute = !this.mute;
      $("words").setAttribute("aria-pressed", !this.mute);
    });
    this.mute = $("words").getAttribute("aria-pressed") === "false";
    const wide = $("wide");
    wide.hidden = !document.fullscreenEnabled;
    this.on(wide, "click", () => (document.fullscreenElement ? document.exitFullscreen() : show.requestFullscreen()).catch(() => (wide.hidden = true)));
    this.on($("again"), "click", () => {
      jump(0);
      this.set(true);
    });
    this.on($("round"), "click", () => this.steer());
    const after = ORDER[(ORDER.indexOf(this.slug) + 1) % ORDER.length];
    $("next").hidden = after === this.slug;
    $("next").href = `#${after}`;
    facts.then((f) => ($("next").textContent = `Next: ${f[after].name}`));
    this.on(document, "keydown", (e) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      if (e.key === " " && !e.target.closest("button, a")) $("play").click();
      else if (e.target === time) return;
      else if (e.key === "ArrowRight") step(1);
      else if (e.key === "ArrowLeft") step(-1);
      else if (e.key === "c") $("words").click();
      else return;
      e.preventDefault();
    });

    // dragging turns the head, or the building once the flight is over
    const fingers = new Map();
    let spread = 0;
    const gap = () => {
      const [a, b] = [...fingers.values()];
      return Math.hypot(a[0] - b[0], a[1] - b[1]);
    };
    this.on(canvas, "pointerdown", (e) => {
      canvas.setPointerCapture(e.pointerId);
      fingers.set(e.pointerId, [e.clientX, e.clientY]);
      this.held = true;
      if (fingers.size === 2) spread = gap();
    });
    this.on(canvas, "pointermove", (e) => {
      const was = fingers.get(e.pointerId);
      if (!was) return;
      const [dx, dy] = [e.clientX - was[0], e.clientY - was[1]];
      fingers.set(e.pointerId, [e.clientX, e.clientY]);
      if (fingers.size === 2) {
        const now = gap();
        this.closer(spread / now);
        spread = now;
      } else if (this.free) {
        this.free.az -= dx * 0.0055;
        this.free.el = Math.min(Math.max(this.free.el + dy * 0.004, this.tour.orbit.dip ?? 0.01), 1.35);
      } else {
        const k = (this.stage.camera.fov * Math.PI) / 180 / canvas.clientHeight;
        this.look[0] += dx * k;
        this.look[1] += dy * k;
      }
    });
    const up = (e) => {
      fingers.delete(e.pointerId);
      this.held = fingers.size > 0;
    };
    this.on(canvas, "pointerup", up);
    this.on(canvas, "pointercancel", up);
    this.on(canvas, "wheel", (e) => {
      e.preventDefault();
      this.closer(Math.exp(e.deltaY * 0.0011));
    }, { passive: false });
    this.on(canvas, "webglcontextlost", () => {
      this.gone = true;
      wait.className = "failed";
      wait.querySelector("p").textContent = "The device took its graphics memory back. Go to “All flights” and start again.";
    });
  }

  closer(k) {
    if (this.free) {
      const [lo, hi] = this.tour.orbit.radius;
      this.free.r = Math.min(Math.max(this.free.r * k, lo), hi);
    } else this.zoom = Math.min(Math.max(this.zoom * k, 0.45), 1.3);
  }

  set(playing) {
    this.playing = playing;
    $("play").setAttribute("aria-label", playing ? "Pause" : "Play");
  }

  finish() {
    this.set(false);
    over.hidden = false;
  }

  steer() {
    const { target, start } = this.tour.orbit;
    this.free = { target, r: start[0], az: start[1], el: start[2], drift: 0.035 };
    over.hidden = true;
    this.cut = 1;
    say.classList.add("off");
    this.canvas.focus({ preventScroll: true });
  }

  leave() {
    if (!this.free) return;
    this.free = null;
    this.zoom = 1;
    this.at = null;
  }
}

