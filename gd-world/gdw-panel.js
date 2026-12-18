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

  function persist(next) { if(!Eco.save(store,next,cfg))throw Error('裝置無法儲存進度');state = next;refreshChip(); }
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
      '<p class="gdw-note">每人每天上限相同，骰子不能購買、交易或轉贈。這是試玩：只增加 Demo 骰子，不連任何帳戶。</p>' +
      '<div class="gdw-row"><button class="gdw-btn" data-day>推進一天（試玩）</button><button class="gdw-btn gdw-ghost" data-reset>重置進度（保留圖鑑）</button></div>';
  }

  function openTasks() { GDW.dayCheck();
    sheet('金龍世界 · 每日骰子', tasksHtml(), bindTasks);
  }
  function bindTasks(d) {
    var body = d.querySelector('.gdw-body');
    function redraw() { body.innerHTML = tasksHtml(); wire(); }
    function wire() {
      body.querySelectorAll('[data-src]').forEach(function (b) {
        b.onclick = function () {
          b.disabled = true; // 連點只送出一次
          var r = Eco.claim(state, b.getAttribute('data-src'), b.dataset.op || (b.dataset.op = opId('claim')), cfg);
          if (r.error) toast(r.error.message);
          else { if(!r.duplicate && b.dataset.src==='aid') r.state=Family.change(r.state,'aid'); persist(r.state); if (!r.duplicate) toast('領到 ' + r.gained + ' 顆骰子'); }
          redraw();
        };
      });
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
    return '🏯 '+Family.cities[f.target]+' Lv.'+f.levels[f.target]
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
    busy: function (on) { if (chip) chip.disabled = on; },
    /** 每次原型更新畫面時回寫R 合金、E 能量與位置；值沒變就不寫。 */
    sync: function (wood, money, pos) {
      var r = Eco.syncResources(state, wood, money, pos);
      if (r.changed) persist(r.state);
    },
    dayCheck(){
      const next=Family.advance(structuredClone(state))
      if(next.day!==state.day)persist(next)
    },
    familyAct(action,arg){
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
    patch: function (fields) {persist({...state,...fields})},
    saveRace: function (race,wood,money,pos) {
      const r=Eco.syncResources(state,wood,money,pos);
      persist({...r.state,race:{...race}});
    },
    diceLabel: function () { return '擲骰子（' + state.dice.held + '）'; },
    hud: function (wood, money) { return '🎲 ' + state.dice.held + ' · E 能量 ' + money + ' · R 合金 ' + wood; },
    /** 擲骰前扣一顆；沒有骰子就打開任務。回傳 true 才可以擲。 */
    spend: function (id) {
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
})();
