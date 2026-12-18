/*
 * GDW-DEMO-03 畫面接線：任務領骰、擲骰扣庫存、資源保存、家族共同建設面板。
 * 規則都在 gdw-economy.js；這裡只接到秀吉原型（rail.js）的掛鉤，樣式全部在 .gdw-* 之下（gdw.css）。
 */
(function () {
  'use strict';
  var Eco = window.GDWEco, cfg = Eco.CONFIG;
  var store = window.localStorage;
  var state = Eco.load(store, cfg) || Eco.create(cfg);
  var rerender = null;
  var seq = 0;
  var chip = null;
  Eco.save(store, state, cfg);

  function persist(next) { state = next; Eco.save(store, state, cfg); refreshChip(); }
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
        var n = t.bySource[s.key], doneSrc = n >= d.perSource;
        return '<li><span><b>' + esc(s.name) + '</b><small>' + esc(s.hint) + '</small></span><em>' + n + '/' + d.perSource + '</em>' +
          '<button class="gdw-btn' + (doneSrc ? '' : ' gdw-go') + '" data-src="' + s.key + '"' + (doneSrc ? ' disabled' : '') + '>' + (doneSrc ? '已領' : '領 🎲') + '</button></li>';
      }).join('') + '</ul>' +
      (full ? '<p class="gdw-note">骰子已滿 ' + d.hold + ' 顆：先擲掉再領，今天沒領的資格會保留。</p>' : '') +
      '<p class="gdw-note">每人每天上限相同，骰子不能購買、交易或轉贈。這是試玩：只增加 Demo 骰子，不連任何帳戶。</p>' +
      '<div class="gdw-row"><button class="gdw-btn" data-day>推進一天（試玩）</button><button class="gdw-btn gdw-ghost" data-reset>重置進度（保留圖鑑）</button></div>';
  }

  function openTasks() {
    sheet('每日骰子任務', tasksHtml(), bindTasks);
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
          else { persist(r.state); if (!r.duplicate) toast('領到 ' + r.gained + ' 顆骰子'); }
          redraw();
        };
      });
      body.querySelector('[data-day]').onclick = function () {
        var r = Eco.advanceDay(state, cfg);
        persist(r.state);
        toast('第 ' + state.day + ' 天：族友貢獻 ' + r.friendGains.map(function (g) { return g.name + ' +' + g.points; }).join('、'));
        redraw();
      };
      body.querySelector('[data-reset]').onclick = function () {
        if (!window.confirm('重置骰子、R 合金、E 能量、背包與建設？圖鑑會保留。')) return;
        persist(Eco.create(cfg));
        location.reload();
      };
    }
    wire();
  }

  // ---------- 家族共同建設 ----------

  function buildHtml() {
    var lv = Eco.level(state, cfg), b = state.build;
    var span = Math.max(1, lv.to - lv.from), inLv = lv.done ? span : b.points - lv.from;
    var rows = Eco.familyRows(state, cfg), top = Math.max.apply(null, rows.map(function (r) { return r.points; }).concat([1]));
    return '<p class="gdw-city">🏯 本週家族指定城市：<b>' + esc(b.city) + '</b></p>' +
      '<div class="gdw-lv"><span class="gdw-badge">Lv' + lv.level + '</span><span>' + esc(lv.perk) + '</span>' +
      (lv.done ? '<span class="gdw-done">已完成</span>' : '<span class="gdw-next">→ Lv' + (lv.level + 1) + ' ' + esc(lv.next) + '</span>') + '</div>' +
      '<div class="gdw-bar"><i style="width:' + Math.round(inLv / span * 100) + '%"></i></div>' +
      '<p class="gdw-note">全家累計 <b>' + b.points + '</b> 點' + (lv.done ? '' : '，再 ' + (lv.to - b.points) + ' 點升級') + '・1 R 合金 = 1 點</p>' +
      '<h3>全家進度</h3><ul class="gdw-family">' + rows.map(function (r) {
        return '<li class="' + (r.me ? 'gdw-me' : '') + '"><span>' + esc(r.name) + '</span><div class="gdw-bar"><i style="width:' + Math.round(r.points / top * 100) + '%"></i></div><b>' + r.points + '</b></li>';
      }).join('') + '</ul>' +
      '<p class="gdw-stats"><span>持有R 合金 <b>' + state.wood + '</b></span><span>我的累計貢獻 <b>' + state.contribution + '</b></span></p>' +
      (lv.done ? '' : '<div class="gdw-row"><button class="gdw-btn" data-inv="1"' + (state.wood ? '' : ' disabled') + '>投入 1 R 合金</button>' +
        '<button class="gdw-btn gdw-go" data-inv="all"' + (state.wood ? '' : ' disabled') + '>全部投入</button></div>') +
      '<p class="gdw-note">個人貢獻不會因為R 合金花掉而減少。族友貢獻是模擬資料，每推進一天增加。</p>';
  }

  function openBuild() { sheet('家族共同建設', buildHtml(), bindBuild); }
  function bindBuild(d) {
    var body = d.querySelector('.gdw-body');
    function wire() {
      body.querySelectorAll('[data-inv]').forEach(function (b) {
        b.onclick = function () {
          body.querySelectorAll('[data-inv]').forEach(function (x) { x.disabled = true; });
          var n = b.getAttribute('data-inv') === 'all' ? state.wood : 1;
          energyTick();
          var r = Eco.invest(state, n, opId('invest'), cfg);
          if (r.error) toast(r.error.message);
          else {
            persist(r.state);
            if (window.GDW.onWood) window.GDW.onWood(state.wood);
            toast('投入 ' + r.invested + ' R 合金' + (r.levelUp ? '：' + state.build.city + ' 升到 Lv' + r.levelUp + '！' : ''));
          }
          body.innerHTML = buildHtml();
          wire();
        };
      });
    }
    wire();
  }

  // ---------- 掛在原型上的小元件 ----------

  function chipText() {
    var lv = Eco.level(state, cfg);
    return '🏯 ' + state.build.city + ' Lv' + lv.level + (lv.done ? ' ✔' : ' ' + state.build.points + '/' + lv.to);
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
    patch: function (fields) {persist({...state,...fields})},
    saveRace: function (race,wood,money,pos) {
      const r=Eco.syncResources(state,wood,money,pos);
      persist({...r.state,race:{...race}});
    },
    diceLabel: function () { return '擲骰子（' + state.dice.held + '）'; },
    hud: function (wood, money) { return '🎲 ' + state.dice.held + ' · E 能量 ' + money + ' · R 合金 ' + wood; },
    /** 擲骰前扣一顆；沒有骰子就打開任務。回傳 true 才可以擲。 */
    spend: function (id) {
      energyTick();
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
