/* Today's sill: the real-time windowsill's daily puzzle.
 * Each calendar day brings one twist (a heatwave, an ex visiting, an audition...). Rearrange the plants until
 * everyone is happy with their light, their neighbors and the twist. Every puzzle is checked to be solvable with
 * the plants you have. Solving it gives a stamp, a growth boost until midnight and a shareable grid.
 * Nothing is lost by skipping a day. */
(function () {
  var HH = (window.HH = window.HH || {});
  var SP = HH.P.SPECIES, OPIN = HH.Week.OPINIONS, LIGHT = HH.S.SPOT_LIGHT;

  var HEAT_OK = { succulent: 1, snake: 1, starter: 1 };
  var DARK_OK = { snake: 1, pothos: 1, starter: 1 };
  var EMOJI = { pothos: "🍃", fiddle: "🌳", fern: "🌿", snake: "🐍", succulent: "🌵", monstera: "🌴", calathea: "🎋", spider: "🕷️", starter: "🍞" };

  function hash(str) { var h = 2166136261; for (var i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
  function rng(seed) { return function () { seed = (seed + 0x6D2B79F5) | 0; var t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

  var Daily = { EMOJI: EMOJI };
  Daily.dateKey = function (now) { var d = new Date(now); return d.getFullYear() + "-" + ("0" + (d.getMonth() + 1)).slice(-2) + "-" + ("0" + d.getDate()).slice(-2); };
  Daily.midnight = function (now) { var d = new Date(now); d.setHours(24, 0, 0, 0); return d.getTime(); };

  function potted(W) { return W.plants.filter(function (p) { return !p.jar && !p.boxed; }); }
  function byId(W, id) { for (var i = 0; i < W.plants.length; i++) if (W.plants[i].id === id) return W.plants[i]; return null; }

  // spot adjacency from the layout on screen: same row, next to each other
  function adjacency(L, spots) {
    var adj = {};
    spots.forEach(function (a) { adj[a] = []; });
    spots.forEach(function (a) {
      spots.forEach(function (b) {
        if (a === b) return;
        var qa = L.spots[a], qb = L.spots[b];
        if (!qa || !qb || qa.row !== qb.row || qa.row === "hook") return;
        if (Math.abs(qa.x - qb.x) <= L.u * 1.6) adj[a].push(b);
      });
    });
    return adj;
  }

  // How plant P feels at spot s, given what's at the neighboring spots. Returns null if happy, or the reason.
  function why(d, P, s, neighborsOf, maxLight) {
    if (P.jar) return null;
    var sp = P.species, li = LIGHT[s], t = d.twist || {}, wx = d.weather;
    if (sp === "starter" && s === 8) return "Can't hang from a hook. It's dough.";
    if (sp !== "starter" && !HH.P.lightOK(sp, li)) return SP[sp].light === "soft" ? "Too bright here" : "Wants more light";
    if (wx === "heat" && li >= 1 && !HEAT_OK[sp]) return "Too hot in the sunny spots today";
    if (wx === "cloudy" && li <= 0.45 && !DARK_OK[sp]) return "Too gloomy in the corner today";
    if (t.id === "spotlight" && P.id === t.a && li < maxLight) return "Wants the sunniest spot";
    var ns = neighborsOf(s);
    for (var i = 0; i < ns.length; i++) {
      var o = ns[i]; if (o.jar) continue;
      if (OPIN[sp] && OPIN[sp].hates.indexOf(o.species) >= 0) return "Can't stand " + o.name;
      if (t.id === "ex" && ((P.id === t.a && o.id === t.b) || (P.id === t.b && o.id === t.a))) return "Won't sit by " + o.name + " (the ex)";
      if (t.id === "mood" && o.id === t.a) return o.name + " is in a mood";
    }
    if (t.id === "reunion" && (P.id === t.a || P.id === t.b)) {
      var other = P.id === t.a ? t.b : t.a;
      if (!ns.some(function (o) { return o.id === other; })) return "Wants to sit with their friend";
    }
    return null;
  }

  function context(W, L) {
    var spots = HH.Sim.spotsOpen(W);
    var adj = adjacency(L, spots);
    var maxLight = Math.max.apply(null, spots.map(function (s) { return LIGHT[s]; }));
    return { spots: spots, adj: adj, maxLight: maxLight };
  }

  // Each plant's mood right now: [{ P, why }]
  Daily.moods = function (W, L, d) {
    var c = context(W, L), at = {};
    W.plants.forEach(function (p) { at[p.spot] = p; });
    function nb(s) { return (c.adj[s] || []).map(function (x) { return at[x]; }).filter(Boolean); }
    return W.plants.filter(function (p) { return !p.boxed; }).map(function (p) {
      var w = why(d, p, p.spot, nb, c.maxLight);
      if (w && w.indexOf("their friend") >= 0) { var o = byId(W, p.id === d.twist.a ? d.twist.b : d.twist.a); if (o) w = "Wants to sit with " + o.name; }
      return { P: p, why: w };
    });
  };
  Daily.off = function (d) { return !d || d.few || d.stuck; };
  Daily.allHappy = function (W, L, d) { return Daily.moods(W, L, d).every(function (m) { return !m.why; }); };

  // Is there any arrangement where everyone is happy? Backtracking over spots; capped so it never stalls.
  Daily.solvable = function (W, L, d) {
    var c = context(W, L);
    var ps = W.plants.filter(function (p) { return !p.boxed; });
    if (ps.length > c.spots.length) return false;
    var t = d.twist || {};
    ps.sort(function (a, b) { return ((b.id === t.a || b.id === t.b) ? 1 : 0) - ((a.id === t.a || a.id === t.b) ? 1 : 0); });
    var at = {}, used = {}, nodes = 0;
    function nb(s) { return (c.adj[s] || []).map(function (x) { return at[x]; }).filter(Boolean); }
    function ok(i) {
      // check placed plants whose neighbors are all decided enough: check everyone placed, ignoring the reunion rule until the end
      for (var k = 0; k <= i; k++) {
        var p = ps[k], w = why(d, p, p._s, nb, c.maxLight);
        if (w && !(w === "Wants to sit with their friend" && i < ps.length - 1)) return false;
      }
      return true;
    }
    function go(i) {
      if (++nodes > 60000) return false;
      if (i === ps.length) { Daily.lastSolution = ps.map(function (p) { return [p.id, p._s]; }); return true; }
      for (var j = 0; j < c.spots.length; j++) {
        var s = c.spots[j]; if (used[s]) continue;
        ps[i]._s = s; at[s] = ps[i]; used[s] = true;
        // temporarily pretend this plant sits at s for the checks
        var save = ps[i].spot; ps[i].spot = s;
        var good = ok(i) && go(i + 1);
        ps[i].spot = save;
        delete at[s]; used[s] = false;
        if (good) return true;
      }
      return false;
    }
    var res = go(0);
    ps.forEach(function (p) { delete p._s; });
    return res;
  };

  // Make today's puzzle (once per day; stored on the world so it doesn't change).
  Daily.make = function (W, L, now) {
    var date = Daily.dateKey(now);
    var plants = potted(W);
    if (plants.length < 3) return { date: date, few: true };
    var r = rng(hash(date + ":" + W.created));
    function pick(arr) { return arr[Math.floor(r() * arr.length)]; }
    function shuffle(arr) { for (var i = arr.length - 1; i > 0; i--) { var j = Math.floor(r() * (i + 1)); var x = arr[i]; arr[i] = arr[j]; arr[j] = x; } return arr; }
    function sadCount(d) { return Daily.moods(W, L, d).filter(function (m) { return m.why; }).length; }
    // 1) a social twist that upsets someone and can be solved
    var best = null, t0 = Date.now();
    shuffle(["ex", "spotlight", "reunion", "mood"]).some(function (id) {
      for (var k = 0; k < 4; k++) {
        var a = pick(plants), b = pick(plants.filter(function (p) { return p !== a; }));
        if (id === "spotlight" && a.species === "starter") continue;
        var d = { date: date, twist: { id: id, a: a.id, b: b.id }, moves: 0, solved: false };
        if (sadCount(d) && Daily.solvable(W, L, d)) { best = d; return true; }
        if (Date.now() - t0 > 500) return true;
      }
      return false;
    });
    if (!best) best = { date: date, twist: { id: "calm" }, moves: 0, solved: false };
    // 2) most days, weather on top, if it makes things harder and it's still solvable
    if (r() < 0.65) shuffle(["heat", "cloudy"]).some(function (wx) {
      var d = { date: date, twist: best.twist, weather: wx, moves: 0, solved: false };
      if (sadCount(d) > sadCount(best) && Daily.solvable(W, L, d)) { best = d; return true; }
      return false;
    });
    if (best.twist.id === "calm" && !best.weather && !Daily.solvable(W, L, best)) best = null;
    if (best) { best.start = Daily.grid(W, L, best); best.easy = Daily.allHappy(W, L, best); return best; }
    return { date: date, stuck: true }; // nothing fits today (shouldn't happen with a normal sill): no puzzle
  };

  // The day's story: a headline and a few group-chat lines that set up the twist.
  Daily.story = function (W, d) {
    var main = storyMain(W, d);
    if (!d.weather) return main;
    var wx = storyMain(W, { twist: { id: d.weather + "_" } });
    if (d.twist.id === "calm") return wx;
    return { head: wx.head + " · " + main.head, chat: wx.chat.slice(0, 1).concat(main.chat) };
  };
  function storyMain(W, d) {
    var t = d.twist || {}, a = byId(W, t.a), b = byId(W, t.b);
    var any = potted(W), loud = any.filter(function (p) { return p.species === "fern" || p.species === "fiddle" || p.species === "pothos"; })[0] || any[0];
    var an = a ? a.name : "Someone", bn = b ? b.name : "someone";
    switch (t.id) {
      case "heat_": return { head: "Heatwave", chat: [[loud.name, "it is 94 degrees. the sunny spots are a [goddamn] oven today"], [any[any.length - 1].name, "only the desert plants are allowed in the middle. everyone else, shade"]] };
      case "cloudy_": return { head: "Gray all day", chat: [[loud.name, "it's so dark the corners feel like a [damn] basement"], [any[0].name, "nobody wants a corner today except the tough ones"]] };
      case "ex": return { head: an + "'s ex is visiting", chat: [[an, "so " + bn + " and I used to be a thing"], [bn, "we do NOT need to sit together. like, at [fucking] all"], [loud.name, "seat them apart or there will be a scene"]] };
      case "spotlight": return { head: an + " has an audition", chat: [[an, "I have an audition today and I need the sunniest spot. THE sunniest."], [loud === a ? any[any.length - 1].name : loud.name, "here we [fucking] go"]] };
      case "reunion": return { head: an + " and " + bn + " made up", chat: [[an, "ok " + bn + " and I talked it out"], [bn, "we want to sit together today. right next to each other"], [loud.name, "this is so [damn] sweet. I'm crying. seat them together"]] };
      case "mood": return { head: an + " is in a mood", chat: [[an, "don't talk to me today"], [loud === a ? any[any.length - 1].name : loud.name, "nobody wants to sit next to " + an + " today. Oh my [god]."]] };
      default: return { head: "A calm day", chat: [[loud.name, "no drama today. just good light and good neighbors. weird, right?"]] };
    }
  }

  // A grid line of the sill, left to right, row by row: plant emoji + mood face.
  Daily.grid = function (W, L, d) {
    var moods = Daily.moods(W, L, d), m = {};
    moods.forEach(function (x) { m[x.P.id] = x.why; });
    var rows = { hook: [], shelf: [], sill: [], stand: [] };
    W.plants.filter(function (p) { return !p.boxed; }).forEach(function (p) { var q = L.spots[p.spot]; if (q) rows[q.row].push([q.x, p]); });
    return ["hook", "shelf", "sill", "stand"].map(function (r) {
      return rows[r].sort(function (a, b) { return a[0] - b[0]; }).map(function (e) { var p = e[1]; return (p.jar ? "🫙" : EMOJI[p.species]) + (m[p.id] ? "😤" : "😊"); }).join(" ");
    }).filter(Boolean).join("\n");
  };
  Daily.share = function (W, L, d) {
    var dt = new Date(d.date + "T12:00:00");
    var head = Daily.story(W, d).head;
    return "Houseplant Havoc · Today's sill · " + dt.toLocaleDateString("en-US", { month: "short", day: "numeric" }) + "\n" + head + "\n\n" +
      (d.start ? d.start + "\n⬇️\n" : "") + Daily.grid(W, L, d) + "\n\n" +
      (d.moves === 1 ? "1 move" : d.moves + " moves") + "\nmemoryleakgames.com/houseplant-havoc";
  };

  HH.Daily = Daily;
})();
