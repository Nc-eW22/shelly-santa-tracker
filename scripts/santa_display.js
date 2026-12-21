/* @meta {
  "vc": {
    "countdown": {"type": "text", "config": {"name": "Countdown", "persisted": false, "meta": {"ui": {"view": "label", "icon": "https://raw.githubusercontent.com/Nc-eW22/shelly-santa-tracker/main/icons/santa-countdown.png"}}}},
    "status": {"type": "enum", "config": {"name": "Status", "persisted": false, "options": ["Grounded", "Airborne", "Delivering", "Refuelling", "Nearby", "Here!", "Finished"], "default_value": "Grounded", "meta": {"ui": {"view": "label", "icon": "https://raw.githubusercontent.com/Nc-eW22/shelly-santa-tracker/main/icons/santa-status.png"}}}},
    "place": {"type": "text", "config": {"name": "Santa is at", "persisted": false, "meta": {"ui": {"view": "label", "icon": "https://raw.githubusercontent.com/Nc-eW22/shelly-santa-tracker/main/icons/santa-place.png"}}}},
    "distance": {"type": "number", "config": {"name": "Distance", "persisted": false, "min": 0, "max": 100000000000, "meta": {"ui": {"view": "label", "unit": "km", "icon": "https://raw.githubusercontent.com/Nc-eW22/shelly-santa-tracker/main/icons/santa-distance.png"}}}},
    "eta": {"type": "text", "config": {"name": "Reaches you in", "persisted": false, "meta": {"ui": {"view": "label", "icon": "https://raw.githubusercontent.com/Nc-eW22/shelly-santa-tracker/main/icons/santa-eta.png"}}}},
    "gifts": {"type": "number", "config": {"name": "Gifts", "persisted": false, "min": 0, "max": 100000000000, "meta": {"ui": {"view": "label", "unit": "🎁", "icon": "https://raw.githubusercontent.com/Nc-eW22/shelly-santa-tracker/main/icons/santa-gifts.png"}}}},
    "speed": {"type": "number", "config": {"name": "Speed", "persisted": false, "min": 0, "max": 100000000000, "meta": {"ui": {"view": "label", "unit": "km/h", "icon": "https://raw.githubusercontent.com/Nc-eW22/shelly-santa-tracker/main/icons/santa-speed.png"}}}},
    "thought": {"type": "text", "config": {"name": "Santa's thought", "persisted": false, "meta": {"ui": {"view": "label", "icon": "https://raw.githubusercontent.com/Nc-eW22/shelly-santa-tracker/main/icons/santa-thought.png"}}}},
    "source": {"type": "text", "config": {"name": "Data", "persisted": false, "meta": {"ui": {"view": "label", "icon": "https://raw.githubusercontent.com/Nc-eW22/shelly-santa-tracker/main/icons/santa-source.png"}}}},
    "group": {"type": "group", "config": {"name": "Santa Tracker", "meta": {"ui": {"icon": "https://raw.githubusercontent.com/Nc-eW22/shelly-santa-tracker/main/icons/santa-group.png"}}}, "members": ["@countdown", "@status", "@place", "@distance", "@eta", "@gifts", "@speed", "@thought", "@source"]}
  }
} */

// ⚡ SPARK_LABS — Santa Tracker · Display v1.0.0
// Status: DEMO · Project: My Smart Home
// Device: Shelly Pill (Gen3, FW 2.2.0+) · Controls: 10 virtual components
// Source: github.com/Nc-eW22/shelly-santa-tracker · Session: 2026-12-21
// No icons? Replace the @meta block at the top with the one at the bottom.

