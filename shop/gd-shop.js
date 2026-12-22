/* GD 商城與D鑽商城（大廳）：只負責顯示，方案、獎池、機率、單曲、分享規則都由後台（GDBO）提供。
 * - GD 商城：方案改讀 GET /shop/products（登入：/me/shop/products，含首購倍數）；分 G幣、D鑽、Club抽卡三頁。
 *   G幣頁最上面是月卡（金卡、龍卡；GET /me/month-cards）：購買走一般訂單，生效中每天按「領取」（POST /me/month-cards/:type/claim），沒領作廢。
 *   點方案 → 選付款方式時建立訂單（POST /me/shop/orders）→ 付款。
 *   信用卡：按「前往付款」才向後端要付款表單（POST /me/shop/orders/:id/pay，藍新的時間戳有時效，不能提早產生）→ 導向藍新付款頁；
 *   付完款藍新通知後端入帳，玩家被導回大廳網址帶 ?payment=newebpay&result=…&order=…（見下方「從藍新導回」）。其他付款方式金流還沒接：DEV 用「確認付款（測試）」呼叫 /dev/shop/orders/:id/pay。
 * - Club抽卡（原 D鑽商城，商城第 3 分頁）：獎池、公開機率、保底進度、單抽／十連、結果（卡片用卡冊閃卡觀看器、單曲可試聽）、分享到家族。
 * - 家族聊天室的分享訊息：點開 → POST /me/shares/:id/open（看卡面或聽歌，符合條件領 G幣紅利）。
 * 需要 gd-api.js（window.GD_API）；gd-live.js 提供 window.GDRefresh（更新餘額）。
 */
