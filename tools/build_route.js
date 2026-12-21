// Builds the ROUTE table inside the Sim.
//
//   node tools/build_route.js            our own route (this is what the repo ships)
//   node tools/build_route.js google     follow Google Santa Tracker's order and
//                                        times, for your own use. It is written to
//                                        private/ (git-ignored): the route is
//                                        Google's, so do not publish it.
"use strict";
const fs = require("fs");
const path = require("path");

const SIM = path.join(__dirname, "..", "scripts", "santa_sim.js");
const PRIVATE = path.join(__dirname, "..", "private", "santa_sim_google.js");
const INFO = "https://santa-api.appspot.com/info?client=web&language=en&fingerprint=&routeOffset=0&streamOffset=0";

// [name, lat, lng, kind]  our order, roughly east to west.
// kind: 1 big city (more gifts), 2 funny place (its name is shown)
const OWN = [
  ["North Pole", 90, 0, 2], ["Kiritimati", 1.87, -157.43, 2], ["Fiji", -17.71, 178.07, 2],
  ["Auckland", -36.85, 174.76, 1], ["Hobbiton", -37.81, 175.77, 2], ["Sydney", -33.87, 151.21, 1],
  ["Wagga Wagga", -35.11, 147.37, 2], ["Humpty Doo", -12.57, 131.10, 2], ["Manila", 14.60, 120.98, 1],
  ["Tokyo", 35.68, 139.69, 1], ["Seoul", 37.57, 126.98, 1], ["Shanghai", 31.23, 121.47, 1],
  ["Hong Kong", 22.32, 114.17, 1], ["Bangkok", 13.76, 100.50, 1], ["Delhi", 28.61, 77.21, 1],
  ["Mumbai", 19.08, 72.88, 1], ["Dubai", 25.20, 55.27, 1], ["Batman", 37.89, 41.13, 2],
  ["Moscow", 55.76, 37.62, 1], ["Rovaniemi", 66.50, 25.73, 2], ["Longyearbyen", 78.22, 15.65, 2],
  ["Hell", 63.45, 10.92, 2], ["Istanbul", 41.01, 28.98, 1], ["Athens", 37.98, 23.73, 0],
  ["Cairo", 30.04, 31.24, 1], ["Nairobi", -1.29, 36.82, 1], ["Cape Town", -33.92, 18.42, 1],
  ["Lagos", 6.52, 3.38, 1], ["Ouagadougou", 12.37, -1.52, 2], ["Timbuktu", 16.77, -3.01, 2],
  ["Valletta", 35.90, 14.51, 2], ["Rome", 41.90, 12.50, 1], ["Paris", 48.86, 2.35, 1],
  ["London", 51.51, -0.13, 1], ["Llanfair PG", 53.22, -4.20, 2], ["Reykjavik", 64.15, -21.94, 0],
  ["Nuuk", 64.18, -51.72, 2], ["Rio", -22.91, -43.17, 1], ["Buenos Aires", -34.60, -58.38, 1],
  ["Ushuaia", -54.80, -68.30, 2], ["New York", 40.71, -74.01, 1], ["Toronto", 43.65, -79.38, 1],
  ["Christmas", 28.54, -81.02, 2], ["Santa Claus", 38.12, -86.91, 2], ["Chicago", 41.88, -87.63, 1],
  ["Rudolph", 44.50, -89.80, 2], ["Noel", 36.55, -94.49, 2], ["Mexico City", 19.43, -99.13, 1],
  ["Snowflake", 34.51, -110.08, 2], ["Surprise", 33.63, -112.37, 2], ["Zzyzx", 35.14, -116.10, 2],
  ["Los Angeles", 34.05, -118.24, 1], ["Boring", 45.43, -122.37, 2], ["Tuktoyaktuk", 69.45, -133.04, 2],
  ["Anchorage", 61.22, -149.90, 0], ["North Pole AK", 64.75, -147.35, 2], ["Honolulu", 21.31, -157.86, 1],
  ["Bora Bora", -16.50, -151.74, 2], ["North Pole", 90, 0, 2],
];

const OWN_STOPS = 200;
const OWN_MINUTES = 1500;
const OWN_GIFTS = 7700;   // millions
const RAD = Math.PI / 180;

function km(a, b) {
  const h = Math.sin((b.la - a.la) * RAD / 2) ** 2 +
    Math.cos(a.la * RAD) * Math.cos(b.la * RAD) * Math.sin((b.ln - a.ln) * RAD / 2) ** 2;
  return 12742 * Math.asin(Math.sqrt(Math.min(1, h)));
}

function between(a, b, t) {
  const d = km(a, b) / 6371;
  const p = Math.sin((1 - t) * d) / Math.sin(d), q = Math.sin(t * d) / Math.sin(d);
  const x = p * Math.cos(a.la * RAD) * Math.cos(a.ln * RAD) + q * Math.cos(b.la * RAD) * Math.cos(b.ln * RAD);
  const y = p * Math.cos(a.la * RAD) * Math.sin(a.ln * RAD) + q * Math.cos(b.la * RAD) * Math.sin(b.ln * RAD);
  const z = p * Math.sin(a.la * RAD) + q * Math.sin(b.la * RAD);
  return { la: Math.atan2(z, Math.hypot(x, y)) / RAD, ln: Math.atan2(y, x) / RAD };
}

