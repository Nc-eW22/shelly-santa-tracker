// ⚡ SPARK_LABS — Santa Tracker · Sim v1.0.0
// Status: DEMO · Project: My Smart Home
// Device: Shelly Pill (Gen3, FW 2.2.0+) · Controls: none (compute only)
// Source: github.com/Nc-eW22/shelly-santa-tracker · Session: 2026-12-21

// No network, no components: the Display asks via Script.Eval.
// Time comes in as an argument, so the same time always gives the same place.

let CONFIG = {
  DELIVER_FRACTION: 0.3, // part of each leg spent delivering
  DELIVER_MAX_MS: 180000,
  NEARBY_MS: 1800000,    // "Nearby" when this close to home
  HERE_MS: 180000        // "Here!" lasts at least this long, so it is seen
};

// Our own route. Rebuild with: node tools/build_route.js (see README)
// <route>
let ROUTE = "100028000280001000100827491123631049101526112120671074102325819122291099103024922121921123103824276125311148104523277125181173105322142121071197106021752119911222106820713123221247107519821125341271108319187122571296109019024119751321109818195112531346110617843110441370111317758100541395112117229458071420112816877458141444113616179457531469114315315454761592115115219455771617115815168449991642116615432443081666117315522437951691118115613431211814118815489427371839119615995420351864120416778417261888121117352414021913121917743411101938122618026411251963123418605404261987124119534402982012124919935405802037125620460400982160126420813405092185127121404406922209127922224412362234128622568419692357129422927413612382130222757406982505130922646403392530131722123401472654132421749394682678133221232394172802133920795391932826134720394387352851135420376380502974136220976376112999136920988369763024137721574364393048138421861357213172139221150356913196139920908352883320140721138349513345141521219344143369142221520335273493143022143329253517143722541324743542144522789321133567145223483322523591146023922321623616146724576317623739147524742314163764148225187308643789149025650305733813149726290300953838150526822295653863151326099291993888152025903290573912152825345290923937153525041295363962154324334301403986155023453307814011155823101308984134156522798303734159157322805305224184158022258311874208158822004311244332159521453311344356160320314312974381161119396316794406161818871316824529162618529312914554163317952311374579164117185311204603164816909303644628165616361299334653166315608298424776167116096295884801167816984294584825168617595287604850169318415288164875170118971288474899170919652283385023171620031283765047172420237278485072173120677276995097173921374278395121174621720284145146175422224291435171176122590294515196176922807294405220177623190292505344178423512286755368179123886282355492179924151279875615180724350276735640181424322275805664182224801266625689182925415258065714183725690249435738184425188235605763185225418228285788185924523231905813186723678230615837187423267231615862188222432230465887188921589230965911189720887235405936190519620235535961191219343238295985192018157237376010192717630234196035193516709236836158194216062233036183195016170229166207195715540221626331196514718217726355197213973217426380198013520211706405198714541209196429199515090211396454200315847211796479201016709211166504201817186206116528202518146208586553203318719207216578204019139206286602204820189208396627205520698208516652206321826205276676207022426208116701207823071205996824208523365200626948209323021197906972210122590197906997210821854198987022211622135193417046212322812193097071213123001191327096213823188192377219214623450190207244215322912187017269216122655185517293216821795182167318217621762180157343218320943180877466219121333176397491219822111174887515220622451169927540221422363167637565222122398166617589222922514163907614223622405161767738224422695159187762225123543157637787225924363153807812226624891152217836227425133153737861228125945146967886228925447140877910229625377137427935230425122130107960231225475132657984231924672131988009232724135128588034233423481123538058234222555123988083234921852122238108235721131122148231236420243121348256237219598126348280237919378127768305238718593126228330239417728125738354240217350128268379241018395128478404241719045125648429242519522125608453243220776128378478244021316129818503244722205128648527245523067128698552246223703128818577247024802128308601247725637127858626248526414129028651249227126128468675250028000280008700";
let NAMES = "|0=North Pole|11=Kiritimati|16=Fiji|20=Hobbiton|25=Wagga Wagga|29=Humpty Doo|59=Batman|65=Rovaniemi|67=Longyearbyen|70=Hell|96=Ouagadougou|97=Timbuktu|101=Valletta|108=Llanfair PG|113=Nuuk|130=Ushuaia|147=Christmas|149=Santa Claus|152=Rudolph|154=Noel|160=Snowflake|161=Surprise|163=Zzyzx|166=Boring|170=Tuktoyaktuk|174=North Pole AK|186=Bora Bora|199=North Pole|";
// </route>

