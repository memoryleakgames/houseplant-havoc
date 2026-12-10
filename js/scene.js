/* The apartment window: layout of the spots and the printed background.
 * The background is a Gemini painting by default (art/bg-day.webp sideways, art/bg-day-tall.webp upright), with the
 * code-drawn window as the fallback and the #drawn look; ART says where each painting's sill and window are. */


(function () {
  var HH = (window.HH = window.HH || {});
  var R = HH.R, INK = R.INK;

  // Light at each spot (0..1). 0-5 windowsill left to right, 6-7 window shelf, 8 hanging hook.
  var SPOT_LIGHT = [0.45, 0.75, 1, 1, 0.75, 0.45, 0.7, 0.7, 0.85];
  var SPOT_NAME = ["the dim corner of the sill", "the sill", "the sunny middle of the sill", "the sunny middle of the sill",
    "the sill", "the dim corner of the sill", "the window shelf", "the window shelf", "the hanging hook"];

  // Painted backgrounds from Gemini: one sideways, one upright. All positions are fractions of the cropped image:
  // where pots stand on the painted sill, the sill's back and front edges, and the window opening (inside the casing).
  // Dusk and night have their own paintings, made by relighting the day ones so every line stays in place (same size,
  // same sill and window). Dawn tints the day picture in code, as do dusk and night until their picture has loaded.
  // Each picture loads the first time it's needed.
  var ART = {
    wide: { src: "art/bg-day.webp", w: 1920, h: 1046, pot: 0.80, back: 0.777, front: 0.842, win: { x: 0.142, y: 0.065, w: 0.716, h: 0.707 },
      phase: { dusk: "art/bg-dusk.webp", night: "art/bg-night.webp" } },
    tall: { src: "art/bg-day-tall.webp", w: 1080, h: 1952, pot: 0.667, back: 0.656, front: 0.698, win: { x: 0.102, y: 0.053, w: 0.785, h: 0.603 },
      phase: { dusk: "art/bg-dusk-tall.webp", night: "art/bg-night-tall.webp" } },
    wash: 0.3
  };
  var artImg = {}, artAsked = {};
  function wantArt(k, src) {
    if (artAsked[k]) return;
    artAsked[k] = true;
    var im = new Image();
    im.onload = function () { artImg[k] = im; S.dirty = true; if (S.onArt) S.onArt(); };
    im.src = src || ART[k].src;
  }
  // The painting for this phase, or null to tint the day one.
  function phaseArt(L, phase) {
    var k = L.portrait ? "tall" : "wide", src = ART[k].phase[phase];
    if (!src) return null;
    wantArt(k + "-" + phase, src);
    return artImg[k + "-" + phase] || null;
  }

  var S = { SPOT_LIGHT: SPOT_LIGHT, SPOT_NAME: SPOT_NAME, dirty: true, layout: null };
  // Look switches. painted (default): the Gemini window behind paper cut-out plants. drawn: the code-drawn window
  // printed in one pale ink. Older looks for comparison: ?look=old|quiet|halo. Artifact links can carry #drawn.
  var lookParam = (location.search.match(/look=(\w+)/) || [])[1] || (/^#drawn$/.test(location.hash) ? "drawn" : "painted");
  if (lookParam === "both") lookParam = "drawn";
  S.look = { quiet: lookParam === "quiet" || lookParam === "drawn" || lookParam === "painted",
    halo: lookParam === "halo" || lookParam === "drawn" || lookParam === "painted", painted: lookParam === "painted" };

  // Time of day from the real clock.
  S.phase = function (date) {
    var h = date.getHours() + date.getMinutes() / 60;
    if (h >= 5 && h < 8) return "dawn";
    if (h >= 8 && h < 17) return "day";
    if (h >= 17 && h < 20) return "dusk";
    return "night";
  };

  // Work out where everything goes for a W x H screen.
  S.computeLayout = function (W, H) {
    var portrait = H > W * 1.05;
    var L = { W: W, H: H, portrait: portrait, spots: [] };
    var u, i;
    if (!portrait) {
      u = Math.min(W * 0.8 / 6, H * 0.25);
      L.u = u;
      L.win = { x: W * 0.5 - Math.min(W * 0.33, H * 0.58), y: H * 0.05, w: Math.min(W * 0.66, H * 1.16), h: H * 0.6 };
      L.sillY = H * 0.79;           // where pots stand
      L.sillTop = L.sillY - H * 0.045;
      L.sillFront = L.sillY + H * 0.035;
      var span = u * 6;
      for (i = 0; i < 6; i++) L.spots[i] = { x: W * 0.5 - span / 2 + u * (i + 0.5), y: L.sillY, s: 1, row: "sill" };
      L.shelfY = L.win.y + L.win.h * 0.55;
      L.spots[6] = { x: W * 0.5 - u * 0.75, y: L.shelfY, s: 0.72, row: "shelf" };
      L.spots[7] = { x: W * 0.5 + u * 0.75, y: L.shelfY, s: 0.72, row: "shelf" };
      L.spots[8] = { x: L.win.x + L.win.w * 0.86, y: L.win.y + L.win.h * 0.42, s: 0.7, row: "hook" };
      L.floorY = H * 0.955;
      L.can = { x: Math.max(u * 0.6, W * 0.5 - span / 2 - u * 0.6), y: L.floorY + H * 0.01 };
      if (S.look.painted) { wantArt("wide"); if (artImg.wide) paintedLayout(L, ART.wide, artImg.wide); }
    } else {
      u = Math.min(W / 4.5, H * 0.13);
      L.u = u;
      L.win = { x: W * 0.06, y: H * 0.05, w: W * 0.88, h: H * 0.5 };
      L.sillY = H * 0.62;
      L.sillTop = L.sillY - H * 0.025;
      L.sillFront = L.sillY + H * 0.02;
      var spanP = u * 4;
      var map = [1, 2, 3, 4];
      for (i = 0; i < 4; i++) L.spots[map[i]] = { x: W * 0.5 - spanP / 2 + u * (i + 0.5), y: L.sillY, s: 1, row: "sill" };
      L.standY = H * 0.86;
      L.spots[0] = { x: W * 0.5 - u * 1.2, y: L.standY, s: 1, row: "stand" };
      L.spots[5] = { x: W * 0.5 + u * 1.2, y: L.standY, s: 1, row: "stand" };
      L.shelfY = L.win.y + L.win.h * 0.58;
      L.spots[6] = { x: W * 0.5 - u * 0.75, y: L.shelfY, s: 0.72, row: "shelf" };
      L.spots[7] = { x: W * 0.5 + u * 0.75, y: L.shelfY, s: 0.72, row: "shelf" };
      L.spots[8] = { x: L.win.x + L.win.w * 0.8, y: L.win.y + L.win.h * 0.4, s: 0.7, row: "hook" };
      L.floorY = H * 0.955;
      L.can = { x: W * 0.16, y: L.floorY + H * 0.008 };
      if (S.look.painted) { wantArt("tall"); if (artImg.tall) paintedLayout(L, ART.tall, artImg.tall); }
    }
    // short screens: the top-right buttons would cover the hanging pot, so it hangs left of the shelf instead
    var hk = L.spots[8];
    if (hk.y - u * 0.75 < 58 && hk.x > W - 260) hk.x = Math.max(u * 0.5 + 190, L.spots[6].x - u * 1.1);
    S.layout = L;
    S.dirty = true;
    return L;
  };

  // Fit the painting to cover the screen with its sill about where ours would be, then move the sill, window,
  // shelf, hook and spots onto the painted ones.
  function paintedLayout(L, A, img) {
    var W = L.W, H = L.H, sc = Math.max(W / A.w, H / A.h), dw = A.w * sc, dh = A.h * sc;
    var dx = (W - dw) / 2, dy = H * (L.portrait ? 0.64 : 0.79) - A.pot * dh;
    dy = Math.min(0, Math.max(H - dh, dy));
    L.art = { x: dx, y: dy, w: dw, h: dh, img: img };
    L.sillY = dy + A.pot * dh;
    L.sillTop = dy + A.back * dh;
    L.sillFront = dy + A.front * dh;
    L.win = { x: dx + A.win.x * dw, y: dy + A.win.y * dh, w: A.win.w * dw, h: A.win.h * dh };
    var u = L.u, i;
    if (!L.portrait) {
      for (i = 0; i < 6; i++) L.spots[i] = { x: W * 0.5 - u * 3 + u * (i + 0.5), y: L.sillY, s: 1, row: "sill" };
    } else {
      var map = [1, 2, 3, 4];
      for (i = 0; i < 4; i++) L.spots[map[i]] = { x: W * 0.5 - u * 2 + u * (i + 0.5), y: L.sillY, s: 1, row: "sill" };
      L.standY = Math.max(L.sillFront + u * 1.25, H * 0.86);
      L.spots[0] = { x: W * 0.5 - u * 1.2, y: L.standY, s: 1, row: "stand" };
      L.spots[5] = { x: W * 0.5 + u * 1.2, y: L.standY, s: 1, row: "stand" };
    }
    L.shelfY = L.win.y + L.win.h * (L.portrait ? 0.58 : 0.55);
    L.spots[6] = { x: W * 0.5 - u * 0.75, y: L.shelfY, s: 0.72, row: "shelf" };
    L.spots[7] = { x: W * 0.5 + u * 0.75, y: L.shelfY, s: 0.72, row: "shelf" };
    L.spots[8] = { x: L.win.x + L.win.w * (L.portrait ? 0.8 : 0.86), y: L.win.y + L.win.h * (L.portrait ? 0.4 : 0.42), s: 0.7, row: "hook" };
    // the painting can crop the top of the window off screen: keep the hanging pot below the top buttons,
    // above the shelf, and clear of the shelf's right-hand plant
    var hk = L.spots[8], minY = 52 + u * 0.5;
    if (hk.y < minY) {
      hk.y = Math.min(minY, L.shelfY - u * 0.3);
      hk.x = Math.min(W - u * 0.45, Math.max(hk.x, L.spots[7].x + u * 1.05));
    }
  }

  // ---------- code-drawn background ----------
  var SKY = {
    dawn: { sky: [INK.pink, 0.25], sun: [INK.yellow, 0.7], room: null },
    day: { sky: [INK.blue, 0.18], sun: [INK.yellow, 0.55], room: null },
    dusk: { sky: [INK.pink, 0.45], sun: [INK.yellow, 0.8], room: [INK.pink, 0.08] },
    night: { sky: [INK.blue, 0.9], sun: null, room: [INK.blue, 0.22] }
  };

  function drawBuilding(ctx, L, phase) {
    var w = L.win, rnd = R.rng(1977);
    ctx.save();
    ctx.beginPath(); ctx.rect(w.x, w.y, w.w, w.h); ctx.clip();
    // Sky
    R.rect(ctx, w.x, w.y, w.w, w.h);
    var sk = SKY[phase].sky;
    R.ink(ctx, sk[0], sk[1]);
    if (phase === "dusk") { R.rect(ctx, w.x, w.y + w.h * 0.25, w.w, w.h * 0.5); R.ink(ctx, INK.yellow, 0.5); }
    if (phase === "dawn") { R.rect(ctx, w.x, w.y + w.h * 0.35, w.w, w.h * 0.4); R.ink(ctx, INK.yellow, 0.35); }
    if (SKY[phase].sun) {
      ctx.beginPath(); ctx.arc(w.x + w.w * 0.22, w.y + w.h * (phase === "day" ? 0.16 : 0.42), w.h * 0.09, 0, 7);
      R.ink(ctx, SKY[phase].sun[0], SKY[phase].sun[1]);
    } else {
      ctx.beginPath(); ctx.arc(w.x + w.w * 0.2, w.y + w.h * 0.15, w.h * 0.05, 0, 7); R.paper(ctx, 0.9);
    }
    // Brick building across the street
    var bx = w.x + w.w * 0.08, by = w.y + w.h * 0.3, bw = w.w * 0.84, bh = w.h * 0.8;
    if (S.look.quiet) { quietBuilding(ctx, L, phase, bx, by, bw, bh, rnd); ctx.restore(); return; }
    R.rect(ctx, bx, by, bw, bh);
    R.ink(ctx, INK.pink, phase === "night" ? 0.45 : 0.42);
    R.rect(ctx, bx, by, bw, bh);
    R.ink(ctx, INK.yellow, phase === "night" ? 0.35 : 0.6);
    // brick halftone
    R.rect(ctx, bx, by, bw, bh);
    R.tone(ctx, INK.blue, 0.12, Math.max(4, L.u * 0.04), phase === "night" ? 0.8 : 0.35);
    // cornice
    R.rect(ctx, bx - w.w * 0.02, by - w.h * 0.03, bw + w.w * 0.04, w.h * 0.035);
    R.ink(ctx, INK.blue, 0.55);
    // water tower
    var tx = bx + bw * 0.72, ty = by - w.h * 0.18, tw = w.w * 0.09, th = w.h * 0.11;
    R.rect(ctx, tx, ty, tw, th); R.ink(ctx, INK.blue, 0.6);
    ctx.beginPath(); ctx.moveTo(tx - tw * 0.08, ty); ctx.lineTo(tx + tw / 2, ty - th * 0.45); ctx.lineTo(tx + tw * 1.08, ty); ctx.closePath();
    R.ink(ctx, INK.blue, 0.75);
    ctx.beginPath();
    ctx.moveTo(tx + tw * 0.15, ty + th); ctx.lineTo(tx + tw * 0.05, by);
    ctx.moveTo(tx + tw * 0.85, ty + th); ctx.lineTo(tx + tw * 0.95, by);
    R.inkStroke(ctx, INK.blue, Math.max(2, w.w * 0.004), 0.7);
    // windows across the street
    var cols = 5, rows = 4;
    for (var r = 0; r < rows; r++) {
      for (var c = 0; c < cols; c++) {
        var wx = bx + bw * (0.07 + c * 0.19), wy = by + bh * (0.08 + r * 0.2), ww = bw * 0.1, wh = bh * 0.12;
        R.rect(ctx, wx, wy, ww, wh);
        var lit = phase === "night" ? rnd() < 0.55 : phase === "dusk" ? rnd() < 0.25 : false;
        if (lit) { R.paper(ctx); R.rect(ctx, wx, wy, ww, wh); R.ink(ctx, INK.yellow, 0.95); }
        else { R.paper(ctx, 0.85); R.rect(ctx, wx, wy, ww, wh); R.ink(ctx, INK.blue, phase === "night" ? 0.7 : 0.45); }
        // sill under each window
        R.rect(ctx, wx - ww * 0.08, wy + wh, ww * 1.16, wh * 0.12); R.paper(ctx, 0.8);
      }
    }
    // fire escape
    var fx = bx + bw * 0.04, fw = bw * 0.48;
    ctx.beginPath();
    for (r = 0; r < rows; r++) {
      var fy = by + bh * (0.22 + r * 0.2);
      ctx.moveTo(fx, fy); ctx.lineTo(fx + fw, fy);
      ctx.moveTo(fx, fy - bh * 0.06); ctx.lineTo(fx + fw, fy - bh * 0.06);
      for (var k = 0; k <= 12; k++) { ctx.moveTo(fx + fw * k / 12, fy); ctx.lineTo(fx + fw * k / 12, fy - bh * 0.06); }
      if (r < rows - 1) { ctx.moveTo(fx + fw * 0.7, fy); ctx.lineTo(fx + fw * 0.9, fy + bh * 0.2); }
    }
    R.inkStroke(ctx, INK.blue, Math.max(1.5, w.w * 0.0028), 0.85);
    ctx.restore();
  }

  // The building as a pale one-ink underprint: shapes only, no linework behind the plants.
  function quietBuilding(ctx, L, phase, bx, by, bw, bh, rnd) {
    var w = L.win, nite = phase === "night";
    var ink = nite ? INK.blue : INK.blue, a = nite ? 0.3 : 0.14;
    R.rect(ctx, bx, by, bw, bh); R.ink(ctx, ink, a);
    R.rect(ctx, bx - w.w * 0.02, by - w.h * 0.03, bw + w.w * 0.04, w.h * 0.035); R.ink(ctx, ink, a * 0.8);
    var tx = bx + bw * 0.72, ty = by - w.h * 0.18, tw = w.w * 0.09, th = w.h * 0.11;
    ctx.beginPath(); ctx.rect(tx, ty, tw, th); ctx.moveTo(tx - tw * 0.08, ty); ctx.lineTo(tx + tw / 2, ty - th * 0.45); ctx.lineTo(tx + tw * 1.08, ty); ctx.closePath();
    ctx.rect(tx + tw * 0.08, ty + th, tw * 0.08, by - ty - th); ctx.rect(tx + tw * 0.84, ty + th, tw * 0.08, by - ty - th);
    R.ink(ctx, ink, a);
    for (var r = 0; r < 4; r++) for (var c = 0; c < 5; c++) {
      var wx = bx + bw * (0.07 + c * 0.19), wy = by + bh * (0.08 + r * 0.2), ww = bw * 0.1, wh = bh * 0.12;
      var lit = nite ? rnd() < 0.55 : phase === "dusk" ? rnd() < 0.25 : false;
      R.rect(ctx, wx, wy, ww, wh);
      if (lit) R.ink(ctx, INK.yellow, 0.6); else R.paper(ctx, nite ? 0.25 : 0.5);
    }
  }

  function drawWindow(ctx, L, phase) {
    var w = L.win, fr = Math.max(8, w.w * 0.035);
    // casing (paper with a blue shadow edge)
    R.rect(ctx, w.x - fr, w.y - fr, w.w + fr * 2, w.h + fr * 2);
    R.paper(ctx);
    R.rect(ctx, w.x - fr, w.y - fr, w.w + fr * 2, w.h + fr * 2);
    R.ink(ctx, INK.yellow, 0.16);
    drawBuilding(ctx, L, phase);
    // sashes: middle rail and muntins
    ctx.beginPath();
    ctx.rect(w.x, w.y + w.h * 0.48, w.w, fr * 0.9);
    ctx.rect(w.x + w.w / 2 - fr * 0.25, w.y, fr * 0.5, w.h);
    R.paper(ctx);
    ctx.beginPath(); ctx.rect(w.x, w.y + w.h * 0.48 + fr * 0.9, w.w, fr * 0.25); R.ink(ctx, INK.blue, 0.3);
    // inner shadow at top and left of casing
    ctx.beginPath(); ctx.rect(w.x, w.y, w.w, fr * 0.3); ctx.rect(w.x, w.y, fr * 0.3, w.h); R.ink(ctx, INK.blue, 0.35);
  }

  function drawWall(ctx, L, phase) {
    R.rect(ctx, 0, 0, L.W, L.H); R.paper(ctx);
    R.rect(ctx, 0, 0, L.W, L.H); R.ink(ctx, INK.pink, S.look.quiet ? 0.09 : 0.07);
    if (!S.look.quiet) { R.rect(ctx, 0, 0, L.W, L.H); R.tone(ctx, INK.pink, 0.05, Math.max(6, L.u * 0.06), 0.7); }
    // a hairline crack, because it's a rental
    ctx.beginPath();
    var cx = L.W * 0.9, cy = L.H * 0.05;
    ctx.moveTo(cx, cy);
    ctx.lineTo(cx - L.u * 0.08, cy + L.u * 0.3); ctx.lineTo(cx + L.u * 0.03, cy + L.u * 0.55); ctx.lineTo(cx - L.u * 0.1, cy + L.u * 0.9);
    R.inkStroke(ctx, INK.blue, 1.5, 0.45);
  }

  function drawFloor(ctx, L) {
    var fy = L.floorY, W = L.W, H = L.H;
    R.rect(ctx, 0, fy - L.u * 0.06, W, L.u * 0.06); R.paper(ctx); R.ink(ctx, INK.blue, 0.18);
    R.rect(ctx, 0, fy, W, H - fy); R.paper(ctx); R.ink(ctx, INK.yellow, 0.6); R.ink(ctx, INK.pink, 0.3);
    ctx.beginPath();
    for (var x = -L.u * 0.4; x < W; x += L.u * 1.3) { ctx.moveTo(x, fy + 1); ctx.lineTo(x, H); }
    R.inkStroke(ctx, INK.pink, 1, 0.4);
  }

  function drawSill(ctx, L) {
    var W = L.W;
    var x0 = L.portrait ? 0 : L.win.x - L.u * 0.35, x1 = L.portrait ? W : L.win.x + L.win.w + L.u * 0.35;
    // radiator below the sill
    var ry = L.sillFront + L.H * 0.02, rh = L.H - ry;
    var rx = L.portrait ? W * 0.12 : W * 0.5 - L.u * 2.4, rw = L.portrait ? W * 0.76 : L.u * 4.8;
    var q = S.look.quiet;
    R.rect(ctx, rx, ry, rw, rh); R.ink(ctx, INK.blue, q ? 0.1 : 0.22);
    ctx.beginPath();
    var fins = Math.round(rw / (L.u * 0.22));
    for (var i = 0; i < fins; i++) ctx.rect(rx + rw * (i + 0.2) / fins, ry + rh * 0.08, rw * 0.5 / fins, rh * 0.86);
    if (q) R.ink(ctx, INK.blue, 0.1); else R.tone(ctx, INK.blue, 0.35, Math.max(3, L.u * 0.035), 0.9);
    // shadow under the sill
    R.rect(ctx, x0 + L.u * 0.1, L.sillFront, x1 - x0 - L.u * 0.2, L.H * 0.03);
    if (q) R.ink(ctx, INK.blue, 0.2); else R.tone(ctx, INK.blue, 0.5, Math.max(3, L.u * 0.035), 0.9);
    // sill top (depth) and front edge
    R.rect(ctx, x0, L.sillTop, x1 - x0, L.sillY - L.sillTop + 2); R.paper(ctx);
    R.rect(ctx, x0, L.sillTop, x1 - x0, L.sillY - L.sillTop + 2); R.ink(ctx, INK.yellow, 0.3);
    R.rect(ctx, x0, L.sillY, x1 - x0, L.sillFront - L.sillY); R.paper(ctx);
    R.rect(ctx, x0, L.sillY, x1 - x0, L.sillFront - L.sillY); R.ink(ctx, INK.pink, 0.18);
    R.rect(ctx, x0, L.sillFront - 3, x1 - x0, 3); R.ink(ctx, INK.blue, 0.35);
    if (L.portrait) drawStand(ctx, L);
  }

  // Portrait: a little plant stand in front of the radiator.
  function drawStand(ctx, L) {
    var W = L.W, q = S.look.quiet;
    {
      var sy = L.standY, sw = L.u * 3.6;
      // paper first, so the painting doesn't show through the inks
      ctx.beginPath(); ctx.rect(W * 0.5 - sw * 0.44, sy, L.u * 0.08, L.H - sy); ctx.rect(W * 0.5 + sw * 0.44 - L.u * 0.08, sy, L.u * 0.08, L.H - sy); R.paper(ctx);
      R.rect(ctx, W * 0.5 - sw / 2, sy, sw, L.H * 0.018); R.paper(ctx);
      R.rect(ctx, W * 0.5 - sw / 2, sy, sw, L.H * 0.018); R.ink(ctx, INK.yellow, q ? 0.45 : 0.7); R.ink(ctx, INK.pink, q ? 0.2 : 0.35);
      ctx.beginPath();
      ctx.rect(W * 0.5 - sw * 0.44, sy, L.u * 0.08, L.H - sy);
      ctx.rect(W * 0.5 + sw * 0.44 - L.u * 0.08, sy, L.u * 0.08, L.H - sy);
      R.ink(ctx, INK.pink, q ? 0.25 : 0.45); R.ink(ctx, INK.yellow, q ? 0.4 : 0.6);
      R.rect(ctx, W * 0.5 - sw / 2, sy, sw, L.H * 0.018); R.inkStroke(ctx, INK.blue, 1.5, 0.6);
    }
  }

  // The window shelf: a wood plank that spans the whole window opening, resting on cleats screwed into the
  // casing on both sides, with its shadow on the glass. Pots stand on its top edge (L.shelfY).
  S.drawShelf = function (ctx, L) {
    var w = L.win, fr = Math.max(8, w.w * 0.035), y = L.shelfY;
    var x0 = w.x - fr * 0.6, x1 = w.x + w.w + fr * 0.6, th = Math.max(6, L.u * 0.11);
    // shadow on the glass under the plank
    R.rect(ctx, w.x, y + th, w.w, th * 1.3); R.ink(ctx, INK.blue, 0.22);
    // cleats on the casing
    ctx.beginPath();
    ctx.rect(x0 - fr * 0.1, y + th * 0.6, fr * 0.9, th * 1.4);
    ctx.rect(x1 - fr * 0.8, y + th * 0.6, fr * 0.9, th * 1.4);
    R.paper(ctx); R.ink(ctx, INK.yellow, 0.55); R.ink(ctx, INK.pink, 0.35);
    ctx.beginPath();
    ctx.arc(x0 + fr * 0.35, y + th * 1.3, Math.max(1.2, th * 0.12), 0, 7);
    ctx.arc(x1 - fr * 0.35, y + th * 1.3, Math.max(1.2, th * 0.12), 0, 7);
    R.ink(ctx, INK.blue, 0.8);
    // the plank: top face, then front edge
    R.rect(ctx, x0, y - th * 0.35, x1 - x0, th * 0.4); R.paper(ctx); R.ink(ctx, INK.yellow, 0.55); R.ink(ctx, INK.pink, 0.15);
    R.rect(ctx, x0, y, x1 - x0, th); R.paper(ctx); R.ink(ctx, INK.yellow, 0.75); R.ink(ctx, INK.pink, 0.4);
    R.rect(ctx, x0, y + th - 2, x1 - x0, 2); R.ink(ctx, INK.blue, 0.35);
    // wood grain
    ctx.beginPath();
    for (var k = 0; k < 3; k++) { var gx = x0 + (x1 - x0) * (0.15 + k * 0.3); ctx.moveTo(gx, y + th * 0.45); ctx.lineTo(gx + L.u * 0.5, y + th * 0.45); }
    R.inkStroke(ctx, INK.pink, 1, 0.35);
  };

  // The hook's macrame cords; the pot hangs at spot 8.
  S.drawHook = function (ctx, L, sway) {
    var p = L.spots[8], top = L.win.y - L.u * 0.15, s = L.u * p.s;
    var px = p.x + sway, py = p.y;
    ctx.beginPath();
    ctx.moveTo(p.x, top);
    ctx.lineTo(px - s * 0.3, py - s * 0.38); ctx.moveTo(p.x, top); ctx.lineTo(px + s * 0.3, py - s * 0.38);
    ctx.moveTo(p.x, top); ctx.lineTo(px, py - s * 0.4);
    R.inkStroke(ctx, INK.yellow, Math.max(2, L.u * 0.03), 0.9);
    R.inkStroke(ctx, INK.pink, Math.max(1, L.u * 0.012), 0.5);
    ctx.beginPath(); ctx.arc(p.x, top - 4, Math.max(3, L.u * 0.04), 0, 7); R.ink(ctx, INK.blue, 0.8);
  };

  var bgCanvas = null, bgKey = "";
  S.background = function (L, phase, dpr) {
    var key = L.W + "x" + L.H + "|" + phase + "|" + dpr + "|" + (L.art ? L.art.img.src : "");
    if (bgCanvas && key === bgKey && !S.dirty) return bgCanvas;
    S.dirty = false;
    bgKey = key;
    bgCanvas = bgCanvas || document.createElement("canvas");
    bgCanvas.width = Math.round(L.W * dpr);
    bgCanvas.height = Math.round(L.H * dpr);
    var ctx = bgCanvas.getContext("2d");
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    var img = L.art ? L.art.img : null;
    if (img) {
      var A = L.art, lit = phase === "day" ? null : phaseArt(L, phase);
      R.rect(ctx, 0, 0, L.W, L.H); R.paper(ctx);
      ctx.drawImage(lit || img, A.x, A.y, A.w, A.h);
      // a paper wash so the painting sits back like an underprint and the plants stay in front
      if (ART.wash) { ctx.save(); ctx.globalAlpha = ART.wash; R.rect(ctx, 0, 0, L.W, L.H); ctx.fillStyle = INK.paper; ctx.fill(); ctx.restore(); }
      if (phase !== "day" && !lit) {
        var tint = { dawn: [INK.pink, 0.12], dusk: [INK.pink, 0.25], night: [INK.blue, 0.5] }[phase];
        R.rect(ctx, 0, 0, L.W, L.H); R.ink(ctx, tint[0], tint[1]);
      }
      if (L.portrait) drawStand(ctx, L);
      drawFloor(ctx, L);
    } else {
      drawWall(ctx, L, phase);
      drawWindow(ctx, L, phase);
      drawSill(ctx, L);
      drawFloor(ctx, L);
      var room = SKY[phase].room;
      if (room) { R.rect(ctx, 0, 0, L.W, L.H); R.ink(ctx, room[0], room[1]); }
    }
    return bgCanvas;
  };

  // Sun patch on the sill (day only): a soft yellow halftone pool around the bright spots.
  S.sunPatch = function (ctx, L, phase) {
    if (phase === "night") return;
    var a = phase === "day" ? 1 : 0.6;
    var cx = (L.spots[2].x + L.spots[3].x) / 2;
    ctx.beginPath();
    ctx.ellipse(cx, L.sillY - (L.sillY - L.sillTop) * 0.4, L.u * 1.6, (L.sillY - L.sillTop) * 0.55, 0, 0, 7);
    R.tone(ctx, INK.yellow, 0.55, Math.max(4, L.u * 0.04), a);
  };

  HH.S = S;
})();
