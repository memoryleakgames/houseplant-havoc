/* The windowsill model: moisture, growth, moods, catch-up while away, gifts and unlocks.
 * All times are real milliseconds. Nothing here ever kills a plant. */
(function () {
  var HH = (window.HH = window.HH || {});
  var SP = HH.P.SPECIES, lightOK = HH.P.lightOK;
  var HOUR = 3600000;

  var POT_CAP = [2.5, 4.5, 6];
  var DRY = 0.12, SOGGY = 1.03, EXCESS_DRAIN_H = 3, GROWTH_CAP_H = 21 * 24;
  var GIFT_ORDER = ["snake", "fern", "succulent", "monstera", "calathea", "spider", "starter"];
  var TIRED_EVERY = 0.9; // growth stages between tired leaves
  var DIVIDES = { fern: 1, calathea: 1, snake: 1, succulent: 1, starter: 1 };
  var FUSS_SLOWS = { fiddle: 1, calathea: 1, spider: 1, snake: 1 };

  var Sim = { HOUR: HOUR, DRY: DRY, SOGGY: SOGGY, GIFT_ORDER: GIFT_ORDER };

  function spotsOpen(W) {
    var s = [0, 1, 2, 3, 4, 5];
    if (W.unlocked.shelf) s.push(6, 7);
    if (W.unlocked.hook) s.push(8);
    return s;
  }
  Sim.spotsOpen = spotsOpen;

  Sim.at = function (W, spot) {
    for (var i = 0; i < W.plants.length; i++) if (W.plants[i].spot === spot) return W.plants[i];
    return null;
  };

  function freeSpots(W) {
    return spotsOpen(W).filter(function (s) { return !Sim.at(W, s); });
  }
  Sim.freeSpots = freeSpots;
  // Two plants on one spot shouldn't happen; if an old save has it, move the extra to a free spot.
  Sim.fixSpots = function (W) {
    var seen = {}, open = spotsOpen(W);
    W.plants.forEach(function (P) {
      if (seen[P.spot] || open.indexOf(P.spot) < 0) {
        var free = freeSpots(W).filter(function (s) { return !seen[s]; });
        if (free.length) P.spot = free[0];
      }
      seen[P.spot] = true;
    });
  };

  // Best free spot for a species (its light), or null.
  Sim.bestSpot = function (W, species) {
    var free = freeSpots(W);
    if (species === "starter") free = free.filter(function (s) { return s !== 8; }); // no hanging jars of dough
    if (!free.length) return null;
    var light = HH.S.SPOT_LIGHT;
    var good = free.filter(function (s) { return lightOK(species, light[s]); });
    var list = good.length ? good : free;
    var pref = { bright: [2, 3, 1, 4, 8, 6, 7, 0, 5], soft: [6, 7, 0, 5, 1, 4, 8, 2, 3], medium: [1, 4, 6, 7, 8, 2, 3, 0, 5], any: [0, 5, 1, 4, 6, 7, 8, 2, 3] };
    var order = species === "starter" ? [5, 0, 4, 1, 6, 7, 3, 2] : pref[SP[species].light];
    for (var i = 0; i < order.length; i++) if (list.indexOf(order[i]) >= 0) return order[i];
    return list[0];
  };

  Sim.newWorld = function (now) {
    return {
      created: now, lastSeen: now, nextId: 1, plants: [],
      unlocked: { shelf: false, hook: false }, seen: [],
      gifts: { last: now, count: 0 },
      records: { grown: 0, given: 0, cuttings: 0, repots: 0, leaves: 0, trims: 0, splits: 0, waters: 0, turns: 0, potted: 0 },
      flags: { intro: false, persistAsked: false, cardOffered: false },
      journal: []
    };
  };

  Sim.addPlant = function (W, species, spot, extra) {
    var P = {
      id: W.nextId++, species: species, name: "", spot: spot, pot: 0, g: 0.6, m: 0.65,
      seed: (Math.random() * 1e9) | 0, lean: 0, born: Date.now(), fussUntil: 0, nextCut: 0
    };
    if (extra) for (var k in extra) P[k] = extra[k];
    W.plants.push(P);
    if (W.seen.indexOf(species) < 0) W.seen.push(species);
    if (!P.jar) W.records.grown++;
    return P;
  };

  Sim.capOf = function (P) { return P.species === "starter" ? 6 : POT_CAP[P.pot]; };
  Sim.isRootbound = function (P) { return !P.jar && P.species !== "starter" && P.pot < 2 && P.g >= POT_CAP[P.pot] - 0.0001; };

  // The plant's current mistake, if any: "wet" | "dry" | "fussed" | "light" | null.
  Sim.stateOf = function (P, now) {
    if (P.jar || P.boxed) return null;
    if (P.m > SOGGY) return "wet";
    if (P.m < DRY) return "dry";
    if (now < (P.fussUntil || 0)) return "fussed";
    if (P.species !== "starter" && !lightOK(P.species, HH.S.SPOT_LIGHT[P.spot])) return SP[P.species].react.light ? "light" : null;
    return null;
  };

  // Young plants grow fast, so the first day already has new leaves in it (a few hours for a sprout, half a day for the next stage).
  function earlyMul(g) { return g < 1 ? 10 : g < 2 ? 8 : g < 3 ? 3 : 1; }

  // Roughly how many hours until this plant's next new leaf, at its current light, mood and soil.
  // null when it can't grow more in this pot (root-bound or fully grown).
  Sim.hoursToLeaf = function (P, now) {
    if (P.jar || P.boxed) return null;
    var cap = Sim.capOf(P);
    if (P.g >= cap - 0.0001) return null;
    var sp = SP[P.species];
    var lightMul = (P.species === "starter" || lightOK(P.species, HH.S.SPOT_LIGHT[P.spot])) ? 1 : 0.6;
    var fussMul = (FUSS_SLOWS[P.species] && now < (P.fussUntil || 0)) ? 0.7 : 1;
    var rate = lightMul * fussMul * (P.socialMul || 1) * earlyMul(P.g) / sp.stageH;
    if (P.m < DRY) rate *= 0.5;
    if (P.boostUntil && now < P.boostUntil) rate *= 1.25;
    var target = Math.min(cap, Math.floor(P.g) + 1);
    var h = (target - P.g) / rate;
    if (P.m > 1) h += (P.m - 1) * EXCESS_DRAIN_H; // no growth while soggy
    return h;
  };
  // Hours until the soil is dry enough to complain (0 if already dry).
  Sim.hoursToThirst = function (P) {
    if (P.jar || P.boxed) return null;
    var h = Math.max(0, P.m - 1) * EXCESS_DRAIN_H;
    return h + Math.max(0, Math.min(1, P.m) - DRY) * SP[P.species].thirst;
  };
  Sim.giftWait = function (W) { return (W.gifts.count < 2 ? 2 : 10) * HOUR; };

  // Advance one plant by `hours` (keep chunks small, about an hour or less). grow=false still dries the soil.
  function advance(P, hours, now, grow, events) {
    if (P.boxed) return;
    if (P.jar) return;
    var sp = SP[P.species];
    var light = HH.S.SPOT_LIGHT[P.spot];
    var lightMul = (P.species === "starter" || lightOK(P.species, light)) ? 1 : 0.6;
    var fussMul = (FUSS_SLOWS[P.species] && now < (P.fussUntil || 0)) ? 0.7 : 1;
    var rate = grow ? lightMul * fussMul * (P.socialMul || 1) * earlyMul(P.g) / sp.stageH : 0;
    var h = hours, gain = 0;
    // 1. extra water drains away; no growth while soggy
    if (P.m > 1) {
      var tEx = (P.m - 1) * EXCESS_DRAIN_H, t1 = Math.min(h, tEx);
      P.m -= t1 / EXCESS_DRAIN_H; h -= t1;
    }
    // 2. normal drying with full growth
    if (h > 0 && P.m > DRY) {
      var tN = (P.m - DRY) * sp.thirst, t2 = Math.min(h, tN);
      P.m -= t2 / sp.thirst; h -= t2; gain += t2 * rate;
    }
    // 3. dry: half-speed growth, and the soil can't go below zero
    if (h > 0) {
      P.m = Math.max(0, P.m - h / sp.thirst);
      gain += h * rate * 0.5;
    }
    if (P.boostUntil && now < P.boostUntil) gain *= 1.25;
    if (gain > 0) {
      var cap = Sim.capOf(P), before = P.g;
      P.g = Math.min(cap, P.g + gain);
      if (events && Math.floor(P.g) > Math.floor(before)) events.push({ type: "leaf", id: P.id });
      // old leaves tire out as the plant grows (real: lower leaves yellow with age). Looks only; trimming is optional.
      if (P.species !== "starter" && P.g >= 1.5) {
        P.tiredAcc = (P.tiredAcc || 0) + (P.g - before);
        var most = Math.min(3, Math.floor(P.g));
        while (P.tiredAcc >= TIRED_EVERY) { P.tiredAcc -= TIRED_EVERY; if ((P.tired || 0) < most) P.tired = (P.tired || 0) + 1; }
      }
      if (events && P.g >= cap && before < cap && Sim.isRootbound(P)) events.push({ type: "rootbound", id: P.id });
    }
    // plants slowly lean toward the window light; turning the pot flips it
    if (P.species !== "starter") P.lean = Math.min(1, (P.lean || 0) + hours / 96);
  }

  // Live tick during play.
  Sim.tick = function (W, dtHours, now, events) {
    for (var i = 0; i < W.plants.length; i++) {
      var P = W.plants[i];
      if (P.jar) {
        var was = P.rooted >= 1;
        P.rooted = Math.min(1, (now - P.jarStart) / Math.max(1, P.rootAt - P.jarStart));
        if (!was && P.rooted >= 1 && events) events.push({ type: "rooted", id: P.id });
        continue;
      }
      advance(P, dtHours, now, true, events);
    }
  };

  // Catch up after time away, in one go from lastSeen. Returns { hours, events }.
  Sim.catchUp = function (W, now) {
    var hours = Math.max(0, (now - (W.lastSeen || now)) / HOUR); // clock went backward: counts as zero
    var events = [];
    var start = W.lastSeen || now;
    if (hours > 0) {
      var growH = Math.min(hours, GROWTH_CAP_H);
      W.plants.forEach(function (P) {
        if (P.jar) {
          var was = P.rooted >= 1;
          P.rooted = Math.min(1, (now - P.jarStart) / Math.max(1, P.rootAt - P.jarStart));
          if (!was && P.rooted >= 1) events.push({ type: "rooted", id: P.id });
          return;
        }
        var drySeen = false;
        for (var t = 0; t < growH; t += 1) {
          var step = Math.min(1, growH - t);
          advance(P, step, start + (t + step) * HOUR, true, events);
          if (P.m < DRY) drySeen = true;
        }
        if (hours > growH) advance(P, hours - growH, now, false, null);
        if (P.m < DRY) drySeen = true;
        if (drySeen) events.push({ type: "wasdry", id: P.id });
      });
    }
    W.lastSeen = now;
    return { hours: hours, events: events };
  };

  // ---------- care actions; each returns a result for the UI ----------
  Sim.water = function (W, P, amount, now) {
    if (P.jar || P.boxed) return null;
    var before = P.m;
    P.m = Math.min(1.6, P.m + amount);
    var r = { before: before, after: P.m };
    if (P.species === "snake" && before > 0.4 && amount > 0) P.fussUntil = Math.max(P.fussUntil || 0, now + HOUR);
    if (before < DRY && P.m >= DRY) r.revived = true;
    if (before <= SOGGY && P.m > SOGGY) r.soggy = true;
    return r;
  };

  Sim.move = function (W, P, spot, now) {
    if (spot === P.spot) return null;
    var other = Sim.at(W, spot);
    if (other) other.spot = P.spot;
    P.spot = spot;
    var fuss = { fiddle: 2, calathea: 1, spider: 1, pothos: 0.5, fern: 0.5, monstera: 0.5 }[P.species];
    if (fuss) P.fussUntil = now + fuss * HOUR;
    return { swapped: other };
  };

  Sim.turn = function (W, P) {
    P.lean = -(P.lean || 0) * 0.6;
    return true;
  };

  Sim.repot = function (W, P) {
    if (!Sim.isRootbound(P)) return false;
    P.pot++;
    W.records.repots++;
    return true;
  };

  // Trim: snip off the tired leaves. A small growth boost after, nothing bad if you never do it.
  Sim.canTrim = function (P) { return !P.jar && !P.boxed && (P.tired || 0) > 0; };
  Sim.trim = function (W, P, now) {
    if (!Sim.canTrim(P)) return null;
    var n = P.tired;
    P.tired = 0; P.tiredAcc = 0;
    P.boostUntil = now + 12 * HOUR;
    W.records.trims = (W.records.trims || 0) + n;
    return { n: n };
  };

  // Divide: a big plant (or a busy starter) splits into two. Real for ferns, calatheas, snake plants and
  // succulent offsets. Solves root-bound without a bigger pot.
  Sim.canDivide = function (P) {
    if (P.jar || P.boxed || !DIVIDES[P.species]) return false;
    if (P.species === "starter") return P.g >= 3;
    return P.g >= 3.5 && P.g >= Sim.capOf(P) - 0.0001;
  };
  Sim.divide = function (W, P, now) {
    if (!Sim.canDivide(P)) return null;
    var half = Math.max(P.species === "starter" ? 1.2 : 2, P.g * 0.55);
    P.g = half;
    P.tired = 0; P.tiredAcc = 0;
    if (P.species !== "starter") P.fussUntil = Math.max(P.fussUntil || 0, now + HOUR);
    W.records.splits = (W.records.splits || 0) + 1;
    var spot = Sim.bestSpot(W, P.species);
    if (spot == null) { W.records.given++; return { noroom: true }; }
    var Q = Sim.addPlant(W, P.species, spot, { g: half * 0.85, m: Math.min(1, Math.max(0.6, P.m)), pot: P.species === "starter" ? 0 : Math.max(0, P.pot - 1) });
    return { plant: Q };
  };

  Sim.canCut = function (P, now) {
    return !P.jar && !P.boxed && SP[P.species].cutting && P.g >= 4 && now >= (P.nextCut || 0);
  };

  // Take a cutting: it goes in a jar of water if there's room. Returns { jar } or { noroom: true }.
  Sim.cut = function (W, P, now) {
    if (!Sim.canCut(P, now)) return null;
    P.g = Math.max(3.2, P.g - 0.6);
    P.nextCut = now + 36 * HOUR;
    W.records.cuttings++;
    var spot = Sim.bestSpot(W, P.species);
    if (spot == null) { W.records.given++; return { noroom: true }; }
    var rootH = P.species === "succulent" ? 48 : P.species === "snake" ? 60 : 24;
    var J = Sim.addPlant(W, P.species, spot, { jar: true, jarStart: now, rootAt: now + rootH * HOUR, rooted: 0, g: 0, m: 1 });
    return { jar: J };
  };

  Sim.potJar = function (W, J) {
    if (!J.jar || J.rooted < 1) return false;
    J.jar = false; J.pot = 0; J.g = 0.4; J.m = 0.75; J.lean = 0;
    delete J.jarStart; delete J.rootAt; delete J.rooted;
    W.records.grown++;
    return true;
  };

  Sim.giveAway = function (W, P) {
    var i = W.plants.indexOf(P);
    if (i < 0) return false;
    W.plants.splice(i, 1);
    W.records.given++;
    return true;
  };

  Sim.unbox = function (W, P) { P.boxed = false; return true; };

  // A new plant arrives now and then, until you've had every kind. One per visit.
  Sim.maybeGift = function (W, now) {
    if (!W.flags.intro) return null;
    var next = null;
    for (var i = 0; i < GIFT_ORDER.length; i++) if (W.seen.indexOf(GIFT_ORDER[i]) < 0) { next = GIFT_ORDER[i]; break; }
    if (!next) return null;
    if (now - W.gifts.last < Sim.giftWait(W)) return null;
    var spot = Sim.bestSpot(W, next);
    // the sourdough can't hang: if the hook is the only free spot, a trailing plant moves up there to make room
    if (spot == null && next === "starter" && W.unlocked.hook && !Sim.at(W, 8)) {
      var up = W.plants.filter(function (p) { return !p.jar && !p.boxed && p.species !== "starter"; })
        .sort(function (a, b) { return ({ pothos: 0, spider: 1, fern: 2 }[a.species] || 3) - ({ pothos: 0, spider: 1, fern: 2 }[b.species] || 3); })[0];
      if (up) { spot = up.spot; up.spot = 8; }
    }
    if (spot == null) return null;
    var P = Sim.addPlant(W, next, spot, { g: next === "starter" ? 0.8 : 1.2, m: 0.7, pot: 0 });
    W.gifts.last = now; W.gifts.count++;
    return P;
  };

  // Shelf at 5 potted plants, hook at 7.
  Sim.checkUnlocks = function (W) {
    var n = W.plants.filter(function (p) { return !p.jar; }).length + W.plants.filter(function (p) { return p.jar; }).length;
    var got = [];
    if (!W.unlocked.shelf && n >= 5) { W.unlocked.shelf = true; got.push("shelf"); }
    if (!W.unlocked.hook && n >= 7) { W.unlocked.hook = true; got.push("hook"); }
    return got;
  };

  HH.Sim = Sim;
})();
