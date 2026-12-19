/* 抽卡特效（分鏡：七個稀有度各一種演出）。只負責畫面，不碰抽卡結果、扣款與機率。
 * 需要 shop/vendor/gsap（時間軸）；由 gd-shop.js 打開抽卡頁時才載入。
 * 流程：intro（開場）→ 每張卡 cover（蓋牌預兆）→ reveal（翻開）→ clear（換卡、關閉時收乾淨）。
 * 等級 0～6：N 乾脆翻開／R 水光／SR 紫水晶／SSR 金箔／UR 火焰燒開／LR 彩虹極光／GDR 金龍。後台新增的稀有度依排序套最接近的等級，顏色用後台外框色。
 * 手機效能 tier：3 完整、2 粒子減半、1 只留光色與掃光；系統開「減少動態」時不動、不震，只顯示顏色。
 * 預兆的光色只會往上升級，最後一色一定是這張卡真正的等級。
 */
(() => {
  'use strict';
  if (window.GDDrawFx || !window.gsap) return;
  const gsap = window.gsap, CODES = ['N', 'R', 'SR', 'SSR', 'UR', 'LR', 'GDR'];
  const COLOR = ['#cfd6e6', '#3b9cf0', '#a066ff', '#ffcf5c', '#ff3157', 'rainbow', 'dragon'];
  const COVER = [250, 300, 450, 700, 900, 1200, 1600], HOLD = [500, 650, 900, 1200, 1800, 2300, 3000];
  const FILL = { rainbow: 'conic-gradient(#ff5f6d,#ffc371,#f9f871,#5dffb0,#4fc3ff,#b07bff,#ff5fc8,#ff5f6d)', dragon: 'linear-gradient(160deg,#ffe9a0,#ff9c32 35%,#d8261c 70%,#ffd166)' };
  gsap.ticker.lagSmoothing(0); // 照實際時間播：畫面更新慢時也跟觀看器的翻牌、換卡同步
  const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
  const rnd = (a, b) => a + Math.random() * (b - a), TAU = Math.PI * 2;
  let tier = (() => { const c = navigator.hardwareConcurrency || 4, m = navigator.deviceMemory || 4; return c >= 6 && m >= 4 ? 3 : c >= 4 && m >= 2 ? 2 : 1; })();
  let sfx = () => {};

  const style = document.createElement('style');
  style.textContent = `
.gdc-viewer.gdx .gdc-vhead,.gdc-viewer.gdx .gdc-panel{position:relative;z-index:1;transition:opacity .3s}.gdc-viewer.gdx-dark .gdc-panel{opacity:.15}
.gdx-l{position:absolute;pointer-events:none}.gdx-dim{background:#05030c;opacity:0}.gdx-top{z-index:3}
.gdx-edge i{position:absolute;inset:-9px;border-radius:20px;filter:blur(11px);opacity:0}
.gdx-sweep{position:absolute;inset:-20% -60%;pointer-events:none;mix-blend-mode:screen}
.gdx-plate{position:absolute;inset:0;pointer-events:none}
.gdx-stamp{font:900 46px/1 Georgia,"Noto Serif TC","Microsoft JhengHei",serif;white-space:nowrap;color:#fff2ee;letter-spacing:2px;text-shadow:0 0 2px #7a0018,0 3px 0 #b3122f,0 0 18px #ff3157}
.gdx-stamp.lr{background:linear-gradient(90deg,#ff8a94,#ffe08a,#8affc4,#8ad0ff,#d7a6ff);-webkit-background-clip:text;background-clip:text;color:transparent;text-shadow:none;filter:drop-shadow(0 2px 3px #000c)}
.gdx-stamp.dragon{font-size:38px;padding:8px 12px 10px;border-radius:8px;color:#ffe9a8;background:linear-gradient(#c4231b,#7d0c10);border:2px solid #ffd166;text-shadow:0 2px 2px #4a0000;box-shadow:0 6px 22px #000a}
.gdx-pity{font-size:15px;font-weight:900;letter-spacing:3px;color:#fff;background:linear-gradient(90deg,#ff3d9e,#a03dff);padding:5px 12px 5px 15px;border-radius:6px;box-shadow:0 4px 12px #0009}
.gdx-chip{font-size:14px;font-weight:900;color:#ffe9a8;background:#14102ae6;border:1px solid #ffd166;border-radius:999px;padding:6px 14px;white-space:nowrap}
.gdx-orb{min-width:38px;height:38px;padding:0 6px;box-sizing:border-box;border-radius:19px;display:grid;place-items:center;font-weight:900;color:#3a2300;background:radial-gradient(#fffbe0,#ffd166 60%,#e08a1a);box-shadow:0 0 18px #ffd166}
.gds-intro .gds-charge{animation:none;position:relative}.gds-intro canvas{position:absolute;inset:0;width:100%;height:100%}.gds-intro .gdx-edge{width:42%;aspect-ratio:744/1039}`;
  document.head.append(style);

  // ---------- 等級 ----------
  /** 稀有度 → { lv, color }；color 是顏色、'rainbow' 或 'dragon'。 */
  function info(code, meta) {
    const at = CODES.indexOf(code);
    if (at >= 0) return { lv: at, color: COLOR[at] };
    const list = meta?.rarities || [], i = list.findIndex((x) => x.code === code);
    if (i < 0) return { lv: 0, color: COLOR[0] };
    const lv = Math.round(i / Math.max(1, list.length - 1) * 6), f = list[i].frame;
    return { lv, color: Array.isArray(f) ? f[1] || f[0] : FILL[f] ? f : COLOR[lv] };
  }
  const solid = (color) => (color === 'rainbow' ? '#b9a2ff' : color === 'dragon' ? '#ffb13c' : color);

  // ---------- 場景：卡片前後各一張畫布，跟著 GSAP 的時脈畫 ----------
  let sc = null, items = [], live = [];
  function scene(el) {
    if (sc) return sc;
    const stage = el.closest('.gdc-stage'), viewer = el.closest('.gdc-viewer'), s = stage.getBoundingClientRect();
    const w = el.offsetWidth, h = el.offsetHeight;
    sc = { el, stage, viewer, w, h, vw: innerWidth, vh: innerHeight, ox: s.left, oy: s.top, cx: s.left + s.width / 2, cy: s.top + s.height / 2, nodes: [], dpr: Math.min(devicePixelRatio || 1, tier === 3 ? 2 : 1) };
    viewer.classList.add('gdx');
    return sc;
  }
  /** 放一個元素到舞台；x、y 是畫面座標，under＝在卡片後面。 */
  function put(cls, x, y, w, h, under) {
    const d = document.createElement(cls === 'canvas' ? 'canvas' : 'div');
    d.className = 'gdx-l ' + (cls === 'canvas' ? '' : cls) + (under ? '' : ' gdx-top');
    d.style.left = x - sc.ox + 'px'; d.style.top = y - sc.oy + 'px';
    if (w) { d.style.width = w + 'px'; d.style.height = h + 'px'; }
    if (under) sc.stage.insertBefore(d, sc.el); else sc.stage.append(d);
    sc.nodes.push(d); return d;
  }
  function layer(back) {
    const k = back ? 'back' : 'front';
    if (!sc[k]) {
      const c = put('canvas', 0, 0, sc.vw, sc.vh, back); c.width = sc.vw * sc.dpr; c.height = sc.vh * sc.dpr;
      sc[k] = c.getContext('2d');
    }
    return sc[k];
  }
  /** draw(g, 秒, 影格比例) 回傳 false 就移除；back＝畫在卡片後面。 */
  function add(draw, back = false) {
    if (tier === 1 || calm()) return;
    layer(back); items.push({ draw, back, t: 0 });
    if (items.length === 1) gsap.ticker.add(frame);
  }
  function frame(time, delta) {
    const dt = Math.min(delta, 250) / 1000;
    for (const g of [sc?.back, sc?.front]) if (g) { g.setTransform(sc.dpr, 0, 0, sc.dpr, 0, 0); g.globalAlpha = 1; g.globalCompositeOperation = 'source-over'; g.clearRect(0, 0, sc.vw, sc.vh); }
    items = items.filter((o) => {
      const g = o.back ? sc.back : sc.front; o.t += dt; g.save();
      const keep = o.draw(g, o.t, dt * 60) !== false; g.restore(); return keep;
    });
    if (!items.length) gsap.ticker.remove(frame);
  }
  const timeline = () => { const t = gsap.timeline(); live.push(t); return t; };
  function clear() {
    live.forEach((t) => t.kill()); live = []; items = []; gsap.ticker.remove(frame); gsap.ticker.remove(follow);
    if (!sc) return;
    sc.nodes.forEach((n) => { gsap.killTweensOf(n); n.remove(); });
    gsap.set(sc.stage, { clearProps: 'transform' }); sc.viewer.classList.remove('gdx', 'gdx-dark'); sc = null;
  }

  // ---------- 共用零件 ----------
  /** 一群粒子：init(i) 給初始狀態，draw(g, p) 畫一顆（已移到位置並旋轉）。 */
  function particles(n, init, draw, back) {
    const ps = Array.from({ length: tier === 2 ? Math.ceil(n / 2) : n }, (_, i) => ({ vx: 0, vy: 0, g: 0, drag: 1, life: 1, decay: .015, rot: rnd(0, TAU), vr: 0, wait: 0, sway: 0, ...init(i) }));
    add((g, t, f) => {
      let on = false;
      for (const p of ps) {
        if (t < p.wait) { on = true; continue; }
        if (p.life <= 0) continue;
        on = true; const d = p.drag ** f;
        p.vx *= d; p.vy = p.vy * d + p.g * f; p.x += (p.vx + Math.sin(t * 3 + p.rot) * p.sway) * f; p.y += p.vy * f; p.rot += p.vr * f; p.life -= p.decay * f;
        g.save(); g.translate(p.x, p.y); g.globalAlpha = Math.max(0, Math.min(1, p.life * 1.6)); draw(g, p, t); g.restore();
      }
      return on;
    }, back);
  }
  /** 光邊跟著卡片翻面變窄，翻到一半時不會露出一整塊顏色。 */
  function follow() { if (sc?.edge) sc.edge.style.scale = `${Math.max(.04, Math.abs(Math.cos((parseFloat(sc.el.style.getPropertyValue('--yaw')) || 0) * Math.PI / 180))).toFixed(3)} 1`; }
  /** 卡邊透光：依序換成 colors，最後一色是真正的等級。 */
  function edge(colors, sec) {
    const s = sc, d = put('gdx-edge', s.cx - s.w / 2, s.cy - s.h / 2, s.w, s.h, true);
    const is = colors.map((c) => { const i = document.createElement('i'); i.style.background = FILL[c] || c; d.append(i); return i; });
    s.edge = d; s.lights = is; s.last = is[is.length - 1];
    gsap.ticker.add(follow);
    if (calm()) { s.last.style.opacity = .8; return null; }
    const t = timeline(), each = sec / is.length;
    t.fromTo(d, { scale: .62 }, { scale: 1, duration: .34, ease: 'power2.out' }, 0);
    is.forEach((i, n) => { t.to(i, { opacity: .85, duration: each * .7, ease: 'sine.out' }, n * each); if (n) t.to(is[n - 1], { opacity: 0, duration: each * .7 }, n * each); });
    return t;
  }
  /** 翻開的亮光：只在卡片四周亮一次，不閃整個畫面。 */
  function glow(t, peak, rest) {
    if (!sc.last) return;
    sc.lights.forEach((i) => { if (i !== sc.last) i.style.opacity = 0; });
    t.to(sc.last, { opacity: peak, scale: 1 + peak * .07, duration: .16, ease: 'power2.out' }, 0).to(sc.last, { opacity: rest, scale: 1, duration: .7, ease: 'power2.inOut' }, .18);
  }
  function dim(t, to, sec, at = 0) {
    if (!sc.dim) { sc.dim = put('gdx-dim', 0, 0, sc.vw, sc.vh, true); sc.stage.prepend(sc.dim); }
    t.to(sc.dim, { opacity: to, duration: sec, ease: 'sine.inOut' }, at);
  }
  function sweep(t, color, sec, at = 0) {
    const d = document.createElement('div'); d.className = 'gdx-sweep'; d.style.background = `linear-gradient(115deg,#0000 38%,${color} 47%,#fff 50%,${color} 53%,#0000 62%)`;
    sc.el.querySelector('.gdc-face.front').append(d); sc.nodes.push(d);
    t.fromTo(d, { xPercent: -60, yPercent: -20 }, { xPercent: 60, yPercent: 20, duration: sec, ease: 'power1.inOut' }, at).to(d, { opacity: 0, duration: .1 });
  }
  function stamp(t, text, cls, at, stay) {
    const d = put('gdx-stamp ' + cls, sc.cx, sc.cy + sc.h * .5 - 14); d.textContent = text;
    const rest = { xPercent: -50, yPercent: -50, rotation: cls === 'dragon' ? 0 : -6 };
    if (calm()) return gsap.set(d, rest);
    t.fromTo(d, { ...rest, scale: 2.6, opacity: 0 }, { ...rest, scale: 1, opacity: 1, duration: .22, ease: 'power3.in' }, at).to(d, { scale: 1.07, duration: .08, yoyo: true, repeat: 1 }, at + .22).to(d, { opacity: 0, duration: .35 }, at + stay);
  }
  function shake(t, px, at) { t.to(sc.stage, { keyframes: { x: [0, -px, px * .7, -px * .35, 0], y: [0, px * .5, -px * .4, px * .2, 0] }, duration: .34, ease: 'none' }, at); }
  const buzz = (p) => { if (!calm()) try { navigator.vibrate && navigator.vibrate(p); } catch (e) { /* ignore */ } };
  function ring(color, width, sec, wait = 0, back = true) {
    const { cx, cy, w } = sc;
    add((g, t) => { const k = (t - wait) / sec; if (k < 0) return true; if (k > 1) return false; g.globalAlpha = (1 - k) * .6; g.strokeStyle = color; g.lineWidth = width * (1 - k) + .5; g.beginPath(); g.arc(cx, cy, w * (.45 + k * .75), 0, TAU); g.stroke(); return true; }, back);
  }

  // ---------- SR：紫水晶碎片 ----------
  function shards() {
    const { cx, cy, w, h } = sc, n = 12;
    particles(n, (i) => {
      const a = i / n * TAU + rnd(-.2, .2), sp = rnd(4, 8), s = rnd(9, 21);
      return { x: cx + Math.cos(a) * w * .48, y: cy + Math.sin(a) * h * .48, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 1, g: .1, drag: .955, vr: rnd(-.16, .16), decay: rnd(.014, .02), s, k: rnd(.35, .6), tint: rnd(0, 1) };
    }, (g, p) => {
      const s = p.s, k = s * p.k; // 有稜角的晶柱：左右兩面一亮一暗
      g.fillStyle = p.tint > .5 ? '#e9d4ff' : '#cfa6ff'; g.beginPath(); g.moveTo(0, -s); g.lineTo(k, -s * .35); g.lineTo(k * .7, s * .75); g.lineTo(0, s); g.fill();
      g.fillStyle = '#7a35e0'; g.beginPath(); g.moveTo(0, -s); g.lineTo(-k, -s * .25); g.lineTo(-k * .6, s * .7); g.lineTo(0, s); g.fill();
      g.strokeStyle = '#fff9'; g.lineWidth = .8; g.beginPath(); g.moveTo(0, -s); g.lineTo(0, s); g.stroke();
    });
  }
  // ---------- SSR：金箔飄落；GDR：龍鱗 ----------
  function foil(n, scale) {
    const { cx, cy, w, h } = sc;
    particles(n, () => ({ x: cx + rnd(-.75, .75) * w, y: cy - h * rnd(.5, .85), vy: rnd(.6, 2.6), sway: rnd(.3, 1.1), vr: rnd(-.03, .03), decay: rnd(.005, .009), wait: rnd(0, .5), s: rnd(5, 12), spin: rnd(3, 7), ph: rnd(0, TAU) }),
      (g, p, t) => {
        const c = Math.cos(t * p.spin + p.ph); g.scale(1, Math.max(.12, Math.abs(c))); // 薄片翻轉：亮面、暗面交替
        g.fillStyle = scale ? (c > 0 ? '#ffcf5c' : '#c4321c') : c > .6 ? '#fff6cf' : c > 0 ? '#ffd166' : '#b8791f';
        g.beginPath(); const s = p.s;
        if (scale) { g.moveTo(-s * .7, -s * .5); g.quadraticCurveTo(0, -s, s * .7, -s * .5); g.quadraticCurveTo(s * .7, s * .5, 0, s); g.quadraticCurveTo(-s * .7, s * .5, -s * .7, -s * .5); } else { g.moveTo(-s, -s * .5); g.lineTo(s * .3, -s * .8); g.lineTo(s, s * .2); g.lineTo(-s * .2, s * .8); }
        g.fill();
      });
  }
  // ---------- UR：火焰從中央燒開卡背 ----------
  function noise(w, h) { // 兩層平滑亂數
    const f = new Float32Array(w * h);
    for (const [cell, amp] of [[17, .62], [6, .38]]) {
      const gw = Math.ceil(w / cell) + 2, gr = Float32Array.from({ length: gw * (Math.ceil(h / cell) + 2) }, Math.random), sm = (x) => x * x * (3 - 2 * x);
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
        const gx = x / cell | 0, gy = y / cell | 0, u = sm(x / cell - gx), v = sm(y / cell - gy), i = gy * gw + gx;
        f[y * w + x] += amp * ((gr[i] * (1 - u) + gr[i + 1] * u) * (1 - v) + (gr[i + gw] * (1 - u) + gr[i + gw + 1] * u) * v);
      }
    }
    return f;
  }
  /** 蓋牌時先在正面貼一張卡背，翻過來後再燒開。 */
  function plate() {
    const { el, w, h, dpr } = sc, front = el.querySelector('.gdc-face.front'), box = document.createElement('div'), c = document.createElement('canvas');
    box.className = 'gdx-plate'; c.width = w * dpr; c.height = h * dpr; box.append(c); front.append(box); sc.nodes.push(box);
    const g = c.getContext('2d'), src = document.createElement('canvas'); src.width = c.width; src.height = c.height;
    const b = src.getContext('2d'), gr = b.createRadialGradient(c.width / 2, c.height * .46, 0, c.width / 2, c.height * .46, c.height * .7);
    gr.addColorStop(0, '#7a2fc4'); gr.addColorStop(.5, '#3d0f78'); gr.addColorStop(1, '#14032a'); b.fillStyle = gr; b.fillRect(0, 0, c.width, c.height);
    g.drawImage(src, 0, 0);
    const p = { box, c, g, src, burning: false }, svg = el.querySelector('.gdc-face.back svg');
    if (svg) { const im = new Image(); im.onload = () => { b.drawImage(im, 0, 0, c.width, c.height); if (!p.burning) g.drawImage(src, 0, 0); }; const k = svg.cloneNode(true); k.setAttribute('width', c.width); k.setAttribute('height', c.height); im.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(new XMLSerializer().serializeToString(k)); }
    sc.plate = p;
  }
  function burn(t) {
    const p = sc.plate; if (!p) return;
    p.burning = true;
    const mw = tier === 3 ? 84 : 60, mh = Math.round(mw * sc.h / sc.w), n = noise(mw, mh), f = new Float32Array(mw * mh);
    for (let y = 0; y < mh; y++) for (let x = 0; x < mw; x++) f[y * mw + x] = Math.hypot((x / mw - .5) * 1.5, (y / mh - .5) * 1.7) * .75 + n[y * mw + x] * .6;
    const mk = () => { const c = document.createElement('canvas'); c.width = mw; c.height = mh; const g = c.getContext('2d'); return { c, g, d: g.createImageData(mw, mh) }; }, hole = mk(), fire = mk(), st = { k: .1 };
    const paint = () => {
      const H = hole.d.data, F = fire.d.data;
      for (let i = 0; i < f.length; i++) {
        const e = f[i] - st.k, j = i * 4; H[j + 3] = e < 0 ? 255 : e < .02 ? 255 * (1 - e / .02) : 0;
        if (e < -.035 || e > .2) { F[j + 3] = 0; continue; }
        const q = e < 0 ? 1 : 1 - e / .09; // 亮黃 → 橘紅 → 焦黑
        if (q > 0) { F[j] = 255; F[j + 1] = 70 + 180 * q * q; F[j + 2] = 30 + 150 * q ** 4; F[j + 3] = 255 * (e < 0 ? 1 + e / .035 : Math.min(1, q * 1.6)); } else { F[j] = 30; F[j + 1] = 4; F[j + 2] = 6; F[j + 3] = 215 * (1 - (e - .09) / .11); }
      }
      hole.g.putImageData(hole.d, 0, 0); fire.g.putImageData(fire.d, 0, 0);
      const { g, c } = p; g.globalCompositeOperation = 'source-over'; g.clearRect(0, 0, c.width, c.height); g.drawImage(p.src, 0, 0);
      g.globalCompositeOperation = 'destination-out'; g.drawImage(hole.c, 0, 0, c.width, c.height);
      g.globalCompositeOperation = 'source-over'; g.drawImage(fire.c, 0, 0, c.width, c.height);
    };
    t.to(st, { k: 1.75, duration: .95, ease: 'power1.in', onUpdate: paint, onComplete: () => p.box.remove() }, 0);
    const { cx, cy, w, h } = sc;
    particles(46, () => { const a = rnd(0, TAU), q = rnd(0, 1); return { x: cx + Math.cos(a) * w * .5 * q, y: cy + Math.sin(a) * h * .5 * q, vx: rnd(-.5, .5), vy: rnd(-1.6, -.3), g: -.035, sway: .7, decay: rnd(.008, .016), wait: q * .8, s: rnd(1.2, 3.4) }; },
      (g, o) => { g.globalCompositeOperation = 'lighter'; g.fillStyle = o.life > .55 ? '#ffd27a' : '#ff5a2a'; g.fillRect(-o.s / 2, -o.s / 2, o.s, o.s * 1.5); });
  }
  // ---------- LR：彩虹極光＋星屑環繞 ----------
  let strip = null; // 每種色相一條直向漸層，畫極光時整條貼上，不用每幀算漸層
  function auroraStrip() {
    if (strip) return strip;
    strip = document.createElement('canvas'); strip.width = 120; strip.height = 64; const g = strip.getContext('2d');
    for (let x = 0; x < 120; x++) { const r = g.createLinearGradient(0, 0, 0, 64), c = (a) => `hsla(${x * 3},95%,66%,${a})`; r.addColorStop(0, c(0)); r.addColorStop(.6, c(.45)); r.addColorStop(.88, c(.95)); r.addColorStop(1, c(0)); g.fillStyle = r; g.fillRect(x, 0, 1, 64); }
    return strip;
  }
  function aurora(t) {
    const { cx, cy, w, h, vw, vh } = sc, img = auroraStrip(), lo = document.createElement('canvas'), q = 5, W = lo.width = Math.ceil(vw / q), H = lo.height = Math.ceil(vh / q), g0 = lo.getContext('2d'), st = { open: 0 };
    t.to(st, { open: 1, duration: 1.1, ease: 'power2.out' }, 0);
    let skip = false;
    add((g, s) => {
      skip = tier === 2 && !skip;
      if (!skip) {
        g0.globalCompositeOperation = 'source-over'; g0.clearRect(0, 0, W, H); g0.globalCompositeOperation = 'lighter';
        for (let r = 0; r < 4; r++) for (let x = 0; x < W; x++) {
          const u = x * q, far = Math.abs(u - cx) / (Math.max(vw * .55, w) * st.open + 1); if (far > 1) continue;
          const y = cy - h * .12 + r * h * .2 + Math.sin(u * .011 + s * (.6 + r * .17) + r * 2) * h * .11 + Math.sin(u * .027 - s * .9 + r) * h * .04, tall = h * (.78 + .2 * Math.sin(u * .019 + s + r * 3)) * st.open;
          g0.globalAlpha = (1 - far ** 3) * (.72 + .28 * Math.sin(u * .06 + s * 1.7 + r * 4)); g0.drawImage(img, (u * .26 + s * 16 + r * 34) % 119 | 0, 0, 1, 64, x, (y - tall) / q, 1, tall / q);
        }
      }
      g.imageSmoothingEnabled = true; g.globalCompositeOperation = 'lighter'; g.globalAlpha = .95; g.drawImage(lo, 0, 0, W * q, H * q);
    }, true);
    // 星屑繞卡一圈：後半圈畫在卡片後面
    const star = (g, x, y, s) => { g.beginPath(); for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4, r = i % 2 ? s * .28 : s; g.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r); } g.fill(); };
    const ss = Array.from({ length: tier === 3 ? 34 : 18 }, () => ({ lag: rnd(0, .42), r: rnd(.62, .74), y: rnd(-.05, .05), s: rnd(2.5, 6.5), hue: rnd(0, 360) | 0 }));
    for (const back of [true, false]) add((g, s) => {
      if (s > 2.3) return false;
      for (const p of ss) {
        const k = s / 1.65 - p.lag; if (k < 0 || k > 1) continue;
        const a = Math.PI / 2 + k * TAU, z = Math.sin(a); if (z < 0 !== back) continue;
        g.globalAlpha = Math.sin(k * Math.PI); g.fillStyle = `hsl(${p.hue},90%,85%)`; star(g, cx + Math.cos(a) * w * p.r, cy + (p.y + z * .13 - (k - .5) * .5) * h, p.s * (1 + z * .25));
      }
      return true;
    }, back);
  }
  // ---------- GDR：金龍（程式畫的暫用版，之後換正式美術） ----------
  const art = {};
  function sprite(name, w, h, paint) { if (!art[name]) { const c = document.createElement('canvas'); c.width = w * 2; c.height = h * 2; const g = c.getContext('2d'); g.scale(2, 2); paint(g); art[name] = c; } return art[name]; }
  const bodyArt = () => sprite('body', 60, 60, (g) => { // 一節龍身：上緣深紅、金鱗、淺色腹部
    const r = g.createLinearGradient(0, 4, 0, 56); r.addColorStop(0, '#8d1510'); r.addColorStop(.16, '#f2a52c'); r.addColorStop(.42, '#fff0a6'); r.addColorStop(.68, '#e08a1a'); r.addColorStop(.84, '#ffe7b0'); r.addColorStop(1, '#8a3a10');
    g.fillStyle = r; g.beginPath(); g.ellipse(30, 30, 27, 26, 0, 0, TAU); g.fill();
    g.strokeStyle = '#8a2c0e'; g.lineWidth = 2.4; for (const y of [11, 21, 31]) { g.beginPath(); g.arc(13, y, 6.5, Math.PI * .55, Math.PI * 1.45); g.stroke(); } g.lineWidth = 1.4; g.beginPath(); g.arc(30, 30, 25, Math.PI * .62, Math.PI * .95); g.stroke(); // 只露出靠尾巴那側
  });
  const headArt = () => sprite('head', 130, 100, (g) => { // 面向右，眼睛約在中央
    const gold = g.createLinearGradient(0, 20, 0, 84); gold.addColorStop(0, '#fff3b4'); gold.addColorStop(.45, '#ffc344'); gold.addColorStop(1, '#b85a12');
    const shape = (fill, pts, line = '#5f1608') => { g.beginPath(); g.moveTo(pts[0], pts[1]); for (let i = 2; i < pts.length; i += 4) g.quadraticCurveTo(pts[i], pts[i + 1], pts[i + 2], pts[i + 3]); g.closePath(); g.fillStyle = fill; g.fill(); g.strokeStyle = line; g.lineWidth = 2; g.lineJoin = 'round'; g.stroke(); };
    shape('#d42a1c', [58, 30, 30, 18, 4, 24, 22, 32, 26, 38, 8, 36, 0, 50, 20, 48, 24, 56, 8, 62, 6, 78, 24, 68, 34, 72, 28, 84, 34, 94, 46, 80, 60, 74]); // 鬃毛
    shape('#fff1cf', [60, 30, 46, 22, 28, 2, 52, 8, 74, 27]); shape('#fff1cf', [72, 30, 66, 18, 56, 4, 78, 12, 84, 29]); // 角
    shape('#8e1512', [66, 62, 88, 66, 112, 62, 106, 78, 84, 80, 66, 78, 58, 66]); // 口腔
    shape(gold, [52, 66, 66, 78, 84, 78, 102, 80, 114, 70, 110, 90, 86, 91, 58, 90, 46, 74]); // 下顎
    shape(gold, [44, 48, 48, 28, 72, 27, 92, 26, 100, 40, 118, 36, 126, 48, 128, 62, 116, 63, 92, 62, 80, 63, 60, 76, 46, 70]); // 頭與吻部
    g.fillStyle = '#fff'; for (const [x, y, d] of [[112, 63, 1], [102, 63, 1], [92, 62, 1], [104, 78, -1], [92, 79, -1]]) { g.beginPath(); g.moveTo(x - 3.5, y); g.lineTo(x + 3.5, y); g.lineTo(x + .5, y + 10 * d); g.fill(); } // 牙
    g.fillStyle = '#fff7d8'; g.beginPath(); g.ellipse(82, 43, 8.5, 5.5, -.2, 0, TAU); g.fill(); g.fillStyle = '#c1121f'; g.beginPath(); g.arc(84, 43, 4.3, 0, TAU); g.fill(); g.fillStyle = '#1a0206'; g.beginPath(); g.ellipse(84.5, 43, 1.5, 4, 0, 0, TAU); g.fill();
    g.strokeStyle = '#7d1a0c'; g.lineWidth = 4; g.lineCap = 'round'; g.beginPath(); g.moveTo(70, 37); g.quadraticCurveTo(82, 30, 94, 37); g.stroke(); // 眉
    g.fillStyle = '#7d1a0c'; g.beginPath(); g.ellipse(117, 47, 3, 2.2, .4, 0, TAU); g.fill();
  });
  const clawArt = () => sprite('claw', 40, 40, (g) => { g.lineCap = 'round'; for (const [c, w] of [['#7d1a0c', 10], ['#f2a52c', 6.5]]) { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); g.moveTo(22, 4); g.quadraticCurveTo(8, 16, 20, 26); g.stroke(); } g.strokeStyle = '#fff1cf'; g.lineWidth = 3; for (const x of [10, 20, 30]) { g.beginPath(); g.moveTo(20, 26); g.lineTo(x, 37); g.stroke(); } });
  /** 畫龍：path(s) 給位置 {x,y,z}，st.s 是龍頭位置，身體沿著走過的路排在後面。 */
  function dragon(path, st, len, size) {
    const n = tier === 3 ? 54 : 36, body = bodyArt(), head = headArt(), claw = clawArt();
    for (const back of [true, false]) add((g, t) => {
      if (st.done) return false;
      g.globalAlpha = st.a;
      for (let i = n; i >= 0; i--) {
        const s = st.s - i / n * len, p = path(s), q = path(s + .004), z = p.z ?? 1; if (s < (st.from ?? -1e9) || (z < 0) !== back) continue;
        const a = Math.atan2(q.y - p.y, q.x - p.x), k = i / n, r = size * (1 + (p.z ?? 0) * .16) * (i < 5 ? .72 + i * .056 : 1 - ((k - .09) / .91) ** 1.7 * .88), up = Math.cos(a) < 0 ? -1 : 1;
        g.save(); g.translate(p.x, p.y); g.rotate(a); g.scale(1, up);
        if (i === 0) { const hs = size * 3.1; g.drawImage(head, -hs * .42, -hs * .42, hs, hs * 100 / 130); g.strokeStyle = '#ffd98a'; g.lineWidth = size * .09; g.lineCap = 'round'; for (const d of [-1, 1]) { g.beginPath(); g.moveTo(hs * .5, 0); g.quadraticCurveTo(hs * .7, d * hs * .22, hs * .12 + Math.sin(t * 9 + d) * 6, d * hs * .46); g.stroke(); } } else {
          if (i % 2 === 0) { g.fillStyle = '#d42a1c'; g.beginPath(); g.moveTo(r * .55, -r * .7); g.lineTo(-r * .75, -r * 1.65); g.lineTo(-r * .6, -r * .6); g.fill(); }
          g.drawImage(body, -r, -r, r * 2, r * 2);
          if (i === Math.round(n * .2) || i === Math.round(n * .58)) g.drawImage(claw, -r * 1.2, r * .4, r * 2.6, r * 2.6);
          if (i === n) { g.fillStyle = '#d42a1c'; g.beginPath(); g.moveTo(r, 0); g.lineTo(-size * 1.5, -size * .6); g.lineTo(-size * .9, 0); g.lineTo(-size * 1.5, size * .6); g.fill(); }
        }
        g.restore();
      }
      return true;
    }, back);
  }
  function dragonOrbit(t, sec) {
    const { cx, cy, w, h, vw } = sc, R = Math.min(w * .66, vw * .47), st = { s: -.1, a: 0, from: -.1 };
    const path = (s) => { const a = Math.PI * .75 + s * TAU; return { x: cx + Math.cos(a) * R, y: cy + h * (.4 - s * .36) + Math.sin(a) * h * .13, z: Math.sin(a) }; };
    dragon(path, st, .78, w * .1);
    t.to(st, { a: 1, duration: .3 }, sec * .2).to(st, { s: 2.15, duration: sec * .8, ease: 'power2.in' }, sec * .2); // 越繞越快
    sc.orbit = st;
  }
  function dragonRise(t) {
    const { cx, w, h, vh } = sc, st = { s: 0, a: 1 }, run = vh + h * 1.7;
    const path = (s) => ({ x: cx + Math.sin(s * 8.5) * w * .24, y: vh + h * .25 - s * run });
    dragon(path, st, h * 1.35 / run, w * .115);
    t.to(st, { s: 1, duration: .95, ease: 'power1.in', onComplete: () => { st.done = true; } }, 0);
  }

  // ---------- 對外：蓋牌、翻開 ----------
  const STEPS = [[], [1], [2], [3], [3, 4], [3, 4, 5], [6]];
  function cover(el, ms, f) {
    clear(); scene(el);
    const { lv, color } = f, sec = ms / 1000;
    if (!lv) return;
    const colors = STEPS[lv].map((i) => COLOR[i]); colors[colors.length - 1] = color;
    const t = edge(colors, lv === 5 ? sec - .35 : lv === 4 ? sec * .75 : lv === 6 ? sec * .35 : sec);
    if (!t) return;
    if (lv === 2) t.to(sc.last, { opacity: .4, duration: sec * .2, yoyo: true, repeat: 1 }, sec * .6);
    if (lv === 3) t.fromTo(sc.edge, { y: 0 }, { y: -5, duration: sec, ease: 'sine.inOut' }, 0);
    if (lv >= 4) dim(t, lv === 6 ? .88 : .6, sec * .5);
    if (lv === 4) { if (tier > 1) plate(); for (const at of [.45, .72]) t.to(el, { keyframes: { x: [0, -3, 3, -2, 0] }, duration: .14, ease: 'none', clearProps: 'transform' }, sec * at); }
    if (lv === 5) t.to(sc.last, { opacity: .3, duration: .05 }, sec - .3); // 全部靜止 0.3 秒
    if (lv === 6) { sc.viewer.classList.add('gdx-dark'); dragonOrbit(t, sec); }
  }
  /** f：{ lv, color, name, pity, song, symbol:{ glyph, to, text } } */
  function reveal(el, f) {
    scene(el); const t = timeline(), { lv, color } = f, still = calm();
    live.filter((x) => x !== t).forEach((x) => x.kill()); if (sc.orbit) sc.orbit.done = true;
    gsap.set(el, { clearProps: 'transform' }); sc.viewer.classList.remove('gdx-dark');
    if (f.pity) { const d = put('gdx-pity', sc.cx - sc.w / 2 - 8, sc.cy - sc.h / 2 + 10); d.textContent = '保底'; if (!still) t.fromTo(d, { x: -30, opacity: 0 }, { x: 0, opacity: 1, duration: .3, ease: 'back.out(2)' }, .1); }
    if (f.symbol) return fly(t, f.symbol);
    if (f.song) { if (!still) for (const w of [0, .22, .44]) ring('#c79bff', 5, .9, w); return; }
    if (lv >= 2) sfx('rare', [0, 0, .25, .4, .75, 1, 1][lv]);
    if (lv === 4) buzz(60); if (lv === 6) buzz([60, 50, 160]);
    if (still) { if (lv >= 4) stamp(t, f.name, lv === 6 ? 'dragon' : lv === 5 ? 'lr' : '', 0, 0); return; }
    if (lv === 0) ring('#aab3c6', 3, .4);
    if (lv === 1) { glow(t, .9, 0); sweep(t, '#3b9cf0', .5); }
    if (lv === 2) { glow(t, 1, .25); shards(); }
    if (lv === 3) { glow(t, 1, .4); sweep(t, '#ffcf5c', .6); foil(40); }
    if (lv === 4) { glow(t, 1, .5); burn(t); shake(t, 5, .78); stamp(t, f.name, '', .6, 1.05); dim(t, .35, .6, .7); }
    if (lv === 5) { glow(t, 1, .55); aurora(t); dim(t, .72, .4); stamp(t, f.name, 'lr', .9, 1.2); }
    if (lv === 6) {
      glow(t, 1, .7); dragonRise(t); ring(solid(color), 8, .8, .25); foil(54, true); shake(t, 6, .3); dim(t, .5, .6, .8); stamp(t, f.name, 'dragon', .95, 1.9);
      t.to(sc.stage, { y: -6, duration: .8, ease: 'sine.inOut', yoyo: true, repeat: 1 }, 1.3); // 緩緩浮動
    }
  }
  function fly(t, s) {
    const y = sc.cy + sc.h / 2 + 26, chip = put('gdx-chip', sc.cx, y); chip.textContent = s.text; gsap.set(chip, { xPercent: -50, yPercent: -50 });
    if (calm()) return;
    const o = put('gdx-orb', sc.cx, sc.cy); o.textContent = s.glyph; gsap.set(o, { xPercent: -50, yPercent: -50 });
    t.from(chip, { opacity: 0, duration: .15 }, 0).from(o, { scale: .4, opacity: 0, duration: .15 }, .05).to(o, { y: y - sc.cy, duration: .32, ease: 'power2.in' }, .2).to(o, { scale: .2, opacity: 0, duration: .08 }, .5).to(chip, { scale: 1.12, duration: .09, yoyo: true, repeat: 1 }, .5);
  }

  // ---------- 開場 ----------
  /** 卡背滑入、光線收攏；結果還沒回來就一直收攏。finish(f)＝結果到了，卡邊透出最高等級的顏色後結束。 */
  function intro(box) {
    const card = box.querySelector('.gds-charge'), c = document.createElement('canvas'), e = document.createElement('div'); e.className = 'gdx-l gdx-edge'; box.prepend(c, e);
    const still = calm(), g = c.getContext('2d'), S = 320, dpr = Math.min(devicePixelRatio || 1, 2); c.width = c.height = S * dpr; g.scale(dpr, dpr);
    const rays = Array.from({ length: tier === 3 ? 46 : 22 }, () => ({ a: rnd(0, TAU), k: rnd(0, 1), v: rnd(.012, .026), l: rnd(14, 36) }));
    const draw = (_, d) => {
      g.clearRect(0, 0, S, S); g.lineCap = 'round';
      for (const r of rays) { r.k += r.v * Math.min(d, 50) / 16.7; if (r.k > 1) { r.k = 0; r.a = rnd(0, TAU); } const q = 158 * (1 - r.k * r.k) + 20; g.globalAlpha = Math.sin(r.k * Math.PI) * .75; g.strokeStyle = '#ffe9b8'; g.lineWidth = 1 + r.k * 1.4; g.beginPath(); g.moveTo(S / 2 + Math.cos(r.a) * q, S / 2 + Math.sin(r.a) * q); g.lineTo(S / 2 + Math.cos(r.a) * (q + r.l), S / 2 + Math.sin(r.a) * (q + r.l)); g.stroke(); }
    };
    const t = gsap.timeline(), t0 = performance.now();
    if (!still) {
      t.from(card, { y: 260, opacity: 0, duration: .25, ease: 'back.out(1.5)' }).to(card, { scale: .94, y: 5, duration: .6, ease: 'sine.inOut' }, .28).to(card, { scale: .96, duration: .5, ease: 'sine.inOut', yoyo: true, repeat: -1 }, .9);
      if (tier > 1) gsap.ticker.add(draw);
    }
    const stop = () => { t.kill(); gsap.ticker.remove(draw); };
    return { stop, finish: (f) => new Promise((ok) => {
      if (still) { stop(); return ok(); }
      const i = document.createElement('i'); i.style.background = FILL[f.color] || f.color; e.append(i);
      setTimeout(() => { gsap.to(i, { opacity: .95, duration: .18 }); gsap.to(c, { opacity: 0, duration: .18 }); setTimeout(() => { stop(); ok(); }, 220); }, Math.max(0, 880 - (performance.now() - t0)));
    }) };
  }

  window.GDDrawFx = {
    info, cover, reveal, clear, intro, fill: (c) => FILL[c] || c, solid,
    coverMs: (lv) => COVER[lv], holdMs: (lv) => HOLD[lv],
    use(o) { sfx = o.sfx || sfx; },
    get tier() { return tier; }, set tier(v) { tier = v; },
  };
})();
