// ⚡ SPARK_LABS — Santa Tracker · Sim v1.0.0
// Status: DEMO · Project: My Smart Home
// Device: Shelly Pill (Gen3, FW 2.2.0+) · Controls: none (compute only)
// Source: github.com/Nc-eW22/shelly-santa-tracker · Session: 2026-12-21

// No network, no components: the Display asks via Script.Eval.
// Time comes in as an argument, so the same time always gives the same place.

let CONFIG = {
  STOPS: 150,            // stops over the whole flight
  DELIVER_FRACTION: 0.3, // part of each slot spent delivering (about 3 min)
  JITTER_DEG: 6,         // sideways wander of the in-between stops
  GIFTS_TOTAL: 7900000000,
  BIG_WEIGHT: 5,         // gifts at a big city, compared with other stops
  NEARBY_MS: 1800000     // "Nearby" when this close to home
};

// [lat, lng, name override or 0, big city]  east to west
let A = [
  [90, 0, "North Pole", 0],
  [1.87, -157.43, "Kiritimati", 0],
  [-17.71, 178.07, "Fiji", 0],
  [-37.81, 175.77, "Hobbiton", 0],
  [-36.85, 174.76, 0, 1],
  [-33.87, 151.21, 0, 1],
  [-35.11, 147.37, "Wagga Wagga", 0],
  [35.68, 139.69, 0, 1],
  [-12.57, 131.10, "Humpty Doo", 0],
  [37.57, 126.98, 0, 1],
  [31.23, 121.47, 0, 1],
  [14.60, 120.98, 0, 1],
  [22.32, 114.17, 0, 1],
  [13.76, 100.50, 0, 1],
  [28.61, 77.21, 0, 1],
  [19.08, 72.88, 0, 1],
  [25.20, 55.27, 0, 1],
  [37.89, 41.13, "Batman", 0],
  [55.76, 37.62, 0, 1],
  [-1.29, 36.82, 0, 1],
  [30.04, 31.24, 0, 1],
  [41.01, 28.98, 0, 1],
  [37.98, 23.73, 0, 0],
  [66.50, 25.73, "Rovaniemi", 0],
  [78.22, 15.65, "Longyearbyen", 0],
  [63.45, 10.92, "Hell", 0],
  [41.90, 12.50, 0, 1],
  [35.90, 14.51, "Valletta", 0],
  [-33.92, 18.42, 0, 1],
  [6.52, 3.38, 0, 1],
  [12.37, -1.52, "Ouagadougou", 0],
  [16.77, -3.01, "Timbuktu", 0],
  [48.86, 2.35, 0, 1],
  [51.51, -0.13, 0, 1],
  [53.22, -4.20, "Llanfair PG", 0],
  [64.15, -21.94, 0, 0],
  [64.18, -51.72, "Nuuk", 0],
  [-22.91, -43.17, 0, 1],
  [-34.60, -58.38, 0, 1],
  [-54.80, -68.30, "Ushuaia", 0],
  [40.71, -74.01, 0, 1],
  [43.65, -79.38, 0, 1],
  [28.54, -81.02, "Christmas", 0],
  [38.12, -86.91, "Santa Claus", 0],
  [41.88, -87.63, 0, 1],
  [44.50, -89.80, "Rudolph", 0],
  [36.55, -94.49, "Noel", 0],
  [19.43, -99.13, 0, 1],
  [34.51, -110.08, "Snowflake", 0],
  [33.63, -112.37, "Surprise", 0],
  [35.14, -116.10, "Zzyzx", 0],
  [34.05, -118.24, 0, 1],
  [45.43, -122.37, "Boring", 0],
  [69.45, -133.04, "Tuktoyaktuk", 0],
  [61.22, -149.90, 0, 0],
  [64.75, -147.35, "North Pole AK", 0],
  [21.31, -157.86, 0, 1],
  [-16.50, -151.74, "Bora Bora", 0],
  [90, 0, "North Pole", 0]
];

let RAD = Math.PI / 180;
let S = [];         // stop index of each anchor
let homeKey = "";
let homeStop = 0;

// Pill (FW 2.2.0): Math.sin and Math.cos are badly wrong for negative
// angles, so only ever give them positive ones.
function sinx(x) {
  return x < 0 ? -Math.sin(-x) : Math.sin(x);
}

function cosx(x) {
  return Math.cos(Math.abs(x));
}

// The Pill has no Math.atan2, and its atan/asin are wrong near 1.
// Halving the angle twice keeps Math.atan in its accurate range.
function atanx(x) {
  x = x / (1 + Math.sqrt(1 + x * x));
  x = x / (1 + Math.sqrt(1 + x * x));
  return 4 * Math.atan(x);
}

function atan2x(y, x) {
  if (x > 0) return atanx(y / x);
  if (x < 0) return atanx(y / x) + (y < 0 ? -Math.PI : Math.PI);
  if (y === 0) return 0;
  return y < 0 ? -Math.PI / 2 : Math.PI / 2;
}

function distKm(la1, ln1, la2, ln2) {
  let a = sinx((la2 - la1) * RAD / 2);
  let b = sinx((ln2 - ln1) * RAD / 2);
  let h = a * a + cosx(la1 * RAD) * cosx(la2 * RAD) * b * b;
  h = Math.min(1, h);
  return 12742 * atan2x(Math.sqrt(h), Math.sqrt(1 - h));
}

// Seeded 0..1: no Math.random, so a reboot replays the same flight.
function rnd(seed) {
  let x = sinx(seed * 12.9898 + 4.1414) * 43758.5453;
  return x - Math.floor(x);
}

