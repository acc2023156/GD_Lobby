/*
 * GDW-DEMO-03 六都大冒險：每日骰子任務、資源、家族共同建設與進度保存（純函數，離線假資料）。
 * 只存在瀏覽器 localStorage；不連任何帳戶、投注、餘額、發獎或資料庫。
 * 數值都在 GDW_CONFIG，可直接修改；目前數值只供試玩。
 * 瀏覽器以 <script> 載入，掛在 window.GDWEco；Node 測試以 vm 載入同一份原始碼。
 */
(function (root) {
  'use strict';

  var CONFIG = {
    mode: 'INTERNAL_TEST',
    storageKey: 'gd-six.progress.v1',
    dice: { perSource: 2, dailyClaim: 10, dailyUse: 8, hold: 24, loginAuto: true },
    sources: [
      { key: 'login', name: '每日登入', hint: '每天第一次進入自動領取' },
      { key: 'check', name: '每日簽到', hint: '試玩簽到，即領兩顆' },
      { key: 'dig', name: '挖寶一次', hint: '模擬：到挖寶玩一局' },
      { key: 'daily', name: '日常參與', hint: '模擬：完成一場遊戲' },
      { key: 'aid', name: '家族互助', limit:1, hint: '按一下替族友免費幫工' },
      { key: 'goal', name: '家族委託', limit:1, hint: '完成首筆捐獻後領取' },
    ],
    startWallet: 100,
    energy: { rate:10, caps:[240,300,360,420,480] },
    build: {
      city: '天龍國',
      // 累計點數門檻：Lv1→Lv2 需 20 點，Lv2→Lv3 需 50 點，Lv3→Lv4 需 90 點
      levels: [0, 20, 50, 90],
      perks: ['木造城門', '石砌城牆', '天燈廣場', '金殿落成'], // 只是外觀名稱，不改變遊戲數值
      woodPerPoint: 1,
    },
    friends: [
      { id: 'demo-friend-1', name: '阿福', daily: [1, 3] },
      { id: 'demo-friend-2', name: '小蘭', daily: [0, 2] },
      { id: 'demo-friend-3', name: '大牛', daily: [1, 2] },
    ],
    opMemory: 300,
  };

  function clone(v) { return JSON.parse(JSON.stringify(v)); }
  function hash(str) {
    var h = 0x811c9dc5;
    for (var i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619) >>> 0; }
    return h >>> 0;
  }
  function emptyToday(cfg) {
    var by = {};
    cfg.sources.forEach(function (s) { by[s.key] = 0; });
    return { claimed: 0, used: 0, bySource: by };
  }

  function create(cfg) {
    cfg = cfg || CONFIG;
    var friends = {};
    cfg.friends.forEach(function (f) { friends[f.id] = 0; });
    var s = {
      v: 1, mode: cfg.mode, day: 1,
      dice: { held: 0, today: emptyToday(cfg) },
      wood: 0, wallet: cfg.startWallet, pos: 0,
      build: { city: cfg.build.city, points: 0, mine: 0, friends: friends },
      contribution: 0, woodEarned: 0, rolls: 0,
      ops: [],
    };
    if (cfg.dice.loginAuto) s = claim(s, 'login', 'day1-login', cfg).state;
    return s;
  }

  function fail(s, code, message) { return { state: s, error: { code: code, message: message } }; }
  /** 同一個 opId 只生效一次：連點、重送或重看都不會重複扣或重複發。 */
  function seen(s, opId) { return !!opId && s.ops.indexOf(opId) >= 0; }
  function mark(s, opId, cfg) {
    if (!opId) return;
    s.ops.push(opId);
    if (s.ops.length > cfg.opMemory) s.ops.splice(0, s.ops.length - cfg.opMemory);
  }

  function claim(state, source, opId, cfg) {
    cfg = cfg || CONFIG;
    if (seen(state, opId)) return { state: state, duplicate: true, gained: 0 };
    var src = cfg.sources.filter(function (x) { return x.key === source; })[0];
    if (!src) return fail(state, 'ERR_VALIDATION', '沒有這個任務');
    var t = state.dice.today, d = cfg.dice;
    if(source==='goal'&&!t.commission)return fail(state,'ERR_TASK','先完成家族捐獻')
    if (t.bySource[source] >= (src.limit||d.perSource)) return fail(state, 'ERR_DICE_SOURCE_LIMIT', src.name + '今天已領滿');
    if (t.claimed >= d.dailyClaim) return fail(state, 'ERR_DICE_DAILY_LIMIT', '今天已領滿 ' + d.dailyClaim + ' 顆');
    if (state.dice.held >= d.hold) return fail(state, 'ERR_DICE_HOLD_FULL', '骰子已滿 ' + d.hold + ' 顆：先擲掉再領，今天的資格會保留');
    var s = clone(state);
    var give = Math.min((src.limit||d.perSource) - t.bySource[source], d.dailyClaim - t.claimed, d.hold - s.dice.held);
    s.dice.held += give;
    s.dice.today.claimed += give;
    s.dice.today.bySource[source] += give;
    mark(s, opId, cfg);
    return { state: s, gained: give };
  }

  function canRoll(state, cfg) {
    cfg = cfg || CONFIG;
    if(state.wallet<=0)return {ok:false,code:'ERR_ENERGY',message:'E POWER 不足，請等待自然回復'};
    if (state.dice.held <= 0) return { ok: false, code: 'ERR_NO_DICE', message: '沒有骰子了：到任務領取' };
    if (state.dice.today.used >= cfg.dice.dailyUse) return { ok: false, code: 'ERR_DICE_USE_LIMIT', message: '今天已擲滿 ' + cfg.dice.dailyUse + ' 次' };
    return { ok: true };
  }

  /** 擲骰扣一顆。同一個 opId 只扣一次。 */
  function spendDie(state, opId, cfg) {
    cfg = cfg || CONFIG;
    if (seen(state, opId)) return { state: state, duplicate: true };
    var c = canRoll(state, cfg);
    if (!c.ok) return fail(state, c.code, c.message);
    var s = clone(state);
    s.dice.held--;
    s.dice.today.used++;
    s.rolls++;
    mark(s, opId, cfg);
    return { state: s };
  }

  /** 由畫面回寫R 合金、E 能量與位置（遊戲過程中的增減都在畫面端發生，這裡只負責保存與統計）。 */
  function syncResources(state, wood, wallet, pos) {
    if (state.wood === wood && state.wallet === wallet && state.pos === pos) return { state: state, changed: false };
    var s = clone(state);
    if (wood > s.wood) s.woodEarned += wood - s.wood;
    s.wood = Math.max(0, wood | 0);
    s.wallet = wallet | 0;
    if (typeof pos === 'number') s.pos = pos;
    return { state: s, changed: true };
  }

  function level(state, cfg) {
    cfg = cfg || CONFIG;
    var lv = 1, L = cfg.build.levels;
    for (var i = 1; i < L.length; i++) if (state.build.points >= L[i]) lv = i + 1;
    var max = L.length;
    return {
      level: lv, max: max, done: lv >= max,
      from: L[lv - 1], to: lv >= max ? L[max - 1] : L[lv],
      perk: cfg.build.perks[lv - 1], next: lv >= max ? null : cfg.build.perks[lv],
    };
  }

  /** 投入R 合金建設家族指定城市：1 R 合金 = 1 點；個人貢獻累計，不因R 合金花掉而減。 */
  function invest(state, n, opId, cfg) {
    cfg = cfg || CONFIG;
    if (seen(state, opId)) return { state: state, duplicate: true, invested: 0 };
    var lv = level(state, cfg);
    if (lv.done) return fail(state, 'ERR_BUILD_DONE', '本週建設已全部完成');
    var room = cfg.build.levels[cfg.build.levels.length - 1] - state.build.points;
    var use = Math.min(n | 0, state.wood, room * cfg.build.woodPerPoint);
    use -= use % cfg.build.woodPerPoint;
    if (use <= 0) return fail(state, 'ERR_NO_WOOD', '沒有R 合金可投入：進站或停在補給格可取得');
    var s = clone(state);
    var pts = use / cfg.build.woodPerPoint;
    s.wood -= use;
    s.build.points += pts;
    s.build.mine += pts;
    s.contribution += pts;
    mark(s, opId, cfg);
    var after = level(s, cfg);
    return { state: s, invested: use, points: pts, levelUp: after.level > lv.level ? after.level : 0 };
  }

  /** 推進一天：重置當日領取與使用；模擬族友依設定範圍貢獻（依天數固定，可重現）。 */
  function advanceDay(state, cfg) {
    cfg = cfg || CONFIG;
    var s = clone(state);
    var cap = cfg.build.levels[cfg.build.levels.length - 1];
    var gains = [];
    cfg.friends.forEach(function (f) {
      var span = f.daily[1] - f.daily[0] + 1;
      var g = Math.min(f.daily[0] + hash(f.id + '|' + s.day) % span, cap - s.build.points);
      if (g > 0) { s.build.points += g; s.build.friends[f.id] += g; }
      gains.push({ name: f.name, points: Math.max(0, g) });
    });
    s.day++;
    s.dice.today = emptyToday(cfg);
    if (cfg.dice.loginAuto) {
      var r = claim(s, 'login', 'day' + s.day + '-login', cfg);
      if (!r.error) s = r.state;
    }
    return { state: s, friendGains: gains };
  }

  function familyRows(state, cfg) {
    cfg = cfg || CONFIG;
    return [{ name: '我', points: state.build.mine, me: true }].concat(cfg.friends.map(function (f) {
      return { name: f.name, points: state.build.friends[f.id] || 0 };
    }));
  }

  function valid(s, cfg) {
    cfg = cfg || CONFIG;
    return !!s && s.v === 1 && s.mode === cfg.mode && s.dice && s.dice.today && s.build && Array.isArray(s.ops) &&
      typeof s.wood === 'number' && typeof s.wallet === 'number' && s.build.city === cfg.build.city;
  }

  function load(storage, cfg) {
    cfg = cfg || CONFIG;
    try {
      var s = JSON.parse(storage.getItem(cfg.storageKey) || 'null');
      return valid(s, cfg) ? s : null;
    } catch (e) { return null; }
  }
  function save(storage, state, cfg) {
    cfg = cfg || CONFIG;
    try { storage.setItem(cfg.storageKey, JSON.stringify(state)); return true; } catch (e) { return false; }
  }

  root.GDW_CONFIG = CONFIG;
  root.GDWEco = {
    CONFIG: CONFIG, create: create, claim: claim, canRoll: canRoll, spendDie: spendDie, syncResources: syncResources,
    level: level, invest: invest, advanceDay: advanceDay, familyRows: familyRows, valid: valid, load: load, save: save,
  };
})(typeof window !== 'undefined' ? window : globalThis);