let CONFIG = {
  HOME_LAT: 35.8989,       // used if the API gives no location
  HOME_LNG: 14.5146,
  TEST_MODE: true,         // false on 24 Dec
  TEST_SPEED: 1,           // TEST_MODE only: 60 = whole flight in 25 min
  CYCLE_MS: 60000,         // screen refresh and live API poll
  PRE_POLL_MS: 300000,     // API poll before take-off
  WEATHER_MS: 300000,
  JOKE_EVERY_MS: 600000,   // least time between jokes
  TEST_CYCLE_MS: 20000,
  TEST_WEATHER_MS: 60000,
  JOKE_MAX: 60,            // characters
  HTTP_TIMEOUT_S: 15,
  WATCHDOG_MS: 60000,
  BACKOFF_MAX_MS: 900000,
  SIM_NAME: "santa_sim",
  INFO_URL: "https://santa-api.appspot.com/info?client=web&language=en&fingerprint=&routeOffset=0&streamOffset=0",
  GEO_URL: "https://api.bigdatacloud.net/data/reverse-geocode-client?localityLanguage=en",
  WEATHER_URL: "https://api.open-meteo.com/v1/forecast?current=temperature_2m,weather_code",
  JOKE_URL: "https://v2.jokeapi.dev/joke/Christmas?safe-mode"
};

let JOKES = [
  "What do elves post online? Elf-ies!",
  "Santa's favourite music? Wrap!",
  "What says oh oh oh? Santa walking backwards!"
];

let VC = {};
let ROLES = ["countdown", "status", "place", "distance", "eta", "gifts", "speed", "thought", "source"];
let last = {};                 // what each line shows now
let takeoff = 1798106437000;   // replaced at the first sync
let duration = 90000000;
let offset = 0;                // API clock minus device clock
let homeLat = CONFIG.HOME_LAT;
let homeLng = CONFIG.HOME_LNG;
let startMs = Date.now();
let syncedAt = "";
let simId = -1;
let sim = null;                // last Sim answer
let busy = false;
let cycle = 0;                 // stale callbacks carry an old number
let pending = "";              // API we are waiting for
let busySince = 0;
let nextCycle = 0;
let nextInfo = 0;
let geo = {key: "", name: "", cc: "", country: ""};
let wx = {key: "", at: 0, text: ""};
let joke = {at: 0, stop: -1, n: 0};
let fails = {info: 0, geo: 0, wx: 0, joke: 0};
let waitTo = {info: 0, geo: 0, wx: 0, joke: 0};

function show(role, value) {
  if (last[role] === value) return;
  last[role] = value;
  if (VC[role]) VC[role].setValue(value);
}

function pad(n) {
  return n < 10 ? "0" + n : "" + n;
}

function hhmm(ms) {
  let m = Math.floor(ms / 60000);
  return pad(Math.floor(m / 60)) + ":" + pad(m % 60);
}

function clock(ms) {
  let d = new Date(ms);
  return pad(d.getHours()) + ":" + pad(d.getMinutes());
}

// Flight time. TEST_SPEED starts 30 flight-minutes before take-off.
function santaNow() {
  if (CONFIG.TEST_MODE && CONFIG.TEST_SPEED > 1) {
    return takeoff - 1800000 + (Date.now() - startMs) * CONFIG.TEST_SPEED;
  }
  return Date.now() + offset;
}

function cycleMs() {
  return CONFIG.TEST_MODE ? CONFIG.TEST_CYCLE_MS : CONFIG.CYCLE_MS;
}

function ready(api) {
  return Date.now() >= waitTo[api];
}

function good(api) {
  fails[api] = 0;
  waitTo[api] = 0;
}

// Wait longer after each failure in a row.
function bad(api, why) {
  fails[api] = Math.min(fails[api] + 1, 8);
  let wait = Math.min(cycleMs() * Math.pow(2, fails[api] - 1), CONFIG.BACKOFF_MAX_MS);
  waitTo[api] = Date.now() + wait - 1000;
  console.log("Fail", api, why, "retry in s", Math.round(wait / 1000));
}

// Returns the body, or "" for errors and non-JSON (captive portals).
function bodyOf(res, err) {
  if (err !== 0 || !res || res.code !== 200 || !res.body) return "";
  if (res.body.slice(0, 20).indexOf("{") < 0) return "";
  return res.body;
}