const rnd = (seed) => {
  const x = Math.sin(seed * 12.9898 + 4.1414) * 43758.5453;
  return x - Math.floor(x);
};

// Our places, with in-between stops shared out by leg length.
function ownStops() {
  const a = OWN.map(([name, la, ln, kind]) => ({ la, ln, big: kind === 1, name: kind === 2 ? name : "" }));
  const legs = a.slice(1).map((p, i) => km(a[i], p));
  const total = legs.reduce((s, v) => s + v, 0);
  const extra = OWN_STOPS - a.length;
  const pts = [a[0]];
  let run = 0, placed = 0;
  legs.forEach((len, i) => {
    run += len;
    const n = Math.round(run * extra / total) - placed;
    placed += n;
    for (let k = 1; k <= n; k++) {
      const p = between(a[i], a[i + 1], k / (n + 1));
      const s = pts.length;
      p.la = Math.max(-89, Math.min(89, p.la + (rnd(s) - 0.5) * 6));
      p.ln = ((p.ln + (rnd(s + 1000) - 0.5) * 6 + 540) % 360) - 180;
      pts.push(p);
    }
    pts.push(a[i + 1]);
  });
  const weights = pts.map((p) => (p.big ? 5 : 1));
  const all = weights.reduce((s, v) => s + v, 0);
  let done = 0;
  pts.forEach((p, i) => {
    done += weights[i];
    p.t = i * OWN_MINUTES / (pts.length - 1);
    p.g = i === 0 ? 0 : OWN_GIFTS * done / all;
  });
  return pts;
}

// Every stop of Google's route, with our funny places added.
async function googleStops() {
  const info = await (await fetch(INFO)).json();
  const route = (await (await fetch(info.route[0])).json()).destinations;
  // The file carries an old year's dates, so count from its own take-off.
  const start = route[0].departure;
  const all = route.map((d) => ({
    t: Math.max(0, d.arrival - start) / 60000,
    la: Number(d.location.lat), ln: Number(d.location.lng),
    g: d.presentsDelivered / 1e6,
  }));
  const nearest = (list, f) => list.reduce((best, p) =>
    (p !== list[0] && p !== list[list.length - 1] && (!best || km(p, f) < km(best, f)) ? p : best), null);
  const places = OWN.slice(1, -1).filter((o) => o[3] === 2).map(([name, la, ln]) => ({ name, la, ln }));
  // Google stops at (or beside) a funny place are always kept and renamed
  for (const f of places) {
    const near = nearest(all, f);
    if (km(near, f) < 30) f.same = near;
  }
  const pts = all.slice();
  pts[0].name = "North Pole";
  pts[pts.length - 1].name = "North Pole";
  // otherwise the place goes just before or after his closest pass
  const added = [];
  for (const f of places) {
    if (f.same) { f.same.name = f.name; continue; }
    const j = pts.indexOf(nearest(pts.filter((p) => !added.includes(p)), f));
    const detour = (i) => km(pts[i - 1], f) + km(f, pts[i]) - km(pts[i - 1], pts[i]);
    const at = detour(j) <= detour(j + 1) ? j : j + 1;
    f.t = (pts[at - 1].t + pts[at].t) / 2;
    f.g = (pts[at - 1].g + pts[at].g) / 2;
    pts.splice(at, 0, f);
    added.push(f);
  }
  return pts;
}

// n as base-90 digits: codes 35 to 125, skipping "\" (see digit() in the Sim)
function enc(n, width) {
  let v = Math.round(n), out = "";
  for (let k = 0; k < width; k++) {
    const d = v % 90;
    out = String.fromCharCode(d + 35 >= 92 ? d + 36 : d + 35) + out;
    v = Math.floor(v / 90);
  }
  if (v) throw new Error("value too big: " + n);
  return out;
}

async function main() {
  const google = process.argv[2] === "google";
  const pts = google ? await googleStops() : ownStops();

  // 10 characters a stop: minute, lat+90, lng+180 (hundredths), gifts in millions
  const table = pts.map((p) =>
    enc(p.t, 2) + enc((p.la + 90) * 100, 3) + enc((p.ln + 180) * 100, 3) + enc(p.g, 2)).join("");
  const names = "|" + pts.map((p, i) => (p.name ? i + "=" + p.name + "|" : "")).join("");

  const src = fs.readFileSync(SIM, "utf8");
  const block = /\/\/ <route>[\s\S]*\/\/ <\/route>/;
  if (!block.test(src)) throw new Error("route markers not found");
  const out = google ? PRIVATE : SIM;
  fs.mkdirSync(path.dirname(out), { recursive: true });
  const route = "// <route>\nlet ROUTE = \"" + table + "\";\nlet NAMES = \"" + names + "\";\n// </route>";
  fs.writeFileSync(out, src.replace(block, () => route));
  console.log(pts.length, "stops,", table.length + names.length, "bytes ->", path.relative(process.cwd(), out));
}

main().catch((e) => { console.error(e.message); process.exit(1); });
