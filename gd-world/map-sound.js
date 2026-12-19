// GD WORLD 地圖環境音（GDW-MAP-SOUND）：全部用 Web Audio 即時合成，不載入音檔。
// 鳥瞰：海浪拍岸、高空風聲、海鷗與小鳥；移動：火車鐵軌聲、出發汽笛；支線載具各有移動聲。
// 音量跟著 GDAudio「音效」設定（0 = 靜音），六都全景時風聲加大更有高空感。
(function () {
  if (!document.body.classList.contains('play') || window.GDWSound) return;
  var AC = window.AudioContext || window.webkitAudioContext;
  var ctx = null, out = null, noiseBuf = null, amb = null, timers = [], loops = [];
  var AMBIENT = 1.4; // 環境音總量：約 -30 dBFS，在音樂底下但聽得到

  function vol() { var a = window.GDAudio; return a && typeof a.sfx === 'number' ? a.sfx : 1; }
  function rnd(a, b) { return a + Math.random() * (b - a); }
  function context() {
    if (!AC) return null;
    if (!ctx) {
      ctx = new AC();
      out = ctx.createGain(); out.gain.value = vol(); out.connect(ctx.destination);
    }
    if (ctx.state === 'suspended' && !document.hidden) ctx.resume();
    return ctx;
  }
  function pink() { // 4 秒粉紅噪音，循環當海浪與風的素材
    if (noiseBuf) return noiseBuf;
    var n = ctx.sampleRate * 4, buf = ctx.createBuffer(1, n, ctx.sampleRate), d = buf.getChannelData(0);
    var b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;
    for (var i = 0; i < n; i++) {
      var w = Math.random() * 2 - 1;
      b0 = .99886 * b0 + w * .0555179; b1 = .99332 * b1 + w * .0750759; b2 = .969 * b2 + w * .153852;
      b3 = .8665 * b3 + w * .3104856; b4 = .55 * b4 + w * .5329522; b5 = -.7616 * b5 - w * .016898;
      d[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + w * .5362) * .11; b6 = w * .115926;
    }
    return (noiseBuf = buf);
  }
  function source(rate) {
    var s = ctx.createBufferSource(); s.buffer = pink(); s.loop = true;
    s.playbackRate.value = rate || 1; s.start(0, Math.random() * 3.5); loops.push(s); return s;
  }
  function filter(type, f, q) { var x = ctx.createBiquadFilter(); x.type = type; x.frequency.value = f; x.Q.value = q || .7; return x; }
  function gain(v) { var g = ctx.createGain(); g.gain.value = v; return g; }
  function pan(v) { if (!ctx.createStereoPanner) return gain(1); var p = ctx.createStereoPanner(); p.pan.value = v; return p; }
  function later(fn, ms) { timers.push(setTimeout(fn, ms)); }
  function chain() { for (var i = 0; i < arguments.length - 1; i++) arguments[i].connect(arguments[i + 1]); return arguments[arguments.length - 1]; }

  // —— 環境音 ——
  function ambient() {
    if (amb) return;
    var bus = gain(0); bus.connect(out);
    bus.gain.setTargetAtTime(AMBIENT, ctx.currentTime, 1.5); // 慢慢淡入
    // 海浪：低頻湧浪 + 拍岸後的白沫嘶聲，左右各一層錯開
    var surf = [-.55, .55].map(function (p) {
      var body = gain(.05), fizz = gain(0);
      chain(source(.9), filter('lowpass', 420, .5), body, pan(p), bus);
      chain(source(1.1), filter('bandpass', 2600, .6), fizz, pan(p * .8), bus);
      return { body: body, fizz: fizz };
    });
    // 高空風：帶通噪音，頻率與強弱慢慢飄
    var windF = filter('bandpass', 420, 1.4), windG = gain(.05);
    chain(source(.7), windF, windG, bus);
    var gust = filter('bandpass', 900, 3), gustG = gain(0);
    chain(source(1.3), gust, gustG, pan(.3), bus);
    amb = { bus: bus, surf: surf, windF: windF, windG: windG, gust: gust, gustG: gustG };
    surf.forEach(function (s, i) { later(function () { wave(s); }, i * 2300 + 400); });
    windDrift(); later(gull, rnd(2500, 6000)); later(songbird, rnd(7000, 14000));
  }
  function over() { var m = document.querySelector('main'); return !!(m && m.classList.contains('over')); }
  function wave(s) {
    if (!amb) return;
    var t = ctx.currentTime, up = rnd(1.2, 2.2), peak = rnd(.22, .4) * (over() ? .75 : 1);
    s.body.gain.cancelScheduledValues(t);
    s.body.gain.setValueAtTime(s.body.gain.value, t);
    s.body.gain.linearRampToValueAtTime(peak, t + up); // 浪捲起
    s.body.gain.setTargetAtTime(.05, t + up, rnd(.9, 1.6)); // 退去
    s.fizz.gain.cancelScheduledValues(t);
    s.fizz.gain.setValueAtTime(0, t + up * .8);
    s.fizz.gain.linearRampToValueAtTime(peak * .22, t + up + .15); // 拍岸白沫
    s.fizz.gain.setTargetAtTime(0, t + up + .2, rnd(.6, 1.1));
    later(function () { wave(s); }, (up + rnd(2.4, 4.6)) * 1000);
  }
  function windDrift() {
    if (!amb) return;
    var t = ctx.currentTime, high = over();
    amb.windF.frequency.setTargetAtTime(rnd(280, high ? 760 : 560), t, 1.8);
    amb.windG.gain.setTargetAtTime(rnd(.04, .09) * (high ? 2.2 : 1), t, 2.2);
    if (Math.random() < (high ? .45 : .2)) { // 偶爾一陣呼嘯
      amb.gust.frequency.setValueAtTime(rnd(600, 900), t);
      amb.gust.frequency.linearRampToValueAtTime(rnd(1100, 1600), t + 1.6);
      amb.gustG.gain.setTargetAtTime(rnd(.03, .06) * (high ? 1.6 : 1), t, .6);
      amb.gustG.gain.setTargetAtTime(0, t + 1.8, .9);
    }
    later(windDrift, rnd(2500, 4500));
  }
  function gull() { // 海鷗：2～4 聲往下滑的「啊—」
    if (!amb) return;
    var t = ctx.currentTime + .05, n = 2 + Math.floor(Math.random() * 3), p = pan(rnd(-.8, .8)), dist = rnd(.25, .6);
    p.connect(amb.bus);
    for (var i = 0; i < n; i++) {
      var s = t + i * rnd(.32, .45), len = i === n - 1 ? rnd(.45, .6) : rnd(.22, .32), f0 = rnd(1250, 1550);
      var o = ctx.createOscillator(), bp = filter('bandpass', 1900, 2.2), g = gain(0);
      o.type = 'sawtooth';
      o.frequency.setValueAtTime(f0 * .78, s);
      o.frequency.linearRampToValueAtTime(f0 * 1.18, s + len * .25);
      o.frequency.exponentialRampToValueAtTime(f0 * .62, s + len);
      var vib = ctx.createOscillator(), vg = gain(f0 * .03); vib.frequency.value = rnd(16, 24);
      vib.connect(vg); vg.connect(o.frequency);
      g.gain.setValueAtTime(0, s);
      g.gain.linearRampToValueAtTime(.11 * dist, s + .03);
      g.gain.setTargetAtTime(0, s + len * .7, .06);
      chain(o, bp, g, p);
      o.start(s); vib.start(s); o.stop(s + len + .3); vib.stop(s + len + .3);
    }
    later(gull, rnd(over() ? 5000 : 7000, over() ? 11000 : 16000));
  }
  function songbird() { // 陸地小鳥：短促啾啾
    if (!amb) return;
    var t = ctx.currentTime + .05, n = 2 + Math.floor(Math.random() * 4), p = pan(rnd(-.6, .6));
    p.connect(amb.bus);
    for (var i = 0; i < n; i++) {
      var s = t + i * rnd(.09, .16), f = rnd(3200, 4600), o = ctx.createOscillator(), g = gain(0);
      o.type = 'sine';
      o.frequency.setValueAtTime(f, s);
      o.frequency.exponentialRampToValueAtTime(f * rnd(1.25, 1.5), s + .05);
      o.frequency.exponentialRampToValueAtTime(f * .85, s + .08);
      g.gain.setValueAtTime(0, s); g.gain.linearRampToValueAtTime(.035, s + .01); g.gain.setTargetAtTime(0, s + .05, .02);
      chain(o, g, p); o.start(s); o.stop(s + .15);
    }
    later(songbird, rnd(over() ? 16000 : 9000, over() ? 30000 : 20000));
  }

  // —— 移動音 ——
  function hit(t, f, len, v, type, q) { // 一聲濾波噪音
    var s = ctx.createBufferSource(), x = filter(type || 'bandpass', f, q || 1.2), g = gain(0);
    s.buffer = pink(); chain(s, x, g, out);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + .004); g.gain.setTargetAtTime(0, t + .006, len / 4);
    s.start(t, Math.random() * 3); s.stop(t + len + .1);
  }
  function thump(t, f, v) {
    var o = ctx.createOscillator(), g = gain(0); o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(f * .5, t + .08);
    g.gain.setValueAtTime(v, t); g.gain.setTargetAtTime(0, t + .01, .03); chain(o, g, out); o.start(t); o.stop(t + .2);
  }
  var STEPS = {
    train: function (t, ms) { // 喀噠—喀噠 + 蒸汽噗噗
      var d = ms / 1000;
      [0, .13, d * .5, d * .5 + .13].forEach(function (o, i) { hit(t + o, i % 2 ? 2300 : 1700, .05, .32, 'bandpass', 3); thump(t + o, 95, .16); });
      [.06, d * .5 + .06].forEach(function (o) { hit(t + o, 700, .22, .09, 'lowpass', .7); });
    },
    boat: function (t, ms) { // 船身破浪
      var d = ms / 1000, s = ctx.createBufferSource(), x = filter('bandpass', 500, .8), g = gain(0);
      s.buffer = pink(); chain(s, x, g, out);
      x.frequency.setValueAtTime(400, t); x.frequency.linearRampToValueAtTime(1400, t + d * .45); x.frequency.linearRampToValueAtTime(500, t + d);
      g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(.22, t + d * .35); g.gain.linearRampToValueAtTime(0, t + d);
      s.start(t, Math.random() * 3); s.stop(t + d + .1);
    },
    sub: function (t, ms) { // 咕嚕氣泡
      for (var i = 0; i < 5; i++) {
        var s = t + rnd(0, ms / 1000 * .8), f = rnd(380, 800), o = ctx.createOscillator(), g = gain(0);
        o.frequency.setValueAtTime(f, s); o.frequency.exponentialRampToValueAtTime(f * 2.2, s + .07);
        g.gain.setValueAtTime(.09, s); g.gain.setTargetAtTime(0, s + .02, .025); chain(o, g, out); o.start(s); o.stop(s + .15);
      }
      STEPS.boat(t, ms * .9);
    },
    rocket: function (t, ms) { // 噴射呼嘯
      var d = ms / 1000, s = ctx.createBufferSource(), x = filter('bandpass', 300, 1), g = gain(0);
      s.buffer = pink(); chain(s, x, g, out);
      x.frequency.setValueAtTime(250, t); x.frequency.exponentialRampToValueAtTime(1800, t + d);
      g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(.2, t + d * .3); g.gain.setTargetAtTime(0, t + d * .7, .12);
      s.start(t, Math.random() * 3); s.stop(t + d + .4);
    }
  };
  function step(kind, ms) {
    if (!vol() || !context() || document.hidden) return;
    (STEPS[kind] || STEPS.train)(ctx.currentTime + .01, ms || 450);
  }
  function depart() { // 出發汽笛：兩聲和弦「嗚—嗚」
    if (!vol() || !context() || document.hidden) return;
    var t = ctx.currentTime + .02;
    [[0, .32], [.42, .62]].forEach(function (seg) {
      var lp = filter('lowpass', 1400, .9), g = gain(0); chain(lp, g, out);
      [466, 587, 698].forEach(function (f) {
        var o = ctx.createOscillator(); o.type = 'sawtooth'; o.frequency.value = f * rnd(.997, 1.003); o.connect(lp);
        o.start(t + seg[0]); o.stop(t + seg[1] + .3);
      });
      g.gain.setValueAtTime(0, t + seg[0]); g.gain.linearRampToValueAtTime(.06, t + seg[0] + .05);
      g.gain.setTargetAtTime(0, t + seg[1], .08);
    });
    hit(t, 1200, .6, .05, 'highpass', .5); // 蒸汽嘶
  }

  // —— 音量、背景、支線畫面 ——
  function tick() {
    if (!ctx) return;
    var v = vol(), sheet = document.querySelector('body>section');
    out.gain.setTargetAtTime(v, ctx.currentTime, .15);
    if (amb) amb.bus.gain.setTargetAtTime(AMBIENT * (sheet && !sheet.hidden ? .35 : 1), ctx.currentTime, .4);
    if (!v && amb) stopAmbient();
    else if (v && !amb && !document.hidden) ambient();
  }
  function stopAmbient() {
    timers.forEach(clearTimeout); timers = [];
    if (amb) {
      var bus = amb.bus, old = loops; loops = [];
      bus.gain.setTargetAtTime(0, ctx.currentTime, .2);
      old.forEach(function (s) { try { s.stop(ctx.currentTime + 1); } catch (e) { /* 已停止 */ } });
      setTimeout(function () { bus.disconnect(); }, 1500);
    }
    amb = null;
  }
  document.addEventListener('pointerdown', function () { // 瀏覽器規定：第一次觸碰後才能出聲
    if (!vol() || !context()) return;
    ambient();
  }, { capture: true, passive: true });
  document.addEventListener('visibilitychange', function () {
    if (!ctx) return;
    if (document.hidden) { stopAmbient(); ctx.suspend(); }
    else if (vol()) { ctx.resume(); ambient(); }
  });
  setInterval(tick, 700);

  var meter = null;
  function level() { // 測試用：目前輸出音量（RMS）
    if (!ctx) return 0;
    if (!meter) { meter = ctx.createAnalyser(); meter.fftSize = 2048; out.connect(meter); }
    var d = new Float32Array(meter.fftSize), sum = 0; meter.getFloatTimeDomainData(d);
    for (var i = 0; i < d.length; i++) sum += d[i] * d[i];
    return Math.sqrt(sum / d.length);
  }
  window.GDWSound = { step: step, depart: depart, ctx: context, level: level, get on() { return !!amb; } };
})();
