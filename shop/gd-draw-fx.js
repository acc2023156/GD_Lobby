/* 抽卡特效（分鏡：七個稀有度各一種演出）。只負責畫面，不碰抽卡結果、扣款與機率。
 * 需要 shop/vendor/gsap（時間軸）；由 gd-shop.js 打開抽卡頁時才載入。
 * 流程：intro（開場）→ 每張卡 cover（蓋牌預兆）→ reveal（翻開）→ clear（換卡、關閉時收乾淨）。
 * 等級 0～6：N 乾脆翻開／R 水光／SR 發亮鑽石／SSR 金箔／UR 火焰燒開／LR 彩虹極光／GDR 金龍。後台新增的稀有度依排序套最接近的等級，顏色用後台外框色。
 * 手機效能 tier：3 完整、2 粒子減半、1 只留光色與掃光；系統開「減少動態」時不動、不震，只顯示顏色。
 * 預兆的光色只會往上升級，最後一色一定是這張卡真正的等級。
 */
(() => {
  'use strict';
  if (window.GDDrawFx || !window.gsap) return;
  const gsap = window.gsap, CODES = ['N', 'R', 'SR', 'SSR', 'UR', 'LR', 'GDR'];
  const COLOR = ['#cfd6e6', '#3b9cf0', '#a066ff', '#ffcf5c', '#ff3157', 'rainbow', 'dragon'];
  const COVER = [250, 300, 450, 700, 900, 1200, 1800], HOLD = [500, 650, 900, 1200, 1800, 2300, 4600];
  const FILL = { rainbow: 'conic-gradient(#ff5f6d,#ffc371,#f9f871,#5dffb0,#4fc3ff,#b07bff,#ff5fc8,#ff5f6d)', dragon: 'linear-gradient(160deg,#ffe9a0,#ff9c32 35%,#d8261c 70%,#ffd166)' };
  gsap.ticker.lagSmoothing(0); // 照實際時間播：畫面更新慢時也跟觀看器的翻牌、換卡同步
  const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
  const rnd = (a, b) => a + Math.random() * (b - a), TAU = Math.PI * 2;
  let tier = (() => { const c = navigator.hardwareConcurrency || 4, m = navigator.deviceMemory || 4; return c >= 6 && m >= 4 ? 3 : c >= 4 && m >= 2 ? 2 : 1; })();
  // iOS Chrome / Safari / 主畫面：CPU 核心數不能代表畫布填充能力。
  const appleTouch = /iPhone|iPad|iPod/.test(navigator.userAgent) ||
    (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  if (appleTouch) tier = Math.min(tier, window.GD_LITE === 'lite' ? 1 : 2); // ?lite=1：iOS 連抽直接只留光色與掃光
  let lastDraw = null;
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
    if (!sc || document.hidden) { lastDraw = null; return; }
    // GSAP 時間軸照常運作，只限金龍畫布，保留跳幀時經過的秒數。
    if (appleTouch && sc.dragon && lastDraw !== null && time - lastDraw < .031) return;
    const dt = Math.min(lastDraw === null ? delta / 1000 : time - lastDraw, .25);
    lastDraw = time;
    for (const g of [sc?.back, sc?.front]) if (g) { g.setTransform(sc.dpr, 0, 0, sc.dpr, 0, 0); g.globalAlpha = 1; g.globalCompositeOperation = 'source-over'; g.clearRect(0, 0, sc.vw, sc.vh); }
    items = items.filter((o) => {
      const g = o.back ? sc.back : sc.front; o.t += dt; g.save();
      const keep = o.draw(g, o.t, dt * 60) !== false; g.restore(); return keep;
    });
    if (!items.length) gsap.ticker.remove(frame);
  }
  const timeline = () => { const t = gsap.timeline(); live.push(t); return t; };
  function clear() {
    lastDraw = null;
    live.forEach((t) => t.kill()); live = []; items = []; gsap.ticker.remove(frame); gsap.ticker.remove(follow);
    if (!sc) return;
    sc.nodes.forEach((n) => { gsap.killTweensOf(n); if (n.tagName === "CANVAS") n.width = n.height = 0; n.remove(); });
    gsap.set(sc.stage, { clearProps: 'transform' }); sc.viewer.classList.remove('gdx', 'gdx-dark'); sc = null;
  }

  // ---------- 共用零件 ----------
  const art = {};
  const pic = (name) => { const i = new Image(); i.decoding = 'async'; i.src = `shop/fx/${name}.webp?v=20261219d`; return i; };
  const ready = (i) => i.complete && i.naturalWidth;
  /** 先畫好、重複使用的小圖。 */
  function sprite(name, w, h, paint) { if (!art[name]) { const c = document.createElement('canvas'); c.width = w; c.height = h; paint(c.getContext('2d')); art[name] = c; } return art[name]; }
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

  // ---------- SR：發亮鑽石 ----------
  /** 明亮式切割鑽石翻滾一圈的 24 格（6×4，每格 96px），用光線折射算出來的；紫色款是同一張染色。 */
  const GEM = pic('diamond');
  const gems = (violet) => !violet ? GEM : sprite('gemv', 576, 384, (g) => { g.drawImage(GEM, 0, 0); g.globalCompositeOperation = 'multiply'; g.fillStyle = '#d2a4ff'; g.fillRect(0, 0, 576, 384); g.globalCompositeOperation = 'destination-in'; g.drawImage(GEM, 0, 0); });
  /** 十字星芒：鑽面剛好反光時閃一下。 */
  const flare = () => sprite('flare', 96, 96, (g) => {
    g.translate(48, 48); g.globalCompositeOperation = 'lighter';
    const c = g.createRadialGradient(0, 0, 0, 0, 0, 20); c.addColorStop(0, '#fff'); c.addColorStop(.3, '#e6d8ffaa'); c.addColorStop(1, '#b48cff00'); g.fillStyle = c; g.fillRect(-48, -48, 96, 96);
    for (const [a, l, w] of [[0, 47, 2.2], [Math.PI / 2, 47, 2.2], [Math.PI / 4, 22, 1.4], [-Math.PI / 4, 22, 1.4]]) { g.save(); g.rotate(a); const q = g.createLinearGradient(-l, 0, l, 0); q.addColorStop(0, '#fff0'); q.addColorStop(.5, '#fff'); q.addColorStop(1, '#fff0'); g.fillStyle = q; g.beginPath(); g.moveTo(-l, 0); g.lineTo(0, -w); g.lineTo(l, 0); g.lineTo(0, w); g.fill(); g.restore(); }
  });
  function diamonds(n) {
    const { cx, cy, w, h } = sc;
    particles(n, (i) => {
      const a = i / n * TAU + rnd(-.25, .25), sp = rnd(3.2, 8), z = rnd(.5, 1.3) ** 1.3; // 大小差距拉開，才有遠近
      return { x: cx + Math.cos(a) * w * .46, y: cy + Math.sin(a) * h * .46, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 1.6, g: .085, drag: .958, vr: rnd(-.05, .05), decay: rnd(.009, .014), s: 30 * z, spin: rnd(9, 22), ph: rnd(0, 24), violet: i % 3 === 0, tw: rnd(0, TAU), tv: rnd(5, 9) };
    }, (g, p, t) => {
      if (!ready(GEM)) return;
      const k = (t * p.spin + p.ph | 0) % 24, s = p.s; g.drawImage(gems(p.violet), k % 6 * 96, (k / 6 | 0) * 96, 96, 96, -s / 2, -s / 2, s, s);
      const f = Math.max(0, Math.sin(t * p.tv + p.tw)) ** 10; if (f < .03) return;
      g.globalCompositeOperation = 'lighter'; g.globalAlpha *= f; g.rotate(-p.rot); const q = s * (1.3 + f * .9); g.drawImage(flare(), -s * .16 - q / 2, -s * .2 - q / 2, q, q);
    });
    // 鑽粉：細小閃點
    particles(n * 2, () => { const a = rnd(0, TAU), sp = rnd(2, 9); return { x: cx + Math.cos(a) * w * .46, y: cy + Math.sin(a) * h * .46, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 1, g: .04, drag: .94, decay: rnd(.012, .022), s: rnd(5, 13), tw: rnd(0, TAU) }; },
      (g, p, t) => { g.globalCompositeOperation = 'lighter'; g.globalAlpha *= .35 + .65 * Math.abs(Math.sin(t * 9 + p.tw)); g.drawImage(flare(), -p.s / 2, -p.s / 2, p.s, p.s); });
  }
  // ---------- SSR：金箔飄落；GDR：金紅箔片 ----------
  /** 每片都是不規則碎箔：中間有一道摺痕，繞自己的隨機軸翻轉，兩半各自受光，所以角度、形狀、反光都不會重複。 */
  function foil(n, mixed, wait = 0) {
    const { cx, cy, w, h } = sc;
    particles(n, (i) => {
      const z = rnd(.5, 1.25), long = rnd(.4, 1), m = 5 + (Math.random() * 3 | 0), pts = [];
      for (let j = 0; j < m; j++) { const a = (j + rnd(-.32, .32)) / m * TAU, q = rnd(.62, 1.12); pts.push([Math.cos(a) * q, Math.sin(a) * q * long]); }
      const th = rnd(0, TAU), ph = Math.acos(rnd(-.85, .85)); // 隨機轉軸
      return { x: cx + rnd(-.85, .85) * w, y: cy - h * rnd(.45, 1), vx: rnd(-.5, .5), vy: rnd(.8, 2.1) * z, sway: rnd(.2, 1.3) * z, vr: rnd(-.02, .02), decay: rnd(.0045, .008), wait: wait + rnd(0, .8),
        s: rnd(4, 7.2) * z, pts, fold: rnd(.15, .9) * (i % 2 ? 1 : -1), ax: [Math.sin(ph) * Math.cos(th), Math.sin(ph) * Math.sin(th), Math.cos(ph)], spin: rnd(2.2, 7.5) * (Math.random() < .5 ? -1 : 1), ph: rnd(0, TAU), red: mixed && i % 3 === 0 };
    }, (g, p, t) => {
      const a = p.ph + t * p.spin, c = Math.cos(a), s = Math.sin(a), [X, Y, Z] = p.ax, d = 1 - c, S = p.s;
      const m = [c + X * X * d, X * Y * d - Z * s, X * Z * d + Y * s, Y * X * d + Z * s, c + Y * Y * d, Y * Z * d - X * s, Z * X * d - Y * s, Z * Y * d + X * s, c + Z * Z * d];
      for (const side of [1, -1]) {
        g.beginPath(); let on = 0;
        const to = (x, y) => { const q = Math.abs(x) * p.fold; g[on++ ? 'lineTo' : 'moveTo']((m[0] * x + m[1] * y + m[2] * q) * S, (m[3] * x + m[4] * y + m[5] * q) * S); };
        p.pts.forEach(([x, y], j) => { const [u, v] = p.pts[(j + 1) % p.pts.length]; if (x * side >= 0) to(x, y); if (x * u < 0) to(0, y + (v - y) * x / (x - u)); });
        if (on < 3) continue;
        const L = Math.hypot(p.fold, 1), nx = -side * p.fold / L, nz = 1 / L; let A = m[0] * nx + m[2] * nz, B = m[3] * nx + m[5] * nz, C = m[6] * nx + m[8] * nz; const front = C > 0; if (!front) { A = -A; B = -B; C = -C; }
        const lit = Math.max(0, A * -.42 + B * -.62 + C * .66), hot = lit ** 14; // 光從左上方來，角度對了就亮成一片
        g.fillStyle = p.red ? `hsl(${4 + hot * 26},${88}%,${22 + lit * 26 + hot * 34}%)` : `hsl(${36 + lit * 10},${front ? 94 : 74}%,${22 + lit * 34 + hot * 38}%)`; g.fill();
      }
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
  // ---------- GDR：金龍 ----------
  /** 龍頭與龍身鱗片（取自 GD Fishing／財神老虎機的金龍美術）：龍身是左右可接的長條，切成薄片沿路徑貼上，整條龍可以自由彎曲。 */
  const HEAD = pic('dragon-head'), BODY = pic('dragon-body'), LEG = pic('dragon-leg');
  const farLeg = () => sprite('farleg', 220, 220, (g) => { g.drawImage(LEG, 0, 0); g.globalCompositeOperation = 'source-atop'; g.fillStyle = '#3a0a0699'; g.fillRect(0, 0, 220, 220); }); // 另一側的腳較暗
  const halo = () => sprite('halo', 128, 128, (g) => { const r = g.createRadialGradient(64, 64, 0, 64, 64, 64); r.addColorStop(0, '#ffb43c88'); r.addColorStop(.45, '#ff6a1c3a'); r.addColorStop(1, '#ff3a0000'); g.fillStyle = r; g.fillRect(0, 0, 128, 128); });
  const fin = () => sprite('fin', 60, 60, (g) => { // 背鰭：紅底金邊，往尾巴方向彎
    const r = g.createLinearGradient(0, 0, 0, 60); r.addColorStop(0, '#ff5a2c'); r.addColorStop(1, '#8d0d0d'); g.beginPath(); g.moveTo(56, 58); g.quadraticCurveTo(46, 18, 6, 4); g.quadraticCurveTo(24, 26, 14, 58); g.closePath(); g.fillStyle = r; g.fill();
    const e = g.createLinearGradient(0, 0, 60, 60); e.addColorStop(0, '#fff0a0'); e.addColorStop(.5, '#f5a91e'); e.addColorStop(1, '#a85a10'); g.strokeStyle = e; g.lineWidth = 6; g.lineJoin = 'round'; g.stroke();
  });
  /**
   * 整段飛行路線（同一條龍從頭飛到尾）：畫面下方進場 → 一圈前、一圈後盤繞卡片往上 → 最後從卡片後面升到卡頂 → 飛出上方。
   * 回傳每 3px 一點的 {x,y,z,k,v}；z<0 在卡片後面，k＝粗細，v＝側面朝向（±1 正側面，0 正對鏡頭；讓龍永遠背朝上、腳朝下）。
   */
  function flight(len) {
    const { cx, cy, w, h, vw, vh } = sc, R = Math.min(w * .6, vw * .42), raw = [], TURN = 3.5, marks = {};
    const orbit = (u) => { const a = Math.PI / 2 + u * TAU; return { x: cx + Math.cos(a) * R, y: cy + h * (.4 - u * .25) + Math.sin(a) * h * .13, z: Math.sin(a), k: .84, v: Math.max(-1, Math.min(1, -Math.sin(a) * 2.6)) }; };
    const curve = (p0, p1, p2, p3, n, z, k0, k1, v) => { for (let i = 0; i < n; i++) { const t = i / n, m = 1 - t, b = [m * m * m, 3 * m * m * t, 3 * m * t * t, t * t * t], f = (c) => p0[c] * b[0] + p1[c] * b[1] + p2[c] * b[2] + p3[c] * b[3]; raw.push({ x: f('x'), y: f('y'), z, v, k: k0 + (k1 - k0) * t }); } };
    const P = (x, y) => ({ x, y }), o0 = orbit(0), oe = orbit(TURN); // 繞完時在卡片後方
    curve(P(cx + R * 1.1, vh + 90), P(cx + R * 1.3, vh - 40), P(cx + R * .8, o0.y), o0, 60, 1, .84, .84, -1);
    for (let u = 0; u < TURN; u += .004) { if (u >= 1.7 && !marks.orbit) marks.orbit = raw.length; raw.push(orbit(u)); } // 翻牌時繞到第 1.7 圈
    marks.rise = raw.length;
    const up = P(cx + w * .12, Math.min(oe.y - h * .3, -20)), rise = oe.y - up.y;
    curve(oe, P(oe.x + R * 1.25, oe.y), P(cx + w * .62, oe.y - rise * .55), up, 110, -1, .84, 1.05, 1);
    for (let d = 0; d < 160 + len; d += 4) raw.push({ x: up.x - d * .5 * Math.exp(-d / 160), y: up.y - d, z: -1, v: 1, k: 1.05 });
    // 換成等距的點
    const pts = [raw[0]], at = {}; let acc = 0, last = raw[0];
    raw.forEach((q, i) => {
      if (i === marks.orbit) at.orbit = pts.length * 3; if (i === marks.rise) at.rise = pts.length * 3;
      if (!i) return; const D = Math.hypot(q.x - last.x, q.y - last.y); let s = 3 - acc;
      for (; s <= D; s += 3) { const t = s / D; pts.push({ x: last.x + (q.x - last.x) * t, y: last.y + (q.y - last.y) * t, z: last.z + (q.z - last.z) * t, k: last.k + (q.k - last.k) * t, v: last.v + (q.v - last.v) * t }); }
      acc = (acc + D) % 3; last = q;
    });
    pts.forEach((p, i) => { const a = pts[Math.max(0, i - 2)], b = pts[Math.min(pts.length - 1, i + 2)]; p.a = Math.atan2(b.y - a.y, b.x - a.x); });
    return { pts, end: (pts.length - 1) * 3, ...at, hit: at.rise + w * .5, len };
  }
  /** 畫龍：st.d＝龍頭已飛的距離（px）；龍身是長條鱗片，切成薄片沿路線貼上。背鰭永遠在上、四肢永遠在下。 */
  function dragon(fl, st, size) {
    const step = appleTouch ? 8 : tier === 3 ? 4 : 6, n = Math.round(fl.len / step), bh = 120, bw = 280, k = bh / (size * 2), m = size * 3;
    const thick = (i) => size * Math.min(1, .8 + i * step / size * .1) * (1 - Math.max(0, (i / n - .6) / .4) ** 1.4 * .8);
    // 四肢：[在龍身的位置, 擺動相位, 近側]；前後腳各一對，遠側那隻往前錯開一點
    const legs = [[.2, 0, true], [.165, 2.4, false], [.6, 1.5, true], [.565, 3.9, false]].map(([at, ph, near]) => ({ d: at * fl.len, i: Math.round(at * n), ph, near, hind: at > .4 }));
    const limbs = (g, back, near, t) => {
      for (const l of legs) {
        const d = st.d - l.d; if (l.near !== near || d < 0) continue;
        const p = fl.pts[Math.min(fl.pts.length - 1, d / 3 | 0)]; if (p.z < 0 !== back) continue;
        const r = thick(l.i) * p.k * (1 + p.z * .14), S = r * (l.hind ? 3.9 : 3.7);
        g.save(); g.translate(p.x, p.y); g.rotate(p.a); g.scale(1, (p.v < 0 ? -1 : 1) * Math.max(.3, Math.abs(p.v))); g.translate(0, r * .3); g.rotate((l.hind ? .5 : .12) + Math.sin(t * 7 + l.ph) * .26); // 划動
        g.drawImage(near ? LEG : farLeg(), -S * .4, -S * .17, S, S); g.restore();
      }
    };
    for (const back of [true, false]) add((g, time) => {
      if (st.done) return false;
      if (!ready(HEAD) || !ready(BODY) || !ready(LEG)) return true;
      const shown = [];
      for (let i = 0; i <= n; i++) {
        const d = st.d - i * step; if (d < 0) break;
        const p = fl.pts[Math.min(fl.pts.length - 1, d / 3 | 0)];
        if ((back ? p.z > .16 : p.z < 0) || p.x < -m || p.x > sc.vw + m || p.y < -m || p.y > sc.vh + m) continue;
        shown.push({ x: p.x, y: p.y, a: p.a, v: p.v, i, r: thick(i) * p.k * (1 + p.z * .14) });
      }
      if (!shown.length) return true;
      g.globalCompositeOperation = 'lighter'; const hl = halo(), gap = tier === 3 ? 10 : 12;
      for (const p of shown) if (p.i % gap === 0) { const r = p.r * 2.8; g.drawImage(hl, p.x - r, p.y - r, r * 2, r * 2); }
      g.globalCompositeOperation = 'source-over';
      const each = Math.max(1, Math.round(size * .62 / step)), f = fin(); limbs(g, back, false, time);
      for (let j = shown.length - 1; j >= 0; j--) {
        const p = shown[j], r = p.r;
        g.save(); g.translate(p.x, p.y); g.rotate(p.a); g.scale(1, p.v < 0 ? -1 : 1); const av = Math.abs(p.v);
        if (p.i === n) { for (const d of [-.5, 0, .5]) { g.save(); g.rotate(d); g.drawImage(f, -size * 1.25, -size * .4, size * 1.4, size * .8); g.restore(); } } // 尾羽
        if (p.i % each === 0) { const fh = r * (.35 + .8 * av); g.drawImage(f, -r * .75, -r * .47 - fh, r * 1.15, fh); }
        const sw = step * k * 1.9, sx = ((bw - p.i * step * k) % (bw - sw) + (bw - sw)) % (bw - sw);
        g.drawImage(BODY, sx, 0, sw, bh, -step * .95, -r, step * 1.9, r * 2);
        if (p.i === 0) { const hw = r / .8 * 5.7, hh = hw * 300 / 435; g.shadowColor = '#000a'; g.shadowBlur = appleTouch ? 0 : 10; g.scale(1, Math.max(.72, av)); g.drawImage(HEAD, -hw * .34, -hh * .62, hw, hh); }
        g.restore();
      }
      limbs(g, back, true, time);
      return true;
    }, back);
  }
  /** 龍經過時沿路灑下的火星。 */
  function trail(fl, st, n, spread) {
    const ps = Array.from({ length: tier === 3 ? n : n >> 1 }, () => ({ wait: rnd(0, 1.2), life: 0 }));
    add((g, t, f) => {
      if (st.done) return false;
      g.globalCompositeOperation = 'lighter';
      for (const p of ps) {
        if (p.life <= 0) { // 用完就在龍身附近重新生成
          if (t < p.wait) continue;
          const q = fl.pts[Math.min(fl.pts.length - 1, Math.max(0, st.d - rnd(0, fl.len * .7)) / 3 | 0)]; if (q.z < 0 || q.y < 0 || q.y > sc.vh) continue;
          Object.assign(p, { life: 1, x: q.x + rnd(-spread, spread), y: q.y + rnd(-spread, spread), vx: rnd(-.6, .6), vy: rnd(-.4, .9), s: rnd(1, 2.8), wait: t + rnd(.7, 1.6) });
        }
        p.life -= .018 * f; if (p.life <= 0) continue;
        p.x += p.vx * f; p.y += p.vy * f; p.vy += .02 * f; g.globalAlpha = p.life; g.fillStyle = p.life > .5 ? '#ffe6a0' : '#ff8a2c'; g.beginPath(); g.arc(p.x, p.y, p.s * p.life + .3, 0, TAU); g.fill();
      }
      return true;
    });
  }
  const FLIP = .26; // 蓋牌結束到翻開通知之間，龍繼續飛不停頓
  function dragonStart() {
    const fl = flight(sc.h * 4.2), st = { d: 0 }; // 龍身約卡片高度的 4.2 倍
    dragon(fl, st, sc.w * .115); trail(fl, st, appleTouch ? 48 : 80, sc.w * .09);
    return (sc.dragon = { fl, st });
  }
  function dragonOrbit(t, sec) {
    const { fl, st } = dragonStart();
    t.to(st, { d: fl.orbit, duration: sec + FLIP, ease: (x) => x * (.55 + .45 * x) }, 0); // 越繞越快
  }
  /** 翻開後接著飛完；回傳龍頭升到卡頂、整條離開的時間（秒）。 */
  function dragonRise(t) {
    const { fl, st } = sc.dragon || dragonStart(), from = st.d, rest = fl.end - from, sec = Math.min(3.2, rest / 1450), ease = (x) => x * (1.3 - .3 * x);
    t.to(st, { d: fl.end, duration: sec, ease, onComplete: () => { st.done = true; } }, 0);
    let hit = 0; while (hit < 1 && from + rest * ease(hit) < fl.hit) hit += .01;
    return { hit: hit * sec, sec };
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
    live.filter((x) => x !== t).forEach((x) => x.kill());
    gsap.set(el, { clearProps: 'transform' }); sc.viewer.classList.remove('gdx-dark');
    if (f.pity) { const d = put('gdx-pity', sc.cx - sc.w / 2 - 8, sc.cy - sc.h / 2 + 10); d.textContent = '保底'; if (!still) t.fromTo(d, { x: -30, opacity: 0 }, { x: 0, opacity: 1, duration: .3, ease: 'back.out(2)' }, .1); }
    if (f.symbol) return fly(t, f.symbol);
    if (f.song) { if (!still) for (const w of [0, .22, .44]) ring('#c79bff', 5, .9, w); return; }
    if (lv >= 2) sfx('rare', [0, 0, .25, .4, .75, 1, 1][lv]);
    if (lv === 4) buzz(60); if (lv === 6) buzz([60, 50, 160]);
    if (still) { if (lv >= 4) stamp(t, f.name, lv === 6 ? 'dragon' : lv === 5 ? 'lr' : '', 0, 0); return; }
    if (lv === 0) ring('#aab3c6', 3, .4);
    if (lv === 1) { glow(t, .9, 0); sweep(t, '#3b9cf0', .5); }
    if (lv === 2) { glow(t, 1, .25); diamonds(22); }
    if (lv === 3) { glow(t, 1, .4); sweep(t, '#ffcf5c', .6); foil(96); }
    if (lv === 4) { glow(t, 1, .5); burn(t); shake(t, 5, .78); stamp(t, f.name, '', .6, 1.05); dim(t, .35, .6, .7); }
    if (lv === 5) { glow(t, 1, .55); aurora(t); dim(t, .72, .4); stamp(t, f.name, 'lr', .9, 1.2); }
    if (lv === 6) {
      const { hit, sec } = dragonRise(t); // 龍頭從卡頂升起的瞬間才爆發
      glow(t, 1, .7); ring(solid(color), 8, .8, hit); foil(appleTouch ? 64 : 140, true, hit); shake(t, 6, hit); dim(t, .5, .6, sec * .7); stamp(t, f.name, 'dragon', sec * .9, sec * .9 + 1);
      t.to(sc.stage, { y: -6, duration: .7, ease: 'sine.inOut', yoyo: true, repeat: 1 }, sec); // 緩緩浮動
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