function get(api, url, cb) {
  pending = api;
  Shelly.call("HTTP.GET", {url: url, timeout: CONFIG.HTTP_TIMEOUT_S}, cb, cycle);
}

function finish() {
  pending = "";
  busy = false;
}

// ---- 5. joke ----
function fallbackJoke() {
  show("thought", JOKES[joke.n % JOKES.length]);
  joke.n++;
}

function onJoke(res, err, msg, id) {
  if (id !== cycle) return;
  try {
    let body = bodyOf(res, err);
    let j = body ? JSON.parse(body) : null;
    if (!j || j.error) {
      bad("joke", err);
    } else {
      good("joke");
      let t = j.type === "single" ? j.joke : j.setup + " " + j.delivery;
      t = t.split("\n").join(" ").trim();
      if (t.length <= CONFIG.JOKE_MAX) show("thought", t);
    }
  } catch (e) {
    bad("joke", e.message);
  }
  finish();
}

function stepJoke() {
  let due = CONFIG.TEST_MODE ||
    (sim && sim.i !== joke.stop && Date.now() - joke.at >= CONFIG.JOKE_EVERY_MS);
  if (!due || !ready("joke")) {
    finish();
    return;
  }
  joke.at = Date.now();
  joke.stop = sim ? sim.i : -1;
  get("joke", CONFIG.JOKE_URL, onJoke);
}

// ---- 4. weather ----
function emoji(c) {
  if (c === 0) return "☀️";
  if (c === 1) return "🌤️";
  if (c === 2) return "⛅";
  if (c === 3) return "☁️";
  if (c === 45 || c === 48) return "🌫️";
  if ((c >= 51 && c <= 57) || (c >= 80 && c <= 82)) return "🌦️";
  if (c >= 61 && c <= 67) return "🌧️";
  if ((c >= 71 && c <= 77) || c === 85 || c === 86) return "❄️";
  if (c >= 95) return "⛈️";
  return "";
}

function placeLine() {
  if (!sim) return;
  let name = sim.n;
  if (!name) name = sim.f ? (geo.country || geo.name) : geo.name;
  if (!name) return;           // keep the last good line
  if (!sim.f && geo.cc && geo.key === sim.key) name = name + " " + geo.cc;
  if (sim.f && geo.cc) name = "✈️ " + name;
  show("place", wx.text ? name + " " + wx.text : name);
}

function onWeather(res, err, msg, id) {
  if (id !== cycle) return;
  try {
    let body = bodyOf(res, err);
    let c = body ? JSON.parse(body).current : null;
    if (!c) {
      bad("wx", err);
    } else {
      good("wx");
      wx.key = sim.key;
      wx.at = Date.now();
      wx.text = emoji(c.weather_code) + " " + Math.round(c.temperature_2m) + "°";
      placeLine();
    }
  } catch (e) {
    bad("wx", e.message);
  }
  stepJoke();
}

function stepWeather() {
  let every = CONFIG.TEST_MODE ? CONFIG.TEST_WEATHER_MS : CONFIG.WEATHER_MS;
  if (!sim || (wx.key === sim.key && Date.now() - wx.at < every) || !ready("wx")) {
    stepJoke();
    return;
  }
  // never show another place's weather
  if (wx.key !== sim.key) wx.text = "";
  get("wx", CONFIG.WEATHER_URL + "&latitude=" + sim.la + "&longitude=" + sim.ln, onWeather);
}

// ---- 3. geocode ----
// Picks one string out of the big reply without parsing all of it.
function field(body, key, from) {
  let k = body.indexOf("\"" + key + "\"", from);
  if (k < 0) return "";
  let c = body.indexOf(":", k);
  let a = body.indexOf("\"", c);
  let b = body.indexOf("\"", a + 1);
  if (a < 0 || b < 0) return "";
  return body.slice(a + 1, b);
}

