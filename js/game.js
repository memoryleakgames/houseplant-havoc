/* Houseplant Havoc: the windowsill, input, panels and saving. */
(function () {
  var HH = window.HH, R = HH.R, INK = R.INK, S = HH.S, P = HH.P, Sim = HH.Sim, W = HH.W, Snd = HH.Snd;
  var SP = P.SPECIES, HOUR = Sim.HOUR;
  var BUILD = "2026-12-09";

  var $ = function (id) { return document.getElementById(id); };
  var cv = $("c"), ctx = cv.getContext("2d");
  var dpr = 1, L = null;

  var store = ML.save.create({ game: "hh", version: 1, build: BUILD, migrations: {}, skip: ["_box", "_top", "state", "hanging", "rootbound"] });
  var world = null;
  var started = false;
  var selected = null;     // plant id with keyboard focus or open panel
  var panelFor = null;     // plant shown in the panel
  var drag = null;         // { kind: "can" | "plant", ... }
  var can = { x: 0, y: 0, home: true, tilt: 0, pouring: null };
  var fx = [];             // short-lived effects
  var lastFrame = 0, lastSave = 0, lastTick = 0;
  var night = false, phase = "day";

  // ---------- saving ----------
  function save() {
    if (!world) return;
    world.lastSeen = Date.now();
    store.write(world);
    lastSave = performance.now();
  }
  document.addEventListener("visibilitychange", function () { if (document.hidden) save(); else if (started) resume(); });
  window.addEventListener("pagehide", save);

  // ---------- toast ----------
  var toastT = 0;
  function toast(msg, ms) {
    var t = $("toast");
    t.textContent = msg; t.hidden = false;
    clearTimeout(toastT);
    toastT = setTimeout(function () { t.hidden = true; }, ms || 4200);
  }

  // ---------- layout ----------
  function resize() {
    dpr = Math.min(2, window.devicePixelRatio || 1);
    var w = window.innerWidth, h = window.innerHeight;
    cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr);
    L = S.computeLayout(w, h);
    can.home = true;
  }
  window.addEventListener("resize", resize);

  function spotXY(spot) { return L.spots[spot]; }
  function plantById(id) { if (!world) return null; for (var i = 0; i < world.plants.length; i++) if (world.plants[i].id === id) return world.plants[i]; return null; }
  function sizeAt(spot) { return L.u * L.spots[spot].s; }

  // ---------- drawing ----------
  function drawCan(x, y, tilt, s) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(tilt);
    var w = s * 0.42, h = s * 0.3;
    // body
    ctx.beginPath(); ctx.rect(-w / 2, -h, w, h); R.ink(ctx, INK.blue, 0.75);
    ctx.beginPath(); ctx.rect(-w / 2, -h, w * 0.35, h); R.tone(ctx, INK.blue, 0.4, Math.max(3, s * 0.03), 0.8);
    // spout
    ctx.beginPath(); ctx.moveTo(w / 2 - 2, -h * 0.35); ctx.lineTo(w / 2 + s * 0.28, -h * 1.15); ctx.lineTo(w / 2 + s * 0.3, -h * 1.05); ctx.lineTo(w / 2 - 2, -h * 0.12); ctx.closePath();
    R.ink(ctx, INK.blue, 0.8);
    ctx.beginPath(); ctx.ellipse(w / 2 + s * 0.3, -h * 1.12, s * 0.035, s * 0.05, 0.6, 0, 7); R.ink(ctx, INK.blue, 0.9);
    // handle
    ctx.beginPath(); ctx.arc(-w * 0.1, -h, h * 0.55, Math.PI, 0);
    R.inkStroke(ctx, INK.blue, Math.max(3, s * 0.04), 0.8);
    // a pink label, because it was on sale
    ctx.beginPath(); ctx.rect(-w * 0.1, -h * 0.7, w * 0.4, h * 0.35); R.ink(ctx, INK.pink, 0.7);
    ctx.restore();
    return { tipX: x + Math.cos(tilt) * (w / 2 + s * 0.3) - Math.sin(tilt) * (-h * 1.12), tipY: y + Math.sin(tilt) * (w / 2 + s * 0.3) + Math.cos(tilt) * (-h * 1.12) };
  }

  function drawBox(x, y, s, t) { // the delivery box (intro)
    var w = s * 0.62, h = s * 0.5, wob = Math.sin(t * 3) * 0.02;
    ctx.save(); ctx.translate(x, y); ctx.rotate(wob);
    ctx.beginPath(); ctx.rect(-w / 2, -h, w, h); R.ink(ctx, INK.yellow, 0.7); R.ink(ctx, INK.pink, 0.3);
    ctx.beginPath(); ctx.rect(-w / 2, -h, w, h * 0.12); R.ink(ctx, INK.pink, 0.3);
    ctx.beginPath(); ctx.rect(-w * 0.08, -h, w * 0.16, h); R.ink(ctx, INK.blue, 0.25);
    ctx.beginPath(); ctx.rect(-w * 0.32, -h * 0.6, w * 0.3, h * 0.22); R.paper(ctx, 0.9);
    ctx.font = "800 " + Math.round(s * 0.07) + "px Rubik, sans-serif"; ctx.fillStyle = INK.pink; ctx.globalAlpha = 0.9;
    ctx.fillText("FRAGILE", -w * 0.3, -h * 0.44);
    ctx.fillStyle = INK.blue; ctx.fillText("this side up ↑", w * 0.05, -h * 0.2);
    // a leaf poking out the top
    ctx.globalAlpha = 1;
    P.leaf(ctx, w * 0.1, -h, -0.3, "violin", s * 0.2, s * 0.14);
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

  function hasNote(Pl, now) {
    if (Pl.boxed) return true;
    if (Pl.jar) return Pl.rooted >= 1 && Pl.heard !== "rooted";
    var st = Sim.stateOf(Pl, now);
    var key = st || (Sim.isRootbound(Pl) ? "rootbound" : (Pl.newLeaf ? "newleaf" : null));
    return key != null && Pl.heard !== key;
  }

  function drawPlantAt(Pl, x, y, s, t, now) {
    Pl.state = Sim.stateOf(Pl, now);
    Pl.rootbound = Sim.isRootbound(Pl);
    Pl.hanging = Pl.spot === 8;
    if (Pl.boxed) { drawBox(x, y, s, t); Pl._box = { x: x - s * 0.35, y: y - s * 0.6, w: s * 0.7, h: s * 0.6 }; Pl._top = y - s * 0.6; return; }
    P.draw(ctx, Pl, x, y, s, t, { night: night });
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

    // empty-spot hints while dragging a plant
    if (drag && drag.kind === "plant" && drag.moved) {
      Sim.spotsOpen(world).forEach(function (sp) {
        var q = spotXY(sp), s = sizeAt(sp);
        ctx.beginPath(); ctx.ellipse(q.x, q.y - 2, s * 0.3, s * 0.06, 0, 0, 7);
        R.tone(ctx, sp === drag.target ? INK.pink : INK.blue, sp === drag.target ? 0.7 : 0.35, 4, 0.9);
      });
    }

    // draw back rows first
    var order = world.plants.slice().sort(function (a, b) { return rowZ(a.spot) - rowZ(b.spot); });
    order.forEach(function (Pl) {
      if (drag && drag.kind === "plant" && drag.id === Pl.id && drag.moved) return;
      var q = spotXY(Pl.spot), s = sizeAt(Pl.spot);
      var x = q.x + (Pl.spot === 8 ? sway8 : 0);
      if (Pl.id === selected) {
        ctx.beginPath(); ctx.ellipse(x, q.y - 2, s * 0.36, s * 0.07, 0, 0, 7);
        R.tone(ctx, INK.pink, 0.6, 4, 1);
      }
      drawPlantAt(Pl, x, q.y, s, t, now);
      if (hasNote(Pl, now)) drawNote(x + s * 0.28, (Pl._top || q.y - s) + s * 0.05, s, t, Pl.seed);
    });
    if (drag && drag.kind === "plant" && drag.moved) {
      var Pd = plantById(drag.id);
      if (Pd) drawPlantAt(Pd, drag.x, drag.y + sizeAt(Pd.spot) * 0.3, L.u, t, now);
    }

    // effects (falling drops, leaves, sparkles)
    fx = fx.filter(function (f) { return t - f.t0 < f.life; });
    fx.forEach(function (f) {
      var k = (t - f.t0) / f.life;
      if (f.kind === "drop") {
        ctx.beginPath(); ctx.ellipse(f.x + f.vx * k, f.y + f.dist * k * k, 2.2, 3.4, 0, 0, 7); R.ink(ctx, INK.blue, 0.8 * (1 - k * 0.5));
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
    if (can.home) { can.x = L.can.x; can.y = L.can.y; }
    var tip = drawCan(can.x, can.y, can.tilt, cs);
    if (can.pouring) {
      var Pp = plantById(can.pouring);
      if (Pp) {
        var q2 = spotXY(Pp.spot), soilY = q2.y - P.potDims(Pp.pot, sizeAt(Pp.spot)).h * 0.95;
        ctx.beginPath(); ctx.moveTo(tip.tipX, tip.tipY); ctx.quadraticCurveTo(tip.tipX + cs * 0.05, (tip.tipY + soilY) / 2, q2.x, soilY);
        R.inkStroke(ctx, INK.blue, Math.max(2, cs * 0.025), 0.55);
        if (Math.random() < 0.5) fx.push({ kind: "drop", x: q2.x + (Math.random() - 0.5) * cs * 0.1, y: soilY - cs * 0.05, vx: (Math.random() - 0.5) * 20, dist: cs * 0.05, t0: t, life: 0.35 });
      }
    }

    // night: the room dims a little; the print stays readable
    if (phase === "night") { R.rect(ctx, 0, 0, L.W, L.H); R.ink(ctx, INK.blue, 0.12); }
    R.grainOver(ctx, L.W, L.H);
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
    var now = Date.now();
    if (world && started) {
      var dt = lastTick ? (now - lastTick) / HOUR : 0;
      lastTick = now;
      if (dt > 0 && dt < 0.5) {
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
    }
    var d = new Date();
    var ph = S.phase(d);
    if (ph !== phase) { phase = ph; S.dirty = true; }
    night = d.getHours() >= 21 || d.getHours() < 6;
    render(t, now);
    lastFrame = t;
  }

  function handleLiveEvents(evs) {
    evs.forEach(function (e) {
      var Pl = plantById(e.id); if (!Pl) return;
      if (e.type === "rooted") { toast("A cutting has roots now. Tap its jar to pot it."); Snd.chime(); save(); }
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
  function hitCan(x, y) {
    var cx = can.x, cy = can.y - L.u * 0.15;
    return Math.abs(x - cx) < L.u * 0.38 && Math.abs(y - cy) < L.u * 0.3;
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

  cv.addEventListener("pointerdown", function (e) {
    if (!started || !world) return;
    Snd.unlock();
    var p = pos(e);
    try { cv.setPointerCapture(e.pointerId); } catch (err) {}
    if (hitCan(p.x, p.y)) {
      drag = { kind: "can", dx: can.x - p.x, dy: can.y - p.y };
      can.home = false;
      closePanel();
      return;
    }
    var Pl = hitPlant(p.x, p.y);
    if (Pl) drag = { kind: "plant", id: Pl.id, sx: p.x, sy: p.y, x: p.x, y: p.y, moved: false, target: null };
    else { closePanel(); selected = null; }
  });
  cv.addEventListener("pointermove", function (e) {
    if (!drag) return;
    var p = pos(e);
    if (drag.kind === "can") {
      can.x = p.x + drag.dx; can.y = p.y + drag.dy;
      var Pl = plantUnderCan(can.x, can.y);
      if (Pl && Pl.id !== can.pouring) { can.pouring = Pl.id; Snd.pourStart(); }
      else if (!Pl && can.pouring) { can.pouring = null; Snd.pourStop(); }
      can.tilt = can.pouring ? 0.55 : 0.1;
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
    var d = drag; drag = null;
    if (d.kind === "can") {
      if (can.pouring) {
        var Pl = plantById(can.pouring);
        Snd.pourStop();
        can.pouring = null;
        if (Pl) afterWatering(Pl);
        save();
      }
      can.home = true; can.tilt = 0;
    } else if (d.kind === "plant") {
      var Pd = plantById(d.id);
      if (!Pd) return;
      if (d.moved) {
        if (d.target != null && d.target !== Pd.spot) doMove(Pd, d.target);
      } else tapPlant(Pd);
    }
  }
  cv.addEventListener("pointerup", endDrag);
  cv.addEventListener("pointercancel", endDrag);

  function afterWatering(Pl) {
    if (!world.flags.intro && Pl.species === "fiddle") finishIntro();
    var st = Sim.stateOf(Pl, Date.now());
    if (Pl.species === "succulent" && Pl.m > 0.9 && st !== "wet") toast(Pl.name + ": “That's plenty. That's more than plenty. Namaste.”");
  }

  function doMove(Pl, spot) {
    var r = Sim.move(world, Pl, spot, Date.now());
    if (!r) return;
    Snd.rustle();
    Pl.heard = null;
    var st = Sim.stateOf(Pl, Date.now());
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

  // keyboard: arrows to pick a plant, Enter for its panel, W (hold) to water, Escape to close
  var keyPour = null;
  window.addEventListener("keydown", function (e) {
    if (!started || !world) return;
    if (e.target && (e.target.tagName === "INPUT" || e.target.tagName === "TEXTAREA")) return;
    var list = world.plants.slice().sort(function (a, b) { return spotXY(a.spot).x - spotXY(b.spot).x || rowZ(a.spot) - rowZ(b.spot); });
    var i = list.findIndex(function (p) { return p.id === selected; });
    if (e.key === "ArrowRight" || e.key === "ArrowDown") { selected = list[(i + 1) % list.length].id; if (panelFor) openPanel(plantById(selected)); e.preventDefault(); }
    else if (e.key === "ArrowLeft" || e.key === "ArrowUp") { selected = list[(i - 1 + list.length) % list.length].id; if (panelFor) openPanel(plantById(selected)); e.preventDefault(); }
    else if ((e.key === "Enter" || e.key === " ") && selected && document.activeElement === document.body) { tapPlant(plantById(selected)); e.preventDefault(); }
    else if ((e.key === "w" || e.key === "W") && selected && !keyPour) {
      var Pl = plantById(selected);
      if (Pl && !Pl.jar && !Pl.boxed) {
        keyPour = Pl.id; can.home = false;
        var q = spotXY(Pl.spot);
        can.x = q.x - L.u * 0.25; can.y = q.y - P.potDims(Pl.pot, sizeAt(Pl.spot)).h - L.u * 0.35; can.tilt = 0.55;
        can.pouring = Pl.id; Snd.pourStart();
      }
    } else if (e.key === "Escape") { closeAll(); }
  });
  window.addEventListener("keyup", function (e) {
    if ((e.key === "w" || e.key === "W") && keyPour) {
      var Pl = plantById(keyPour); keyPour = null;
      can.pouring = null; can.home = true; can.tilt = 0; Snd.pourStop();
      if (Pl) afterWatering(Pl);
      save();
    }
  });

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
    if (Sim.isRootbound(Pl)) c.push(["warn", "Root-bound: needs a bigger pot"]);
    if (Math.abs(Pl.lean || 0) > 0.7 && !feed) c.push(["info minor", "Leaning toward the light"]);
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
    var now = Date.now();
    var st = Sim.stateOf(Pl, now);
    if (Pl.jar) $("pquote").textContent = Pl.rooted >= 1 ? "Roots! Little white ones. You did this. (Water did this. You helped.)" : "It's a stem in a jar. It's figuring things out. Aren't we all.";
    else {
      var key = st || (Sim.isRootbound(Pl) ? "rootbound" : (Pl.newLeaf ? "newleaf" : null));
      var line = Pl.newLeaf && !st ? W.pick(W.LINES[Pl.species].newleaf) : W.say(Pl, st, night, (Pl.seed + Math.floor(now / (HOUR * 3))));
      $("pquote").textContent = "“" + W.fill(line, Pl) + "”";
      Pl.heard = key; Pl.newLeaf = false;
      if (Pl.species === "starter") Snd.glorp(); else Snd.paper();
    }
    if (Pl.jar && Pl.rooted >= 1) Pl.heard = "rooted";
    refreshPanel();
    $("panel").classList.toggle("right", !L.portrait && spotXY(Pl.spot).x < L.W / 2);
    $("panel").classList.toggle("top", L.portrait);
    $("panel").hidden = false;
  }

  function refreshPanel() {
    var Pl = plantById(panelFor);
    if (!Pl) { closePanel(); return; }
    var now = Date.now(), sp = SP[Pl.species];
    $("pname").textContent = Pl.name || sp.name;
    $("pkind").innerHTML = (Pl.jar ? "A " + sp.name.toLowerCase() + " cutting · " : sp.name + " · ") + "<i>" + sp.latin + "</i>";
    var chips = statusChips(Pl, now);
    var html = chips.map(function (c) { return '<span class="chip ' + c[0] + '">' + c[1] + "</span>"; }).join("");
    if ($("pstatus").innerHTML !== html) $("pstatus").innerHTML = html;
    if (refreshPanel.sig === sigOf(Pl, now)) return;
    refreshPanel.sig = sigOf(Pl, now);
    var acts = $("pacts"); acts.innerHTML = "";
    if (Pl.jar) {
      if (Pl.rooted >= 1) {
        acts.appendChild(actButton("Pot it", function () { potJar(Pl); }, "go"));
        acts.appendChild(actButton("Give it away", function () { giveAway(Pl); }));
      } else acts.appendChild(actButton("Give it away", function () { giveAway(Pl); }));
      return;
    }
    if (Sim.isRootbound(Pl)) acts.appendChild(actButton("Repot (bigger pot)", function () { repot(Pl); }, "go"));
    if (Pl.species !== "starter") acts.appendChild(actButton("Turn the pot", function () { turn(Pl); }));
    if (Sim.canCut(Pl, now)) acts.appendChild(actButton("Take a cutting", function () { cutting(Pl); }));
    acts.appendChild(actButton(Pl.species === "starter" ? "Check the bubbles" : "Moisture meter", function () { meter(Pl); }));
    acts.appendChild(actButton("Give away", function () { giveAwayAsk(Pl); }));
  }
  function sigOf(Pl, now) { return [Pl.id, Pl.jar, Pl.rooted >= 1, Sim.isRootbound(Pl), Sim.canCut(Pl, now), Pl.pot].join("|"); }

  function closePanel() { $("panel").hidden = true; panelFor = null; refreshPanel.sig = null; }
  $("pclose").addEventListener("click", closePanel);
  $("pname").addEventListener("click", function () { var Pl = plantById(panelFor); if (Pl) askName(Pl, false); });

  function turn(Pl) {
    Sim.turn(world, Pl);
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
  function cutting(Pl) {
    var r = Sim.cut(world, Pl, Date.now());
    if (!r) return;
    Snd.rustle();
    if (r.noroom) toast("No room on the sill, so you gave the cutting to a coworker. They now have 14 plants. You did that.", 5000);
    else { toast("Cutting taken. It's in a jar of water now. Give it a day or so to grow roots.", 4500); afterCountChange(); }
    refreshPanel.sig = null; refreshPanel();
    save();
  }
  function potJar(Pl) {
    if (!Sim.potJar(world, Pl)) return;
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
    $("namelabel").textContent = fresh ? "Name your new " + SP[Pl.species].name.toLowerCase() : "Rename " + (Pl.name || "your plant");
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
    $("ltitle").textContent = l.title;
    $("lbody").innerHTML = l.body;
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
    world = Sim.newWorld(Date.now());
    var now = Date.now();
    Sim.addPlant(world, "fiddle", 2, { boxed: true, g: 1.2, m: 0.06, pot: 0 });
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
      toast(Pn.name + " is thirsty from the trip. Drag the watering can over the pot and hold to water.", 7000);
    });
    save();
  }

  function finishIntro() {
    world.flags.intro = true;
    world.gifts.last = Date.now();
    save();
    setTimeout(function () {
      letter("That's the whole job", "<p>Water when they're thirsty. Move them into light they like. Tap anyone to hear how they're doing. Repot them when roots poke out the bottom.</p>" +
        "<p>The plants grow in real time, so come back whenever: later today, next week, next year. <b>Nobody dies here.</b> They just get dramatic about it.</p>" +
        "<p>The cutting in the kombucha bottle should have roots in about an hour.</p>", { label: "Got it" });
    }, 1500);
  }

  // ---------- arrivals ----------
  function afterCountChange() {
    Sim.checkUnlocks(world).forEach(function (u) {
      letter(u === "shelf" ? "New: a window shelf" : "New: a hanging hook", "<p>" + esc(W.UNLOCKS[u]) + "</p><p>That's " + (u === "shelf" ? "two more spots, in softer light." : "one more spot, up in the window.") + "</p>", { label: "Nice" });
    });
  }

  function arrivals() {
    var G = Sim.maybeGift(world, Date.now());
    if (G) {
      G.name = defaultName(G.species);
      letter("Someone new", "<p>" + esc(W.GIFTS[G.species]) + "</p><p>Say hi to <b>" + esc(G.name) + "</b>. You can rename them any time.</p>", { label: "Hi, " + G.name });
      afterCountChange();
    }
    if (!world.flags.cardOffered && Date.now() - world.created > 7 * 24 * HOUR) {
      world.flags.cardOffered = true;
      var fern = world.plants.filter(function (p) { return p.species === "fern"; })[0];
      letter("Just in case", "<p>" + esc(fern ? fern.name : "Somebody") + " wrote down everyone's care instructions, just in case. It's a care card: a code that brings this whole windowsill to another phone or computer.</p><p>Browsers sometimes clear things out. A care card is how your plants survive that.</p>",
        { label: "Not now" }, { label: "Show me the care card", fn: openCard });
    }
    save();
  }

  // ---------- resume after time away ----------
  function resume() {
    if (!world) return;
    var r = Sim.catchUp(world, Date.now());
    lastTick = Date.now();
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
  function closeAll() { closePanel(); ["menu", "card", "journal", "namebox"].forEach(function (id) { $(id).hidden = true; }); }
  $("menub").addEventListener("click", function () { Snd.unlock(); closeAll(); $("menu").hidden = false; syncMenu(); });
  $("mclose").addEventListener("click", function () { $("menu").hidden = true; });
  function syncMenu() {
    $("msound").textContent = "Sound: " + (Snd.muted ? "off" : "on");
    $("msound").setAttribute("aria-pressed", String(!Snd.muted));
    var big = document.body.classList.contains("big");
    $("mtext").textContent = "Bigger text: " + (big ? "on" : "off");
    $("mtext").setAttribute("aria-pressed", String(big));
    $("mstore").textContent = store.available ? "Your plants are saved in this browser. A care card keeps them safe if the browser clears its storage." : "This browser isn't keeping saves (a private window, maybe). Your plants are here until you close the tab. A care card will keep them.";
  }
  $("msound").addEventListener("click", function () { Snd.setMuted(!Snd.muted); syncMenu(); });
  $("mtext").addEventListener("click", function () {
    var big = !document.body.classList.contains("big");
    document.body.classList.toggle("big", big);
    try { localStorage.setItem("hh.text", big ? "big" : ""); } catch (e) {}
    syncMenu();
  });
  try { if (localStorage.getItem("hh.text") === "big") document.body.classList.add("big"); } catch (e) {}
  $("mreset").addEventListener("click", function () {
    var b = $("mreset");
    if (b.dataset.sure !== "1") { b.dataset.sure = "1"; b.textContent = "Really start over? Tap again"; return; }
    b.dataset.sure = ""; b.textContent = "Start over";
    store.clear();
    closeAll();
    world = null;
    startIntro();
  });

  // journal
  $("mjournal").addEventListener("click", function () {
    closeAll();
    var html = P.ORDER.map(function (sp) {
      var seen = world.seen.indexOf(sp) >= 0;
      return '<li class="' + (seen ? "" : "no") + '"><b>' + (seen ? SP[sp].name : "???") + "</b>" + (seen ? "<i>" + SP[sp].latin + "</i>" : "Not yet") + "</li>";
    }).join("");
    $("jlist").innerHTML = html;
    var rc = world.records;
    var days = Math.max(1, Math.round((Date.now() - world.created) / (24 * HOUR)));
    $("jrec").textContent = "Day " + days + " of plant parenthood. Plants grown: " + rc.grown + ". New leaves: " + rc.leaves + ". Cuttings taken: " + rc.cuttings + ". Given away: " + rc.given + ". Repots: " + rc.repots + ".";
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
    world.lastSeen = world.lastSeen || Date.now();
    $("card").hidden = true;
    $("title").hidden = true;
    start(true);
  });

  // ---------- plant shelfie (share card) ----------
  $("mshare").addEventListener("click", function () {
    closeAll();
    var w = 1200, h = 675;
    var oc = document.createElement("canvas"); oc.width = w; oc.height = h;
    var octx = oc.getContext("2d");
    var saveL = L, saveCtx = ctx;
    var Ls = S.computeLayout(w, h - 70);
    ctx = octx; L = Ls;
    var bg = S.background(Ls, phase, 1);
    octx.drawImage(bg, 0, 0);
    S.sunPatch(octx, Ls, phase);
    if (world.unlocked.shelf) S.drawShelf(octx, Ls);
    if (world.unlocked.hook) S.drawHook(octx, Ls, 0);
    var now = Date.now(), t = performance.now() / 1000;
    world.plants.slice().sort(function (a, b) { return rowZ(a.spot) - rowZ(b.spot); }).forEach(function (Pl) {
      var q = Ls.spots[Pl.spot]; drawPlantAt(Pl, q.x, q.y, Ls.u * q.s, t, now);
    });
    R.grainOver(octx, w, h - 70);
    // brand frame strip
    octx.fillStyle = "#EFE7D3"; octx.fillRect(0, h - 70, w, 70);
    octx.fillStyle = "#000"; octx.fillRect(0, h - 73, w, 3);
    octx.font = "800 30px Rubik, sans-serif"; octx.fillText("My windowsill · Houseplant Havoc", 28, h - 25);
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
  });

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
      $("go").textContent = "Back to the windowsill";
      var n = world.plants.length;
      $("tnote").textContent = n + (n === 1 ? " plant is" : " plants are") + " waiting. Nobody's mad. (Somebody's a little mad.)";
    } else if (r.status === "newer") {
      $("tnote").textContent = "Your plants were saved by a newer version of the game. Reload the page to see them.";
      $("go").disabled = true;
    } else if (r.status === "corrupt") {
      $("tnote").textContent = "Something went wrong reading your saved plants. They're kept safe as a backup: open “Have a care card?” and we'll help.";
      store.backupCode().then(function (c) { if (c) { $("cpaste").value = c; } });
    } else if (r.status === "nostore") {
      $("tnote").textContent = "This browser won't keep your plants after you close it (a private window, maybe). A care card can bring them back.";
    } else if (standalone) {
      $("tnote").textContent = "Bringing plants over from Safari? Tap “Have a care card?” and paste yours.";
    }
    $("go").addEventListener("click", function () { Snd.unlock(); $("title").hidden = true; start(false); });
    $("havecard").addEventListener("click", function () { Snd.unlock(); openCard(); });
    requestAnimationFrame(frame);
  }

  // debug hooks for testing (time travel); harmless in play
  HH.debug = {
    get world() { return world; },
    get can() { return can; }, get drag() { return drag; }, get started() { return started; },
    away: function (hours) { if (world) { world.lastSeen -= hours * HOUR; world.plants.forEach(function (p) { if (p.jar) { p.jarStart -= hours * HOUR; p.rootAt -= hours * HOUR; } if (p.nextCut) p.nextCut -= hours * HOUR; }); world.gifts.last -= hours * HOUR; world.created -= hours * HOUR; resume(); } },
    save: save,
    step: function (n, ms) { var ts = performance.now(); for (var i = 0; i < (n || 1); i++) { ts += (ms || 16); update(ts); } }
  };

  boot();
})();
