/* Species data and the code-drawn plants. Every plant is drawn from its growth (0..6), so growth is smooth
 * and every stage matches. Drawing is in riso inks with multiply overprint. */
(function () {
  var HH = (window.HH = window.HH || {});
  var R = HH.R, INK = R.INK;

  // thirst: hours from fully watered to dry. light: "bright" | "soft" | "medium" | "any".
  // stageH: hours of happy growth per stage. react: how it acts out each mistake.
  var SPECIES = {
    pothos: { name: "Pothos", latin: "Epipremnum aureum", thirst: 96, light: "any", stageH: 40, cutting: true,
      react: { dry: "flop", wet: "sloppy", light: "leggy", fussed: "hearts" }, names: ["Gary", "Pat", "Vinny", "Kevin"] },
    fiddle: { name: "Fiddle-leaf fig", latin: "Ficus lyrata", thirst: 120, light: "bright", stageH: 52, cutting: true,
      react: { dry: "curl", wet: "spiral", light: "spiral", fussed: "spiral" }, names: ["Fiona", "Felicity", "Margot", "Delia"] },
    fern: { name: "Boston fern", latin: "Nephrolepis exaltata", thirst: 36, light: "soft", stageH: 40, cutting: false,
      react: { dry: "faint", wet: "soggy", light: "faint", fussed: "sparkle" }, names: ["Fern", "Dolores", "Bernadette", "Lady Fern"] },
    snake: { name: "Snake plant", latin: "Dracaena trifasciata", thirst: 336, light: "any", stageH: 70, cutting: true,
      react: { dry: "smug", wet: "ornery", light: null, fussed: "ornery" }, names: ["Sandra", "Deb", "Linda", "Barb"] },
    succulent: { name: "Succulent", latin: "Echeveria", thirst: 288, light: "bright", stageH: 66, cutting: true,
      react: { dry: "zen", wet: "bloated", light: "stretch", fussed: null }, names: ["Sage", "Juniper", "Skye", "Willow"] },
    monstera: { name: "Monstera", latin: "Monstera deliciosa", thirst: 120, light: "bright", stageH: 48, cutting: true,
      react: { dry: "flop", wet: "vague", light: "nosplit", fussed: "flash" }, names: ["Mona", "Bianca", "Kendra", "Jade"] },
    calathea: { name: "Calathea", latin: "Goeppertia", thirst: 48, light: "soft", stageH: 46, cutting: false,
      react: { dry: "crispy", wet: "limp", light: "pale", fussed: "fold" }, names: ["Cal", "Celeste", "Priya", "Odette"] },
    spider: { name: "Spider plant", latin: "Chlorophytum comosum", thirst: 72, light: "medium", stageH: 40, cutting: true,
      react: { dry: "tips", wet: "tips", light: "pale", fussed: "cry" }, names: ["Patty", "Meg", "Tanya", "Mom"] },
    starter: { name: "Sourdough starter", latin: "Not technically a plant", thirst: 24, light: "any", stageH: 30, cutting: false,
      react: { dry: "hooch", wet: "overflow", light: null, fussed: null }, names: ["Breadley", "Doughlores", "Yeastie", "Crumb"] }
  };
  var ORDER = ["pothos", "fiddle", "snake", "fern", "succulent", "monstera", "calathea", "spider", "starter"];

  // Light fit: true when the spot's light suits the species.
  function lightOK(sp, L) {
    var want = SPECIES[sp].light;
    if (want === "bright") return L >= 0.7;
    if (want === "soft") return L <= 0.8;
    if (want === "medium") return L >= 0.6;
    return true;
  }

  // ---------- leaf shapes (pointing up from 0,0) ----------
  function leafPath(ctx, shape, len, wid) {
    ctx.beginPath();
    var w = wid / 2;
    if (shape === "heart") {
      ctx.moveTo(0, 0);
      ctx.bezierCurveTo(-w * 1.25, -len * 0.05, -w * 1.1, -len * 0.75, 0, -len);
      ctx.bezierCurveTo(w * 1.1, -len * 0.75, w * 1.25, -len * 0.05, 0, 0);
    } else if (shape === "violin") {
      ctx.moveTo(0, 0);
      ctx.bezierCurveTo(-w * 0.5, -len * 0.15, -w * 0.4, -len * 0.45, -w * 0.85, -len * 0.7);
      ctx.bezierCurveTo(-w * 1.2, -len * 1.0, w * 1.2, -len * 1.05, w * 0.85, -len * 0.7);
      ctx.bezierCurveTo(w * 0.4, -len * 0.45, w * 0.5, -len * 0.15, 0, 0);
    } else if (shape === "sword") {
      ctx.moveTo(-w, 0);
      ctx.bezierCurveTo(-w * 1.15, -len * 0.5, -w * 0.5, -len * 0.85, 0, -len);
      ctx.bezierCurveTo(w * 0.5, -len * 0.85, w * 1.15, -len * 0.5, w, 0);
      ctx.closePath();
    } else if (shape === "plump") {
      ctx.moveTo(-w * 0.6, 0);
      ctx.bezierCurveTo(-w * 1.3, -len * 0.4, -w * 0.7, -len * 0.9, 0, -len);
      ctx.bezierCurveTo(w * 0.7, -len * 0.9, w * 1.3, -len * 0.4, w * 0.6, 0);
      ctx.closePath();
    } else if (shape === "lance") {
      ctx.moveTo(0, 0);
      ctx.quadraticCurveTo(-w, -len * 0.45, 0, -len);
      ctx.quadraticCurveTo(w, -len * 0.45, 0, 0);
    } else { // oval
      ctx.moveTo(0, 0);
      ctx.bezierCurveTo(-w * 1.3, -len * 0.2, -w * 1.1, -len * 0.85, 0, -len);
      ctx.bezierCurveTo(w * 1.1, -len * 0.85, w * 1.3, -len * 0.2, 0, 0);
    }
  }

  // A printed leaf: green, a misregistered blue shadow, a paper midrib. a = ink strength (pale plants print light).
  function leaf(ctx, x, y, ang, shape, len, wid, o) {
    o = o || {};
    var a = o.a == null ? 1 : o.a;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(ang);
    leafPath(ctx, shape, len, wid);
    R.ink(ctx, o.back ? INK.blue : INK.green, (o.back ? 0.45 : 0.85) * a);
    if (o.yellow) { R.ink(ctx, INK.yellow, 0.5 * a); }
    if (o.crisp) { ctx.save(); ctx.clip(); ctx.lineWidth = wid * 0.28; R.inkStroke(ctx, INK.pink, wid * 0.3, 0.7 * o.crisp); R.inkStroke(ctx, INK.yellow, wid * 0.3, 0.8 * o.crisp); ctx.restore(); }
    // shadow half, slightly off-register
    ctx.save();
    ctx.translate(len * 0.012 + 0.8, 0.6);
    ctx.beginPath(); ctx.rect(0, -len * 1.1, wid, len * 1.2); ctx.clip();
    leafPath(ctx, shape, len, wid);
    R.ink(ctx, INK.blue, 0.3 * a);
    ctx.restore();
    if (o.rib !== false) {
      ctx.beginPath(); ctx.moveTo(0, -len * 0.05); ctx.quadraticCurveTo(wid * 0.03, -len * 0.5, 0, -len * 0.88);
      R.paperStroke(ctx, Math.max(1, wid * 0.05), 0.75 * a);
    }
    ctx.restore();
  }

  // ---------- pots and jars ----------
  var POT_W = [0.36, 0.46, 0.56];
  function potDims(pot, s) { var w = s * POT_W[pot]; return { w: w, h: w * 0.82 }; }

  // Pot glazes: two inks over paper for the body and rim, plus an optional pattern.
  var GLAZE = {
    terracotta: [[INK.pink, 0.36], [INK.yellow, 0.62]],
    speckle: [[INK.yellow, 0.18], [INK.pink, 0.06]],
    sky: [[INK.blue, 0.42], [INK.green, 0.06]],
    mug: [[INK.blue, 0.06], [INK.yellow, 0.08]],
    stripe: [[INK.pink, 0.36], [INK.yellow, 0.62]],
    grape: [[INK.pink, 0.5], [INK.blue, 0.42]],
    polka: [[INK.yellow, 0.75], [INK.pink, 0.08]],
    twotone: [[INK.green, 0.42], [INK.yellow, 0.35]],
    face: [[INK.pink, 0.3], [INK.yellow, 0.55]],
    gold: [[INK.yellow, 0.95], [INK.pink, 0.2]]
  };
  function glaze(ctx, style, k) {
    var gz = GLAZE[style] || GLAZE.terracotta;
    R.ink(ctx, gz[0][0], gz[0][1] * k); R.ink(ctx, gz[1][0], gz[1][1] * k);
  }
  function potBody(ctx, x, y, w, h) {
    ctx.beginPath();
    ctx.moveTo(x - w * 0.5, y - h * 0.82); ctx.lineTo(x + w * 0.5, y - h * 0.82);
    ctx.lineTo(x + w * 0.38, y); ctx.lineTo(x - w * 0.38, y); ctx.closePath();
  }
  function potPattern(ctx, style, x, y, w, h, s) {
    if (style === "speckle" || style === "polka") {
      ctx.save(); potBody(ctx, x, y, w, h); ctx.clip();
      var r2 = R.rng(style === "polka" ? 11 : 7), n = style === "polka" ? 9 : 26;
      ctx.beginPath();
      for (var i = 0; i < n; i++) {
        var px = x + (r2() - 0.5) * w, py = y - r2() * h * 0.8, pr = style === "polka" ? w * 0.06 : Math.max(0.8, w * 0.012);
        ctx.moveTo(px + pr, py); ctx.arc(px, py, pr, 0, 7);
      }
      R.ink(ctx, style === "polka" ? INK.pink : INK.blue, style === "polka" ? 0.8 : 0.6);
      ctx.restore();
    } else if (style === "stripe") {
      ctx.save(); potBody(ctx, x, y, w, h); ctx.clip();
      ctx.beginPath(); ctx.rect(x - w, y - h * 0.55, w * 2, h * 0.12); ctx.rect(x - w, y - h * 0.3, w * 2, h * 0.12);
      R.paper(ctx, 0.9); R.ink(ctx, INK.blue, 0.35);
      ctx.restore();
    } else if (style === "twotone") {
      ctx.save(); potBody(ctx, x, y, w, h); ctx.clip();
      ctx.beginPath(); ctx.rect(x - w, y - h * 0.4, w * 2, h * 0.4); R.paper(ctx); R.ink(ctx, INK.pink, 0.4); R.ink(ctx, INK.yellow, 0.5);
      ctx.restore();
    } else if (style === "face") {
      ctx.beginPath();
      ctx.ellipse(x - w * 0.13, y - h * 0.45, w * 0.035, h * 0.06, 0, 0, 7);
      ctx.ellipse(x + w * 0.13, y - h * 0.45, w * 0.035, h * 0.06, 0, 0, 7);
      R.ink(ctx, INK.blue, 0.9);
      ctx.beginPath(); ctx.moveTo(x - w * 0.1, y - h * 0.3); ctx.quadraticCurveTo(x, y - h * 0.18, x + w * 0.1, y - h * 0.3);
      R.inkStroke(ctx, INK.blue, Math.max(1.2, w * 0.03), 0.85);
      ctx.beginPath(); ctx.ellipse(x - w * 0.24, y - h * 0.33, w * 0.05, h * 0.035, 0, 0, 7); ctx.ellipse(x + w * 0.24, y - h * 0.33, w * 0.05, h * 0.035, 0, 0, 7);
      R.ink(ctx, INK.pink, 0.55);
    } else if (style === "mug") {
      ctx.beginPath(); ctx.ellipse(x + w * 0.5, y - h * 0.45, w * 0.13, h * 0.2, 0, 0, 7);
      R.inkStroke(ctx, INK.blue, Math.max(2, w * 0.07), 0.3);
      ctx.save(); ctx.translate(x, y - h * 0.45); ctx.scale(w * 0.009, w * 0.009);
      ctx.beginPath(); ctx.moveTo(0, 6); ctx.bezierCurveTo(-14, -4, -6, -14, 0, -6); ctx.bezierCurveTo(6, -14, 14, -4, 0, 6);
      R.ink(ctx, INK.pink, 0.9); ctx.restore();
    } else if (style === "gold") {
      ctx.save(); potBody(ctx, x, y, w, h); ctx.clip();
      ctx.beginPath(); ctx.moveTo(x - w * 0.3, y - h); ctx.lineTo(x - w * 0.15, y - h); ctx.lineTo(x - w * 0.35, y); ctx.lineTo(x - w * 0.5, y); ctx.closePath();
      R.paper(ctx, 0.75);
      ctx.restore();
    }
  }

  function drawPot(ctx, x, y, pot, s, m, rootbound, t, style) {
    var d = potDims(pot, s), w = d.w, h = d.h;
    style = style || "terracotta";
    // shadow
    ctx.beginPath(); ctx.ellipse(x + w * 0.08, y, w * 0.62, h * 0.09, 0, 0, 7);
    R.tone(ctx, INK.blue, 0.55, Math.max(3, s * 0.03), 0.9);
    // body
    potBody(ctx, x, y, w, h);
    R.paper(ctx); potBody(ctx, x, y, w, h); glaze(ctx, style, 1);
    potPattern(ctx, style, x, y, w, h, s);
    // shade side
    ctx.beginPath();
    ctx.moveTo(x + w * 0.18, y - h * 0.82); ctx.lineTo(x + w * 0.5, y - h * 0.82); ctx.lineTo(x + w * 0.38, y); ctx.lineTo(x + w * 0.12, y); ctx.closePath();
    R.tone(ctx, style === "sky" || style === "grape" ? INK.blue : INK.pink, 0.35, Math.max(3, s * 0.025), 0.8);
    // rim
    ctx.beginPath(); ctx.rect(x - w * 0.55, y - h, w * 1.1, h * 0.2);
    R.paper(ctx); ctx.beginPath(); ctx.rect(x - w * 0.55, y - h, w * 1.1, h * 0.2); glaze(ctx, style, 1.2);
    ctx.beginPath(); ctx.rect(x - w * 0.55, y - h * 0.8, w * 1.1, h * 0.04); R.ink(ctx, INK.blue, 0.25);
    // soil (darker when wet)
    ctx.beginPath(); ctx.ellipse(x, y - h * 0.985, w * 0.5, h * 0.06, 0, 0, 7);
    R.ink(ctx, INK.blue, 0.35 + Math.min(1.4, m) * 0.35); R.ink(ctx, INK.pink, 0.4);
    if (m > 1.02) { // a puddle on the soil
      ctx.beginPath(); ctx.ellipse(x - w * 0.1, y - h * 0.99, w * 0.28, h * 0.035, 0, 0, 7);
      R.paper(ctx, 0.55); ctx.beginPath(); ctx.ellipse(x - w * 0.1, y - h * 0.99, w * 0.28, h * 0.035, 0, 0, 7); R.ink(ctx, INK.blue, 0.5);
    }
    if (rootbound) { // roots poking out of the drainage hole
      ctx.beginPath();
      for (var i = -2; i <= 2; i++) {
        ctx.moveTo(x + i * w * 0.06, y - 1);
        ctx.quadraticCurveTo(x + i * w * 0.13, y + h * 0.04, x + i * w * 0.2 + Math.sin(t * 2 + i) * 1.5, y + h * 0.02);
      }
      R.inkStroke(ctx, INK.yellow, Math.max(1.5, s * 0.014), 0.95);
      R.inkStroke(ctx, INK.pink, Math.max(1, s * 0.006), 0.5);
      // and over the top: pale roots climbing out of the soil and down over the rim, where you can actually see them
      ctx.beginPath();
      [-1, 1].forEach(function (side) {
        for (var k = 0; k < 2; k++) {
          var sx = x + side * w * (0.22 + k * 0.12), wig = Math.sin(t * 1.5 + k + side) * s * 0.004;
          ctx.moveTo(sx, y - h * 0.97);
          ctx.quadraticCurveTo(x + side * w * (0.5 + k * 0.06), y - h * (1.1 + k * 0.03), x + side * w * (0.55 + k * 0.04) + wig, y - h * (0.72 - k * 0.12));
        }
      });
      ctx.save(); ctx.strokeStyle = INK.paper || "#F7F1E3"; ctx.lineWidth = Math.max(3, s * 0.026); ctx.lineCap = "round"; ctx.stroke(); ctx.restore();
      R.inkStroke(ctx, INK.yellow, Math.max(1.5, s * 0.014), 0.9);
      R.inkStroke(ctx, INK.pink, Math.max(1, s * 0.007), 0.45);
    }
    return d;
  }

  function drawGlassJar(ctx, x, y, w, h) {
    ctx.beginPath(); ctx.ellipse(x + w * 0.08, y, w * 0.6, h * 0.06, 0, 0, 7);
    R.tone(ctx, INK.blue, 0.5, 3, 0.8);
    ctx.beginPath();
    ctx.moveTo(x - w * 0.42, y - h * 0.86); ctx.lineTo(x - w * 0.5, y - h * 0.75); ctx.lineTo(x - w * 0.5, y - h * 0.05);
    ctx.quadraticCurveTo(x - w * 0.5, y, x - w * 0.4, y); ctx.lineTo(x + w * 0.4, y);
    ctx.quadraticCurveTo(x + w * 0.5, y, x + w * 0.5, y - h * 0.05); ctx.lineTo(x + w * 0.5, y - h * 0.75); ctx.lineTo(x + w * 0.42, y - h * 0.86);
    ctx.closePath();
  }

  // ---------- species drawings: origin at soil center, s = size unit ----------
  var DRAW = {};

  DRAW.pothos = function (ctx, P, s, rnd, A) {
    var g = P.g, vines = Math.min(5, 1 + Math.floor(g / 1.3)), top = 0;
    var hang = P.hanging ? 1.6 : 1;
    for (var v = 0; v < vines; v++) {
      var dir = v % 2 ? 1 : -1;
      var len = s * (0.18 + g * 0.2 * hang) * (0.65 + rnd() * 0.5) * (A.leggy ? 1.25 : 1);
      var seg = s * 0.085 * (A.leggy ? 1.4 : 1);
      var n = Math.max(2, Math.round(len / seg));
      var x = dir * s * 0.06 * (v / 2), y = 0, ang = -Math.PI / 2 + dir * (0.35 + rnd() * 0.3);
      var target = dir > 0 ? Math.PI * 0.45 : Math.PI * 0.55;
      var pts = [[x, y]];
      for (var i = 0; i < n; i++) {
        var k = (i + 1) / n;
        var a = ang + (target - ang) * Math.min(1, k * (1.25 + A.droop * 0.8 + (P.hanging ? 0.6 : 0)));
        x += Math.cos(a) * seg; y += Math.sin(a) * seg;
        pts.push([x, y]);
      }
      ctx.beginPath(); ctx.moveTo(pts[0][0], pts[0][1]);
      for (i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
      R.inkStroke(ctx, INK.green, Math.max(1.2, s * 0.012), 0.8);
      for (i = 1; i < pts.length; i++) {
        var side = i % 2 ? 1 : -1, lsz = s * 0.12 * (0.7 + 0.3 * Math.min(1, i / 2)) * (A.leggy ? 0.7 : 1);
        var la = -Math.PI / 2 + side * 0.9 + A.droop * side * 0.9;
        leaf(ctx, pts[i][0], pts[i][1], la, "heart", lsz, lsz * 0.85, { yellow: (i + v) % 3 === 0, a: A.ink });
        top = Math.min(top, pts[i][1] - lsz);
      }
    }
    // a small upright crown
    var cn = 2 + Math.min(3, Math.floor(g));
    for (var c = 0; c < cn; c++) {
      var ca = -Math.PI / 2 + (c - (cn - 1) / 2) * 0.45 + A.droop * (c < cn / 2 ? -0.7 : 0.7);
      var csz = s * (0.12 + g * 0.012);
      leaf(ctx, 0, 0, ca, "heart", csz, csz * 0.85, { yellow: c % 2 === 0, a: A.ink });
      top = Math.min(top, -csz);
    }
    return -top;
  };

  DRAW.fiddle = function (ctx, P, s, rnd, A) {
    var g = P.g, h = s * (0.22 + g * 0.27);
    var bend = A.droop * 0.15;
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.quadraticCurveTo(s * 0.02, -h * 0.5, Math.sin(bend) * h, -h);
    R.inkStroke(ctx, INK.pink, Math.max(2, s * 0.028), 0.55); R.inkStroke(ctx, INK.blue, Math.max(2, s * 0.028), 0.35);
    var n = Math.min(13, 2 + Math.floor(g * 1.8));
    var drop = A.dropLeaf ? 1 : 0;
    for (var i = drop; i < n; i++) {
      var k = 0.3 + 0.7 * (i / Math.max(1, n - 1));
      var x = Math.sin(bend) * h * k, y = -h * k;
      var side = i % 2 ? 1 : -1;
      var ang = side * (0.75 - k * 0.45) + side * A.droop * 0.9 + (A.curl ? side * 0.15 : 0);
      var len = s * (0.3 - k * 0.06) * (i === n - 1 ? 0.75 : 1);
      leaf(ctx, x, y, ang, "violin", len, len * 0.72, { crisp: A.curl ? 0.6 : 0, a: A.ink });
    }
    leaf(ctx, Math.sin(bend) * h, -h, A.droop * 0.4, "violin", s * 0.2, s * 0.13, { a: A.ink });
    return h + s * 0.25;
  };

  DRAW.fern = function (ctx, P, s, rnd, A) {
    var g = P.g, n = Math.min(20, 5 + Math.floor(g * 2.4)), top = 0;
    for (var f = 0; f < n; f++) {
      var spread = (f / (n - 1)) - 0.5;
      var a0 = -Math.PI / 2 + spread * 2.4 + (rnd() - 0.5) * 0.2;
      var len = s * (0.22 + g * 0.11) * (0.75 + rnd() * 0.35) * (1 - Math.abs(spread) * 0.3);
      var bend = (0.6 + A.droop * 1.6) * (spread < 0 ? -1 : 1);
      var steps = 9, seg = len / steps, x = 0, y = 0, a = a0;
      var pts = [[0, 0, a]];
      for (var i = 0; i < steps; i++) {
        a += bend * 0.12 * (spread === 0 ? 0.4 : 1) + (A.droop * 0.06);
        x += Math.cos(a) * seg; y += Math.sin(a) * seg; pts.push([x, y, a]);
        top = Math.min(top, y);
      }
      ctx.beginPath(); ctx.moveTo(0, 0);
      for (i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
      R.inkStroke(ctx, INK.green, Math.max(1, s * 0.01), 0.9 * A.ink);
      ctx.beginPath();
      for (i = 1; i < pts.length; i++) {
        var p = pts[i], ll = s * 0.06 * (1 - i / pts.length * 0.8);
        var na = p[2] + Math.PI / 2;
        ctx.moveTo(p[0], p[1]); ctx.lineTo(p[0] + Math.cos(na - 0.5) * ll, p[1] + Math.sin(na - 0.5) * ll);
        ctx.moveTo(p[0], p[1]); ctx.lineTo(p[0] - Math.cos(na + 0.5) * ll, p[1] - Math.sin(na + 0.5) * ll);
      }
      R.inkStroke(ctx, INK.green, Math.max(1.5, s * 0.026), 0.8 * A.ink);
      if (f % 3 === 0) R.inkStroke(ctx, INK.blue, Math.max(1, s * 0.01), 0.3 * A.ink);
      if (A.crisp) R.inkStroke(ctx, INK.yellow, Math.max(1, s * 0.012), 0.8);
    }
    return -top;
  };

  DRAW.snake = function (ctx, P, s, rnd, A) {
    var g = P.g, n = Math.min(9, 2 + Math.floor(g * 1.2)), hmax = 0;
    for (var i = 0; i < n; i++) {
      var spread = n === 1 ? 0 : (i / (n - 1) - 0.5);
      var h = s * (0.3 + g * 0.16) * (0.7 + rnd() * 0.4) * (1 - Math.abs(spread) * 0.35);
      var ang = spread * 0.55 + (A.flop ? spread * 1.4 : 0);
      var w = s * 0.11;
      hmax = Math.max(hmax, h * Math.cos(ang));
      ctx.save(); ctx.translate(spread * s * 0.2, 0); ctx.rotate(ang);
      leafPath(ctx, "sword", h, w);
      R.ink(ctx, INK.green, 0.85 * A.ink);
      ctx.save(); ctx.clip();
      ctx.beginPath();
      for (var b = 0; b < 9; b++) {
        var by = -h * (b + 0.5) / 9;
        ctx.moveTo(-w, by); ctx.quadraticCurveTo(0, by - h * 0.03, w, by);
      }
      R.inkStroke(ctx, INK.blue, h * 0.025, 0.45);
      leafPath(ctx, "sword", h, w); R.inkStroke(ctx, INK.yellow, w * 0.22, 0.9);
      ctx.restore();
      ctx.restore();
    }
    return hmax;
  };

  DRAW.succulent = function (ctx, P, s, rnd, A) {
    var g = P.g, r = s * (0.16 + g * 0.036);
    var stem = A.stretch ? s * (0.15 + g * 0.04) : 0;
    if (stem) {
      ctx.beginPath(); ctx.moveTo(0, 0); ctx.quadraticCurveTo(s * 0.06, -stem * 0.5, s * 0.08, -stem);
      R.inkStroke(ctx, INK.green, Math.max(2, s * 0.03), 0.8);
    }
    ctx.save(); ctx.translate(stem ? s * 0.08 : 0, -stem);
    if (A.bloat) ctx.scale(1.2, 1.06);
    // outer leaves first (wide, low), inner ones last (short, upright)
    var rings = [[7 + Math.min(4, Math.floor(g / 1.5)), 1, 1.35], [5, 0.78, 0.85], [3, 0.55, 0.35]];
    for (var q = 0; q < rings.length; q++) {
      var cnt = rings[q][0], size = rings[q][1], spread = rings[q][2];
      if (q === 2 && g < 1) continue;
      for (var i = 0; i < cnt; i++) {
        var ang = (i / (cnt - 1) - 0.5) * 2 * spread * (A.stretch ? 0.7 : 1);
        var len = r * size * (A.bloat ? 1.12 : 1), wid = len * (A.bloat ? 0.85 : 0.62);
        ctx.save(); ctx.rotate(ang);
        leafPath(ctx, "plump", len, wid); R.paper(ctx);
        leafPath(ctx, "plump", len, wid); R.ink(ctx, INK.green, 0.42 * A.ink); R.ink(ctx, INK.blue, 0.22 * A.ink);
        ctx.save(); ctx.translate(wid * 0.12, 0); ctx.beginPath(); ctx.rect(0, -len, wid, len); ctx.clip();
        leafPath(ctx, "plump", len, wid); R.ink(ctx, INK.blue, 0.2); ctx.restore();
        ctx.beginPath(); ctx.arc(0, -len * 0.93, len * 0.06, 0, 7); R.ink(ctx, INK.pink, 0.85);
        if (A.bloat) { leafPath(ctx, "plump", len, wid); R.ink(ctx, INK.yellow, 0.35); }
        ctx.restore();
      }
    }
    ctx.restore();
    return stem + r * 1.1;
  };

  // Monstera splits: wedge cuts from the leaf edge in toward the midrib, plus small holes on big leaves.
  // Builds the path only; the caller fills or cuts it, kept inside the one leaf.
  var leafSheet = document.createElement("canvas");
  function monsteraHoles(ctx, lsz, splits, g) {
    ctx.beginPath();
    for (var k = 0; k < Math.min(3, splits); k++) {
      var yy = -lsz * (0.28 + k * 0.2), wd = lsz * 0.05;
      for (var sd = -1; sd <= 1; sd += 2) {
        ctx.moveTo(sd * lsz * 0.9, yy - wd * 1.6);
        ctx.lineTo(sd * lsz * 0.14, yy + lsz * 0.07);
        ctx.lineTo(sd * lsz * 0.9, yy + wd * 1.6);
        ctx.closePath();
      }
    }
    if (g > 4.5) { ctx.moveTo(-lsz * 0.14, -lsz * 0.82); ctx.ellipse(-lsz * 0.2, -lsz * 0.82, lsz * 0.035, lsz * 0.06, 0.3, 0, 7); ctx.moveTo(lsz * 0.26, -lsz * 0.82); ctx.ellipse(lsz * 0.2, -lsz * 0.82, lsz * 0.035, lsz * 0.06, -0.3, 0, 7); }
  }

  DRAW.monstera = function (ctx, P, s, rnd, A) {
    var g = P.g, n = Math.min(8, 1 + Math.floor(g * 1.15)), top = 0;
    var splits = A.nosplit ? 0 : Math.max(0, Math.min(4, Math.floor(g - 2)));
    for (var i = 0; i < n; i++) {
      var spread = n === 1 ? 0 : (i / (n - 1) - 0.5);
      var len = s * (0.28 + g * 0.13) * (0.7 + rnd() * 0.4);
      var a = -Math.PI / 2 + spread * 1.7;
      var ex = Math.cos(a) * len, ey = Math.sin(a) * len + A.droop * len * 0.35;
      ctx.beginPath(); ctx.moveTo(0, 0); ctx.quadraticCurveTo(ex * 0.2, ey * 0.7, ex, ey);
      R.inkStroke(ctx, INK.green, Math.max(1.5, s * 0.018), 0.85);
      var lsz = s * (0.2 + Math.min(g, 6) * 0.045) * (0.8 + rnd() * 0.3);
      var la = spread * 1.3 + (spread < 0 ? -0.6 : 0.6) * (0.4 + A.droop);
      if (A.vague) la = -la + (spread < 0 ? 0.8 : -0.8);
      ctx.save(); ctx.translate(ex, ey); ctx.rotate(la + Math.PI);
      // the leaf hangs from the stem tip, so draw it pointing away
      ctx.rotate(Math.PI);
      if (!splits) leaf(ctx, 0, 0, 0, "heart", lsz, lsz * 1.05, { back: A.vague, a: A.ink });
      else if (A.holes) {
        // cut-out look: print the leaf on its own sheet and cut its splits there, so a cut never reaches a neighbor
        var tf = ctx.getTransform(), sc = Math.max(1, Math.hypot(tf.a, tf.b));
        var bw = lsz * 1.6, bh = lsz * 1.15, pw = Math.ceil(bw * sc), ph = Math.ceil(bh * sc);
        if (leafSheet.width < pw) leafSheet.width = pw;
        if (leafSheet.height < ph) leafSheet.height = ph;
        var lg = leafSheet.getContext("2d");
        lg.setTransform(1, 0, 0, 1, 0, 0); lg.clearRect(0, 0, pw, ph);
        lg.setTransform(sc, 0, 0, sc, bw / 2 * sc, lsz * 1.05 * sc);
        leaf(lg, 0, 0, 0, "heart", lsz, lsz * 1.05, { back: A.vague, a: A.ink });
        monsteraHoles(lg, lsz, splits, g);
        lg.globalCompositeOperation = "destination-out"; lg.fillStyle = "#000"; lg.fill();
        lg.globalCompositeOperation = "source-over";
        ctx.drawImage(leafSheet, 0, 0, pw, ph, -bw / 2, -lsz * 1.05, bw, bh);
      } else {
        leaf(ctx, 0, 0, 0, "heart", lsz, lsz * 1.05, { back: A.vague, a: A.ink });
        ctx.save(); leafPath(ctx, "heart", lsz, lsz * 1.05); ctx.clip();
        monsteraHoles(ctx, lsz, splits, g); R.paper(ctx);
        ctx.restore();
      }
      ctx.restore();
      top = Math.min(top, ey - lsz * 0.6);
    }
    return -top;
  };

  DRAW.calathea = function (ctx, P, s, rnd, A) {
    var g = P.g, n = Math.min(11, 3 + Math.floor(g * 1.3)), top = 0;
    for (var i = 0; i < n; i++) {
      var spread = i / (n - 1) - 0.5;
      var sl = s * (0.16 + g * 0.06) * (0.75 + rnd() * 0.4);
      var a = -Math.PI / 2 + spread * 1.4 * (1 - A.fold * 0.6) + A.droop * spread * 1.2;
      var ex = Math.cos(a) * sl, ey = Math.sin(a) * sl + A.droop * sl * 0.4;
      ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(ex, ey);
      R.inkStroke(ctx, INK.pink, Math.max(1, s * 0.01), 0.6 * A.ink);
      var len = s * (0.22 + g * 0.012), wid = len * 0.5 * (1 - A.fold * 0.55);
      var la = spread * 1.6 * (1 - A.fold) + A.droop * spread * 1.5;
      ctx.save(); ctx.translate(ex, ey); ctx.rotate(la);
      if (A.fold > 0.3) { leafPath(ctx, "oval", len, wid); R.ink(ctx, INK.pink, 0.7 * A.ink); }
      leaf(ctx, 0, 0, 0, "oval", len, wid, { crisp: A.crisp, a: A.ink });
      // feathered pattern
      ctx.beginPath();
      for (var k = 1; k < 6; k++) {
        var yy = -len * k / 6.5;
        ctx.moveTo(0, yy); ctx.lineTo(-wid * 0.32, yy + len * 0.05);
        ctx.moveTo(0, yy); ctx.lineTo(wid * 0.32, yy + len * 0.05);
      }
      R.inkStroke(ctx, INK.blue, Math.max(1, wid * 0.1), 0.5 * A.ink);
      ctx.restore();
      top = Math.min(top, ey - len * Math.cos(la));
    }
    return -top;
  };

  DRAW.spider = function (ctx, P, s, rnd, A) {
    var g = P.g, n = Math.min(26, 7 + Math.floor(g * 3)), top = 0;
    function tuft(cx, cy, k, cnt) {
      for (var i = 0; i < cnt; i++) {
        var spread = i / (cnt - 1) - 0.5;
        var len = s * k * (0.7 + rnd() * 0.5) * (1 - Math.abs(spread) * 0.2);
        var a = -Math.PI / 2 + spread * 2.6;
        var bend = (spread < 0 ? -1 : 1) * (0.5 + A.droop * 0.8);
        var ex = cx + Math.cos(a + bend * 0.5) * len, ey = cy + Math.sin(a + bend * 0.5) * len + len * 0.25 * Math.abs(spread) * 2;
        var mx = cx + Math.cos(a) * len * 0.6, my = cy + Math.sin(a) * len * 0.6;
        ctx.beginPath(); ctx.moveTo(cx, cy); ctx.quadraticCurveTo(mx, my, ex, ey);
        R.inkStroke(ctx, INK.green, Math.max(1.5, s * 0.026 * (k > 0.2 ? 1 : 0.6)), 0.85 * A.ink);
        R.inkStroke(ctx, INK.yellow, Math.max(0.8, s * 0.008), 0.9);
        if (A.tips) { ctx.beginPath(); ctx.arc(ex, ey, Math.max(1.5, s * 0.014), 0, 7); R.ink(ctx, INK.pink, 0.8); R.ink(ctx, INK.yellow, 0.8); }
        top = Math.min(top, my, ey);
      }
    }
    tuft(0, 0, 0.2 + g * 0.05, n);
    if (g >= 3.5) {
      var babies = Math.min(3, Math.floor(g - 2.5));
      for (var b = 0; b < babies; b++) {
        var dir = b % 2 ? 1 : -1, reach = s * (0.45 + b * 0.12);
        var bx = dir * reach, by = s * (0.15 + b * 0.1) + (P.hanging ? s * 0.3 : 0);
        ctx.beginPath(); ctx.moveTo(0, -s * 0.05); ctx.quadraticCurveTo(dir * reach * 0.5, -s * 0.3, bx, by);
        R.inkStroke(ctx, INK.yellow, Math.max(1, s * 0.01), 0.9);
        tuft(bx, by, 0.09, 6);
        if (A.cry) { ctx.beginPath(); ctx.arc(bx + s * 0.05, by - s * 0.12, s * 0.02, 0, 7); R.ink(ctx, INK.blue, 0.8); }
      }
    }
    return -top;
  };

  DRAW.starter = function (ctx, P, s, rnd, A, t) {
    var w = s * 0.4, h = s * 0.55, g = P.g;
    var m = P.m;
    var level = 0.3 + Math.min(1, m) * 0.45 + Math.sin(t * 0.8) * 0.01;
    drawGlassJar(ctx, 0, 0, w, h);
    R.paper(ctx, 0.75);
    drawGlassJar(ctx, 0, 0, w, h); R.ink(ctx, INK.blue, 0.12);
    // dough
    ctx.save(); drawGlassJar(ctx, 0, 0, w, h); ctx.clip();
    ctx.beginPath(); ctx.rect(-w, -h * level, w * 2, h * level);
    R.ink(ctx, INK.yellow, 0.55); R.ink(ctx, INK.pink, 0.12);
    ctx.beginPath(); ctx.rect(-w, -h * level, w * 2, h * level);
    R.tone(ctx, INK.pink, 0.15, Math.max(3, s * 0.03), 0.9);
    if (A.hooch) { ctx.beginPath(); ctx.rect(-w, -h * level - h * 0.06, w * 2, h * 0.06); R.ink(ctx, INK.blue, 0.4); }
    var r2 = R.rng(P.seed + 7);
    ctx.beginPath();
    for (var i = 0; i < 14; i++) {
      var bx = (r2() - 0.5) * w * 0.85, by = -r2() * h * level * 0.95;
      var br = s * (0.008 + r2() * 0.014) * (1 + Math.sin(t * 2 + i) * 0.2);
      ctx.moveTo(bx + br, by); ctx.arc(bx, by, br, 0, 7);
    }
    R.paper(ctx, 0.8);
    ctx.restore();
    // rubber band at the line from the last feeding
    ctx.beginPath(); ctx.rect(-w * 0.52, -h * 0.55, w * 1.04, h * 0.04); R.ink(ctx, INK.pink, 0.9);
    // overflowing
    if (A.overflow) {
      ctx.beginPath(); ctx.ellipse(0, -h * 0.86, w * 0.45, h * 0.08, 0, 0, 7);
      ctx.moveTo(w * 0.3, -h * 0.86); ctx.quadraticCurveTo(w * 0.52, -h * 0.6, w * 0.5, -h * 0.35); ctx.lineTo(w * 0.44, -h * 0.35); ctx.lineTo(w * 0.42, -h * 0.82);
      R.ink(ctx, INK.yellow, 0.6); R.ink(ctx, INK.pink, 0.15);
    }
    // sentience
    var fy = -h * Math.max(0.25, level * 0.6);
    if (g >= 1.2) {
      ctx.beginPath();
      var blink = (Math.sin(t * 0.9 + P.seed) > 0.97) ? 0.2 : 1;
      ctx.ellipse(-w * 0.13, fy, s * 0.018, s * 0.024 * blink, 0, 0, 7);
      ctx.ellipse(w * 0.13, fy, s * 0.018, s * 0.024 * blink, 0, 0, 7);
      R.ink(ctx, INK.blue, 0.9);
    }
    if (g >= 2.5) {
      ctx.beginPath();
      if (A.hooch) { ctx.moveTo(-w * 0.08, fy + s * 0.07); ctx.quadraticCurveTo(0, fy + s * 0.04, w * 0.08, fy + s * 0.07); }
      else { ctx.moveTo(-w * 0.08, fy + s * 0.045); ctx.quadraticCurveTo(0, fy + s * 0.08, w * 0.08, fy + s * 0.045); }
      R.inkStroke(ctx, INK.blue, Math.max(1.2, s * 0.012), 0.85);
    }
    if (g >= 4) {
      ctx.beginPath();
      ctx.moveTo(-w * 0.2, fy - s * 0.05); ctx.lineTo(-w * 0.07, fy - s * 0.045 + (A.hooch ? s * 0.015 : 0));
      ctx.moveTo(w * 0.2, fy - s * 0.05); ctx.lineTo(w * 0.07, fy - s * 0.045 + (A.hooch ? s * 0.015 : 0));
      R.inkStroke(ctx, INK.blue, Math.max(1, s * 0.01), 0.8);
    }
    if (g >= 5.2) { // tiny arms, waving
      ctx.beginPath();
      ctx.moveTo(-w * 0.5, -h * 0.4); ctx.lineTo(-w * 0.75, -h * 0.55 + Math.sin(t * 3) * h * 0.05);
      ctx.moveTo(w * 0.5, -h * 0.4); ctx.lineTo(w * 0.72, -h * 0.5);
      R.inkStroke(ctx, INK.yellow, Math.max(1.5, s * 0.016), 0.9); R.inkStroke(ctx, INK.pink, Math.max(1, s * 0.008), 0.4);
    }
    // cloth cover
    ctx.beginPath(); ctx.rect(-w * 0.48, -h * 0.92, w * 0.96, h * 0.07); R.ink(ctx, INK.pink, 0.5);
    return h;
  };

  // ---------- tired leaves: old leaves gone yellow-brown, flopped over the pot rim, waiting for a trim ----------
  var TIRED_SHAPE = { pothos: "heart", fiddle: "violin", fern: "lance", snake: "sword", succulent: "plump", monstera: "heart", calathea: "oval", spider: "lance" };
  function tiredLeaf(ctx, x, y, ang, shape, len, wid) {
    ctx.save(); ctx.translate(x, y); ctx.rotate(ang);
    leafPath(ctx, shape, len, wid);
    R.paper(ctx);
    leafPath(ctx, shape, len, wid);
    R.ink(ctx, INK.yellow, 0.95); R.ink(ctx, INK.green, 0.18);
    ctx.save(); ctx.clip();
    leafPath(ctx, shape, len, wid); R.inkStroke(ctx, INK.pink, wid * 0.3, 0.6); R.inkStroke(ctx, INK.blue, wid * 0.12, 0.35);
    ctx.restore();
    leafPath(ctx, shape, len, wid); R.inkStroke(ctx, INK.blue, Math.max(1, wid * 0.05), 0.5);
    if (shape !== "plump") {
      ctx.beginPath(); ctx.moveTo(0, -len * 0.05); ctx.quadraticCurveTo(wid * 0.08, -len * 0.5, wid * 0.02, -len * 0.85);
      R.paperStroke(ctx, Math.max(1, wid * 0.05), 0.6);
    }
    ctx.restore();
  }
  function drawTired(ctx, P, s, d) {
    var n = Math.min(3, P.tired || 0);
    if (!n || P.species === "starter") return;
    var shape = TIRED_SHAPE[P.species] || "oval";
    var sizes = { fern: [0.3, 0.07], spider: [0.3, 0.05], snake: [0.3, 0.1], succulent: [0.13, 0.1], fiddle: [0.2, 0.15], monstera: [0.2, 0.2], calathea: [0.2, 0.1], pothos: [0.13, 0.11] }[P.species] || [0.18, 0.12];
    var spots = [[1, 0.5, 1.95], [-1, 0.5, 2.05], [1, 0.3, 2.45]];
    for (var i = 0; i < n; i++) {
      var p = spots[i];
      tiredLeaf(ctx, p[0] * d.w * p[1], -d.h * 0.08, p[0] * p[2], shape, s * sizes[0], s * sizes[1]);
    }
  }

  // ---------- reaction effects ----------
  function glyphs(ctx, P, x, top, s, t, style) {
    var gy = top - s * 0.12;
    ctx.save();
    if (style === "sloppy") {
      var k = (t * 0.6) % 1;
      ctx.beginPath(); ctx.arc(x + s * 0.12 + k * s * 0.05, gy - k * s * 0.25, s * (0.03 + k * 0.03), 0, 7);
      R.inkStroke(ctx, INK.blue, 1.5, 0.8 * (1 - k));
      ctx.font = "700 " + Math.round(s * 0.09) + "px Rubik, sans-serif";
      ctx.globalAlpha = 0.8; ctx.fillStyle = INK.pink; ctx.fillText("hic", x + s * 0.18, gy - s * 0.05);
    } else if (style === "ornery") {
      ctx.beginPath();
      for (var i = 0; i < 3; i++) {
        var a = -Math.PI / 2 + (i - 1) * 0.5, r0 = s * 0.06, r1 = s * 0.14;
        ctx.moveTo(x + s * 0.2 + Math.cos(a) * r0, gy + Math.sin(a) * r0);
        ctx.lineTo(x + s * 0.2 + Math.cos(a) * r1, gy + Math.sin(a) * r1);
      }
      R.inkStroke(ctx, INK.pink, Math.max(2, s * 0.025), 0.95);
    } else if (style === "spiral") {
      ctx.beginPath();
      for (var q = 0; q < 40; q++) {
        var ang = q * 0.45 + t * 3, rr = q * s * 0.0022;
        var px = x + Math.cos(ang) * rr, py = gy + Math.sin(ang) * rr;
        if (q === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
      }
      R.inkStroke(ctx, INK.blue, Math.max(1.5, s * 0.012), 0.8);
    } else if (style === "faint") {
      for (var st = 0; st < 3; st++) {
        var sa = t * 2 + st * 2.1;
        ctx.beginPath(); ctx.arc(x + Math.cos(sa) * s * 0.12, gy + Math.sin(sa) * s * 0.04, s * 0.022, 0, 7);
        R.ink(ctx, INK.yellow, 0.95); R.ink(ctx, INK.pink, 0.3);
      }
    } else if (style === "smug") {
      // sunglasses on the snake plant
      var sy = top + s * 0.25;
      ctx.beginPath(); ctx.ellipse(x - s * 0.06, sy, s * 0.05, s * 0.032, 0, 0, 7); ctx.ellipse(x + s * 0.06, sy, s * 0.05, s * 0.032, 0, 0, 7);
      ctx.rect(x - s * 0.02, sy - s * 0.01, s * 0.04, s * 0.012);
      R.ink(ctx, INK.blue, 0.95);
    } else if (style === "hearts" || style === "flash" || style === "sparkle" || style === "zen") {
      var col = style === "hearts" ? INK.pink : INK.yellow;
      var k2 = (t * 0.5) % 1;
      ctx.save(); ctx.translate(x + s * 0.1, gy - k2 * s * 0.2); ctx.scale(s * 0.004, s * 0.004);
      ctx.beginPath();
      if (style === "hearts") { ctx.moveTo(0, 6); ctx.bezierCurveTo(-14, -4, -6, -14, 0, -6); ctx.bezierCurveTo(6, -14, 14, -4, 0, 6); }
      else { for (var p = 0; p < 8; p++) { var pa = p * Math.PI / 4, pr = p % 2 ? 5 : 14; if (!p) ctx.moveTo(Math.cos(pa) * pr, Math.sin(pa) * pr); else ctx.lineTo(Math.cos(pa) * pr, Math.sin(pa) * pr); } ctx.closePath(); }
      R.ink(ctx, col, 0.9 * (1 - k2 * 0.6));
      ctx.restore();
    } else if (style === "vague") {
      // a phone, posting
      ctx.beginPath(); ctx.rect(x + s * 0.12, gy - s * 0.1, s * 0.07, s * 0.12); R.ink(ctx, INK.blue, 0.85);
      ctx.beginPath(); ctx.rect(x + s * 0.13, gy - s * 0.09, s * 0.05, s * 0.08); R.paper(ctx, 0.9);
      ctx.font = "700 " + Math.round(s * 0.08) + "px Rubik, sans-serif"; ctx.fillStyle = INK.blue; ctx.globalAlpha = 0.8;
      ctx.fillText("...", x + s * 0.21, gy - s * 0.02);
    } else if (style === "stretch") {
      ctx.beginPath();
      for (var rr2 = 0; rr2 < 3; rr2++) { ctx.moveTo(x + s * 0.2, gy + rr2 * s * 0.05); ctx.lineTo(x + s * 0.32, gy - s * 0.06 + rr2 * s * 0.05); }
      R.inkStroke(ctx, INK.yellow, Math.max(2, s * 0.02), 0.95);
    }
    ctx.restore();
  }

  // Map the plant's state to drawing parameters.
  function anim(P, t, night) {
    var sp = SPECIES[P.species], st = P.state, style = st ? sp.react[st] : null;
    var A = { droop: 0, ink: 1, style: style, fold: 0, crisp: 0 };
    if (st === "dry") A.droop = 0.55;
    if (style === "flop") A.droop = 0.9;
    if (style === "faint") A.droop = 1;
    if (style === "limp" || style === "soggy") A.droop = 0.65;
    if (style === "curl") A.curl = true;
    if (style === "crispy") { A.crisp = 0.8; A.droop = 0.3; }
    if (style === "leggy") A.leggy = true;
    if (style === "pale") A.ink = 0.6;
    if (style === "stretch") A.stretch = true;
    if (style === "bloated") A.bloat = true;
    if (style === "nosplit") A.nosplit = true;
    if (style === "vague") A.vague = true;
    if (style === "tips") A.tips = true;
    if (style === "cry") A.cry = true;
    if (style === "hooch") A.hooch = true;
    if (style === "overflow") A.overflow = true;
    if (style === "ornery" && P.species === "snake" && st === "wet") A.flop = true;
    if (style === "spiral") A.dropLeaf = true;
    if (style === "smug") A.droop = 0;
    if (P.species === "calathea") A.fold = Math.max(night ? 1 : 0, style === "fold" ? 0.8 : 0);
    if (P.species === "snake" || P.species === "succulent" || P.species === "starter") A.droop = Math.min(A.droop, 0.15);
    return A;
  }

  // Draw one plant whose pot bottom sits at (x, y).
  function draw(ctx, P, x, y, s, t, opts) {
    opts = opts || {};
    var rnd = R.rng(P.seed);
    var A = anim(P, t, opts.night);
    if (opts.cutout) { A.holes = true; A.ink *= 1.15; }
    var sp = P.species;
    var box = { x: x - s * 0.32, y: y - s * 0.6, w: s * 0.64, h: s * 0.6 };

    if (P.jar) {
      var jw = s * 0.26, jh = s * 0.36;
      drawGlassJar(ctx, x, y, jw, jh); R.paper(ctx, 0.7);
      ctx.save(); drawGlassJar(ctx, x, y, jw, jh); ctx.clip();
      ctx.beginPath(); ctx.rect(x - jw, y - jh * 0.65, jw * 2, jh * 0.65); R.tone(ctx, INK.blue, 0.3, 3, 0.9); R.ink(ctx, INK.blue, 0.15);
      // roots
      var rf = Math.max(0, Math.min(1, P.rooted));
      if (rf > 0.05) {
        ctx.beginPath();
        for (var r = 0; r < 4; r++) { ctx.moveTo(x, y - jh * 0.5); ctx.quadraticCurveTo(x + (r - 1.5) * jw * 0.15, y - jh * 0.3, x + (r - 1.5) * jw * 0.25 * rf, y - jh * 0.5 + jh * 0.45 * rf); }
        R.inkStroke(ctx, INK.yellow, Math.max(1, s * 0.01), 0.95);
      }
      ctx.restore();
      drawGlassJar(ctx, x, y, jw, jh); R.inkStroke(ctx, INK.blue, 1.2, 0.5);
      ctx.beginPath(); ctx.moveTo(x, y - jh * 0.5); ctx.lineTo(x + s * 0.02, y - jh - s * 0.12);
      R.inkStroke(ctx, INK.green, Math.max(1.5, s * 0.014), 0.85);
      var shape = { pothos: "heart", fiddle: "violin", snake: "sword", succulent: "plump", monstera: "heart", spider: "lance" }[sp] || "oval";
      leaf(ctx, x + s * 0.02, y - jh - s * 0.12, 0.5, shape, s * 0.13, s * 0.1);
      if (sp !== "snake" && sp !== "succulent") leaf(ctx, x + s * 0.01, y - jh - s * 0.04, -0.7, shape, s * 0.1, s * 0.08);
      box = { x: x - s * 0.25, y: y - jh - s * 0.3, w: s * 0.5, h: jh + s * 0.3 };
      P._box = box; P._top = box.y;
      return;
    }

    var d = sp === "starter" ? { w: s * 0.4, h: 0 } : drawPot(ctx, x, y, P.pot, s, P.m, P.rootbound, t, P.potStyle);
    var ox = x, oy = y - d.h * 0.97;
    ctx.save();
    ctx.translate(ox, oy);
    // whole-plant motion by reaction
    var style = A.style;
    var sway = Math.sin(t * 0.7 + P.seed) * 0.012;
    if (style === "sloppy") sway = Math.sin(t * 1.9) * 0.16;
    if (style === "ornery") sway = Math.sin(t * 40) * 0.025;
    if (style === "spiral") sway = Math.sin(t * 25) * 0.02;
    if (style === "faint") sway = -0.35;
    sway += (P.lean || 0) * 0.12;
    if (P.hanging) sway *= 0.5;
    ctx.rotate(sway);
    if (style === "bloated") ctx.scale(1.08, 1);
    if (style === "stretch") ctx.scale(0.9, 1.15);
    var h = DRAW[sp](ctx, P, s, rnd, A, t) || s * 0.5;
    drawTired(ctx, P, s, d);
    ctx.restore();
    // fallen leaf on the sill (fiddle spiral)
    if (A.dropLeaf) leaf(ctx, x + d.w * 0.75, y - 2, 1.45, "violin", s * 0.16, s * 0.11);
    var top = oy - h;
    if (style) glyphs(ctx, P, x, top, s, t, style);
    var bw = Math.max(d.w * 1.2, s * 0.55);
    P._box = { x: x - bw / 2, y: top, w: bw, h: y - top };
    P._top = top;
  }

  // Lowercase a species name for mid-sentence use, keeping proper nouns (Boston).
  function lower(n) { return n.toLowerCase().replace(/^boston/, "Boston"); }

  HH.P = { GLAZE: GLAZE, lower: lower, SPECIES: SPECIES, ORDER: ORDER, lightOK: lightOK, draw: draw, potDims: potDims, leaf: leaf, drawPot: drawPot };
})();
