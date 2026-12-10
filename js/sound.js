/* Synth sounds: soft pours, rustles, pops and chimes. Sound on/off and volume come from the studio's shared
   settings (ML.input.settings, key ml.settings), so they match every MemoryLeak game. */
(function () {
  var HH = (window.HH = window.HH || {});
  var ac = null, master = null, pour = null;
  var SET = window.ML && ML.input && ML.input.settings;
  var muted = SET ? !SET.get().sound : false;
  function level() { return muted ? 0 : 0.6 * (SET ? SET.get().volume : 0.8); }
  if (SET) SET.onChange(function (v) { muted = !v.sound; if (master) master.gain.value = level(); });

  function ctx() {
    if (!ac) {
      var AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      ac = new AC();
      master = ac.createGain();
      master.gain.value = level();
      master.connect(ac.destination);
    }
    if (ac.state === "suspended") ac.resume();
    return ac;
  }

  function noiseBuf(a) {
    var b = a.createBuffer(1, a.sampleRate * 1.5, a.sampleRate), d = b.getChannelData(0);
    for (var i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    return b;
  }
  var nb = null;

  function tone(freq, dur, type, vol, slide) {
    var a = ctx(); if (!a) return;
    var o = a.createOscillator(), g = a.createGain(), t = a.currentTime;
    o.type = type || "sine"; o.frequency.setValueAtTime(freq, t);
    if (slide) o.frequency.exponentialRampToValueAtTime(freq * slide, t + dur);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol || 0.2, t + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(master); o.start(t); o.stop(t + dur + 0.02);
  }

  function burst(dur, f, q, vol) {
    var a = ctx(); if (!a) return;
    nb = nb || noiseBuf(a);
    var s = a.createBufferSource(), bp = a.createBiquadFilter(), g = a.createGain(), t = a.currentTime;
    s.buffer = nb; bp.type = "bandpass"; bp.frequency.value = f; bp.Q.value = q;
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(bp); bp.connect(g); g.connect(master); s.start(t); s.stop(t + dur);
  }

  var Snd = {
    unlock: function () { ctx(); },
    get muted() { return muted; },
    setMuted: function (m) {
      if (SET) { SET.set({ sound: !m }); return; }
      muted = !!m;
      if (master) master.gain.value = level();
    },
    pourStart: function () {
      var a = ctx(); if (!a || pour) return;
      nb = nb || noiseBuf(a);
      var s = a.createBufferSource(), bp = a.createBiquadFilter(), g = a.createGain();
      s.buffer = nb; s.loop = true; bp.type = "bandpass"; bp.frequency.value = 900; bp.Q.value = 0.8;
      g.gain.value = 0.0001; g.gain.exponentialRampToValueAtTime(0.12, a.currentTime + 0.15);
      s.connect(bp); bp.connect(g); g.connect(master); s.start();
      pour = { s: s, g: g, bp: bp };
    },
    pourLevel: function (k) { if (pour && ac) pour.bp.frequency.setTargetAtTime(700 + k * 900, ac.currentTime, 0.2); },
    pourStop: function () {
      if (!pour || !ac) return;
      var p = pour; pour = null;
      p.g.gain.setTargetAtTime(0.0001, ac.currentTime, 0.08);
      setTimeout(function () { try { p.s.stop(); } catch (e) {} }, 400);
    },
    rustle: function () { burst(0.18, 2600, 1.5, 0.12); setTimeout(function () { burst(0.12, 3200, 1.5, 0.08); }, 70); },
    pop: function () { tone(220, 0.12, "sine", 0.25, 2.2); burst(0.08, 1200, 2, 0.1); },
    chime: function () { tone(784, 0.5, "sine", 0.12); setTimeout(function () { tone(1175, 0.6, "sine", 0.1); }, 110); },
    paper: function () { burst(0.22, 4200, 0.7, 0.07); },
    snip: function () { burst(0.04, 5200, 3, 0.16); setTimeout(function () { burst(0.035, 6000, 3, 0.12); }, 90); setTimeout(function () { burst(0.15, 3000, 1.2, 0.06); }, 160); },
    tap: function () { tone(520, 0.06, "triangle", 0.08); },
    sad: function () { tone(330, 0.4, "triangle", 0.08, 0.7); },
    glorp: function () { tone(140, 0.25, "sine", 0.22, 1.8); setTimeout(function () { tone(260, 0.15, "sine", 0.15, 0.6); }, 160); }
  };
  HH.Snd = Snd;
})();
