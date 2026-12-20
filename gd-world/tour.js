/*
 * GDC-TOUR-01 星光列車六站巡遊：六款老虎機各看一次一般遊戲與免費遊戲。
 * 示範用 GD_Slots 的無 token 模式（demo-play／demo-buy），不動錢包；播完一局由遊戲以 postMessage 通知。
 * 進度先存在這台裝置；領骰與個人存檔等 GDC-NEW-01 的事件與後端契約訂好再接，這裡不發任何獎勵。
 */
(() => {
  'use strict'
  const $ = (q) => document.querySelector(q)
  const STATIONS = [
    ['gof', '財神', 'god_of_fortune'], ['pirate', '金銀島', 'treasure_island'], ['roma', '羅馬競技場', 'colosseum'],
    ['thor', '雷神索爾', 'thor'], ['farm', '開心農場', 'happy_farm'], ['demon', '惡魔偵探', 'demon_archive'],
  ].map(([key, name, art]) => ({ key, name, art: `../${art}_TCH.webp` }))
  const KINDS = ['spin', 'free']
  const STORE = 'gd-tour-v1'

  let seen = {}
  try { seen = JSON.parse(localStorage.getItem(STORE)) || {} } catch {}
  const has = (key, kind) => !!(seen[key] && seen[key][kind])
  const finished = (s) => KINDS.every((k) => has(s.key, k))
  const left = () => STATIONS.filter((s) => !finished(s))

  function draw() {
    const rest = left(), next = rest[0]
    $('#count').textContent = `${STATIONS.length - rest.length}／${STATIONS.length} 站`
    $('#say').textContent = !next ? '六站都走完了！' : rest.length === STATIONS.length ? '上車吧！帶你看看六個主題' : `下一站，${next.name}`
    $('#sub').textContent = next ? '每站看一次一般遊戲和一次免費遊戲，全程不扣 G 幣。' : '想再看哪一站，隨時可以點進去。'
    $('#line').innerHTML = STATIONS.map((s, i) => `<li class="${finished(s) ? 'ok' : s === next ? 'next' : ''}"><button class="station" data-i="${i}">
      <img src="${s.art}" alt="" width="72" height="72"><span><b>${s.name}</b><small>${KINDS.map((k) => `<i class="${has(s.key, k) ? 'ok' : ''}">${has(s.key, k) ? '✓' : '○'} ${k === 'spin' ? '一般遊戲' : '免費遊戲'}</i>`).join('')}</small></span>
      <em>${finished(s) ? '再看' : s === next ? '出發' : '進站'}</em></button></li>`).join('')
    $('#line').querySelectorAll('[data-i]').forEach((b) => { b.onclick = () => open(STATIONS[b.dataset.i]) })
    const end = $('#end')
    end.hidden = !!next
    if (!next) end.innerHTML = '<h2>終點站：GD 夢幻島</h2><p>六個主題都認識了，到島上繼續旅程吧。</p><a class="go" href="index.html#travel">前往夢幻島</a>'
  }

  // ---------- 進站 ----------
  const dialog = $('#play')
  let now = null, frame = null

  function open(station) {
    now = station
    frame = document.createElement('iframe')
    frame.allow = 'autoplay'
    frame.title = station.name
    frame.src = `/slots/${station.key}/index.html`
    $('#frame').replaceChildren(frame)
    $('#stop').textContent = station.name
    $('#done').hidden = true
    steps()
    if (!dialog.open) {
      dialog.showModal()
      history.pushState({ tour: 1 }, '') // 手機返回手勢、遊戲裡的返回鈕都會回到路線圖
    }
  }
  function steps() {
    dialog.querySelectorAll('[data-k]').forEach((el) => el.classList.toggle('ok', has(now.key, el.dataset.k)))
    $('#todo').textContent = !has(now.key, 'spin') ? '按下方中間的大圓鈕，轉一次' : !has(now.key, 'free') ? '按右上 BUY FEATURE，免費看一次' : '這站看完了'
  }
  function close() {
    if (!dialog.open) return
    $('#frame').replaceChildren() // 移除遊戲，聲音一起停
    now = frame = null
    dialog.close()
    draw()
    const target = $('#line .next button') || $('#end .go')
    target.focus({ preventScroll: true })
    target.scrollIntoView({ block: 'center' })
  }
  const leave = () => history.back()
  addEventListener('popstate', close)
  dialog.oncancel = (e) => { e.preventDefault(); leave() }
  $('#leave').onclick = leave

  addEventListener('message', (e) => {
    const m = e.data
    if (!frame || e.source !== frame.contentWindow || !m || m.type !== 'gd-demo-round' || m.game !== now.key) return
    const before = finished(now)
    seen[now.key] = { ...seen[now.key], [m.bought ? 'free' : 'spin']: 1 }
    try { localStorage.setItem(STORE, JSON.stringify(seen)) } catch {}
    steps()
    if (before || !finished(now)) return
    const next = left()[0], box = $('#done')
    box.innerHTML = `<h2>${now.name}，看完了！</h2><button class="go">${next ? `下一站：${next.name}` : '抵達終點'}</button><button class="plain">留在這站</button>`
    box.hidden = false
    const [go, stay] = box.querySelectorAll('button')
    go.onclick = () => (next ? open(next) : leave())
    stay.onclick = () => { box.hidden = true }
    go.focus()
  })

  draw()
})()