// Point t (0..1) along the great circle from p to q.
function between(p, q, t) {
  let d = distKm(p[0], p[1], q[0], q[1]) / 6371;
  if (d < 0.000001) return [p[0], p[1]];
  let a = sinx((1 - t) * d) / sinx(d);
  let b = sinx(t * d) / sinx(d);
  let c1 = cosx(p[0] * RAD);
  let c2 = cosx(q[0] * RAD);
  let x = a * c1 * cosx(p[1] * RAD) + b * c2 * cosx(q[1] * RAD);
  let y = a * c1 * sinx(p[1] * RAD) + b * c2 * sinx(q[1] * RAD);
  let z = a * sinx(p[0] * RAD) + b * sinx(q[0] * RAD);
  return [atan2x(z, Math.sqrt(x * x + y * y)) / RAD, atan2x(y, x) / RAD];
}

// Share the in-between stops by leg length, so long legs get more.
function buildIndex() {
  let total = 0;
  let run = 0;
  let k;
  for (k = 1; k < A.length; k++) total += distKm(A[k - 1][0], A[k - 1][1], A[k][0], A[k][1]);
  let extra = CONFIG.STOPS - A.length;
  S.push(0);
  for (k = 1; k < A.length; k++) {
    run += distKm(A[k - 1][0], A[k - 1][1], A[k][0], A[k][1]);
    S.push(k + Math.round(run * extra / total));
  }
}
buildIndex();

// Stop i, worked out on demand to save memory.
function stopAt(i) {
  let k = 0;
  while (k < A.length - 1 && S[k + 1] <= i) k++;
  if (S[k] === i) return [A[k][0], A[k][1], A[k][2]];
  let p = between(A[k], A[k + 1], (i - S[k]) / (S[k + 1] - S[k]));
  let la = p[0] + (rnd(i) - 0.5) * CONFIG.JITTER_DEG;
  let ln = p[1] + (rnd(i + 1000) - 0.5) * CONFIG.JITTER_DEG;
  la = Math.max(-89, Math.min(89, la));
  if (ln > 180) ln -= 360;
  if (ln < -180) ln += 360;
  return [la, ln, 0];
}

function findHomeStop(lat, lng) {
  let key = lat + "," + lng;
  if (key === homeKey) return homeStop;
  let best = 1e9;
  // skip both North Pole ends
  for (let i = 1; i < CONFIG.STOPS - 1; i++) {
    let p = stopAt(i);
    let d = distKm(p[0], p[1], lat, lng);
    if (d < best) {
      best = d;
      homeStop = i;
    }
  }
  homeKey = key;
  return homeStop;
}

// Weighted stops visited up to i (big cities count more).
function weightTo(i) {
  let w = i;
  for (let k = 1; k < A.length; k++) {
    if (A[k][3] && S[k] <= i) w += CONFIG.BIG_WEIGHT - 1;
  }
  return w;
}

// Keys: s status, la/ln position, n name, i stop, f 0=stopped 1/2=1st/2nd half
// of a leg, d km to home, v km/h, g gifts, e ms to home (-1 = done)
function santaState(nowMs, takeoffMs, durationMs, homeLat, homeLng) {
  let last = CONFIG.STOPS - 1;
  let slot = durationMs / last;
  let h = findHomeStop(homeLat, homeLng);
  let t = nowMs - takeoffMs;
  let eta = h * slot - t;
  let status = "Grounded";
  let i = 0;
  let fly = 0;
  let speed = 0;
  let gifts = 0;
  let pos;

  if (t >= durationMs) {
    status = "Finished";
    i = last;
    pos = stopAt(last);
    gifts = CONFIG.GIFTS_TOTAL;
  } else if (t < 0) {
    pos = stopAt(0);
  } else {
    i = Math.floor(t / slot);
    let frac = t / slot - i;
    // no deliveries at the take-off stop
    let hold = i === 0 ? 0 : CONFIG.DELIVER_FRACTION;
    let done = hold > 0 ? Math.min(1, frac / hold) : 0;
    let total = weightTo(last);
    let before = i > 0 ? weightTo(i - 1) : 0;
    let mine = weightTo(i) - before;
    gifts = Math.floor(CONFIG.GIFTS_TOTAL * ((before + mine * done) / total));
    let from = stopAt(i);
    if (frac < hold) {
      pos = from;
      let refuel = 20 + Math.floor(rnd(7) * 100);
      status = (i === refuel && i !== h) ? "Refuelling" : "Delivering";
    } else {
      let to = stopAt(i + 1);
      let part = (frac - hold) / (1 - hold);
      pos = between(from, to, part);
      pos.push(0);
      fly = part < 0.5 ? 1 : 2;
      status = "Airborne";
      let hours = slot * (1 - hold) / 3600000;
      let burst = 0.8 + 0.4 * rnd(Math.floor(t / 60000));
      speed = Math.round(distKm(from[0], from[1], to[0], to[1]) / hours * burst);
    }
    if (i === h && frac < hold) status = "Here!";
    else if (eta > 0 && eta <= CONFIG.NEARBY_MS) status = "Nearby";
  }

  // eta: counts down, 0 while here, -1 once done
  if (eta <= 0) eta = (t < h * slot + CONFIG.DELIVER_FRACTION * slot) ? 0 : -1;

  return JSON.stringify({
    s: status,
    la: Math.round(pos[0] * 1000) / 1000,
    ln: Math.round(pos[1] * 1000) / 1000,
    n: pos[2] || "",
    i: i,
    f: fly,
    d: Math.round(distKm(pos[0], pos[1], homeLat, homeLng)),
    v: speed,
    g: gifts,
    e: Math.round(eta)
  });
}

console.log("Santa Sim ready:", CONFIG.STOPS, "stops");
