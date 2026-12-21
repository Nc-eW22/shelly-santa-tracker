// Runs both scripts on a PC with a mocked Shelly and a virtual clock.
// Usage: node tools/test_harness.js
// The mock replies copy the shape of the real APIs; no network is used.
"use strict";
const fs = require("fs");
const path = require("path");
const vm = require("vm");

const ROLES = ["countdown", "status", "place", "distance", "eta", "gifts", "speed", "thought", "source"];
const TAKEOFF = 1798106437071;
const DURATION = 90000000;
const MIN = 60000;
// SANTA_SIM=<file> tests another copy of the Sim
const read = (f) => fs.readFileSync(f === "santa_sim.js" && process.env.SANTA_SIM ||
  path.join(__dirname, "..", "scripts", f), "utf8");

function makeWorld(opts) {
  const w = {
    now: opts.start, values: {}, configs: {}, tooBig: [], queue: [], timers: [], logs: [],
    mode: "ok", simRunning: true, inFlight: 0, maxInFlight: 0, errors: [],
  };
  class FakeDate extends Date {
    constructor(...a) { if (a.length) super(...a); else super(w.now); }
    static now() { return w.now; }
  }

  const sim = vm.createContext({ console: { log: () => {} } });
  // like the Pill: no atan2, bad atan/asin near 1, bad sin/cos below zero
  vm.runInContext("delete Math.atan2; delete Math.asin; const a = Math.atan;" +
    "Math.atan = (x) => Math.abs(x) > 0.5 ? NaN : a(x);" +
    "const s = Math.sin, c = Math.cos; Math.sin = (x) => x < 0 ? NaN : s(x);" +
    "Math.cos = (x) => x < 0 ? NaN : c(x);", sim);
  // and Number("0737") is octal there
  vm.runInContext("const N = Number; Number = (s) => /^0[0-7]+$/.test(s) ? parseInt(s, 8) : N(s);", sim);
  // and charCodeAt returns 0
  vm.runInContext("String.prototype.charCodeAt = () => 0;", sim);
  vm.runInContext(read("santa_sim.js"), sim);
  w.sim = sim;

  function http(url) {
    if (w.mode === "portal") return { code: 200, body: "<html>Please log in</html>" };
    let body;
    if (url.indexOf("santa-api") > 0) {
      body = { status: "OK", now: w.now, takeoff: TAKEOFF, duration: DURATION, location: "48.8566,2.3522" };
    } else if (url.indexOf("bigdatacloud") > 0) {
      const ocean = url.indexOf("longitude=-4") > 0 || url.indexOf("longitude=-3") > 0;
      // at the pole the real API lists a time zone before the ocean
      if (url.indexOf("latitude=90&") > 0) {
        return { code: 200, body: JSON.stringify({ countryName: "", countryCode: "", city: "",
          localityInfo: { informative: [{ name: "Etc/GMT" }, { name: "Arctic Ocean" }] } }, null, 2) };
      }
      body = ocean
        ? { countryName: "", countryCode: "", city: "", locality: "Atlantic Ocean",
            localityInfo: { informative: [{ name: "Atlantic Ocean" }] } }
        : { countryName: "Mockland", countryCode: "ML", city: "Mockville", locality: "Old Mock",
            localityInfo: { informative: [{ name: "Europe" }] } };
      // the real reply is pretty-printed
      return { code: 200, body: JSON.stringify(body, null, 2) };
    } else if (url.indexOf("open-meteo") > 0) {
      body = { current: { temperature_2m: 7.4, weather_code: 3 } };
    } else {
      body = { error: false, type: "twopart", setup: "What do elves post on Social Media?", delivery: "Elf-ies!" };
    }
    return { code: 200, body: JSON.stringify(body) };
  }

  function call(method, params, cb, ud) {
    w.inFlight++;
    w.maxInFlight = Math.max(w.maxInFlight, w.inFlight);
    let res = null, err = 0, msg = "";
    if (method === "Script.List") {
      res = { scripts: [{ id: 1, name: "santa_sim", running: w.simRunning }] };
    } else if (method === "Script.Eval") {
      if (w.simRunning) res = { result: String(vm.runInContext(params.code, sim)) };
      else { err = -109; msg = "Script not running"; }
    } else if (method === "HTTP.GET") {
      if (w.mode === "hang") return;           // callback never comes
      if (w.mode === "down") { err = -104; msg = "timeout"; }
      else res = http(params.url);
    }
    w.queue.push(() => { w.inFlight--; cb(res, err, msg, ud); });
  }

  const display = vm.createContext({
    Date: FakeDate,
    console: { log: (...a) => w.logs.push(a.join(" ")) },
    Shelly: { call, getComponentConfig: () => ({ location: opts.home || { lat: null, lon: null } }) },
    Timer: { set: (ms, repeat, fn) => w.timers.push({ ms, fn }) },
    Script: { getVcHandle: (role) => ({
      setValue: (v) => { w.values[role] = v; },
      // like the Pill: an oversized meta is dropped without an error
      setConfig: (c) => {
        if (Buffer.byteLength(JSON.stringify(c.meta)) < 512) w.configs[role] = c;
        else w.tooBig.push(role);
      },
    }) },
  });

  w.drain = () => { while (w.queue.length) w.queue.shift()(); };
  w.step = () => {
    w.now += 5000;
    w.timers.forEach((t) => t.fn());
    w.drain();
  };
  w.run = (ms) => { for (let t = 0; t < ms; t += 5000) w.step(); };

  let src = read("santa_display.js");
  if (opts.live) src = src.replace("TEST_MODE: true", "TEST_MODE: false");
  if (opts.speed) src = src.replace("TEST_SPEED: 1,", "TEST_SPEED: " + opts.speed + ",");
  vm.runInContext(src, display);
  w.drain();
  w.home = () => vm.runInContext("homeLat + ',' + homeLng", display);
  return w;
}

