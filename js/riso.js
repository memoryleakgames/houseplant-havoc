/* Riso print helpers: four inks on cream paper, multiply overprint, halftone and grain. */
(function () {
  var HH = (window.HH = window.HH || {});

  var INK = {
    paper: "#F4EEDF",
    pink: "#FF48B0",
    green: "#00A95C",
    yellow: "#FFE800",
    blue: "#0078BF"
  };

  var R = { INK: INK };
  var patCache = {};

  // Seeded random, so each plant and the background always print the same.
  R.rng = function (seed) {
    var s = (seed >>> 0) || 1;
    return function () {
      s ^= s << 13; s >>>= 0;
      s ^= s >>> 17;
      s ^= s << 5; s >>>= 0;
      return (s >>> 0) / 4294967296;
    };
  };

  // Halftone dot pattern for one ink. density 0..1, cell in px.
  R.halftone = function (ctx, ink, density, cell) {
    cell = Math.max(3, Math.round(cell || 6));
    var key = ink + "|" + density.toFixed(2) + "|" + cell;
    if (patCache[key]) return patCache[key];
    var c = document.createElement("canvas");
    var n = cell * 2;
    c.width = c.height = n;
    var g = c.getContext("2d");
    g.fillStyle = ink;
    var r = Math.sqrt(density) * cell * 0.62;
    // 45-degree screen: dots on a diamond lattice
    [[0, 0], [n, 0], [0, n], [n, n], [cell, cell]].forEach(function (p) {
      g.beginPath();
      g.arc(p[0], p[1], r, 0, Math.PI * 2);
      g.fill();
    });
    var pat = ctx.createPattern(c, "repeat");
    patCache[key] = pat;
    return pat;
  };

  // Paper grain: speckles of ink-free paper and dark fibres.
  var grainCanvas = null;
  R.grain = function () {
    if (grainCanvas) return grainCanvas;
    var c = document.createElement("canvas");
    c.width = c.height = 256;
    var g = c.getContext("2d");
    var img = g.createImageData(256, 256);
    var rnd = R.rng(90210);
    for (var i = 0; i < img.data.length; i += 4) {
      var v = rnd();
      var a = 0;
      var col = 255;
      if (v < 0.035) { col = 60; a = 25 + rnd() * 35; }        // dark specks
      else if (v > 0.9) { col = 255; a = 90 + rnd() * 120; } // ink dropouts
      img.data[i] = col; img.data[i + 1] = col - (col === 255 ? 6 : 0); img.data[i + 2] = col - (col === 255 ? 20 : 0);
      img.data[i + 3] = a;
    }
    g.putImageData(img, 0, 0);
    grainCanvas = c;
    return c;
  };

  // Draw the grain over a rect (after everything else).
  R.grainOver = function (ctx, w, h, scale) {
    var pat = ctx.createPattern(R.grain(), "repeat");
    ctx.save();
    if (scale && scale !== 1) ctx.scale(scale, scale);
    ctx.fillStyle = pat;
    ctx.globalAlpha = 0.45;
    ctx.fillRect(0, 0, w / (scale || 1), h / (scale || 1));
    ctx.restore();
  };

  // Fill the current path with an ink in multiply (overprint) mode.
  R.ink = function (ctx, ink, alpha) {
    ctx.save();
    ctx.globalCompositeOperation = "multiply";
    ctx.globalAlpha = alpha == null ? 0.92 : alpha;
    ctx.fillStyle = ink;
    ctx.fill();
    ctx.restore();
  };
  R.inkStroke = function (ctx, ink, width, alpha) {
    ctx.save();
    ctx.globalCompositeOperation = "multiply";
    ctx.globalAlpha = alpha == null ? 0.92 : alpha;
    ctx.strokeStyle = ink;
    ctx.lineWidth = width;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.stroke();
    ctx.restore();
  };
  // Knock out to paper (a line or shape with no ink).
  R.paper = function (ctx, alpha) {
    ctx.save();
    ctx.globalAlpha = alpha == null ? 1 : alpha;
    ctx.fillStyle = INK.paper;
    ctx.fill();
    ctx.restore();
  };
  R.paperStroke = function (ctx, width, alpha) {
    ctx.save();
    ctx.globalAlpha = alpha == null ? 1 : alpha;
    ctx.strokeStyle = INK.paper;
    ctx.lineWidth = width;
    ctx.lineCap = "round";
    ctx.stroke();
    ctx.restore();
  };
  R.tone = function (ctx, ink, density, cell, alpha) {
    ctx.save();
    ctx.globalCompositeOperation = "multiply";
    ctx.globalAlpha = alpha == null ? 1 : alpha;
    ctx.fillStyle = R.halftone(ctx, ink, density, cell);
    ctx.fill();
    ctx.restore();
  };

  R.rect = function (ctx, x, y, w, h) { ctx.beginPath(); ctx.rect(x, y, w, h); };

  HH.R = R;
})();
