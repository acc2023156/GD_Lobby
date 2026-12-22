/*
 * GDW-FAMILY-04：家族共享倉庫、任務領骰、E 回復、六都城建接 GDBO（只在 dev.gdclub.cc，SIM／測試帳號）。
 * 已登入大廳且後端允許（GET /gd-world/family 200）→ 線上模式：家族、骰子、E 以伺服器為準，身分看家族實際職位。
 * 其他情況（沒登入、正式站、真人帳號、沒家族）→ 維持本機試玩，不影響原本流程。
 */
window.GDWServer = (() => {
  const host = location.hostname
  const local = host === '127.0.0.1' || host === 'localhost'
  const base = host === 'dev.gdclub.cc' ? 'https://api-dev.gdclub.cc' : local ? localStorage.getItem('gdw-api') : null
  const token = () => { try { return localStorage.getItem('gd-member-token') } catch { return null } }
  const ROLE = { LEADER: 2, VICE: 1, MEMBER: 0 }
  let noFamily = false // 後端有開放，只是這個帳號還沒入族
  let online = false, remote = null, why = base ? (token() ? '' : '未登入大廳') : '此站未開放線上家族'
  /** 連不上線上家族的原因，直接給玩家看 */
  const WHY = { 401: '登入已過期，請回大廳重新登入', 403: '這個帳號不是測試帳號，請在 BO 會員頁按「設為測試帳號」' }
  let seq = 0
  const esc = (v) => String(v).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c])

  async function req(path, body, key) {
    const headers = { Authorization: 'Bearer ' + token() }
    if (body) headers['Content-Type'] = 'application/json'
    if (key) headers['Idempotency-Key'] = key
    const res = await fetch(base + path, { method: body ? 'POST' : 'GET', headers, body: body && JSON.stringify(body) })
    const data = await res.json().catch(() => ({}))
    if (!res.ok) throw Object.assign(Error(data.message && data.message !== data.error ? data.message : (data.error || 'HTTP ' + res.status)), { code: data.error, status: res.status })
    return data
  }
  const refresh = async () => (remote = await req('/gd-world/family'))
  async function start() {
    if (!base || !token()) return false
    try { await refresh(); online = true; why = '' } catch (e) { why = WHY[e.status] || e.message; online = false; noFamily = e.code === 'ERR_GDW_NO_FAMILY' }
    return online
  }
  const key = (kind) => 'gdw-' + kind + '-' + Date.now().toString(36) + '-' + (++seq) + '-' + Math.random().toString(36).slice(2, 8)
  /** 送出操作（同一個 key 重送只生效一次），完成後重新讀取狀態 */
  async function act(action, body = {}, k = key(action)) {
    const r = await req('/gd-world/family/' + action, body, k)
    await refresh()
    return r
  }

  /** 伺服器狀態寫進原型的 state 結構。withWallet＝連個人 E 與 R 一起覆蓋（只在沒有移動中時）。 */
  function apply(s, withWallet = true) {
    const me = remote.me, f = remote.family, t = s.dice.today
    if (withWallet) {
      s.wallet = me.energy; s.wood = me.wood; s.alloy = me.alloy
      s.stock = { ...s.stock, counts: Object.fromEntries(Object.entries(me.items).map(([k, v]) => [k, v])) }
      for (const id in s.stock.counts) s.stock.seen[id] = true
    }
    s.energyAt = Date.now() // 本機不自己回復 E，伺服器每小時回復，定時重新讀取
    s.dice.held = me.dice.held
    t.claimed = me.dice.claimed; t.used = me.dice.used
    for (const k in t.bySource) t.bySource[k] = me.dice.bySource[k] || 0
    t.donated = me.donated; t.aided = me.aided; t.commission = me.committed
    s.contribution = me.contribution
    Object.assign(s.family, {
      online: true, name: esc(f.name), role: ROLE[me.role] ?? 0, delegate: f.viceCanUpgrade, target: f.target, levels: [...f.levels],
      energy: f.energy, metal: f.metal, alloy: f.alloy, items: { ...f.items }, level: f.level,
      record: f.log.map((l) => l.detail), weeklyRows: f.weekly.map((w) => ({ name: esc(w.nickname || w.aid), score: w.contribution, role: w.role })),
    })
    return s
  }

  /** 線上操作對照：family-ui 的 op → API */
  function route(op, n, f) {
    switch (op) {
      case 'energy': return ['donate-energy', { amount: n, reserve: f.reserve }]
      case 'metal': return ['donate-wood', { amount: n }]
      case 'alloy': return ['donate-alloy', { amount: n }]
      case 'goods': return ['donate-goods', { keep: f.keep }]
      case 'target': return ['target', { city: n }]
      case 'delegate': return ['delegate', { on: !f.delegate }]
      // 帶畫面看到的城市與等級：族長剛換目標、族友剛升級時，舊請求不會扣到別的工程
      case 'upgrade': return ['upgrade', { city: f.target, level: f.levels[f.target] }]
      case 'role': throw Error('線上試玩以家族實際職位為準')
      case 'craft': throw Error('線上試玩暫不開放製作')
      default: return null // keep／reserve 等本機偏好；支線（trip）在本機扣 E，閒置時回報消耗
    }
  }

  return { get online() { return online }, get remote() { return remote }, get why() { return why }, get noFamily() { return noFamily }, start, refresh, get: (path) => req(path), post: (path, body) => req(path, body), act, apply, route, key }
})()