function row(w, label) {
  return label + "  " + ROLES.map((r) => w.values[r]).join(" | ");
}

let failed = 0;
function check(name, ok) {
  console.log((ok ? "PASS " : "FAIL ") + name);
  if (!ok) failed++;
}

// ---- 1. full flight, live cadences ----
console.log("Columns: " + ROLES.join(" | "));
const w = makeWorld({ start: TAKEOFF - 60 * MIN, live: true });
const seen = new Set();
let lastGifts = -1, monotonic = true, blankStatus = 0, hereMinutes = 0;
for (let m = -60; m <= 1530; m++) {
  w.run(MIN);
  seen.add(w.values.status);
  if (w.values.status === "Here!") hereMinutes++;
  if (!w.configs.status.meta.ui.titles[w.values.status]) blankStatus++;
  if (w.values.gifts < lastGifts) monotonic = false;
  lastGifts = w.values.gifts;
  if (m % 30 === 0) console.log(row(w, String(m).padStart(5) + "m"));
}
console.log("");
check("all seven statuses seen: " + [...seen].join(", "), seen.size === 7);
check("gifts never go down", monotonic);
check("ends Finished / Delivered", w.values.status === "Finished" && w.values.eta === "Delivered");
check("one RPC at a time (max " + w.maxInFlight + ")", w.maxInFlight === 1);
check("one timer", w.timers.length === 1);
check("no failures logged", !w.logs.some((l) => /Fail|error|Sim off|Watchdog/.test(l)));

const meta = read("santa_display.js").split("*/")[0];
check("@meta under 1000 bytes (" + Buffer.byteLength(meta) + ")", Buffer.byteLength(meta) < 1000);
check("icons set on all ten", Object.keys(w.configs).length === 10 &&
  Object.values(w.configs).every((c) => c.meta.ui.icon.endsWith(".png")));
const km = JSON.parse(vm.runInContext("santaState(0," + TAKEOFF + "," + DURATION + ",51.5074,-0.1278)", w.sim)).d;
const p0 = vm.runInContext("stopAt(0)", w.sim);
const R = Math.PI / 180;
const want = Math.round(12742 * Math.asin(Math.sqrt(Math.sin((51.5074 - p0[0]) * R / 2) ** 2 +
  Math.cos(p0[0] * R) * Math.cos(51.5074 * R) * Math.sin((-0.1278 - p0[1]) * R / 2) ** 2)));
check("take-off point to London is " + want + " km (" + km + ")", Math.abs(km - want) < 30);

check("status always has a title", blankStatus === 0);
check("Here! lasts at least 2 refreshes (" + hereMinutes + ")", hereMinutes >= 2);
check("no per-value images on the enum", !w.configs.status.meta.ui.images);
check("no component meta of 512 bytes or more", w.tooBig.length === 0);

// ---- 2. Sim is deterministic ----
const code = "santaState(" + (TAKEOFF + 7 * 3600000) + "," + TAKEOFF + "," + DURATION + ",51.5,-0.1)";
const other = makeWorld({ start: TAKEOFF });
check("same time, same place", vm.runInContext(code, w.sim) === vm.runInContext(code, other.sim));

// ---- 3. failures ----
function broken(mode) {
  const b = makeWorld({ start: TAKEOFF + 120 * MIN });
  b.run(2 * MIN);
  const before = Object.assign({}, b.values);
  b.mode = mode;
  b.run(20 * MIN);
  return { b, before };
}
for (const mode of ["portal", "down", "hang"]) {
  const { b, before } = broken(mode);
  check(mode + ": no line goes blank", ROLES.every((r) => b.values[r] !== "" && b.values[r] !== undefined));
  check(mode + ": local lines keep moving", b.values.countdown !== before.countdown && b.values.distance !== before.distance);
  if (mode === "hang") check("hang: watchdog fires", b.logs.some((l) => l.indexOf("Watchdog") >= 0));
  else check(mode + ": source says Offline", /^Offline, last \d\d:\d\d$/.test(b.values.source));
  b.mode = "ok";
  b.run(20 * MIN);
  check(mode + ": recovers", /^Synced/.test(b.values.source));
}

const off = makeWorld({ start: TAKEOFF + 120 * MIN });
off.simRunning = false;
off.run(2 * MIN);
check("Sim off: place says so (" + off.values.place + ")", off.values.place === "Sim off");
off.simRunning = true;
off.run(2 * MIN);
check("Sim back: place returns (" + off.values.place + ")", off.values.place !== "Sim off");

// ---- 4. TEST_SPEED 60 plays the flight from today's date ----
const fast = makeWorld({ start: TAKEOFF - 3 * 86400000, speed: 60 });
check("speed 60: starts Grounded", fast.values.status === "Grounded");
fast.run(27 * MIN);
check("speed 60: Finished after 27 min", fast.values.status === "Finished");

// ---- 5. where is home ----
const set = makeWorld({ start: TAKEOFF, home: { lat: -33.9, lon: 18.4 } });
set.run(2 * MIN);
check("home: device setting wins (" + set.home() + ")", set.home() === "-33.9,18.4");
const api = makeWorld({ start: TAKEOFF });
api.run(2 * MIN);
check("home: else the API (" + api.home() + ")", api.home() === "48.8566,2.3522");
const none = makeWorld({ start: TAKEOFF });
check("home: London before any reply", /51.5074,-0.1278|48.8566/.test(none.home()));

process.exit(failed ? 1 : 0);