// The ocean is not always first in the list (time zones can be).
function oceanName(body) {
  let k = body.indexOf("\"informative\"");
  while (k >= 0) {
    k = body.indexOf("\"name\"", k + 1);
    if (k < 0) break;
    let n = field(body, "name", k);
    if (n.indexOf("Ocean") >= 0 || n.indexOf("Sea") >= 0) {
      let cut = n.indexOf(" Ocean");
      return "Over " + (cut > 0 ? n.slice(0, cut) : n);
    }
  }
  return "Open Ocean";
}

function onGeo(res, err, msg, id) {
  if (id !== cycle) return;
  try {
    let body = bodyOf(res, err);
    if (!body || body.indexOf("\"countryCode\"") < 0) {
      bad("geo", err);
    } else {
      good("geo");
      geo.key = sim.key;
      geo.cc = field(body, "countryCode", 0);
      if (geo.cc) {
        geo.country = field(body, "countryName", 0);
        // "United States of America (the)" is too long for the UI
        if (geo.country.length > 14) geo.country = geo.cc;
        geo.name = field(body, "city", 0) || field(body, "locality", 0) || geo.country;
      } else {
        geo.country = "";
        geo.name = oceanName(body);
      }
      placeLine();
    }
  } catch (e) {
    bad("geo", e.message);
  }
  stepWeather();
}

function stepGeo() {
  // once per stop, once per leg midpoint
  if (!sim || sim.f === 1 || geo.key === sim.key || !ready("geo")) {
    placeLine();
    stepWeather();
    return;
  }
  get("geo", CONFIG.GEO_URL + "&latitude=" + sim.la + "&longitude=" + sim.ln, onGeo);
}

// ---- 2. Sim ----
function localLines() {
  let t = santaNow() - takeoff;
  show("countdown", t < 0 ? "T-" + hhmm(-t) : "T+" + hhmm(t));
}

function simOff(why) {
  sim = null;
  simId = -1;
  console.log("Sim off:", why);
  show("place", "Sim off");
}

function onEval(res, err, msg, id) {
  if (id !== cycle) return;
  try {
    if (err !== 0 || !res) {
      simOff(msg);
    } else {
      let r = JSON.parse(res.result);
      // some firmware may quote the string again
      if (typeof r === "string") r = JSON.parse(r);
      r.key = r.i + (r.f ? "m" : "s");
      sim = r;
      show("status", r.s);
      show("distance", r.d);
      show("gifts", r.g);
      show("speed", r.v);
      if (r.e < 0 || r.s === "Finished") show("eta", "Delivered");
      else show("eta", "T-" + hhmm(r.e) + " " + clock(santaNow() + r.e));
    }
  } catch (e) {
    simOff(e.message);
  }
  stepGeo();
}

function evalSim() {
  let code = "santaState(" + Math.floor(santaNow()) + "," + takeoff + "," +
    duration + "," + homeLat + "," + homeLng + ")";
  Shelly.call("Script.Eval", {id: simId, code: code}, onEval, cycle);
}

function onList(res, err, msg, id) {
  if (id !== cycle) return;
  try {
    if (err === 0 && res) {
      for (let i = 0; i < res.scripts.length; i++) {
        let s = res.scripts[i];
        if (s.name === CONFIG.SIM_NAME && s.running) simId = s.id;
      }
    }
    if (simId >= 0) {
      evalSim();
      return;
    }
    simOff("not running");
  } catch (e) {
    simOff(e.message);
  }
  stepGeo();
}

function stepSim() {
  localLines();
  if (simId >= 0) evalSim();
  else Shelly.call("Script.List", {}, onList, cycle);
}

// ---- 1. anchor clock and home ----
function onInfo(res, err, msg, id) {
  if (id !== cycle) return;
  try {
    let body = bodyOf(res, err);
    if (body) console.log("Info:", body.slice(0, 200));
    let j = body ? JSON.parse(body) : null;
    if (!j || j.status !== "OK" || !j.takeoff || !j.now) {
      bad("info", err);
      show("source", "Offline, last " + (syncedAt || "--:--"));
    } else {
      good("info");
      offset = j.now - Date.now();
      takeoff = j.takeoff;
      if (j.duration) duration = j.duration;
      if (j.location) {
        let p = j.location.split(",");
        let la = Number(p[0]);
        let ln = Number(p[1]);
        if (p.length === 2 && !isNaN(la) && !isNaN(ln)) {
          homeLat = la;
          homeLng = ln;
        }
      }
      syncedAt = clock(j.now);
      show("source", "Synced " + syncedAt);
    }
  } catch (e) {
    bad("info", e.message);
    show("source", "Offline, last " + (syncedAt || "--:--"));
  }
  stepSim();
}

