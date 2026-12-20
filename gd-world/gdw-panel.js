/*
 * GDW-DEMO-03 畫面接線：任務領骰、擲骰扣庫存、資源保存、家族共同建設面板。
 * 規則都在 gdw-economy.js；這裡只接到秀吉原型（rail.js）的掛鉤，樣式全部在 .gdw-* 之下（gdw.css）。
 */
(function () {
  'use strict';
  var Eco = window.GDWEco, cfg = Eco.CONFIG;
  var store = window.localStorage;
  var state = Eco.load(store, cfg) || Eco.create(cfg);
  state=Family.advance(Family.init(state))
  var rerender = null;
  var seq = 0;
  var chip = null;
  Eco.save(store, state, cfg);

  // ---------- 線上家族（GDW-FAMILY-04，gdw-server.js）----------
  // 線上時：骰子、E、家族倉庫與城建以伺服器為準；畫面上的取得（到站 E、R 合金、特產）與額外消耗（支線、旅伴）在閒置時回報。
  var srv = window.GDWServer;
  var pend = { energy: 0, wood: 0, items: [], spend: 0 };
  var budget = 0, face = null, idle = true, flushing = null;
  function track(next) {
    if (!srv || !srv.online) return;
    var dw = next.wallet - state.wallet;
    if (dw > 0) pend.energy += dw;
    else if (dw < 0) { var use = Math.min(budget, -dw); budget -= use; pend.spend += -dw - use; } // 擲骰的步數伺服器已扣
    if (next.wood > state.wood) pend.wood += next.wood - state.wood;
    var a = (state.stock && state.stock.counts) || {}, b = (next.stock && next.stock.counts) || {};
    for (var id in b) for (var k = (b[id] || 0) - (a[id] || 0); k > 0; k--) pend.items.push(+id);
  }
  function cityLabels() {
    document.querySelectorAll('[data-city]').forEach(function (el) {
      var lv = el.querySelector('.cityLevel');
      var i = Family.cities.indexOf(el.dataset.city);
      if (lv) lv.textContent = Family.unowned(i) ? '可購地' : 'LV.' + state.family.levels[i];
    });
  }
  function applyRemote(withWallet, draw) {
    state = srv.apply(structuredClone(state), withWallet);
    Eco.save(store, state, cfg);
    if (withWallet) { wallet = state.wallet; if (GDW.onWood) GDW.onWood(state.wood); } // eslint-disable-line no-undef
    refreshChip(); cityLabels();
    if (rerender && idle && withWallet && draw !== false) rerender();
  }
  /** 回報累積的取得與消耗；之後以伺服器狀態為準 */
  function flush() {
    if (!srv || !srv.online) return Promise.resolve();
    if (flushing) return flushing;
    var sent = false;
    var run = (async function () {
      await null; // 確保 flushing 先指派再清除
      try {
        while (pend.spend > 0) { var n = Math.min(pend.spend, 300); pend.spend -= n; await srv.act('spend', { energy: n }); sent = true; }
        while (pend.energy > 0 || pend.wood > 0 || pend.items.length) {
          var e = Math.min(pend.energy, 90), w = Math.min(pend.wood, 10), it = pend.items.splice(0, 3);
          pend.energy -= e; pend.wood -= w;
          await srv.act('earn', { energy: e, wood: w, items: it });
          sent = true;
        }
      } catch (err) { toast(err.message); pend = { energy: 0, wood: 0, items: [], spend: 0 }; sent = true; }
      if (flushing === run) flushing = null;
      if (sent && idle) applyRemote(true);
    })();
    flushing = run;
    return run;
  }

  function persist(next) { track(next); if(!Eco.save(store,next,cfg))throw Error('裝置無法儲存進度');state = next;refreshChip(); }
  function opId(kind) { return kind + '-' + state.day + '-' + Date.now().toString(36) + '-' + (++seq); }
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }

  function toast(msg) {
    var t = document.querySelector('.gdw-toast');
    if (!t) { t = document.createElement('p'); t.className = 'gdw-toast'; t.setAttribute('role', 'status'); document.body.append(t); }
    t.textContent = msg;
    t.classList.add('show');
    clearTimeout(toast.timer);
    toast.timer = setTimeout(function () { t.classList.remove('show'); }, 2200);
  }

  function sheet(title, html, bind) {
    var old = document.querySelector('dialog.gdw-sheet');
    if (old) old.remove();
    var d = document.createElement('dialog');
    d.className = 'gdw-sheet';
    d.innerHTML = '<header class="gdw-head"><h2>' + esc(title) + '</h2><button class="gdw-x" aria-label="關閉">×</button></header><section class="gdw-body">' + html + '</section>';
    d.querySelector('.gdw-x').onclick = function () { d.close(); };
    d.onclose = function () { d.remove(); if (rerender) rerender(); };
    document.body.append(d);
    if (bind) bind(d);
    d.showModal();
    return d;
  }

  // ---------- 任務領骰 ----------

  function tasksHtml() {
    var t = state.dice.today, d = cfg.dice, full = state.dice.held >= d.hold;
    return '<p class="gdw-stats"><span>🎲 持有 <b>' + state.dice.held + '</b>/' + d.hold + '</span><span>今日已領 <b>' + t.claimed + '</b>/' + d.dailyClaim +
      '</span><span>今日已擲 <b>' + t.used + '</b>/' + d.dailyUse + '</span></p>' +
      '<ul class="gdw-list">' + cfg.sources.map(function (s) {
        var n = t.bySource[s.key], doneSrc = n >= (s.limit||d.perSource),locked=s.key==='goal'&&!t.commission;
        return '<li><span><b>' + esc(s.name) + '</b><small>' + esc(s.hint) + '</small></span><em>' + n + '/' + (s.limit||d.perSource) + '</em>' +
          '<button class="gdw-btn' + (doneSrc ? '' : ' gdw-go') + '" data-src="' + s.key + '"' + (doneSrc||locked||full ? ' disabled' : '') + '>' + (doneSrc ? '已領' : locked?'待完成':'領 🎲') + '</button></li>';
      }).join('') + '</ul>' +
      (full ? '<p class="gdw-note">骰子已滿 ' + d.hold + ' 顆：先擲掉再領，今天沒領的資格會保留。</p>' : '') +
      (srv && srv.online ? '<p class="gdw-note">線上家族試玩（開發站測試帳號）：簽到、挖寶、玩一局要先在 GD 完成才能領。</p>'
        : '<p class="gdw-note">每人每天上限相同，骰子不能購買、交易或轉贈。這是試玩：只增加 Demo 骰子，不連任何帳戶。</p>') +
      '<div class="gdw-row"><button class="gdw-btn" data-day>推進一天（試玩）</button><button class="gdw-btn gdw-ghost" data-reset>重置進度（保留圖鑑）</button></div>';
  }

  function openTasks() { GDW.dayCheck();
    sheet('GD 夢幻島 · 每日骰子', tasksHtml(), bindTasks);
  }
  function bindTasks(d) {
    var body = d.querySelector('.gdw-body');
    function redraw() { body.innerHTML = tasksHtml(); wire(); }
    function wire() {
      body.querySelectorAll('[data-src]').forEach(function (b) {
        b.onclick = function () {
          b.disabled = true; // 連點只送出一次
          var src = b.getAttribute('data-src');
          if (srv && srv.online) {
            var op = b.dataset.op || (b.dataset.op = srv.key('claim'));
            flush().then(function () { return src === 'aid' ? srv.act('aid', {}, op) : srv.act('claim', { source: src }, op); })
              .then(function (r) { applyRemote(true); toast(r.duplicate ? '已領取' : '領到 ' + r.gained + ' 顆骰子'); }, function (e) { toast(e.message); })
              .then(redraw);
            return;
          }
          var r = Eco.claim(state, src, b.dataset.op || (b.dataset.op = opId('claim')), cfg);
          if (r.error) toast(r.error.message);
          else { if(!r.duplicate && b.dataset.src==='aid') r.state=Family.change(r.state,'aid'); persist(r.state); if (!r.duplicate) toast('領到 ' + r.gained + ' 顆骰子'); }
          redraw();
        };
      });
      if (srv && srv.online) { body.querySelector('.gdw-row').remove(); return; } // 線上：換日由伺服器處理
      body.querySelector('[data-day]').onclick = function () {
        persist(Family.advance(structuredClone(state),true));
        toast('已推進一天');
        redraw();
      };
      body.querySelector('[data-reset]').onclick = function () {
        if (!window.confirm('重置骰子、R 合金、E 能量、背包與建設？圖鑑會保留。')) return;
        persist(Family.init(Eco.create(cfg)));
        location.reload();
      };
    }
    wire();
  }

  // ---------- 家族共同建設 ----------

  function openBuild(){familySheet(sheet)}
  function chipText(){
    const f=state.family
    return '🏯 '+Family.cities[f.target]+(Family.unowned(f.target)?' 購地':' Lv.'+f.levels[f.target])
  }
  function refreshChip() { if (chip) chip.textContent = chipText(); }

  window.GDW = {
    cfg: cfg,
    get state() { return state; },
    /** 原型初始化時呼叫：還原E 能量（excursion.js 的 wallet）並放上建設徽章。 */
    install: function () {
      wallet = state.wallet; // eslint-disable-line no-undef
      var header = document.querySelector('body > header');
      if (header && !chip) {
        chip = document.createElement('button');
        chip.className = 'gdw-chip';
        chip.onclick = openBuild;
        header.append(chip);
        refreshChip();
      }
    },
    setRerender: function (fn) { rerender = fn; },
    busy: function (on) { if (chip) chip.disabled = on; var was = idle; idle = !on; if (idle && !was && srv && srv.online) flush(); },
    get online() { return !!(srv && srv.online); },
    /** 線上擲骰的點數（伺服器決定），toss() 取用一次 */
    takeFace: function () { var f = face; face = null; return f; },
    /** 每次原型更新畫面時回寫R 合金、E 能量與位置；值沒變就不寫。 */
    sync: function (wood, money, pos) {
      var r = Eco.syncResources(state, wood, money, pos);
      if (r.changed) persist(r.state);
    },
    dayCheck(){
      if(srv&&srv.online)return
      const next=Family.advance(structuredClone(state))
      if(next.day!==state.day)persist(next)
    },
    familyAct(action,arg){
      if(srv&&srv.online){
        const m=srv.route(action,arg,state.family)
        if(m)return flush().then(()=>srv.act(m[0],m[1])).then(()=>applyRemote(idle))
      }
      this.dayCheck()
      const next=Family.change(state,action,arg)
      persist(next)
      wallet=state.wallet
      if(this.onWood)this.onWood(state.wood)
      document.querySelectorAll('[data-city]').forEach(el=>{
        const lv=el.querySelector('.cityLevel')
        if(lv)lv.textContent='LV.'+state.family.levels[Family.cities.indexOf(el.dataset.city)]
      })
    },
    /** 街區購地、升級（只有線上）：同一個 key 重送不重扣 */
    landAct(action,body,key){
      return flush().then(()=>srv.act(action,body,key)).then(r=>{applyRemote(idle);return r})
    },
    patch: function (fields) {persist({...state,...fields})},
    saveRace: function (race,wood,money,pos) {
      const r=Eco.syncResources(state,wood,money,pos);
      persist({...r.state,race:{...race}});
    },
    diceLabel: function () { return '擲骰子（' + state.dice.held + '）'; },
    hud: function (wood, money) { return '🎲 ' + state.dice.held + ' · E 能量 ' + money + ' · R 合金 ' + wood; },
    /** 擲骰前扣一顆；沒有骰子就打開任務。回傳 true 才可以擲。 */
    spend: function (id) {
      if (srv && srv.online) {
        return flush().then(function () { return srv.act('roll', {}, id); }).then(function (r) {
          face = r.face; budget = r.face * 10;
          applyRemote(true, false);
          state.wallet += budget; wallet = state.wallet; // eslint-disable-line no-undef
          return true;
        }, function (e) { toast(e.message); if (e.code === 'ERR_GDW_NO_DICE') openTasks(); return false; });
      }
      GDW.dayCheck();energyTick();
      var r = Eco.spendDie(state, id, cfg);
      if (r.error) { toast(r.error.message); if (r.error.code === 'ERR_NO_DICE') openTasks(); return false; }
      if (r.duplicate) return false;
      persist(r.state);
      return true;
    },
    newOp: opId,
    openTasks: openTasks,
    openBuild: openBuild,
    onWood: null,
    toast: toast,
  };

  // 已登入大廳的測試帳號：切到線上家族；之後每分鐘（閒置時）重新讀取 E 回復與族友進度
  if (srv) GDW.ready = srv.start().then(function (ok) {
    if (!ok) return false;
    applyRemote(true);
    toast('已連線家族「' + srv.remote.family.name + '」· 線上試玩');
    setInterval(function () {
      if (idle && !flushing && !document.hidden) srv.refresh().then(function () { if (idle && !flushing) applyRemote(true); }, function () {});
    }, 60000);
    return true;
  });
})();
