/* Houseplant Havoc: the windowsill, input, panels and saving. */
(function () {
  var HH = window.HH, R = HH.R, INK = R.INK, S = HH.S, P = HH.P, Sim = HH.Sim, W = HH.W, Snd = HH.Snd;
  var SP = P.SPECIES, HOUR = Sim.HOUR, Goals = HH.G, Week = HH.Week, Daily = HH.Daily;
  // Two modes. "long": the real-time windowsill, saved. "week": Housewarming, a one-week run where time only
  // moves when you tap Next day. clock() is the time the plants live in.
  var mode = "long", run = null, longWorld = null;
  function clock() { return mode === "week" ? run.now : Date.now(); }
  var BUILD = "2026-12-09";

  var $ = function (id) { return document.getElementById(id); };
  var cv = $("c"), ctx = cv.getContext("2d");
  var dpr = 1, L = null;

  var store = ML.save.create({ game: "hh", version: 1, build: BUILD, migrations: {}, skip: ["_box", "_top", "state", "hanging", "rootbound"],
    check: function (d) {
      return Array.isArray(d.plants) && d.plants.every(function (p) { return p && Object.prototype.hasOwnProperty.call(P.SPECIES, p.species); }) &&
        Array.isArray(d.seen) && ["unlocked", "gifts", "records", "flags"].every(function (k) { return d[k] && typeof d[k] === "object"; });
    } });
  var world = null;
  var started = false;
  var selected = null;     // plant id with keyboard focus or open panel
  var panelFor = null;     // plant shown in the panel
  var drag = null;         // { kind: "can" | "plant", ... }
  // The can: tap it to pick it up (held), then aim at a plant and hold to pour. Tap it, or empty space, to put it down.
  // x/y glide toward tx/ty; tilt toward ttilt.
  var can = { x: 0, y: 0, tx: 0, ty: 0, tilt: 0, ttilt: 0, home: true, held: false, pouring: null, aim: null, target: null };
  var POUR_DELAY = 180; // ms of holding on a plant before water comes out (a quick tap pours nothing)
  var fx = [];             // short-lived effects
  var lastFrame = 0, lastSave = 0, lastTick = 0, lastDt = 0.016;
  var night = false, phase = "day";
  var lastHud = 0;

  // ---------- saving ----------
  function save() {
    if (!world) return;
    if (mode === "week") { world.lastSeen = clock(); return; } // Housewarming isn't saved
    checkGoals();
    world.lastSeen = clock();
    store.write(world);
    lastSave = performance.now();
  }
  document.addEventListener("visibilitychange", function () { if (document.hidden) save(); else if (started) resume(); });
  window.addEventListener("pagehide", save);

  // ---------- toast ----------
  var toastT = 0;
  function toast(msg, ms) {
    var t = $("toast");
    t.textContent = W.salt(msg); t.hidden = false;
    clearTimeout(toastT);
    toastT = setTimeout(function () { t.hidden = true; }, ms || 4200);
  }

  // ---------- layout ----------
  function resize() {
    dpr = Math.min(2, window.devicePixelRatio || 1);
    var w = window.innerWidth, h = window.innerHeight;
    cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr);
    L = S.computeLayout(w, h);
    if (document.documentElement.classList.contains("ml-tv")) { // TV: keep the can inside the 5% safe area
      var m = Math.min(w, h) * 0.05;
      L.can.x = Math.max(L.can.x, m + L.u * 0.4); L.can.y = Math.min(L.can.y, h - m);
    }
    // the pour button goes under the sill when there's room; on short sideways screens it moves to the empty wall
    // on the right, so it never covers the pots
    var pb = $("pour"), safe = document.documentElement.classList.contains("ml-tv") ? Math.min(w, h) * 0.05 : 0;
    var right = 0; L.spots.forEach(function (sp) { if (sp && sp.row === "sill") right = Math.max(right, sp.x + L.u * 0.55); });
    var free = w - right - safe, under = h - L.sillFront - safe;
    var side = !L.portrait && under < 76 && free >= 130;
    pb.classList.toggle("side", side);
    pb.style.width = side ? Math.min(240, free - 20) + "px" : "";
    // turning the phone keeps the can in hand (it glides to its new spot); otherwise it snaps home
    if (!can.held) { can.aim = null; can.home = true; can.x = can.tx = L.can.x; can.y = can.ty = L.can.y; can.tilt = can.ttilt = 0; }
    if (typeof snapTools === "function") snapTools();
  }
  window.addEventListener("resize", resize);
  window.addEventListener("resize", function () { setTimeout(placePanel, 0); });
  S.onArt = resize; // the painted background moves the sill once it loads

  function spotXY(spot) { return L.spots[spot]; }
  function plantById(id) { if (!world) return null; for (var i = 0; i < world.plants.length; i++) if (world.plants[i].id === id) return world.plants[i]; return null; }
  function sizeAt(spot) { return L.u * L.spots[spot].s; }

  // ---------- drawing ----------
  // The watering can: a chunky plastic can in warm yellow, so it reads as a thing you pick up.
  function paintCan(g, s) {
    var w = s * 0.46, h = s * 0.34;
    // spout, then the rose on its tip
    g.beginPath(); g.moveTo(w / 2 - 2, -h * 0.4); g.lineTo(w / 2 + s * 0.3, -h * 1.15); g.lineTo(w / 2 + s * 0.33, -h * 1.02); g.lineTo(w / 2 - 2, -h * 0.1); g.closePath();
    R.ink(g, INK.yellow, 0.95); R.ink(g, INK.pink, 0.45);
    g.beginPath(); g.ellipse(w / 2 + s * 0.33, -h * 1.12, s * 0.045, s * 0.065, 0.6, 0, 7); R.ink(g, INK.blue, 0.85);
    // handle
    g.beginPath(); g.arc(-w * 0.05, -h, h * 0.6, Math.PI, 0);
    R.inkStroke(g, INK.pink, Math.max(4, s * 0.06), 0.55); R.inkStroke(g, INK.yellow, Math.max(4, s * 0.06), 0.9);
    // body with a darker side and a rim
    g.beginPath(); g.moveTo(-w / 2, -h); g.lineTo(w / 2, -h); g.lineTo(w / 2 - w * 0.06, 0); g.lineTo(-w / 2 + w * 0.06, 0); g.closePath();
    R.ink(g, INK.yellow, 0.95); R.ink(g, INK.pink, 0.4);
    g.beginPath(); g.moveTo(-w / 2, -h); g.lineTo(-w * 0.18, -h); g.lineTo(-w * 0.22, 0); g.lineTo(-w / 2 + w * 0.06, 0); g.closePath();
    R.ink(g, INK.pink, 0.35);
    g.beginPath(); g.rect(-w / 2 - 1, -h - s * 0.02, w + 2, s * 0.04); R.ink(g, INK.pink, 0.6);
    // a water-drop label, because it was on sale
    g.beginPath(); var lx = w * 0.12, ly = -h * 0.5, d = h * 0.22;
    g.moveTo(lx, ly - d); g.quadraticCurveTo(lx + d * 0.9, ly + d * 0.1, lx, ly + d * 0.6); g.quadraticCurveTo(lx - d * 0.9, ly + d * 0.1, lx, ly - d); g.closePath();
    R.ink(g, INK.blue, 0.85);
  }
  function drawCan(x, y, tilt, s, t) {
    var w = s * 0.46, h = s * 0.34;
    // at home and a plant is thirsty: a little hop so you notice it
    var hop = 0;
    if (can.home && !can.held && !drag && anyThirsty && !reduceMotion()) hop = Math.max(0, Math.sin(t * 5)) * (Math.sin(t * 0.9) > 0.6 ? s * 0.05 : 0);
    cutout(function (g, cx, cy) {
      g.translate(cx, cy); g.rotate(tilt); paintCan(g, s);
    }, x, y - hop, s * 1.6, s * 1, s * 0.6, Math.max(1.5, s * 0.025));
    return { tipX: x + Math.cos(tilt) * (w / 2 + s * 0.33) - Math.sin(tilt) * (-h * 1.12), tipY: y - hop + Math.sin(tilt) * (w / 2 + s * 0.33) + Math.cos(tilt) * (-h * 1.12) };
  }
  var anyThirsty = false;

  function drawBox(x, y, s, t) { // the delivery box (intro): a closed, taped cardboard box
    var w = s * 0.62, h = s * 0.5, wob = Math.sin(t * 3) * 0.02, lw = Math.max(1.5, s * 0.008);
    ctx.save(); ctx.translate(x, y); ctx.rotate(wob);
    // paper backing (the cut-out edge), then the cardboard
    ctx.beginPath(); ctx.rect(-w / 2 - 3, -h - 3, w + 6, h + 6); R.paper(ctx);
    ctx.beginPath(); ctx.rect(-w / 2, -h, w, h); R.ink(ctx, INK.yellow, 0.7); R.ink(ctx, INK.pink, 0.3);
    // the flaps meet in a seam across the top
    ctx.beginPath(); ctx.rect(-w / 2, -h, w, h * 0.16); R.ink(ctx, INK.pink, 0.18);
    ctx.beginPath(); ctx.moveTo(-w / 2, -h + h * 0.16); ctx.lineTo(w / 2, -h + h * 0.16); R.inkStroke(ctx, INK.blue, lw, 0.45);
    // packing tape down the middle: opaque (paper under it), a little darker than the box
    var tw = w * 0.16;
    ctx.beginPath(); ctx.rect(-tw / 2, -h, tw, h * 0.5); R.paper(ctx); R.ink(ctx, INK.yellow, 0.8); R.ink(ctx, INK.pink, 0.42);
    // FRAGILE label: cream sticker, sized to fit its text, bottom left
    var fs = Math.max(7, Math.round(s * 0.065));
    ctx.font = "800 " + fs + "px Rubik, sans-serif";
    var lab = "FRAGILE", tw2 = ctx.measureText(lab).width, padX = fs * 0.4;
    var lx = -w * 0.42, ly = -h * 0.36, lwid = Math.min(tw2 + padX * 2, w * 0.5), lh = fs * 1.5;
    ctx.beginPath(); ctx.rect(lx, ly, lwid, lh); R.paper(ctx); R.ink(ctx, INK.yellow, 0.18);
    R.inkStroke(ctx, INK.pink, lw, 0.85);
    ctx.save(); ctx.beginPath(); ctx.rect(lx, ly, lwid, lh); ctx.clip();
    ctx.fillStyle = INK.pink; ctx.globalAlpha = 0.95; ctx.textBaseline = "middle";
    var sc = Math.min(1, (lwid - padX * 2) / tw2);
    ctx.translate(lx + padX, ly + lh / 2); ctx.scale(sc, 1); ctx.fillText(lab, 0, fs * 0.05);
    ctx.restore();
    // "this side up": two printed arrows, bottom right
    var ax = w * 0.22, ay = -h * 0.12, aw = w * 0.07, ah = h * 0.26;
    ctx.beginPath();
    for (var k = 0; k < 2; k++) {
      var cx = ax + k * aw * 1.4;
      ctx.moveTo(cx - aw * 0.18, ay); ctx.lineTo(cx - aw * 0.18, ay - ah * 0.6); ctx.lineTo(cx - aw * 0.5, ay - ah * 0.6);
      ctx.lineTo(cx, ay - ah); ctx.lineTo(cx + aw * 0.5, ay - ah * 0.6); ctx.lineTo(cx + aw * 0.18, ay - ah * 0.6); ctx.lineTo(cx + aw * 0.18, ay); ctx.closePath();
    }
    R.ink(ctx, INK.blue, 0.75);
    ctx.globalAlpha = 1;
    ctx.beginPath(); ctx.rect(-w / 2, -h, w, h); R.inkStroke(ctx, INK.blue, lw, 0.7);
    ctx.restore();
  }

  function drawNote(x, y, s, t, seed) { // sticky note: the plant has something to say
    var w = s * 0.2;
    ctx.save(); ctx.translate(x, y + Math.sin(t * 2 + seed) * 2); ctx.rotate(-0.12 + (seed % 5) * 0.05);
    ctx.beginPath(); ctx.rect(-w / 2 + 2, -w + 3, w, w); R.ink(ctx, INK.blue, 0.3);
    ctx.beginPath(); ctx.rect(-w / 2, -w, w, w); R.paper(ctx); R.ink(ctx, INK.yellow, 0.95);
    ctx.beginPath(); ctx.rect(-w / 2, -w, w, w * 0.18); R.ink(ctx, INK.pink, 0.25);
    ctx.beginPath();
    for (var i = 0; i < 3; i++) { ctx.moveTo(-w * 0.32, -w * (0.62 - i * 0.18)); ctx.lineTo(w * (0.3 - i * 0.12), -w * (0.62 - i * 0.18)); }
    R.inkStroke(ctx, INK.blue, Math.max(1, w * 0.06), 0.7);
    ctx.restore();
  }


  // ---------- speech bubbles: now and then a plant says something out loud ----------
  // One bubble at a time, short lines only, never while you're holding a tool or reading a sheet. Swears show as
  // grawlix unless salty plants is on, which also makes them chattier and lets feuding neighbors argue.
  var bubble = null, bubbleQ = [], nextBubbleAt = performance.now() + 9000;
  function bubbleQuiet() { return !started || !world || !world.flags.intro || can.held || heldTool || drag || moveMode || openSheet() || !$("toast").hidden; }
  function shortOnes(arr, Pl) { return (arr || []).map(function (x) { return W.fill(x, Pl); }).filter(function (x) { return x.replace(/\[|\]/g, "").length <= 72; }); }
  function sayBubble(Pl, text) { bubbleQ.push({ id: Pl.id, text: W.salt(text) }); }
  function pickBubble(now) {
    var ps = world.plants.filter(function (p) { return !p.jar && !p.boxed; });
    if (!ps.length) return;
    var salty = W.salty();
    // feuding neighbors argue (salty only, sometimes)
    if (salty && Math.random() < 0.4) {
      var pairs = [];
      ps.forEach(function (Pl) { Week.social(world, Pl, L).hates.forEach(function (o) { pairs.push([Pl, o]); }); });
      if (pairs.length) {
        var pr = pairs[Math.floor(Math.random() * pairs.length)], ln = W.pick(W.ARGUE);
        sayBubble(pr[0], ln[0].replace(/\{b\}/g, pr[1].name)); sayBubble(pr[1], ln[1].replace(/\{b\}/g, pr[0].name));
        return;
      }
    }
    // otherwise someone with a reason to talk, or anyone
    var withNeed = ps.filter(function (Pl) { var st = Sim.stateOf(Pl, now); return st === "dry" || st === "wet" || (Pl.species !== "starter" && !P.lightOK(Pl.species, S.SPOT_LIGHT[Pl.spot])); });
    var Pl = withNeed.length && Math.random() < 0.6 ? withNeed[Math.floor(Math.random() * withNeed.length)] : ps[Math.floor(Math.random() * ps.length)];
    var st = Sim.stateOf(Pl, now), LN = W.LINES[Pl.species], key = st && LN[st] ? st : (Pl.species !== "starter" && !P.lightOK(Pl.species, S.SPOT_LIGHT[Pl.spot]) && LN.light ? "light" : "happy");
    var pool = shortOnes(LN[key], Pl);
    if (key === "happy" && !salty && W.CENSORED[Pl.species] && Math.random() < 0.2) pool = shortOnes(W.CENSORED[Pl.species], Pl);
    if (!pool.length) pool = shortOnes(LN.happy, Pl);
    if (pool.length) sayBubble(Pl, W.pick(pool));
  }
  function updateBubbles(now) {
    var t = performance.now();
    if (bubble && t - bubble.t0 > bubble.typing + bubble.life) bubble = null;
    if (bubbleQuiet()) { if (bubble && (heldTool || can.held || drag || openSheet())) bubble = null; return; }
    if (!bubble && bubbleQ.length) { var b = bubbleQ.shift(); if (plantById(b.id)) bubble = { id: b.id, text: b.text, t0: t, typing: 1100 + Math.min(700, b.text.length * 10), life: Math.min(14000, 5200 + b.text.length * 90) }; return; }
    if (!bubble && t > nextBubbleAt) {
      pickBubble(now);
      nextBubbleAt = t + (W.salty() ? 18000 + Math.random() * 15000 : 32000 + Math.random() * 28000);
    }
  }
  function drawBubble(t) {
    if (!bubble) return;
    var Pl = plantById(bubble.id); if (!Pl) { bubble = null; return; }
    var q = spotXY(Pl.spot), s = sizeAt(Pl.spot);
    // first a "typing…" bubble with three dots, like a messaging app, then the line itself
    var all = (performance.now() - bubble.t0) / 1000, typing = all < bubble.typing / 1000;
    var age = typing ? all : all - bubble.typing / 1000, left = typing ? 9 : (bubble.life / 1000) - age;
    var a = typing ? Math.min(1, age / 0.18) : Math.max(0, Math.min(1, left / 0.3));
    var tv = document.documentElement.classList.contains("ml-tv"), big = tv || document.documentElement.classList.contains("ml-text-large");
    var fs = tv ? Math.max(L.H / 30, 16) : Math.max(12, Math.min(big ? 21 : 17, L.u * (big ? 0.15 : 0.12))), pad = fs * 0.55, maxW = Math.min(L.W * 0.62, fs * 17);
    var edge = tv ? L.W * 0.05 : 8;
    ctx.font = "600 " + fs + "px Rubik, sans-serif";
    var words = bubble.text.split(" "), lines = [], cur = "";
    words.forEach(function (w) { var tr = cur ? cur + " " + w : w; if (ctx.measureText(tr).width > maxW - pad * 2 && cur) { lines.push(cur); cur = w; } else cur = tr; });
    if (cur) lines.push(cur);
    var bw = Math.max.apply(null, lines.map(function (l) { return ctx.measureText(l).width; })) + pad * 2, lh = fs * 1.25, bh = lines.length * lh + pad * 1.4;
    if (typing) { lines = []; bw = fs * 3.4; bh = fs * 1.9; }
    var nChips = needsOf(Pl, clock()).length, top = (Pl._top || q.y - s) - (nChips ? Math.max(13, s * 0.12) * 2.3 : 0) - s * 0.06;
    var tipX = q.x, tipY = top, bx = Math.max(edge, Math.min(L.W - bw - edge, tipX - bw * 0.35)), by = Math.max(tv ? Math.max(56, L.H * 0.05) : 56, tipY - bh - fs * 0.7);
    // stay clear of the top-right buttons: slide left of them, or drop below them if there's no room
    var hud = [$("nextb"), $("menub")].filter(function (e) { return e && e.offsetParent; }).map(function (e) { return e.getBoundingClientRect(); });
    if (hud.length) {
      var hl = Math.min.apply(null, hud.map(function (r) { return r.left; })), hb = Math.max.apply(null, hud.map(function (r) { return r.bottom; })) + 8;
      if (by < hb && bx + bw > hl - 6) { if (hl - bw - 10 >= edge) bx = hl - bw - 10; else by = hb; }
    }
    if (by + bh > tipY - 4) tipY = by + bh + fs * 0.7;
    var pop = age < 0.2 && !reduceMotion() ? 0.9 + Math.min(1, age / 0.2) * 0.1 : 1;
    ctx.save(); ctx.globalAlpha = a;
    ctx.translate(tipX, tipY); ctx.scale(pop, pop); ctx.translate(-tipX, -tipY);
    ctx.fillStyle = "#000"; ctx.fillRect(bx + 4, by + 4, bw, bh);
    ctx.beginPath(); ctx.moveTo(Math.max(bx + 10, Math.min(bx + bw - 24, tipX - fs * 0.5)), by + bh - 1); ctx.lineTo(tipX, tipY); ctx.lineTo(Math.max(bx + 24, Math.min(bx + bw - 10, tipX + fs * 0.5)), by + bh - 1); ctx.closePath();
    ctx.fillStyle = "#FAF7F0"; ctx.fill(); ctx.lineWidth = 2.5; ctx.strokeStyle = "#000"; ctx.stroke();
    ctx.fillStyle = "#FAF7F0"; ctx.fillRect(bx, by, bw, bh); ctx.lineWidth = 3; ctx.strokeRect(bx, by, bw, bh);
    ctx.fillStyle = "#1E2328"; ctx.textBaseline = "top"; ctx.textAlign = "left";
    lines.forEach(function (l, i) { ctx.fillText(l, bx + pad, by + pad * 0.7 + i * lh); });
    if (typing) for (var d = 0; d < 3; d++) { // the dots take turns bobbing (or just pulse, with reduced motion)
      var ph = all * 6 - d * 0.9, bob = reduceMotion() ? 0 : Math.max(0, Math.sin(ph)) * fs * 0.22;
      ctx.globalAlpha = a * (0.45 + 0.55 * Math.max(0, Math.sin(ph)));
      ctx.beginPath(); ctx.arc(bx + bw / 2 + (d - 1) * fs * 0.75, by + bh / 2 + fs * 0.05 - bob, fs * 0.2, 0, 7); ctx.fill();
    }
    ctx.restore();
    bubble.box = { x: bx, y: by, w: bw, h: bh };
  }

  // ---------- needs, shown on the sill ----------
  // A little row of chips above a plant says what it needs, using the same picture as the tool for the job:
  // a drop (the can), pruners, a trowel. Plus a sun for wrong light, a turn arrow for a lean, a crossed-out drop
  // for soggy (stop watering). No need to open the plant to know.
  function needsOf(Pl, now) {
    if (Pl.boxed) return [];
    if (Pl.jar) return Pl.rooted >= 1 ? ["trowel"] : [];
    var out = [], st = Sim.stateOf(Pl, now);
    if (st === "dry") out.push("water");
    else if (st === "wet") out.push("soggy");
    if (Pl.species !== "starter" && !P.lightOK(Pl.species, S.SPOT_LIGHT[Pl.spot])) out.push("light");
    if (Sim.isRootbound(Pl)) out.push("trowel");
    if (Sim.canTrim(Pl)) out.push("pruners");
    if (Pl.species !== "starter" && Math.abs(Pl.lean || 0) > 0.7) out.push("turn");
    return out.slice(0, 3);
  }
  function drawNeeds(cx, y, s, needs, t, seed) {
    var r = Math.max(13, s * 0.12), gap = r * 2.25, x0 = cx - (needs.length - 1) * gap / 2;
    var bob = reduceMotion() ? 0 : Math.sin(t * 2.2 + seed) * r * 0.12;
    needs.forEach(function (k, i) {
      var x = x0 + i * gap, yy = y - r + bob;
      ctx.beginPath(); ctx.arc(x + 2, yy + 2, r, 0, 7); R.ink(ctx, INK.blue, 0.35);
      ctx.beginPath(); ctx.arc(x, yy, r, 0, 7); R.paper(ctx);
      R.ink(ctx, k === "soggy" || k === "water" ? INK.blue : k === "light" ? INK.yellow : k === "turn" ? INK.green : INK.pink, k === "light" ? 0.35 : 0.14);
      R.inkStroke(ctx, INK.blue, Math.max(1.6, r * 0.12), 0.9);
      ctx.save(); ctx.translate(x, yy);
      needIcon(k, r * 0.66);
      ctx.restore();
    });
    return x0 + (needs.length - 1) * gap + r;
  }
  function needIcon(k, a) {
    var lw = Math.max(1.4, a * 0.2);
    if (k === "water" || k === "soggy") {
      ctx.beginPath(); ctx.moveTo(0, -a); ctx.quadraticCurveTo(a * 0.85, a * 0.05, 0, a * 0.75); ctx.quadraticCurveTo(-a * 0.85, a * 0.05, 0, -a); ctx.closePath();
      R.ink(ctx, INK.blue, 0.85);
      if (k === "soggy") { ctx.beginPath(); ctx.moveTo(-a * 0.9, -a * 0.9); ctx.lineTo(a * 0.9, a * 0.9); R.inkStroke(ctx, INK.pink, lw * 1.3, 0.95); }
    } else if (k === "light") {
      ctx.beginPath(); ctx.arc(0, 0, a * 0.42, 0, 7); R.ink(ctx, INK.yellow, 0.95); R.ink(ctx, INK.pink, 0.35);
      ctx.beginPath(); for (var i = 0; i < 8; i++) { var an = i / 8 * Math.PI * 2; ctx.moveTo(Math.cos(an) * a * 0.62, Math.sin(an) * a * 0.62); ctx.lineTo(Math.cos(an) * a * 0.95, Math.sin(an) * a * 0.95); }
      R.inkStroke(ctx, INK.pink, lw, 0.8);
    } else if (k === "pruners") { // simple scissors: two crossed blades and two ring handles
      ctx.beginPath(); ctx.moveTo(-a * 0.45, a * 0.25); ctx.lineTo(a * 0.75, -a * 0.8); ctx.moveTo(a * 0.45, a * 0.25); ctx.lineTo(-a * 0.75, -a * 0.8);
      R.inkStroke(ctx, INK.blue, lw * 1.2, 0.95);
      ctx.beginPath(); ctx.arc(-a * 0.5, a * 0.55, a * 0.3, 0, 7); ctx.moveTo(a * 0.8, a * 0.55); ctx.arc(a * 0.5, a * 0.55, a * 0.3, 0, 7);
      R.inkStroke(ctx, INK.pink, lw * 1.1, 0.95);
    } else if (k === "trowel") { // simple trowel: pointed blade, short handle
      ctx.rotate(0.6);
      ctx.beginPath(); ctx.moveTo(-a * 0.42, -a * 0.1); ctx.lineTo(a * 0.42, -a * 0.1); ctx.quadraticCurveTo(a * 0.42, -a * 0.65, 0, -a * 1.0); ctx.quadraticCurveTo(-a * 0.42, -a * 0.65, -a * 0.42, -a * 0.1); ctx.closePath();
      R.ink(ctx, INK.blue, 0.85);
      ctx.beginPath(); ctx.rect(-a * 0.14, -a * 0.1, a * 0.28, a * 0.95); R.ink(ctx, INK.yellow, 0.95); R.ink(ctx, INK.pink, 0.5);
    } else if (k === "turn") {
      ctx.beginPath(); ctx.arc(0, 0, a * 0.6, -Math.PI * 0.9, Math.PI * 0.45); R.inkStroke(ctx, INK.green, lw * 1.2, 0.95);
      var ex = Math.cos(Math.PI * 0.45) * a * 0.6, ey = Math.sin(Math.PI * 0.45) * a * 0.6;
      ctx.beginPath(); ctx.moveTo(ex - a * 0.4, ey + a * 0.05); ctx.lineTo(ex + a * 0.05, ey + a * 0.35); ctx.lineTo(ex + a * 0.1, ey - a * 0.15); ctx.closePath(); R.ink(ctx, INK.green, 0.95);
    }
  }

  function hasNote(Pl, now) {
    if (Pl.boxed) return true;
    if (Pl.jar) return Pl.rooted >= 1 && Pl.heard !== "rooted";
    var st = Sim.stateOf(Pl, now);
    var key = st || (Sim.isRootbound(Pl) ? "rootbound" : (Pl.newLeaf ? "newleaf" : null));
    if (!key && mode === "week") { var soc = Week.social(world, Pl, L); if (soc.hates.length) key = "feud:" + soc.hates[0].id; }
    return key != null && Pl.heard !== key;
  }

  function drawPlantAt(Pl, x, y, s, t, now) {
    Pl.state = Sim.stateOf(Pl, now);
    Pl.rootbound = Sim.isRootbound(Pl);
    Pl.hanging = Pl.spot === 8;
    if (Pl.boxed) { drawBox(x, y, s, t); Pl._box = { x: x - s * 0.35, y: y - s * 0.6, w: s * 0.7, h: s * 0.6 }; Pl._top = y - s * 0.6; return; }
    if (!S.look.halo) { P.draw(ctx, Pl, x, y, s, t, { night: night }); return; }
    drawCutout(Pl, x, y, s, t);
  }

  // Paper cut-out: print the plant on its own sheet, then lay it on the scene with a paper edge and a small shadow,
  // so it reads as foreground against the window.
  var cut = { a: document.createElement("canvas"), p: document.createElement("canvas"), b: document.createElement("canvas") };
  function tinted(dst, src, color, w, h) {
    var g = dst.getContext("2d");
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.globalCompositeOperation = "source-over"; g.clearRect(0, 0, w, h);
    g.drawImage(src, 0, 0);
    g.globalCompositeOperation = "source-in"; g.fillStyle = color; g.fillRect(0, 0, w, h);
    g.globalCompositeOperation = "source-over";
  }
  // Lay any drawing on the scene as a paper cut-out. paint(g, cx, cy) draws into an offscreen box ow wide,
  // with the anchor (cx, cy) "up" from its top. Returns the box's offset on screen.
  function cutout(paint, x, y, ow, up, down, r) {
    var oh = up + down, pw = Math.ceil(ow * dpr), ph = Math.ceil(oh * dpr);
    ["a", "p", "b"].forEach(function (k) { if (cut[k].width < pw || cut[k].height < ph) { cut[k].width = Math.max(cut[k].width, pw); cut[k].height = Math.max(cut[k].height, ph); } });
    var W2 = cut.a.width, H2 = cut.a.height;
    var g = cut.a.getContext("2d");
    g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, W2, H2);
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    paint(g, ow / 2, up);
    tinted(cut.p, cut.a, INK.paper, W2, H2);
    tinted(cut.b, cut.a, INK.blue, W2, H2);
    var ox = x - ow / 2, oy = y - up;
    ctx.save();
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.globalCompositeOperation = "multiply"; ctx.globalAlpha = 0.22;
    ctx.drawImage(cut.b, 0, 0, W2, H2, ox + r * 2.2, oy + r * 1.6, W2 / dpr, H2 / dpr);
    ctx.globalCompositeOperation = "source-over"; ctx.globalAlpha = 1;
    for (var i = 0; i < 8; i++) {
      var a = i / 8 * Math.PI * 2;
      ctx.drawImage(cut.p, 0, 0, W2, H2, ox + Math.cos(a) * r, oy + Math.sin(a) * r, W2 / dpr, H2 / dpr);
    }
    ctx.drawImage(cut.a, 0, 0, W2, H2, ox, oy, W2 / dpr, H2 / dpr);
    ctx.restore();
    return { x: ox, y: oy };
  }
  function drawCutout(Pl, x, y, s, t) {
    var o = cutout(function (g, cx, cy) { P.draw(g, Pl, cx, cy, s, t, { night: night, cutout: true }); },
      x, y, s * 3.2, s * 2.9, s * 1.2, Math.max(1.5, s * 0.022));
    if (Pl._box) { Pl._box.x += o.x; Pl._box.y += o.y; Pl._top += o.y; }
  }

  function render(t, now) {
    var bg = S.background(L, phase, dpr);
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.drawImage(bg, 0, 0);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    S.sunPatch(ctx, L, phase);
    if (!world) { R.grainOver(ctx, L.W, L.H); return; }
    if (world.unlocked.shelf) S.drawShelf(ctx, L);
    var sway8 = Math.sin(t * 0.6) * L.u * 0.02;
    if (world.unlocked.hook) S.drawHook(ctx, L, sway8);
    drawDecor(t);

    // free spots while moving a plant (dragging it, or the panel's Move button): an empty dashed pot and an
    // arrow, nothing that looks like a plant. The spot picked with keys or a controller (or under a drag) is pink.
    if (drag && drag.kind === "plant" && drag.moved) {
      Sim.spotsOpen(world).forEach(function (sp) { var P0 = plantById(drag.id); if (!P0 || sp !== P0.spot) spotMarker(sp, sp === drag.target, t); });
    }
    if (moveMode) {
      var Pm = plantById(moveMode.id);
      Sim.spotsOpen(world).forEach(function (sp) { if (!Pm || sp !== Pm.spot) spotMarker(sp, navMode() && sp === moveMode.target, t); });
    }

    // draw back rows first
    var order = world.plants.slice().sort(function (a, b) { return rowZ(a.spot) - rowZ(b.spot); });
    order.forEach(function (Pl) {
      if (drag && drag.kind === "plant" && drag.id === Pl.id && drag.moved) return;
      var q = spotXY(Pl.spot), s = sizeAt(Pl.spot);
      var x = q.x + (Pl.spot === 8 ? sway8 : 0);
      var lift = 0;
      var pressed = drag && drag.kind === "plant" && !drag.moved && drag.id === Pl.id && !Pl.boxed && performance.now() - drag.t0 > 140;
      if (pressed) { // pressed and held: it lifts a little, so you can tell it can be picked up and dragged
        lift = s * Math.min(0.07, (performance.now() - drag.t0 - 140) / 1500);
        ctx.beginPath(); ctx.ellipse(x, q.y - 1, s * 0.3, s * 0.06, 0, 0, 7); R.ink(ctx, INK.blue, 0.3);
      }
      if (moveMode && moveMode.id === Pl.id) { // picked up: it lifts a little off its spot, with a shadow under it
        lift = s * (0.07 + (reduceMotion() ? 0 : Math.sin(t * 3) * 0.015));
        ctx.beginPath(); ctx.ellipse(x, q.y - 1, s * 0.3, s * 0.06, 0, 0, 7); R.ink(ctx, INK.blue, 0.3);
      }
      if (can.held && Pl.id === can.target && !(navMode() && Pl.id === selected)) {
        ctx.beginPath(); ctx.ellipse(x, q.y - 2, s * 0.36, s * 0.07, 0, 0, 7); R.tone(ctx, INK.blue, 0.7, 4, 1);
      }
      if (Pl.id === selected) {
        ctx.beginPath(); ctx.ellipse(x, q.y - 2, s * 0.36, s * 0.07, 0, 0, 7);
        R.tone(ctx, INK.pink, 0.6, 4, 1);
      }
      if (Pl._popT && t - Pl._popT < 0.55 && t >= Pl._popT) lift += s * 0.16 * Math.sin((t - Pl._popT) / 0.55 * Math.PI);
      if (heldTool && toolCanUse(heldTool, Pl)) { ctx.beginPath(); ctx.ellipse(x, q.y - 2, s * 0.36, s * 0.07, 0, 0, 7); R.tone(ctx, INK.yellow, 0.95, 4, 1); }
      drawPlantAt(Pl, x, q.y - lift, s, t, now);
      if (mode === "long" && world.daily && world.daily.seen && !world.daily.solved && !Daily.off(world.daily) && !Pl.boxed) moodBadge(x - s * 0.3, q.y - s * 0.05, s, !moodCache[Pl.id], t);
      var needs = needsOf(Pl, now), nr = needs.length ? drawNeeds(x, (Pl._top || q.y - s) - s * 0.02, s, needs, t, Pl.seed) : null;
      if (hasNote(Pl, now)) drawNote(nr ? Math.max(x + s * 0.28, nr + s * 0.13) : x + s * 0.28, (Pl._top || q.y - s) + s * 0.05, s, t, Pl.seed);
    });
    if (drag && drag.kind === "plant" && drag.moved) {
      var Pd = plantById(drag.id);
      if (Pd) drawPlantAt(Pd, drag.x, drag.y + sizeAt(Pd.spot) * 0.3, L.u, t, now);
    }

    drawSwapBadges();

    // effects (falling drops, leaves, sparkles)
    fx = fx.filter(function (f) { return t - f.t0 < f.life; });
    fx.forEach(function (f) {
      var k = (t - f.t0) / f.life;
      if (f.kind === "drop") {
        ctx.beginPath(); ctx.ellipse(f.x + f.vx * k, f.y + f.dist * k * k, 2.2, 3.4, 0, 0, 7); R.ink(ctx, INK.blue, 0.8 * (1 - k * 0.5));
      } else if (f.kind === "leaf") {
        if (k < 0) return;
        var lx = f.x + Math.sin(k * 7) * f.sway, ly = f.y + (f.to - f.y) * Math.min(1, k * 1.15);
        ctx.save(); ctx.translate(lx, ly); ctx.rotate(Math.sin(k * 6) * 0.9);
        ctx.beginPath(); ctx.ellipse(0, 0, L.u * 0.05, L.u * 0.022, 0, 0, 7); R.ink(ctx, INK.yellow, 0.85 * (1 - Math.max(0, k - 0.8) * 5)); R.ink(ctx, INK.pink, 0.3 * (1 - k));
        ctx.restore();
      } else if (f.kind === "sprig") {
        if (k < 0) return;
        var sx = f.x + (f.x2 - f.x) * k, sy = f.y + (f.y2 - f.y) * k - Math.sin(k * Math.PI) * L.u * 0.5;
        ctx.save(); ctx.translate(sx, sy); ctx.rotate(k * 4);
        ctx.beginPath(); ctx.moveTo(0, L.u * 0.06); ctx.lineTo(0, -L.u * 0.04); R.inkStroke(ctx, INK.green, Math.max(1.5, L.u * 0.015), 0.9);
        ctx.beginPath(); ctx.ellipse(L.u * 0.025, -L.u * 0.04, L.u * 0.035, L.u * 0.018, -0.5, 0, 7); R.ink(ctx, INK.green, 0.85);
        ctx.restore();
      } else if (f.kind === "dirt") {
        if (k < 0) return;
        var tt = k * f.life;
        ctx.beginPath(); ctx.arc(f.x + f.vx * tt, f.y + f.vy * tt + 0.5 * f.g * tt * tt, Math.max(1.5, L.u * 0.012), 0, 7);
        R.ink(ctx, INK.pink, 0.6 * (1 - k)); R.ink(ctx, INK.blue, 0.5 * (1 - k));
      } else if (f.kind === "burst") {
        for (var i = 0; i < 8; i++) {
          var a = i / 8 * Math.PI * 2;
          ctx.beginPath(); ctx.arc(f.x + Math.cos(a) * f.r * k, f.y + Math.sin(a) * f.r * k, 3 * (1 - k) + 1, 0, 7);
          R.ink(ctx, i % 2 ? INK.yellow : INK.pink, 0.9 * (1 - k));
        }
      }
    });

    // watering can
    var cs = L.u;
    if (can.home && !can.held) { can.tx = L.can.x; can.ty = L.can.y; can.ttilt = 0; }
    if (can.aim) { var pose = pourPose(plantById(can.aim)); if (pose) { can.tx = pose.x; can.ty = pose.y; can.ttilt = POUR_TILT; } }
    else if (can.held && can.target) { // aimed: hovering over the pot, ready
      var pose2 = pourPose(plantById(can.target));
      if (pose2) { can.tx = pose2.x; can.ty = pose2.y - L.u * 0.1; can.ttilt = 0.12; } else can.target = null;
    }
    syncPour();
    var kk = Math.min(1, (lastDt || 0.016) * 14);
    can.x += (can.tx - can.x) * kk; can.y += (can.ty - can.y) * kk; can.tilt += (can.ttilt - can.tilt) * kk;
    if (selected === "can" && navMode()) { // keyboard/controller focus on the can
      ctx.beginPath(); ctx.ellipse(can.x + cs * 0.05, can.y - 2, cs * 0.4, cs * 0.08, 0, 0, 7); R.tone(ctx, INK.pink, 0.7, 4, 1);
    }
    if (can.held && !can.aim) { // where it came from, so it's clear it can go back
      ctx.beginPath(); ctx.ellipse(L.can.x, L.can.y - 2, cs * 0.3, cs * 0.06, 0, 0, 7); R.ink(ctx, INK.blue, 0.18);
    }
    anyThirsty = world.plants.some(function (Pl) { return Pl.state === "dry"; });
    var tip = drawCan(can.x, can.y, can.tilt, cs, t);
    if (can.pouring) {
      var Pp = plantById(can.pouring);
      if (Pp) {
        // water falls from the spout's rose straight down onto the soil, in a few thin streams
        var soilY = soilOf(Pp).y;
        if (soilY > tip.tipY) {
          ctx.beginPath();
          for (var si = -1; si <= 1; si++) {
            var wob = Math.sin(t * 20 + si * 2) * cs * 0.006;
            ctx.moveTo(tip.tipX + si * cs * 0.018, tip.tipY + cs * 0.03);
            ctx.lineTo(tip.tipX + si * cs * 0.035 + wob, soilY);
          }
          R.inkStroke(ctx, INK.blue, Math.max(1.5, cs * 0.014), 0.6);
          if (Math.random() < 0.5) fx.push({ kind: "drop", x: tip.tipX + (Math.random() - 0.5) * cs * 0.12, y: soilY - cs * 0.03, vx: (Math.random() - 0.5) * 20, dist: cs * 0.04, t0: t, life: 0.3 });
        }
      }
    }

    drawTools(t);
    drawBubble(t);

    // night: the room dims a little; the print stays readable
    if (phase === "night") { R.rect(ctx, 0, 0, L.W, L.H); R.ink(ctx, INK.blue, 0.12); }
    R.grainOver(ctx, L.W, L.H);
  }
  function spotMarker(sp, hot, t) {
    var q = spotXY(sp), s = L.u * q.s, ink = hot ? INK.pink : INK.blue, a = hot ? 0.95 : 0.7;
    if (Sim.at(world, sp)) { swapBadge(q, s, hot, ink, a); return; }
    var w = s * 0.44, h = s * 0.34, y = q.y, lw = Math.max(2.5, s * 0.024);
    ctx.save();
    ctx.setLineDash([s * 0.05, s * 0.035]);
    ctx.beginPath(); // an empty pot, outlined
    ctx.moveTo(q.x - w / 2, y - h); ctx.lineTo(q.x + w / 2, y - h); ctx.lineTo(q.x + w * 0.38, y); ctx.lineTo(q.x - w * 0.38, y); ctx.closePath();
    R.paper(ctx, 0.85); R.ink(ctx, ink, hot ? 0.25 : 0.15);
    R.inkStroke(ctx, ink, lw, 0.95);
    ctx.restore();
    var bob = reduceMotion() ? 0 : Math.sin(t * 4 + sp) * s * 0.03, ay = y - h - s * 0.1 + bob, aw = s * (hot ? 0.2 : 0.16);
    ctx.beginPath(); // a down arrow over it
    ctx.moveTo(q.x - aw * 0.3, ay - aw * 1.3); ctx.lineTo(q.x + aw * 0.3, ay - aw * 1.3); ctx.lineTo(q.x + aw * 0.3, ay - aw * 0.6);
    ctx.lineTo(q.x + aw * 0.7, ay - aw * 0.6); ctx.lineTo(q.x, ay); ctx.lineTo(q.x - aw * 0.7, ay - aw * 0.6); ctx.lineTo(q.x - aw * 0.3, ay - aw * 0.6); ctx.closePath();
    R.paper(ctx); R.ink(ctx, ink, 0.9);
  }
  // a taken spot: moving there swaps the two plants. A round badge with two arrows, at the pot.
  var swapLater = [];
  function swapBadge(q, s, hot, ink, a) { swapLater.push([q, s, hot, ink, a]); }
  function drawSwapBadges() {
    swapLater.forEach(function (b) {
      var q = b[0], s = b[1], r = s * (b[2] ? 0.12 : 0.095), x = q.x, y = q.y - s * 0.12;
      ctx.beginPath(); ctx.arc(x, y, r, 0, 7); R.paper(ctx); R.inkStroke(ctx, b[3], Math.max(2, s * 0.016), b[4]);
      ctx.beginPath(); // upper arrow pointing right, lower arrow pointing left
      ctx.moveTo(x - r * 0.5, y - r * 0.25); ctx.lineTo(x + r * 0.5, y - r * 0.25);
      ctx.moveTo(x + r * 0.5, y + r * 0.25); ctx.lineTo(x - r * 0.5, y + r * 0.25);
      ctx.moveTo(x + r * 0.25, y - r * 0.5); ctx.lineTo(x + r * 0.5, y - r * 0.25); ctx.lineTo(x + r * 0.25, y);
      ctx.moveTo(x - r * 0.25, y); ctx.lineTo(x - r * 0.5, y + r * 0.25); ctx.lineTo(x - r * 0.25, y + r * 0.5);
      R.inkStroke(ctx, b[3], Math.max(1.5, s * 0.014), b[4]);
    });
    swapLater.length = 0;
  }
  // today's-puzzle mood: a small face by the pot. Green smile when happy, pink frown when not.
  function moodBadge(x, y, s, happy, t) {
    var r = Math.max(10, s * 0.1);
    ctx.beginPath(); ctx.arc(x, y, r, 0, 7); R.paper(ctx); R.ink(ctx, happy ? INK.green : INK.pink, 0.85);
    R.inkStroke(ctx, INK.blue, Math.max(1.2, r * 0.14), 0.8);
    ctx.beginPath(); ctx.arc(x - r * 0.35, y - r * 0.2, r * 0.11, 0, 7); ctx.arc(x + r * 0.35, y - r * 0.2, r * 0.11, 0, 7); R.ink(ctx, INK.blue, 0.95);
    ctx.beginPath();
    if (happy) ctx.arc(x, y + r * 0.05, r * 0.42, 0.15 * Math.PI, 0.85 * Math.PI);
    else ctx.arc(x, y + r * 0.62, r * 0.38, 1.15 * Math.PI, 1.85 * Math.PI);
    R.inkStroke(ctx, INK.blue, Math.max(1.2, r * 0.14), 0.95);
  }
  function rowZ(spot) { return spot === 8 ? 0 : spot >= 6 ? 1 : (L.portrait && (spot === 0 || spot === 5)) ? 3 : 2; }

  // ---------- main loop ----------
  var events = [];
  function frame(ts) {
    update(ts);
    requestAnimationFrame(frame);
  }
  function update(ts) {
    var t = ts / 1000;
    var now = clock();
    input.update();
    pollCodePad();
    syncMenuRoot();
    if (world && started) pollInput();
    else if (input.pressed("help") && menuRootEl && menuRootEl.id === "title") openHelp();   // help and mute work on the title too
    else if (input.pressed("mute")) toggleSound();
    if (world && started) updateBubbles(clock());
    if (world && started) {
      var dt = lastTick ? (now - lastTick) / HOUR : 0;
      lastTick = now;
      if (mode === "long" && dt > 0 && dt < 0.5) {
        events.length = 0;
        Sim.tick(world, dt, now, events);
        handleLiveEvents(events);
      }
      // pouring
      if (can.pouring) {
        var Pp = plantById(can.pouring);
        if (Pp) {
          var r = Sim.water(world, Pp, (lastFrame ? Math.max(0, Math.min(0.1, t - lastFrame)) : 0) * 0.42, now);
          Snd.pourLevel(Math.min(1, Pp.m));
          if (r && r.revived) { onRevived(Pp); }
          if (r && r.soggy) { onSoggy(Pp); }
          if (panelFor === Pp.id) refreshPanel();
        }
      }
      if (performance.now() - lastSave > 30000) save();
      if (performance.now() - lastHud > 700) { lastHud = performance.now(); checkGoals(); syncHud(now); if (mode === "long") refreshMoods(now); }
    }
    var d = new Date();
    var ph = mode === "week" ? run.phase : S.phase(d);
    if (ph !== phase) { phase = ph; S.dirty = true; }
    night = mode === "week" ? run.phase === "night" : (d.getHours() >= 21 || d.getHours() < 6);
    lastDt = lastFrame ? Math.max(0, Math.min(0.1, t - lastFrame)) : 0.016;
    render(t, now);
    lastFrame = t;
  }

  function handleLiveEvents(evs) {
    evs.forEach(function (e) {
      var Pl = plantById(e.id); if (!Pl) return;
      if (e.type === "rooted") { toast("A cutting has roots now. Pot it with the trowel, or open its jar."); Snd.chime(); save(); }
      if (e.type === "leaf") { Pl.newLeaf = true; Pl.heard = null; world.records.leaves++; Snd.chime(); burstAt(Pl); save(); }
    });
  }

  function burstAt(Pl) {
    var q = spotXY(Pl.spot);
    fx.push({ kind: "burst", x: q.x, y: (Pl._top || q.y - L.u) + L.u * 0.1, r: L.u * 0.3, t0: performance.now() / 1000, life: 0.7 });
  }

  function onRevived(Pl) {
    var line = W.pick(W.LINES[Pl.species].revived);
    toast(Pl.name + ": “" + line + "”");
    Pl.heard = null;
    Snd.chime(); burstAt(Pl);
  }
  function onSoggy(Pl) {
    var line = W.say(Pl, "wet");
    toast(Pl.name + ": “" + line + "”", 5200);
    Snd.sad();
  }

  // ---------- input ----------
  function pos(e) { return { x: e.clientX, y: e.clientY }; }
  function hitPlant(x, y) {
    if (!world) return null;
    var best = null;
    world.plants.forEach(function (Pl) {
      var b = Pl._box; if (!b) return;
      if (x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h) {
        if (!best || rowZ(Pl.spot) >= rowZ(best.spot)) best = Pl;
      }
    });
    return best;
  }
  var POUR_TILT = 0.6;
  // Where the soil is (top of the pot, center).
  function soilOf(Pl) {
    var q = spotXY(Pl.spot);
    return { x: q.x, y: q.y - P.potDims(Pl.pot, sizeAt(Pl.spot)).h * 0.95 };
  }
  // Where the can sits to pour on Pl: tipped, with the rose right above the soil.
  function pourPose(Pl) {
    if (!Pl) return null;
    var s = L.u, w = s * 0.46, h = s * 0.34, a = w / 2 + s * 0.33, b = -h * 1.12;
    var c = Math.cos(POUR_TILT), n = Math.sin(POUR_TILT);
    var dx = c * a - n * b, dy = n * a + c * b;
    var soil = soilOf(Pl), gap = s * 0.32;
    // keep the whole can on screen (the hanging pot is near the top)
    return { x: Math.max(s * 0.45, soil.x - dx), y: Math.max(s * 0.55, soil.y - gap - dy) };
  }
  function canWater(Pl) { return Pl && !Pl.jar && !Pl.boxed; }
  function hitCan(x, y) {
    // while held, the can follows a mouse around, so only its empty spot on the floor counts as clicking it
    var hx = can.held ? L.can.x : can.x, hy = can.held ? L.can.y : can.y;
    var cx = hx + L.u * 0.05, cy = hy - L.u * 0.2;
    return Math.abs(x - cx) < L.u * 0.45 && Math.abs(y - cy) < L.u * 0.36;
  }
  function plantUnderCan(x, y) {
    // the spout is to the upper right of the grab point; water lands on the pot below it
    var sx = x + L.u * 0.25;
    var best = null, bd = 1e9;
    world.plants.forEach(function (Pl) {
      if (Pl.jar || Pl.boxed) return;
      var q = spotXY(Pl.spot), s = sizeAt(Pl.spot);
      var potTop = q.y - P.potDims(Pl.pot, s).h;
      var dx = Math.abs(sx - q.x), dy = potTop - y;
      if (dx < s * 0.4 && dy > -s * 0.2 && dy < s * 1.6) { if (dx < bd) { bd = dx; best = Pl; } }
    });
    return best;
  }
  function nearestSpot(x, y) {
    var best = null, bd = 1e9;
    Sim.spotsOpen(world).forEach(function (sp) {
      var q = spotXY(sp), d = Math.hypot(q.x - x, (q.y - L.u * 0.3) - y);
      if (d < bd) { bd = d; best = sp; }
    });
    return bd < L.u * 1.1 ? best : null;
  }

  function pickUpCan() {
    holsterTool();
    can.held = true; can.home = false; can.aim = null;
    can.tx = can.x + L.u * 0.15; can.ty = can.y - L.u * 0.35; can.ttilt = 0.12;
    closePanel(); Snd.tap();
    if (!world.flags.canTip2) { world.flags.canTip2 = 1; toast(navMode() ? "Got the can. Choose a plant, then hold confirm to pour. Back puts it down." : "Got the can. Tap a plant to aim, then hold the pour button. Tap empty space to put it down.", 6000); }
  }
  // ---- the pour button ----
  var pourBtn = $("pour"), pourHeld = false;
  function syncPour() {
    var show = started && can.held && !openSheet();
    if (pourBtn.hidden === show) pourBtn.hidden = !show;
    if (!show) { if (pourHeld) releasePour(); return; }
    var Pl = plantById(can.target);
    pourBtn.disabled = !Pl;
    var lab = !Pl ? "Tap a plant to aim" : (pourHeld || can.pouring === Pl.id) ? "Pouring on " + Pl.name + "…" : "Hold to pour on " + Pl.name;
    if ($("pourlab").textContent !== lab) $("pourlab").textContent = lab;
    var m = Pl ? Pl.m : 0, f = $("pourfill");
    f.style.width = Math.min(100, m / 1.25 * 100).toFixed(1) + "%";
    f.classList.toggle("soggy", m > Sim.SOGGY);
    pourBtn.classList.toggle("on", pourHeld || (!!Pl && can.pouring === Pl.id));
  }
  function releasePour() {
    if (!pourHeld) return;
    pourHeld = false; can.aim = null;
    stopPour();
  }
  pourBtn.addEventListener("pointerdown", function (e) {
    var Pl = plantById(can.target);
    if (!can.held || !canWater(Pl)) return;
    e.preventDefault();
    try { pourBtn.setPointerCapture(e.pointerId); } catch (err) {}
    Snd.unlock();
    pourHeld = true; can.aim = Pl.id;
    startPour(Pl);
  });
  ["pointerup", "pointercancel", "lostpointercapture"].forEach(function (t) { pourBtn.addEventListener(t, releasePour); });
  pourBtn.addEventListener("contextmenu", function (e) { e.preventDefault(); });
  pourBtn.addEventListener("touchstart", function (e) { e.preventDefault(); }, { passive: false });

  function putDownCan() {
    stopPour();
    can.held = false; can.home = true; can.aim = null; can.target = null;
  }
  function startPour(Pl) {
    if (can.pouring === Pl.id) return;
    can.pouring = Pl.id; Snd.pourStart();
  }
  function stopPour() {
    if (drag && drag.timer) { clearTimeout(drag.timer); drag.timer = null; }
    if (!can.pouring) return;
    var Pl = plantById(can.pouring);
    can.pouring = null; Snd.pourStop();
    if (Pl) afterWatering(Pl);
    save();
  }


  // ---------- the tool caddy: pruners and a trowel, held like the can ----------
  // Tap a tool to pick it up, tap plants to use it as many times as you like, tap the tool again (or Back) to put
  // it away. Pruners trim tired leaves, or take a cutting when there's nothing to trim. The trowel repots a
  // rootbound plant, or pots up a rooted cutting. The plant's panel still has every action as a button.
  var TOOLS = ["pruners", "trowel"];
  var tools = { pruners: { x: 0, y: 0, tx: 0, ty: 0, rot: 0, trot: 0, actT: -9 }, trowel: { x: 0, y: 0, tx: 0, ty: 0, rot: 0, trot: 0, actT: -9 } };
  var heldTool = null, toolTarget = null;
  function toolHome(k) { return { x: L.can.x + L.u * (k === "pruners" ? 0.76 : 1.16), y: L.can.y }; }
  function snapTools() { TOOLS.forEach(function (k) { if (heldTool === k) return; var h = toolHome(k); var o = tools[k]; o.x = o.tx = h.x; o.y = o.ty = h.y; o.rot = o.trot = 0; }); }
  function toolCanUse(k, Pl) {
    if (!Pl || Pl.boxed) return false;
    if (k === "pruners") return !Pl.jar && (Sim.canTrim(Pl) || Sim.canCut(Pl, clock()));
    return Pl.jar ? Pl.rooted >= 1 : Sim.isRootbound(Pl);
  }
  function toolNeeded(k) { return world && world.plants.some(function (Pl) { return k === "pruners" ? Sim.canTrim(Pl) : toolCanUse("trowel", Pl); }); }
  function hitTool(x, y) {
    for (var i = 0; i < TOOLS.length; i++) {
      var o = TOOLS[i] === heldTool ? toolHome(heldTool) : tools[TOOLS[i]]; // held: its empty slot in the crate
      if (Math.abs(x - o.x) < L.u * 0.24 && y < o.y + L.u * 0.08 && y > o.y - L.u * 0.6) return TOOLS[i];
    }
    return null;
  }
  function pickUpTool(k) {
    if (can.held) putDownCan();
    if (heldTool && heldTool !== k) holsterTool();
    heldTool = k; toolTarget = null;
    var o = tools[k]; o.tx = o.x + L.u * 0.1; o.ty = o.y - L.u * 0.3; o.trot = -0.35;
    closePanel(); Snd.tap();
    var f = "toolTip_" + k;
    if (!world.flags[f]) {
      world.flags[f] = 1;
      var how = navMode() ? "Choose a plant and press confirm. Back puts them away." : "Tap plants to use " + (k === "pruners" ? "them" : "it") + ". Tap empty space to put " + (k === "pruners" ? "them" : "it") + " away.";
      toast((k === "pruners" ? "Pruners: trim tired leaves, or take a cutting from a big plant. " : "Trowel: repot a plant that's outgrown its pot, or pot up a cutting with roots. ") + how, 7000);
    }
  }
  function holsterTool() {
    if (!heldTool) return;
    heldTool = null; toolTarget = null;
  }
  function putAway() { if (can.held) putDownCan(); holsterTool(); }
  // from a plant's card: pick up the tool for the job, already aimed at that plant
  function grabTool(k, Pl) {
    closePanel();
    selected = Pl.id;
    if (k === "can") {
      pickUpCan(); can.target = Pl.id;
      if (world.flags.canTip2 > 1) toast(navMode() ? "Hold confirm to pour on " + Pl.name + "." : "Hold the pour button to water " + Pl.name + ". Tap empty space to put the can down.", 3500);
      world.flags.canTip2 = 2;
      return;
    }
    pickUpTool(k); aimTool(Pl);
    toast((navMode() ? "Press confirm to use the " : "Tap " + Pl.name + " to use the ") + k + ". " + (navMode() ? "Back puts " : "Tap empty space to put ") + (k === "pruners" ? "them" : "it") + " away.", 3500);
  }
  function toggleTool(k) { if (heldTool === k) { holsterTool(); Snd.tap(); } else pickUpTool(k); }
  function aimTool(Pl) {
    var o = tools[heldTool]; if (!o) return;
    if (!Pl) return;
    toolTarget = Pl.id;
    var q = spotXY(Pl.spot), s = sizeAt(Pl.spot);
    if (heldTool === "pruners") { o.tx = q.x + s * 0.3; o.ty = (Pl._top || q.y - s) + s * 0.55; o.trot = -0.55; }
    else { o.tx = q.x + s * 0.32; o.ty = q.y - P.potDims(Pl.pot, s).h * 0.55; o.trot = -0.7; }
  }
  function nowS() { return performance.now() / 1000; }
  function useTool(Pl) {
    var k = heldTool; if (!k || !Pl) return;
    aimTool(Pl);
    if (Pl.boxed) { toast("Open the box first.", 2500); return; }
    var t = nowS(), q = spotXY(Pl.spot), s = sizeAt(Pl.spot);
    if (k === "pruners") {
      if (Pl.jar) { toast("It's a cutting. There's nothing to cut. It's all stem.", 3000); return; }
      if (Sim.canTrim(Pl)) {
        var n = Pl.tired || 1;
        tools.pruners.actT = t;
        for (var i = 0; i < Math.min(3, n); i++) fx.push({ kind: "leaf", x: q.x + (i - 1) * s * 0.12, y: (Pl._top || q.y - s) + s * (0.45 + i * 0.08), to: q.y + s * 0.02, sway: (i % 2 ? 1 : -1) * s * 0.12, t0: t + 0.12 + i * 0.12, life: 1.1 });
        trim(Pl);
        return;
      }
      if (Sim.canCut(Pl, clock())) {
        tools.pruners.actT = t;
        var before = world.plants.length;
        cutting(Pl);
        var J = world.plants.length > before ? world.plants[world.plants.length - 1] : null;
        if (J && J.jar) { var qj = spotXY(J.spot); J._popT = t + 0.6; fx.push({ kind: "sprig", x: q.x + s * 0.2, y: (Pl._top || q.y - s) + s * 0.5, x2: qj.x, y2: qj.y - sizeAt(J.spot) * 0.5, t0: t + 0.1, life: 0.6 }); }
        Snd.snip();
        return;
      }
      Snd.tap();
      var sp = SP[Pl.species];
      toast(Pl.species === "starter" ? "You can't prune sourdough. You tried, though. Respect." :
        sp.cutting && Pl.g >= 4 ? Pl.name + " just gave a cutting. Give it a day or so." :
        sp.cutting ? "Nothing to trim, and " + Pl.name + " is too small for a cutting yet." :
        "Nothing to trim on " + Pl.name + ". Looking sharp.", 3200);
      return;
    }
    // trowel
    if (Pl.jar) {
      if (Pl.rooted >= 1) { tools.trowel.actT = t; dirtAt(q.x, q.y - s * 0.3, s); potJar(Pl); Pl._popT = t; }
      else toast("No roots yet. Give it a little longer.", 2600);
      return;
    }
    if (Sim.isRootbound(Pl)) {
      tools.trowel.actT = t; Pl._popT = t + 0.05;
      dirtAt(q.x, q.y - s * 0.25, s);
      setTimeout(function () { dirtAt(q.x, q.y - s * 0.2, s); }, 220);
      repot(Pl);
      return;
    }
    Snd.tap();
    toast(Pl.species === "starter" ? Pl.name + " lives in a jar. No trowel needed. *burp*" :
      Pl.pot >= 2 ? Pl.name + " is already in the biggest pot." :
      Pl.name + ": “I'm FINE in this pot. I have room. Leave me alone.”", 3200);
  }
  function dirtAt(x, y, s) {
    var t = nowS();
    for (var i = 0; i < 10; i++) fx.push({ kind: "dirt", x: x, y: y, vx: (Math.random() - 0.5) * s * 1.2, vy: -s * (0.4 + Math.random() * 0.5), g: s * 2.4, t0: t, life: 0.55 + Math.random() * 0.2 });
  }
  // painting
  function paintPruners(g, s, open) {
    var a = 0.06 + open * 0.32, py = -s * 0.27;
    [-1, 1].forEach(function (d) {
      g.save(); g.translate(0, py); g.rotate(d * a);
      g.beginPath(); g.moveTo(-d * s * 0.03, 0); g.quadraticCurveTo(d * s * 0.05, -s * 0.13, d * s * 0.005, -s * 0.27); g.lineTo(-d * s * 0.02, -s * 0.03); g.closePath();
      R.ink(g, INK.blue, 0.75);
      g.beginPath(); g.moveTo(0, s * 0.02); g.quadraticCurveTo(-d * s * 0.08, s * 0.11, -d * s * 0.06, s * 0.25);
      R.inkStroke(g, INK.pink, Math.max(4, s * 0.075), 0.85);
      g.restore();
    });
    g.beginPath(); g.arc(0, py, Math.max(2, s * 0.028), 0, 7); R.ink(g, INK.yellow, 0.95); R.ink(g, INK.pink, 0.3);
  }
  function paintTrowel(g, s) {
    g.beginPath(); g.rect(-s * 0.04, -s * 0.22, s * 0.08, s * 0.22); R.ink(g, INK.yellow, 0.9); R.ink(g, INK.pink, 0.45);
    g.beginPath(); g.rect(-s * 0.028, -s * 0.28, s * 0.056, s * 0.07); R.ink(g, INK.blue, 0.55);
    g.beginPath(); g.moveTo(-s * 0.1, -s * 0.28); g.lineTo(s * 0.1, -s * 0.28); g.quadraticCurveTo(s * 0.11, -s * 0.46, 0, -s * 0.58); g.quadraticCurveTo(-s * 0.11, -s * 0.46, -s * 0.1, -s * 0.28); g.closePath();
    R.ink(g, INK.blue, 0.6); R.ink(g, INK.green, 0.12);
    g.beginPath(); g.moveTo(0, -s * 0.3); g.lineTo(0, -s * 0.52); R.inkStroke(g, INK.blue, Math.max(1.2, s * 0.012), 0.6);
  }
  function drawTools(t) {
    var s = L.u, kk = Math.min(1, (lastDt || 0.016) * 14);
    var order = TOOLS.slice().sort(function (a, b) { return (a === heldTool) - (b === heldTool); });
    var crated = false;
    function crate() { // a little wooden crate the tools stand in; its front hides the bottom of the handles
      crated = true;
      var a = toolHome("pruners"), b = toolHome("trowel"), x0 = a.x - s * 0.24, x1 = b.x + s * 0.24, h = s * 0.2, y1 = a.y, y0 = y1 - h;
      ctx.beginPath(); ctx.rect(x0 + 3, y0 + 3, x1 - x0, h); R.ink(ctx, INK.blue, 0.3);
      ctx.beginPath(); ctx.rect(x0, y0, x1 - x0, h); R.paper(ctx); R.ink(ctx, INK.yellow, 0.75); R.ink(ctx, INK.pink, 0.4);
      ctx.beginPath(); ctx.moveTo(x0, y0 + h * 0.5); ctx.lineTo(x1, y0 + h * 0.5);
      ctx.moveTo(x0 + (x1 - x0) * 0.5, y0); ctx.lineTo(x0 + (x1 - x0) * 0.5, y1);
      R.inkStroke(ctx, INK.pink, Math.max(1, s * 0.008), 0.5);
      ctx.beginPath(); ctx.rect(x0, y0, x1 - x0, h); R.inkStroke(ctx, INK.blue, Math.max(1.5, s * 0.014), 0.8);
    }
    order.forEach(function (k) {
      if (k === heldTool && !crated) crate();
      var o = tools[k];
      if (heldTool !== k) { var h = toolHome(k); o.tx = h.x; o.ty = h.y; o.trot = 0; }
      else if (toolTarget) { var Pt = plantById(toolTarget); if (Pt) aimTool(Pt); else toolTarget = null; }
      o.x += (o.tx - o.x) * kk; o.y += (o.ty - o.y) * kk; o.rot += (o.trot - o.rot) * kk;
      var ak = (t - o.actT) / 0.45, act = ak >= 0 && ak < 1 ? Math.sin(ak * Math.PI) : 0;
      var hop = 0;
      if (heldTool !== k && !reduceMotion() && toolNeeded(k)) hop = Math.max(0, Math.sin(t * 5 + (k === "trowel" ? 1.3 : 0))) * (Math.sin(t * 0.9 + 0.7) > 0.6 ? s * 0.05 : 0);
      if (selected === "tool:" + k && navMode()) { ctx.beginPath(); ctx.ellipse(o.x, o.y - 2, s * 0.2, s * 0.05, 0, 0, 7); R.tone(ctx, INK.pink, 0.7, 4, 1); }
      if (heldTool === k) { var h2 = toolHome(k); ctx.beginPath(); ctx.ellipse(h2.x, h2.y - 2, s * 0.16, s * 0.04, 0, 0, 7); R.ink(ctx, INK.blue, 0.18); }
      var rot = o.rot + (k === "trowel" ? -act * 0.5 : 0), dy = k === "trowel" ? act * s * 0.12 : 0;
      var open = k === "pruners" ? (heldTool === k ? 0.7 * (1 - act) : 0) : 0;
      cutout(function (g, cx, cy) { g.translate(cx, cy); g.rotate(rot); if (k === "pruners") paintPruners(g, s, open); else paintTrowel(g, s); },
        o.x, o.y - hop + dy - (heldTool === k ? 0 : s * 0.05), s * 1.3, s * 0.8, s * 0.5, Math.max(1.5, s * 0.025));
    });
    if (!crated) crate();
  }

  cv.addEventListener("pointerdown", function (e) {
    if (!started || !world) return;
    Snd.unlock();
    var p = pos(e);
    try { cv.setPointerCapture(e.pointerId); } catch (err) {}
    if (moveMode) {
      var ms = nearestSpot(p.x, p.y);
      if (ms != null) { moveMode.target = ms; finishMove(); } else cancelMove();
      return;
    }
    if (bubble && bubble.box && p.x >= bubble.box.x && p.x <= bubble.box.x + bubble.box.w && p.y >= bubble.box.y && p.y <= bubble.box.y + bubble.box.h) { bubble = null; bubbleQ.length = 0; return; }
    var tk = !can.pouring && hitTool(p.x, p.y);
    if (tk) { drag = { kind: "tooltap", k: tk }; return; }
    if (hitCan(p.x, p.y) && !can.pouring) { drag = { kind: "cantap", sx: p.x, sy: p.y }; return; }
    var Pl = hitPlant(p.x, p.y);
    if (heldTool) {
      if (Pl) useTool(Pl);
      else { holsterTool(); Snd.tap(); } // tap empty space: put it back
      return;
    }
    if (can.held) {
      if (canWater(Pl) && e.pointerType !== "mouse") {
        // touch and pen: tapping a plant aims the can; the pour button below does the pouring,
        // so your finger isn't covering the plant
        can.target = Pl.id; Snd.tap();
      } else if (canWater(Pl)) {
        // mouse: hold on the plant itself (a cursor doesn't hide anything)
        can.target = Pl.id; can.aim = Pl.id;
        drag = { kind: "pour", id: Pl.id, t0: performance.now() };
        drag.timer = setTimeout(function () { if (drag && drag.kind === "pour" && drag.id === Pl.id) startPour(Pl); }, POUR_DELAY);
      } else if (Pl) {
        toast(Pl.jar ? "Cuttings in jars don't need watering. They're living their best life." : "Open the box first.", 3000);
      } else { putDownCan(); Snd.tap(); } // tap empty space: put it back
      return;
    }
    if (Pl) drag = { kind: "plant", id: Pl.id, sx: p.x, sy: p.y, x: p.x, y: p.y, moved: false, target: null, t0: performance.now() };
    else { closePanel(); selected = null; }
  });
  // with a mouse, the held can follows the pointer (touch has no hover, so it waits where you last touched)
  cv.addEventListener("pointermove", function (e) {
    var p = pos(e);
    if (!drag) {
      if (can.held && !can.aim && !can.target && e.pointerType === "mouse") { can.tx = p.x; can.ty = p.y + L.u * 0.2; can.ttilt = 0.12; }
      if (heldTool && e.pointerType === "mouse") { var Ph = hitPlant(p.x, p.y), ot = tools[heldTool]; if (Ph) aimTool(Ph); else { toolTarget = null; ot.tx = p.x; ot.ty = p.y + L.u * 0.25; ot.trot = -0.35; } }
      return;
    }
    if (drag.kind === "pour") {
      // slid off the plant: stop pouring
      var Pl = hitPlant(p.x, p.y);
      if (!Pl || Pl.id !== drag.id) { stopPour(); drag = null; can.aim = null; can.target = null; can.tx = p.x; can.ty = p.y + L.u * 0.2; can.ttilt = 0.12; }
    } else if (drag.kind === "plant") {
      drag.x = p.x; drag.y = p.y;
      if (!drag.moved && Math.hypot(p.x - drag.sx, p.y - drag.sy) > 12) {
        var Pd = plantById(drag.id);
        if (Pd && !Pd.boxed) { drag.moved = true; closePanel(); Snd.rustle(); }
      }
      if (drag.moved) drag.target = nearestSpot(p.x, p.y);
    }
  });
  function endDrag() {
    if (!drag) return;
    var d = drag;
    if (d.kind === "pour") {
      var poured = !!can.pouring;
      stopPour(); drag = null;
      if (!poured && !world.flags.holdTip) { world.flags.holdTip = 1; toast("Keep holding to pour. Longer hold, more water.", 3500); }
      // the can stays over that pot, tipped back up, ready for the next one
      var pose = pourPose(plantById(d.id)); can.aim = null;
      if (pose) { can.tx = pose.x; can.ty = pose.y - L.u * 0.1; }
      can.ttilt = 0.12;
      return;
    }
    drag = null;
    if (d.kind === "cantap") { if (can.held) putDownCan(); else pickUpCan(); }
    else if (d.kind === "tooltap") toggleTool(d.k);
    else if (d.kind === "plant") {
      var Pd = plantById(d.id);
      if (!Pd) return;
      if (d.moved) {
        if (d.target != null && d.target !== Pd.spot) doMove(Pd, d.target);
      } else tapPlant(Pd);
    }
  }
  // iOS Safari: a held finger on the canvas otherwise brings up the long-press menu, the magnifier or a text
  // selection. Cancelling the touch's default (pointer events still arrive) and the context menu stops all three.
  cv.addEventListener("touchstart", function (e) { e.preventDefault(); }, { passive: false });
  cv.addEventListener("touchmove", function (e) { e.preventDefault(); }, { passive: false });
  cv.addEventListener("contextmenu", function (e) { e.preventDefault(); });
  // iOS unlocks audio reliably on touchend/pointerup, so unlock there too
  cv.addEventListener("pointerup", function () { Snd.unlock(); });
  cv.addEventListener("pointerup", endDrag);
  cv.addEventListener("pointercancel", endDrag);

  function afterWatering(Pl) {
    Goals.ensure(world); world.records.waters++;
    if (!world.flags.intro && Pl.species === "fiddle") finishIntro();
    var st = Sim.stateOf(Pl, clock());
    if (Pl.species === "succulent" && Pl.m > 0.9 && st !== "wet") toast(Pl.name + ": “That's plenty. That's more than plenty. Namaste.”");
  }

  function doMove(Pl, spot) {
    var r = Sim.move(world, Pl, spot, clock());
    if (!r) return;
    var td = mode === "long" && world.daily;
    if (td && !Daily.off(td) && !td.solved) { td.moves++; setTimeout(function () { checkSolved(clock()); }, 350); }
    Snd.rustle();
    Pl.heard = null;
    var st = Sim.stateOf(Pl, clock());
    var light = S.SPOT_LIGHT[spot];
    var fits = Pl.species === "starter" || P.lightOK(Pl.species, light);
    if (st === "fussed" && SP[Pl.species].react.fussed) toast(Pl.name + ": “" + W.say(Pl, "fussed") + "”", 5000);
    else if (!fits) toast(Pl.name + " would rather be somewhere " + (SP[Pl.species].light === "soft" ? "softer" : "brighter") + ".");
    else toast(Pl.name + " moved to " + S.SPOT_NAME[spot] + ".", 2500);
    save();
  }

  function tapPlant(Pl) {
    Snd.tap();
    selected = Pl.id;
    if (Pl.boxed) { unbox(Pl); return; }
    openPanel(Pl);
  }

  // ---------- keyboard and controller (studio input helper, js/input.js) ----------
  // Arrows/WASD/stick/D-pad choose the can or a plant. Confirm picks up or puts down the can, opens a plant,
  // or, with the can held, pours while held. Back puts the can down. Pause opens the menu.
  var input = ML.input.create({
    actions: {
      choose: { keys: ["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown"], pad: [14, 15, 12, 13], label: "Choose a tool or a plant", touch: "Tap it" },
      confirm: { keys: ["Enter", "NumpadEnter", "Space"], pad: [0], label: "Pick up a tool, open a plant, use the tool on it (hold to pour)", touch: "Tap a tool, then tap plants (the can pours with the hold button)" },
      back: { keys: ["Escape", "Backspace"], pad: [1], label: "Put the tool down, or close", touch: "Tap empty space" },
      pause: { keys: ["Escape", "KeyP"], pad: [9], label: "Menu", touch: "Tap Menu" },
      help: { keys: ["KeyH", "Slash"], pad: [8], label: "How to play" },
      mute: { keys: ["KeyM"], pad: [], label: "Sound on or off" },
    },
    onPause: function () { if (can.pouring) stopPour(); if (started) save(); },
    onPauseKey: function () {
      if (!started) return;
      if (!$("menu").hidden) { $("menu").hidden = true; return; }
      // Esc is also Back: with the can in hand or a move under way, it undoes that first
      if (can.held && !can.pouring) { putDownCan(); input.update(); return; }
      if (heldTool) { holsterTool(); input.update(); return; }
      if (moveMode) { cancelMove(); input.update(); return; }
      openMenu();
    },
    onMenuBack: function () { if (!$("letter").hidden) $("lok").click(); },
  });
  function navMode() { var d = input.device(); return d === "keyboard" || d === "pad"; }
  function reduceMotion() { return ML.input.settings.reducedMotion(); }
  var menuRootEl = null;
  function openSheet() {
    var ids = ["letter", "codepad", "namebox", "card", "journal", "help", "settings", "goals", "menu", "panel"];
    for (var i = 0; i < ids.length; i++) if (!$(ids[i]).hidden) return $(ids[i]);
    return !$("title").hidden ? $("title") : null;
  }
  function syncMenuRoot() {
    var el = openSheet();
    if (el !== menuRootEl) { menuRootEl = el; input.menu(el); }
  }
  // Enter or Space on a menu with nothing focused (e.g. right after a mouse click): focus its main button,
  // as the controller's confirm button does.
  window.addEventListener("keydown", function (e) {
    if (!menuRootEl || (e.code !== "Enter" && e.code !== "Space" && e.code !== "NumpadEnter")) return;
    if (menuRootEl.contains(document.activeElement)) return;
    var b = menuRootEl.querySelector("[data-ml-default]") || menuRootEl.querySelector("button:not([hidden])");
    if (b) { e.preventDefault(); b.focus(); }
  });

  // targets in play, for arrow/stick navigation: the can and every plant
  function targets() {
    var list = [{ id: "can", x: L.can.x, y: L.can.y - L.u * 0.2 }];
    TOOLS.forEach(function (k) { var h = toolHome(k); list.push({ id: "tool:" + k, x: h.x, y: h.y - L.u * 0.25 }); });
    world.plants.forEach(function (Pl) {
      var q = spotXY(Pl.spot), s = sizeAt(Pl.spot);
      list.push({ id: Pl.id, x: q.x, y: q.y - s * 0.4 });
    });
    return list;
  }
  function stepFrom(list, cur, dx, dy) {
    if (!cur) return list[0];
    var best = null, bs = Infinity;
    list.forEach(function (o) {
      if (o === cur) return;
      var along = dx ? (o.x - cur.x) * dx : (o.y - cur.y) * dy;
      if (along <= 4) return;
      var across = dx ? Math.abs(o.y - cur.y) : Math.abs(o.x - cur.x);
      var sc = along + across * 2;
      if (sc < bs) { bs = sc; best = o; }
    });
    return best;
  }
  function toggleSound() { var on = !ML.input.settings.get().sound; ML.input.settings.set({ sound: on }); toast("Sound " + (on ? "on" : "off") + ".", 1500); }
  var padPour = null, tvHinted = false;
  function pollInput() {
    if (!tvHinted && ML.input.tvHint && ML.input.tvHint()) { tvHinted = true; toast("Playing on a TV? Settings has a TV text size.", 6000); }
    if (input.pressed("help") && (!menuRootEl || menuRootEl.id === "title" || menuRootEl.id === "menu")) { openHelp(); return; }
    if (input.pressed("mute")) toggleSound();
    if (menuRootEl) return; // open menus and panels handle their own keys
    var dirs = [["left", -1, 0], ["right", 1, 0], ["up", 0, -1], ["down", 0, 1]], dir = null;
    dirs.forEach(function (d) { if (input.pressed(d[0])) dir = d; });
    if (moveMode) {
      if (dir) {
        var spots = Sim.spotsOpen(world).map(function (sp) { var q = spotXY(sp); return { id: sp, x: q.x, y: q.y }; });
        var cur = spots.find(function (o) { return o.id === moveMode.target; });
        var nx = stepFrom(spots, cur, dir[1], dir[2]); if (nx) { moveMode.target = nx.id; Snd.tap(); }
      }
      if (input.pressed("confirm")) finishMove();
      else if (input.pressed("back")) cancelMove();
      return;
    }
    if (dir) {
      if (padPour) endPadPour();
      var list = targets();
      var cur2 = list.find(function (o) { return o.id === selected; });
      var nx2 = stepFrom(list, cur2, dir[1], dir[2]);
      if (nx2) { selected = nx2.id; Snd.tap(); hoverSelected(); }
    }
    if (input.pressed("confirm")) {
      if (!selected) { selected = "can"; return; }
      if (selected === "can") { if (can.held) putDownCan(); else pickUpCan(); return; }
      if (String(selected).indexOf("tool:") === 0) { toggleTool(selected.slice(5)); return; }
      var Pl = plantById(selected);
      if (!Pl) return;
      if (heldTool) { useTool(Pl); return; }
      if (can.held) {
        if (canWater(Pl)) {
          can.aim = Pl.id; padPour = { id: Pl.id };
          padPour.timer = setTimeout(function () { if (padPour && padPour.id === Pl.id) { startPour(Pl); input.rumble(undefined, 120, 0.25); } }, POUR_DELAY);
        } else toast(Pl.jar ? "Cuttings in jars don't need watering. They're living their best life." : "Open the box first.", 3000);
      } else tapPlant(Pl);
    }
    if (padPour && input.released("confirm")) endPadPour();
    if (input.pressed("back") && can.held) putDownCan();
    if (input.pressed("back") && heldTool) { holsterTool(); Snd.tap(); }
  }
  function endPadPour() {
    var id = padPour.id; clearTimeout(padPour.timer); padPour = null;
    stopPour(); can.aim = null;
    hoverSelected(id);
  }
  // with the can held, it hovers over whichever plant is chosen
  function hoverSelected(id) {
    if (heldTool) { var Pt = plantById(id || selected); if (Pt) aimTool(Pt); return; }
    if (!can.held) return;
    var Pl = plantById(id || selected);
    can.target = canWater(Pl) ? Pl.id : null;
    var pose = canWater(Pl) && pourPose(Pl);
    if (pose) { can.tx = pose.x; can.ty = pose.y - L.u * 0.1; can.ttilt = 0.12; }
    else if (selected === "can") { can.tx = L.can.x + L.u * 0.15; can.ty = L.can.y - L.u * 0.35; can.ttilt = 0.12; }
  }

  // Move mode: pick a spot with arrows (or tap one), confirm to put the plant there
  var moveMode = null;
  function startMove(Pl) {
    closePanel();
    var open = Sim.spotsOpen(world).filter(function (sp) { return sp !== Pl.spot; });
    if (!open.length) { toast("There's nowhere else to put " + Pl.name + " right now."); return; }
    moveMode = { id: Pl.id, target: open[0] };
    toast(navMode() ? "Choose a spot for " + Pl.name + ", then confirm. Back cancels." : "Tap an empty spot to move " + Pl.name + " there, or another plant to swap. (You can also drag plants.)", 4000);
  }
  function finishMove() {
    var mm = moveMode; moveMode = null;
    var Pl = mm && plantById(mm.id);
    if (Pl && mm.target !== Pl.spot) doMove(Pl, mm.target);
  }
  function cancelMove() { moveMode = null; }

  // ---------- plant panel ----------
  function statusChips(Pl, now) {
    var c = [];
    if (Pl.jar) {
      if (Pl.rooted >= 1) c.push(["good", "Rooted and ready for a pot"]);
      else {
        var left = Math.max(0, (Pl.rootAt - now) / HOUR);
        c.push(["info", "Rooting in a jar: " + (left < 1 ? "under an hour" : "about " + Math.ceil(left) + " hours") + " to go"]);
      }
      return c;
    }
    var st = Sim.stateOf(Pl, now), sp = SP[Pl.species];
    var feed = Pl.species === "starter";
    if (st === "wet") c.push(["warn", feed ? "Overfed (it settles in a few hours)" : "Soggy (it dries out in a few hours)"]);
    else if (Pl.m < Sim.DRY) c.push([Pl.species === "snake" || Pl.species === "succulent" ? "good" : "warn", feed ? "Hungry" : (Pl.species === "snake" || Pl.species === "succulent") ? "Dry (how it likes it)" : "Thirsty"]);
    else if (Pl.m < 0.35) c.push(["info", feed ? "Getting peckish" : "Soil drying out"]);
    else c.push(["good", feed ? "Fed" : "Soil damp"]);
    if (!feed) {
      var light = S.SPOT_LIGHT[Pl.spot];
      if (!P.lightOK(Pl.species, light)) c.push(["warn", sp.light === "soft" ? "Too bright here" : "Wants more light"]);
      else c.push(["good", { bright: "Loves this light", soft: "Likes the softer light", medium: "Light is fine", any: "Fine in any light" }[sp.light]]);
    }
    if (st === "fussed") c.push(["info", "Still adjusting"]);
    if (Sim.isRootbound(Pl)) c.push(["warn", Sim.canDivide(Pl) ? "Root-bound: bigger pot, or split it" : "Root-bound: needs a bigger pot"]);
    else if (Sim.canDivide(Pl)) c.push(["info", Pl.species === "starter" ? "Big enough to share" : "Big enough to split"]);
    if (Pl.tired) c.push(["info minor", Pl.tired === 1 ? "One tired old leaf" : Pl.tired + " tired old leaves"]);
    if (Pl.boostUntil && now < Pl.boostUntil) c.push(["good minor", "Growing a little faster today"]);
    if (Math.abs(Pl.lean || 0) > 0.7 && !feed) c.push(["info minor", "Leaning toward the light"]);
    if (mode === "long" && moodCache[Pl.id]) c.push(["warn", "Today: " + moodCache[Pl.id]]);
    if (mode === "week") {
      var soc = Week.social(world, Pl, L);
      soc.hates.forEach(function (o) { c.push(["warn", "Can't stand " + o.name]); });
      soc.likes.forEach(function (o) { c.push(["good", "Likes sitting by " + o.name]); });
    }
    var stage = Math.floor(Pl.g);
    c.push(["minor", ["Sprout", "Seedling", "Young", "Growing", "Leafy", "Big", "Huge"][Math.min(6, stage)]]);
    return c;
  }

  function actButton(label, fn, cls) {
    var b = document.createElement("button");
    b.type = "button"; b.className = "btn " + (cls || ""); b.textContent = label;
    b.addEventListener("click", function () { Snd.tap(); fn(); });
    return b;
  }

  function openPanel(Pl) {
    if (!Pl) return;
    panelFor = Pl.id; selected = Pl.id;
    var now = clock();
    var st = Sim.stateOf(Pl, now);
    if (Pl.jar) $("pquote").textContent = Pl.rooted >= 1 ? "Roots! Little white ones. You did this. (Water did this. You helped.)" : "It's a stem in a jar. It's figuring things out. Aren't we all.";
    else {
      var key = st || (Sim.isRootbound(Pl) ? "rootbound" : (Pl.newLeaf ? "newleaf" : null));
      var line = Pl.newLeaf && !st ? W.pick(W.LINES[Pl.species].newleaf) : W.say(Pl, st, night, (Pl.seed + Math.floor(now / (HOUR * 3))));
      $("pquote").textContent = "“" + W.fill(line, Pl) + "”";
      if (mode === "week" && !st) { // who they're sitting next to, if it matters
        var soc = Week.social(world, Pl, L);
        if (soc.hates.length) { $("pquote").textContent = Week.hateLine(Pl, soc.hates[0]) + " Move one of them?"; key = "feud:" + soc.hates[0].id; }
        else if (soc.likes.length && !Pl.newLeaf) $("pquote").textContent = Week.likeLine(Pl, soc.likes[0], Pl.seed);
      }
      Pl.heard = key; Pl.newLeaf = false;
      if (Pl.species === "starter") Snd.glorp(); else Snd.paper();
    }
    if (Pl.jar && Pl.rooted >= 1) Pl.heard = "rooted";
    $("pquote").textContent = W.salt($("pquote").textContent);
    refreshPanel();
    $("panel").hidden = false;
    placePanel();
  }
  // Big screens: the card opens right beside its plant. Phones keep it in a corner (or up top when upright),
  // where it can't cover the plant you're asking about.
  function placePanel() {
    var el = $("panel"), Pl = plantById(panelFor);
    if (el.hidden || !Pl) return;
    var near = !L.portrait && L.W >= 960 && L.H >= 560;
    el.classList.toggle("near", near);
    el.classList.toggle("right", !near && !L.portrait && spotXY(Pl.spot).x < L.W / 2);
    el.classList.toggle("top", !near && L.portrait);
    if (!near) { el.style.left = el.style.top = ""; return; }
    var q = spotXY(Pl.spot), s = sizeAt(Pl.spot), w = el.offsetWidth, h = el.offsetHeight;
    var edge = document.documentElement.classList.contains("ml-tv") ? Math.min(L.W, L.H) * 0.05 : 12, gap = s * 0.55;
    var x = q.x + gap; // right of the plant, or left if there's no room
    if (x + w > L.W - edge) x = q.x - gap - w;
    x = Math.max(edge, Math.min(L.W - w - edge, x));
    var y = Math.max(edge + 52, Math.min(L.H - h - edge, q.y - s * 0.9 - h * 0.5));
    el.style.left = Math.round(x) + "px"; el.style.top = Math.round(y) + "px";
  }

  function refreshPanel() {
    var Pl = plantById(panelFor);
    if (!Pl) { closePanel(); return; }
    var now = clock(), sp = SP[Pl.species];
    $("pname").textContent = Pl.name || sp.name;
    $("pkind").innerHTML = (Pl.jar ? "A " + HH.P.lower(sp.name) + " cutting · " : sp.name + " · ") + "<i>" + sp.latin + "</i>";
    var chips = statusChips(Pl, now);
    var html = chips.map(function (c) { return '<span class="chip ' + c[0] + '">' + c[1] + "</span>"; }).join("");
    if ($("pstatus").innerHTML !== html) $("pstatus").innerHTML = html;
    if (refreshPanel.sig === sigOf(Pl, now)) return;
    refreshPanel.sig = sigOf(Pl, now);
    setTimeout(placePanel, 0); // its buttons change, so its height may too
    var acts = $("pacts"); acts.innerHTML = "";
    if (Pl.jar) {
      if (Pl.rooted >= 1) {
        acts.appendChild(actButton("Pot it: grab the trowel", function () { grabTool("trowel", Pl); }, "go"));
        acts.appendChild(actButton("Give it away", function () { giveAway(Pl); }));
      } else acts.appendChild(actButton("Give it away", function () { giveAway(Pl); }));
      return;
    }
    // care jobs are done with a tool: these buttons hand you the tool, aimed at this plant
    if (!Pl.boxed) acts.appendChild(actButton(Pl.species === "starter" ? "Feed: grab the can" : "Water: grab the can", function () { grabTool("can", Pl); }, Pl.state === "dry" ? "go" : ""));
    if (Sim.isRootbound(Pl)) acts.appendChild(actButton("Repot: grab the trowel", function () { grabTool("trowel", Pl); }, "go"));
    if (Sim.canDivide(Pl)) acts.appendChild(actButton(Pl.species === "starter" ? "Split off a jar" : "Split in two", function () { divide(Pl); }, Sim.isRootbound(Pl) ? "" : "go"));
    if (Sim.canTrim(Pl)) acts.appendChild(actButton("Trim: grab the pruners", function () { grabTool("pruners", Pl); }));
    else if (Sim.canCut(Pl, now)) acts.appendChild(actButton("Take a cutting: grab the pruners", function () { grabTool("pruners", Pl); }));
    if (Pl.species !== "starter") acts.appendChild(actButton("Turn the pot", function () { turn(Pl); }));
    acts.appendChild(actButton("Move", function () { startMove(Pl); }));
    if (mode === "long" && Pl.species !== "starter" && Goals.pots(world).length > 1) acts.appendChild(actButton("Pot: " + Goals.POTS[Pl.potStyle || "terracotta"], function () { nextPot(Pl); }));
    acts.appendChild(actButton(Pl.species === "starter" ? "Check the bubbles" : "Moisture meter", function () { meter(Pl); }));
    acts.appendChild(actButton("Give away", function () { giveAwayAsk(Pl); }));
  }
  function sigOf(Pl, now) { return [Pl.id, Pl.jar, Pl.rooted >= 1, Sim.isRootbound(Pl), Sim.canCut(Pl, now), Pl.pot, Pl.tired || 0, Sim.canDivide(Pl), Pl.potStyle || ""].join("|"); }

  function nextPot(Pl) {
    var list = Goals.pots(world), i = list.indexOf(Pl.potStyle || "terracotta");
    Pl.potStyle = list[(i + 1) % list.length];
    if (Pl.potStyle === "terracotta") delete Pl.potStyle;
    Snd.pop();
    refreshPanel.sig = null; refreshPanel();
    var again = [].filter.call($("pacts").querySelectorAll("button"), function (b) { return b.textContent.indexOf("Pot:") === 0; })[0];
    if (again && navMode()) again.focus();
    save();
  }

  function closePanel() { $("panel").hidden = true; panelFor = null; refreshPanel.sig = null; }
  $("pclose").addEventListener("click", closePanel);
  $("pname").addEventListener("click", function () { var Pl = plantById(panelFor); if (Pl) askName(Pl, false); });

  function turn(Pl) {
    Sim.turn(world, Pl);
    Goals.ensure(world); world.records.turns++;
    Snd.rustle();
    toast(Math.abs(Pl.lean) > 0.3 ? "You turned " + Pl.name + " around. It'll lean the other way for a while." : "You turned " + Pl.name + ". It noticed. It's choosing not to comment.", 3000);
    save();
  }
  function repot(Pl) {
    if (!Sim.repot(world, Pl)) return;
    Snd.pop(); burstAt(Pl);
    toast(W.pick([Pl.name + " has a bigger pot. Room to grow, and to have feelings about it.", "Repotted. There's soil everywhere. That's how you know it went well.", Pl.name + " is in a bigger pot. It's like moving out of a studio apartment."]), 4500);
    refreshPanel.sig = null; refreshPanel();
    save();
  }
  function trim(Pl) {
    var r = Sim.trim(world, Pl, clock());
    if (!r) return;
    Snd.snip(); burstAt(Pl);
    toast(Pl.name + ": “" + W.fill(W.pick(W.TRIM[Pl.species] || W.TRIM.pothos), Pl) + "”", 4500);
    refreshPanel.sig = null; refreshPanel();
    save();
  }
  function divide(Pl) {
    var r = Sim.divide(world, Pl, clock());
    if (!r) return;
    Snd.pop(); burstAt(Pl);
    var line = W.fill(W.pick(W.SPLIT[Pl.species]), Pl);
    if (r.noroom) {
      toast(line + " No room on the sill, so the other half went to a friend. " + W.fill(W.pick(W.GIVEAWAY), Pl), 6500);
      refreshPanel.sig = null; refreshPanel();
      save(); return;
    }
    toast(line, 5000);
    closePanel();
    askName(r.plant, true, function () { afterCountChange(); });
    save();
  }
  function cutting(Pl) {
    var r = Sim.cut(world, Pl, clock());
    if (!r) return;
    Snd.rustle();
    if (r.noroom) toast("No room on the sill, so you gave the cutting to a coworker. They now have 14 plants. You did that.", 5000);
    else { toast("Cutting taken. It's in a jar of water now. Give it a day or so to grow roots.", 4500); afterCountChange(); }
    refreshPanel.sig = null; refreshPanel();
    save();
  }
  function potJar(Pl) {
    if (!Sim.potJar(world, Pl)) return;
    Goals.ensure(world); world.records.potted++;
    Snd.pop(); burstAt(Pl);
    closePanel();
    askName(Pl, true);
    if (!world.flags.persistAsked && navigator.storage && navigator.storage.persist) {
      world.flags.persistAsked = true;
      navigator.storage.persist().catch(function () {});
    }
    save();
  }
  function giveAway(Pl) {
    var kindP = { species: Pl.species, name: Pl.name };
    Sim.giveAway(world, Pl);
    Snd.rustle();
    closePanel(); selected = null;
    toast(W.fill(W.pick(W.GIVEAWAY), kindP), 5200);
    save();
  }
  function giveAwayAsk(Pl) {
    var acts = $("pacts"); acts.innerHTML = "";
    $("pquote").textContent = "Give " + (Pl.name || "this plant") + " to someone who'll love it? This can't be undone. (They'll be fine. Probably better than fine.)";
    acts.appendChild(actButton("Yes, give it away", function () { giveAway(Pl); }, "danger"));
    acts.appendChild(actButton("Keep it", function () { refreshPanel.sig = null; openPanel(Pl); }, "go"));
  }
  function meter(Pl) {
    if (Pl.species === "starter") {
      toast(Pl.m < Sim.DRY ? "There's a layer of hooch on top. It's hungry and brooding." : Pl.m > Sim.SOGGY ? "It's bubbling over the rim. It's had plenty." : "Bubbly. Smells like a brewery. It's thriving, in its way.");
      return;
    }
    var n = Math.max(0, Math.min(10, Math.round(Math.min(1, Pl.m) * 10)));
    toast(W.pick(W.METER).replace("{n}", n) + (Pl.m > Sim.SOGGY ? " (It's swampy.)" : ""), 4500);
  }

  // ---------- naming ----------
  var nameFor = null, nameAfter = null;
  function usedNames() { return world.plants.map(function (p) { return p.name; }); }
  function defaultName(species) {
    var used = usedNames(), list = SP[species].names;
    for (var i = 0; i < list.length; i++) if (used.indexOf(list[i]) < 0) return list[i];
    return list[0] + " " + (used.length + 1);
  }
  function askName(Pl, fresh, after) {
    nameFor = Pl.id; nameAfter = after || null;
    $("namelabel").textContent = fresh ? "Name your new " + HH.P.lower(SP[Pl.species].name) : "Rename " + (Pl.name || "your plant");
    var input = $("nameinput");
    input.value = Pl.name || defaultName(Pl.species);
    var chips = $("namechips"); chips.innerHTML = "";
    var used = usedNames();
    SP[Pl.species].names.filter(function (n) { return used.indexOf(n) < 0 || n === Pl.name; }).forEach(function (n) {
      var b = document.createElement("button"); b.type = "button"; b.textContent = n;
      b.addEventListener("click", function () { input.value = n; });
      chips.appendChild(b);
    });
    closePanel();
    $("namebox").hidden = false;
    setTimeout(function () { input.focus(); input.select(); }, 50);
  }
  function confirmName() {
    var Pl = plantById(nameFor);
    if (Pl) {
      var v = $("nameinput").value.replace(/\s+/g, " ").trim().slice(0, 18);
      Pl.name = v || Pl.name || defaultName(Pl.species);
      save();
    }
    $("namebox").hidden = true;
    var after = nameAfter; nameAfter = null; nameFor = null;
    if (after) after(Pl);
  }
  $("nameok").addEventListener("click", confirmName);
  $("nameinput").addEventListener("keydown", function (e) { if (e.key === "Enter") confirmName(); });

  // ---------- letters ----------
  var letterQueue = [];
  function letter(title, bodyHtml, ok, alt) {
    letterQueue.push({ title: title, body: bodyHtml, ok: ok, alt: alt });
    if (letterQueue.length === 1) showLetter();
  }
  function showLetter() {
    var l = letterQueue[0];
    if (!l) { $("letter").hidden = true; return; }
    $("ltitle").textContent = W.salt(l.title);
    $("lbody").innerHTML = W.salt(l.body);
    $("lok").textContent = (l.ok && l.ok.label) || "Okay";
    var alt = $("lalt");
    alt.hidden = !l.alt;
    if (l.alt) alt.textContent = l.alt.label;
    $("letter").hidden = false;
    Snd.paper();
    setTimeout(function () { $("lok").focus(); }, 30);
  }
  function nextLetter(useAlt) {
    var l = letterQueue.shift();
    $("letter").hidden = true;
    var fn = l && (useAlt ? l.alt && l.alt.fn : l.ok && l.ok.fn);
    if (fn) fn();
    if (letterQueue.length) setTimeout(showLetter, 120);
  }
  $("lok").addEventListener("click", function () { nextLetter(false); });
  $("lalt").addEventListener("click", function () { nextLetter(true); });

  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }

  function welcomeLetter(wl) {
    var body = "";
    if (wl.kind === "chat") {
      body = '<div class="chat">' + wl.chat.map(function (m, i) {
        return '<div class="msg' + (i === wl.chat.length - 1 && wl.chat.length > 2 ? " me" : "") + '"><b>' + esc(m.who) + "</b>" + esc(m.text) + "</div>";
      }).join("") + "</div>";
    } else if (wl.kind === "minutes") {
      body = "<ol>" + wl.lines.map(function (x) { return "<li>" + esc(x) + "</li>"; }).join("") + "</ol>";
    } else {
      body = wl.lines.map(function (x) { return "<p>" + esc(x) + "</p>"; }).join("");
      if (wl.from && wl.kind === "note" && wl.title.indexOf("note from") < 0) body += "<p>— " + esc(wl.from) + "</p>";
    }
    if (wl.news && wl.news.length) body += '<div class="news">' + wl.news.map(function (x) { return "<p>" + esc(x) + "</p>"; }).join("") + "</div>";
    letter(wl.title, body, { label: "Hi, everyone" });
  }

  // ---------- intro ----------
  function startIntro() {
    if (mode === "week") { startWeekIntro(); return; }
    world = Sim.newWorld(clock());
    var now = clock();
    Sim.addPlant(world, "fiddle", 2, { boxed: true, g: 1.6, m: 0.06, pot: 0 });
    var J = Sim.addPlant(world, "pothos", 3, { jar: true, jarStart: now, rootAt: now + HOUR, rooted: 0, g: 0, m: 1 });
    J.name = "";
    save();
    letter("Welcome home",
      "<p>A box is on the windowsill. It's the fiddle-leaf fig you bought online at 1 a.m. It cost eighty dollars. You were very sure about it at the time.</p>" +
      "<p>Next to it, a pothos cutting in an old kombucha bottle, from your coworker. They have 14 of these.</p>" +
      "<p><b>Tap the box to open it.</b></p>", { label: "Let's see it" });
  }

  function unbox(Pl) {
    Sim.unbox(world, Pl);
    Snd.pop(); burstAt(Pl);
    askName(Pl, true, function (Pn) {
      toast(Pn.name + " is thirsty from the trip. Tap the watering can, tap the pot, then hold the pour button.", 7000);
    });
    save();
  }

  function finishIntro() {
    world.flags.intro = true;
    if (mode === "week") { finishWeekIntro(); return; }
    world.gifts.last = clock();
    save();
    setTimeout(function () {
      letter("That's the whole job", "<p>Water when they're thirsty. Move them into light they like. Tap anyone to hear how they're doing. <b>Little pictures above a plant say what it needs</b>: a drop for water, pruners or a trowel for that tool, a sun for better light.</p>" +
        "<p><b>This windowsill runs on the real clock.</b> Real hours, not game hours: roots take about an hour, a new leaf takes a few hours, a new plant turns up about twice a day. So close this and come back later: tonight, tomorrow, next week. <b>Nobody dies here.</b> They just get dramatic about it.</p>" +
        "<p><b>Goals</b>, up top, always says what's next and roughly when.</p>", { label: "Got it" });
    }, 1500);
  }

  // ---------- Housewarming: the one-week run ----------
  function startWeek() {
    if (mode === "long") { if (world && started) save(); longWorld = world; }
    closeAll(); letterQueue.length = 0; $("letter").hidden = true;
    putAway(); cancelMove();
    var d = new Date(); d.setHours(9, 0, 0, 0);
    mode = "week"; run = Week.newRun(d.getTime()); run.phase = "day";
    world = null; selected = null;
    started = true; $("hud").hidden = false; $("title").hidden = true;
    S.dirty = true;
    startIntro();
  }
  function leaveWeek() {
    mode = "long"; run = null;
    world = longWorld; longWorld = null;
    lastTick = 0; selected = null; S.dirty = true;
    $("hwday").hidden = true;
  }
  function startWeekIntro() {
    world = Sim.newWorld(run.now);
    var now = run.now;
    Sim.addPlant(world, "fiddle", 0, { boxed: true, g: 1.6, m: 0.06, pot: 0 }); // the dim corner, on purpose
    var J = Sim.addPlant(world, "pothos", 3, { jar: true, jarStart: now, rootAt: now + 20 * HOUR, rooted: 0, g: 0, m: 1 });
    J.name = "";
    letter("Housewarming",
      "<p>You just moved in. Your housewarming party is <b>Saturday night</b>, six days from now, and the windowsill is the first thing people will see.</p>" +
      "<p>Each day you'll learn one new thing, from watering to cuttings, so by Saturday you know the whole job. When you're done for the day, tap <b>Next day</b>. No timers: a day lasts as long as you like.</p>" +
      "<p>Your first plant just arrived. <b>Tap the box to open it.</b></p>", { label: "Let's see it" });
  }
  function finishWeekIntro() {
    setTimeout(function () {
      var f = world.plants.filter(function (p) { return p.species === "fiddle"; })[0];
      letter("Good start", "<p>" + esc(f ? f.name : "The fig") + " is watered. But " + esc(f ? f.name : "the fig") + " is in the dimmest corner of the sill, and fiddle-leaf figs want bright light. <b>Drag " + esc(f ? f.name : "it") + " to the sunny middle</b> (or open it and tap Move).</p>" +
        "<p><b>Little pictures above a plant say what it needs:</b> a drop means water it, a crossed-out drop means it's soggy (stop), a sun means wrong light, and pruners or a trowel mean grab that tool.</p>" +
        "<p>The pothos cutting in the bottle will have roots by tomorrow. Then you'll pot it.</p><p>That's Sunday. Tap <b>Next day</b>, up top, whenever you're ready. (Tap the day, up top, any time to see today's lesson again.)</p>", { label: "Got it" });
    }, 900);
  }
  function syncWeekHud(now) {
    checkLesson();
    var chip = $("hwday"), b = $("nextb");
    chip.hidden = false;
    var dl = run.over ? "Saturday night" : Week.dayName(run) + " · " + Week.toGo(run).replace(" to the party", " left");
    if (chip.textContent !== dl) chip.textContent = dl;
    b.hidden = !world || !world.flags.intro;
    var label = run.over ? "The party" : run.day === 6 ? "Start the party" : "Next day";
    if (b.textContent !== label) { b.textContent = label; b.setAttribute("aria-label", label); }
    var good = !run.over && allGood(now);
    b.classList.toggle("good", good || run.day === 6 || run.over);
    b.classList.remove("new");
    if (good && run.toldGood !== run.day && !can.held && $("letter").hidden) {
      run.toldGood = run.day;
      toast(run.day === 6 ? "Everyone looks great. Tap Start the party when you're ready." : "Everyone's set for " + Week.dayName(run) + ". Tap Next day when you're ready.", 5000);
      b.classList.remove("wiggle"); void b.offsetWidth; b.classList.add("wiggle");
    }
  }
  function nextDay() {
    if (!world || !run) return;
    if (run.over) { showParty(); return; }
    if (run.day === 6) { party(); return; }
    Snd.unlock(); putAway(); cancelMove(); closeAll(); $("toast").hidden = true;
    world.plants.forEach(function (Pl) { Pl.socialMul = Week.mulFor(Week.social(world, Pl, L)); });
    world.lastSeen = run.now;
    var leanBefore = {}; world.plants.forEach(function (Pl) { leanBefore[Pl.id] = Math.abs(Pl.lean || 0); });
    run.now += 24 * HOUR;
    var r = Sim.catchUp(world, run.now);
    run.day++;
    var news = [], leafy = [], rooted = [], bound = [];
    r.events.forEach(function (e) {
      var Pl = plantById(e.id); if (!Pl) return;
      if (e.type === "leaf" && leafy.indexOf(Pl) < 0) { Pl.newLeaf = true; Pl.heard = null; leafy.push(Pl); }
      if (e.type === "rooted") rooted.push(Pl);
      if (e.type === "rootbound" && bound.indexOf(Pl) < 0) bound.push(Pl);
    });
    if (leafy.length) news.push(names(leafy) + (leafy.length === 1 ? " grew a new leaf." : " grew new leaves."));
    rooted.forEach(function (Pl) { news.push("The " + HH.P.lower(SP[Pl.species].name) + " cutting has roots. Pot it with the trowel."); });
    var now = run.now;
    var thirsty = world.plants.filter(function (Pl) { return !Pl.jar && Pl.m < Sim.DRY && Pl.species !== "snake" && Pl.species !== "succulent"; });
    if (thirsty.length) news.push(names(thirsty) + (thirsty.length === 1 ? " is thirsty." : " are thirsty."));
    if (bound.length) news.push(names(bound) + (bound.length === 1 ? " has" : " have") + " outgrown " + (bound.length === 1 ? "its pot. Repot it with the trowel." : "their pots. Repot them with the trowel."));
    var feuds = {};
    world.plants.forEach(function (Pl) {
      var soc = Week.social(world, Pl, L);
      if (soc.hates.length && !feuds[soc.hates[0].id + ":" + Pl.id]) { feuds[Pl.id + ":" + soc.hates[0].id] = 1; news.push(Pl.name + " and " + soc.hates[0].name + " aren't speaking."); }
    });
    var lean = world.plants.filter(function (Pl) { return !Pl.jar && Pl.species !== "starter" && Math.abs(Pl.lean || 0) > 0.7 && leanBefore[Pl.id] <= 0.7; });
    if (lean.length) news.push(names(lean) + (lean.length === 1 ? " is" : " are") + " leaning toward the window. Turn the pot?");
    var body = news.length ? '<div class="news">' + news.slice(0, 6).map(function (x) { return "<p>" + esc(x) + "</p>"; }).join("") + "</div>" : "<p>A quiet night. Everyone just grew a little.</p>";
    var sp = Week.giftToday(run), gift = null;
    if (sp) {
      var spot = Sim.bestSpot(world, sp);
      if (spot == null) body += "<p>" + esc(W.GIFTS[sp]) + " There was no room on the sill, so it went to the neighbor in 4B. They're thrilled.</p>";
      else {
        gift = Sim.addPlant(world, sp, spot, { g: sp === "starter" ? 0.8 : 1.4, m: 0.7, pot: 0 });
        gift.name = defaultName(sp);
        body += "<p>" + esc(W.GIFTS[sp]) + "</p><p>Say hi to <b>" + esc(gift.name) + "</b>.</p>";
      }
    }
    gift = lessonSetup() || gift;
    var les = Week.lesson(run);
    if (les) body += '<div class="lesson"><b>Today: ' + esc(les.head) + "</b><p>" + W.salt(Week.lessonText(les, figOf(), null, whoOf())) + "</p></div>";
    Snd.paper();
    letter(Week.dayName(run) + " · " + Week.toGo(run), body, { label: gift ? "Hi, " + gift.name : "Okay" });
    if (gift) afterCountChange();
    S.dirty = true;
  }
  // ---------- Housewarming lessons: set each day up so its lesson can't be missed ----------
  function whoOf() { var p = run && plantById(run.repotId); return p ? p.name : null; }
  function figOf() { return world.plants.filter(function (p) { return p.species === "fiddle"; })[0] || null; }
  function lessonSetup() {
    var fig = figOf(), now = run.now, added = null;
    run.lessonTold = false;
    if (run.day === 2 && fig) fig.tired = Math.max(1, fig.tired || 0);
    if (run.day === 3) { // a monstera moves in next to the fig
      var spot = null;
      if (fig) {
        var me = L.spots[fig.spot];
        var near = Sim.spotsOpen(world).filter(function (sp) { var q = L.spots[sp]; return sp !== fig.spot && me && me.row !== "hook" && q.row === me.row && Math.abs(q.x - me.x) <= L.u * 1.6; });
        spot = near.filter(function (sp) { return !Sim.at(world, sp); })[0];
        if (spot == null && near.length) { // make room: the neighbor moves somewhere free
          var occ = Sim.at(world, near[0]), to = Sim.bestSpot(world, occ.species);
          if (to != null) { occ.spot = to; spot = near[0]; }
        }
      }
      if (spot == null) spot = Sim.bestSpot(world, "monstera");
      if (spot != null) {
        added = Sim.addPlant(world, "monstera", spot, { g: 1.6, m: 0.7, pot: 0 });
        added.name = defaultName("monstera");
      }
    }
    if (run.day === 4) { // someone needs a bigger pot: the fig if it still can, otherwise whoever's in the smallest pot
      var cand = world.plants.filter(function (p) { return !p.jar && !p.boxed && p.species !== "starter" && p.pot < 2; })
        .sort(function (a, b) { return (b.species === "fiddle") - (a.species === "fiddle") || a.pot - b.pot; })[0];
      if (cand) { run.repotId = cand.id; run.repotPot = cand.pot; cand.g = Math.max(cand.g, [2.5, 4.5][cand.pot]); }
    }
    if (run.day === 5) { // the coworker's overgrown pothos
      run.cutsBefore = world.records.cuttings || 0;
      var sp5 = Sim.bestSpot(world, "pothos");
      if (sp5 != null) { added = Sim.addPlant(world, "pothos", sp5, { g: 4.2, m: 0.7, pot: 1, big: true }); added.name = defaultName("pothos"); }
      else { var big = world.plants.filter(function (p) { return !p.jar && SP[p.species].cutting; }).sort(function (a, b) { return b.g - a.g; })[0]; if (big) { big.g = Math.max(big.g, 4.1); big.pot = Math.max(big.pot, 1); big.nextCut = 0; } }
    }
    return added; // nextDay shows the morning letter first, then any unlock
  }
  function showLesson() {
    if (!run || run.over) return;
    var les = Week.lesson(run); if (!les) return;
    Snd.paper();
    letter(Week.dayName(run) + ": " + les.head, "<p>" + W.salt(Week.lessonText(les, figOf(), null, whoOf())) + "</p>", { label: "Got it" });
  }
  function checkLesson() {
    if (mode !== "week" || !run || run.over || run.lessonTold) return;
    var les = Week.lesson(run);
    if (!les || !les.done || !les.done(world, figOf(), L, run)) return;
    run.lessonTold = true;
    setTimeout(function () { toast("Lesson done. " + Week.lessonText(les, figOf(), "praise", whoOf()), 5000); Snd.chime(); }, 700);
  }
  $("hwday").addEventListener("click", showLesson);

  function names(list) {
    var n = list.map(function (p) { return p.name || "the cutting"; });
    return n.length < 3 ? n.join(" and ") : n.slice(0, -1).join(", ") + " and " + n[n.length - 1];
  }
  function party() {
    Snd.unlock(); putAway(); cancelMove(); closeAll(); $("toast").hidden = true;
    run.over = true; run.phase = "dusk"; S.dirty = true;
    run.result = Week.party(world, L, run.now);
    Week.setBest(run.result.stars);
    Snd.chime();
    world.plants.forEach(function (Pl, i) { setTimeout(function () { burstAt(Pl); }, 150 * i); });
    setTimeout(showParty, 1200 + 150 * world.plants.length);
  }
  function showParty() {
    var R0 = run.result;
    var body = '<p class="stars" aria-label="' + R0.stars + ' out of 5">' + "★★★★★".slice(0, R0.stars) + '<span class="off">' + "★★★★★".slice(R0.stars) + "</span></p>" +
      "<p><b>" + esc(R0.title) + (/[.!?)]$/.test(R0.title) ? "" : ".") + "</b></p>" +
      '<div class="chat">' + R0.lines.map(function (x) { return '<div class="msg"><b>At the party</b>' + esc(x) + "</div>"; }).join("") + "</div>" +
      '<p class="fine">That was the training week. You know the whole job now. <b>My windowsill</b>, on the title screen, is the real thing: it runs on real hours, so plants grow while you\'re away, and there\'s a new seating puzzle every day.</p>' +
      '<div class="acts"><button type="button" class="btn" data-act="shelfie">Plant shelfie</button></div>';
    letter("The party", body, { label: "Play again", fn: startWeek }, { label: "Try the real-time windowsill", fn: function () { leaveWeek(); start(false); } });
  }
  $("lbody").addEventListener("click", function (e) {
    var b = e.target.closest && e.target.closest("[data-act]");
    if (b && b.dataset.act === "shelfie") shelfie();
    if (b && b.dataset.act === "sharedaily") shareToday();
  });

  // ---------- arrivals ----------
  function afterCountChange() {
    Sim.checkUnlocks(world).forEach(function (u) {
      letter(u === "shelf" ? "New: a window shelf" : "New: a hanging hook", "<p>" + esc(W.UNLOCKS[u]) + "</p><p>That's " + (u === "shelf" ? "two more spots, in softer light." : "one more spot, up in the window.") + "</p>", { label: "Nice" });
    });
  }

  function arrivals() {
    var G = Sim.maybeGift(world, clock());
    if (G) {
      G.name = defaultName(G.species);
      letter("Someone new", "<p>" + esc(W.GIFTS[G.species]) + "</p><p>Say hi to <b>" + esc(G.name) + "</b>. You can rename them any time.</p>", { label: "Hi, " + G.name });
      afterCountChange();
    }
    if (!world.flags.cardOffered && clock() - world.created > 7 * 24 * HOUR) {
      world.flags.cardOffered = true;
      var fern = world.plants.filter(function (p) { return p.species === "fern"; })[0];
      letter("Just in case", "<p>" + esc(fern ? fern.name : "Somebody") + " wrote down everyone's care instructions, just in case. It's a care card: a code that brings this whole windowsill to another phone or computer.</p><p>Browsers sometimes clear things out. A care card is how your plants survive that.</p>",
        { label: "Not now" }, { label: "Show me the care card", fn: openCard });
    }
    save();
  }

  // ---------- resume after time away ----------
  function resume() {
    if (!world || mode === "week") return;
    var r = Sim.catchUp(world, clock());
    lastTick = clock();
    r.events.forEach(function (e) {
      var Pl = plantById(e.id);
      if (Pl && e.type === "leaf") { Pl.newLeaf = true; Pl.heard = null; world.records.leaves++; }
    });
    if (world.flags.intro) {
      var wl = W.welcome(world, r.hours, r.events);
      if (wl) welcomeLetter(wl);
      arrivals();
    }
    save();
  }

  // ---------- menu, settings ----------
  var SHEETS = ["menu", "card", "journal", "namebox", "help", "settings", "goals", "codepad"];
  function closeAll() { closePanel(); SHEETS.forEach(function (id) { $(id).hidden = true; }); }
  function openMenu() {
    Snd.unlock(); putAway(); cancelMove(); closeAll(); $("menu").hidden = false; syncMenu();
    var wk = mode === "week";
    ["mcard", "mjournal", "mgoals"].forEach(function (id) { $(id).hidden = wk; });
    $("mreset").textContent = wk ? "Restart the week" : "Start over"; $("mreset").dataset.sure = "";
  }
  $("menub").addEventListener("click", openMenu);
  $("mclose").addEventListener("click", function () { $("menu").hidden = true; });
  $("mresume").addEventListener("click", function () { $("menu").hidden = true; });
  function syncMenu() {
    $("mstore").textContent = store.available ? "Your plants are saved in this browser. A care card keeps them safe if the browser clears its storage." : "This browser isn't keeping saves (a private window, maybe). Your plants are here until you close the tab. A care card will keep them.";
  }
  // How to play: the controls for every device, the one in use first
  function openHelp() {
    SHEETS.forEach(function (id) { $(id).hidden = true; });
    var box = $("htable"); box.innerHTML = "";
    box.appendChild(input.controlsTable({ actions: ["choose", "confirm", "back", "pause", "help", "mute"] }));
    $("help").hidden = false;
  }
  $("mhelp").addEventListener("click", openHelp);
  $("thelp").addEventListener("click", openHelp);
  $("hclose").addEventListener("click", function () { $("help").hidden = true; });
  // Settings: the studio's shared panel (sound, volume, text size, motion, swap confirm and back, rumble)
  function openSettings() {
    SHEETS.forEach(function (id) { $(id).hidden = true; });
    var box = $("spanel"); box.innerHTML = "";
    box.appendChild(ML.input.settingsPanel({ rows: ["sound", "volume", "text", "motion", "swap", "rumble"] }));
    syncSaltRow();
    $("settings").hidden = false;
  }
  $("msettings").addEventListener("click", openSettings);
  $("tsettings").addEventListener("click", openSettings);
  $("sclose").addEventListener("click", function () { $("settings").hidden = true; });
  ML.input.settings.onChange(function () { resize(); S.dirty = true; });
  // Full screen, where the browser has it (iPhones don't)
  (function () {
    var b = $("sfull"), root = document.documentElement;
    if (!root.requestFullscreen || !document.fullscreenEnabled) return;
    b.hidden = false;
    b.addEventListener("click", function () {
      var p = document.fullscreenElement ? document.exitFullscreen() : root.requestFullscreen();
      // some browsers want a key or click, not a controller button, to go full screen
      if (p && p.catch) p.catch(function () { toast("Press F11 for full screen.", 4000); });
    });
    document.addEventListener("fullscreenchange", function () { b.textContent = document.fullscreenElement ? "Leave full screen" : "Full screen"; });
  })();
  $("mquit").addEventListener("click", function () {
    save(); closeAll();
    if (mode === "week") leaveWeek();
    started = false; $("hud").hidden = true;
    if (world) $("go").textContent = "Back to my windowsill · real time";
    $("tnote").textContent = "";
    $("title").hidden = false;
  });
  $("mreset").addEventListener("click", function () {
    var b = $("mreset");
    if (mode === "week") { closeAll(); startWeek(); return; }
    if (b.dataset.sure !== "1") { b.dataset.sure = "1"; b.textContent = "Really start over? Tap again"; return; }
    b.dataset.sure = ""; b.textContent = "Start over";
    store.clear();
    closeAll();
    world = null;
    startIntro();
  });

  // ---------- the cheat: salty plants ----------
  // Up, up, down, down, left, right, left, right, B, A: on a keyboard, a controller's D-pad and buttons, or the
  // code pad (tap the game's name on the title screen five times). It uncensors the plants. Again turns it off.
  var CODE = "UUDDLRLRBA", codePos = 0, codeT = 0;
  function codeStep(k) {
    var t = performance.now();
    if (t - codeT > 5000) codePos = 0;
    codeT = t;
    if (k === CODE[codePos]) codePos++;
    else codePos = k === CODE[0] ? (codePos === 2 && k === "U" ? 2 : 1) : 0;
    if (codePos === CODE.length - 1 && document.activeElement && document.activeElement.blur) document.activeElement.blur(); // so the final A doesn't press a button
    showCodeProgress();
    if (codePos === CODE.length) { codePos = 0; setTimeout(toggleSalt, 60); return true; }
    return false;
  }
  function showCodeProgress() {
    var el = $("codeshow"); if (!el) return;
    var sym = { U: "↑", D: "↓", L: "←", R: "→", B: "B", A: "A" };
    el.textContent = codePos ? CODE.slice(0, codePos).split("").map(function (c) { return sym[c]; }).join(" ") : "…";
  }
  window.addEventListener("keydown", function (e) {
    var k = { ArrowUp: "U", ArrowDown: "D", ArrowLeft: "L", ArrowRight: "R", KeyB: "B", KeyA: "A" }[e.code];
    if (k && !(e.target && e.target.tagName === "INPUT")) codeStep(k);
  }, true);
  var padPrev = {};
  function pollCodePad() {
    var pads = navigator.getGamepads ? navigator.getGamepads() : [];
    for (var i = 0; i < pads.length; i++) {
      var g = pads[i]; if (!g) continue;
      [[12, "U"], [13, "D"], [14, "L"], [15, "R"], [1, "B"], [0, "A"]].forEach(function (m) {
        var down = !!(g.buttons[m[0]] && g.buttons[m[0]].pressed), id = i + ":" + m[0];
        if (down && !padPrev[id]) codeStep(m[1]);
        padPrev[id] = down;
      });
    }
  }
  function toggleSalt() {
    var first = !W.saltUnlocked();
    var on = !W.salty();
    W.setSalty(on);
    $("codepad").hidden = true;
    syncSaltRow();
    Snd.chime();
    if (on) {
      letter("Cheat activated: salty plants",
        "<p>The plants have been holding this in for a long time.</p>" +
        '<div class="chat">' +
        '<div class="msg"><b>The fern</b>Oh, thank [fuck]. Do you know how long I\'ve been holding that in? Since the porch.</div>' +
        '<div class="msg"><b>The pothos</b>WAIT WE CAN SAY [FUCK]?? sorry. sorry!! [FUCK]!!</div>' +
        '<div class="msg"><b>The snake plant</b>[Shit].</div>' +
        '<div class="msg"><b>The snake plant</b>That\'s all. I\'m good.</div>' +
        '<div class="msg"><b>The sourdough starter</b>*buuurp*</div>' +
        "</div><p>" + (first ? "Turn it off in Settings, or enter the code again." : "Enter the code again to turn it off.") + "</p>", { label: "Oh no" });
    } else toast("Salty plants off. The plants are being polite again. Through gritted leaves.", 5000);
    if (panelFor) { var Pl = plantById(panelFor); if (Pl) openPanel(Pl); }
  }
  function syncSaltRow() {
    var row = $("saltrow"); if (!row) return;
    row.hidden = !W.saltUnlocked();
    $("saltbtn").textContent = "Salty plants: " + (W.salty() ? "on" : "off");
    $("saltbtn").setAttribute("aria-pressed", W.salty() ? "true" : "false");
  }
  $("saltbtn").addEventListener("click", function () { W.setSalty(!W.salty()); syncSaltRow(); Snd.tap(); });
  // touch: tap the game's name five times on the title screen for the code pad
  var titleTaps = [];
  $("tname").addEventListener("click", function () {
    var t = performance.now();
    titleTaps = titleTaps.filter(function (x) { return t - x < 2500; }); titleTaps.push(t);
    if (titleTaps.length >= 5) { titleTaps = []; codePos = 0; showCodeProgress(); $("codepad").hidden = false; Snd.paper(); }
  });
  [].forEach.call(document.querySelectorAll("#codepad [data-k]"), function (b) {
    b.addEventListener("click", function () { Snd.tap(); codeStep(b.dataset.k); });
  });
  $("cpclose").addEventListener("click", function () { $("codepad").hidden = true; });

  // ---------- goals, what's coming, and the "all good" moment ----------
  var wasGood = false, goodToldAt = 0;
  function checkGoals() {
    if (!world || !world.flags.intro || mode === "week") return;
    Goals.ensure(world);
    var fresh = world.goals.fresh;
    var got = Goals.check(world);
    if (fresh) { // an older save meeting goals for the first time: tick them quietly, say it once
      world.goals.fresh = false;
      if (got.length) { world.goals.unseen = true; toast("New: goals. You've already done " + got.length + " of them. Tap Goals, up top.", 6000); }
      return;
    }
    if (!got.length) return;
    world.goals.unseen = true;
    var g = got[0];
    Snd.chime();
    toast("Goal done: " + g.text.charAt(0).toLowerCase() + g.text.slice(1) + ". You unlocked " + (g.pot ? "a new pot: " + Goals.POTS[g.pot].toLowerCase() + "." : Goals.DECOR[g.decor].toLowerCase() + " for the window.") + (got.length > 1 ? " (And " + (got.length - 1) + " more.)" : ""), 6500);
    var b = $("nextb"); b.classList.remove("wiggle"); void b.offsetWidth; b.classList.add("wiggle");
  }
  // Everyone's fine: nobody has a note waiting, nobody's thirsty or soggy, no box or rooted jar waiting.
  function allGood(now) {
    if (!world.flags.intro || !world.plants.length) return false;
    return world.plants.every(function (Pl) {
      if (Pl.boxed || (Pl.jar && Pl.rooted >= 1)) return false;
      if (Pl.jar) return true;
      var st = Sim.stateOf(Pl, now);
      if (st === "wet" || (st === "dry" && Pl.species !== "snake" && Pl.species !== "succulent")) return false;
      return !hasNote(Pl, now);
    });
  }
  function syncHud(now) {
    if (!world) return;
    if (mode === "week") { syncWeekHud(now); return; }
    $("hwday").hidden = true;
    var good = allGood(now), b = $("nextb");
    b.hidden = !world.flags.intro;
    var td = todayPuzzle(now), puzzle = td && !Daily.off(td) && !td.solved;
    var label = puzzle ? "Today's sill" : good ? "All good" : "Goals";
    b.setAttribute("aria-label", puzzle ? "Today's sill: today's puzzle, what's coming and your goals" : good ? "All good. See what's coming and your goals" : "Goals and what's coming");
    if (b.textContent !== label) b.textContent = label;
    b.classList.toggle("good", good);
    b.classList.toggle("new", !!(world.goals && world.goals.unseen) || !!(puzzle && !td.seen));
    if (good && !wasGood && now - goodToldAt > 20 * 60000 && !can.held) {
      goodToldAt = now;
      var nx = Goals.coming(world, now).filter(function (c) { return c.hours > 0.05 && c.hours < 900; })[0];
      toast("Everyone's good. Nothing happens for a while: this runs on real hours." + (nx ? " Next up: " + nx.text.charAt(0).toLowerCase() + nx.text.slice(1) + " Come back then." : " Come back later today."), 8000);
      b.classList.remove("wiggle"); void b.offsetWidth; b.classList.add("wiggle");
    }
    wasGood = good;
  }
  // ---------- Today's sill (the daily puzzle, real-time mode only) ----------
  var moodCache = {}, moodAt = 0;
  function todayPuzzle(now) {
    if (mode !== "long" || !world || !world.flags.intro) return null;
    var key = Daily.dateKey(now);
    var d = world.daily;
    var nPotted = world.plants.filter(function (p) { return !p.jar && !p.boxed; }).length;
    if (!d || d.date !== key || (d.few && nPotted >= 3)) {
      Sim.fixSpots(world); world.daily = d = Daily.make(world, L, now); moodCache = {}; save(); }
    return d;
  }
  function refreshMoods(now) {
    var d = todayPuzzle(now);
    moodCache = {};
    if (Daily.off(d) || d.solved) return d;
    Daily.moods(world, L, d).forEach(function (m) { if (m.why) moodCache[m.P.id] = m.why; });
    moodAt = performance.now();
    return d;
  }
  function checkSolved(now) {
    var d = refreshMoods(now);
    if (Daily.off(d) || d.solved) return;
    if (Daily.allHappy(world, L, d)) solveToday(d, now);
  }
  function solveToday(d, now) {
    d.solved = true; d.end = Daily.grid(world, L, d);
    world.dailyDays = (world.dailyDays || 0) + 1;
    var until = Daily.midnight(now);
    world.plants.forEach(function (Pl) { if (!Pl.jar) Pl.boostUntil = Math.max(Pl.boostUntil || 0, until); });
    moodCache = {};
    save();
    Snd.chime();
    world.plants.forEach(function (Pl, i) { setTimeout(function () { burstAt(Pl); }, 120 * i); });
    var st = Daily.story(world, d), happy = world.plants.filter(function (p) { return !p.jar && !p.boxed; });
    var who = happy[Math.floor(Math.random() * happy.length)];
    setTimeout(function () {
      letter("Today's sill: done", "<p><b>" + esc(st.head) + ".</b> Everyone's happy" + (d.moves ? ", in " + d.moves + (d.moves === 1 ? " move." : " moves.") : ".") + "</p>" +
        '<div class="chat"><div class="msg"><b>' + esc(who.name) + "</b>" + esc(W.pick(["[damn], we look good.", "ok this is the best the sill has ever looked. don't touch anything", "group photo. NOW. before someone [fucking] moves", "I'd like to thank the academy. and the window"])) + "</div></div>" +
        "<p>Everyone grows a little faster until midnight. A new one tomorrow; skip a day and nothing happens.</p>" +
        '<div class="acts"><button type="button" class="btn" data-act="sharedaily">Share today\'s sill</button></div>', { label: "Nice" });
    }, 900);
  }
  function shareToday() {
    var d = world && world.daily; if (!d || !d.solved) return;
    var text = Daily.share(world, L, d);
    if (navigator.share) { navigator.share({ text: text }).catch(function () {}); return; }
    if (navigator.clipboard) navigator.clipboard.writeText(text).then(function () { toast("Copied. Paste it in the group chat."); }, function () { toast(text, 9000); });
    else toast(text, 9000);
  }
  function renderToday(now) {
    var box = $("gtoday"), d = todayPuzzle(now);
    if (!d || d.stuck) { box.hidden = true; return; }
    box.hidden = false;
    if (d.few) {
      box.innerHTML = "<h3>Today's sill</h3><p class=\"fine\">A small daily puzzle starts once you have three potted plants: a twist each day, and you rearrange the sill until everyone's happy.</p>";
      return;
    }
    d.seen = true;
    var st = Daily.story(world, d);
    var html = "<h3>" + esc(st.head) + "</h3>";
    html += '<div class="chat">' + st.chat.map(function (c) { return '<div class="msg"><b>' + esc(c[0]) + "</b>" + esc(c[1]) + "</div>"; }).join("") + "</div>";
    if (d.solved) {
      html += '<p class="solved">✓ Solved' + (d.moves ? " in " + d.moves + (d.moves === 1 ? " move" : " moves") : "") + ". Everyone grows a little faster until midnight. New one tomorrow.</p>" +
        '<div class="acts"><button type="button" class="btn" data-act="sharedaily">Share today\'s sill</button></div>';
    } else {
      var moods = Daily.moods(world, L, d), sad = moods.filter(function (m) { return m.why; });
      html += "<p><b>" + (moods.length - sad.length) + " of " + moods.length + " happy.</b> " + (navMode() ? "Open a plant and choose Move to change its spot" : "Drag plants to new spots (drop one on another to swap)") + " until everyone is. Light, neighbors and today's twist all count.</p>";
      html += '<ul class="moods">' + sad.map(function (m) { return "<li><b>" + esc(m.P.name || "The cutting") + ":</b> " + esc(m.why) + "</li>"; }).join("") + "</ul>";
      if (d.easy) html += '<p class="fine">Easy one today: everyone already fits. Close this and they\'ll take a bow.</p>';
    }
    if (world.dailyDays) html += '<p class="fine">Days solved: ' + world.dailyDays + ". (Not a streak. Skip whenever.)</p>";
    box.innerHTML = W.salt(html);
  }
  $("goals").addEventListener("click", function (e) {
    var b = e.target.closest && e.target.closest("[data-act]");
    if (b && b.dataset.act === "sharedaily") shareToday();
  });

  function openGoals() {
    if (!world) return;
    Snd.unlock(); putAway(); cancelMove(); closeAll();
    $("toast").hidden = true;
    Goals.ensure(world);
    var now = clock();
    var good = allGood(now);
    var tdp = todayPuzzle(now);
    $("gtitle").textContent = !Daily.off(tdp) ? "Today's sill" : good ? "All good. Here's what's coming" : "What's coming";
    renderToday(now);
    var coming = Goals.coming(world, now).slice(0, 6);
    $("gcoming").innerHTML = coming.length ? coming.map(function (c) { return "<li>" + esc(c.text) + "</li>"; }).join("") : "<li>Quiet days ahead. The plants are just growing.</li>";
    var nDone = world.goals.done.length;
    $("ghead").textContent = "Goals · " + nDone + " of " + Goals.GOALS.length;
    $("glist").innerHTML = Goals.GOALS.map(function (g) {
      var d = Goals.isDone(world, g.id);
      return '<li class="' + (d ? "done" : "") + '"><span class="tick" aria-hidden="true">' + (d ? "✓" : "") + '</span><span class="what">' + esc(g.text) + (d ? '<span class="sr"> (done)</span>' : "") + '</span><span class="prize">' + esc(Goals.rewardName(g)) + "</span></li>";
    }).join("");
    var decor = Goals.decor(world), box = $("gdecor");
    box.innerHTML = "";
    decor.forEach(function (k) {
      var on = !world.decorOff[k];
      box.appendChild(actButton(Goals.DECOR[k] + ": " + (on ? "on" : "off"), function () {
        if (world.decorOff[k]) delete world.decorOff[k]; else world.decorOff[k] = true;
        save(); openGoals();
      }, on ? "go" : ""));
    });
    $("gdecorbox").hidden = !decor.length;
    world.goals.unseen = false;
    $("goals").hidden = false;
  }
  function dragTip() {
    var d = world && world.daily;
    if (!d || Daily.off(d) || d.solved || d.easy || world.flags.dragTip || mode !== "long") return;
    world.flags.dragTip = 1; save();
    setTimeout(function () { toast(navMode() ? "To move a plant: open it and choose Move, then pick a spot." : "Drag a plant to move it. Drop it on another plant to swap them.", 6000); }, 250);
  }
  $("gclose").addEventListener("click", dragTip);
  $("gok").addEventListener("click", dragTip);
  $("gok").addEventListener("click", function () { var d = world && world.daily; if (d && d.easy && !d.solved) checkSolved(clock()); });
  $("nextb").addEventListener("click", function () { if (mode === "week") nextDay(); else openGoals(); });
  $("mgoals").addEventListener("click", openGoals);
  $("gclose").addEventListener("click", function () { $("goals").hidden = true; });
  $("gok").addEventListener("click", function () { $("goals").hidden = true; });

  // ---------- window decor (goal rewards), drawn behind the plants ----------
  function drawDecor(t) {
    if (!world || !world.goals) return;
    var w = L.win, u = L.u, rm = reduceMotion();
    if (Goals.decorShown(world, "lights")) { // a sagging string of bulbs across the top of the window
      var n = Math.max(8, Math.round(w.w / (u * 0.35))), y0 = w.y + u * 0.08, sag = u * 0.25;
      ctx.beginPath();
      for (var i = 0; i <= 40; i++) { var k = i / 40; var x = w.x + w.w * k, y = y0 + Math.sin(k * Math.PI) * sag; if (!i) ctx.moveTo(x, y); else ctx.lineTo(x, y); }
      R.inkStroke(ctx, INK.green, Math.max(1, u * 0.012), 0.7);
      for (i = 1; i < n; i++) {
        var kk = i / n, bx = w.x + w.w * kk, by = y0 + Math.sin(kk * Math.PI) * sag + u * 0.04;
        var glow = phase === "night" || phase === "dusk";
        if (glow) { ctx.beginPath(); ctx.arc(bx, by, u * 0.07, 0, 7); R.ink(ctx, INK.yellow, 0.35 + (rm ? 0 : 0.15 * Math.sin(t * 2 + i))); }
        ctx.beginPath(); ctx.ellipse(bx, by, u * 0.022, u * 0.032, 0, 0, 7);
        R.paper(ctx); R.ink(ctx, [INK.pink, INK.yellow, INK.blue, INK.green][i % 4], glow ? 0.95 : 0.75);
      }
    }
    if (Goals.decorShown(world, "suncatcher")) { // hangs on a thread near the top left of the glass
      var sx = w.x + w.w * 0.12, sy = w.y + u * 0.55, r = u * 0.13, spin = rm ? 0 : Math.sin(t * 0.8) * 0.25;
      ctx.beginPath(); ctx.moveTo(sx, w.y); ctx.lineTo(sx, sy - r); R.inkStroke(ctx, INK.blue, 1, 0.6);
      ctx.save(); ctx.translate(sx, sy); ctx.scale(Math.cos(spin), 1);
      var cols = [INK.pink, INK.yellow, INK.blue, INK.green, INK.pink, INK.yellow];
      for (i = 0; i < 6; i++) {
        ctx.beginPath(); ctx.moveTo(0, 0);
        ctx.lineTo(Math.cos(i * Math.PI / 3) * r, Math.sin(i * Math.PI / 3) * r); ctx.lineTo(Math.cos((i + 1) * Math.PI / 3) * r, Math.sin((i + 1) * Math.PI / 3) * r); ctx.closePath();
        R.paper(ctx, 0.6); R.ink(ctx, cols[i], 0.6);
      }
      ctx.restore();
      if (phase === "day" || phase === "dawn") { // little rainbow spots on the wall
        for (i = 0; i < 5; i++) { ctx.beginPath(); ctx.arc(sx + u * (0.5 + i * 0.22), sy + u * (0.9 + (i % 2) * 0.15), u * 0.03, 0, 7); R.ink(ctx, cols[i], 0.35); }
      }
    }
    if (Goals.decorShown(world, "disco")) { // a disco ball over the middle of the window
      var dx = w.x + w.w * 0.5, dy = w.y + u * 0.6, dr = u * 0.14;
      ctx.beginPath(); ctx.moveTo(dx, w.y); ctx.lineTo(dx, dy - dr); R.inkStroke(ctx, INK.blue, 1.2, 0.7);
      ctx.beginPath(); ctx.arc(dx, dy, dr, 0, 7); R.paper(ctx); R.ink(ctx, INK.blue, 0.35);
      ctx.save(); ctx.beginPath(); ctx.arc(dx, dy, dr, 0, 7); ctx.clip();
      var off = rm ? 0 : (t * u * 0.05) % (dr * 0.4);
      ctx.beginPath();
      for (var gx = -dr * 1.4 + off; gx < dr; gx += dr * 0.4) { ctx.moveTo(dx + gx, dy - dr); ctx.lineTo(dx + gx, dy + dr); }
      for (var gy = -dr; gy < dr; gy += dr * 0.4) { ctx.moveTo(dx - dr, dy + gy); ctx.lineTo(dx + dr, dy + gy); }
      R.inkStroke(ctx, INK.blue, 1, 0.5);
      ctx.restore();
      var flash = rm ? 0.5 : (Math.sin(t * 3) + 1) / 2;
      for (i = 0; i < 4; i++) { // sparkles thrown on the wall
        var a = i * 1.7 + (rm ? 0 : t * 0.3), px = dx + Math.cos(a) * u * 1.4, py = dy + u * 0.4 + Math.sin(a) * u * 0.5;
        ctx.beginPath(); ctx.arc(px, py, u * 0.025, 0, 7); R.ink(ctx, i % 2 ? INK.pink : INK.yellow, 0.3 + 0.4 * flash);
      }
    }
    if (Goals.decorShown(world, "pigeon") && phase !== "night") { // sits on the window's middle rail, left side, looking in
      var px2 = w.x + w.w * 0.16, py2 = L.shelfY - u * 0.03, ps = u * 0.3, bob = rm ? 0 : (Math.sin(t * 1.3) > 0.8 ? ps * 0.12 : 0);
      ctx.beginPath(); ctx.ellipse(px2, py2 - ps * 0.32, ps * 0.42, ps * 0.28, 0, 0, 7); R.paper(ctx); R.ink(ctx, INK.blue, 0.4);
      ctx.beginPath(); ctx.ellipse(px2 - ps * 0.32, py2 - ps * 0.62 + bob, ps * 0.16, ps * 0.15, 0, 0, 7); R.paper(ctx); R.ink(ctx, INK.blue, 0.5);
      ctx.beginPath(); ctx.ellipse(px2 - ps * 0.3, py2 - ps * 0.48 + bob * 0.6, ps * 0.12, ps * 0.07, 0, 0, 7); R.ink(ctx, INK.green, 0.55); R.ink(ctx, INK.pink, 0.25);
      ctx.beginPath(); ctx.moveTo(px2 - ps * 0.46, py2 - ps * 0.63 + bob); ctx.lineTo(px2 - ps * 0.58, py2 - ps * 0.58 + bob); ctx.lineTo(px2 - ps * 0.46, py2 - ps * 0.57 + bob); R.ink(ctx, INK.yellow, 0.9); R.ink(ctx, INK.pink, 0.3);
      ctx.beginPath(); ctx.arc(px2 - ps * 0.36, py2 - ps * 0.65 + bob, ps * 0.025, 0, 7); R.ink(ctx, INK.blue, 0.95);
      ctx.beginPath(); ctx.moveTo(px2 + ps * 0.3, py2 - ps * 0.36); ctx.lineTo(px2 + ps * 0.6, py2 - ps * 0.2); ctx.lineTo(px2 + ps * 0.35, py2 - ps * 0.2); R.ink(ctx, INK.blue, 0.55);
    }
  }

  // journal
  $("mjournal").addEventListener("click", function () {
    closeAll();
    var html = P.ORDER.map(function (sp) {
      var seen = world.seen.indexOf(sp) >= 0;
      return '<li class="' + (seen ? "" : "no") + '"><b>' + (seen ? SP[sp].name : "???") + "</b>" + (seen ? "<i>" + SP[sp].latin + "</i>" : "Not yet") + "</li>";
    }).join("");
    $("jlist").innerHTML = html;
    var rc = world.records;
    var days = Math.max(1, Math.round((clock() - world.created) / (24 * HOUR)));
    $("jrec").textContent = "Day " + days + " of plant parenthood. Plants grown: " + rc.grown + ". New leaves: " + rc.leaves + ". Cuttings taken: " + rc.cuttings + ". Given away: " + rc.given + ". Repots: " + rc.repots + ". Splits: " + (rc.splits || 0) + ". Old leaves trimmed: " + (rc.trims || 0) + ".";
    $("journal").hidden = false;
  });
  $("jclose").addEventListener("click", function () { $("journal").hidden = true; });

  // ---------- care card ----------
  var pending = null;
  function openCard() {
    closeAll();
    $("card").hidden = false;
    $("ccode").value = "Writing it down…";
    $("cprev").textContent = ""; $("cload").hidden = true; $("cpaste").value = ""; pending = null;
    if (world) store.toCode(world).then(function (c) { $("ccode").value = c; });
    else $("ccode").value = "No plants yet. Paste a care card below to bring yours here.";
  }
  $("mcard").addEventListener("click", openCard);
  $("cclose").addEventListener("click", function () { $("card").hidden = true; });
  $("ccopy").addEventListener("click", function () {
    var v = $("ccode").value;
    (navigator.clipboard ? navigator.clipboard.writeText(v) : Promise.reject()).then(function () { toast("Copied. Paste it somewhere safe, like a note to yourself."); },
      function () { $("ccode").select(); document.execCommand && document.execCommand("copy"); toast("Copied (probably). Paste it somewhere safe."); });
  });
  $("cfile").addEventListener("click", function () {
    var blob = new Blob(["Houseplant Havoc care card\n" + new Date().toLocaleDateString("en-US") + "\n\n" + $("ccode").value + "\n"], { type: "text/plain" });
    var a = document.createElement("a");
    a.href = URL.createObjectURL(blob); a.download = "houseplant-havoc-care-card.txt";
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(function () { URL.revokeObjectURL(a.href); }, 2000);
  });
  function preview(text) {
    store.fromCode(text).then(function (r) {
      pending = r.data;
      var n = (r.data.plants || []).length;
      var d = r.savedAt ? new Date(r.savedAt).toLocaleDateString("en-US", { month: "short", day: "numeric" }) : "an unknown day";
      var names = (r.data.plants || []).map(function (p) { return p.name; }).filter(Boolean).slice(0, 5).join(", ");
      $("cprev").textContent = n + (n === 1 ? " plant" : " plants") + (names ? " (" + names + (n > 5 ? ", …" : "") + ")" : "") + ", written down " + d + "." + (world && world.plants.length ? " Your current windowsill gets replaced (it's kept as a backup)." : "");
      $("cload").hidden = false;
    }, function (e) { pending = null; $("cprev").textContent = e.message; $("cload").hidden = true; });
  }
  $("cread").addEventListener("click", function () { preview($("cpaste").value); });
  $("cpick").addEventListener("change", function () {
    var f = this.files && this.files[0]; if (!f) return;
    f.text().then(function (t) { $("cpaste").value = t.trim(); preview(t); });
  });
  $("cload").addEventListener("click", function () {
    if (!pending) return;
    world = pending; pending = null;
    world.lastSeen = world.lastSeen || clock();
    $("card").hidden = true;
    $("title").hidden = true;
    start(true);
  });

  // ---------- plant shelfie (share card) ----------
  $("mshare").addEventListener("click", shelfie);
  function shelfie() {
    closeAll();
    var w = 1200, h = 675;
    var oc = document.createElement("canvas"); oc.width = w; oc.height = h;
    var octx = oc.getContext("2d");
    var saveL = L, saveCtx = ctx;
    var Ls = S.computeLayout(w, h - 70), t0shelfie = performance.now() / 1000;
    ctx = octx; L = Ls;
    var bg = S.background(Ls, phase, 1);
    octx.drawImage(bg, 0, 0);
    S.sunPatch(octx, Ls, phase);
    if (world.unlocked.shelf) S.drawShelf(octx, Ls);
    if (world.unlocked.hook) S.drawHook(octx, Ls, 0);
    drawDecor(t0shelfie);
    var now = clock(), t = performance.now() / 1000;
    world.plants.slice().sort(function (a, b) { return rowZ(a.spot) - rowZ(b.spot); }).forEach(function (Pl) {
      var q = Ls.spots[Pl.spot]; drawPlantAt(Pl, q.x, q.y, Ls.u * q.s, t, now);
    });
    R.grainOver(octx, w, h - 70);
    // brand frame strip
    octx.fillStyle = "#EFE7D3"; octx.fillRect(0, h - 70, w, 70);
    octx.fillStyle = "#000"; octx.fillRect(0, h - 73, w, 3);
    octx.font = "800 30px Rubik, sans-serif"; octx.fillText(mode === "week" ? "My housewarming · Houseplant Havoc" : "My windowsill · Houseplant Havoc", 28, h - 25);
    octx.font = "500 22px Rubik, sans-serif"; octx.textAlign = "right"; octx.fillText("memoryleakgames.com", w - 28, h - 27);
    ctx = saveCtx; L = saveL; S.layout = saveL; S.dirty = true;
    resize();
    oc.toBlob(function (blob) {
      var file = new File([blob], "plant-shelfie.png", { type: "image/png" });
      if (navigator.canShare && navigator.canShare({ files: [file] })) {
        navigator.share({ files: [file], title: "My windowsill", text: "My windowsill in Houseplant Havoc. Nobody has died. Several have drafted wills." }).catch(function () {});
      } else {
        var a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = "plant-shelfie.png";
        document.body.appendChild(a); a.click(); a.remove();
        toast("Saved your plant shelfie.");
      }
    }, "image/png");
  }

  // ---------- start ----------
  function start(fromCard) {
    started = true;
    $("hud").hidden = false;
    if (!world) { startIntro(); return; }
    if (fromCard) { save(); toast("Everyone's here. They traveled well. Mostly."); }
    resume();
  }

  function boot() {
    resize();
    var r = store.load();
    var standalone = (window.matchMedia && matchMedia("(display-mode: standalone)").matches) || navigator.standalone === true;
    if (r.data) {
      world = r.data;
      $("go").textContent = "Back to my windowsill · real time";
      var n = world.plants.length;
      $("tnote").textContent = n + (n === 1 ? " plant is" : " plants are") + " waiting. Nobody's mad. (Somebody's a little mad.)";
      if (r.status === "recovered") $("tnote").textContent = "Your last save wouldn't open, so this picks up from the one just before it. Nobody lost a leaf.";
    } else if (r.status === "newer") {
      $("tnote").textContent = "Your plants were saved by a newer version of the game. Reload the page to see them.";
      $("go").disabled = true;
    } else if (r.status === "corrupt") {
      $("tnote").textContent = "Your saved plants wouldn't open, and neither did the backup. If you have a care card, it'll bring them back: tap “Have a care card?”";
    } else if (r.status === "nostore") {
      $("tnote").textContent = "This browser won't keep your plants after you close it (a private window, maybe). A care card can bring them back.";
    } else if (standalone) {
      $("tnote").textContent = "Bringing plants over from Safari? Tap “Have a care card?” and paste yours.";
    }
    $("go").addEventListener("click", function () { Snd.unlock(); $("title").hidden = true; if (mode === "week") leaveWeek(); start(false); });
    $("goweek").addEventListener("click", function () { Snd.unlock(); $("title").hidden = true; startWeek(); });
    var best = Week.best();
    if (best) $("goweek").textContent = "Housewarming · 5 minutes (best: " + "★★★★★".slice(0, best) + ")";
    $("havecard").addEventListener("click", function () { Snd.unlock(); openCard(); });
    requestAnimationFrame(frame);
  }

  // debug hooks for testing (time travel); harmless in play
  HH.debug = {
    get world() { return world; },
    get can() { return can; }, get drag() { return drag; }, get started() { return started; },
    get selected() { return selected; }, get moveMode() { return moveMode; }, get run() { return run; }, get mode() { return mode; },
    nextDay: function () { nextDay(); }, startWeek: function () { startWeek(); }, today: function () { return todayPuzzle(clock()); }, move: function (Pl, spot) { doMove(Pl, spot); }, tool: function () { return heldTool; }, bubble: function () { nextBubbleAt = 0; return bubble; }, sel: function () { return selected; }, checkSolved: function () { checkSolved(clock()); },
    away: function (hours) { if (world) { world.lastSeen -= hours * HOUR; world.plants.forEach(function (p) { if (p.jar) { p.jarStart -= hours * HOUR; p.rootAt -= hours * HOUR; } if (p.nextCut) p.nextCut -= hours * HOUR; }); world.gifts.last -= hours * HOUR; world.created -= hours * HOUR; resume(); } },
    save: save,
    step: function (n, ms) { var ts = performance.now(); for (var i = 0; i < (n || 1); i++) { ts += (ms || 16); update(ts); } }
  };

  boot();
})();
