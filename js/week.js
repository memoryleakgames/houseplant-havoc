/* Housewarming: the short mode. One week, one day per round, a party on Saturday night.
 * Time stands still during a day; "Next day" jumps the plants 24 hours. No clock, no timer.
 * This file holds the rules that only this mode uses: the schedule, neighbors, and the party. */
(function () {
  var HH = (window.HH = window.HH || {});
  var SP = HH.P.SPECIES, Sim = HH.Sim, HOUR = Sim.HOUR;

  var DAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
  var GIFT_DAYS = [1, 2, 3, 4, 5]; // day index (0 = Sunday) a new plant turns up
  var POOL = ["snake", "fern", "succulent", "monstera", "calathea", "spider", "starter"];

  // Who likes sitting next to whom. One-way: a plant is upset by a neighbor it can't stand,
  // and grows faster next to one it likes. Real-ish where it can be (damp-lovers vs. desert plants).
  var OPINIONS = {
    fiddle: { likes: ["pothos"], hates: ["monstera", "starter"] },
    pothos: { likes: ["fiddle", "spider"], hates: [] },
    fern: { likes: ["calathea"], hates: ["snake", "succulent"] },
    snake: { likes: ["succulent"], hates: ["fern"] },
    succulent: { likes: ["snake"], hates: ["fern", "calathea"] },
    monstera: { likes: ["fiddle"], hates: ["spider"] },
    calathea: { likes: ["fern"], hates: ["starter", "spider"] },
    spider: { likes: ["pothos"], hates: [] },
    starter: { likes: [], hates: [] }
  };
  var WHY_HATE = {
    fiddle: { monstera: "{other} posts every [damn] leaf. {name} can't compete like this.", starter: "{name} can smell {other} from here. Everyone can [fucking] smell {other}." },
    fern: { snake: "{other} is so [goddamn] smug about not needing water.", succulent: "{other} keeps calling {name} \"damp.\"" },
    snake: { fern: "{other} has been doing a one-plant show since 6 a.m. Since 6 [fucking] a.m." },
    succulent: { fern: "{other} is humid. {name} can feel it.", calathea: "{other} needs filtered water. {name} needs boundaries." },
    monstera: { spider: "{other}'s babies keep photobombing {name}. Every [damn] post." },
    calathea: { starter: "{other} is bubbling. Loudly. On [fucking] purpose.", spider: "{other}'s babies are teething." }
  };
  var LIKE_LINES = ["{name} feels calmer next to {other}.", "{name} and {other} are basically a podcast now.", "{name} likes the company. Mostly {other}'s."];

  var GUESTS = ["your coworker", "your college roommate", "your landlord", "your mom (on FaceTime)", "a guy named Trevor nobody invited", "the neighbor from 4B"];
  var TITLES = [
    "Your fig has a therapist now",
    "The plants hosted. You attended.",
    "Solid sill. Nobody cried (much).",
    "Your landlord asked for cuttings",
    "Certified plant parent"
  ];

  var Week = { DAYS: DAYS, OPINIONS: OPINIONS };

  Week.newRun = function (now) {
    var pool = POOL.slice(), gifts = [];
    while (pool.length) gifts.push(pool.splice(Math.floor(Math.random() * pool.length), 1)[0]);
    return { day: 0, start: now, now: now, gifts: gifts.slice(0, GIFT_DAYS.length), giftAt: GIFT_DAYS.slice(), toldGood: -1, over: false };
  };
  Week.dayName = function (run) { return DAYS[run.day]; };
  Week.toGo = function (run) { var n = 6 - run.day; return n === 0 ? "Party tonight" : n === 1 ? "1 day to the party" : n + " days to the party"; };
  Week.giftToday = function (run) { var i = run.giftAt.indexOf(run.day); return i >= 0 ? run.gifts[i] : null; };

  // Neighbors: plants in the same row with nothing between them. Layout-based, so it matches what's on screen.
  Week.neighbors = function (W, P, L) {
    var me = L.spots[P.spot];
    if (!me || me.row === "hook") return [];
    var row = W.plants.filter(function (o) { var q = L.spots[o.spot]; return o !== P && q && q.row === me.row && !o.boxed; });
    var left = null, right = null;
    row.forEach(function (o) {
      var x = L.spots[o.spot].x;
      if (x < me.x && (!left || x > L.spots[left.spot].x)) left = o;
      if (x > me.x && (!right || x < L.spots[right.spot].x)) right = o;
    });
    // spots with an empty spot between them aren't neighbors
    var spacing = L.u * 1.6;
    return [left, right].filter(function (o) { return o && Math.abs(L.spots[o.spot].x - me.x) <= spacing; });
  };
  Week.social = function (W, P, L) {
    var op = OPINIONS[P.species] || { likes: [], hates: [] };
    var out = { likes: [], hates: [] };
    if (P.jar || P.boxed) return out;
    Week.neighbors(W, P, L).forEach(function (o) {
      if (o.jar) return;
      if (op.hates.indexOf(o.species) >= 0) out.hates.push(o);
      else if (op.likes.indexOf(o.species) >= 0) out.likes.push(o);
    });
    return out;
  };
  Week.mulFor = function (soc) { return soc.hates.length ? 0.5 : soc.likes.length ? 1.35 : 1; };
  function fill(s, P, o) { return s.replace(/\{name\}/g, P.name).replace(/\{other\}/g, o ? o.name : "someone"); }
  Week.hateLine = function (P, o) {
    var t = WHY_HATE[P.species] && WHY_HATE[P.species][o.species];
    return fill(t || "{name} would like to be moved away from {other}. No reason. (There's a reason.)", P, o);
  };
  Week.likeLine = function (P, o, seed) { return fill(LIKE_LINES[(seed >>> 0) % LIKE_LINES.length], P, o); };

  // ---------- the party ----------
  var HARDY = { snake: 1, succulent: 1 };
  function grade(W, P, L, now) {
    var st = Sim.stateOf(P, now), sp = SP[P.species], soc = Week.social(W, P, L);
    var pts = 0, issue = null;
    var thirsty = P.m < Sim.DRY && !HARDY[P.species];
    if (st === "wet") issue = "wet"; else if (thirsty) issue = "dry";
    else pts += 2;
    if (P.species === "starter" || HH.P.lightOK(P.species, HH.S.SPOT_LIGHT[P.spot])) pts += 2; else issue = issue || "light";
    if (soc.hates.length) { issue = issue || "feud"; } else pts += 1;
    if (soc.likes.length) pts += 1;
    pts += Math.min(6, P.g) / 3;
    if (Math.abs(P.lean || 0) > 0.7 && P.species !== "starter") { pts -= 0.5; issue = issue || "lean"; }
    if (Sim.isRootbound(P)) pts -= 0.5;
    return { P: P, pts: pts, issue: issue, soc: soc, sp: sp };
  }
  Week.party = function (W, L, now) {
    var potted = W.plants.filter(function (p) { return !p.jar && !p.boxed; });
    var jars = W.plants.filter(function (p) { return p.jar; });
    var g = potted.map(function (P) { return grade(W, P, L, now); });
    var avg = g.length ? g.reduce(function (a, b) { return a + b.pts; }, 0) / g.length : 0; // 0..8
    var stars = Math.max(1, Math.min(5, Math.round(avg / 8 * 4 + Math.min(1, potted.length / 8))));
    var guests = GUESTS.slice().sort(function () { return Math.random() - 0.5; });
    var gi = 0; function guest() { var s = guests[gi++ % guests.length]; return s.charAt(0).toUpperCase() + s.slice(1); }
    var lines = [];
    var best = g.slice().sort(function (a, b) { return b.pts - a.pts; })[0];
    if (best && best.pts >= 5) lines.push(guest() + " asked if " + best.P.name + " was real. " + best.P.name + " has never been prouder.");
    var said = {};
    g.filter(function (x) { return x.issue; }).slice(0, 3).forEach(function (x) {
      var n = x.P.name;
      if (x.issue === "dry") lines.push(n + " spent the party face-down on the sill, yelling \"I'm [fucking] fine\" at anyone who asked.");
      else if (x.issue === "wet") lines.push(n + " was visibly soggy and told " + guest().toLowerCase() + " all about it.");
      else if (x.issue === "light") lines.push(n + " leaned toward the window all night like it owed them money.");
      else if (x.issue === "lean") lines.push(guest() + " asked why " + n + " was lying down. " + n + " said it was a choice.");
      else if (x.issue === "feud") { var o = x.soc.hates[0]; if (!said[o.id]) lines.push(n + " and " + o.name + " didn't speak all night, except once, and it was \"go to [hell].\" Guests took sides."); said[x.P.id] = 1; }
    });
    var happy = g.filter(function (x) { return !x.issue; });
    if (happy.length >= 3) lines.push(guest() + " said the windowsill \"has a really good energy.\" " + happy.length + " plants agreed.");
    var pair = g.filter(function (x) { return x.soc.likes.length; })[0];
    if (pair) lines.push(pair.P.name + " and " + pair.soc.likes[0].name + " stood together the whole time. Cute.");
    if (W.plants.some(function (p) { return p.species === "starter"; })) lines.push("Someone asked what was in the jar. You said \"sourdough\" and they left.");
    if (jars.length) lines.push(guest() + " left with " + (jars.length === 1 ? "a cutting" : jars.length + " cuttings") + " in a takeout cup. That's how it starts.");
    if (potted.length >= 7) lines.push(guest() + " counted " + potted.length + " plants out loud.");
    if (!lines.length) lines.push("It was a nice party. The plants were there. That's what counts.");
    return { stars: stars, title: TITLES[stars - 1], lines: lines.slice(0, 5), count: potted.length + jars.length };
  };

  Week.best = function () { try { return +localStorage.getItem("ml.hh.week.best") || 0; } catch (e) { return 0; } };
  Week.setBest = function (n) { try { if (n > Week.best()) localStorage.setItem("ml.hh.week.best", String(n)); } catch (e) {} };

  HH.Week = Week;
})();