function stepInfo() {
  if (Date.now() < nextInfo || !ready("info")) {
    stepSim();
    return;
  }
  let pre = !CONFIG.TEST_MODE && santaNow() < takeoff;
  nextInfo = Date.now() + (pre ? CONFIG.PRE_POLL_MS : cycleMs()) - 1000;
  get("info", CONFIG.INFO_URL, onInfo);
}

// One timer does both the schedule and the watchdog.
function tick() {
  try {
    let now = Date.now();
    if (busy && now - busySince < CONFIG.WATCHDOG_MS) return;
    if (busy) {
      console.log("Watchdog: cycle stuck, restarting");
      // back off, so the next cycle skips it and the local lines move
      if (pending) bad(pending, "no reply");
      if (pending === "info") show("source", "Offline, last " + (syncedAt || "--:--"));
      pending = "";
    } else if (now < nextCycle) {
      return;
    }
    busy = true;
    busySince = now;
    nextCycle = now + cycleMs();
    cycle++;
    stepInfo();
  } catch (e) {
    console.log("Tick error:", e.message);
    busy = false;
  }
}

function init() {
  for (let i = 0; i < ROLES.length; i++) {
    VC[ROLES[i]] = Script.getVcHandle(ROLES[i]);
    if (!VC[ROLES[i]]) console.log("Missing component:", ROLES[i]);
  }
  fallbackJoke();
  show("source", "Starting");
  Timer.set(5000, true, tick);
  tick();
  console.log("Santa Display started, test mode", CONFIG.TEST_MODE);
}

init();

/* ICONS OFF: copy the lines below over the top block, and put
   a slash-star before @meta and a star-slash after the last brace.

@meta {
  "vc": {
    "countdown": {"type": "text", "config": {"name": "Countdown", "persisted": false, "meta": {"ui": {"view": "label"}}}},
    "status": {"type": "enum", "config": {"name": "Status", "persisted": false, "options": ["Grounded", "Airborne", "Delivering", "Refuelling", "Nearby", "Here!", "Finished"], "default_value": "Grounded", "meta": {"ui": {"view": "label"}}}},
    "place": {"type": "text", "config": {"name": "Santa is at", "persisted": false, "meta": {"ui": {"view": "label"}}}},
    "distance": {"type": "number", "config": {"name": "Distance", "persisted": false, "min": 0, "max": 100000000000, "meta": {"ui": {"view": "label", "unit": "km"}}}},
    "eta": {"type": "text", "config": {"name": "Reaches you in", "persisted": false, "meta": {"ui": {"view": "label"}}}},
    "gifts": {"type": "number", "config": {"name": "Gifts", "persisted": false, "min": 0, "max": 100000000000, "meta": {"ui": {"view": "label", "unit": "🎁"}}}},
    "speed": {"type": "number", "config": {"name": "Speed", "persisted": false, "min": 0, "max": 100000000000, "meta": {"ui": {"view": "label", "unit": "km/h"}}}},
    "thought": {"type": "text", "config": {"name": "Santa's thought", "persisted": false, "meta": {"ui": {"view": "label"}}}},
    "source": {"type": "text", "config": {"name": "Data", "persisted": false, "meta": {"ui": {"view": "label"}}}},
    "group": {"type": "group", "config": {"name": "Santa Tracker"}, "members": ["@countdown", "@status", "@place", "@distance", "@eta", "@gifts", "@speed", "@thought", "@source"]}
  }
}
*/