(() => {
  'use strict';
  if (window.GDShop) return;
  const API = window.GD_API;
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const num = (n) => Number(n || 0).toLocaleString('en-US');
  const pct = (x) => (x * 100 >= 1 ? (x * 100).toFixed(2) : (x * 100).toFixed(3)) + '%';
  const IC = window.GDIcon;
  const logged = () => !!(API && API.isLoggedIn());
  const call = (path, opts) => API.call(path, opts);
  const refreshWallet = () => { try { window.GDRefresh && window.GDRefresh(); } catch (e) { /* ignore */ } };
  const toast = (m) => {
    let t = $('.gds-toast');
    if (!t) { t = document.createElement('div'); t.className = 'gds-toast'; document.body.append(t); }
    t.textContent = m; t.classList.add('show'); clearTimeout(toast.t); toast.t = setTimeout(() => t.classList.remove('show'), 2200);
  };
  const loadScript = (src) => new Promise((ok, no) => { const s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = no; document.head.append(s); });
  let cardMeta = null;
  async function cardViewer() {
    if (!window.GDCards) await loadScript('cards/gd-cards.js?v=20261219a');
    if (!cardMeta) cardMeta = (await call('/cards')).meta;
    return cardMeta;
  }
  /** 抽卡特效（GSAP＋shop/gd-draw-fx.js）：打開抽卡頁才載入；載入失敗就沒有特效，抽卡照常。 */
  let fxLoad = null;
  const drawFx = () => (fxLoad ||= loadScript('shop/vendor/gsap-3.15.1.min.js').then(() => loadScript('shop/gd-draw-fx.js?v=fx-mobile1'))
    .then(() => { window.GDDrawFx.use({ sfx }); return window.GDDrawFx; }).catch(() => { fxLoad = null; return null; }));
  async function showCard(card, group) { try { const meta = await cardViewer(); window.GDCards.preview(card, meta, group); } catch (e) { toast('卡片載入失敗'); } }

  const css = `
.payment-demo.is-card:after{display:none}
.pay-detail h3{color:#ffe1a2}
.pay-detail .shop-note{color:#4a3526}
.shop-balance>b:first-of-type{margin-left:auto}.shop-balance>b+b{color:#7ad8ff;margin-left:14px}
.gds-tabs{display:flex;gap:6px;margin:12px 16px 0}.shop-card:has([data-shop-page="methods"].active) .gds-tabs,.shop-card:has([data-shop-page="payment"].active) .gds-tabs{display:none}.gds-tabs button{flex:1;min-width:0;border:1px solid #4e578c;background:#111838;color:#aeb8e8;border-radius:999px;padding:8px 4px;font:inherit;font-weight:900;cursor:pointer;white-space:nowrap}
.gds-tabs button.on{background:linear-gradient(100deg,#783dff,#ff3d9e);color:#fff;border-color:#ff6ec7}
.credit-option .gds-badge{position:absolute;top:8px;right:8px;font-size:11px;font-weight:900;color:#4a2b00;background:linear-gradient(#ffe9a0,#ffb63c);border-radius:6px;padding:2px 6px}
.credit-option{position:relative}.gds-tabs .gd-ic{margin-right:4px}
#creditGrid{grid-template-columns:repeat(3,1fr)}
.credit-option.gds-tier{aspect-ratio:744/1039;padding:0;border:0;border-radius:12px;overflow:hidden;display:flex;flex-direction:column;justify-content:flex-end;text-align:center;background:var(--back) center/cover no-repeat;box-shadow:0 4px 12px #0007}
.gds-tier .gds-tier-info{display:grid;gap:1px;padding:16% 4px 8%;background:linear-gradient(#0000,#000a 30%,#000d)}
.gds-tier .gds-tier-info b{font-size:clamp(14px,3.9vw,22px);white-space:nowrap;line-height:1.15}.gds-tier .gds-old{display:block;margin:0;font-size:11px}
.gds-tier .gds-tier-info span{font-size:clamp(12px,3.3vw,16px);font-weight:900;color:#fff}.gds-tier small{color:#fffc;font-size:11px;letter-spacing:1px}.credit-option .gds-old{font-size:12px;color:#aeb8e8;text-decoration:line-through;margin-left:6px}
.gds-toast{position:fixed;left:50%;bottom:90px;transform:translate(-50%,20px);background:#000d;color:#fff;border:1px solid #fff3;padding:9px 16px;border-radius:99px;font-size:14px;opacity:0;transition:.25s;pointer-events:none;z-index:2147482500;max-width:86vw;text-align:center}
.gds-toast.show{opacity:1;transform:translate(-50%,0)}
.gds-pool{border:1px solid #ff70c8;border-radius:16px;padding:14px;background:linear-gradient(135deg,#2a1450,#14183a);color:#f8faff;margin-bottom:12px}
.gds-pool h3{margin:0 0 4px;font-size:18px}.gds-pool p{margin:2px 0;color:#c9cdee;font-size:13px}
.gds-dia{display:flex;align-items:center;justify-content:space-between;margin:0 0 10px;padding:10px 14px;border-radius:12px;background:#0d1430;border:1px solid #3f4879;color:#f8faff;font-weight:900}
.gds-dia b{color:#7ad8ff;font-size:18px}.gds-dia span:last-child{display:flex;gap:6px}.gds-ex{display:flex;flex-wrap:wrap;align-items:center;gap:8px;margin:-4px 0 10px;padding:10px 14px;border-radius:12px;background:#0d1430;border:1px solid #3f4879;color:#f8faff;font-weight:700}.gds-ex input{width:110px;padding:6px 8px;border-radius:8px;border:1px solid #3f4879;background:#060b20;color:#fff;font:inherit}.gds-ex button{border:0;border-radius:999px;padding:6px 12px;font:inherit;font-weight:900;background:linear-gradient(180deg,#7ad8ff,#3d8bff);color:#04112b;cursor:pointer}.gds-ex small{flex-basis:100%;color:#aab3d8;font-weight:500}.gds-ex[hidden]{display:none}
.gds-odds td img{width:22px;height:22px;object-fit:contain;vertical-align:middle;margin-right:4px}.gds-dia button{border:0;border-radius:999px;padding:6px 12px;font:inherit;font-weight:900;background:linear-gradient(180deg,#ffd166,#f4a51c);color:#4a2b00;cursor:pointer}
.gds-draw{display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-top:10px}.gds-draw button{border:0;border-radius:12px;padding:12px 6px;font:inherit;font-weight:900;font-size:16px;cursor:pointer;color:#fff;background:linear-gradient(100deg,#783dff,#ff3d9e)}
.gds-draw button small{display:block;font-size:12px;opacity:.9}.gds-draw button:disabled{opacity:.5}
.gds-pity{height:6px;border-radius:6px;background:#0005;overflow:hidden;margin:8px 0 2px}.gds-pity i{display:block;height:100%;background:linear-gradient(90deg,#fff6c8,#ffd36e)}
.gds-link{border:0;background:none;color:#ffd166;font:inherit;font-size:13px;text-decoration:underline;cursor:pointer;padding:4px 0}
.gds-odds{width:100%;border-collapse:collapse;font-size:12px;margin-top:6px}.gds-odds td{padding:5px 6px;border-bottom:1px solid #434b79;color:#dce2ff}.gds-odds td:last-child{text-align:right}
.gds-layer{position:fixed;inset:0;z-index:2147481000;background:#050817e6;display:flex;flex-direction:column;align-items:center;justify-content:safe center;padding:calc(16px + env(safe-area-inset-top,0px)) 16px calc(16px + env(safe-area-inset-bottom,0px));overflow:auto;color:#f8faff;font-family:inherit}
.gds-layer[hidden]{display:none}.gds-layer h3{margin:0 0 4px}.gds-layer .gds-sum{color:#ffd166;font-weight:900;margin-bottom:10px}
.gds-res{display:grid;grid-template-columns:repeat(auto-fill,minmax(96px,1fr));gap:12px 10px;width:min(100%,720px)}
.gds-mini{display:flex;flex-direction:column;align-items:center;gap:3px;text-align:center;min-width:0}
.gds-art{position:relative;width:100%;aspect-ratio:773/1024;padding:0;border:0;border-radius:8px;overflow:hidden;background:#1c0638;cursor:pointer;box-shadow:0 6px 14px #0008,0 0 0 1.5px #ffffff55}
.gds-art>canvas,.gds-art>img{width:100%;height:100%;display:block;object-fit:cover}
.gds-art::after{content:"";position:absolute;inset:0;pointer-events:none;background:linear-gradient(115deg,transparent 35%,#fff8 48%,#7ad8ff66 52%,transparent 65%);background-size:300% 100%;mix-blend-mode:overlay;animation:gds-sweep 3.2s ease-in-out infinite}
.gds-mini.rare .gds-art{overflow:visible;border:3px solid #0000;background:linear-gradient(#1c0638,#1c0638) padding-box,var(--rf) border-box;box-shadow:0 0 14px var(--rc);animation:gds-glow 1.6s ease-in-out infinite alternate}.gds-mini.rare .gds-art>canvas,.gds-mini.rare .gds-art>img{border-radius:5px}
@keyframes gds-sweep{from{background-position:120% 0}to{background-position:-120% 0}}@keyframes gds-glow{to{box-shadow:0 0 28px var(--rc)}}
.gds-mini .gds-tags{position:absolute;top:4px;right:4px;display:flex;gap:3px;z-index:2}.gds-mini em{font-style:normal;font-size:10px;font-weight:900;padding:1px 5px;border-radius:5px;background:#2fe39a;color:#033}.gds-mini em.pity{background:#ff6ec7;color:#fff}
.gds-mini b{font-size:12px;max-width:100%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.gds-mini small{font-size:11px;color:#ffd166}
.gds-mini .gds-sh{border:1px solid #5d66a0;background:#222b57;color:#ffd166;border-radius:8px;padding:3px 10px;font:inherit;font-size:11px;cursor:pointer}
.gds-mini.playing .gdc-disc{animation-duration:1.4s}
.gds-intro{position:relative;width:min(80vw,320px);aspect-ratio:1;display:grid;place-items:center;margin:auto}
.gds-charge{width:42%;aspect-ratio:744/1039;background:url(shop/card-backs/card_back_vermilion.svg) center/100% 100% no-repeat;border-radius:10px;}
.gds-cell{animation:gds-in .4s cubic-bezier(.3,1.35,.5,1) both}.gds-cell.rare{animation-duration:.55s}
@media (prefers-reduced-motion:reduce){.gds-cell,.gds-art::after,.gds-mini.rare .gds-art{animation:none;transition:none}}
@keyframes gds-in{from{opacity:0;transform:translateY(-34px) scale(1.06)}to{opacity:1;transform:none}}
.gds-close{margin-top:14px;border:0;border-radius:999px;padding:10px 26px;font:inherit;font-weight:900;background:linear-gradient(180deg,#ffd166,#f4a51c);color:#4a2b00;cursor:pointer}
.msg.share{display:block;text-align:left;cursor:pointer;border:1px solid #ff70c8;background:linear-gradient(135deg,#2a1450,#14183a);color:#f8faff;border-radius:12px;padding:8px 10px;margin:6px 0;font:inherit;width:100%}
.msg.share small{display:block;color:#aeb8e8}.msg.share em{font-style:normal;color:#ffd166;font-weight:900}
.gds-ftd{position:fixed;z-index:24;right:max(10px,calc(50% - 260px));bottom:calc(var(--bottom,64px) + env(safe-area-inset-bottom) + 62px);display:flex;flex-direction:column;align-items:center;gap:1px;min-width:74px;padding:7px 9px 6px;border:2px solid #ffe08a;border-radius:16px;background:linear-gradient(160deg,#ff5a3c,#c3121f 60%,#7d0a1d);color:#fff;font:inherit;line-height:1.1;cursor:pointer;box-shadow:0 6px 16px #5a000077,0 0 0 3px #ff9e2244;animation:gds-ftd 2.4s ease-in-out infinite}
.gds-ftd[hidden]{display:none}
.gds-mc{grid-column:1/-1;display:grid;grid-template-columns:1fr 1fr;gap:10px;margin-bottom:4px}
.gds-mc-card{position:relative;display:flex;flex-direction:column;gap:4px;padding:12px 11px 11px;border-radius:14px;color:#fff;overflow:hidden;box-shadow:0 4px 12px #0007}
.gds-mc-card.gold{background:linear-gradient(150deg,#7a4b00,#c98a12 45%,#5a3300);border:2px solid #ffd76a}
.gds-mc-card.dragon{background:linear-gradient(150deg,#4a0710,#b3122a 45%,#2c0410);border:2px solid #ff8a5c}
.gds-mc-card::after{content:"";position:absolute;inset:0;pointer-events:none;background:linear-gradient(115deg,transparent 35%,#fff3 48%,transparent 62%);background-size:300% 100%;animation:gds-sweep 4s ease-in-out infinite}
.gds-mc-card h4{margin:0;display:flex;align-items:center;justify-content:space-between;font-size:18px;text-shadow:0 2px 0 #0006}
.gds-mc-card h4 em{font-style:normal;font-size:11px;font-weight:900;color:#4a2b00;background:linear-gradient(#ffe9a0,#ffb63c);border-radius:6px;padding:2px 6px}
.gds-mc-total{font-size:13px;color:#fff3c4}.gds-mc-total b{font-size:19px;color:#fff;display:block;line-height:1.1}
.gds-mc-card ul{margin:2px 0;padding:0;list-style:none;font-size:12px;line-height:1.55;color:#ffeccc}.gds-mc-card li b{color:#fff}
.gds-mc-st{font-size:12px;font-weight:900;color:#ffe9a8;min-height:16px}.gds-mc-st.on{color:#7dffc4}
.gds-mc-card button{position:relative;z-index:1;border:0;border-radius:10px;padding:8px 4px;font:inherit;font-weight:900;font-size:14px;cursor:pointer;color:#4a2b00;background:linear-gradient(180deg,#fff1a8,#ffbf3c);box-shadow:0 3px 0 #9a5a00}
.gds-mc-card button.claim{color:#fff;background:linear-gradient(180deg,#3ee89c,#0f9d63);box-shadow:0 3px 0 #06603b;animation:gds-ftd 1.6s ease-in-out infinite}
.gds-mc-card button:disabled{opacity:.55;animation:none;cursor:default}
.gds-mc-card .renew{white-space:nowrap;background:#0005;color:#ffe9a8;box-shadow:none;border:1px solid #ffe9a866;font-size:12px;padding:5px 4px}
@media (max-width:420px){.gds-tabs button{font-size:14px;padding-left:2px;padding-right:2px}.gds-tabs .gd-ic{margin-right:2px}}
.gds-mc-note{grid-column:1/-1;margin:0;font-size:11px;line-height:1.5;color:#aeb8e8}.gds-mc-note b{color:#ffd166}
@media (prefers-reduced-motion:reduce){.gds-mc-card::after,.gds-mc-card button.claim{animation:none}}
.gds-ftd small{font-size:11px;font-weight:800;color:#ffe9a8}.gds-ftd b{font-size:17px;font-weight:900;color:#fff3b0;text-shadow:0 2px 0 #7a0010}.gds-ftd time{font-size:11px;font-variant-numeric:tabular-nums;background:#0006;border-radius:999px;padding:1px 7px;margin-top:2px}
@keyframes gds-ftd{0%,100%{transform:translateY(0)}50%{transform:translateY(-4px)}}
@media (prefers-reduced-motion:reduce){.gds-ftd{animation:none}}
.gds-ftd-tag{display:block;margin-top:4px;font-size:12px;font-weight:800;color:#ffd166}`;
  const style = document.createElement('style'); style.textContent = css; document.head.append(style);

  // ---------- GD 商城 ----------
  let products = [], kind = 'DIAMOND', selected = null, order = null;
  /** 方案卡背：D鑽依價格由高到低套用 6 種（最貴＝紫卡，超過 6 檔的便宜方案都用朱紅卡）；G幣依售價分 3 種。 */
  const D_TIERS = [['purple', '紫卡'], ['platinum', '鉑金卡'], ['gold', '金卡'], ['silver', '銀卡'], ['black', '黑卡'], ['vermilion', '朱紅卡']];
  const tierOf = (p, rankFromTop) => p.kind === 'DIAMOND' ? D_TIERS[Math.min(rankFromTop, D_TIERS.length - 1)]
    : p.priceNtd <= 500 ? ['bronze', '青銅卡'] : p.priceNtd <= 2000 ? ['aqua', '水藍卡'] : ['navy', '墨藍卡'];
  const grid = $('#creditGrid');
  const plansPage = $('[data-shop-page="plans"]');
  const tabs = document.createElement('div'); tabs.className = 'gds-tabs';
  // 商城三個分頁：G幣方案、D鑽方案、Club抽卡（原 D鑽商城；原本在禮物頁）
  tabs.innerHTML = `<button type="button" data-kind="GCOIN">${IC('G')}G幣</button><button type="button" data-kind="DIAMOND">${IC('D')}D鑽</button><button type="button" data-kind="GACHA">${IC('D')}Club抽卡</button>`;
  let shopView = 'plans';
  if (plansPage && grid) {
    plansPage.parentNode.insertBefore(tabs, plansPage);
    const title = $('.shop-section-title', plansPage); if (title) title.remove();
  }
  tabs.addEventListener('click', (e) => {
    const b = e.target.closest('[data-kind]');
    if (!b) return;
    if (b.dataset.kind === 'GACHA') { showGacha(); return; }
    kind = b.dataset.kind; shopView = 'plans';
    window.showShop && window.showShop('plans');
    renderProducts();
  });
  const unit = (k) => (k === 'DIAMOND' ? 'D鑽' : 'G幣');
  function renderProducts() {
    $$('button', tabs).forEach((b) => b.classList.toggle('on', b.dataset.kind === (shopView === 'gacha' ? 'GACHA' : kind)));
    if (!grid) return;
    const list = products.filter((p) => p.kind === kind && !p.cardType);
    list.sort((a, b) => a.priceNtd - b.priceNtd);
    grid.innerHTML = (kind === 'GCOIN' ? monthCardsHtml() : '') + (list.length ? list.map((p, i) => {
      const badge = p.badge && p.firstAvailable !== false ? `<em class="gds-badge">${esc(p.badge)}</em>` : '';
      const amount = `${IC(kind === 'DIAMOND' ? 'D' : 'G')}${num(p.credit)}${p.credit !== p.amount + p.bonus ? `<span class="gds-old">${num(p.amount + p.bonus)}</span>` : ''}`;
      // 雙幣 B 方案：D鑽只有新手（註冊 14 天內）與任務解鎖的限時方案
      const left = p.offerEndsAt ? Date.parse(p.offerEndsAt) - Date.now() : 0;
      const ends = left > 0 ? (left > 86400000 ? `剩 ${Math.ceil(left / 86400000)} 天` : `剩 ${Math.max(1, Math.ceil(left / 3600000))} 小時`) : '';
      const tag = p.access === 'NEWBIE' ? `新手限定・${ends}` : p.access === 'UNLOCK' ? `任務解鎖・${ends}` : '';
      const price = `NT$ ${num(p.priceNtd)}${p.soldOut ? '・已達限購' : ''}${tag ? `<br><small>${tag}</small>` : ''}`;
      const [back, tier] = tierOf(p, list.length - 1 - i);
      return `<button class="credit-option gds-tier" data-product="${p.id}" style="--back:url(shop/card-backs/card_back_${back}.svg)"${p.soldOut ? ' disabled' : ''}>${badge}<span class="gds-tier-info"><small>${tier}</small><b>${amount}</b><span>${price}</span></span></button>`;
    }).join('')
      : `<p class="shop-note">${kind === 'DIAMOND' ? '目前沒有可購買的 D 鑽方案。' : '目前沒有上架的方案'}</p>`);
    $$('[data-mc-claim]', grid).forEach((b) => b.onclick = () => claimMonthCard(b));
    $$('[data-mc-dia]', grid).forEach((b) => b.onclick = () => buyCardWithDiamonds(b));
    $$('[data-product]', grid).forEach((b) => b.onclick = () => {
      selected = products.find((p) => String(p.id) === b.dataset.product); order = null;
      if (!selected) return;
      $('#selectedCredit').textContent = num(selected.credit);
      const u = $('#selectedCredit')?.nextElementSibling; if (u) u.textContent = unit(selected.kind);
      $('#paymentAmount').textContent = num(selected.priceNtd);
      window.showShop && window.showShop('methods');
    });
  }
  async function loadProducts() {
    try {
      const r = await call(logged() ? '/me/shop/products' : '/shop/products');
      products = r.products || [];
      renderProducts();
    } catch (e) { /* 留著原本畫面 */ }
    loadMonthCards();
  }

  // ---------- 月卡（金卡、龍卡）：G幣頁最上面 ----------
  let monthCards = null; // { cards, giftLocked }；未登入時用公開方案組出來
  function monthCardsHtml() {
    const list = monthCards ? monthCards.cards : products.filter((p) => p.cardType).map((p) => ({
      type: p.cardType, productId: p.id, name: p.name, badge: p.badge, priceNtd: p.priceNtd, instant: p.amount, daily: p.cardDaily, days: p.cardDays,
      total: p.amount + p.cardDaily * p.cardDays, active: false, daysLeft: 0, claimedToday: false,
    }));
    if (!list.length) return '';
    const cls = (t) => (t === 'GOLD' ? 'gold' : 'dragon');
    const card = (c) => {
      const buy = `<button type="button" data-product="${c.productId}"${c.active ? ' class="renew"' : ''}>${c.active ? `續購 NT$${num(c.priceNtd)}` : `NT$ ${num(c.priceNtd)} 購買`}</button>`
        + (monthCards ? `<button type="button" class="renew" data-mc-dia="${c.productId}" data-dia="${c.priceNtd * 10}">${IC('D')}${num(c.priceNtd * 10)} 購買</button>` : '');
      const claim = c.active ? `<button type="button" class="claim" data-mc-claim="${esc(c.type)}"${c.claimedToday ? ' disabled' : ''}>${c.claimedToday ? '今日已領' : `領取 ${num(c.daily)}`}</button>` : '';
      return `<div class="gds-mc-card ${cls(c.type)}"><h4>${esc(c.name)}<em>${esc(c.badge || '月卡')}</em></h4>
        <div class="gds-mc-total">${c.days} 天共可得<b>${IC('G')}${num(c.total)}</b></div>
        <ul><li>立即獲得 <b>${num(c.instant)}</b></li><li>每天登入領 <b>${num(c.daily)}</b></li></ul>
        <div class="gds-mc-st${c.active ? ' on' : ''}">${c.active ? `生效中・剩 ${c.daysLeft} 天` : '每天要登入領，沒領作廢'}</div>${claim}${buy}</div>`;
    };
    return `<div class="gds-mc">${list.map(card).join('')}<p class="gds-mc-note">同一種月卡只有一張生效，再買延長天數。也可以用 D鑽購買（台幣價 × 10 顆）。G幣只能玩、不能送；玩家之間只流通 D鑽與卡片。</p></div>`;
  }
  async function loadMonthCards() {
    if (!logged()) { monthCards = null; return; }
    try { monthCards = await call('/me/month-cards'); } catch (e) { return; }
    if (kind === 'GCOIN' && shopView === 'plans') renderProducts();
    return monthCards;
  }
  /** 用 D鑽買月卡（不算儲值）。 */
  async function buyCardWithDiamonds(b) {
    if (!logged()) return toast('請先登入');
    if (!confirm(`用 ${num(b.dataset.dia)} D鑽購買這張月卡？`)) return;
    b.disabled = true;
    try {
      const r = await call('/me/month-cards/buy-with-diamonds', { method: 'POST', body: { productId: Number(b.dataset.mcDia) }, idempotent: true });
      toast(`購買成功 +${num(r.coins)} G幣，剩 ${num(r.diamondBalance)} D鑽`);
      refreshWallet();
    } catch (e) {
      toast(e.code === 'ERR_INSUFFICIENT_DIAMONDS' ? 'D鑽不足' : e.message);
      b.disabled = false;
    }
    loadMonthCards();
  }
  async function claimMonthCard(b) {
    if (!logged()) return toast('請先登入');
    b.disabled = true;
    try {
      const r = await call(`/me/month-cards/${encodeURIComponent(b.dataset.mcClaim)}/claim`, { method: 'POST' });
      toast(`領取成功 +${num(r.coins)} G幣`);
      refreshWallet();
    } catch (e) {
      toast(e.code === 'ERR_MONTH_CARD_CLAIMED' ? '今天已經領過了' : e.code === 'ERR_MONTH_CARD_NOT_ACTIVE' ? '月卡已到期' : e.message);
    }
    loadMonthCards();
  }
  // 登入後提醒：有生效中的月卡今天還沒領
  {
    let tries = 0;
    const wait = async () => {
      if (!logged()) { if (++tries < 40) setTimeout(wait, 500); return; }
      const st = await loadMonthCards();
      const todo = st && st.cards.filter((c) => c.active && !c.claimedToday);
      if (todo && todo.length) toast(`${todo.map((c) => c.name).join('、')}今天的 G幣還沒領，到商城 G幣頁領取`);
    };
    wait();
  }
  const openShopBtn = $('#openShop');
  if (openShopBtn) openShopBtn.addEventListener('click', () => { kind = 'DIAMOND'; shopView = 'plans'; loadProducts(); });
  // 從遊戲「餘額不足 → 前往儲值」回來：網址帶 ?shop=gcoin（或 diamond）就直接打開商城的那一頁
  {
    const q = new URLSearchParams(location.search);
    const want = q.get('shop');
    if (want && openShopBtn) {
      q.delete('shop');
      history.replaceState(null, '', location.pathname + (q.toString() ? `?${q}` : '') + location.hash);
      const open = () => { openShopBtn.click(); kind = want === 'diamond' ? 'DIAMOND' : 'GCOIN'; renderProducts(); loadProducts(); };
      // 等登入狀態載好（未登入時商城鈕會先跳登入）
      let tries = 0;
      const wait = () => (logged() || ++tries > 20 ? open() : setTimeout(wait, 150));
      if (document.readyState === 'complete') wait(); else addEventListener('load', wait, { once: true });
    }
  }
  // 從藍新導回：網址帶 ?payment=newebpay&result=success|fail|unknown&order=<訂單編號>。畫面結果只供參考，入帳以後端訂單狀態為準（藍新通知後端可能晚幾秒）。
  {
    const q = new URLSearchParams(location.search);
    if (q.get('payment') === 'newebpay') {
      const orderId = q.get('order'), result = q.get('result');
      ['payment', 'result', 'order'].forEach((k) => q.delete(k));
      history.replaceState(null, '', location.pathname + (q.toString() ? `?${q}` : '') + location.hash);
      const finish = async () => {
        if (!orderId) return toast(result === 'fail' ? '付款未完成' : '請到商城確認付款結果');
        for (let i = 0; i < 8; i++) {
          try {
            const o = await call(`/me/shop/orders/${encodeURIComponent(orderId)}`);
            if (o.status === 'PAID') { refreshWallet(); return toast(`付款成功 +${num(o.credit)} ${o.kind === 'DIAMOND' ? 'D鑽' : 'G幣'}`); }
          } catch (e) { break; }
          await new Promise((r) => setTimeout(r, 1500));
        }
        toast(result === 'fail' ? '付款未完成，若已扣款請聯絡客服' : '付款處理中，入帳後餘額會自動更新');
      };
      let tries = 0;
      const wait = () => (logged() ? finish() : ++tries < 20 ? setTimeout(wait, 150) : null);
      if (document.readyState === 'complete') wait(); else addEventListener('load', wait, { once: true });
    }
  }
  const payButton = $('.payment-demo');
  /** 目前選的付款方式是不是信用卡（藍新）：是 → 導向藍新付款頁；不是 → 還沒接金流，DEV 用模擬付款。 */
  let payViaCard = false;
  const payLabel = () => (payViaCard ? '前往付款（藍新金流）' : '確認付款（測試）');
  const payNote = $('.pay-detail .shop-note');
  const syncPayUi = () => {
    if (payButton) { payButton.textContent = payLabel(); payButton.classList.toggle('is-card', payViaCard); } // 信用卡走真的金流：隱藏按鈕下方「（研究模式，不會付款）」
    if (payNote) payNote.textContent = payViaCard
      ? '信用卡將導向藍新金流的付款頁完成付款，本站不會收集卡號。付款成功後會自動回到大廳並入帳。'
      : '金流尚未串接：DEV 按「確認付款（測試）」即視為付款成功並入帳，不會收集卡號、帳密或任何付款資料。';
  };
  syncPayUi();
  // 從藍新按瀏覽器「上一頁」回來（頁面由快取還原）：按鈕恢復可按，才能重新付款
  addEventListener('pageshow', (e) => { if (e.persisted && payButton && payViaCard && order) { payButton.disabled = false; payButton.textContent = payLabel(); } });
  /** 把後端給的付款欄位組成表單 POST 到藍新（payment.url）；離開本頁。 */
  const goNewebpay = (payment) => {
    const f = document.createElement('form');
    f.method = 'POST'; f.action = payment.url; f.style.display = 'none';
    Object.entries(payment.fields).forEach(([k, v]) => { const i = document.createElement('input'); i.type = 'hidden'; i.name = k; i.value = v; f.append(i); });
    document.body.append(f);
    f.submit();
  };
  const payErrorText = (e) => {
    const money = (n) => 'NT$ ' + num(n);
    if (e.code === 'ERR_DEPOSIT_LIMIT') {
      const { limit, max } = e.detail || {};
      const m = { NEW_ACCOUNT_SINGLE: `新帳號單筆上限 ${money(max)}`, NEW_ACCOUNT_DAILY: `新帳號每日儲值上限 ${money(max)}`, SINGLE: `單筆儲值上限 ${money(max)}`,
        DAILY: `今日儲值已達上限 ${money(max)}`, MONTHLY: `近 30 天儲值已達上限 ${money(max)}`, RATE: '短時間內嘗試次數過多，請稍後再試' };
      return (m[limit] || '已達儲值上限') + '，如需協助請聯絡客服';
    }
    if (e.code === 'ERR_MEMBER_FROZEN') return '帳號目前無法儲值，請聯絡客服';
    if (e.code === 'ERR_ORDER_EXPIRED') return '訂單已逾時，請重新選擇付款方式';
    if (e.code === 'ERR_ORDER_NOT_PENDING') return '這筆訂單已處理，請重新選擇方案';
    if (e.code === 'ERR_PAYMENT_UNAVAILABLE' || e.code === 'ERR_NOT_FOUND') return '金流尚未開放，請稍後再試';
    return e.message;
  };
  // 選付款方式時建立真的訂單
  $$('[data-method]').forEach((b) => b.addEventListener('click', async () => {
    const rows = $$('.pay-detail .pay-row b');
    $('.pay-result')?.remove();
    order = null;
    payViaCard = (b.querySelector('b')?.textContent || '').trim() === '信用卡';
    if (rows[1]) rows[1].textContent = '—';
    if (rows[2]) { rows[2].textContent = '等待付款'; rows[2].style.color = ''; }
    syncPayUi();
    if (payButton) payButton.disabled = true;
    if (!selected) { window.showShop && window.showShop('plans'); return; }
    if (!logged()) { toast('請先登入'); window.showShop && window.showShop('plans'); return; }
    try {
      order = selected.ftdPopupId
        ? await call('/me/shop/first-offer/orders', { method: 'POST', body: { popupId: selected.ftdPopupId } })
        : await call('/me/shop/orders', { method: 'POST', body: { productId: selected.id } });
      if (rows[1]) rows[1].textContent = order.id.slice(0, 8).toUpperCase();
      if (rows[0]) rows[0].textContent = 'NT$ ' + num(order.priceNtd);
      if (payButton) payButton.disabled = false;
    } catch (e) {
      if (e.code === 'ERR_FIRST_DEPOSIT_UNAVAILABLE') { toast('首儲優惠已結束'); loadFirstOffer(); window.showShop && window.showShop('plans'); return; }
      toast(e.code === 'ERR_PRODUCT_LIMIT' ? '這個方案已達購買上限' : e.message);
    }
  }));
  if (payButton) payButton.onclick = async () => {
    if (!logged()) return toast('請先登入');
    if (!order) return toast('請重新選擇付款方式');
    payButton.disabled = true; payButton.textContent = '處理中…';
    try {
      if (payViaCard) {
        // 藍新付款表單的時間戳有時效：按下去才向後端要，馬上送出
        const { payment } = await call(`/me/shop/orders/${order.id}/pay`, { method: 'POST', body: { method: 'CREDIT' } });
        payButton.textContent = '前往藍新金流…';
        goNewebpay(payment);
        return;
      }
      const r = await call(`/dev/shop/orders/${order.id}/pay`, { method: 'POST' });
      const ftdPaid = !!(selected && selected.ftdPopupId);
      // 任何一筆儲值完成，首儲優惠就消失
      firstOffer = null; renderFirstOffer();
      const rows = $$('.pay-detail .pay-row b');
      if (rows[2]) { rows[2].textContent = '付款成功 ✓'; rows[2].style.color = '#2fe39a'; }
      payButton.textContent = '已完成付款';
      refreshWallet();
      const boughtCard = selected && selected.cardType;
      if (boughtCard) loadMonthCards();
      $('.pay-result')?.remove();
      $('.pay-detail').insertAdjacentHTML('beforeend', `<div class="pay-result"><b>購買成功 +${num(r.credit)} ${r.kind === 'DIAMOND' ? 'D鑽' : 'G幣'}</b><small>${boughtCard ? `${esc(selected.name)}已生效，記得每天登入領取` : ftdPaid ? '首儲優惠已套用' : r.firstPurchase ? '首購加倍已套用' : ''}</small><div><button type="button" data-pay-again>再買一筆</button>${r.kind === 'DIAMOND' ? '<button type="button" class="ghost" data-go-gacha>前往Club抽卡</button>' : ''}</div></div>`);
      $('[data-pay-again]').onclick = () => { $('.pay-result')?.remove(); loadProducts(); window.showShop && window.showShop('plans'); };
      const go = $('[data-go-gacha]'); if (go) go.onclick = () => { $('.pay-result')?.remove(); showGacha(); };
      order = null;
    } catch (e) {
      toast(payErrorText(e));
      payButton.disabled = false; payButton.textContent = payLabel();
    }
  };

  // ---------- 首儲優惠（GDBO 商城訂單彈窗 FIRST_DEPOSIT）：還沒儲值過的會員，大廳右下常駐入口＋倒數 ----------
  let firstOffer = null, ftdChecked = false, ftdTimer = 0;
  const ftdBtn = document.createElement('button');
  ftdBtn.type = 'button'; ftdBtn.className = 'gds-ftd'; ftdBtn.hidden = true;
  document.body.append(ftdBtn);
  const left = (iso) => {
    const ms = Date.parse(iso) - Date.now();
    if (ms <= 0) return '';
    const d = Math.floor(ms / 86_400_000), h = Math.floor((ms % 86_400_000) / 3_600_000), m = Math.floor((ms % 3_600_000) / 60_000), s = Math.floor((ms % 60_000) / 1000);
    const two = (n) => String(n).padStart(2, '0');
    return d ? `${d}天 ${two(h)}:${two(m)}` : `${two(h)}:${two(m)}:${two(s)}`;
  };
  function renderFirstOffer() {
    clearInterval(ftdTimer);
    const o = firstOffer;
    if (!o || (o.expiresAt && !left(o.expiresAt))) { ftdBtn.hidden = true; return; }
    const head = o.bonusPct ? `+${o.bonusPct}%` : 'NT$' + num(o.priceNtd);
    const tick = () => {
      if (o.expiresAt && !left(o.expiresAt)) { firstOffer = null; ftdBtn.hidden = true; clearInterval(ftdTimer); return; }
      ftdBtn.innerHTML = `<small>${esc(o.title || '首儲優惠')}</small><b>${head}</b>${o.expiresAt ? `<time>${left(o.expiresAt)}</time>` : '<time>限首次儲值</time>'}`;
    };
    // 大廳右下的首儲方塊入口已移除（營運決定）；優惠仍在商城內
    ftdBtn.hidden = true;
  }
  async function loadFirstOffer() {
    if (!logged()) { firstOffer = null; renderFirstOffer(); return; }
    ftdChecked = true;
    try { firstOffer = (await call('/me/shop/first-offer')).offer || null; } catch (e) { firstOffer = null; }
    renderFirstOffer();
  }
  const dropFtdTag = () => { const t = $('.gds-ftd-tag'); if (t) t.parentNode.removeChild(t); };
  ftdBtn.onclick = () => {
    const o = firstOffer;
    if (!o || !openShopBtn) return;
    openShopBtn.click();
    selected = { id: o.productId, kind: o.kind, priceNtd: o.priceNtd, credit: o.credit, ftdPopupId: o.popupId };
    order = null;
    kind = o.kind; renderProducts();
    $('#selectedCredit').textContent = num(o.credit);
    const u = $('#selectedCredit')?.nextElementSibling; if (u) u.textContent = unit(o.kind);
    $('#paymentAmount').textContent = num(o.priceNtd);
    const box = $('#selectedCredit')?.parentElement;
    if (box) {
      dropFtdTag();
      box.insertAdjacentHTML('beforeend', `<small class="gds-ftd-tag">${esc(o.title || '首儲優惠')}：NT$${num(o.priceNtd)} 原本 ${num(o.baseCredit)}，多送 ${o.bonusPct}%</small>`);
    }
    window.showShop && window.showShop('methods');
  };
  // 一般方案的「選擇方案」不顯示首儲字樣
  if (grid) grid.addEventListener('click', dropFtdTag, true);
  // 登入後第一次檢查；有優惠時每分鐘重查一次（在別處儲值完就消失）
  setInterval(() => { if (logged() && (!ftdChecked || firstOffer)) loadFirstOffer(); }, 60_000);
  { let tries = 0; const wait = () => (logged() ? loadFirstOffer() : ++tries < 40 && setTimeout(wait, 500)); wait(); }
  addEventListener('visibilitychange', () => { if (!document.hidden && logged()) loadFirstOffer(); });

  // ---------- Club抽卡（原 D鑽商城） ----------
  const gPage = $('[data-shop-page="gacha"]');
  /** 商城切到「Club抽卡」分頁（不顯示上一頁按鈕）。 */
  function showGacha() {
    shopView = 'gacha'; drawFx();
    window.showShop && window.showShop('gacha');
    $('.shop-back')?.classList.remove('show');
    $$('button', tabs).forEach((b) => b.classList.toggle('on', b.dataset.kind === 'GACHA'));
    loadGacha();
  }
  let pools = [], diamonds = 0, bound = 0, busy = false, currency = null;
  async function loadGacha() {
    if (!gPage) return;
    try {
      const r = await call(logged() ? '/me/gacha/pools' : '/gacha/pools');
      pools = r.pools || []; diamonds = r.diamonds || 0; bound = r.boundDiamonds || 0;
    } catch (e) { pools = []; }
    if (!currency) currency = await call('/currency').catch(() => null);
    renderGacha();
  }
  function renderGacha() {
    if (!gPage) return;
    const cur = currency;
    gPage.innerHTML = `<div class="gds-dia"><span>我的D鑽 <b>${IC('D')} ${num(diamonds)}</b>${bound ? `<small style="display:block;font-size:11px;opacity:.8">含綁定 ${num(bound)}（只能抽卡）</small>` : ''}</span><span>${cur && logged() ? '<button type="button" data-ex-dia>換G幣</button>' : ''}<button type="button" data-buy-dia>購買D鑽</button></span></div>` +
      (cur && logged() ? `<div class="gds-ex" data-ex-box hidden>${IC('D')}<input type="number" inputmode="numeric" min="${cur.exchangeMin}" step="1" placeholder="至少 ${num(cur.exchangeMin)}" data-ex-n><span>= ${IC('G')} <b data-ex-g>0</b></span><button type="button" data-ex-go>確認兌換</button><small>1 D鑽 = ${num(cur.coinsPerDiamond)} G幣，換成 G幣後不能再換回 D鑽。</small></div>` : '') +
      (pools.length ? pools.map((p) => {
        const left = p.pityCount ? Math.max(0, p.pityCount - p.pitySince) : 0;
        const lock = p.access && p.access !== 'OPEN' ? (p.locked ? `<p style="color:#ffb4b4">🔒 ${p.access === 'FAMILY' ? '上週家族戰前幾名家族的成員才能抽' : '上週個人排行前幾名才能抽'}（到「排行」查看）</p>` : `<p style="color:#ffd166">👑 專屬資格到 ${new Date(p.passUntil).toLocaleString('zh-TW', { month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' })}・稀有卡機率更高</p>`) : '';
        return `<div class="gds-pool"><h3>${esc(p.name)}</h3>${lock}
          <p>每抽必得卡片、符號卡（直接充能）或魔曲單曲（附充能券）${p.coinPerDiamond ? `，另送 ${num(p.priceSingle * p.coinPerDiamond)} G幣` : ''}${p.dupSongCoins ? `；重複單曲改送 ${num(p.dupSongCoins)} G幣` : ''}</p>
          ${p.pityCount ? `<p>保底：${p.pityCount} 抽內必出 ${esc(p.pityRarity)} 以上卡片（還差 ${left} 抽）</p><div class="gds-pity"><i style="width:${Math.min(100, (p.pitySince / p.pityCount) * 100)}%"></i></div>` : ''}
          <div class="gds-draw"${p.locked ? ' style="opacity:.45;pointer-events:none"' : ''}><button type="button" data-draw="${p.id}" data-n="1"${p.locked ? ' disabled' : ''}>單抽<small>${IC('D')} ${num(p.priceSingle)}</small></button><button type="button" data-draw="${p.id}" data-n="10"${p.locked ? ' disabled' : ''}>十連<small>${IC('D')} ${num(p.priceTen)}</small></button></div>
          <button type="button" class="gds-link" data-odds="${p.id}">查看機率</button><small style="display:block;line-height:1.6;opacity:.8">此為機會中獎商品，消費者購買或參與活動不代表即可獲得特定商品。</small><div class="gds-odds-box" data-odds-box="${p.id}" hidden></div></div>`;
      }).join('') : '<div class="gift-blank"><div><strong>Club抽卡</strong><p>獎池準備中，敬請期待。</p></div></div>') +
      '<button type="button" class="gds-link" data-history>我的抽獎紀錄</button><div data-history-box hidden></div>';
    const exBtn = $('[data-ex-dia]', gPage);
    if (exBtn) {
      const box = $('[data-ex-box]', gPage), n = $('[data-ex-n]', gPage), g = $('[data-ex-g]', gPage);
      exBtn.onclick = () => { box.hidden = !box.hidden; if (!box.hidden) n.focus(); };
      n.oninput = () => { g.textContent = num(Math.max(0, Math.floor(Number(n.value) || 0)) * cur.coinsPerDiamond); };
      const go = $('[data-ex-go]', gPage);
      go.onclick = async () => {
        const d = Math.floor(Number(n.value) || 0);
        if (d < cur.exchangeMin) return toast(`每次至少 ${num(cur.exchangeMin)} D鑽`);
        if (d > diamonds - bound) return toast(bound ? '可兌換的D鑽不足（綁定D鑽只能抽卡）' : 'D鑽不足');
        go.disabled = true;
        try {
          const r = await call('/me/diamonds/exchange', { method: 'POST', body: { diamonds: d }, idempotent: true });
          diamonds = r.diamonds + bound; renderGacha(); refreshWallet();
          toast(`已兌換 ${num(r.coins)} G幣`);
        } catch (err) { toast(err.message); go.disabled = false; }
      };
    }
    $('[data-buy-dia]', gPage).onclick = () => { kind = 'DIAMOND'; shopView = 'plans'; window.showShop && window.showShop('plans'); renderProducts(); loadProducts(); };
    $$('[data-draw]', gPage).forEach((b) => b.onclick = () => doDraw(Number(b.dataset.draw), Number(b.dataset.n)));
    $$('[data-odds]', gPage).forEach((b) => b.onclick = () => {
      const p = pools.find((x) => String(x.id) === b.dataset.odds), box = $(`[data-odds-box="${b.dataset.odds}"]`, gPage);
      box.hidden = !box.hidden;
      if (!box.hidden) box.innerHTML = `<table class="gds-odds">${p.odds.rarities.map((r) => `<tr><td>卡片 ${esc(r.rarity)} ${esc(r.name)}（${r.cards} 張，每張 ${pct(r.perCard)}）</td><td>${pct(r.rate)}</td></tr>`).join('')}${(p.odds.symbols || []).map((x) => `<tr><td>${x.img ? `<img src="${esc(x.img)}" alt="">` : ''}${MATXP[x.name] ? `材料卡 ${esc(x.name)}（養卡經驗 +${MATXP[x.name]}）` : `符號 ${esc(x.name)}（充能 ${num(x.charge)}）`}</td><td>${pct(x.rate)}</td></tr>`).join('')}<tr><td>魔曲單曲（${p.odds.songs} 首，每首 ${pct(p.odds.perSong)}；附充能券）</td><td>${pct(p.odds.songRate)}</td></tr></table>`;
    });
    $('[data-history]', gPage).onclick = async () => {
      const box = $('[data-history-box]', gPage); box.hidden = !box.hidden;
      if (box.hidden || !logged()) return;
      const { draws } = await call('/me/gacha/history');
      box.innerHTML = draws.length ? `<table class="gds-odds">${draws.map((d) => `<tr><td>${new Date(d.at).toLocaleString('zh-TW', { hour12: false })}<br>${esc(d.item)}${d.duplicate ? '（重複）' : ''}</td><td>${d.charge ? `充能 +${num(d.charge)}` : d.coins ? `+${IC('G')} ${num(d.coins)}` : ''}</td></tr>`).join('')}</table>` : '<p class="shop-note">還沒有抽獎紀錄</p>';
    };
  }
  /** 這一抽的演出等級：卡片看稀有度（保底照實際稀有度），單曲與符號用最基本的。 */
  const PLAIN = { lv: 0, color: '#cfd6e6' }, TOP = 4; // 4＝UR 以上
  const levelOf = (d, meta) => (d.kind === 'CARD' && window.GDDrawFx ? window.GDDrawFx.info(d.card.rarity, meta) : PLAIN);
  async function doDraw(poolId, n) {
    if (!logged()) return toast('請先登入');
    if (busy) return;
    const p = pools.find((x) => x.id === poolId);
    if (diamonds < (n === 1 ? p.priceSingle : p.priceTen)) { toast('D鑽不足，請先購買D鑽'); return; }
    busy = true; $$('[data-draw]', gPage).forEach((b) => b.disabled = true);
    holdMusic(); drawHeld = true; // 抽卡期間音樂暫停，關掉結果才接著播
    try {
      const intro = showIntro();
      const r = await call(`/me/gacha/pools/${poolId}/draw`, { method: 'POST', body: { count: n }, idempotent: true }).catch((e) => { intro.stop(); layer.hidden = true; endDrawMusic(); throw e; });
      await intro.finish(r.draws);
      diamonds = r.diamonds; bound = r.boundDiamonds || 0;
      reveal(r);
      refreshWallet();
      try { window.GDAudio && window.GDAudio.reload && window.GDAudio.reload(); } catch (e) { /* ignore */ }
      loadGacha();
    } catch (e) { toast(e.code === 'ERR_INSUFFICIENT_DIAMONDS' ? 'D鑽不足，請先購買D鑽' : e.code === 'ERR_POOL_CLOSED' ? '這個獎池目前沒有開放' : e.message); if (e.code === 'ERR_POOL_LOCKED') loadGacha(); } finally { busy = false; $$('[data-draw]', gPage).forEach((b) => b.disabled = false); }
  }
  let layer = null, audio = null, audioId = null, drawHeld = false;
  const endDrawMusic = () => { if (drawHeld) { drawHeld = false; releaseMusic(); } };
  /**
   * 抽卡音效：shop/fx/ 裡的 draw／flip／rare（mp3），換檔案（同檔名）就能換音效；音量跟「音源 → 音效音量」。
   * 用 Web Audio 播放：翻卡、稀有卡的音效是動畫計時器觸發的（不在點擊當下），手機（特別是 iPhone）用 <audio> 會被擋掉沒聲音；
   * AudioContext 在玩家第一次點畫面時解鎖，之後計時器裡也能播。解碼失敗時退回 <audio>。
   */
  const FX_NAMES = ['draw', 'flip', 'rare'];
  const FX_BUF = {}, FX_TAG = {};
  let sfxCtx = null;
  function fxContext() {
    const A = window.AudioContext || window.webkitAudioContext;
    if (!A) return null;
    try { if (!sfxCtx) sfxCtx = new A(); if (sfxCtx.state === 'suspended') sfxCtx.resume().catch(() => {}); } catch (e) { return null; }
    return sfxCtx;
  }
  const fxUrl = (name) => `shop/fx/${name}.mp3?v=20261022`;
  function loadFx(name) {
    const ctx = fxContext();
    if (!ctx) return Promise.reject(new Error('no web audio'));
    return (FX_BUF[name] ||= fetch(fxUrl(name)).then((r) => { if (!r.ok) throw new Error(r.status); return r.arrayBuffer(); })
      .then((b) => new Promise((ok, no) => ctx.decodeAudioData(b, ok, no)))
      .catch((e) => { delete FX_BUF[name]; throw e; }));
  }
  function sfxTag(name, level) {
    try { const a = (FX_TAG[name] ||= new Audio(fxUrl(name))).cloneNode(); a.volume = level; a.play().catch(() => {}); } catch (e) { /* ignore */ }
  }
  function sfx(name, gainBy = 1) {
    const level = (window.GDAudio ? window.GDAudio.sfx : 1) * gainBy;
    if (!level) return;
    const ctx = fxContext();
    if (!ctx) return sfxTag(name, level);
    loadFx(name).then((buf) => {
      const src = ctx.createBufferSource(), gain = ctx.createGain();
      gain.gain.value = level; src.buffer = buf; src.connect(gain).connect(ctx.destination); src.start();
    }).catch(() => sfxTag(name, level));
  }
  // 第一次點畫面時解鎖音效並預先載入（抽卡時不用等下載）
  const unlockFx = () => { if (fxContext()) FX_NAMES.forEach((n) => loadFx(n).catch(() => {})); };
  document.addEventListener('pointerdown', unlockFx, { once: true, capture: true });
  document.addEventListener('touchend', () => fxContext(), { capture: true, passive: true });
  const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
  /** 觀看器用的單曲卡（顯示 CD）。 */
  const songCard = (s) => ({ id: 'song-' + s.id, song: true, name: s.title, album: s.album, src: s.src, cover: s.cover, rarity: '單曲' });
  /** 觀看器用的符號卡（抽到直接進充能池）。 */
  const GLYPH = { BONUS: 'B', WILD: 'W', M1: 'M1', M2: 'M', AKQJ: 'A', T9: '10' };
  /** AKQJ 材料卡：抽到進材料庫（卡冊放大檢視裡餵卡），不充能。數值同 GDBO card-growth.ts MATERIAL_XP */
  const MATXP = { J: 50, Q: 80, K: 120, A: 200 };
  const symbolCard = (d) => ({ id: 'sym-' + d.id, symbol: true, name: d.symbol.name, img: d.symbol.img || null, glyph: GLYPH[d.symbol.code] || d.symbol.code.replace(/^[A-Z]+_/, '').slice(0, 2), charge: d.symbol.charge, material: d.symbol.material || null, rarity: d.symbol.material ? '材料' : '符號' });
  const asView = (d) => (d.kind === 'CARD' ? d.card : d.kind === 'SYMBOL' ? symbolCard(d) : songCard(d.song));
  /** 抽完直接進閃卡觀看器連續開卡（蓋牌 → 翻面 → 停一下 → 下一張；單曲顯示 CD 並試聽），看完或按「跳過」顯示全部結果。 */
  async function reveal(r) {
    ensureLayer().innerHTML = '';
    try {
      const meta = await cardViewer(), fx = window.GDDrawFx, list = r.draws.map(asView), drawOf = (c) => r.draws[list.indexOf(c)];
      const lvOf = (c) => levelOf(drawOf(c), meta).lv, basic = (c) => c.song || c.symbol;
      const forCard = (c) => {
        const d = drawOf(c), f = levelOf(d, meta);
        return { ...f, pity: !!d.pity, song: !!c.song, name: f.lv === 6 ? (meta?.rarities || []).find((x) => x.code === c.rarity)?.name || c.rarity : c.rarity,
          symbol: c.symbol ? { glyph: c.glyph, text: c.material ? `${c.name} 放入材料庫` : `充能池 +${num(c.charge)}` } : null };
      };
      window.GDCards.preview(list[0], meta, list, {
        reveal: true,
        auto: true,
        cover: (c) => (fx ? fx.coverMs(lvOf(c)) : 650),
        hold: (c) => (c.song ? 3000 : c.symbol ? 700 : fx ? fx.holdMs(lvOf(c)) : 1000),
        flipSpeed: (c) => (!calm() && lvOf(c) === 5 ? .05 : 0), // 傳說級放慢翻面
        stop: (c) => lvOf(c) >= TOP,
        onCover: (c, el, ms) => { if (fx && !basic(c)) fx.cover(el, ms, forCard(c)); },
        onReveal: (c, el) => {
          stopAudio(); sfx('flip');
          if (c.song) play(drawOf(c).song);
          fx?.reveal(el, forCard(c));
        },
        onLeave: () => fx?.clear(),
        onClose: () => { stopAudio(); showResults(r, meta); },
      });
    } catch (e) { showResults(r); } // 觀看器載入失敗就直接看結果
  }
  /** 抽卡前的開場（等後端結果時播放，至少約 1.1 秒）；finish(draws)＝結果到了，卡邊透出這次最高的稀有度。 */
  function showIntro() {
    const l = ensureLayer();
    l.innerHTML = '<div class="gds-intro"><div class="gds-charge"></div></div>';
    l.hidden = false;
    sfx('draw');
    const box = $('.gds-intro', l), viewer = cardViewer().catch(() => null); // 先載入觀看器，抽完直接開卡
    let run = null, stopped = false;
    const ready = Promise.race([drawFx(), new Promise((ok) => setTimeout(ok, 1500))]).then((fx) => { if (fx && !stopped) run = fx.intro(box); });
    return {
      stop: () => { stopped = true; run?.stop(); },
      finish: async (draws) => {
        const [meta] = await Promise.all([viewer, ready]);
        if (run) await run.finish(draws.map((d) => levelOf(d, meta)).reduce((a, b) => (b.lv > a.lv ? b : a)));
      },
    };
  }
  function ensureLayer() {
    if (layer) return layer;
    layer = document.createElement('div'); layer.className = 'gds-layer'; layer.hidden = true; document.body.append(layer);
    return layer;
  }
  /** 暫停原本的音樂（可重疊：抽卡整段＋其中的單曲插播），全部結束才接著播。 */
  let holds = 0;
  const holdMusic = () => { if (holds++ === 0) window.GDAudio?.hold(); };
  const releaseMusic = () => { if (holds > 0 && --holds === 0) window.GDAudio?.release(); };
  /** 插播：單曲（抽卡、試聽、家族分享）播放時原本的音樂淡出暫停，停止或播完後從原本位置接著播。 */
  function interrupt(a) {
    let on = false;
    const back = () => { if (on) { on = false; releaseMusic(); } };
    a.addEventListener('play', () => { if (!on) { on = true; holdMusic(); } });
    a.addEventListener('pause', back); a.addEventListener('ended', back);
    return a;
  }
  function stopAudio() { if (audio) { audio.pause(); audio = null; audioId = null; } }
  function play(song) { stopAudio(); if (!song.src) return; audio = interrupt(new Audio(song.src)); audioId = song.id; audio.play().catch(() => {}); }
  /** 全部結果：卡牌牆（卡面＋稀有度光框，單曲是 CD）；點卡片進 3D 觀看器，點 CD 試聽。 */
  function showResults(r, meta) {
    const l = ensureLayer(), list = r.draws.map(asView), cards = list.filter((c) => !c.song && !c.symbol);
    // 依序落下：一般卡先到位，UR 以上最後落下並保留自己的光色
    const lv = r.draws.map((d) => levelOf(d, meta)), low = lv.filter((f) => f.lv < TOP).length;
    const delay = (i) => (lv[i].lv < TOP ? lv.slice(0, i).filter((f) => f.lv < TOP).length * .06 : low * .06 + .2 + lv.filter((f, j) => f.lv >= TOP && (f.lv < lv[i].lv || (f.lv === lv[i].lv && j < i))).length * .22);
    const tint = (f) => { const x = window.GDDrawFx.fill(f.color); return `--rc:${window.GDDrawFx.solid(f.color)};--rf:${x.includes('gradient') ? x : `linear-gradient(${x},${x})`}`; };
    const cell = (d, i) => `<div class="gds-cell gds-mini${lv[i].lv >= TOP ? ' rare' : ''}" style="animation-delay:${delay(i).toFixed(2)}s;${lv[i].lv >= TOP ? tint(lv[i]) : ''}"><button type="button" class="gds-art" data-i="${i}" aria-label="${esc(list[i].name)}"><span class="gds-tags">${d.pity ? '<em class="pity">保底</em>' : ''}${d.duplicate || d.kind === 'SYMBOL' ? '' : '<em>NEW</em>'}</span></button><b>${esc(list[i].name)}</b><small>${d.kind === 'SYMBOL' ? (d.symbol?.material ? `材料卡・經驗 +${MATXP[d.symbol.material]}` : `充能 +${num(d.charge)}`) : d.kind === 'SONG' ? `充能券 ${num(d.charge)}` : d.coins ? `+${num(d.coins)} G幣` : ''}</small>${d.kind === 'SYMBOL' ? '' : `<button type="button" class="gds-sh" data-share="${i}">分享</button>`}</div>`;
    l.innerHTML = `<h3>抽獎結果</h3><div class="gds-sum">${r.charge ? `充能池 +${num(r.charge)}・` : ''}${r.coins ? `獲得 ${IC('G')} ${num(r.coins)}・` : ''}剩餘 ${IC('D')} ${num(r.diamonds)}</div><div class="gds-res">${r.draws.map(cell).join('')}</div><button type="button" class="gds-close">關閉</button>`;
    l.hidden = false;
    $('.gds-close', l).onclick = () => { stopAudio(); l.hidden = true; endDrawMusic(); };
    $$('.gds-art', l).forEach((b) => {
      const c = list[Number(b.dataset.i)];
      if (window.GDCards) window.GDCards.art(c, meta).then((el) => b.prepend(el)).catch(() => {});
      else b.prepend(Object.assign(document.createElement('span'), { textContent: c.song ? '🎵' : c.symbol ? c.glyph : c.rarity }));
      b.onclick = () => {
        if (c.symbol) return;
        if (!c.song) return showCard(c, cards);
        const song = r.draws[Number(b.dataset.i)].song, on = audioId === song.id;
        stopAudio(); $$('.gds-mini.playing', l).forEach((x) => x.classList.remove('playing'));
        if (!on) { play(song); b.parentElement.classList.add('playing'); }
      };
    });
    $$('[data-share]', l).forEach((b) => b.onclick = async () => {
      const d = r.draws[Number(b.dataset.share)];
      try {
        const s = await call('/me/shares', { method: 'POST', body: { kind: d.kind, id: d.kind === 'CARD' ? d.card.id : d.song.id } });
        b.disabled = true; b.textContent = '已分享';
        toast(`已分享到家族聊天室（今天還能分享 ${s.remainingToday} 次）`);
      } catch (e) { toast(e.code === 'ERR_SHARE_NO_FAMILY' ? '加入家族後才能分享' : e.code === 'ERR_SHARE_DAILY_LIMIT' ? '今天的分享次數已用完' : e.message); }
    });
  }
  /** 從其他地方（音樂播放器、付款完成）打開 Club抽卡：開商城再切到第 3 分頁。 */
  function openGacha() {
    if (openShopBtn) openShopBtn.click();
    showGacha();
  }

  // ---------- 家族分享 ----------
  const REWARD = { PAID: (a) => `獲得分享紅利 ${num(a)} G幣！`, CLAIMED: () => '這則分享的紅利已經領過了', OWN_SHARE: () => '這是你自己的分享', VIP_TOO_LOW: () => 'VIP 2 以上才能領分享紅利',
    JOINED_TOO_RECENTLY: () => '加入家族滿 72 小時後才能領分享紅利', DAILY_LIMIT: () => '今天可領的分享紅利已達上限', SOLD_OUT: () => '今天的分享紅利已發完' };
  async function openShare(id) {
    try {
      const r = await call(`/me/shares/${encodeURIComponent(id)}/open`, { method: 'POST' });
      const msg = (REWARD[r.reward.status] || (() => ''))(r.reward.amount);
      if (r.reward.status === 'PAID') refreshWallet();
      if (r.kind === 'CARD') { await showCard(r.item); if (msg) toast(msg); return; }
      const l = ensureLayer();
      l.innerHTML = `<h3>🎵 ${esc(r.item.title)}</h3><div class="gds-sum">${esc(r.item.album)}・${esc(r.sharer.nickname || r.sharer.aid)} 分享</div>${msg ? `<p>${esc(msg)}</p>` : ''}<audio controls autoplay src="${esc(r.item.src)}"></audio><button type="button" class="gds-close">關閉</button>`;
      l.hidden = false;
      interrupt($('audio', l));
      $('.gds-close', l).onclick = () => { $('audio', l)?.pause(); l.hidden = true; };
    } catch (e) { toast(e.message); }
  }
  document.addEventListener('click', (e) => { const b = e.target.closest('[data-share-open]'); if (b) openShare(b.dataset.shareOpen); });

  loadProducts();
  /** 直接打開商城 G幣頁（月卡在最上面）：大廳右下「獎勵」的月卡「購買」用 */
  function openGcoin() {
    if (!openShopBtn) return;
    openShopBtn.click();
    kind = 'GCOIN'; shopView = 'plans';
    renderProducts(); loadProducts();
  }
  /** 打開商城 D鑽方案頁（任務解鎖限時方案後的彈窗用）。 */
  function openDiamondPlans() {
    if (!openShopBtn) return;
    openShopBtn.click();
    kind = 'DIAMOND'; shopView = 'plans';
    renderProducts(); loadProducts();
  }
  window.GDShop = { loadProducts, loadGacha, openShare, openGacha, openDiamond: openGacha, openGcoin, openDiamondPlans };
})();
