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

// ROUTE data: from Google Santa Tracker (santatracker.google.com), every
// second stop, with our funny places added. It is not covered by this repo's
// MIT licence. Not affiliated with or endorsed by Google.
// <route>
let ROUTE = "100027460448001000101525474457481000102720163445551003103419145452971004103818144107531004103917350128261005104017229458071005104217191458381006104815315454771018105415219455771024106014871454781030107311216446691035108816773446441035109918057439951037110818945446921037111723590429981037113024956430811038114123878412931040115121709422191048116020521425751049116519954418121049117118328426991052117617308425771060118216886429191068118815613431211176119215472429131188119515489427371219119714712427331250120316630413881268120617743411101270120818144405561273121419734414481278122222366410431301122922501415771418123422544419641469124022791419061589125122757406981873126425204409751877127823792386921885128922990396412054129621955386552155130321823392942499131121509401562695131520458400972721131919481394652777132418133395222791133115498397882792133717957385682818134318701384772933134919314381693021135720372380483160136920078386703396137721103385853418138821965371153472140224600372893505141025941366183507141424117351473538141822855348783576142221798366933577142621257368363703143020878378973707143418266352423767143919603360223773144520902352863946145121864357223952145621489347034327146522455349204391147123158344194414147924860329664423148923173324834453149923016324514497150322789321134546150721937327984595151121529331534599151921257339534608153116911335464613153712250333004613154214336317944613154617110327524632155017830323244635155418595319674664155819031312584682156219792320034763156620358324024763157020688322574772158323723319724960159724994310324979159925654305854980160126822295654988160325017304944996161624695304105007162124243311005013162523702308855036162923443306105065163323064302945065163823101308985266165022517313375269165422351316285316165822178315245349166920316312665354167918803310105370168318708305925377168917856314015382169416537305915391169916369311145420170316068307495442170716735294585488171118523291865526171519576300675527171919375288785547172319645283405672172720213295045689173121705294425693173522681290185704173722604294245704173922812293365730174323190292485762174723398292495762175123352296455765175523133299825774175923476297195777176323719298425781176724009294425811177223781293055834177823705288315834178824252293415929179424568292575968179925318294646019180125343290406023180524237284896033181223886282356181182223374287436183183523139282176227184322739274026324185120662268606333185520677276996333185720226277656333185920237278486335186119613281236336186619585274646393187119796268266396187720186264426402188520345263316407189821847263756479191323326277086503192123864278496516193024162276066741193524595276816765193824322275806773194024334273756780194424271271126784195922847251716784197313573243496784198113520211706785198813684209096786199915512223826982200316645233367272200919492227697441201319680221857444201820205218257445202620401219017446203020455219167446203420624218437447203820847213887459204025418228287459204223893224357459205023624216877460205423527213947460206118689219977506206616591223557521207116979209857562207517796202977667207919461205927769208320847202087770208720855207667786209220849210077816209621854198987821209922375195617826210522578201367834210922709203517837211322929203397846211723029203357847212123076206017957212523149208687959212923299208547969213423365209747971214023555206368015214425375211488027214823367200618089215223233196958098215822996197008110216822812193098121217322617193228132218222238193698177219120551191978178219819993195928184220920368190718186222021994189938193223222606185848196223822655185518215224423188192388235225023450190208242225623498186748248226323688183208259227423081183308265228822613184028271230421567179698304231220943180878491231621289170088492232022177173528501232922884175188508233523131174408510234424354166518533235725609161978533236525945146968534237223687166008534238423083164248536239022451169928548239622345167938560240322363167638573241022272162848586241622514163908617242122612164838648242522778157588660242923405156918664243123552157328672243323726157568675244123930156858692245724705144678693246225475132658695246725295124448697248121197120658697248721114122998697248919187122578699249120969124918700250027460448008700";
let NAMES = "|0=North Pole|5=Bora Bora|6=Fiji|9=Hobbiton|26=Wagga Wagga|29=Humpty Doo|71=Batman|87=Rovaniemi|88=Longyearbyen|114=Valletta|128=Hell|135=Timbuktu|137=Ouagadougou|148=Llanfair PG|153=Ushuaia|164=Nuuk|176=Christmas|191=Santa Claus|199=Noel|201=Rudolph|214=Tuktoyaktuk|217=Snowflake|219=Surprise|221=Zzyzx|225=Boring|229=North Pole AK|233=Kiritimati|235=North Pole|";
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
