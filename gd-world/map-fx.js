/*
 * GDW-MAP-FX：GD WORLD 大地圖效果（海面水波、財神雲朵、GD 遊戲共用上方列、龍與虎點擊音效）。
 * - 海面：沿用老虎機羅馬／金銀島的海面 shader（packages/client/src/scene/Sea.ts），改成俯視（沒有遠近）。
 *   一張 WebGL 畫布疊在地圖底圖上（同一張 coast.webp），哪裡是水用顏色判斷（偏藍或白浪），陸地、城市不動。
 *   不卡：用底圖原解析度畫（不是畫面解析度）、每秒 30 張、背景分頁停、太慢自動降到 15 張再不行就關；不支援 WebGL2 或「減少動態」就不開。
 * - 雲朵：從財神背景裁出的白雲（cloud0–2.webp），在地圖上方慢慢飄過；只用 transform 動畫（GPU 合成），不重畫。
 * - 上方列：跟老虎機、龍與虎一樣的圓鈕（‹ 回家族、🎵 音源）＋中間餘額（登入時讀 /me/summary）。
 * - 點擊音效：龍與虎共用的 ui_click（0.1 秒），音量跟 GD 音源的「音效」設定（GDAudio.sfx），第一次點擊後才解鎖。
 */
(function () {
  'use strict';
  var board = document.querySelector('body.play main');
  if (!board) return;
  var calm = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;

  // ---------- 海面 ----------
  var VERT = '#version 300 es\nin vec2 p;out vec2 uv;void main(){uv=p*.5+.5;uv.y=1.-uv.y;gl_Position=vec4(p,0.,1.);}';
  var FRAG = [
    '#version 300 es',
    'precision highp float;',
    'in vec2 uv;out vec4 o;uniform sampler2D tex;uniform float t;uniform vec2 size;',
    // 不用 sin 的雜湊（手機 GPU 精度不足時 sin 版會出現條紋）
    'float hash(vec2 p){vec3 p3=fract(vec3(p.xyx)*.1031);p3+=dot(p3,p3.yzx+33.33);return fract((p3.x+p3.y)*p3.z);}',
    'float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y);}',
    // 1 = 水（偏藍、或亮白的浪花），0 = 陸地、岩石、沙灘
    'float water(vec3 c){float blue=smoothstep(.06,.2,c.b-c.r)*smoothstep(.08,.2,c.b);float foam=smoothstep(.62,.8,min(c.r,min(c.g,c.b)))*smoothstep(-.08,0.,c.b-c.r);return max(blue,foam);}',
    'void main(){',
    ' vec2 w=uv*size;vec2 q=vec2(w.x,w.y*2.2);',
    ' vec2 off=vec2(sin(q.y*.045+t*1.3)+.6*sin(q.x*.03+q.y*.02-t*.9),sin(q.x*.035+q.y*.01-t*1.1)+.5*sin(q.y*.07+t*1.7))*vec2(1.6,1.3);',
    ' vec4 base=texture(tex,uv);vec4 moved=texture(tex,uv+off/size);',
    ' float m=min(water(base.rgb),water(moved.rgb));',
    ' vec3 c=mix(base.rgb,moved.rgb,m);',
    ' float lum=dot(c,vec3(.299,.587,.114));',
    ' vec2 g=vec2(w.x*.3,w.y*.9)+vec2(t*1.5,-t*3.);',
    ' float n=noise(g)*noise(g*.37+vec2(13,7)+t*.6);',
    ' float spark=smoothstep(.5,.68,n)*smoothstep(.1,.5,lum);',
    ' float band=.5+.5*sin(q.x*.02-q.y*.05+t*2.2);',
    ' float foam=smoothstep(.65,.9,lum)*band;',
    ' float swell=.6*sin(w.y*.035+.9*sin(w.x*.011+t*.35)-t*.9)+.4*sin(w.y*.021-w.x*.017+.7*sin(w.x*.007-t*.25)-t*.6);',
    ' swell*=mix(.3,1.,noise(w*.006+vec2(t*.05,0.)));',
    ' float crest=smoothstep(.45,1.,swell);',
    ' c*=1.+.07*swell*m;c+=crest*vec3(.02,.04,.06)*m;',
    ' c+=(spark*vec3(1.,.94,.78)*.9+foam*vec3(.12,.16,.2))*m;',
    ' o=vec4(c*m,m);',
    '}',
  ].join('\n');

  function sea() {
    if (calm) return;
    var bg = getComputedStyle(board).backgroundImage.match(/url\("?(.*?)"?\)/);
    if (!bg) return;
    var img = new Image();
    img.onload = function () { start(img); };
    img.src = bg[1];
  }

  function start(img) {
    var canvas = document.createElement('canvas');
    // 預乘透明度，讓陸地直接顯示高解析 CSS 底圖，僅水面由畫布合成。班次與城市不受影響。
    // 底圖原解析度，最長邊不超過 1600（之後換高解析底圖也不會變重）
    var k = Math.min(1, 1600 / Math.max(img.naturalWidth, img.naturalHeight));
    canvas.width = Math.round(img.naturalWidth * k);
    canvas.height = Math.round(img.naturalHeight * k);
    canvas.className = 'gdwSea';
    var gl = canvas.getContext('webgl2', { alpha: true, premultipliedAlpha: true, antialias: false, depth: false, stencil: false, powerPreference: 'low-power', preserveDrawingBuffer: false });
    if (!gl) return;
    function shader(type, src) { var s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); return gl.getShaderParameter(s, gl.COMPILE_STATUS) ? s : null; }
    var vs = shader(gl.VERTEX_SHADER, VERT), fs = shader(gl.FRAGMENT_SHADER, FRAG);
    if (!vs || !fs) return;
    var prog = gl.createProgram();
    gl.attachShader(prog, vs); gl.attachShader(prog, fs); gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return;
    gl.useProgram(prog);
    var buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    var loc = gl.getAttribLocation(prog, 'p');
    gl.enableVertexAttribArray(loc);
    gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
    var tex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    var uT = gl.getUniformLocation(prog, 't'), uSize = gl.getUniformLocation(prog, 'size');
    // 浪的大小以地圖座標（2160×2560）算，跟老虎機畫面上的浪差不多大
    gl.uniform2f(uSize, 2160, 2560);
    gl.viewport(0, 0, canvas.width, canvas.height);
    board.prepend(canvas);

    var fps = 30, last = 0, t = 0, slow = 0, frames = 0, alive = true, raf = 0;
    canvas.addEventListener('webglcontextlost', function (e) { e.preventDefault(); alive = false; cancelAnimationFrame(raf); canvas.remove(); });
    function frame(now) {
      if (!alive) return;
      raf = requestAnimationFrame(frame);
      var dt = now - last;
      if (dt < 1000 / fps - 2) return;
      // 太慢（每張 50–150ms 的卡頓）：先降到 15 張，再慢就關掉海面效果，地圖照常。更長的間隔是瀏覽器節流（省電、背景），不算
      if (last && dt > 50 && dt < 150) { if (++slow > 45) { if (fps > 15) { fps = 15; slow = 0; } else { alive = false; canvas.remove(); return; } } } else if (slow) slow--;
      t = (t + Math.min(dt, 100) / 1000) % 600;
      last = now;
      gl.uniform1f(uT, t);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      frames++;
    }
    raf = requestAnimationFrame(frame);
    window.GDWSea = { get fps() { return fps; }, get frames() { return frames; }, get on() { return alive; } };
  }

  // ---------- 雲朵（財神背景） ----------
  function clouds() {
    var layer = document.createElement('div');
    layer.className = 'gdwClouds';
    // [圖, 上緣 %, 寬 px, 秒數, 起點延遲（負值＝一開始就在畫面中）, 透明度]
    [[0, 9, 980, 150, -40, .82], [1, 34, 760, 120, -95, .7], [2, 57, 620, 105, -20, .75], [0, 78, 880, 170, -130, .65], [1, 18, 540, 95, -60, .6]].forEach(function (c) {
      var el = document.createElement('i');
      el.style.cssText = 'top:' + c[1] + '%;width:' + c[2] + 'px;aspect-ratio:' + ['50/13', '36/13', '30/12'][c[0]] + ';background-image:url(cloud' + c[0] + '.webp);animation-duration:' + c[3] + 's;animation-delay:' + c[4] + 's;opacity:' + c[5];
      layer.append(el);
    });
    board.append(layer);
  }

  // ---------- 上方共用列 ----------
  function topRow() {
    var top = document.querySelector('body.play>header');
    if (!top) return;
    top.classList.add('gdTop');
    var audio = top.querySelector('[data-gd-audio]');
    if (audio) audio.textContent = '🎵';
    var api = window.GD_API;
    if (!api || !api.isLoggedIn()) return;
    var bal = document.createElement('span');
    bal.className = 'gdBal';
    bal.innerHTML = '<small>餘額</small><b>—</b>';
    var hud = top.querySelector('span:not(.gdBal)');
    (hud || audio).before(bal);
    function load() {
      api.call('/me/summary').then(function (s) {
        var n = Number(s.mainAvailable || 0);
        bal.querySelector('b').textContent = n >= 1e6 ? (n / 1e6).toFixed(n >= 1e7 ? 0 : 1) + 'M' : n >= 1e4 ? Math.floor(n / 1e3) + 'K' : n.toLocaleString();
        bal.title = n.toLocaleString() + ' G';
      }, function () { bal.remove(); });
    }
    load();
    document.addEventListener('visibilitychange', function () { if (!document.hidden && bal.isConnected) load(); });
  }

  // ---------- 點擊音效（龍與虎 ui_click） ----------
  function clicks() {
    var ctx = null, buffer = null, loading = null, pending = 0;
    function vol() { var a = window.GDAudio; return a && typeof a.sfx === 'number' ? a.sfx : 1; }
    function ready() {
      if (!ctx && window.GDWSound) ctx = GDWSound.ctx();
      if (!ctx) { var AC = window.AudioContext || window.webkitAudioContext; if (!AC) return null; ctx = new AC(); }
      if (ctx.state === 'suspended') ctx.resume();
      if (!loading) loading = fetch('ui_click.mp3').then(function (r) { return r.arrayBuffer(); }).then(function (a) { return new Promise(function (ok, no) { ctx.decodeAudioData(a, ok, no); }); }).then(function (b) { buffer = b; if (Date.now() - pending < 400) play(); }, function () {});
      return ctx;
    }
    document.addEventListener('pointerdown', function (e) {
      var at = e.composedPath ? e.composedPath()[0] : e.target; // 街區畫面在 Shadow DOM 內
      var el = at.closest && at.closest('button,a[href],[data-op],.forkArrow,summary,label');
      if (!el || el.disabled || el.matches('[data-gd-audio]')) { ready(); return; }
      if (!ready()) return;
      if (!buffer) { pending = Date.now(); return; } // 第一次點：音效載好就補播
      play();
    }, { capture: true, passive: true });
    function play() {
      var v = vol();
      if (!v || document.hidden) return;
      var src = ctx.createBufferSource(), g = ctx.createGain();
      g.gain.value = 0.7 * v;
      src.buffer = buffer; src.connect(g); g.connect(ctx.destination); src.start();
    }
  }

  sea();
  if (!calm) clouds();
  topRow();
  clicks();
})();
