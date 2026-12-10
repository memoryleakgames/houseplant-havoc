/* Goals, their rewards (pot styles and window decor), and the "what's coming" list.
 * Goals are things to aim for, never chores: nothing expires, nothing is lost, nothing nags. */
(function () {
  var HH = (window.HH = window.HH || {});
  var Sim = HH.Sim, SP = HH.P.SPECIES, HOUR = Sim.HOUR;

  // Pot styles. "terracotta" is the default everyone has.
  var POTS = {
    terracotta: "Terracotta",
    speckle: "Speckled stoneware",
    sky: "Sky blue glaze",
    mug: "\"Plant lady\" mug",
    stripe: "Striped",
    grape: "Grape glaze",
    polka: "Polka dot",
    twotone: "Two-tone",
    face: "Little face",
    gold: "Gold, obviously"
  };
  var POT_ORDER = ["terracotta", "speckle", "sky", "mug", "stripe", "grape", "polka", "twotone", "face", "gold"];
  var DECOR = {
    suncatcher: "A sun catcher",
    lights: "String lights",
    disco: "A disco ball",
    pigeon: "A pigeon who visits"
  };

  function list(a) { return a.length < 3 ? a.join(" and ") : a.slice(0, -1).join(", ") + " and " + a[a.length - 1]; }
  function rec(W, k) { return (W.records && W.records[k]) || 0; }
  function potted(W) { return W.plants.filter(function (p) { return !p.jar && !p.boxed; }); }

  // In the order most people will reach them.
  var GOALS = [
    { id: "water", text: "Water a plant", pot: "speckle", done: function (W) { return rec(W, "waters") >= 1; } },
    { id: "leaf", text: "Grow a new leaf", pot: "sky", done: function (W) { return rec(W, "leaves") >= 1; } },
    { id: "potjar", text: "Pot a rooted cutting", pot: "mug", done: function (W) { return rec(W, "potted") >= 1; } },
    { id: "kinds3", text: "Have three kinds of plant", decor: "suncatcher", done: function (W) { return W.seen.length >= 3; } },
    { id: "turn", text: "Turn a plant toward the light", pot: "stripe", done: function (W) { return rec(W, "turns") >= 1; } },
    { id: "cutting", text: "Take a cutting", pot: "grape", done: function (W) { return rec(W, "cuttings") >= 1; } },
    { id: "shelf", text: "Get the window shelf (five plants)", decor: "lights", done: function (W) { return !!W.unlocked.shelf; } },
    { id: "trim", text: "Trim some tired old leaves", pot: "polka", done: function (W) { return rec(W, "trims") >= 1; } },
    { id: "repot", text: "Move a plant into a bigger pot", pot: "twotone", done: function (W) { return rec(W, "repots") >= 1; } },
    { id: "hang", text: "Hang a plant from the hook", decor: "disco", done: function (W) { return W.plants.some(function (p) { return p.spot === 8; }); } },
    { id: "split", text: "Split a plant in two", pot: "face", done: function (W) { return rec(W, "splits") >= 1; } },
    { id: "full", text: "Grow a plant to full size", decor: "pigeon", done: function (W) { return potted(W).some(function (p) { return p.species !== "starter" && p.g >= 5.99; }); } },
    { id: "kinds9", text: "Have all nine kinds", pot: "gold", done: function (W) { return W.seen.length >= 9; } }
  ];

  var G = { POTS: POTS, POT_ORDER: POT_ORDER, DECOR: DECOR, GOALS: GOALS };

  G.ensure = function (W) {
    if (!W.goals) {
      W.goals = { done: [], fresh: true };
      // saves from before goals: anyone past the intro has watered, and a potted pothos means a rooted cutting was potted
      if (W.flags && W.flags.intro && W.records.waters == null) W.records.waters = 1;
      if (W.records.potted == null) W.records.potted = W.plants.some(function (p) { return p.species === "pothos" && !p.jar; }) ? 1 : 0;
    }
    if (!W.decorOff) W.decorOff = {};
    ["waters", "turns", "potted", "trims", "splits"].forEach(function (k) { if (W.records[k] == null) W.records[k] = 0; });
  };
  G.isDone = function (W, id) { return W.goals.done.indexOf(id) >= 0; };
  G.rewardName = function (g) { return g.pot ? POTS[g.pot] + " pot" : DECOR[g.decor]; };

  // Mark newly met goals. Returns the goals just completed.
  G.check = function (W) {
    var got = [];
    GOALS.forEach(function (g) { if (!G.isDone(W, g.id) && g.done(W)) { W.goals.done.push(g.id); got.push(g); } });
    return got;
  };
  G.pots = function (W) {
    var have = { terracotta: true };
    GOALS.forEach(function (g) { if (g.pot && G.isDone(W, g.id)) have[g.pot] = true; });
    return POT_ORDER.filter(function (k) { return have[k]; });
  };
  G.decor = function (W) {
    var on = [];
    GOALS.forEach(function (g) { if (g.decor && G.isDone(W, g.id)) on.push(g.decor); });
    return on;
  };
  G.decorShown = function (W, k) { return G.decor(W).indexOf(k) >= 0 && !W.decorOff[k]; };

  // ---------- friendly times ----------
  function partOfDay(d) { var h = d.getHours(); return h < 12 ? "morning" : h < 17 ? "afternoon" : h < 21 ? "evening" : "night"; }
  G.when = function (hours, now) {
    if (hours == null) return "";
    if (hours < 0.75) return "any minute now";
    if (hours < 1.5) return "in about an hour";
    if (hours < 6) return "in about " + Math.round(hours) + " hours";
    var at = new Date(now + hours * HOUR), today = new Date(now);
    var dayDiff = Math.round((new Date(at.getFullYear(), at.getMonth(), at.getDate()) - new Date(today.getFullYear(), today.getMonth(), today.getDate())) / (24 * HOUR));
    var part = partOfDay(at);
    if (dayDiff === 0) return part === "night" ? "tonight" : "this " + part;
    if (dayDiff === 1) return part === "night" ? "tomorrow night" : "tomorrow " + part;
    if (dayDiff < 7) return "in about " + dayDiff + " days";
    return "in a week or so";
  };

  // What's coming next, soonest first: [{ text, hours }]. Only good news and gentle heads-ups.
  G.coming = function (W, now) {
    var out = [];
    var plants = potted(W);
    // next new leaves (up to three)
    plants.map(function (p) { return { p: p, h: Sim.hoursToLeaf(p, now) }; })
      .filter(function (o) { return o.h != null; })
      .sort(function (a, b) { return a.h - b.h; }).slice(0, 3)
      .forEach(function (o) {
        out.push({ hours: o.h, text: (o.p.species === "starter" ? o.p.name + " gets bigger and weirder" : o.p.name + " grows a new leaf") + ", " + G.when(o.h, now) + "." });
      });
    // cuttings rooting
    W.plants.filter(function (p) { return p.jar && p.rooted < 1; }).forEach(function (p) {
      var h = Math.max(0, (p.rootAt - now) / HOUR);
      out.push({ hours: h, text: "The " + HH.P.lower(SP[p.species].name) + " cutting has roots, " + G.when(h, now) + "." });
    });
    // ready now, whenever you feel like it: one line
    var ready = [];
    var cutters = plants.filter(function (p) { return Sim.canCut(p, now); }).map(function (p) { return p.name; });
    if (cutters.length) ready.push("a cutting from " + list(cutters));
    var splitters = plants.filter(function (p) { return Sim.canDivide(p); }).map(function (p) { return p.name; });
    if (splitters.length) ready.push("splitting " + list(splitters));
    var bound = plants.filter(function (p) { return Sim.isRootbound(p) && !Sim.canDivide(p); }).map(function (p) { return p.name; });
    if (bound.length) ready.push("a bigger pot for " + list(bound));
    var tired = plants.filter(function (p) { return p.tired; }).map(function (p) { return p.name; });
    if (tired.length) ready.push("trimming old leaves on " + list(tired));
    if (ready.length) out.push({ hours: 0.01, text: "Ready whenever you are: " + (ready.length > 2 ? ready.join("; ") : list(ready)) + "." });
    // a new plant on the way
    var unseen = Sim.GIFT_ORDER.filter(function (sp) { return W.seen.indexOf(sp) < 0; });
    if (W.flags.intro && unseen.length) {
      var gh = Math.max(0, (W.gifts.last + Sim.giftWait(W) - now) / HOUR);
      out.push({ hours: gh, text: !Sim.freeSpots(W).length ? "Someone wants to give you a plant, once there's a free spot. (Giving a plant away makes room.)" : gh < 0.75 ? "Someone's bringing you a plant next time you drop by." : "Someone's thinking of giving you a plant, " + G.when(gh, now) + " (it turns up when you next drop by)." });
    }
    // next thirsty plant (a heads-up, not a deadline)
    var nt = plants.filter(function (p) { return p.species !== "snake" && p.species !== "succulent"; })
      .map(function (p) { return { p: p, h: Sim.hoursToThirst(p) }; })
      .filter(function (o) { return o.h > 0; }).sort(function (a, b) { return a.h - b.h; })[0];
    if (nt) out.push({ hours: nt.h, text: "First to get thirsty: " + nt.p.name + ", " + G.when(nt.h, now) + ". No rush. Nobody dies here." });
    // more space
    var n = W.plants.length;
    if (!W.unlocked.shelf && n < 5) out.push({ hours: 999, text: (5 - n) + " more plant" + (5 - n === 1 ? "" : "s") + " and you get a window shelf." });
    else if (W.unlocked.shelf && !W.unlocked.hook && n < 7) out.push({ hours: 999, text: (7 - n) + " more plant" + (7 - n === 1 ? "" : "s") + " and you get a hanging hook." });
    return out.sort(function (a, b) { return a.hours - b.hours; });
  };

  HH.G = G;
})();