let REC = 18;            // characters per stop
let RAD = Math.PI / 180;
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

function count() {
  return ROUTE.length / REC;
}

function field(i, at, len) {
  return Number(ROUTE.slice(i * REC + at, i * REC + at + len));
}

function timeAt(i) {
  return (field(i, 0, 4) - 1000) * 60000;
}

function giftsAt(i) {
  return (field(i, 14, 4) - 1000) * 1000000;
}

function stopAt(i) {
  let k = "|" + i + "=";
  let a = NAMES.indexOf(k);
  let name = a < 0 ? 0 : NAMES.slice(a + k.length, NAMES.indexOf("|", a + k.length));
  return [(field(i, 4, 5) - 10000) / 100 - 90, (field(i, 9, 5) - 10000) / 100 - 180, name];
}

function findHomeStop(lat, lng) {
  let key = lat + "," + lng;
  if (key === homeKey) return homeStop;
  let best = 1e9;
  // skip both North Pole ends
  for (let i = 1; i < count() - 1; i++) {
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

// Last stop reached by time t.
function legAt(t) {
  let lo = 0;
  let hi = count() - 1;
  while (lo < hi) {
    let mid = Math.floor((lo + hi + 1) / 2);
    if (timeAt(mid) <= t) lo = mid;
    else hi = mid - 1;
  }
  return lo;
}

function holdMs(i) {
  if (i === 0 || i >= count() - 1) return 0;
  return Math.min(CONFIG.DELIVER_MAX_MS, CONFIG.DELIVER_FRACTION * (timeAt(i + 1) - timeAt(i)));
}

// Keys: s status, la/ln position, n name, i stop, f 0=stopped 1/2=1st/2nd half
// of a leg, d km to home, v km/h, g gifts, e ms to home (-1 = done)
function santaState(nowMs, takeoffMs, durationMs, homeLat, homeLng) {
  let last = count() - 1;
  let h = findHomeStop(homeLat, homeLng);
  let t = nowMs - takeoffMs;
  let eta = timeAt(h) - t;
  let status = "Grounded";
  let i = 0;
  let fly = 0;
  let speed = 0;
  let gifts = 0;
  let pos;

  if (t >= durationMs || t >= timeAt(last)) {
    status = "Finished";
    i = last;
    pos = stopAt(last);
    gifts = giftsAt(last);
  } else if (t < 0) {
    pos = stopAt(0);
  } else {
    i = legAt(t);
    let into = t - timeAt(i);
    let hold = holdMs(i);
    let from = stopAt(i);
    if (into < hold) {
      pos = from;
      let before = giftsAt(i - 1);
      gifts = Math.floor(before + (giftsAt(i) - before) * into / hold);
      let refuel = 20 + Math.floor(rnd(7) * 100);
      status = (i === refuel && i !== h) ? "Refuelling" : "Delivering";
    } else {
      let to = stopAt(i + 1);
      let flight = timeAt(i + 1) - timeAt(i) - hold;
      let part = (into - hold) / flight;
      pos = between(from, to, part);
      pos.push(0);
      fly = part < 0.5 ? 1 : 2;
      status = "Airborne";
      gifts = giftsAt(i);
      let burst = 0.8 + 0.4 * rnd(Math.floor(t / 60000));
      speed = Math.round(distKm(from[0], from[1], to[0], to[1]) / (flight / 3600000) * burst);
    }
    if (eta > 0 && eta <= CONFIG.NEARBY_MS) status = "Nearby";
    if (eta <= 0 && -eta < CONFIG.HERE_MS) {
      status = "Here!";
      i = h;
      pos = stopAt(h);
      fly = 0;
      speed = 0;
    }
  }

  // eta: counts down, 0 while here, -1 once done
  if (eta <= 0) eta = (-eta < CONFIG.HERE_MS) ? 0 : -1;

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

console.log("Santa Sim ready:", count(), "stops");
