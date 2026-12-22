/* 大廳串接真實會員資料（GD 會員後端）。
 * 登入後以後端資料填入 Header、會員中心、錢包、商城儲值、禮物、家族（建立、邀請、私訊）與家族排行。
 * 本檔在 index.html 主程式之後載入，直接沿用主程式的 clans、rankData、renderClans 等變數與畫面。 */
(() => {
  const api = window.GD_API;
  const $ = (s, root = document) => root.querySelector(s);
  const $$ = (s, root = document) => [...root.querySelectorAll(s)];
  const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[ch]);
  const num = (v) => Number(v || 0).toLocaleString();
  /** 獎勵、任務的圖示：同風格的 3D 圖（icons/hub）；沒有對應圖的 emoji 照舊。 */
  const HUB_IMG = { '🧭': 'compass', '🎯': 'target', '🎰': 'slot', '📅': 'calendar', '🌱': 'sprout', '🔥': 'fire', '🛡️': 'shield', '🎁': 'gift', '📱': 'phone', '💰': 'bag', '🎮': 'gamepad', '👨‍👩‍👧': 'family', '💎': 'diamond', '🏆': 'trophy',
    '📩': 'mail-reward', '💳': 'monthcard', '✉️': 'mail', '⚔️': 'crest', '👑': 'crown', '📢': 'notice', '📌': 'pin', '💬': 'chat', '👥': 'friends', '⏳': 'hourglass', '🔒': 'lock', '🐉': 'dragon' };
  const hubIco = (e) => (HUB_IMG[e] ? `<img class="gd-hico" src="icons/hub/${HUB_IMG[e]}.webp" alt="">` : e);
  /** 文字裡的小圖示（跟著字的大小） */
  const hubIn = (e) => (HUB_IMG[e] ? `<img class="gd-hico-in" src="icons/hub/${HUB_IMG[e]}.webp" alt="">` : e);
  {
    const st = document.createElement('style');
    st.textContent = `.gd-hico-in{display:inline-block;width:1.35em;height:1.35em;vertical-align:-.32em;object-fit:contain;margin-right:2px;filter:drop-shadow(0 1px 1px #0007)}
    .tool-item span .gd-hico,.payment-method span .gd-hico{display:inline-block;width:28px;height:28px;vertical-align:middle}
    .gd-logo i .gd-hico{width:1.45em;height:1.45em}.clan-empty .crest .gd-hico{width:62px;height:62px}`;
    document.head.appendChild(st);
  }
  /** G幣金額：後端已捨去到小數兩位，有小數才顯示兩位。 */
  const coins = (v) => { const n = Number(v || 0); return n.toLocaleString(undefined, Number.isInteger(n) ? {} : { minimumFractionDigits: 2, maximumFractionDigits: 2 }); };
  /** 版面窄的地方（Header 餘額）：百萬以上縮寫為 M／B，無條件捨去到小數兩位；完整金額在錢包頁顯示。 */
  const compact = (v) => {
    const n = Number(v || 0);
    const [div, unit] = n >= 1e9 ? [1e9, 'B'] : n >= 1e6 ? [1e6, 'M'] : [1, ''];
    return unit ? (Math.floor((n / div) * 100) / 100).toLocaleString(undefined, { maximumFractionDigits: 2 }) + unit : coins(n);
  };
  /** 挖寶下次補次數的時間（今天就顯示 HH:MM，隔天加「明天」）。 */
  const digNext = (d) => { if (!d || !d.nextChargeAt) return '下個時段'; const t = new Date(d.nextChargeAt), hm = `${String(t.getHours()).padStart(2, '0')}:${String(t.getMinutes()).padStart(2, '0')}`; return t.toDateString() === new Date().toDateString() ? hm : `明天 ${hm}`; };
  const time = (iso) => { const d = new Date(iso); return `${String(d.getMonth() + 1).padStart(2, '0')}/${String(d.getDate()).padStart(2, '0')} ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`; };
  const toast = (msg) => alert(msg);
  const ROLE = { LEADER: '家族長', VICE: '副家族長', MEMBER: '一般成員' };
  const INVITE_STATUS = { ACCEPTED: '已加入家族', DECLINED: '已拒絕邀請', EXPIRED: '邀請已過期' };
  /** 邀請倒數：剩幾天幾小時。 */
  const countdown = (iso) => { const ms = Date.parse(iso) - Date.now(); if (ms <= 0) return ''; const h = Math.floor(ms / 3_600_000); return h >= 24 ? `${Math.floor(h / 24)} 天 ${h % 24} 小時` : `${h} 小時 ${Math.floor((ms % 3_600_000) / 60_000)} 分`; };
  const inviteState = (m) => {
    const left = m.invite_status === 'PENDING' ? countdown(m.invite_expires_at) : '';
    if (m.invite_status === 'PENDING' && left) return '';
    const status = m.invite_status === 'PENDING' ? 'EXPIRED' : m.invite_status;
    const refund = m.invite_bonus && status !== 'ACCEPTED' ? '，D鑽已退回族長' : m.invite_bonus && status === 'ACCEPTED' ? `，已領取 ${coins(m.invite_bonus)} D鑽` : '';
    return `<small>${INVITE_STATUS[status] || ''}${refund}</small>`;
  };
  const GIFT_STATUS = { PENDING: '等待接受', ACCEPTED: '已完成', REJECTED: '已拒收', CANCELLED: '已撤回', EXPIRED: '已逾期' };
  let me = null;

  // ---------- 登入 ----------
  const loginLayer = document.createElement('section');
  loginLayer.className = 'gd-login';
  loginLayer.hidden = true;
  loginLayer.innerHTML = `
    <style>
      .gd-login{position:fixed;inset:0;z-index:90;display:grid;place-items:center;padding:16px;background:#0008}
      .gd-login[hidden]{display:none}
      .gd-login form{width:min(360px,100%);background:var(--cream);color:var(--ink);border:2px solid var(--gold);border-radius:18px;padding:22px;display:grid;gap:12px;box-shadow:0 18px 40px #0007}
      .gd-login h2{margin:0;text-align:center;color:var(--red)}
      .gd-login input{font:inherit;padding:12px;border-radius:10px;border:1px solid #c9a35a;background:#fff;color:#222}
      .gd-login button{font:inherit;font-weight:900;padding:12px;border-radius:10px;border:0;cursor:pointer}
      .gd-login .primary{background:linear-gradient(180deg,var(--gold),#e39b16);color:#4b251b}
      .gd-login .ghost{background:transparent;color:inherit;opacity:.75}
      .gd-login small{text-align:center;opacity:.75}
      .gd-login .error{color:#d62828;text-align:center;font-weight:700}
      .gd-send{display:grid;grid-template-columns:minmax(0,1fr);gap:8px}
      .gd-send div{display:flex;gap:8px}
      .gd-send input{flex:1;width:0;font:inherit;padding:10px;border-radius:10px;border:1px solid #c9a35a}
      .gd-send button,.gd-act{font:inherit;font-weight:800;border:0;border-radius:8px;padding:8px 12px;cursor:pointer;background:linear-gradient(180deg,var(--gold),#e39b16);color:#4b251b}
      .gd-act{padding:4px 8px;margin:2px}
      .gd-act.gray{background:#ddd;color:#333}
      .line-login{font:inherit;font-weight:900;border:0;border-radius:12px;padding:12px;cursor:pointer;background:#06c755;color:#fff}
      .line-login:before{content:"LINE";font-size:11px;font-weight:1000;background:#fff;color:#06c755;border-radius:5px;padding:1px 5px;margin-right:8px;vertical-align:1px}
    </style>
    <form>
      <h2>GD 會員登入</h2>
      <input name="phone" type="tel" inputmode="numeric" placeholder="手機號碼" autocomplete="tel" required>
      <input name="code" inputmode="numeric" placeholder="驗證碼" autocomplete="one-time-code" hidden>
      <div class="error" hidden></div>
      <button class="primary" type="submit">取得驗證碼</button>
      <button class="line-login" type="button" data-line hidden>使用 LINE 登入</button>
      <button class="ghost" type="button" data-skip>先逛逛</button>
      <small>測試階段不會發送簡訊，驗證碼會自動填入。</small>
      <small>僅供年滿 18 歲者使用。登入即表示同意<a href="legal.html#terms" style="color:inherit">服務條款</a>與<a href="legal.html#privacy" style="color:inherit">隱私條款</a>。<br><a href="legal.html#company" style="color:inherit">樂卡迪遊戲有限公司</a></small>
    </form>`;
  document.body.appendChild(loginLayer);
  const loginForm = $('form', loginLayer);
  let challengeId = null;
  const showLogin = () => { challengeId = null; loginForm.code.hidden = true; loginForm.code.value = ''; $('.primary', loginForm).textContent = '取得驗證碼'; $('.error', loginForm).hidden = true; loginLayer.hidden = false; };
  $('[data-skip]', loginForm).onclick = () => (loginLayer.hidden = true);

  // ---------- LINE 登入（授權碼＋PKCE；state 與 verifier 存在 GDBO，回到大廳後交給 GDBO 驗證） ----------
  // LINE 常把授權交給 LINE App 或另開瀏覽器，回來時已不是原本的分頁，所以大廳不保存任何東西，只把 code、state 交回去。
  let lineCfg = null;
  const lineRedirect = () => location.origin + '/';
  api.call('/auth/line/config').then((c) => { lineCfg = c; $('[data-line]', loginForm).hidden = !c.enabled; }).catch(() => {});
  /** 導到 LINE 授權頁；mode = 'login'（登入／註冊）或 'link'（綁到目前帳號）。 */
  async function startLine(mode) {
    if (!lineCfg?.enabled) return toast('LINE 登入暫時無法使用');
    try {
      const { url } = await api.call('/auth/line/start', { method: 'POST', body: { mode, redirectUri: lineRedirect() } });
      location.href = url;
    } catch (err) { toast(err.message); }
  }
  $('[data-line]', loginForm).onclick = () => startLine('login');
  /** LINE 授權回來（?code=&state= 或 ?error=）：交給 GDBO 登入或綁定。回傳要告訴玩家的訊息（沒有就回 null）。 */
  async function finishLine() {
    const q = new URLSearchParams(location.search);
    if (!q.get('state') || (!q.get('code') && !q.get('error'))) return null;
    const rest = new URLSearchParams(location.search);
    ['code', 'state', 'error', 'error_description', 'friendship_status_changed', 'liffClientId', 'liffRedirectUri'].forEach((k) => rest.delete(k));
    history.replaceState(null, '', location.pathname + (rest.toString() ? '?' + rest : ''));
    if (q.get('error')) return q.get('error') === 'access_denied' ? '已取消 LINE 登入' : 'LINE 登入沒有完成，請再試一次';
    try {
      const r = await api.lineLogin(q.get('code'), q.get('state'));
      if (r.mode === 'link') return '已綁定 LINE，之後可以用 LINE 登入';
      loginLayer.hidden = true;
      return r.isNew ? '歡迎加入 GD！綁定手機後就能儲值與送禮' : null;
    } catch (err) { return 'LINE 登入失敗：' + err.message; }
  }

  /** 綁定手機（LINE 註冊的帳號）：手機號碼 → 驗證碼。 */
  function phoneBindSheet() {
    const s = openSheet(`<h3>綁定手機</h3><p class="fam-note">綁定後才能儲值、送禮與私訊；之後也可以用手機登入同一個帳號。</p><input name="phone" type="tel" inputmode="numeric" placeholder="手機號碼"><input name="code" inputmode="numeric" placeholder="驗證碼" hidden><button class="fam-btn" data-go>取得驗證碼</button>`);
    let cid = null;
    $('[data-go]', s).onclick = async () => {
      try {
        if (!cid) {
          const otp = await api.call('/me/phone/otp', { method: 'POST', body: { phone: $('[name=phone]', s).value.trim() } });
          cid = otp.challengeId;
          $('[name=code]', s).hidden = false;
          $('[name=code]', s).value = otp.devCode || '';
          $('[data-go]', s).textContent = '確認綁定';
        } else {
          await api.call('/me/phone/verify', { method: 'POST', body: { challengeId: cid, code: $('[name=code]', s).value.trim() } });
          toast('已綁定手機');
          sheet.hidden = true;
          await refresh();
        }
      } catch (err) { toast(err.message); }
    };
  }
  loginForm.onsubmit = async (e) => {
    e.preventDefault();
    const error = $('.error', loginForm);
    error.hidden = true;
    try {
      if (!challengeId) {
        const otp = await api.requestOtp(loginForm.phone.value.trim());
        challengeId = otp.challengeId;
        loginForm.code.hidden = false;
        loginForm.code.value = otp.devCode || '';
        $('.primary', loginForm).textContent = '登入';
      } else {
        await api.login(challengeId, loginForm.code.value.trim());
        loginLayer.hidden = true;
        await refresh();
        loadNotices().catch(() => {});
        // 登入後重讀歌單（已解鎖的單曲）、商城方案（首購）與Club抽卡
        window.GDAudio?.reload?.();
        window.GDShop?.loadProducts();
      }
    } catch (err) {
      error.textContent = err.message;
      error.hidden = false;
    }
  };

  /** 需要登入的操作：未登入時開啟登入畫面並中止。 */
  const requireLogin = () => {
    if (me && api.isLoggedIn()) return true;
    if (!api.isLoggedIn()) showLogin();
    else { toast('正在確認會員資料，請稍後再試'); resumeMember(); }
    return false;
  };

  // ---------- 會員中心：頭像（家族徽章）、暱稱 ----------
  const profileStyle = document.createElement('style');
  profileStyle.textContent = `
    .gd-logo{display:grid;place-items:center;line-height:1;width:100%;height:100%}
    .gd-logo i{font-style:normal;font-size:.95em;filter:drop-shadow(0 1px 2px #0006)}
    .gd-logo b{font-size:.62em;font-weight:1000;letter-spacing:-.5px;margin-top:-.15em;color:#fff3c4;text-shadow:0 1px 0 #7a2a00}
    .person-avatar .gd-logo{font-size:30px}.avatar .gd-logo{font-size:22px}
    .person-avatar img,.avatar img{width:82%;height:82%;object-fit:contain}
    .person-avatar .fam-crest-icon{font-size:34px}.avatar .fam-crest-icon{font-size:24px}
    .person-head h2{display:flex;align-items:center;gap:8px;flex-wrap:wrap}
    .nick-edit{border:1px solid #6d76b8;border-radius:999px;background:#202a5c;color:#ffd166;font:inherit;font-size:12px;font-weight:800;padding:2px 10px;cursor:pointer}
    .nick-pending{font-size:11px;font-weight:800;color:#ff9fd9;border:1px solid #ff6ec7;border-radius:999px;padding:1px 7px}
    .vip-row strong{display:grid;gap:5px;justify-items:end}
    .vip-row .profile-vip{width:100%;max-width:220px;height:9px}
    .vip-row strong small{font-size:12px;color:#ffd166;white-space:normal}
    .profile-list li.vip-row{grid-template-columns:minmax(76px,.6fr) minmax(150px,2fr)}`;
  document.head.appendChild(profileStyle);

  // 沒有家族時顯示龍標
  const GD_LOGO = `<span class="gd-logo" aria-label="GD"><i>${hubIco('🐉')}</i></span>`;
  function renderAvatars() {
    const crest = me?.family?.crest;
    const html = crest ? `<span class="fam-crest-icon">${familyIcon(esc(crest))}</span>` : GD_LOGO;
    $('.person-avatar').innerHTML = html;
    $('#openProfileAvatar').innerHTML = html;
  }

  /** 會員中心的暱稱：本人可看到審核中的暱稱（標示「審核中」），旁邊有「設定」。 */
  function renderNickname(shownName) {
    const h2 = $('.person-head h2');
    $('.nick-name', h2).textContent = shownName;
    $('.nick-pending', h2)?.remove();
    if (me.profile.nicknamePending) $('.nick-name', h2).insertAdjacentHTML('afterend', '<span class="nick-pending">審核中</span>');
    const edit = $('.nick-edit', h2);
    edit.hidden = false;
    edit.onclick = nicknameSheet;
  }

  const NICKNAME_MAX = 10;
  function nicknameSheet() {
    const p = me.profile;
    const locked = p.nicknameLockedUntil;
    const s = openSheet(`<h3>設定暱稱</h3>
      <p class="fam-note">目前暱稱：<b>${esc(me.member.nickname || '')}</b>${p.nicknamePending ? `<br>審核中：<b>${esc(p.nicknamePending)}</b>` : ''}${p.nicknameNote ? `<br>上次申請未通過：${esc(p.nicknameNote)}` : ''}</p>
      ${locked
        ? `<p class="fam-note">暱稱已通過審核，${time(locked)} 之後才能再修改。</p>`
        : `<label>新暱稱（最多 ${NICKNAME_MAX} 個字）<input name="nickname" maxlength="${NICKNAME_MAX * 2}" autocomplete="off" placeholder="${esc(p.nicknamePending || me.member.nickname || '')}"></label>
           <p class="fam-note">送出後只有你看得到，後台審核通過才會對外顯示；通過後 2 週內不能再修改。</p>
           <button class="fam-btn" data-send>送出審核</button>`}`);
    const send = $('[data-send]', s);
    if (!send) return;
    send.onclick = async () => {
      const nickname = $('[name=nickname]', s).value.trim();
      const length = Array.from(nickname).length;
      if (!length || length > NICKNAME_MAX) return toast(`暱稱需為 1–${NICKNAME_MAX} 個字`);
      if (/^[\p{Nd}\s]+$/u.test(nickname)) return toast('暱稱不能只有數字');
      send.disabled = true;
      try {
        await api.call('/me/nickname', { method: 'PUT', body: { nickname } });
        s.hidden = true;
        toast('已送出，審核通過後就會對外顯示');
        await refresh();
      } catch (err) {
        toast(err.message);
        send.disabled = false;
      }
    };
  }

  // ---------- 設定 → 音源：共用彈窗 music/gd-audio.js（遊戲內右上喇叭也是同一個） ----------
  // 專輯與曲名由 GDBO 提供（後台「D鑽商城 → 單曲」）：未解鎖的歌顯示 🔒，到Club抽卡抽到才能聽
  const musicStyle = document.createElement('style');
  musicStyle.textContent = `
    .tool-music .music-open{all:unset;cursor:pointer;flex:1;display:grid;gap:2px;min-width:0}
    .tool-music .music-open small{color:#ffd166;font-size:12px;font-weight:700;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
    .tool-music .music-go{color:#ffd166;font-weight:900;flex:none}
    .tool-music.hot{border:1px solid #ff67c6;background:linear-gradient(105deg,#783dff,#ff3d9e 66%,#ff8a3d);color:#fff;box-shadow:inset 0 1px #fff5,0 5px 13px #0007}
    .tool-music.hot .music-open small{color:#fff;opacity:.9}
    .tool-music.hot .music-go{color:#fff}
    /* 小 CD：光碟留在透明塑膠盒裡，專輯印在光碟上；播放中原地慢慢轉。光碟中心孔對齊盒子上的中心卡榫圈 */
    .tool-music .music-open{grid-template-columns:auto 1fr;align-items:center;column-gap:14px}
    .mini-cd{grid-row:span 2;position:relative;width:56px;height:50px}
    .mini-cd b{position:absolute;left:7px;top:3px;width:44px;height:44px;border-radius:50%;background:radial-gradient(circle,transparent 0 7%,#dfe3ec 8% 15%,#ffffff59 16% 24%,transparent 25%),var(--cover,linear-gradient(135deg,#783dff,#ff3d9e)) center/cover;box-shadow:0 0 0 1px #fff8,0 2px 6px #0006;animation:mini-cd-spin 6s linear infinite;animation-play-state:paused}
    .mini-cd.on b{animation-play-state:running}
    .mini-cd i{position:absolute;inset:0;border-radius:4px;border:1.5px solid #ffffffb3;background:linear-gradient(125deg,#ffffff4d,#ffffff0d 42%,#ffffff05 60%,#ffffff33);box-shadow:inset 4px 0 0 #ffffff2e,inset 0 0 8px #fff3,0 4px 10px #0005}
    .mini-cd i:after{content:'';position:absolute;left:21px;top:17px;width:13px;height:13px;border-radius:50%;border:1px solid #ffffffb3;box-sizing:border-box}
    .tool-music .music-open strong{font-size:16px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
    @keyframes mini-cd-spin{to{transform:rotate(360deg)}}
    @media (prefers-reduced-motion:reduce){.mini-cd b{animation:none}}`;
  document.head.appendChild(musicStyle);
  const musicRow = $('.tool-music');
  musicRow.innerHTML = '<button type="button" class="music-open" aria-label="音源"><span class="mini-cd" id="miniCd"><b></b><i></i></span><strong id="nowTitle"></strong><small id="nowPlaying"></small></button><span class="music-go">›</span>';
  musicRow.style.cursor = 'pointer';
  musicRow.onclick = () => window.GDAudio?.open();
  // 小 CD＋曲名＋專輯／狀態（取代原本的「🎵 音源」字樣）
  const renderNowPlaying = () => {
    const now = window.GDAudio && GDAudio.now ? GDAudio.now() : null;
    const cd = $('#miniCd');
    if (!now || !now.title) {
      $('#nowTitle').textContent = '音源';
      $('#nowPlaying').textContent = window.GDAudio ? GDAudio.status() : '';
      cd.classList.remove('on');
      return;
    }
    $('#nowTitle').textContent = now.title;
    $('#nowPlaying').textContent = `${now.muted ? '音樂已靜音' : now.playing ? '播放中' : '暫停'}・${now.album}`;
    cd.classList.toggle('on', now.playing);
    cd.style.setProperty('--cover', now.cover ? `url("${now.cover.replace(/"/g, '%22')}")` : '');
  };
  window.addEventListener('gd-audio-change', renderNowPlaying);
  renderNowPlaying();

  // ---------- 會員資料 ----------
  // ---------- 大廳遊戲表（分類與遊戲開關、VIP 限定、EXP 倍數）與會員最愛 ----------
  // index.html 的 lobby 狀態由這裡填入；開大廳時讀遊戲表，登入後讀最愛（綁會員，換裝置登入也在）
  lobby.needLogin = showLogin;
  lobby.notify = toast;
  // 遊戲表與最愛都會存到客戶端（index.html 的 lobbyCache），下次開大廳先用暫存排好，API 回來內容有變才重畫
  const sameJson = (a, b) => JSON.stringify(a) === JSON.stringify(b);
  // categories：後台開著的分類；games 只含開著的遊戲（後台關掉的分類與遊戲不會回傳，大廳就不顯示）
  api.call('/lobby/games')
    .then(({ games, categories }) => {
      // 用 game_key 對應（後台可以改名稱）；index.html 的 tilesOf 依這份資料排出卡片
      const next = Object.fromEntries(games.map((g) => [g.key, g]));
      const cats = Array.isArray(categories) && categories.length ? categories : null;
      lobbyCache.set('games', next);
      lobbyCache.set('categories', cats);
      if (sameJson(next, lobby.games) && sameJson(cats, lobby.categories)) return;
      lobby.games = next;
      lobby.categories = cats;
      render();
    })
    .catch((err) => console.warn('lobby games', err));
  const emptyFavorites = () => ({ exclusive: [], slots: [], poker: [], fish: [], pachi: [] });
  function setFavorites(aid, r) {
    const changed = !sameJson(r.favorites, lobby.favorites) || r.max !== lobby.max;
    lobby.favorites = r.favorites;
    lobby.max = r.max;
    lobbyCache.set('favorites', { aid, favorites: r.favorites, max: r.max });
    return changed;
  }
  // 暫存的最愛屬於哪位會員（index.html 從暫存讀出）；null＝還沒向伺服器核對過
  let favoritesOf = null;
  const cachedFavoritesOf = lobby.favoritesOf ?? null;
  function syncLobby(level) {
    const aid = me.profile.aid;
    const vipChanged = lobby.vip !== level;
    lobby.vip = level;
    lobby.toggle = async (key, on) => {
      const r = await api.call(`/me/favorites/${encodeURIComponent(key)}`, { method: on ? 'PUT' : 'DELETE' });
      setFavorites(aid, r);
    };
    // 最愛每次開大廳向伺服器核對一次（之後由點愛心的回應更新）；暫存不是這位會員的就先清掉
    if (favoritesOf !== aid) {
      favoritesOf = aid;
      let cleared = false;
      if (cachedFavoritesOf !== aid && !sameJson(lobby.favorites, emptyFavorites())) {
        lobby.favorites = emptyFavorites();
        cleared = true;
      }
      if (cleared || vipChanged) render();
      api.call('/me/favorites')
        .then((r) => { if (setFavorites(aid, r)) render(); })
        .catch((err) => console.warn('favorites', err));
    } else if (vipChanged) render();
  }

  let giftPrimed = false;
  let refreshSequence = 0, resumeTask;
  function resumeMember() {
    if (!api.isLoggedIn()) {
      if (me) location.reload();
      return;
    }
    if (!resumeTask) resumeTask = refresh().finally(() => { resumeTask = null; });
    return resumeTask;
  }
  async function refresh() {
    const seq = ++refreshSequence;
    if (!api.isLoggedIn()) return;
    try {
      const [summary, vip, profile] = await Promise.all([api.call('/me/summary'), api.call('/me/vip'), api.call('/me')]);
      if (seq !== refreshSequence || !api.isLoggedIn()) return;
      loginLayer.hidden = true;
      // 保留已讀到的家族（頭像要用家族徽章）
      me = { ...summary, vipProgress: vip, profile, family: me?.family };
    } catch (err) {
      if (seq !== refreshSequence) return;
      if (!api.isLoggedIn()) { me = null; showLogin(); }
      else if (!me) toast('會員資料暫時無法載入，請檢查連線後再試');
      return;
    }
    const name = me.member.nickname || 'GD會員';
    const v = me.vipProgress;
    const level = v.level;
    me.vip.level = level; // /me/vip 已依最新儲值與投注重算
    // VIP 只看近 60 日有效投注
    const pct = v.next ? Math.min(100, Math.floor((v.rollingWager / v.next.wagerThreshold) * 100)) : 100;
    // 本人看得到審核中的暱稱（後台通過前別人看到的仍是原本的暱稱）
    const shownName = me.profile.nicknamePending || name;
    // Header
    $('#openProfile b').textContent = shownName;
    $('#openProfile small').textContent = 'VIP ' + level;
    const bar = $('#openProfile .vip-progress');
    bar.setAttribute('aria-valuenow', pct);
    bar.setAttribute('aria-label', `VIP 進度 ${pct}%`);
    $('i', bar).style.width = pct + '%';
    $('#balance').textContent = compact(me.mainAvailable);
    // 遊戲中（柏青斯洛的座位錢包）：坐在機台上時額度先轉進座位，離開遊戲幾秒～幾分鐘內轉回主錢包
    $('#balance').title = coins(me.mainAvailable) + (me.inGame ? `（另有遊戲中 ${coins(me.inGame)}）` : '');
    $('#diaBalance').textContent = compact(me.diamonds || 0);
    // 會員中心
    renderNickname(shownName);
    $('.vip-badge').textContent = 'VIP' + level;
    const rows = $$('.profile-list li strong');
    rows[0].textContent = me.profile.aid;
    rows[1].textContent = coins(me.mainAvailable);
    rows[2].textContent = me.profile.phoneVerified ? me.profile.phone : '未綁定';
    const phoneBtn = $$('.profile-list li button')[2];
    phoneBtn.hidden = me.profile.phoneVerified;
    phoneBtn.onclick = () => phoneBindSheet();
    // LINE 列（個人頁最後一列）：未綁定時可以綁
    let lineRow = $('.profile-list [data-line-row]');
    if (!lineRow) {
      lineRow = document.createElement('li');
      lineRow.dataset.lineRow = '';
      lineRow.innerHTML = '<span>LINE</span><strong></strong><button class="mini-action">綁定</button>';
      $('.profile-list').appendChild(lineRow);
      $('button', lineRow).onclick = () => startLine('link');
    }
    $('strong', lineRow).textContent = me.profile.lineLinked ? (me.profile.lineFriend ? '已綁定・官方好友' : '已綁定') : '未綁定';
    $('button', lineRow).hidden = me.profile.lineLinked || !lineCfg?.enabled;
    // VIP 列：左邊目前等級，右邊與首頁相同的進度條（近 60 日投注）
    $('.vip-row > span').textContent = 'VIP ' + level;
    const vipBar = $('.vip-row .vip-progress');
    vipBar.setAttribute('aria-valuenow', pct);
    vipBar.setAttribute('aria-label', `VIP 進度 ${pct}%`);
    $('i', vipBar).style.width = pct + '%';
    $('.vip-row strong small').textContent = v.next ? `投注 ${coins(v.rollingWager)} / ${num(v.next.wagerThreshold)}・達標升 VIP ${v.next.level}` : `投注 ${coins(v.rollingWager)}・已達最高等級`;
    renderAvatars();
    $('.profile-list li button').onclick = () => navigator.clipboard?.writeText(me.profile.aid);
    // 錢包與商城
    $('.wallet-summary [data-g]').textContent = coins(me.mainAvailable);
    const walletNote = $('.wallet-summary > span');
    if (walletNote) walletNote.textContent = me.inGame ? `另有遊戲中 ${coins(me.inGame)} G幣：離開遊戲後回到主錢包` : 'G幣可自由下注與贈禮・D鑽可到 Club抽卡使用';
    $('.wallet-summary [data-dia]').textContent = num((me.diamonds || 0) + (me.boundDiamonds || 0));
    $('.shop-balance>span').textContent = 'VIP ' + level;
    $('.shop-balance [data-g]').textContent = coins(me.mainAvailable);
    $('.shop-balance [data-dia]').textContent = num((me.diamonds || 0) + (me.boundDiamonds || 0));
    if (!$('#walletLayer').hidden) renderWallet();
    if (!giftPrimed || !giftLayerEl.hidden) { giftPrimed = true; loadGift(); }
    syncLobby(level);
    // 所屬家族
    loadMail().catch(() => {});
    checkChatNotice().catch(() => {});
    loadMyFamily();
    loadReferral().catch(() => {});
    handleShareLink();
  }
  // 商城、Club抽卡（shop/gd-shop.js）購買或抽獎後更新餘額
  window.GDRefresh = refresh;

  // ---------- 商城：方案、訂單、付款在 shop/gd-shop.js（方案由後台設定），這裡只放付款結果的樣式 ----------
  const shopStyle = document.createElement('style');
  shopStyle.textContent = `
    .pay-result{margin-top:12px;border:1px solid #2fe39a;border-radius:14px;padding:12px;background:#0f2b2a;color:#f8faff;text-align:center;display:grid;gap:8px}
    .pay-result b{color:#2fe39a;font-size:18px}.pay-result small{color:#aeb8e8}
    .pay-result div{display:flex;gap:8px;justify-content:center}
    .pay-result button{border:0;border-radius:999px;padding:8px 16px;font:inherit;font-weight:900;cursor:pointer;background:linear-gradient(180deg,#ffd166,#f4a51c);color:#4a2b00}
    .pay-result button.ghost{background:#2b3566;color:#ffd166}
    .payment-demo:disabled{opacity:.6}`;
  document.head.appendChild(shopStyle);

  // ---------- 卡片市集（底標拍賣） ----------
  // 用 D鑽拍賣卡片：卡連星級、等級、經驗、剩餘戰鬥力一起賣（冷卻不重置），5 星不能交易。
  // 出價鑽石先由平台保管，被超過立刻退回；到期最高出價成交，可設直購價直接買下。出價跟送禮共用每日額度；市集手續費固定 5%（不分 VIP）。
  let marketView = 'buy';
  const OFFER_STATE = { OPEN: '拍賣中', SOLD: '已成交', CANCELLED: '已撤單', EXPIRED: '流標退回' };
  const growLine = (o) => (o.stars ? `${'★'.repeat(o.stars)}・Lv.${o.level}` : '');
  /** 養成成本：吃掉的同卡張數、經驗（換算投注 G）；買賣雙方拿來估價。 */
  const costLine = (o) => {
    const v = o.invested || {};
    const parts = [v.copies ? `吃 ${v.copies} 張同卡` : '', v.xp ? `經驗 ${num(v.xp)}（≈投注 ${num(v.wagerG)} G）` : ''].filter(Boolean);
    return parts.length ? `<br><small>養成成本：${parts.join('・')}</small>` : '';
  };
  const timeLeft = (iso) => {
    const ms = Date.parse(iso) - Date.now();
    if (ms <= 0) return '結算中';
    const h = Math.floor(ms / 3600000), m = Math.ceil((ms % 3600000) / 60000);
    return h ? `剩 ${h} 小時 ${m} 分` : `剩 ${m} 分`;
  };
  const cardLine = (o) => `<b>${esc(o.name)}</b> <small>${growLine(o)}</small><br><small>${esc(o.code)}・${esc(o.rarity)}・戰鬥力 ${num(o.power)}${o.powerLeft < o.power ? `（剩 ${num(o.powerLeft)}）` : ''}</small>`;
  // 卡面（後端連同掛單一起回）：列表畫縮圖，點了開卡冊的放大檢視看稀有度、戰鬥力
  let marketFaces = { meta: null, cards: {} };
  const mkCard = (o) => ({ ...(marketFaces.cards[o.cardId] || { id: o.cardId, code: o.code, name: o.name, rarity: o.rarity }), power: o.power, powerLeft: o.powerLeft ?? o.power, owned: true });
  const cardCell = (o, extra = '') => `<div class="mk-cardcell"><button type="button" class="mk-thumb" data-mk-zoom="${esc(o.id)}" aria-label="放大檢視 ${esc(o.name)}"></button><div>${cardLine(o)}${extra}</div></div>`;
  /** 把縮圖畫進 [data-mk-zoom] 按鈕，點了放大。 */
  async function fillThumbs(box, offers) {
    const byId = new Map(offers.map((o) => [o.id, o]));
    try { await window.GDCardsLoad?.(); } catch (err) { return console.warn('card art', err); }
    $$('[data-mk-zoom]', box).forEach(async (b) => {
      const o = byId.get(b.dataset.mkZoom);
      if (!o) return;
      const card = mkCard(o);
      b.onclick = () => window.GDCards.preview(card, marketFaces.meta, [card], {});
      try { b.replaceChildren(await window.GDCards.art(card, marketFaces.meta)); } catch (err) { console.warn('card art', err); }
    });
  }
  const priceCell = (o) => `${o.topBid ? `目前 <b>${num(o.topBid)}</b> D（${o.bidCount} 次）` : `底標 ${num(o.reserve)} D`}${o.buyout ? `<br><small>直購 ${num(o.buyout)} D</small>` : ''}<br><small>${o.status === 'OPEN' ? timeLeft(o.endsAt) : ''}${o.leading ? '・<b style="color:#2fe39a">你領先</b>' : ''}</small>`;
  async function renderMarket() {
    if (!me) return;
    const page = $('[data-gift-page="market"]');
    $$('[data-mk-view]', page).forEach((b) => b.classList.toggle('active', b.dataset.mkView === marketView));
    const rows = $('[data-mk-rows]', page);
    rows.innerHTML = '<tr><td colspan="3">讀取中…</td></tr>';
    if (marketView === 'buy') {
      const { offers, meta, cards } = await api.call('/market/offers');
      marketFaces = { meta, cards: cards || {} };
      rows.innerHTML = offers.length
        ? offers.map((o) => `<tr><td>${cardCell(o, costLine(o))}</td><td>${priceCell(o)}<br><small>賣家 ${esc(o.seller.nickname || o.seller.aid)}${o.reserved ? '・指定給你' : ''}</small></td><td>${o.seller.aid === me.profile.aid ? '<small>你的拍賣</small>' : `<button class="fam-btn" data-mk-buy="${esc(o.id)}">出價</button>`}</td></tr>`).join('')
        : '<tr><td colspan="3">目前沒有拍賣</td></tr>';
      $$('[data-mk-buy]', rows).forEach((b) => b.onclick = () => bidSheet(offers.find((o) => o.id === b.dataset.mkBuy)));
      fillThumbs(rows, offers);
      return;
    }
    const { selling, bought, bidding = [], meta, cards } = await api.call('/market/mine');
    marketFaces = { meta, cards: cards || {} };
    const sold = (o) => (o.status === 'SOLD' ? `<br><small>賣給 ${esc(o.soldToAid)}・實收 ${num((o.soldPrice ?? o.price) - (o.fee || 0))} D</small>` : '');
    const list = [
      ...bidding.map((o) => `<tr><td>${cardCell(o)}</td><td>${priceCell(o)}</td><td>${o.leading ? '<span class="gift-state">領先中</span>' : `<button class="fam-btn" data-mk-bid="${esc(o.id)}">被超過・加價</button>`}</td></tr>`),
      ...selling.map((o) => `<tr><td>${cardCell(o, `<br><small>#${esc(o.id.slice(0, 8))}</small>`)}</td><td>${o.status === 'OPEN' ? priceCell(o) : `底標 ${num(o.reserve)} D`}${o.buyerAid ? `<br><small>指定 ${esc(o.buyerAid)}</small>` : ''}${sold(o)}</td><td>${o.status === 'OPEN' ? (o.bidCount ? '<span class="gift-state">已有出價</span>' : `<button class="fam-btn ghost" data-mk-cancel="${esc(o.id)}">撤單</button>`) : `<span class="gift-state">${OFFER_STATE[o.status]}</span>`}</td></tr>`),
      ...bought.map((o) => `<tr><td>${cardCell(o, `<br><small>#${esc(o.id.slice(0, 8))}</small>`)}</td><td>得標 ${num(o.soldPrice ?? o.price)} D<br><small>賣家 ${esc(o.seller.nickname || o.seller.aid)}</small></td><td><span class="gift-state">已買入</span></td></tr>`),
    ];
    rows.innerHTML = list.length ? list.join('') : '<tr><td colspan="3">還沒有交易紀錄</td></tr>';
    fillThumbs(rows, [...bidding, ...selling, ...bought]);
    $$('[data-mk-bid]', rows).forEach((b) => b.onclick = () => bidSheet(bidding.find((o) => o.id === b.dataset.mkBid)));
    $$('[data-mk-cancel]', rows).forEach((b) => b.onclick = async () => {
      b.disabled = true;
      try { await api.call(`/market/offers/${b.dataset.mkCancel}/cancel`, { method: 'POST' }); toast('已撤單，卡片已退回卡冊'); renderMarket(); } catch (err) { toast(err.message); b.disabled = false; }
    });
  }
  /** 出價／直購。 */
  async function bidSheet(o) {
    if (!o) return;
    if (!me.profile.phoneVerified) return toast('請先綁定手機才能出價');
    const e = await api.call('/gifts/eligibility').catch((err) => (toast(err.message), null));
    if (!e) return;
    if (!e.canSend) return toast('VIP 2 以上才能在市集出價');
    const s = openSheet(`<h3>出價</h3><button type="button" class="mk-thumb big" data-mk-zoom="${esc(o.id)}" aria-label="放大檢視 ${esc(o.name)}"></button>
      <div class="gw-card"><div><small>卡片</small><b>${esc(o.name)} ${growLine(o)}</b></div><div><small>稀有度／戰鬥力</small><b>${esc(o.rarity)}・${num(o.power)}</b></div><div><small>剩餘戰鬥力</small><b>${num(o.powerLeft ?? o.power)}</b></div></div>
      <div class="gw-card"><div><small>底標</small><b>${num(o.reserve)} D</b></div><div><small>目前最高</small><b>${o.topBid ? num(o.topBid) + ' D' : '—'}</b></div><div><small>${timeLeft(o.endsAt)}</small><b>${o.bidCount} 次出價</b></div></div>
      ${costLine(o)}
      <input name="amount" type="number" min="${o.minBid}" step="1" value="${o.minBid}" placeholder="出價（D鑽）">
      <small>至少 ${num(o.minBid)} D（每次加 5%）。鑽石先由平台保管，被超過立刻退回；結束前 5 分鐘有人出價會延長。成交時手續費 ${((e.marketFeeBps ?? 500) / 100).toFixed(0)}% 由成交價內扣。今日剩餘額度 ${num(e.dailyRemaining)} D</small>
      <div style="display:flex;gap:8px"><button class="fam-btn" data-ok>出價</button>${o.buyout ? `<button class="fam-btn ghost" data-buyout>直購 ${num(o.buyout)} D</button>` : ''}</div>`);
    fillThumbs(s, [o]);
    const done = async (msg) => { s.hidden = true; toast(msg); await refresh(); renderMarket(); };
    $('[data-ok]', s).onclick = async (ev) => {
      const amount = Math.floor(Number($('[name=amount]', s).value));
      if (!(amount >= o.minBid)) return toast(`出價至少 ${num(o.minBid)} D鑽`);
      ev.target.disabled = true;
      try {
        const r = await api.call(`/market/offers/${o.id}/bid`, { method: 'POST', body: { amount }, idempotent: true });
        await done(r.bought ? `已直購 ${o.name}，卡片已放進卡冊` : `已出價 ${num(amount)} D，目前領先`);
      } catch (err) { toast(err.message); ev.target.disabled = false; }
    };
    const bo = $('[data-buyout]', s);
    if (bo) bo.onclick = async () => {
      bo.disabled = true;
      try { await api.call(`/market/offers/${o.id}/buy`, { method: 'POST', idempotent: true }); await done(`已買入 ${o.name}，卡片已放進卡冊`); } catch (err) { toast(err.message); bo.disabled = false; }
    };
  }
  async function sellSheet() {
    if (!requireLogin()) return;
    if (!me.profile.phoneVerified) return toast('請先綁定手機才能拍賣');
    const { cards } = await api.call('/me/cards');
    const mine = cards.filter((c) => c.owned && !c.song && !c.symbol);
    const ready = mine.filter((c) => !c.inUse && c.tradable !== false);
    if (!mine.length) return toast('卡冊裡還沒有卡片');
    if (!ready.length) return toast('只能拍賣沒在使用、4 星以下的卡');
    const opt = (c) => `<option value="${c.id}">${esc(c.name)}（${esc(c.rarity)}${c.stars ? `・${c.stars}★ Lv.${c.level}` : ''}・戰鬥力 ${num(c.power)}${c.copies > 1 ? `・持有 ${c.copies} 張` : ''}）</option>`;
    const s = openSheet(`<h3>拍賣卡片</h3><select name="card">${ready.map(opt).join('')}</select><div data-cost></div>
      <input name="reserve" type="number" min="1" step="1" placeholder="底標（D鑽）"><input name="buyout" type="number" min="1" step="1" placeholder="直購價（可不填）">
      <select name="hours"><option value="24">拍賣 24 小時</option><option value="48">拍賣 48 小時</option><option value="72" selected>拍賣 72 小時</option></select>
      <input name="to" inputmode="numeric" placeholder="指定買家 UID（可不填）">
      <small>卡連星級、等級、經驗、剩餘戰鬥力一起賣；你手上其他同卡會變回 1 星 1 級。沒人出價到期退回；有人出價後不能撤單。手續費固定 5% 由成交價內扣。</small><button class="fam-btn" data-ok>確認開拍</button>`);
    const sel = $('[name=card]', s), cost = $('[data-cost]', s);
    const showCost = () => { const c = ready.find((x) => x.id === Number(sel.value)); cost.innerHTML = c ? costLine(c) : ''; };
    sel.onchange = showCost; showCost();
    $('[data-ok]', s).onclick = async (ev) => {
      const reserve = Math.floor(Number($('[name=reserve]', s).value)), buyout = Math.floor(Number($('[name=buyout]', s).value)) || null;
      if (!(reserve > 0)) return toast('請輸入底標（整數 D鑽）');
      if (buyout !== null && buyout < reserve) return toast('直購價不能低於底標');
      ev.target.disabled = true;
      try {
        await api.call('/market/offers', { method: 'POST', body: { cardId: Number(sel.value), reserve, buyout, hours: Number($('[name=hours]', s).value), toAid: $('[name=to]', s).value.trim() || undefined } });
        s.hidden = true;
        toast('已開拍');
        marketView = 'mine';
        renderMarket();
      } catch (err) { toast(err.message); ev.target.disabled = false; }
    };
  }
  $$('[data-mk-view]').forEach((b) => b.addEventListener('click', () => { marketView = b.dataset.mkView; renderMarket().catch((err) => toast(err.message)); }));
  $('[data-mk-sell]')?.addEventListener('click', () => sellSheet().catch((err) => toast(err.message)));
  $('[data-gift-main="market"]')?.addEventListener('click', () => renderMarket().catch((err) => console.warn('market', err)));

  // ---------- 禮物 ----------
  const KYC_NAMES = ['未驗證', '已綁手機', '證件已驗證', '帳戶已驗證'];
  /** 雙幣 B 方案：G幣不能送，送禮用 D鑽。本次最多可送：今日剩餘額度、D鑽餘額、扣掉購買保護後的可送顆數，三者取小。 */
  const giftMax = (e) => Math.min(e.dailyRemaining, me.diamonds || 0, e.giftableNow ?? me.diamonds ?? 0);
  const releaseText = (iso) => {
    const d = new Date(iso);
    return isNaN(d) ? '7 天後' : d.toLocaleString('zh-TW', { timeZone: 'Asia/Taipei', month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit', hour12: false });
  };
  async function renderGiftRules() {
    if (!me) return;
    const page = $('[data-gift-subpage="rules"]');
    const e = await api.call('/gifts/eligibility');
    $('.gift-status b', page).textContent = e.canSend ? num(giftMax(e)) + ' D' : '0';
    $('.gift-status span', page).textContent = e.canSend ? `手續費 ${(e.feeBps / 100).toFixed(0)}%（由送出金額內扣）` : '目前 VIP 等級尚未開放贈禮';
    const m = (k, text) => { const el = $(`[data-m="${k}"]`, page); if (el) el.textContent = text; };
    m('cap', e.canSend ? num(e.dailyRemaining) + ' D' : 'VIP 2 開放');
    m('partners', e.canSend ? `${e.partnersUsed} / ${e.partnerCap} 人` : 'VIP 2 開放');
    // 有效投注只計本金投注（優惠G幣投注不計）
    m('today', e.todayValidWager === undefined ? '—' : coins(e.todayValidWager));
    m('total', e.validWager === undefined ? '—' : coins(e.validWager));
    // 送禮資格只看投注、不看儲值：近 60 日有效投注達 VIP 2 即可送禮
    m('need', e.canSend || !(e.remainingWager > 0) ? '0（已達標）' : coins(e.remainingWager));
    const needEl = $('[data-m="need"]', page);
    let detail = $('em', needEl.parentNode);
    if (!detail) { detail = document.createElement('em'); needEl.after(detail); }
    const v = me.vipProgress;
    detail.textContent = e.canSend ? `近 60 日有效投注 ${coins(v.rollingWager)}・VIP ${me.vip.level}` : `近 60 日有效投注 ${coins(v.rollingWager)}，達 VIP 2 即可送禮`;
    $('.gift-safe', page).textContent = `G幣只能玩、不能送；玩家之間只流通 D鑽與卡片。送禮資格只看有效投注：近 60 日有效投注達 VIP 2 即可送 D鑽。購買 D鑽後 ${e.depositHoldDays ?? 7} 天內，同額 D鑽暫時不能送出；每日可送額度取 VIP 與實名等級較低者。新註冊帳號 72 小時內，從其他玩家收到的 D鑽有上限（新帳號保護）。綁定鑽石（首購加贈、挖寶、簽到）只能抽卡、不能送。`;
    const phone = me.profile.phoneVerified;
    // 新帳號保護：註冊未滿 72 小時，從其他玩家收到的 G幣有上限
    m('receive', !phone ? '需綁定手機' : e.newAccount ? `新帳號保護・可再收 ${num(e.newAccount.receiveRemaining)} D` : '已開通');
    const recvEl = $('[data-m="receive"]', page);
    if (recvEl) {
      let em = $('em', recvEl.parentNode);
      if (!em) { em = document.createElement('em'); recvEl.after(em); }
      em.textContent = phone && e.newAccount ? `${releaseText(e.newAccount.until)} 起不再限制` : '';
    }
    // 儲值保護：近 N 天儲值的同額暫時不能送出；實名等級越高，每日可送越多
    m('hold', e.depositHeld > 0 ? num(e.depositHeld) + ' D' : '無');
    const holdEl = $('[data-m="hold"]', page);
    if (holdEl) {
      let em = $('em', holdEl.parentNode);
      if (!em) { em = document.createElement('em'); holdEl.after(em); }
      em.textContent = e.depositHeld > 0 && e.holdReleaseAt ? `${releaseText(e.holdReleaseAt)} 起陸續可送` : '';
    }
    m('kyc', KYC_NAMES[e.kycLevel] ?? '—');
    const kycEl = $('[data-m="kyc"]', page);
    if (kycEl) {
      let em = $('em', kycEl.parentNode);
      if (!em) { em = document.createElement('em'); kycEl.after(em); }
      em.textContent = e.kycDailyCap != null && e.vipDailyCap > e.kycDailyCap ? `每日最多 ${num(e.kycDailyCap)} D，完成實名可提高` : '';
    }
    const lock = $('.gift-lock', page);
    lock.className = 'gift-lock';
    if (!phone) { lock.innerHTML = '<strong>請先綁定手機</strong><span>綁定手機後才能贈禮與私訊。</span>'; return; }
    if (!e.canSend) {
      // 顯示目前進度：VIP 依近 60 日有效投注升級，達 VIP 2 即可贈禮
      const v = me.vipProgress;
      const need = v && v.next ? `近 60 日有效投注 ${coins(v.rollingWager)} / ${num(v.next.wagerThreshold)}，達標升 VIP ${v.next.level}` : '';
      lock.innerHTML = `<strong>VIP 2 以上即可贈禮（目前 VIP ${me.vip.level}）</strong><span>${need || 'VIP 依近 60 日有效投注升級。'}</span>`;
      return;
    }
    lock.className = 'gift-lock gd-send';
    lock.innerHTML = '<strong>四步驟安全送 D鑽</strong><span>確認對象 → 輸入顆數 → 確認明細 → 完成</span><br><button type="button">開始送禮</button>';
    $('button', lock).onclick = () => giftWizard();
  }

  /** 送禮（送禮精靈第 3 步）；成功回傳結果，失敗顯示原因並回傳 null。 */
  async function sendGift(toAid, amount) {
    try {
      const r = await api.call('/gifts', { method: 'POST', body: { toAid, amount }, idempotent: true });
      await refresh();
      return r;
    } catch (err) { toast(err.message); return null; }
  }

  const nativeRenderGiftCenter = window.renderGiftCenter;
  window.renderGiftCenter = async function () {
    if (!me) return nativeRenderGiftCenter();
    const direction = giftDirection;
    const { gifts } = await api.call('/gifts?direction=' + direction);
    giftCenterRows.innerHTML = gifts.map((g) => {
      const other = direction === 'send' ? g.receiver_nickname || g.receiver_aid : g.sender_nickname || g.sender_aid;
      const actions = g.kind === 'INVITE_BONUS' ? `入會D鑽<br>${g.status === 'PENDING' ? '等待入會' : esc(GIFT_STATUS[g.status])}`
        : g.status !== 'PENDING' ? esc(GIFT_STATUS[g.status])
        : direction === 'receive' ? `<button class="gd-act" data-gift="${esc(g.id)}" data-act="accept">接受</button><button class="gd-act gray" data-gift="${esc(g.id)}" data-act="reject">拒收</button>`
        : `${GIFT_STATUS.PENDING}<br><button class="gd-act gray" data-gift="${esc(g.id)}" data-act="cancel">撤回</button>`;
      return `<tr><td>${esc(g.id.slice(0, 8).toUpperCase())}<br>${time(g.created_at)}</td><td>${esc(other)}<br>${num(direction === 'send' ? g.amount : g.receive_amount)} D</td><td class="gift-state">${actions}</td></tr>`;
    }).join('') || '<tr><td colspan="3">目前沒有紀錄</td></tr>';
    $$('[data-gift]', giftCenterRows).forEach((b) => (b.onclick = async () => {
      try { await api.call(`/gifts/${b.dataset.gift}/${b.dataset.act}`, { method: 'POST' }); await refresh(); renderGiftCenter(); } catch (err) { toast(err.message); }
    }));
  };

  const GIFT_RANGES = [['today', '今天'], ['7d', '近7日'], ['30d', '近1月']];
  /** 收贈紀錄：期間篩選、贈送／收到合計與明細。 */
  async function renderGiftHistory(range = 'today') {
    if (!me) return;
    const page = $('[data-gift-subpage="history"]');
    let head = $('[data-gift-range-head]', page);
    if (!head) {
      page.insertAdjacentHTML('afterbegin', `<div data-gift-range-head><div class="gift-center-tabs">${GIFT_RANGES.map(([k, t]) => `<button class="gift-center-tab" data-gift-range="${k}">${t}</button>`).join('')}</div><div class="gift-metrics"><div class="gift-metric"><small>贈送合計</small><b data-sum="sent">0</b></div><div class="gift-metric"><small>收到合計</small><b data-sum="received">0</b></div></div></div>`);
      head = $('[data-gift-range-head]', page);
      $$('[data-gift-range]', head).forEach((b) => (b.onclick = () => renderGiftHistory(b.dataset.giftRange)));
    }
    $$('[data-gift-range]', head).forEach((b) => b.classList.toggle('active', b.dataset.giftRange === range));
    const h = await api.call('/gifts/history?range=' + range);
    $('[data-sum="sent"]', head).textContent = `${num(h.sent.amount)} D（${h.sent.count} 筆）`;
    $('[data-sum="received"]', head).textContent = `${num(h.received.amount)} D（${h.received.count} 筆）`;
    $('tbody', page).innerHTML = h.gifts.map((g) => {
      const out = g.direction === 'send';
      return `<tr><td>${esc(g.id.slice(0, 8).toUpperCase())}<br>${time(g.created_at)}</td><td>${esc(out ? g.receiver_nickname || g.receiver_aid : g.sender_nickname || g.sender_aid)}<br>${num(out ? g.amount : g.receive_amount)} D</td><td>${g.kind === 'INVITE_BONUS' ? '入會D鑽・' : ''}${out ? '送出' : '收到'}・${esc(GIFT_STATUS[g.status])}</td></tr>`;
    }).join('') || '<tr><td colspan="3">這段期間沒有紀錄</td></tr>';
    $('.gift-info', page).textContent = '含家族入會D鑽；合計只計已完成（對方已接受）的紀錄，時間以台灣時間計算。';
  }

  /** 上方錢包的限制點數、待收禮物（原本禮物頁的「錢包」分頁）。 */
  async function renderWalletMetrics() {
    if (!me) return;
    const page = $('#walletLayer');
    const [promos, received] = await Promise.all([myPromotions().catch(() => null), api.call('/gifts?direction=receive').catch(() => null)]);
    // 限制點數：優惠鎖定錢包＋卡片免費投注贏分（真錢投注依流水倍數解鎖）
    if (promos) $('[data-w="locked"]', page).textContent = coins(promos.reduce((n, p) => n + p.balance.total, 0) + (me.cardLocked || 0));
    if (received) {
      const pending = received.gifts.filter((g) => g.status === 'PENDING');
      $('[data-w="pending"]', page).textContent = pending.length ? `${num(pending.reduce((n, g) => n + g.receive_amount, 0))} D（${pending.length} 筆）` : '0';
    }
  }

  /** 禮物頁資料：開啟時、登入後與每次更新會員資料時預先讀好，打開就不會先看到舊畫面。 */
  const giftLayerEl = $('#giftLayer');
  const loadGift = () => { renderGiftRules().catch((err) => console.warn('gift', err)); };
  // 待收禮物 → 禮物中心
  $('[data-w-pending]', $('#walletLayer')).onclick = () => { $('#walletLayer').hidden = true; $('#openGift').click(); $('[data-gift-sub="center"]')?.click(); };
  $('#openGift').addEventListener('click', () => { if (!requireLogin()) return; loadGift(); });
  $$('.gift-subtab').forEach((tab) => tab.addEventListener('click', () => { if (tab.dataset.giftSub === 'history') renderGiftHistory(); }));

  // ---------- 家族 ----------
  const familyStyle = document.createElement('style');
  familyStyle.textContent = `
    .fam-actions{display:flex;flex-wrap:wrap;gap:8px;justify-content:center;padding:0 12px 12px}
    .fam-btn{font:inherit;font-weight:900;border:0;border-radius:10px;padding:9px 14px;cursor:pointer;background:linear-gradient(180deg,#ffd166,#e39b16);color:#4b251b;position:relative}
    .fam-btn.ghost{background:#222b57;color:#ffd166;border:1px solid #ffd16688}
    .fam-btn.danger{background:#3a1430;color:#ff8fb8;border:1px solid #ff3d9e66}
    .fam-badge{position:absolute;top:-6px;right:-6px;min-width:18px;height:18px;border-radius:9px;background:#ff3d9e;color:#fff;font-size:11px;line-height:18px;padding:0 4px}
    .fam-form{display:grid;gap:10px;max-width:420px;margin:0 auto;padding:6px 4px;text-align:left}
    .fam-form label{display:grid;gap:4px;color:#aeb8e8;font-size:13px}
    .fam-form input{font:inherit;padding:10px;border-radius:10px;border:1px solid #4d5688;background:#0d1430;color:#f8faff}
    .fam-crests{display:flex;flex-wrap:wrap;gap:6px}
    .fam-crests button{width:42px;height:42px;border-radius:50%;border:2px solid #4d5688;background:#151d42;font-size:20px;cursor:pointer}
    .fam-crests button.on{border-color:#ffd166;box-shadow:0 0 8px #ffd166}
    .fam-note{color:#aeb8e8;font-size:12px;text-align:center;margin:4px 0 0}
    .clan-member{background:#151d42;color:#f8faff;border:1px solid #2c3566}
    .clan-member .fam-who{display:flex;align-items:center;gap:8px;text-align:left;background:none;border:0;color:inherit;font:inherit;cursor:pointer;padding:0}
    .clan-member .fam-who b{font-weight:900}
    .clan-member .fam-uid{color:#ffd166;text-decoration:underline;font-size:12px}
    .clan-member small{color:#aeb8e8}
    .fam-dot{width:8px;height:8px;border-radius:50%;background:#59607f;flex:none}
    .fam-dot.on{background:#2fe39a;box-shadow:0 0 6px #2fe39a}
    .fam-role{font-size:11px;border-radius:6px;padding:1px 6px;background:#783dff55;color:#d9c8ff}
    .fam-section{padding:4px 12px 12px}
    .fam-section h4{margin:6px 0 8px;color:#ffd166}
    .fam-war{display:flex;align-items:center;justify-content:space-between;gap:10px;border:1px solid #6a4b16;border-radius:14px;padding:10px 12px;background:linear-gradient(135deg,#3a2608,#1a1430)}
    .fam-war b{color:#ffd166;font-size:20px}.fam-war small{display:block;color:#d9c79a;font-size:12px}
    .war-row{display:grid;grid-template-columns:34px 1fr auto;gap:8px;align-items:center;padding:7px 4px;border-bottom:1px solid #2b3566}
    .war-row.me{background:none;border-radius:8px;border-image:url(icons/popup/row_frame.webp) 70 fill/14px stretch}
    .war-medal img{width:30px;height:30px;object-fit:contain;display:block;margin:auto}
    .war-title{position:relative;aspect-ratio:3/1;margin:-12px -6px -4px;background:url(icons/popup/war_title.webp) center/contain no-repeat}.war-title b{position:absolute;left:0;right:0;top:59%;transform:translateY(-50%);font-size:clamp(16px,5vw,21px);color:#ffe9a8;text-shadow:0 2px 3px #2a0650,0 0 8px #000a;letter-spacing:2px}
    .war-row em{font-style:normal;font-weight:900;color:#ffd166;text-align:center}
    .war-row small{color:#8d97c7}
    .war-row{grid-template-columns:30px 40px 1fr auto}.war-row.plain{grid-template-columns:30px 1fr auto}.war-crest{width:40px;height:40px;display:grid;place-items:center;font-size:24px}.war-crest img{width:100%;height:100%;object-fit:contain}
    .war-row .war-name{display:grid;gap:1px;min-width:0;text-align:left}.war-row .war-name b{color:#fff;font-size:14px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.war-row .war-name small{font-size:11px}.war-row>b{color:#ffd166;font-size:14px}
    .war-row .war-prize{color:#ff8fd0}.war-head{display:grid;grid-template-columns:repeat(3,1fr);gap:6px;margin:6px 0 10px}.war-head div{border-radius:10px;background:#1b2250;border:1px solid #35406d;padding:7px 4px;text-align:center}.war-head small{display:block;color:#8d97c7;font-size:11px}.war-head b{color:#ffd166;font-size:15px}
    .war-how{border:1px solid #4d5688;border-radius:12px;background:#111838;padding:8px 10px;margin:0 0 10px}.war-how summary{cursor:pointer;color:#ffd166;font-weight:900}.war-steps{display:grid;grid-template-columns:repeat(4,1fr);gap:5px;margin:8px 0 2px}.war-steps figure{margin:0;display:grid;gap:3px;text-align:center}.war-steps img{width:100%;aspect-ratio:1;border-radius:9px;border:1px solid #ffd16655;object-fit:cover;display:block}.war-steps b{display:block;color:#ffd166;font-size:11px}.war-steps small{display:block;color:#aeb8e8;font-size:10px}.war-how ol{margin:6px 0 0;padding-left:20px;text-align:left;color:#d7ddff;font-size:12px;line-height:1.7}
    .player-head{display:grid;justify-items:center;gap:4px}.player-head small{display:block;opacity:.9}
    .player-info div{background:#1b2250;border:1px solid #35406d}.player-info small{color:#aeb8e8}.player-info b{color:#ffd166;word-break:break-all}
    .fam-apply{display:flex;justify-content:space-between;align-items:center;gap:8px;background:#151d42;border-radius:9px;padding:8px 10px;margin-bottom:6px}
    .fam-sheet,.gd-chat{position:fixed;inset:0;z-index:80;display:grid;place-items:center;padding:16px;background:#050817d9}
    .fam-sheet[hidden],.gd-chat[hidden]{display:none}
    .fam-sheet{z-index:90}
    .fam-btn:disabled{opacity:.45;cursor:not-allowed}
    .gd-chat form[hidden]{display:none}
    .fam-sheet>div{width:min(360px,100%);background:#120d3a;border:0;border-radius:18px;border-image:url(icons/popup/modal_frame.webp) 108 fill/54px/10px stretch;padding:24px 22px;display:grid;gap:10px;color:#f8faff;text-align:center}
    .fam-sheet h3{margin:0;color:#ffd166}
    .fam-sheet input{font:inherit;padding:10px;border-radius:10px;border:1px solid #4d5688;background:#0d1430;color:#f8faff}
    .gd-chat>div{width:min(460px,100%);height:min(640px,calc(100dvh - 32px));display:flex;flex-direction:column;background:linear-gradient(155deg,#171f49,#0d1430);border:2px solid #783dff;border-radius:22px;overflow:hidden;color:#f8faff}
    .gd-chat header{display:flex;align-items:center;gap:8px;padding:10px 12px;background:linear-gradient(100deg,#783dff,#ff3d9e 60%,#ff8a3d)}
    .gd-chat header b{flex:1;text-align:center}
    .gd-chat header button{border:0;background:#0003;color:#fff;border-radius:8px;padding:6px 10px;font:inherit;font-weight:900;cursor:pointer}
    .gd-chat .chat-body{flex:1;overflow:auto;padding:12px;display:flex;flex-direction:column;gap:8px}
    .gd-chat .msg{max-width:78%;align-self:flex-start;background:#222b57;border-radius:12px 12px 12px 4px;padding:8px 10px;white-space:pre-wrap;word-break:break-word}
    .gd-chat .msg.mine{align-self:flex-end;background:#783dff;border-radius:12px 12px 4px 12px}
    .gd-chat .msg small{display:block;color:#ffffffaa;font-size:11px;margin-bottom:2px}
    .gd-chat .conv{display:flex;justify-content:space-between;gap:8px;align-items:center;text-align:left;background:#151d42;border:1px solid #2c3566;border-radius:10px;padding:10px;color:inherit;font:inherit;cursor:pointer}
    .gd-chat .conv small{display:block;color:#aeb8e8;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;max-width:240px}
    .gd-chat form{display:flex;gap:8px;padding:10px;border-top:1px solid #35406d}
    .gd-chat form input{flex:1;width:0;font:inherit;padding:10px;border-radius:10px;border:1px solid #4d5688;background:#0d1430;color:#f8faff}
    .clan-detail .clan-back{position:static;display:block;margin:10px 12px}
    .promo-bar{height:8px;border-radius:99px;background:#ffffff1f;overflow:hidden;margin:2px 0}
    .promo-bar i{display:block;height:100%;background:linear-gradient(90deg,#783dff,#ff3d9e)}
    .gd-chat .msg.sys{align-self:center;max-width:90%;background:#ffffff14;border-radius:999px;padding:5px 12px;font-size:12px;color:#c9d0f5;text-align:center}
    .gd-chat .msg.sys.join{background:linear-gradient(90deg,#783dff55,#ff3d9e55);color:#ffe7a3}
    .gd-chat .msg.sys small{display:inline;margin:0 0 0 6px}
    .gd-chat .emoji-panel{display:grid;grid-template-columns:repeat(8,1fr);gap:2px;padding:8px 10px;border-top:1px solid #35406d;background:#0d1430}
    .gd-chat .emoji-panel[hidden]{display:none}
    .gd-chat .emoji-panel button{border:0;background:none;font-size:22px;padding:4px;border-radius:8px;cursor:pointer}
    .gd-chat .emoji-panel button:hover{background:#ffffff1a}
    .gd-chat .emoji-btn{border:1px solid #4d5688;background:#151d42;border-radius:10px;font-size:20px;padding:0 8px;cursor:pointer}
    .fam-check{display:flex;align-items:center;gap:6px;font-size:13px}
    .fam-stepper{display:grid;grid-template-columns:48px 1fr 48px;align-items:center;gap:8px}
    .fam-stepper b{text-align:center;font-size:18px;color:#ffd166}
    .fam-stepper button{height:40px;border:1px solid #ffd166;border-radius:10px;background:#222b57;color:#ffd166;font-size:16px;cursor:pointer}
    .fam-stepper button:disabled{opacity:.35;cursor:default}
    .gd-chat .chat-safe{font-size:11px;color:#aeb8e8;text-align:center;padding:6px 10px 0}
    .fam-notice{position:relative;margin:2px 14px 12px;background:#fff6d6;color:#5a3418;border-radius:14px;padding:10px 12px;font-size:13px;text-align:left;white-space:pre-wrap;word-break:break-word}
    .fam-notice:before{content:"";position:absolute;top:-8px;left:30px;border:8px solid transparent;border-top:0;border-bottom-color:#fff6d6}
    .fam-notice b{color:#b3261e}
    .fam-notice button{float:right;border:0;border-radius:8px;background:#b3261e;color:#fff;font:inherit;font-size:12px;padding:2px 8px;cursor:pointer}
    .fam-contrib{display:grid;grid-template-columns:repeat(4,1fr);gap:6px}
    .fam-contrib div{background:#151d42;border-radius:10px;padding:8px 4px;text-align:center}
    .fam-contrib small{display:block;color:#aeb8e8;font-size:11px}
    .fam-contrib b{color:#ffd166;font-size:13px;display:block;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
    .fam-contrib div{min-width:0}
    .clan-member .fam-contrib-n{white-space:nowrap;flex:none;margin-left:8px}
    .clan-member .fam-role{white-space:nowrap;display:inline-block}
    .clan-member .fam-who{min-width:0;flex:1}
    .gd-inbox-title{margin:14px 2px 6px;color:#ffd166;font-size:14px}
    .fam-state{font-size:11px;color:#2fe39a}.fam-state.today{color:#ffd166}.fam-state.off{color:#7d84a6}
    .fam-sheet textarea{font:inherit;padding:10px;border-radius:10px;border:1px solid #4d5688;background:#0d1430;color:#f8faff;min-height:90px;resize:vertical}
    .gd-tabs{display:flex;gap:6px;position:sticky;top:-12px;background:#121a3f;padding:4px 0 8px;z-index:1}
    .gd-tabs button{flex:1;border:1px solid #4d5688;border-radius:10px;background:#151d42;color:#aeb8e8;font:inherit;font-weight:900;padding:8px 4px;cursor:pointer}
    .gd-tabs button.on{background:#783dff;color:#fff;border-color:#783dff}
    .gd-search{display:flex;gap:6px}.gd-search input{flex:1;width:0;font:inherit;padding:10px;border-radius:10px;border:1px solid #4d5688;background:#0d1430;color:#f8faff}
    .gw-steps{display:grid;grid-template-columns:repeat(4,1fr);gap:4px;font-size:11px;color:#7d84a6}
    .gw-steps span{border-top:3px solid #35406d;padding-top:4px}.gw-steps span.on{color:#ffd166;font-weight:900;border-color:#ffd166}
    .gw-card{background:#151d42;border-radius:12px;padding:10px 12px;text-align:left;display:grid;gap:6px}
    .gw-card div{display:flex;justify-content:space-between;gap:8px}.gw-card small{color:#aeb8e8}.gw-card b{color:#ffd166}
    /* ---- 家族面板：GD 夜店風（美術 family/*.webp） ---- */
    .clan-card{background:linear-gradient(180deg,#0d1430cc,#0d1430ee),url(family/bg.webp) center/cover}
    .clan-detail{background:linear-gradient(180deg,#0d1430aa,#0d1430f0),url(family/bg.webp) center/cover;color:#f8faff}
    .clan-detail-head{position:relative;padding:34px 16px 20px;background:linear-gradient(180deg,#0d143022 40%,#0d1430f2),url(family/banner.webp) center top/cover;color:#fff;text-shadow:0 2px 6px #000c}
    .clan-detail-head h3{font-size:22px;color:#ffe7a3;letter-spacing:1px}
    .clan-detail-head span{color:#d9c8ff}
    .clan-crest{position:relative;overflow:visible;background:radial-gradient(circle,#3a1c7a,#120c33 72%);border:0}
    .clan-crest img{position:relative;z-index:1;width:78%;height:78%;margin:11%;object-fit:contain;filter:drop-shadow(0 2px 4px #000a)}
    .clan-crest[data-tier]:after{content:'';position:absolute;inset:-22%;z-index:2;pointer-events:none;background:url(family/frame_bronze.webp) center/contain no-repeat}
    .clan-crest[data-tier=silver]:after{background-image:url(family/frame_silver.webp)}
    .clan-crest[data-tier=gold]:after{inset:-24% -44%;background-image:url(family/frame_gold.webp)}
    .clan-detail-head .clan-crest{width:84px;height:84px;margin:4px auto 16px;border:0;font-size:40px}
    .clan-row{grid-template-columns:64px 1fr auto;padding:12px 14px;border:1px solid #3a3f7a;background:linear-gradient(100deg,#1b1f52,#121a3fee)}
    .clan-row .clan-crest{width:46px;height:46px;margin:auto;font-size:22px}
    .clan-row b{color:#fff;font-size:17px}
    .clan-row small{color:#aeb8e8}
    .clan-detail-stats{gap:8px;padding:6px 14px 14px}
    .clan-detail-stats div{position:relative;background:linear-gradient(160deg,#22296099,#141b42ee);border:1px solid #4d5688;border-radius:14px;padding:44px 6px 10px;box-shadow:inset 0 0 14px #783dff33}
    .clan-detail-stats div:before{content:'';position:absolute;top:6px;left:50%;width:44px;height:34px;transform:translateX(-50%);background:url(family/icon_level.webp) center/contain no-repeat}
    .clan-detail-stats div:nth-child(2):before{background-image:url(family/icon_rep.webp)}
    .clan-detail-stats div:nth-child(3):before{background-image:url(family/icon_members.webp)}
    [data-clan-panel=mine] .clan-detail-stats div:nth-child(3):before{background-image:url(family/crest_coins.webp)}
    .clan-detail-stats small{color:#aeb8e8}
    .clan-detail-stats b{color:#ffd166;font-size:20px;text-shadow:0 0 8px #ffd16655}
    .clan-members h4{color:#ffd166}
    .clan-member{border-radius:12px;background:#151d42e6}
    .clan-member.leader{border-color:#ffd16699;box-shadow:inset 0 0 12px #ffd16622}
    .clan-member .fam-contrib-n{color:#ffd166}
    .fam-role{border-radius:0;padding:10px 12px 4px 22px;margin-left:2px;color:#fff;font-weight:900;text-shadow:0 1px 2px #000a;background:url(family/badge_member.webp) center/100% 100% no-repeat}
    .fam-role.leader{background-image:url(family/badge_leader.webp);color:#ffe7a3;text-shadow:0 1px 2px #000}
    .fam-role.vice{background-image:url(family/badge_vice.webp)}
    .fam-notice{background:linear-gradient(135deg,#2a1756,#1a1640);color:#e6e9ff;border:1px solid #ff3d9e55;box-shadow:0 0 12px #ff3d9e22}
    .fam-notice:before{border-bottom-color:#ff3d9e88}
    .fam-notice b{color:#ff8fd0}
    .fam-notice button{background:#ff3d9e}
    .clan-empty{color:#aeb8e8}
    .clan-empty .crest{width:min(260px,70vw);height:180px;border:0;border-radius:0;background:url(family/empty.webp) center/contain no-repeat}
    .clan-empty .crest>*{display:none}
    .clan-empty strong{color:#ffd166}
    .clan-search input{background:#0d1430;border:1px solid #4d5688;color:#f8faff}
    .clan-search input::placeholder{color:#7d84a6}
    /* ---- 排行榜：GD 夜店風 ---- */
    .rank-card{background:linear-gradient(180deg,#0d1430cc,#0d1430ee),url(family/bg.webp) center/cover}
    .rank-tabs{background:#111838;border-color:#35406d}
    .rank-heading{color:#aeb8e8}
    .rank-subtabs{display:grid;grid-template-columns:repeat(4,1fr);gap:8px;margin:0 0 6px}
    .rank-subtabs .fam-btn{background:#1b2250;color:#aeb8e8;border:1px solid #4d5688}
    .rank-subtabs .fam-btn.on{background:linear-gradient(100deg,#783dff,#ff3d9e);color:#fff;border-color:#ff6ec7;box-shadow:0 0 12px #ff3d9e66}
    .glory-me{display:grid;grid-template-columns:76px 1fr;gap:12px;align-items:center;padding:12px;border:1px solid #ff6ec7;border-radius:16px;background:linear-gradient(135deg,#2a1f6a,#141b42 70%);box-shadow:inset 0 0 22px #ff3d9e33}
    .glory-badge{width:76px;height:76px;border-radius:50%;display:grid;place-items:center;font-size:40px;background:radial-gradient(circle,#3a2f8a,#141b42);border:3px solid #ffd166;box-shadow:0 0 14px #ffd16666}.glory-badge img{width:100%;height:100%;object-fit:contain}
    .glory-me b{font-size:20px;color:#ffd166}.glory-me small{display:block;color:#aeb8e8;font-size:12px;line-height:1.5}
    .glory-bar{height:8px;border-radius:5px;background:#0b1030;overflow:hidden;margin:6px 0 2px}.glory-bar i{display:block;height:100%;background:linear-gradient(90deg,#783dff,#ff3d9e,#ffd166)}
    .glory-src{display:grid;grid-template-columns:repeat(4,1fr);gap:6px;margin:8px 0}.glory-src span{border-radius:10px;background:#1b2250;border:1px solid #35406d;padding:6px 2px;text-align:center;font-size:11px;color:#aeb8e8}.glory-src b{display:block;font-size:15px;color:#fff}
    .glory-tiers{display:grid;grid-template-columns:repeat(3,1fr);gap:6px;margin:6px 0}.glory-tiers span{border-radius:10px;background:#151d42;border:1px solid #35406d;padding:6px;font-size:11px;color:#aeb8e8;text-align:center}.glory-tiers span.on{border-color:#ffd166;color:#ffd166;box-shadow:0 0 8px #ffd16655}.glory-tiers b{display:block;color:#fff;font-size:13px}.glory-ti{display:block;width:44px;height:44px;margin:0 auto 2px}.glory-ti img{width:100%;height:100%;object-fit:contain}
    .rank-top3{align-items:end;gap:10px;margin:8px 0 14px}
    .rank-podium{position:relative;display:grid;justify-items:center;gap:2px;padding:16px 6px 12px;border:1px solid #4d5688;border-radius:16px;background:linear-gradient(180deg,#23296a,#141b42);color:#e6e9ff;box-shadow:inset 0 0 18px #783dff33}
    .rank-podium:nth-child(1){order:2;padding-top:22px;border-color:#ffd166;background:linear-gradient(180deg,#4a2a6e,#1b1640);box-shadow:0 0 18px #ffd16655,inset 0 0 20px #ffd16633}
    .rank-podium:nth-child(2){order:1;border-color:#c9d2ff}
    .rank-podium:nth-child(3){order:3;border-color:#d08a55}
    .rank-podium .clan-crest{width:52px;height:52px;margin:6px 0 10px;font-size:26px}
    .rank-podium:nth-child(1) .clan-crest{width:64px;height:64px;font-size:32px}
    .rank-podium strong{font-size:22px;color:#ffd166;text-shadow:0 0 10px #ffd16688}
    .rank-podium strong.medal{width:44px;height:44px;margin:-4px 0 2px;font-size:0;background:url(family/medal_1.webp) center/contain no-repeat}
    .rank-podium:nth-child(1) strong.medal{width:54px;height:54px}
    .rank-podium:nth-child(2) strong.medal{background-image:url(family/medal_2.webp)}
    .rank-podium:nth-child(3) strong.medal{background-image:url(family/medal_3.webp)}
    .rank-podium:nth-child(2) strong{color:#e3e8ff;text-shadow:0 0 10px #c9d2ff88}
    .rank-podium:nth-child(3) strong{color:#f0a66e;text-shadow:0 0 10px #d08a5588}
    .rank-podium small{max-width:100%;color:#c9d0f5}
    .rank-podium b{color:#ffd166;font-size:17px}
    .rank-row{background:#151d42e6;border:1px solid #2c3566;box-shadow:none;color:#f8faff}
    .rank-number{color:#ff8fd0}
    .rank-avatar{background:radial-gradient(circle,#3a1c7a,#120c33 72%)}
    .rank-avatar img{width:80%;height:80%;margin:10%;object-fit:contain}
    .rank-row small{color:#aeb8e8}
    .rank-score{color:#ffd166}`;
  document.head.appendChild(familyStyle);
  clanDetail.prepend($('#clanBack'));

  /** 後端家族資料轉成主程式 clans 的格式（多一欄 id 供查詢明細）。 */
  async function loadClans() {
    if (!me) return;
    const { families } = await api.call('/families');
    clans.splice(0, clans.length, ...families.map((f) => [f.name, f.crest || '⚔️', String(f.level), num(f.exp), `${f.member_count} / ${f.max_members}`, f.slogan || '', f.id]));
    rankData.family = families.map((f) => [f.name, f.crest || '⚔️', num(f.exp), '', 0, [['家族聲望', num(f.exp)], ['家族等級', `Lv.${f.level}`], ['成員', `${f.member_count} / ${f.max_members}`], ['口號', f.slogan || '—']]]);
  }

  window.showClan = async function (c) {
    const f = await api.call('/families/' + c[6]);
    $('#detailCrest').innerHTML = familyIcon(esc(f.crest || '⚔️'));
    $('#detailCrest').dataset.tier = crestTier(f.level);
    $('#detailName').textContent = f.name;
    $('#detailSlogan').textContent = f.slogan || '';
    $('#detailLevel').textContent = f.level;
    $('#detailRep').textContent = num(f.exp);
    $('#detailMembers').textContent = `${f.members.length} / ${f.max_members}`;
    const apply = me && !me.family ? `<div class="fam-actions"><button class="fam-btn" data-apply="${esc(f.id)}">申請加入</button></div>` : '';
    $('#clanMembers').innerHTML = noticeBubble(f, false) + apply + memberRows(f.members, false);
    bindMemberRows($('#clanMembers'));
    const btn = $('[data-apply]', $('#clanMembers'));
    if (btn) btn.onclick = async () => {
      try { await api.call(`/families/${btn.dataset.apply}/applications`, { method: 'POST' }); toast('已送出申請，等待家族長審核'); } catch (err) { toast(err.message); }
    };
    clanDetail.hidden = false;
  };

  const memberState = (m) => (m.online ? '<span class="fam-state">在線</span>' : m.today ? '<span class="fam-state today">今日</span>' : '<span class="fam-state off">離線</span>');

  /** 成員列表（依貢獻排序，族長戴皇冠）；點 UID 開啟私訊／送禮（自己除外）。 */
  const memberRows = (members, manage) => members.map((m) => `<div class="clan-member${m.role === 'LEADER' ? ' leader' : ''}">
      <button class="fam-who" data-member="${esc(m.aid)}" data-name="${esc(m.nickname || m.aid)}" data-role="${m.role}"${manage ? ' data-manage' : ''}>
        <i class="fam-dot${m.online ? ' on' : ''}"></i><span><b>${esc(m.nickname || 'GD會員')}</b> <span class="fam-role ${String(m.role).toLowerCase()}">${ROLE[m.role]}</span><br><span class="fam-uid">UID ${esc(m.aid)}</span>　<small>VIP ${m.vip_level}</small>　${memberState(m)}</span>
      </button><small class="fam-contrib-n">貢獻 ${num(m.contribution)}</small></div>`).join('');

  /** 會長公告泡泡；editable 時顯示編輯按鈕。 */
  const noticeBubble = (f, editable, mine=false) => `<div class="fam-notice"><b><img class="gd-hico-in" src="family/icon_notice.webp" alt=""> 會長公告</b>${editable ? '<button data-notice>編輯</button>' : ''}<br>${esc(f.notice || (mine ? '需要高山市資源跟多餘的 E POWER' : '家族長尚未發布公告'))}</div>`;

  // 家族戰：每週比家族成員的有效投注，前幾名發 D鑽，依成員流水比例直接發給成員
  const warLeft = (iso) => { const ms = Math.max(0, Date.parse(iso) - Date.now()); const d = Math.floor(ms / 86_400_000), h = Math.floor((ms % 86_400_000) / 3_600_000); return d ? `${d} 天 ${h} 小時` : `${h} 小時`; };
  /** 家族戰玩法（家族頁、排行榜共用） */
  const warHow = (w, open) => `<details class="war-how"${open ? ' open' : ''}><summary>週結算規則</summary><div class="war-steps">${[['加入家族', '自動參戰'], ['一起投注', '累積流水'], ['前三名', '週一結算'], ['分 D鑽', '依貢獻發']].map(([a, b], i) => `<figure><img src="icons/popup/war_how_${i + 1}.webp" alt="" loading="lazy"><figcaption><b>${a}</b><small>${b}</small></figcaption></figure>`).join('')}</div><ol>
      <li>加入家族就自動參戰，不用報名。</li>
      <li>每週一 00:00 到週日 24:00，成員的有效投注加總成「家族流水」（優惠金幣、卡片戰鬥力投注不算）。</li>
      <li>家族流水滿 ${coins(w.minScore)} 才入榜；週一結算，第 ${w.rewards.map((_, i) => i + 1).join('、')} 名得 ${w.rewards.map(num).join('／')} D鑽。</li>
      <li>D鑽依成員本週投注比例直接發給每個人，自己本週投注滿 ${coins(w.minMemberWager || 0)} 才分得到。</li>
      <li>多找成員一起玩、互相送禮衝流水；家族戰前幾名的成員還能抽「家族榮耀池」專屬卡。</li></ol></details>`;
  function warSheet(w) {
    const myId = w.mine && w.mine.familyId;
    const reward = (rank) => w.rewards[rank - 1] || 0;
    const crest = (c) => `<i class="war-crest">${familyIcon(esc(c || '⚔️'))}</i>`;
    const medal = (n) => (n >= 1 && n <= 3 ? `<em class="war-medal"><img src="icons/popup/rank_${n}.webp" alt="${n}"></em>` : `<em>${n}</em>`);
    const rows = w.standings.length ? w.standings.map((s) => `<div class="war-row ${s.familyId === myId ? 'me' : ''}">${medal(s.rank)}${crest(s.crest)}<span class="war-name"><b>${esc(s.name)}</b><small>${s.members} 人參戰・${s.score >= w.minScore ? (reward(s.rank) ? `<span class="war-prize">+${num(reward(s.rank))} D鑽</span>` : '已入榜') : `再 ${coins(w.minScore - s.score)} 入榜`}</small></span><b>${coins(s.score)}</b></div>`).join('') : '<p class="fam-note">本週還沒有家族上榜</p>';
    const m = w.mine;
    let head = '';
    if (m) {
      const pot = m.rank && m.score >= w.minScore ? reward(m.rank) : 0;
      const share = pot && m.myWager >= (w.minMemberWager || 0) && m.score > 0 ? Math.floor(pot * m.myWager / m.score) : 0;
      head = `<div class="war-head"><div><small>我的家族</small><b>${m.rank ? '第 ' + m.rank + ' 名' : '未上榜'}</b></div><div><small>我本週貢獻</small><b>${coins(m.myWager)}</b></div><div><small>預估分到</small><b>${share ? num(share) + ' D' : '—'}</b></div></div>
        <p class="fam-note">${m.toMinScore > 0 ? `家族再 ${coins(m.toMinScore)} 入榜` : m.gapToNext ? `距上一名 ${coins(m.gapToNext)}` : '目前領先'}${m.myWager < (w.minMemberWager || 0) ? `・自己再投 ${coins((w.minMemberWager || 0) - m.myWager)} 才分得到 D鑽` : ''}</p>`;
    }
    const top = m && m.top.length ? `<h4>本家族貢獻榜</h4>${m.top.map((t, i) => `<div class="war-row plain"><em>${i + 1}</em><span class="war-name"><b>${esc(t.nickname || 'GD會員')}</b><small>UID ${esc(t.aid)}</small></span><b>${coins(t.wager)}</b></div>`).join('')}` : '';
    const last = w.lastWeek.results.length ? `<h4>上週結果${w.lastWeek.myDiamonds ? ` <small>你分到 ${num(w.lastWeek.myDiamonds)} D鑽</small>` : ''}</h4>${w.lastWeek.results.map((r) => `<div class="war-row ${r.familyId === myId ? 'me' : ''}">${medal(r.rank)}${crest(r.crest)}<span class="war-name"><b>${esc(r.name)}</b>${r.diamonds ? `<small class="war-prize">+${num(r.diamonds)} D鑽</small>` : ''}</span><b>${coins(r.score)}</b></div>`).join('')}` : '';
    openSheet(`<div class="war-title"><b>GD 夢幻島 · 週結算排行</b></div><p class="fam-note">${warLeft(w.endsAt)}後結算</p>${head}${warHow(w, !m || !m.myWager)}${rows}${top}${last}`);
  }

  function noticeSheet(f) {
    const s = openSheet(`<h3>編輯會長公告</h3><textarea name="notice" maxlength="500" placeholder="給家族成員的話">${esc(f.notice || '')}</textarea>`);
    $('textarea', s).insertAdjacentHTML('afterend', '<button class="fam-btn" data-send>發布公告</button>');
    $('[data-send]', s).onclick = () => familyAction('/families/me/notice', { method: 'PUT', body: { notice: $('textarea', s).value.trim() } }, '已發布公告');
  }

  // 我的貢獻：依大廳四大分類（GD獨家 = 自家遊戲、老虎機 = 電子、撲克牌 = 押分類、捕魚）
  const CONTRIB = [['PLATFORM', 'GD獨家'], ['SLOT', '老虎機'], ['TABLE', '撲克牌'], ['FISH', '捕魚']];

  function bindMemberRows(root) {
    $$('[data-member]', root).forEach((b) => (b.onclick = () => {
      if (!me || b.dataset.member === me.profile.aid) return;
      memberSheet({ aid: b.dataset.member, name: b.dataset.name, role: b.dataset.role, manage: b.hasAttribute('data-manage') });
    }));
  }

  // 小視窗：成員動作、送禮、邀請、建立家族共用
  const sheet = document.createElement('section');
  sheet.className = 'fam-sheet';
  sheet.hidden = true;
  document.body.appendChild(sheet);
  sheet.onclick = (e) => { if (e.target === sheet) sheet.hidden = true; };
  const openSheet = (html) => { sheet.innerHTML = `<div>${html}<button class="fam-btn ghost" data-close>關閉</button></div>`; $('[data-close]', sheet).onclick = () => (sheet.hidden = true); sheet.hidden = false; return sheet; };

  function memberSheet(m) {
    const f = me.family;
    const sameFamily = f && f.members.some((x) => x.aid === m.aid);
    const isLeader = f?.myRole === 'LEADER';
    const canKick = m.manage && (isLeader || (f?.myRole === 'VICE' && m.role === 'MEMBER'));
    const s = openSheet(`<h3>${esc(m.name)}</h3><small>UID ${esc(m.aid)}</small>
      ${sameFamily ? `<button class="fam-btn" data-act="chat">${hubIn('💬')} 私訊</button>` : ''}
      <button class="fam-btn" data-act="gift">🎁 送禮</button>
      ${m.manage && isLeader ? `<button class="fam-btn ghost" data-act="role">${m.role === 'VICE' ? '改為一般成員' : '任命副家族長'}</button>` : ''}
      ${canKick ? '<button class="fam-btn danger" data-act="kick">移出家族</button>' : ''}`);
    const act = (name, fn) => { const b = $(`[data-act="${name}"]`, s); if (b) b.onclick = fn; };
    act('chat', () => { sheet.hidden = true; openChat(m.aid, m.name); });
    act('gift', () => giftWizard({ aid: m.aid, name: m.name }));
    act('role', () => familyAction(`/families/me/members/${m.aid}/role`, { method: 'PUT', body: { role: m.role === 'VICE' ? 'MEMBER' : 'VICE' } }, '已更新職位'));
    act('kick', () => { if (confirm(`確定將 ${m.name} 移出家族？`)) familyAction(`/families/me/members/${m.aid}/kick`, { method: 'POST' }, '已移出家族'); });
  }

  /** 家族操作共用：呼叫後重新整理家族面板。 */
  async function familyAction(path, opts, done) {
    try { await api.call(path, opts); sheet.hidden = true; await refresh(); if (done) toast(done); } catch (err) { toast(err.message); }
  }

  /** 送禮四步驟：1 確認對象 → 2 輸入金額 → 3 確認明細 → 4 完成。帶入對象時從第 2 步開始。 */
  async function giftWizard(preset) {
    if (!me.profile.phoneVerified) return toast('請先綁定手機才能送禮');
    const e = await api.call('/gifts/eligibility').catch((err) => (toast(err.message), null));
    if (!e) return;
    if (!e.canSend) return toast('目前 VIP 等級尚未開放贈禮');
    if (e.remainingWager > 0) return toast(`尚需有效投注 ${coins(e.remainingWager)} 才能贈禮`);
    const max = giftMax(e);
    if (!(max > 0) && e.depositHeld > 0) return toast(`購買後 ${e.depositHoldDays} 天內的 D鑽暫時不能送出，${releaseText(e.holdReleaseAt)} 起陸續可送`);
    if (!(max > 0)) return toast('沒有可送的 D鑽（G幣只能玩、不能送）');
    const steps = (n) => `<div class="gw-steps">${['確認對象', '輸入金額', '確認明細', '完成'].map((t, i) => `<span class="${i < n ? 'on' : ''}">${i + 1}. ${t}</span>`).join('')}</div>`;
    const who = (p) => `<div class="gw-card"><div><small>暱稱</small><b>${esc(p.name)}</b></div><div><small>UID</small><b>${esc(p.aid)}</b></div>${p.vip ? `<div><small>VIP／家族</small><b>VIP ${p.vip}・${esc(p.family || '無家族')}</b></div>` : ''}</div>`;
    const fee = (amt) => Math.floor((amt * e.feeBps) / 10000);

    const pickTarget = () => {
      const s = openSheet(`${steps(1)}<h3>輸入對方 UID</h3><div class="gd-search"><input name="aid" inputmode="numeric" placeholder="對方 UID"><button class="fam-btn" data-find>查詢</button></div><div data-found></div>`);
      $('[data-find]', s).onclick = async () => {
        const aid = $('[name=aid]', s).value.trim();
        const { players } = await api.call('/social/search?q=' + encodeURIComponent(aid)).catch(() => ({ players: [] }));
        const p = players.find((x) => x.aid === aid);
        if (!p) return toast('找不到這位玩家');
        const target = { aid: p.aid, name: p.nickname || p.aid, vip: p.vip_level, family: p.family_name };
        $('[data-found]', s).innerHTML = `${who(target)}<button class="fam-btn" data-ok style="margin-top:8px">確認是這位玩家</button>`;
        $('[data-ok]', s).onclick = () => enterAmount(target);
      };
    };
    const enterAmount = (to) => {
      const s = openSheet(`${steps(2)}<h3>送禮給 ${esc(to.name)}</h3><small>本次最多可送 ${num(max)} D鑽（今日額度 ${num(e.dailyRemaining)}・可送 ${num(e.giftableNow ?? me.diamonds ?? 0)}${e.depositHeld > 0 ? `・購買保護中 ${num(e.depositHeld)}` : ''}）</small>
        <input name="amount" type="number" min="1" step="1" placeholder="D鑽顆數"><button class="fam-btn" data-next>下一步</button>`);
      $('[data-next]', s).onclick = () => {
        const amt = Math.floor(Number($('[name=amount]', s).value));
        if (!(amt > 0)) return toast('請輸入贈送顆數');
        if (amt > max) return toast(`超過可贈額度 ${num(max)} D`);
        confirmGift(to, amt);
      };
    };
    const confirmGift = (to, amt) => {
      const f = fee(amt);
      const s = openSheet(`${steps(3)}<h3>確認送禮明細</h3>${who(to)}<div class="gw-card"><div><small>送出</small><b>${num(amt)} D</b></div><div><small>手續費 ${(e.feeBps / 100).toFixed(0)}%</small><b>${num(f)} D</b></div><div><small>對方實收</small><b>${num(amt - f)} D</b></div></div>
        <small>對方需在 72 小時內接受，逾期或拒收全額退回</small><button class="fam-btn" data-send>確認送出</button><button class="fam-btn ghost" data-back>修改顆數</button>`);
      $('[data-back]', s).onclick = () => enterAmount(to);
      $('[data-send]', s).onclick = async (ev) => {
        ev.target.disabled = true;
        const r = await sendGift(to.aid, amt);
        if (!r) { ev.target.disabled = false; return; }
        const done = openSheet(`${steps(4)}<h3>🎁 已送出</h3><p>對方接受後可收到 ${num(r.receiveAmount)} D鑽</p><button class="fam-btn" data-center>查看禮物中心</button>`);
        $('[data-center]', done).onclick = () => { sheet.hidden = true; $('#openGift').click(); $('[data-gift-sub="center"]').click(); };
      };
    };
    if (preset) enterAmount(preset); else pickTarget();
  }

  async function inviteSheet() {
    const { inviteBonus: b } = await api.call('/families/crests');
    let bonus = b.min;
    const s = openSheet(`<h3>邀請成員</h3><small>輸入對方 UID，對方會在信箱收到邀請信，3 天內未接受即過期</small><input name="aid" inputmode="numeric" placeholder="對方 UID">
      <label class="fam-check"><input type="checkbox" name="withBonus" checked> 附贈入會D鑽</label>
      <div class="fam-stepper"><button type="button" data-step="-1" aria-label="減少">▼</button><b data-bonus></b><button type="button" data-step="1" aria-label="增加">▲</button></div>
      <small>附贈 D鑽 ${num(b.min)}–${num(b.max)} 顆，先從你的 D鑽暫扣；對方接受即入帳（入會後 ${b.lockDays} 天內不可退出），拒絕或過期全額退回</small><button class="fam-btn" data-send>寄出邀請</button>`);
    const on = $('[name=withBonus]', s);
    const show = () => {
      $('[data-bonus]', s).textContent = on.checked ? num(bonus) + ' D鑽' : '不附D鑽';
      $$('[data-step]', s).forEach((x) => (x.disabled = !on.checked || (x.dataset.step < 0 ? bonus <= b.min : bonus >= b.max)));
    };
    $$('[data-step]', s).forEach((x) => (x.onclick = () => { bonus = Math.min(b.max, Math.max(b.min, bonus + Number(x.dataset.step) * (b.step || Math.max(1, Math.round((b.max - b.min) / 4))))); show(); }));
    on.onchange = show;
    show();
    $('[data-send]', s).onclick = () => {
      const amount = on.checked ? bonus : 0;
      familyAction('/families/me/invites', { method: 'POST', body: { aid: $('[name=aid]', s).value.trim(), bonus: amount } }, amount ? `已寄出邀請信，暫扣 ${num(amount)} D鑽` : '已寄出邀請信');
    };
  }

  async function createSheet() {
    const { crests, createMinVip, createFee } = await api.call('/families/crests');
    let crest = crests[0];
    const s = openSheet(`<h3>建立家族</h3><div class="fam-form">
      <label>家族名稱（2–16 字）<input name="name" maxlength="16"></label>
      <label>家族標語<input name="slogan" maxlength="60" placeholder="一起挑戰本週目標"></label>
      <label>家族徽章<div class="fam-crests">${crests.map((c, i) => `<button type="button" data-crest="${c}" class="${i ? '' : 'on'}">${c}</button>`).join('')}</div></label>
      </div><p class="fam-note">VIP ${createMinVip} 以上可申請${me.vip.level < createMinVip ? `（目前 VIP ${me.vip.level}）` : ''}・手續費 ${coins(createFee)} G幣（審核未通過全額退回）<br>送出後由官方審核，通過即成立家族</p><button class="fam-btn" data-send>送出申請</button>`);
    $$('[data-crest]', s).forEach((b) => (b.onclick = () => { crest = b.dataset.crest; $$('[data-crest]', s).forEach((x) => x.classList.toggle('on', x === b)); }));
    $('[data-send]', s).onclick = () => familyAction('/families', { method: 'POST', body: { name: $('[name=name]', s).value, slogan: $('[name=slogan]', s).value, crest } }, '已送出申請，審核通過後即成立家族');
  }

  /** 重新讀取所屬家族，更新會員中心與「我的家族」。 */
  async function loadMyFamily() {
    me.family = await api.call('/families/me').catch(() => null);
    $$('.profile-list li strong')[4].textContent = me.family ? me.family.name : '無';
    $$('.profile-list li button')[4].textContent = me.family ? '管理' : '加入';
    renderAvatars();
    await renderMyClan().catch(() => {});
  }

  async function renderMyClan() {
    const panel = $('[data-clan-panel="mine"]');
    const f = me?.family;
    const identity = $('#familyIdentity');
    identity.hidden = !f;
    identity.innerHTML = f ? `<div class="clan-crest" data-tier="${crestTier(f.level)}">${familyIcon(esc(f.crest || '⚔️'))}</div><h3>${esc(f.name)}</h3><span>${esc(f.slogan || '')}</span>` : "";
    if (!f) {
      const req = me ? (await api.call('/families/requests/me').catch(() => ({}))).request : null;
      const pending = req?.status === 'PENDING';
      const status = pending ? `<p class="fam-note">「${esc(req.crest)} ${esc(req.name)}」建立申請審核中（已暫扣 ${coins(req.fee)} G幣）</p>`
        : req?.status === 'REJECTED' ? `<p class="fam-note">上次申請「${esc(req.name)}」未通過${req.note ? '：' + esc(req.note) : ''}，手續費已退回</p>` : '';
      panel.innerHTML = `<div class="clan-empty"><div><div class="crest">${hubIco('⚔️')}</div><strong>尚未加入家族</strong><p>申請建立自己的家族，或到「所有家族」申請加入。<br>收到家族邀請信時，可在信箱直接加入。<br>加入後自動參加每週家族戰：成員一起投注衝排名，前幾名家族的成員分 D鑽。</p>${status}
        <div class="fam-actions">${!me ? '' : pending ? '<button class="fam-btn danger" data-cancel>撤回申請</button>' : '<button class="fam-btn" data-create>申請建立家族</button>'}<button class="fam-btn ghost" data-browse>瀏覽所有家族</button></div></div></div>`;
      const create = $('[data-create]', panel);
      if (create) create.onclick = () => createSheet().catch((err) => toast(err.message));
      const cancel = $('[data-cancel]', panel);
      if (cancel) cancel.onclick = () => { if (confirm('確定撤回申請？手續費會退回主錢包。')) familyAction('/families/requests/me/cancel', { method: 'POST' }, '已撤回申請，手續費已退回'); };
      $('[data-browse]', panel).onclick = () => $('[data-clan-page="all"]').click();
      return;
    }
    const officer = f.myRole !== 'MEMBER';
    const [applications, chat, war, ev] = await Promise.all([
      officer ? api.call('/families/me/applications').then((r) => r.applications).catch(() => []) : [],
      api.call('/chat').catch(() => ({ unread: 0 })),
      api.call('/families/war').catch(() => null),
      api.call('/families/events').catch(() => null),
    ]);
    const c = f.myContribution || {};
    panel.innerHTML = `<a class="world-gate" href="./gd-world/#travel" aria-label="進入 GD 夢幻島"><strong>START</strong></a>
      ${noticeBubble(f, officer, true)}
      <div class="clan-detail-stats"><div><small>家族等級</small><b>${f.level}</b></div><div><small>家族聲望</small><b>${num(f.exp)}</b></div><div><small>家族公款</small><b>${coins(f.fund)}</b></div></div>
      <div class="fam-actions">
        <button class="fam-btn" data-room>${hubIn('💬')} 家族聊天${chat.unread ? `<span class="fam-badge">${chat.unread}</span>` : ''}</button>
        ${officer ? '<button class="fam-btn" data-invite>＋ 邀請成員</button>' : ''}
        <button class="fam-btn ghost" data-inbox>私訊</button>
      </div>
      ${war && war.enabled ? `<div class="fam-section"><h4>GD 夢幻島 · 週結算 <small>${warLeft(war.endsAt)}後結算</small></h4><div class="fam-war"><div><small>目前名次</small><b>${war.mine && war.mine.rank ? '第 ' + war.mine.rank + ' 名' : '未上榜'}</b><small>本週家族流水 ${coins(war.mine ? war.mine.score : 0)}${war.mine && war.mine.toMinScore > 0 ? '・再 ' + coins(war.mine.toMinScore) + ' 達入榜門檻' : war.mine && war.mine.gapToNext ? '・距上一名 ' + coins(war.mine.gapToNext) : ''}</small></div><button class="fam-btn" data-war>排行榜</button></div><p class="fam-note">試玩資源不計入結算。成員投注累積成家族流水，週一結算前 ${war.rewards.length} 名分 D鑽・我本週貢獻 ${coins(war.mine ? war.mine.myWager : 0)}</p></div>` : ''}
      ${familyEventsHtml(ev)}
      <div class="fam-section"><h4>我的貢獻 <small>加入後累計有效投注 ${coins(c.total)}</small></h4><div class="fam-contrib">${CONTRIB.map(([k, t]) => `<div><small>${t}</small><b>${coins(c[k])}</b></div>`).join('')}</div></div>
      ${applications.length ? `<div class="fam-section"><h4>入族申請（${applications.length}）</h4>${applications.map((a) => `<div class="fam-apply"><span>${esc(a.nickname || 'GD會員')} <small>UID ${esc(a.aid)}・VIP ${a.vip_level}</small></span><span><button class="gd-act" data-decide="${esc(a.id)}" data-to="approve">同意</button><button class="gd-act gray" data-decide="${esc(a.id)}" data-to="reject">拒絕</button></span></div>`).join('')}</div>` : ''}
      <div class="clan-members"><h4>我的身分：${ROLE[f.myRole]}　成員 ${f.members.length} / ${f.max_members}　<small>點成員可私訊或送禮</small></h4>${memberRows(f.members, officer)}</div>`;
    bindMemberRows(panel);
    $('[data-room]', panel).onclick = () => openChat('family', '家族聊天室');
    if ($('[data-war]', panel)) $('[data-war]', panel).onclick = () => warSheet(war);
    if ($('[data-chest]', panel)) $('[data-chest]', panel).onclick = async (e2) => {
      e2.target.disabled = true;
      try {
        const r = await api.call('/families/events/chest/claim', { method: 'POST' });
        toast(`領到家族寶箱：${coins(r.coins)} G幣${r.diamonds ? `＋${num(r.diamonds)} D鑽` : ''}`);
        await refresh();
        loadMyFamily();
      } catch (err) { toast(err.message); e2.target.disabled = false; }
    };
    $('[data-inbox]', panel).onclick = () => openInbox();
    if ($('[data-notice]', panel)) $('[data-notice]', panel).onclick = () => noticeSheet(f);
    if ($('[data-invite]', panel)) $('[data-invite]', panel).onclick = () => inviteSheet().catch((err) => toast(err.message));
    $$('[data-decide]', panel).forEach((b) => (b.onclick = () => familyAction(`/families/me/applications/${b.dataset.decide}/${b.dataset.to}`, { method: 'POST' }, b.dataset.to === 'approve' ? '已同意加入' : '已拒絕')));
  }

  /** 家族活動：今天的寶箱（家族合計流水開檔）、本週 Boss（成員流水 = 傷害）。 */
  function familyEventsHtml(ev) {
    if (!ev || !ev.enabled || !ev.chest) return '';
    const ch = ev.chest, b = ev.bossWeek;
    const ready = ch.tiers.filter((t) => t.claimable).length;
    const tiers = ch.tiers.map((t) => `<div class="${t.claimed ? 'on' : ''}"><small>第 ${t.tier} 檔・家族 ${coins(t.wager)}</small><b>${t.claimed ? '已領' : t.opened ? (ch.eligible ? '可領' : '已開') : '未開'}</b><small>${coins(t.coins)} G${t.diamonds ? `＋${num(t.diamonds)} D` : ''}</small></div>`).join('');
    const chest = `<div class="fam-section"><h4>家族寶箱 <small>今天家族流水 ${coins(ch.familyWager)}・我 ${coins(ch.myWager)}${ch.eligible ? '' : `（滿 ${coins(ch.minMemberWager)} 才能領）`}</small></h4><div class="fam-contrib">${tiers}</div>${ready ? `<button class="fam-btn" data-chest>領取寶箱（${ready}）</button>` : ''}</div>`;
    if (!b) return chest;
    const total = ev.boss.stages.length;
    const cur = b.current;
    const pct = cur ? Math.max(0, Math.min(100, Math.round((1 - b.hpLeft / cur.hp) * 100))) : 100;
    const top = b.top.map((t, i) => `${i + 1}. ${esc(t.nickname || t.aid)} ${coins(t.damage)}`).join('　');
    const last = ev.lastBoss ? `<small>上週打倒 ${ev.lastBoss.defeated} 階・獎池 ${num(ev.lastBoss.poolDiamonds)} D${ev.lastBoss.mine ? `・你分到 ${num(ev.lastBoss.mine.diamonds)} D＋${coins(ev.lastBoss.mine.coins)} G` : ''}</small>` : '';
    const boss = `<div class="fam-section"><h4>家族 Boss <small>${warLeft(b.endsAt)}後結算・已打倒 ${b.defeated} / ${total}</small></h4>
      <div class="fam-war"><div><small>${cur ? `第 ${b.defeated + 1} 階・${esc(cur.name)}` : '全部打倒'}</small><b>${cur ? `剩 ${coins(b.hpLeft)}` : '🏆'}</b><small>獎池已累積 ${num(b.poolDiamonds)} D${cur ? `・打倒再加 ${num(cur.diamonds)} D` : ''}・我的傷害 ${coins(b.myDamage)}</small></div></div>
      <div style="height:6px;border-radius:3px;background:rgba(255,255,255,.12);margin:6px 0"><div style="height:100%;width:${pct}%;border-radius:3px;background:linear-gradient(90deg,#f5c542,#e2572b)"></div></div>
      <small>每投注 1 G＝1 點傷害；週一結算，獎池依傷害比例分 D鑽（傷害滿 ${coins(ev.boss.minDamage)} 才分），另送參與獎 ${coins(ev.boss.participationCoins)} G。${top ? `<br>傷害榜：${top}` : ''}</small>${last}</div>`;
    return chest + boss;
  }

  $('#openClan').addEventListener('click', async () => { if (!requireLogin()) return; loadMyFamily(); await loadClans(); renderClans($('#clanSearch').value.trim()); });
  $('#clanInfo').onclick = () => toast('家族說明：達到 VIP 門檻並支付手續費可申請建立家族，官方審核通過後成立；一人同時只能加入一個家族。家族長與副家族長可寄邀請信、審核申請；成員之間可私訊、送禮，並一起累積家族聲望。');

  // ---------- 聊天：家族聊天室與私訊（每 3 秒更新） ----------
  const chatLayer = document.createElement('section');
  chatLayer.className = 'gd-chat';
  chatLayer.hidden = true;
  chatLayer.innerHTML = '<div><header><button data-back>←</button><b></b><button data-x>✕</button></header><div class="chat-body"></div><p class="chat-safe">請勿在聊天中提供帳號密碼或驗證碼；交易請使用遊戲內贈禮功能。</p><div class="emoji-panel" hidden></div><form hidden><button type="button" class="emoji-btn" aria-label="表情">🐲</button><input maxlength="300" placeholder="輸入訊息" autocomplete="off"><button class="fam-btn">送出</button></form></div>';
  document.body.appendChild(chatLayer);
  const chatBody = $('.chat-body', chatLayer);
  const chatForm = $('form', chatLayer);
  // GD 風表情：金龍、紅包、幣、牌桌與常用心情
  const GD_EMOJI = ['🐲', '🐉', '🧧', '💰', '🪙', '💎', '👑', '🎰', '🎲', '🀄', '🃏', '🎯', '🔥', '⚡', '🍀', '🏆', '🎉', '🥳', '🤑', '😎', '😂', '😭', '😡', '🙏', '👍', '👏', '💪', '❤️', '🫶', '🌟', '🚀', '💯'];
  const emojiPanel = $('.emoji-panel', chatLayer);
  emojiPanel.innerHTML = GD_EMOJI.map((e) => `<button type="button">${e}</button>`).join('');
  $('.emoji-btn', chatForm).onclick = () => { emojiPanel.hidden = !emojiPanel.hidden; };
  emojiPanel.onclick = (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    const input = $('input', chatForm);
    const at = input.selectionStart ?? input.value.length;
    input.value = input.value.slice(0, at) + b.textContent + input.value.slice(input.selectionEnd ?? at);
    input.focus();
    input.setSelectionRange(at + b.textContent.length, at + b.textContent.length);
  };
  let chatTarget = null;
  let chatLast = 0;
  let chatTimer = null;
  const stopChat = () => { clearInterval(chatTimer); chatTimer = null; chatTarget = null; };
  $('[data-x]', chatLayer).onclick = () => { stopChat(); chatLayer.hidden = true; refresh(); };
  $('[data-back]', chatLayer).onclick = () => openInbox();

  const playerRow = (p) => `<button class="conv" data-player="${esc(p.aid)}"><span><b>${esc(p.nickname || 'GD會員')}</b><small>UID ${esc(p.aid)}・VIP ${p.vip_level}・${esc(p.family_name || '無家族')}</small></span>${p.online ? '<span class="fam-state">在線</span>' : '<span class="fam-state off">離線</span>'}</button>`;
  const bindPlayers = (list) => $$('[data-player]', chatBody).forEach((b) => (b.onclick = () => playerSheet(list.find((p) => p.aid === b.dataset.player))));

  /** 私訊：上方搜尋玩家（UID 或暱稱），下方是聊天記錄，同一頁。 */
  async function openInbox() {
    stopChat();
    $('header b', chatLayer).textContent = '私訊';
    chatForm.hidden = true;
    chatLayer.hidden = false;
    const { conversations } = await api.call('/chat');
    chatBody.innerHTML = '<form class="gd-search" data-search><input name="q" placeholder="輸入玩家UID或暱稱" autocomplete="off"><button class="fam-btn">搜尋</button></form><div data-results></div>'
      + '<h4 class="gd-inbox-title">聊天記錄</h4>'
      + (conversations.map((c) => `<button class="conv" data-target="${esc(c.target)}" data-title="${esc(c.title)}"><span><b>${c.target === 'family' ? `${hubIn('👥')} ` : ''}${esc(c.title)}</b><small>${esc(c.lastBody || '還沒有訊息')}</small></span>${c.unread ? `<span class="fam-badge" style="position:static">${c.unread}</span>` : ''}</button>`).join('') || '<div class="tool-empty">目前沒有對話，可私訊家族成員或互相關注的玩家</div>');
    $$('[data-target]', chatBody).forEach((b) => (b.onclick = () => openChat(b.dataset.target, b.dataset.title)));
    $('[data-search]', chatBody).onsubmit = async (e) => {
      e.preventDefault();
      const q = e.target.q.value.trim();
      if (!q) return;
      const { players } = await api.call('/social/search?q=' + encodeURIComponent(q));
      $('[data-results]', chatBody).innerHTML = players.map(playerRow).join('') || '<div class="tool-empty">找不到符合的玩家</div>';
      bindPlayers(players);
    };
  }

  /** 玩家小卡：關注、私訊（同家族或互相關注）、送禮。 */
  function playerSheet(p) {
    const sameFamily = me.family && me.family.members.some((x) => x.aid === p.aid);
    const canChat = sameFamily || (p.followed && p.follows_me);
    const s = openSheet(`<h3>${esc(p.nickname || 'GD會員')}</h3><small>UID ${esc(p.aid)}・VIP ${p.vip_level}・${esc(p.family_name || '無家族')}</small>
      <button class="fam-btn${p.followed ? ' ghost' : ''}" data-follow>${p.followed ? '取消關注' : '＋ 關注'}</button>
      <button class="fam-btn" data-chat ${canChat ? '' : 'disabled'}>${hubIn('💬')} 私訊</button>${canChat ? '' : '<small>同家族或互相關注後即可私訊</small>'}
      <button class="fam-btn" data-gift>🎁 送禮</button>`);
    $('[data-follow]', s).onclick = async () => {
      try {
        await api.call('/social/follows/' + p.aid, { method: p.followed ? 'DELETE' : 'PUT' });
        sheet.hidden = true;
        toast(p.followed ? '已取消關注' : '已關注，對方也關注你後即可私訊');
        openInbox();
      } catch (err) { toast(err.message); }
    };
    $('[data-chat]', s).onclick = () => { sheet.hidden = true; openChat(p.aid, p.nickname || p.aid); };
    $('[data-gift]', s).onclick = () => giftWizard({ aid: p.aid, name: p.nickname || p.aid, vip: p.vip_level, family: p.family_name });
  }

  async function openChat(target, title) {
    stopChat();
    chatTarget = target;
    chatLast = 0;
    $('header b', chatLayer).textContent = title;
    chatBody.innerHTML = '';
    emojiPanel.hidden = true;
    chatForm.hidden = false;
    chatLayer.hidden = false;
    await pollChat();
    chatTimer = setInterval(() => pollChat().catch(() => {}), 3000);
    $('input', chatForm).focus();
  }

  async function pollChat() {
    const target = chatTarget;
    if (!target) return;
    const { messages } = await api.call(`/chat/${encodeURIComponent(target)}?after=${chatLast}`);
    if (target !== chatTarget || !messages.length) return;
    chatLast = messages.at(-1).id;
    const showName = target === 'family';
    chatBody.insertAdjacentHTML('beforeend', messages.map((m) => m.kind === 'SHARE' && m.share_id ? `<button type="button" class="msg share" data-share-open="${esc(m.share_id)}"><small>${esc(m.nickname || m.aid)}・${time(m.created_at)}</small>${esc(m.body)}<em>點開看看${m.mine ? '' : '，有機會獲得 G幣紅利'}</em></button>` : m.kind && m.kind !== 'TEXT' ? `<div class="msg sys${m.kind === 'JOIN' ? ' join' : ''}">${m.kind === 'JOIN' ? '🎉 ' : ''}${esc(m.body)}<small>${time(m.created_at)}</small></div>` : `<div class="msg${m.mine ? ' mine' : ''}"><small>${showName && !m.mine ? esc(m.nickname || m.aid) + '・' : ''}${time(m.created_at)}</small>${esc(m.body)}</div>`).join(''));
    chatBody.scrollTop = chatBody.scrollHeight;
  }

  chatForm.onsubmit = async (e) => {
    e.preventDefault();
    const input = $('input', chatForm);
    const body = input.value.trim();
    if (!body || !chatTarget) return;
    try { await api.call(`/chat/${encodeURIComponent(chatTarget)}`, { method: 'POST', body: { body } }); input.value = ''; emojiPanel.hidden = true; await pollChat(); } catch (err) { toast(err.message); }
  };
  /** 本週個人排行（依 VIP 分組，前幾名分 D鑽、拿專屬卡池資格）：每列 [暱稱, 頭像, 投注, 名次獎勵, VIP]。 */
  let rankWeekly = null, rankBoards = null, betPeriod = 'WEEK';
  const BET_PERIODS = { WEEK: '週榜', DAILY: '日榜', MONTHLY: '月榜', BIGWIN: '大獎榜' };
  const BET_LABEL = { WEEK: '本週投注', DAILY: '今日投注', MONTHLY: '本月投注' };
  const wagerRows = (list) => (list || []).map((p) => [(p.me ? '★ ' : '') + (p.nickname || 'GD會員'), '🎲', coins(p.wager), p.prize ? `預估 ${num(p.prize)} D鑽` : `VIP ${p.vip}`, p.vip,
    [[BET_LABEL[betPeriod] || '投注', coins(p.wager)], ['預估獎勵', p.prize ? `${num(p.prize)} D鑽` : '未進獎勵名次'], ['VIP 等級', `VIP ${p.vip}`], ['UID', p.aid || '—']]]);
  function fillBet() {
    if (betPeriod === 'WEEK' || !rankBoards) { rankData.bet = wagerRows(rankWeekly && rankWeekly.standings); return; }
    if (betPeriod === 'BIGWIN') {
      rankData.bet = rankBoards.bigwin.standings.map((p) => [(p.me ? '★ ' : '') + (p.nickname || 'GD會員'), '💥', `${num(p.multi)} 倍`, `${esc(gameName(p.game))} 押 ${coins(p.wager)} 贏 ${coins(p.payout)}${p.prize ? `・${num(p.prize)} D鑽` : ''}`, 0,
        [['贏分倍數', `${num(p.multi)} 倍`], ['遊戲', gameName(p.game)], ['押注／贏分', `${coins(p.wager)}／${coins(p.payout)}`], ['獎勵', p.prize ? `${num(p.prize)} D鑽` : '—']]]);
      return;
    }
    rankData.bet = wagerRows(rankBoards[betPeriod === 'DAILY' ? 'daily' : 'monthly'].standings);
  }
  const gameName = (id) => ({ plinko: '珠珠寶貝', mines: '寶石探險', crash: '沖高高', dice: '六子骰', 91004: '雷神索爾', 91005: '金銀島', 91006: '羅馬競技場', 91007: '開心農場', 91008: '惡魔偵探', 91009: '財神' })[id] || id;
  async function loadBetBoard() {
    [rankWeekly, rankBoards] = await Promise.all([api.call('/families/rank'), api.call('/families/rank/boards').catch(() => null)]);
    fillBet();
  }
  /** 日／月榜：我的名次與獎池。 */
  function boardBox(b, label) {
    const m = b.mine || {};
    const myLine = m.rank ? `我目前第 <b>${m.rank}</b> 名・投注 ${coins(m.wager)}${m.prize ? `・預估 ${num(m.prize)} D鑽` : m.toPrize ? `・再 ${coins(m.toPrize)} 進獎勵名次` : ''}`
      : `投注 ${coins(m.wager || 0)}${m.toMinWager ? `・再 ${coins(m.toMinWager)} 入榜` : m.toPrize ? `・再 ${coins(m.toPrize)} 進獎勵名次` : ''}`;
    const last = b.last && b.last.mine ? `<br>上期你第 ${b.last.mine.rank} 名，得到 ${num(b.last.mine.diamonds)} D鑽` : '';
    return `<div class="fam-war"><div><small>本組${label}獎池</small><b>${num(b.pool)} D鑽</b><small>${myLine}${last}</small></div></div>
      <p class="fam-note">${label}跟週榜一樣比本金投注、同 VIP 組互相比，${warLeft(b.endsAt)}後結算。前 ${b.shares.length} 名依 ${b.shares.join('／')}% 分獎池；投注滿 ${coins(b.minWager)} 才入榜。</p>`;
  }
  /** 個人排行分頁上方：我的分組、獎池、我的名次、上週結果、專屬卡池資格。 */
  window.GDRankExtra = (tab) => {
    const box = $('#rankExtra');
    if (!box) return;
    const r = rankWeekly;
    if (tab === 'clan') { renderGlory(box); return; }
    const note = $('.rank-heading span:last-child');
    if (note) note.textContent = '每 10 分鐘更新';
    if (tab !== 'bet' || !r || !r.enabled) { box.innerHTML = ''; return; }
    const tabs = rankBoards && rankBoards.enabled ? `<nav class="rank-subtabs">${Object.entries(BET_PERIODS).map(([k, n]) => `<button class="fam-btn${k === betPeriod ? ' on' : ''}" data-bet-period="${k}">${n}</button>`).join('')}</nav>` : '';
    const bindTabs = () => box.querySelectorAll('[data-bet-period]').forEach((b) => b.onclick = () => { betPeriod = b.dataset.betPeriod; fillBet(); renderRank(); });
    const heading = $('#rankHeading');
    if (heading) heading.textContent = { WEEK: '本週個人排行', DAILY: '今日個人排行', MONTHLY: '本月個人排行', BIGWIN: '今日大獎榜' }[betPeriod];
    if (betPeriod === 'BIGWIN' && rankBoards) {
      const w = rankBoards.bigwin, mine = w.mine;
      const last = w.last.mine ? `<br>昨天你第 ${w.last.mine.rank} 名，得到 ${num(w.last.mine.diamonds)} D鑽` : '';
      box.innerHTML = `${tabs}<div class="fam-section"><div class="fam-war"><div><small>今日大獎榜</small><b>${mine ? `第 ${mine.rank} 名・${num(mine.multi)} 倍` : '還沒上榜'}</b><small>${mine ? `${esc(gameName(mine.game))} 押 ${coins(mine.wager)} 贏 ${coins(mine.payout)}` : `押注滿 ${coins(w.minBet)} 的單把贏分倍數才算`}${last}</small></div></div>
        <p class="fam-note">每天比單把贏分倍數（押注滿 ${coins(w.minBet)}，每人取最好的一把），${warLeft(w.endsAt)}後結算。前 ${w.prizes.length} 名各得 ${w.prizes.join('／')} D鑽。</p></div>`;
      bindTabs();
      return;
    }
    if (!r.band) { box.innerHTML = `${tabs}<p class="fam-note">你的 VIP 等級目前沒有開放排行</p>`; bindTabs(); return; }
    if (betPeriod !== 'WEEK' && rankBoards) {
      box.innerHTML = `${tabs}<div class="fam-section"><h4>${esc(r.band.name)} <small>VIP ${r.band.minVip}–${r.band.maxVip}</small></h4>${boardBox(betPeriod === 'DAILY' ? rankBoards.daily : rankBoards.monthly, BET_PERIODS[betPeriod])}</div>`;
      bindTabs();
      return;
    }
    const m = r.mine || {};
    const myLine = m.rank ? `我目前第 <b>${m.rank}</b> 名・本週投注 ${coins(m.wager)}${m.prize ? `・預估 ${num(m.prize)} D鑽` : m.toPrize ? `・再 ${coins(m.toPrize)} 進獎勵名次` : ''}`
      : `本週投注 ${coins(m.wager || 0)}${m.toMinWager ? `・再 ${coins(m.toMinWager)} 入榜` : m.toPrize ? `・再 ${coins(m.toPrize)} 進獎勵名次` : ''}`;
    const lw = r.lastWeek && r.lastWeek.mine ? `<br>上週你第 ${r.lastWeek.mine.rank} 名，得到 ${num(r.lastWeek.mine.diamonds)} D鑽` : '';
    const passes = [r.passes.RANK ? `排行榜專屬池（到 ${time(r.passes.RANK)}）` : '', r.passes.FAMILY ? `家族榮耀池（到 ${time(r.passes.FAMILY)}）` : ''].filter(Boolean);
    box.innerHTML = `${tabs}<div class="fam-section"><h4>${esc(r.band.name)} <small>VIP ${r.band.minVip}–${r.band.maxVip}・${warLeft(r.endsAt)}後結算</small></h4>
      <div class="fam-war"><div><small>本組獎池</small><b>${num(r.pool)} D鑽</b><small>${myLine}${lw}</small></div>${passes.length ? '<button class="fam-btn" data-rank-pool>去專屬卡池</button>' : ''}</div>
      <p class="fam-note">每週一 00:00 起算本金投注，同 VIP 組互相比。獎池 = 本組投注換算 D鑽，前 ${r.shares.length} 名依 ${r.shares.join('／')}% 分；投注滿 ${coins(r.minWager)} 才入榜。前 ${r.passTop} 名可抽「排行榜專屬池」${r.passDays} 天${r.familyPassTop ? `；家族戰前 ${r.familyPassTop} 名家族、自己投注滿 ${coins(r.familyPassMinWager)} 的成員可抽「家族榮耀池」` : ''}。${passes.length ? `<br>你的資格：${passes.join('、')}` : ''}</p></div>`;
    bindTabs();
    const go = $('[data-rank-pool]', box);
    if (go) go.onclick = () => { $('#rankLayer').hidden = true; window.GDShop?.openGacha?.(); };
  };
  /** 賽季榮耀榜（GDBO /families/rank/glory）：段位徽章（icons/glory/tier_<段位>.png）、積分來源、本季前 50 名、上季結果。 */
  let glory = null;
  const GLORY_TIERS = ['BRONZE', 'SILVER', 'GOLD', 'PLATINUM', 'DIAMOND', 'KING'];
  const gloryIcon = (key) => (GLORY_TIERS.includes(key) ? `icons/glory/tier_${key.toLowerCase()}.png` : '🏅');
  const tierName = (key) => ((glory && glory.tiers.find((t) => t.key === key)) || {}).name || key;
  async function loadGlory() {
    glory = await api.call('/families/rank/glory');
    rankData.clan = (glory.top || []).map((p) => [(p.me ? '★ ' : '') + (p.nickname || 'GD會員'), gloryIcon(p.tier), `${num(p.points)} 分`, `${tierName(p.tier)}・VIP ${p.vip}`, p.vip,
      [['段位', tierName(p.tier)], ['榮耀積分', `${num(p.points)} 分`], ['VIP 等級', `VIP ${p.vip}`], ['UID', p.aid || '—']]]);
  }
  function renderGlory(box) {
    const heading = $('#rankHeading'), note = $('.rank-heading span:last-child');
    if (note) note.textContent = '每小時更新';
    if (!glory) { box.innerHTML = '<p class="fam-note">登入後顯示榮耀榜</p>'; return; }
    if (heading) heading.textContent = `${glory.name}榮耀榜`;
    const g = glory, m = g.me, b = m.breakdown || {};
    const cur = g.tiers.find((t) => t.key === m.tier) || g.tiers[0];
    const next = m.next && g.tiers.find((t) => t.key === m.next.tier);
    const pct = next ? Math.max(0, Math.min(100, Math.round((m.points - cur.min) * 100 / Math.max(1, next.min - cur.min)))) : 100;
    const badge = (key) => { const i = gloryIcon(key); return i.endsWith('.png') ? `<img src="${i}" alt="">` : i; };
    const when = g.started ? `本季剩 ${warLeft(g.endsAt)}` : `第 1 季 ${time(g.startsAt)} 開始`;
    const src = [['投注', b.wager], ['活躍', b.activity], ['名次', b.ranking], ['家族戰', b.family], ['養卡', b.cards], ['拍賣', b.market], ['上季帶入', b.carry]]
      .map(([k, v]) => `<span><b>${num(v || 0)}</b>${k}</span>`).join('');
    const reward = (t) => [t.diamonds ? `${num(t.diamonds)} D鑽` : '', t.card ? '限定卡' : '', Object.entries(t.materials || {}).map(([k, q]) => `${k}×${q}`).join(' ')].filter(Boolean).join('＋') || '—';
    const tiers = g.tiers.slice().reverse().map((t) => `<span class="${t.key === m.tier ? 'on' : ''}"><i class="glory-ti">${badge(t.key)}</i><b>${esc(t.name)}</b>${num(t.min)} 分起<br>${reward(t)}</span>`).join('');
    const top = g.topBonus.map((x, i) => `${i && g.topBonus[i - 1].to + 1 < x.to ? `${g.topBonus[i - 1].to + 1}–${x.to}` : x.to} 名 ${num(x.diamonds)}`).join('、');
    const l = g.last;
    const last = l ? `<p class="fam-note">${esc(l.name)}：${l.me ? `你第 ${l.me.rank} 名・${esc(tierName(l.me.tier))}，得到 ${num(l.me.diamonds)} D鑽${l.me.card ? '＋賽季限定卡' : ''}` : '你沒有上榜'}${l.top && l.top.length ? `<br>前三名：${l.top.slice(0, 3).map((t) => esc(t.nickname || 'GD會員')).join('、')}` : ''}${l.settled ? '' : '（結算中）'}</p>` : '';
    box.innerHTML = `<div class="fam-section"><div class="glory-me"><div class="glory-badge">${badge(m.tier)}</div><div>
        <b>${esc(tierName(m.tier))}・${num(m.points)} 分</b><small>${m.rank ? `本季第 ${m.rank} 名・` : ''}${when}</small>
        <div class="glory-bar"><i style="width:${pct}%"></i></div><small>${next ? `再 ${num(m.next.need)} 分升${esc(next.name)}` : '已是最高段位'}</small></div></div>
      <div class="glory-src">${src}</div>
      <div class="glory-tiers">${tiers}</div>
      <p class="fam-note">每季 ${g.seasonDays} 天，季末依段位發獎，鑽石以上另得賽季限定卡；本季前幾名再加：${top} D鑽。投注每 1 萬 G 得 1 分（每天最多 200 分）、簽到、挖寶、各排行榜前 10 名、家族戰、卡片升星升級、專屬卡、集齊五福、拍賣賣出都能加分。下一季從降兩級的段位起跑。</p>${last}</div>`;
  }
  $('#openRank').addEventListener('click', async () => { if (!me) return; await Promise.all([loadClans(), loadBetBoard().catch(() => {}), loadGlory().catch(() => {})]); renderRank(); });

  // 設定裡不放關注／聊天（從玩家卡片、家族成員進入聊天）
  const friendsItem = $('[data-tool="friends"]');
  if (friendsItem) friendsItem.remove();
  $('#toolLayer').addEventListener('click', (e) => {
    if (!e.target.closest('[data-tool="friends"]')) return;
    e.stopPropagation();
    if (requireLogin()) openInbox().catch((err) => toast(err.message));
  }, true);

  // ---------- 自家哈希遊戲：由 GDBO 發 token，用會員錢包下注 ----------
  const HASH_GAMES = { 珠珠寶貝: 'plinko', 寶石探險: 'mines', 沖高高: 'crash', 六子骰: 'dice', 黑粒仔: 'pai-gow-tiles', 全壘打: 'home-run-derby', 傳統小瑪莉: 'little-mary', 魔幻列車: 'magic-train', 皇冠列車: 'crown-train', 戰神賽特: 'seth' };
  // SLOTS（LKS 機率）：一律經 GDBO 啟動（會員帳號、後踢前）。GDBO 依 LKS_GAME_URLS 決定開 GD_Slots 新版或 LKS（GCP）舊版，
  // 大廳不用跟著切換。未登入時 requireLogin 會先要求登入，不會直連 GCP。
  // 龍与虎（92001，原名龍虎川中島）：柏青斯洛，GD_Slots apps/pachislot 的 Worker；GDBO 後台「大廳遊戲」打開才會出現
  const SLOT_GAMES = { 雷神索爾: 91004, 惡魔偵探: 91008, 財神: 91009, 羅馬競技場: 91006, 金銀島: 91005, 開心農場: 91007, 龍与虎: 92001, '龍与虎・新手廳': 92001, '龍与虎・高手廳': 92001, '龍与虎・尊榮廳': 92001 };
  // 柏青斯洛的分廳入口（大廳「柏青斯洛」分類的三張廳卡）：開局網址後面加 hall，遊戲直接開那一廳的選台
  const PACHI_HALLS = { '龍与虎・新手廳': 'novice', '龍与虎・高手廳': 'expert', '龍与虎・尊榮廳': 'vip' };
  // 捕魚・海底寶藏三個廳（GDBO provider fish）：同一個 ICON、不同名稱，經 GDBO 開局接主錢包
  const FISH_GAMES = { '海底寶藏・新手廳': 'sea-treasure-novice', '海底寶藏・高手廳': 'sea-treasure-expert', '海底寶藏・尊榮廳': 'sea-treasure-vip' };
  // 啟動中：按鈕變灰顯示「載入中…」，不可重按；失敗或從遊戲按上一頁回來（bfcache）時恢復
  let launching = false;
  const setLaunching = (on) => {
    launching = on;
    playButton.disabled = on;
    playButton.textContent = on ? '載入中…' : '進入遊戲';
  };
  // 打開遊戲卡片時，若沒有正在啟動，按鈕一律可按（避免上一次的停用狀態殘留）
  $('#games').addEventListener('click', () => { if (!launching) setLaunching(false); }, true);
  window.addEventListener('pageshow', (e) => {
    if (!e.persisted) return;
    setLaunching(false);
    modalStatus.hidden = true;
    if (dialog.open) dialog.close();
  });
  // capture 階段先攔截，未登入或後端失敗時不落回舊的展示連結
  playButton.addEventListener('click', async (e) => {
    const fishId = FISH_GAMES[selectedGame];
    const gameId = HASH_GAMES[selectedGame] || fishId;
    const productId = SLOT_GAMES[selectedGame];
    if (!gameId && !productId) return;
    e.stopImmediatePropagation();
    if (launching) return;
    setLaunching(true);
    // 剛回到大廳時會員資料可能還在讀取：有登入 token 就先等它讀完，不要誤跳登入畫面
    if (!me && localStorage.getItem('gd-member-token')) {
      modalStatus.textContent = '正在讀取會員資料…';
      modalStatus.hidden = false;
      await refresh().catch(() => {});
    }
    if (!requireLogin()) { setLaunching(false); dialog.close(); return; }
    modalStatus.textContent = '正在取得遊戲連線…';
    modalStatus.hidden = false;
    const slots = productId || gameId === 'seth';
    // 進遊戲：立刻用依分類配色的 LOADING 蓋住大廳（老虎機＝霓虹、獨家＝墨金；gd-loading.js），一路接到遊戲自己的 LOADING。
    // 遊戲卡片是 showModal 對話框（在最上層），要先關掉才看得到；優惠勾選框關掉後仍可讀
    const offerChecked = !!$('input', offerCard)?.checked;
    if (window.GDLoading) { dialog.close(); window.GDLoading.show(slots ? 'slots' : 'exclusive'); }
    try {
      if (pendingOffer && offerChecked && !fishId) {
        modalStatus.textContent = '正在鎖定優惠錢包…';
        await api.call(`/promotions/${pendingOffer.promotionId}/accept`, { method: 'POST', body: { tierIdx: pendingOffer.tierIdx, gameId }, idempotent: true });
        pendingOffer = null;
        modalStatus.textContent = '正在取得遊戲連線…';
      }
      const pachiHall = PACHI_HALLS[selectedGame] || (productId === 92001 ? '' : null);
      const returnUrl = location.origin + location.pathname + (pachiHall !== null ? '?cat=pachi' : slots ? '?cat=slots' : fishId ? '?cat=fish' : '?cat=exclusive');
      let { url } = await api.call('/game-sessions', { method: 'POST', body: productId ? { productId, returnUrl } : { gameId, returnUrl } });
      if (pachiHall) url += (url.includes('#') ? '&' : '#') + 'hall=' + pachiHall;
      await window.GDMusic?.fadeOut();
      location.href = url;
    } catch (err) {
      // 失敗：拿掉 LOADING，重新打開遊戲卡片顯示原因
      window.GDLoading?.hide();
      if (!dialog.open) dialog.showModal();
      modalStatus.textContent = '遊戲連線失敗：' + err.message;
      modalStatus.hidden = false;
      setLaunching(false);
    }
  }, true);
  // index.html 的載入保護在這之後放行「進入遊戲」
  window.GDLiveReady = true;

  // ---------- 優惠鎖定錢包：進遊戲前確認、錢包頁進度與領取 ----------
  const HASH_PROVIDER = 'sha';
  const GAME_NAMES = Object.fromEntries(Object.entries(HASH_GAMES).map(([name, id]) => [id, name]));
  const OPEN_PROMO = ['ACTIVE', 'ACTIVE_STARTED', 'CLAIMABLE'];
  const PROMO_STATUS = { ACTIVE: '尚未投注', ACTIVE_STARTED: '流水解鎖中', CLAIMABLE: '已達標，可領取' };
  const promoStyle = document.createElement('style');
  promoStyle.textContent = `
    .gd-promo .progress span,.modal-progress span{transition:width 1.1s cubic-bezier(.34,1.56,.64,1)}
    .gd-grow{animation:gdStretch .9s ease-out}
    @keyframes gdStretch{0%{transform:scaleY(1)}35%{transform:scaleY(1.9)}60%{transform:scaleY(.8)}100%{transform:scaleY(1)}}
    .gd-promo .wallet-config span{white-space:nowrap}
    .gd-claim{display:block;width:100%;margin-top:10px;font:inherit;font-weight:900;border:0;border-radius:10px;padding:10px;cursor:pointer;background:linear-gradient(180deg,var(--gold),#e39b16);color:#4b251b;animation:gdPulse 1.4s ease-in-out infinite}
    .gd-claim:disabled{animation:none;opacity:.6}
    @keyframes gdPulse{0%,100%{transform:scale(1);box-shadow:0 0 0 #ffc64100}50%{transform:scale(1.04);box-shadow:0 0 14px #ffc641cc}}
    .modal-offer label{display:flex;gap:6px;align-items:center;margin-top:8px;font-size:13px;font-weight:800}
    .modal-offer .gd-short{display:block;margin-top:8px;color:#ff6e8a;font-weight:900}
    .modal-art.gd-fb-art{width:auto;height:220px;cursor:pointer}
    .modal-art.gd-fb-art canvas,.modal-art.gd-fb-art img{width:auto;height:220px;max-width:100%;object-fit:contain;border-radius:8px;filter:drop-shadow(0 8px 14px #0008)}
    .gd-fb{display:block;width:100%;margin-top:4px;padding:10px;border:1px solid #ffd36e;border-radius:10px;background:#ffd36e1f;color:inherit;font:inherit;font-weight:900;cursor:pointer}
    .gd-fb:disabled,.gd-fb-mini:disabled{opacity:.6;cursor:wait}
    .gd-fb[hidden],.gd-fb-mini[hidden]{display:none}
    .modal-body{position:relative}
    .gd-fb-mini{position:absolute;top:12px;right:12px;width:64px;padding:0;border:0;background:none;cursor:pointer;animation:gdFbBob 2.2s ease-in-out infinite}
    .gd-fb-mini canvas,.gd-fb-mini img{display:block;width:100%;height:auto;border-radius:5px;box-shadow:0 0 0 1.5px #ffd36e,0 0 14px #ffd36e99}
    @keyframes gdFbBob{0%,100%{transform:translateY(0) rotate(4deg)}50%{transform:translateY(-4px) rotate(4deg)}}
    .gd-card-wallet .progress span{background:linear-gradient(90deg,#ffd36e,#ff3d9e)}
    .gd-coin{position:fixed;z-index:100;width:24px;height:24px;margin:-12px 0 0 -12px;pointer-events:none;background:url(icons/G_COIN.svg) center/contain no-repeat}`;
  document.head.appendChild(promoStyle);

  const myPromotions = async () => (await api.call('/promotions/me')).promotions.filter((p) => OPEN_PROMO.includes(p.status));
  const progressText = (p) => `進度 ${p.percent}%　${coins(p.progress)} / ${coins(p.wagerTarget)}`;
  /** 進度條從上次的寬度伸縮到目前進度；有增加時加一下彈跳。 */
  function growBar(bar, from, to) {
    bar.style.width = from + '%';
    requestAnimationFrame(() => requestAnimationFrame(() => {
      bar.style.width = to + '%';
      if (to > from) { bar.classList.remove('gd-grow'); void bar.offsetWidth; bar.classList.add('gd-grow'); }
    }));
  }

  // 進遊戲前的確認：已有鎖定錢包就顯示進度；否則顯示可領優惠，預設勾選，進入遊戲時鎖定
  // 原本的展示卡片留給其他遊戲；有串後端的遊戲改用這張
  const demoOffer = $('.modal-offer');
  const offerCard = document.createElement('article');
  offerCard.className = 'modal-offer';
  offerCard.hidden = true;
  demoOffer.after(offerCard);
  let pendingOffer = null;

  // ---------- 卡片免費投注：使用後鎖定在卡片的遊戲，投注先扣戰鬥力；遊戲卡片顯示使用中的卡，點卡片解除 ----------
  // 卡片的遊戲代號＝GDBO 錢包的遊戲代號；戰神賽特在大廳以 seth 啟動，錢包是 SLOTS 90008
  const CARD_KEY = { seth: '90008' };
  const keyOf = (name) => { const id = HASH_GAMES[name] ?? SLOT_GAMES[name]; return id == null ? null : CARD_KEY[id] ?? String(id); };
  const GAME_BY_KEY = Object.fromEntries([...Object.keys(HASH_GAMES), ...Object.keys(SLOT_GAMES)].map((name) => [keyOf(name), name]));
  const selectedKey = () => keyOf(selectedGame);
  const releaseCard = (c) => api.call(`/me/cards/${c.id}/release`, { method: 'POST' });
  /** 使用卡片後直接進該遊戲：關掉會員中心，走「進入遊戲」同一套啟動流程。 */
  async function useCard(c) {
    await api.call(`/me/cards/${c.id}/use`, { method: 'POST' });
    const g = catalog.find((x) => x[0] === GAME_BY_KEY[c.gameKey]);
    window.GDCards?.close();
    $('#profileLayer').hidden = true;
    if (g) { openGame(g); playButton.click(); }
  }
  window.GDFreeBet = { use: useCard, release: releaseCard };
  // 遊戲卡片的標題、解除鈕、可用的小卡（每次打開遊戲卡片由 prepareOffer 重設）
  const modalHead = $('.modal-head', dialog), HEAD = modalHead.textContent;
  const fbButton = Object.assign(document.createElement('button'), { type: 'button', className: 'gd-fb', textContent: '解除免費投注', hidden: true });
  const fbMini = Object.assign(document.createElement('button'), { type: 'button', className: 'gd-fb-mini', hidden: true });
  modalArt.after(fbButton); modalArt.parentElement.append(fbMini);
  /** 卡面（剩餘／原本戰鬥力畫在卡面上）。 */
  const cardArt = async (card, meta) => { await window.GDCardsLoad?.(); return window.GDCards.art({ ...card, owned: true }, meta); };
  /** 使用中的卡：標題改「免費投注卡・使用中」，圖示換成卡面，下面只有解除鈕；點卡面也會解除。 */
  async function showFreeBet(card, meta) {
    const game = selectedGame, icon = modalArt.innerHTML;
    modalHead.textContent = '免費投注卡・使用中';
    fbButton.hidden = false; fbButton.disabled = false;
    const release = async () => {
      if (fbButton.disabled) return;
      fbButton.disabled = true;
      try {
        await releaseCard(card);
        modalArt.innerHTML = icon;
        prepareOffer();
      } catch (err) { toast(err.message); fbButton.disabled = false; }
    };
    fbButton.onclick = release;
    try {
      const art = await cardArt(card, meta);
      if (selectedGame !== game || !dialog.open || fbButton.disabled) return;
      modalArt.replaceChildren(art); modalArt.classList.add('gd-fb-art'); modalArt.title = '點卡片解除免費投注'; modalArt.onclick = release;
    } catch (err) { console.warn('card art', err); }
  }
  /** 這款遊戲有可用的卡：右上角一張小卡，點了就使用卡片進遊戲。 */
  async function showCardOffer(card, meta) {
    const game = selectedGame;
    try {
      const art = await cardArt(card, meta);
      if (selectedGame !== game || !dialog.open) return;
      fbMini.replaceChildren(art); fbMini.hidden = false; fbMini.disabled = false;
      fbMini.setAttribute('aria-label', `使用「${card.name}」免費投注`);
      fbMini.onclick = async () => {
        fbMini.disabled = true;
        try { await useCard(card); } catch (err) { toast(err.message); fbMini.disabled = false; }
      };
    } catch (err) { console.warn('card art', err); }
  }

  async function prepareOffer() {
    pendingOffer = null;
    const gameId = HASH_GAMES[selectedGame], key = selectedKey();
    demoOffer.hidden = true;
    offerCard.hidden = true;
    // 上一款遊戲的卡面、標題、解除鈕、小卡
    modalArt.classList.remove('gd-fb-art'); modalArt.onclick = null; modalArt.title = '';
    modalHead.textContent = HEAD; fbButton.hidden = true; fbMini.hidden = true;
    if (!key || !me) return;
    try {
      // 每款遊戲只能用一個優惠：鎖了卡片就只顯示卡片；鎖了優惠就不提示卡片
      const [deck, promos] = await Promise.all([api.call('/me/cards'), gameId ? myPromotions() : []]);
      const mine = deck.cards.filter((c) => c.owned && c.gameKey === key);
      const card = mine.find((c) => c.inUse);
      if (card) return showFreeBet(card, deck.meta);
      const locked = gameId && promos.find((p) => p.provider === HASH_PROVIDER && p.gameId === gameId);
      const usable = !locked && mine.filter((c) => c.powerLeft > 0).sort((a, b) => b.powerLeft - a.powerLeft)[0];
      if (usable) showCardOffer(usable, deck.meta);
      if (!gameId) return;
      if (locked) {
        offerCard.innerHTML = `<b>${esc(locked.promotion)}</b><small>鎖定錢包・${PROMO_STATUS[locked.status]}</small><strong>${coins(locked.balance.total)}</strong><div class="modal-progress"><span></span></div><em>${progressText(locked)}</em>`;
        offerCard.hidden = false;
        growBar($('.modal-progress span', offerCard), 0, locked.percent);
        return;
      }
      const { offers } = await api.call(`/promotions/offers?provider=${HASH_PROVIDER}&gameId=${gameId}`);
      const offerHead = (o, tier) => `<b>${esc(o.name)}</b><small>本金 ${coins(tier.principal)} ＋ 優惠 ${coins(tier.bonus)}，流水達 ${coins(tier.wagerTarget)} 可領回</small><strong>${coins(tier.principal + tier.bonus)}</strong>`;
      // 不讓玩家選金額：主錢包付得起的最高方案
      const options = offers.map((o) => ({ o, tiers: [...o.tiers].sort((a, b) => b.principal - a.principal) }));
      const pick = options.map(({ o, tiers }) => ({ o, tier: tiers.find((t) => t.principal <= me.mainAvailable) })).find((x) => x.tier);
      if (pick) {
        pendingOffer = { promotionId: pick.o.id, tierIdx: pick.tier.idx };
        offerCard.innerHTML = `${offerHead(pick.o, pick.tier)}<label><input type="checkbox" checked> 使用此優惠（主錢包扣 ${coins(pick.tier.principal)}）</label><em>下注先扣優惠G幣；開始下注後不可退回，完成流水才能領回主錢包。</em>`;
        offerCard.hidden = false;
        return;
      }
      // 都付不起：仍顯示最低方案，提示主錢包不足，不帶入優惠
      if (options.length) {
        const { o, tiers } = options[0];
        const tier = tiers[tiers.length - 1];
        offerCard.innerHTML = `${offerHead(o, tier)}<em class="gd-short">主錢包不足，需 ${coins(tier.principal)}（目前 ${coins(me.mainAvailable)}）</em>`;
        offerCard.hidden = false;
      }
    } catch (err) { console.warn('offers', err); }
  }
  new MutationObserver(() => { if (dialog.open) prepareOffer(); }).observe(dialog, { attributes: true, attributeFilter: ['open'] });

  // 錢包頁：鎖定錢包列表、進度、領取
  const walletLayer = $('#walletLayer');
  const walletNote = $('.wallet-note', walletLayer);
  const lastPercent = new Map();
  async function renderWallet() {
    if (!me) return;
    let list;
    try { list = await myPromotions(); } catch (err) { console.warn('promotions', err); return; }
    $$('.unlock-row', walletLayer).forEach((row) => row.remove());
    walletNote.textContent = list.length ? '優惠G幣只能在指定遊戲使用；下注先扣優惠G幣，完成流水後可領回主錢包。' : '目前沒有進行中的優惠。進入有優惠的遊戲時可以領取。';
    walletNote.insertAdjacentHTML('beforebegin', list.map((p) => `<article class="unlock-row gd-promo" data-promo="${esc(p.id)}"><div><b>${esc(GAME_NAMES[p.gameId] || p.gameId)}</b><small>${esc(p.promotion)}・${PROMO_STATUS[p.status]}</small></div><strong>${coins(p.balance.total)}</strong><div class="progress"><span></span></div><em>${progressText(p)}</em><div class="wallet-config"><span>本金 ${coins(p.balance.cash)}</span><span>優惠 ${coins(p.balance.bonus)}</span><span>派彩 ${coins(p.balance.winnings)}</span></div>${
      p.status === 'CLAIMABLE' ? `<button class="gd-claim">領取 ${coins(p.balance.total)} G幣</button>` : p.activationDeadline ? `<small>${time(p.activationDeadline)} 前未下注，將退回本金並收回優惠</small>` : ''}</article>`).join(''));
    list.forEach((p) => {
      const row = $(`[data-promo="${p.id}"]`, walletLayer);
      growBar($('.progress span', row), lastPercent.get(p.id) ?? 0, p.percent);
      lastPercent.set(p.id, p.percent);
      const claim = $('.gd-claim', row);
      if (claim) claim.onclick = () => claimPromotion(p, claim);
    });
    renderCardWallets().catch((err) => console.warn('card wallets', err));
  }
  /** 免費投注卡也列在錢包：每款遊戲一列，額度（原本戰鬥力）、剩餘、使用中與否；遊戲未開放的標示未開通。 */
  async function renderCardWallets() {
    const { cards, chargeBalance = 0 } = await api.call('/me/cards');
    const rows = cards.filter((c) => c.owned && c.gameKey).sort((a, b) => b.inUse - a.inUse || b.powerLeft - a.powerLeft);
    $$('.gd-card-wallet', walletLayer).forEach((row) => row.remove());
    // 免費投注贏分先進限制點數，之後真錢投注依流水倍數解鎖到主錢包
    const lockedRow = me && me.cardLocked > 0
      ? `<article class="unlock-row gd-card-wallet"><div><b>免費投注贏分</b><small>限制點數・投注解鎖</small></div><strong>${coins(me.cardLocked)}</strong><em>再投注 ${coins(me.cardUnlockWager)} G幣全部解鎖到主錢包</em></article>`
      : '';
    // 充能池：抽到的符號、播完的單曲、真錢 Spin 累積在這裡，按卡片的「充能」補到卡上（不超過額度）
    const bankRow = rows.length || chargeBalance > 0
      ? `<article class="unlock-row gd-card-wallet"><div><b>充能池</b><small>符號・單曲・Spin 累積</small></div><strong>${coins(chargeBalance)}</strong><em>按卡片的「充能」補到卡上，不會超過卡片額度</em></article>`
      : '';
    walletNote.insertAdjacentHTML('beforebegin', lockedRow + bankRow + rows.map((c) => {
      const name = GAME_BY_KEY[c.gameKey], state = !name ? '未開通' : c.inUse ? '使用中' : c.powerLeft > 0 ? '未使用' : '回復中';
      const room = c.power - c.powerLeft, canCharge = chargeBalance > 0 && room > 0;
      return `<article class="unlock-row gd-card-wallet"><div><b>${esc(name || c.name)}</b><small>免費投注卡 ${esc(c.rarity)}・${state}</small></div><strong>${coins(c.powerLeft)}</strong><div class="progress"><span style="width:${c.power ? Math.min(100, c.powerLeft / c.power * 100) : 0}%"></span></div><em>剩餘 ${coins(c.powerLeft)} / 額度 ${coins(c.power)}</em>${canCharge ? `<button type="button" class="gd-claim gd-charge" data-charge="${c.id}">充能 +${coins(Math.min(room, chargeBalance))}</button>` : ''}</article>`;
    }).join(''));
    $$('[data-charge]', walletLayer).forEach((b) => b.onclick = async () => {
      b.disabled = true;
      try {
        const r = await api.call(`/me/cards/${b.dataset.charge}/charge`, { method: 'POST', body: {} });
        toast(`已充能 +${coins(r.charged)}`);
        if (me) me.chargeBalance = r.chargeBalance;
        renderCardWallets().catch(() => {});
      } catch (err) { toast(err.message); b.disabled = false; }
    });
  }

  async function claimPromotion(p, button) {
    button.disabled = true;
    try {
      const from = me.mainAvailable;
      const r = await api.call(`/promotions/me/${p.id}/claim`, { method: 'POST' });
      // 動畫被暫停（背景分頁）或玩家開了「減少動態效果」時不等動畫，入帳照常
      if (!matchMedia('(prefers-reduced-motion: reduce)').matches) {
        await Promise.race([coinBurst(button, $('#openWallet .coin')), new Promise((r) => setTimeout(r, 2500))]);
      }
      countUp($('#balance'), from, from + Number(r.returned));
      await refresh();
    } catch (err) { toast(err.message); button.disabled = false; }
  }

  /** G幣從領取按鈕飛到右上角錢包，每顆落地有音效。 */
  function coinBurst(fromEl, toEl, count = 12) {
    window.GDWallet.show('G');
    const a = fromEl.getBoundingClientRect(), b = toEl.getBoundingClientRect();
    const start = { x: a.left + a.width / 2, y: a.top + a.height / 2 }, end = { x: b.left + b.width / 2, y: b.top + b.height / 2 };
    const flights = Array.from({ length: count }, (_, i) => {
      const coin = document.createElement('i');
      coin.className = 'gd-coin';
      coin.style.left = start.x + 'px';
      coin.style.top = start.y + 'px';
      document.body.appendChild(coin);
      const spread = (Math.random() - 0.5) * 140, lift = 60 + Math.random() * 60;
      const dx = end.x - start.x, dy = end.y - start.y;
      const anim = coin.animate([
        { transform: 'translate(0,0) scale(.6)', opacity: 0 },
        { transform: `translate(${spread}px,${-lift}px) scale(1.15)`, opacity: 1, offset: 0.35 },
        { transform: `translate(${dx}px,${dy}px) scale(.7)`, opacity: 1 },
      ], { duration: 750 + Math.random() * 250, delay: i * 55, easing: 'cubic-bezier(.5,0,.6,1)' });
      return anim.finished.then(() => { coin.remove(); coinSound(); popCoin(toEl); });
    });
    return Promise.all(flights);
  }

  function popCoin(el) { el.animate([{ transform: 'scale(1)' }, { transform: 'scale(1.35)' }, { transform: 'scale(1)' }], { duration: 220 }); }

  let audio;
  function coinSound() {
    const level = window.GDAudio ? GDAudio.sfx : 1;
    if (!level) return;
    try {
      audio ||= new (window.AudioContext || window.webkitAudioContext)();
      const t = audio.currentTime;
      [[988, 0], [1319, 0.07]].forEach(([freq, at]) => {
        const osc = audio.createOscillator(), gain = audio.createGain();
        osc.type = 'square';
        osc.frequency.value = freq;
        gain.gain.setValueAtTime(0.06 * level, t + at);
        gain.gain.exponentialRampToValueAtTime(0.001, t + at + 0.18);
        osc.connect(gain).connect(audio.destination);
        osc.start(t + at);
        osc.stop(t + at + 0.2);
      });
    } catch { /* 瀏覽器不支援音效時略過 */ }
  }

  function countUp(el, from, to, ms = 800) {
    const t0 = performance.now();
    const step = (now) => {
      const k = Math.min(1, (now - t0) / ms);
      el.textContent = compact(Math.floor((from + (to - from) * (1 - (1 - k) ** 3)) * 100) / 100);
      if (k < 1) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  }

  $('#openWallet').addEventListener('click', () => { renderWallet(); renderWalletMetrics().catch((err) => console.warn('wallet metrics', err)); });

  // ---------- 活動輪播、獎勵活動、公告（後台有資料才取代展示內容） ----------
  async function loadBanners() {
    const { banners } = await api.call('/content/banners');
    const byCategory = {};
    banners.forEach((b) => (byCategory[b.category] ||= []).push(b.image_url
      ? { image: true, bg: `url('${encodeURI(b.image_url)}')` }
      : { eye: esc(b.subtitle), title: esc(b.title), sub: '', bg: 'linear-gradient(135deg,#783dff,#ff3d9e)' }));
    Object.entries(byCategory).forEach(([category, list]) => { if (heroBanners[category]) heroBanners[category] = list; });
    if (byCategory[active]) renderHero(active);
  }

  const period = (item) => (item.starts_at || item.ends_at ? [item.starts_at, item.ends_at].map((t) => (t ? time(t) : '')).join('～') : '常態活動');
  function showEvent(e) {
    const hero = $('.detail-hero', eventDetail);
    $('.detail-title', eventDetail).textContent = e.title;
    $('span', hero).textContent = '🎁';
    $('strong', hero).textContent = e.title;
    hero.classList.toggle('event-image', Boolean(e.image_url));
    if (e.image_url) hero.style.setProperty('--event-image', `url('${encodeURI(e.image_url)}')`); else hero.style.removeProperty('--event-image');
    $('.detail-date', eventDetail).textContent = '活動時間 ' + period(e);
    $('.detail-box', eventDetail).hidden = true;
    $('.detail-copy', eventDetail).textContent = e.body || e.subtitle || '';
    activityList.classList.add('hidden');
    eventDetail.classList.add('active');
    activityBack.classList.add('show');
  }

  // 「獎勵」分頁由 loadRewards 畫（可領取獎勵＋優惠＋活動）
  const loadEvents = () => loadRewards();

  // ---------- 獎勵中心「獎勵」分頁：可領取的獎勵、優惠活動、後台活動 ----------
  const rewardStyle = document.createElement('style');
  rewardStyle.textContent = `
    .gd-rw{display:grid;gap:10px;margin-bottom:12px}
    .gd-rw h4{margin:4px 2px 0;color:#ffd166;font-size:15px}
    .gd-rw-row{display:grid;grid-template-columns:34px 1fr auto;gap:10px;align-items:center;border:1px solid #35406d;border-radius:14px;padding:10px 12px;background:linear-gradient(135deg,#1c2557,#121a40);color:#f8faff}
    .gd-rw-row>i{font-style:normal;font-size:24px;text-align:center}
    .gd-rw-row b{display:block;font-size:14px}.gd-rw-row small{display:block;color:#aeb8e8;font-size:12px;margin-top:2px}
    .gd-rw-row button{border:0;border-radius:999px;padding:7px 14px;font:inherit;font-weight:900;cursor:pointer;background:linear-gradient(180deg,#ffd166,#f4a51c);color:#4a2b00;white-space:nowrap}
    .gd-rw-row button.ghost{background:#2b3566;color:#ffd166}
    .gd-rw-empty{color:#8993bd;text-align:center;padding:10px;font-size:13px}
    .tool-home .tool-music{margin-top:10px}
    .profile-card .page-note{bottom:74px}
    .profile-card .record-scroll{max-height:340px}`;
  document.head.appendChild(rewardStyle);

  const rewardRow = (icon, title, sub, button) => `<div class="gd-rw-row"><i>${hubIco(icon)}</i><span><b>${title}</b>${sub ? `<small>${sub}</small>` : ''}</span>${button}</div>`;
  const openActivityTab = (name) => $(`[data-activity-tab="${name}"]`).click();

  async function loadRewards() {
    const [{ events }, mailData, missions, offerData] = await Promise.all([
      api.call('/content/events').catch(() => ({ events: [] })),
      me ? api.call('/mail').catch(() => null) : null,
      me ? api.call('/missions').catch(() => null) : null,
      me ? api.call('/promotions/offers').catch(() => null) : null,
    ]);
    const now = Date.now();
    let claimable = '';
    if (me) {
      const mail = (mailData?.mail || []).filter((m) => m.reward_coins && !m.claimed_at && (!m.expires_at || Date.parse(m.expires_at) > now));
      claimable += mail.map((m) => rewardRow('📩', esc(m.title), `${m.expires_at ? `領取期限 ${time(m.expires_at)}` : '信箱獎勵'}`, `<button data-rw-mail="${esc(m.id)}">領取 ${coins(m.reward_coins)} G</button>`)).join('');
      if (missions && !missions.checkin.checkedIn) {
        const today = missions.checkin.rewards.find((r) => r.day === missions.checkin.day);
        claimable += rewardRow('📅', `每日簽到・第 ${missions.checkin.day} 天`, today ? `可領 ${coins(today.coins)} G幣` : '', '<button data-rw-tab="missions">簽到</button>');
      }
      const ready = missions ? [...missions.daily, ...missions.weekly].filter((m) => m.state === 'CLAIMABLE').length : 0;
      if (ready) claimable += rewardRow('🎯', `任務獎勵 ${ready} 項可領取`, '每日任務與本週加碼', '<button data-rw-tab="missions">前往</button>');
      const familyReady = missions?.family ? missions.family.filter((m) => m.state === 'CLAIMABLE').length : 0;
      if (familyReady) claimable += rewardRow('🛡️', `家族任務 ${familyReady} 項可領取`, '', '<button data-rw-tab="family">前往</button>');
    }
    const offers = offerData?.offers || [];
    const offerRows = offers.map((o) => rewardRow('🎁', esc(o.name), `${esc(o.description || '')}${o.endsAt ? `${o.description ? '・' : ''}至 ${time(o.endsAt)}` : ''}`, '<button class="ghost" disabled>進遊戲時參加</button>')).join('');
    // 可領取的獎勵改放右下「獎勵」（loadHub）；這裡只留優惠活動與後台活動
    void claimable;
    activityList.innerHTML = (offerRows ? `<section class="gd-rw"><h4>優惠活動</h4>${offerRows}</section>` : '')
      + `<section class="gd-rw"><h4>活動</h4>${events.length ? '' : '<div class="gd-rw-empty">目前沒有活動</div>'}</section>`
      + events.map((e, i) => `<button class="event-card" data-gd-event="${i}"><div class="event-banner ${e.image_url ? 'event-image' : ''}" data-icon="🎁" style="--a1:#ffcc35;--a2:#a31a1d;${e.image_url ? `--event-image:url('${esc(encodeURI(e.image_url))}')` : ''}"><strong>${esc(e.title)}</strong></div><footer><b>${esc(e.title)}</b><small>活動時間 ${esc(period(e))}</small></footer></button>`).join('');
    $$('[data-gd-event]', activityList).forEach((card) => (card.onclick = () => showEvent(events[Number(card.dataset.gdEvent)])));
    $$('[data-rw-tab]', activityList).forEach((b) => (b.onclick = () => openActivityTab(b.dataset.rwTab)));
    $$('[data-rw-mail]', activityList).forEach((b) => (b.onclick = async () => {
      b.disabled = true;
      try {
        const from = me.mainAvailable;
        const r = await api.call(`/mail/${b.dataset.rwMail}/claim`, { method: 'POST' });
        if (Number(r?.coins) > 0) countUp($('#balance'), from, from + Number(r.coins));
        await refresh();
        await loadRewards();
      } catch (err) { toast(err.message); b.disabled = false; }
    }));
  }
  $('#openActivity').addEventListener('click', () => loadRewards().catch((err) => console.warn('rewards', err)));
  $('[data-activity-tab="events"]').addEventListener('click', () => loadRewards().catch((err) => console.warn('rewards', err)));

  // 公告：設定選單裡的一頁
  const noticeItem = document.createElement('button');
  noticeItem.className = 'tool-item';
  noticeItem.innerHTML = `<span>${hubIco('📢')}</span>公告`;
  // 設定選單不放「公告」；需要彈出的公告仍會在登入後提示
  const noticePage = document.createElement('section');
  noticePage.className = 'tool-page';
  noticePage.dataset.toolPage = 'notices';
  $('[data-tool-page="mail"]').after(noticePage);
  noticeItem.onclick = () => { showTool('notices'); loadNotices().catch(() => {}); };
  async function loadNotices() {
    const { notices } = await api.call('/notices');
    const panel = noticePage;
    panel.innerHTML = '<button class="tool-back">← 返回設定</button><h3>公告</h3>' + (notices.map((n) => `<div class="tool-row" data-notice="${esc(n.id)}"><b>${n.pinned ? `${hubIn('📌')} ` : ''}${esc(n.title)}${me && !n.read ? ' <small style="display:inline;color:#ff6ec7">NEW</small>' : ''}</b>${n.starts_at ? `<small>${time(n.starts_at)}</small>` : ''}<p style="margin:8px 0 0;white-space:pre-wrap">${esc(n.body)}</p></div>`).join('') || '<div class="tool-empty">目前尚無公告</div>');
    $('.tool-back', panel).onclick = () => showTool('');
    if (me) notices.filter((n) => !n.read).forEach((n) => api.call(`/notices/${n.id}/read`, { method: 'POST' }).catch(() => {}));
    const popup = me && notices.find((n) => n.popup && !n.read);
    if (popup) toast(`【公告】${popup.title}\n\n${popup.body || ''}`);
  }

  const loadContent = () => Promise.all([loadBanners(), loadEvents(), loadNotices()]).catch((err) => console.warn('content', err));

  // ---------- 設定：信箱、禮包兌換、條款 ----------
  const mailItem = $('[data-tool="mail"]');
  async function loadMail() {
    if (!me) return;
    const { mail, unread } = await api.call('/mail');
    mailItem.innerHTML = `<span>${hubIco('✉️')}</span>信箱（${unread}）`;
    $('#openTools').classList.toggle('has-new', unread > 0);
    const page = $('[data-tool-page="mail"]');
    page.innerHTML = '<button class="tool-back">← 返回設定</button><h3>信箱</h3>' + (mail.map((m) => `<div class="tool-row"><b>${m.read_at ? '' : '● '}${esc(m.title)}</b><small>${time(m.created_at)}${m.expires_at ? '・到期 ' + time(m.invite_expires_at || m.expires_at) : ''}</small><p style="margin:8px 0;white-space:pre-wrap">${esc(m.body)}</p>${
      m.reward_coins ? (m.claimed_at ? `<small>已領取 ${coins(m.reward_coins)} G幣</small>` : `<button class="gd-act" data-claim="${esc(m.id)}">領取 ${coins(m.reward_coins)} G幣</button>`) : ''}${
      m.invite_id ? (inviteState(m) || `<small>${hubIn('⏳')} 剩 ${countdown(m.invite_expires_at)} 過期</small><br><button class="gd-act" data-invite="${esc(m.invite_id)}" data-to="accept">${m.invite_bonus ? '加入並領取' : '加入家族'}</button><button class="gd-act gray" data-invite="${esc(m.invite_id)}" data-to="decline">拒絕</button>`) : ''}</div>`).join('') || '<div class="tool-empty">目前沒有信件</div>');
    $$('[data-invite]', page).forEach((b) => (b.onclick = async () => {
      try {
        const r = await api.call(`/families/invites/${b.dataset.invite}/${b.dataset.to}`, { method: 'POST' });
        await refresh();
        toast(b.dataset.to === 'decline' ? '已拒絕邀請' : r.bonus ? `已加入家族並獲得 ${num(r.bonus)} D鑽（${day(r.lockedUntil)} 前不可退出）` : '已加入家族');
      } catch (err) { toast(err.message); loadMail().catch(() => {}); }
    }));
    $('.tool-back', page).onclick = () => showTool('');
    $$('[data-claim]', page).forEach((b) => (b.onclick = async () => {
      try { await api.call(`/mail/${b.dataset.claim}/claim`, { method: 'POST' }); await refresh(); toast('已領取'); } catch (err) { toast(err.message); }
    }));
    mail.filter((m) => !m.read_at && !m.reward_coins).forEach((m) => api.call(`/mail/${m.id}/read`, { method: 'POST' }).catch(() => {}));
  }
  mailItem.addEventListener('click', () => { if (requireLogin()) loadMail().catch((err) => toast(err.message)); });

  const LEGAL = { terms: 'terms', privacy: 'privacy', rules: 'rules' };
  // 後台還沒發布條款時，用 legal.html 同一份內容，審核人員未登入也看得到全文
  const staticLegal = async (tool) => {
    const res = await fetch('legal.html');
    if (!res.ok) throw new Error('legal.html ' + res.status);
    const section = new DOMParser().parseFromString(await res.text(), 'text/html').getElementById(tool);
    $('h2', section).remove();
    const note = $(`[data-tool-page="${tool}"] .tool-note`);
    const box = document.createElement('div');
    box.className = 'tool-note gd-doc';
    box.append(...section.childNodes);
    note.replaceWith(box);
  };
  Object.keys(LEGAL).forEach((tool) => $(`[data-tool="${tool}"]`).addEventListener('click', async () => {
    try {
      const doc = await api.call('/legal/' + LEGAL[tool]);
      const page = $(`[data-tool-page="${tool}"]`);
      $('h3', page).textContent = doc.title;
      $('.tool-note', page).innerHTML = `<small>版本 ${doc.version}・${time(doc.effective_at)} 生效</small><div style="white-space:pre-wrap;margin-top:8px">${esc(doc.body)}</div>${
        me && !doc.accepted_at ? `<button class="gd-act" data-accept="${esc(doc.id)}" style="margin-top:10px">我已閱讀並同意</button>` : ''}`;
      const accept = $('[data-accept]', page);
      if (accept) accept.onclick = async () => { try { await api.call(`/legal/${doc.id}/accept`, { method: 'POST' }); accept.replaceWith('已同意'); } catch (err) { toast(err.message); } };
    } catch { staticLegal(tool).catch(() => { /* 離線：保留連到 legal.html 的說明 */ }); }
  }));

  // ---------- 提示燈：右上工具列＝有未讀信件、家族＝有未讀聊天（家族聊天室＋私訊）；沒有就熄滅 ----------
  async function checkChatNotice() {
    if (!me) return;
    const { unread } = await api.call('/chat');
    $('#openClan').classList.toggle('has-new', unread > 0);
  }
  // 登入後、回到前景時、每 30 秒檢查一次（畫面在背景時不檢查）
  const checkNotices = () => {
    if (!me || document.hidden) return;
    loadMail().catch(() => {});
    checkChatNotice().catch(() => {});
  };
  setInterval(checkNotices, 30_000);
  document.addEventListener('visibilitychange', checkNotices);

  // ---------- 獎勵中心：每日簽到、每日任務／本週加碼、家族任務 ----------
  const msStyle = document.createElement('style');
  msStyle.textContent = `
    .activity-tabs{grid-template-columns:repeat(auto-fit,minmax(0,1fr));padding:0 24px}
    .gd-ms{display:grid;gap:12px}
    .gd-checkin{border:1px solid #35406d;border-radius:16px;padding:12px;background:linear-gradient(135deg,#1c2557,#121a40)}
    .gd-checkin header{display:flex;justify-content:space-between;align-items:center;margin-bottom:10px}
    .gd-checkin header b{color:#ffd166;font-size:17px}
    .gd-days{display:grid;grid-template-columns:repeat(7,minmax(0,1fr));gap:6px}
    .gd-day{border-radius:10px;padding:6px 2px;text-align:center;background:#0d1430;border:1px solid #2b3566;font-size:11px;color:#aeb8e8}
    .gd-day b{display:block;color:#ffd166;font-size:13px;margin-top:2px}
    .gd-day.done{opacity:.55}.gd-day.done b:after{content:" ✓";color:#7ff0c4}
    .gd-day.today{border-color:#ff3d9e;box-shadow:0 0 10px #ff3d9e88;color:#fff}
    .gd-seg{display:grid;grid-template-columns:1fr 1fr;background:#111838;border:1px solid #35406d;border-radius:14px;padding:4px}
    .gd-seg button{border:0;border-radius:10px;padding:10px;font:inherit;font-weight:900;background:none;color:#aeb8e8;cursor:pointer}
    .gd-seg button.on{background:linear-gradient(180deg,#ffd166,#f2a516);color:#3a1d05}
    .gd-ms-card{display:grid;grid-template-columns:76px minmax(0,1fr) 92px;gap:10px;align-items:center;padding:10px;border-radius:16px;background:#151b3d;border:1px solid #2b3566}
    .gd-ms-card>img,.gd-ms-card>span{width:76px;height:76px;border-radius:12px;object-fit:cover;display:grid;place-items:center;font-size:34px;background:#0d1430}
    .gd-ms-card b{display:block;color:#fff;font-size:15px;line-height:1.3}
    .gd-ms-bar{position:relative;height:22px;border-radius:11px;background:#0b1026;border:1px solid #35406d;margin:6px 0 4px;overflow:hidden}
    .gd-ms-bar span{position:absolute;inset:0 auto 0 0;background:linear-gradient(90deg,#783dff,#ff3d9e)}
    .gd-ms-bar em{position:relative;display:block;text-align:center;font-style:normal;font-size:12px;font-weight:900;line-height:20px;color:#fff}
    .gd-ms-card small{color:#8d97c7;font-size:11px}
    .gd-ms-reward{text-align:center;border-left:1px solid #2b3566;padding-left:8px}
    .gd-ms-reward strong{display:block;color:#ffd166;font-size:17px;margin:2px 0 6px}
    .gd-ms-reward .gd-ic{font-size:26px}
    .gd-ms-btn{width:100%;border:0;border-radius:999px;padding:7px 0;font:inherit;font-weight:900;cursor:pointer;background:#2e3a78;color:#d6dcff}
    .gd-ms-btn.claim{background:linear-gradient(180deg,#ffd166,#f2a516);color:#3a1d05;animation:gdPulse 1.4s ease-in-out infinite}
    .gd-ms-btn:disabled{opacity:.5;cursor:default;animation:none}
    .gd-ms-all{justify-self:center;min-width:150px;border:0;border-radius:999px;padding:11px 28px;font:inherit;font-weight:900;cursor:pointer;background:linear-gradient(180deg,#ff6ec7,#ff3d9e);color:#fff}
    .gd-ms-all:disabled{background:#3b4472;color:#9aa3cf;cursor:default}
    .gd-ms-empty{text-align:center;color:#8d97c7;padding:24px 0}
    .gd-seg.three{grid-template-columns:1fr 1fr 1fr}
    .gd-seg button.nb{position:relative}.gd-seg button.nb i{position:absolute;top:4px;right:8px;width:8px;height:8px;border-radius:50%;background:#ff3d9e;box-shadow:0 0 6px #ff3d9e}
    .gd-nb-head{border:1px solid #6a4b16;border-radius:16px;padding:12px;background:linear-gradient(135deg,#3a2608,#1a1430);display:flex;justify-content:space-between;align-items:center;gap:10px}
    .gd-nb-head b{color:#ffd166;font-size:17px}.gd-nb-head small{display:block;color:#d9c79a;font-size:12px;margin-top:2px}
    .gd-nb-head strong{color:#ffd166;font-size:15px;white-space:nowrap}
    .gd-nb-day{font-size:13px;font-weight:900;color:#aeb8e8;margin:4px 2px -4px}.gd-nb-day.today{color:#ff6ec7}
    .gd-ms-card.locked{opacity:.5}`;
  document.head.appendChild(msStyle);

  const missionPanel = $('[data-activity-panel="missions"]');
  const familyPanel = $('[data-activity-panel="family"]');
  let msData = null, msTab = 'daily', msTabPicked = false;
  // 新手任務（GD_BO newbie.ts，最多 14 天）：註冊當天第 1 天，逐日解鎖
  const NB_ICON = { PHONE: '📱', ROUNDS: '🎰', WAGER: '💰', GAMES: '🎮', CHECKINS: '📅', FAMILY: '👨‍👩‍👧', DEPOSIT: '💎', ALL_DONE: '🏆' };
  const nbCard = (t, today) => {
    const pct = Math.min(100, Math.floor((t.progress / t.target) * 100));
    const unit = t.kind === 'WAGER' ? coins : num;
    const go = t.kind === 'ROUNDS' || t.kind === 'WAGER' || t.kind === 'GAMES';
    const button = t.state === 'CLAIMABLE' ? `<button class="gd-ms-btn claim" data-nb-claim="${esc(t.id)}">領取</button>`
      : t.state === 'CLAIMED' ? '<button class="gd-ms-btn" disabled>已領取</button>'
      : t.state === 'LOCKED' ? `<button class="gd-ms-btn" disabled>第${t.day}天</button>`
      : go ? '<button class="gd-ms-btn" data-ms-go="">前往</button>' : '<button class="gd-ms-btn" disabled>進行中</button>';
    const note = t.state === 'LOCKED' ? `第 ${t.day} 天解鎖${t.progress >= t.target ? '・已達成' : ''}` : t.day < today && t.state !== 'CLAIMED' ? '活動結束前都可以領' : '進度從註冊起算';
    return `<article class="gd-ms-card ${t.state === 'LOCKED' ? 'locked' : ''}"><span>${hubIco(NB_ICON[t.kind] || '🎯')}</span><div><b>${esc(t.title)}</b><div class="gd-ms-bar"><span style="width:${pct}%"></span><em>${unit(t.progress)}/${unit(t.target)}</em></div><small>${note}</small></div><div class="gd-ms-reward"><i class="gd-ic g"></i><strong>${coins(t.reward)}</strong>${button}</div></article>`;
  };
  let installPrompt;
  const standalone = () => navigator.standalone === true || matchMedia('(display-mode: standalone)').matches;
  window.addEventListener('beforeinstallprompt', (event) => {
    installPrompt = event;
    if (missionPanel.querySelector('[data-pwa]')) renderMissions();
  });
  window.addEventListener('appinstalled', () => {
    installPrompt = null;
    if (missionPanel.querySelector('[data-pwa]')) renderMissions();
  });
  function pwaGuide() {
    const ua = navigator.userAgent;
    const ios = /iPhone|iPad|iPod/.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
    const android = /Android/.test(ua);
    const app = standalone();
    const embedded = /Line\/|FBAN|FBAV|Instagram|; wv\)/i.test(ua);
    const reward = msData.pwa;
    const install = android && !embedded && installPrompt && !app;
    const claim = app && reward && !reward.claimed;
    const hint = reward?.claimed ? '此帳號已領取'
      : app ? '已從主畫面開啟 GD Club'
      : embedded ? '請用「在外部瀏覽器開啟」，改用' + (ios ? ' Safari' : ' Chrome') + ' 安裝。'
      : ios ? '點「分享」→「加入主畫面」→ 若有「以網頁 App 打開」請開啟 →「加入」。找不到選項時請用 Safari。'
      : android ? '在 Chrome 點右上角 ⋮ →「加到主畫面」→「安裝」。已有圖示請直接開啟。'
      : '請使用手機瀏覽器開啟 GD Club。';
    const ready = app || reward?.claimed;
    const button = reward?.claimed ? '<button class="gd-ms-btn" disabled>已領取</button>'
      : (install || claim) ? '<button class="gd-ms-btn claim" data-pwa-action>' + (claim ? '領取' : '安裝') + '</button>'
      : '<button class="gd-ms-btn" disabled>' + (app ? '已加入' : '待安裝') + '</button>';
    return `<article data-pwa class="gd-ms-card"><span>${hubIco('📱')}</span><div><b>將 GD Club 加入主畫面</b>
      <div class="gd-ms-bar"><span style="width:${ready ? 100 : 0}%"></span><em>${ready ? 1 : 0}/1</em></div>
      <small>${hint}${!ready && reward ? ' 從主畫面開啟後，回到新手任務領取一次。' : ''}</small></div>
      <div class="gd-ms-reward">${reward ? '<i class="gd-ic g"></i><strong>' + coins(reward.coins) + '</strong>' : ''}${button}</div></article>`;
  }
  function travelTasks() {
    const card = (icon, title, hint, url) => `<article class="gd-ms-card"><span>${hubIco(icon)}</span><div><b>${title}</b><small>${hint}</small></div>
      <div class="gd-ms-reward"><a class="gd-ms-btn" style="display:block;text-decoration:none" href="${url}">前往</a></div></article>`;
    return (location.hostname === 'gdclub.cc' ? '' : card('🎰', '星光列車・六主題巡遊', '免費體驗六站，不扣 G 幣', './gd-world/tour.html'))
      + card('🧭', 'GD 夢幻島・每日領骰', '前往夢幻島領取試玩骰子', './gd-world/?dice#travel');
  }
  const nbList = (nb) => {
    const left = Math.max(0, Date.parse(nb.endsAt) - Date.now());
    const d = Math.floor(left / 86_400_000), h = Math.floor((left % 86_400_000) / 3_600_000);
    let html = `<section class="gd-nb-head"><div><b>新手 ${nb.lastDay || 7} 天任務・第 ${nb.day} 天</b><small>剩 ${d} 天 ${h} 小時・每天解鎖新任務，結束後未領取的獎勵作廢</small></div><strong>${coins(nb.claimedCoins)} / ${coins(nb.totalCoins)}</strong></section>`;
    let lastDay = 0;

    for (const t of nb.tasks) {
      if (t.day !== lastDay) { lastDay = t.day; html += `<div class="gd-nb-day ${t.day === nb.day ? 'today' : ''}">第 ${t.day} 天${t.day === nb.day ? '・今天' : ''}</div>`; }
      if (t === nb.tasks[0]) html += pwaGuide() + travelTasks();
      html += nbCard(t, nb.day);
    }
    return html;
  };
  const day = (iso) => { const d = new Date(iso); return `${String(d.getMonth() + 1).padStart(2, '0')}/${String(d.getDate()).padStart(2, '0')}`; };
  /** 任務圖示：後台上傳的圖 → 大廳遊戲圖示 → 預設。 */
  const missionIcon = (m) => {
    const src = m.imageUrl || catalog.find((g) => g[0] === m.gameName)?.[7];
    return src ? `<img src="${esc(src)}" alt="">` : `<span>${hubIco('🎯')}</span>`;
  };
  const missionCard = (m) => {
    const pct = Math.min(100, Math.floor((m.progress / m.target) * 100));
    const unit = m.metric === 'WAGER' ? coins : num;
    const button = m.state === 'CLAIMABLE' ? `<button class="gd-ms-btn claim" data-ms-claim="${esc(m.id)}">領取</button>`
      : m.state === 'CLAIMED' ? '<button class="gd-ms-btn" disabled>已領取</button>' : `<button class="gd-ms-btn" data-ms-go="${esc(m.gameName || '')}">前往</button>`;
    return `<article class="gd-ms-card">${missionIcon(m)}<div><b>${esc(m.title)}</b><div class="gd-ms-bar"><span style="width:${pct}%"></span><em>${unit(m.progress)}/${unit(m.target)}</em></div><small>${m.period === 'DAILY' ? '每日 24:00 重置' : '每週一 00:00 重置'}${m.endsAt ? `・活動至 ${day(new Date(Date.parse(m.endsAt) - 1).toISOString())}` : ''}</small></div><div class="gd-ms-reward"><i class="gd-ic ${m.rewardKind === 'DIAMOND' ? 'd' : 'g'}"></i><strong>${coins(m.reward)}</strong>${m.unlocksOffer ? '<small>🔓 解鎖限時方案</small>' : ''}${button}</div></article>`;
  };
  const missionList = (list, tab) => `${list.length ? list.map(missionCard).join('') : '<div class="gd-ms-empty">目前沒有任務</div>'}<button class="gd-ms-all" data-ms-all="${tab}" ${list.some((m) => m.state === 'CLAIMABLE') ? '' : 'disabled'}>全領取</button>`;

  function renderCheckin(c) {
    const cells = c.rewards.map((r) => {
      const state = r.day < c.day || (r.day === c.day && c.checkedIn) ? 'done' : r.day === c.day ? 'today' : '';
      return `<div class="gd-day ${state}">第${r.day}天<b>${coins(r.coins)}</b></div>`;
    }).join('');
    return `<section class="gd-checkin"><header><b>每日簽到</b><button class="gd-ms-btn ${c.checkedIn ? '' : 'claim'}" style="width:auto;padding:7px 18px" data-checkin ${c.checkedIn ? 'disabled' : ''}>${c.checkedIn ? '今日已簽到' : '簽到'}</button></header><div class="gd-days">${cells}</div></section>`;
  }

  function renderMissions() {
    if (!msData) return;
    const nb = msData.newbie && msData.newbie.active ? msData.newbie : null;
    if (!nb && msTab === 'newbie') msTab = 'daily';
    if (nb && !msTabPicked) msTab = 'newbie';
    const nbDot = nb && nb.tasks.some((t) => t.state === 'CLAIMABLE') ? '<i></i>' : '';
    const nbTab = nb ? `<button data-ms-tab="newbie" class="nb ${msTab === 'newbie' ? 'on' : ''}">新手任務${nbDot}</button>` : '';
    missionPanel.innerHTML = `<div class="gd-ms">${renderCheckin(msData.checkin)}<div class="gd-seg ${nb ? 'three' : ''}">${nbTab}<button data-ms-tab="daily" class="${msTab === 'daily' ? 'on' : ''}">每日任務</button><button data-ms-tab="weekly" class="${msTab === 'weekly' ? 'on' : ''}">本週加碼</button></div>${msTab === 'newbie' ? nbList(nb) : missionList(msData[msTab], msTab) + (!nb && msTab === 'daily' ? travelTasks() : '')}</div>`;
    const action = missionPanel.querySelector('[data-pwa-action]');
    if (action) action.onclick = async () => {
      if (standalone() && msData.pwa && !msData.pwa.claimed)
        return claimMissions(action, '/missions/pwa/claim', { standalone: true });
      const prompt = installPrompt;
      installPrompt = null;
      try { await prompt?.prompt(); } catch { toast('請依說明從瀏覽器選單安裝'); }
      renderMissions();
    };
    familyPanel.innerHTML = msData.family ? `<div class="gd-ms">${missionList(msData.family, 'family')}</div>` : '<div class="gd-ms-empty">加入家族後即可參加家族任務</div>';
    $$('[data-ms-tab]', missionPanel).forEach((b) => (b.onclick = () => { msTab = b.dataset.msTab; msTabPicked = true; renderMissions(); }));
    $$('[data-nb-claim]', missionPanel).forEach((b) => (b.onclick = () => claimMissions(b, `/missions/newbie/${b.dataset.nbClaim}/claim`)));
    $$('[data-ms-claim]').forEach((b) => (b.onclick = () => claimMissions(b, `/missions/${b.dataset.msClaim}/claim`)));
    $$('[data-ms-all]').forEach((b) => (b.onclick = () => claimMissions(b, '/missions/claim-all', { tab: b.dataset.msAll })));
    $$('[data-ms-go]').forEach((b) => (b.onclick = () => goToGame(b.dataset.msGo)));
    const checkinButton = $('[data-checkin]', missionPanel);
    if (checkinButton) checkinButton.onclick = () => claimMissions(checkinButton, '/missions/checkin');
  }

  async function loadMissions() {
    if (!me) return;
    msData = await api.call('/missions');
    renderMissions();
    scheduleMidnightRefresh();
  }

  // 獎勵中心開著時，台灣時間 00:00 自動換成新一天的任務與簽到
  let midnightTimer = 0;
  function scheduleMidnightRefresh() {
    clearTimeout(midnightTimer);
    const taipeiNow = Date.now() + 8 * 3600_000;
    const msToMidnight = 86_400_000 - (taipeiNow % 86_400_000) + 1500;
    midnightTimer = setTimeout(() => {
      if (!activityLayer.hidden) { loadMissions().catch(() => {}); loadRewards().catch(() => {}); }
      else scheduleMidnightRefresh();
    }, msToMidnight);
  }

  /** 領取任務、全領取、簽到共用：入帳後G幣飛到錢包並重新整理。 */
  async function claimMissions(button, path, body) {
    button.disabled = true;
    try {
      const from = me.mainAvailable;
      const r = await api.call(path, { method: 'POST', body });
      if (Number(r.coins) > 0) {
        if (!matchMedia('(prefers-reduced-motion: reduce)').matches) await Promise.race([coinBurst(button, $('#openWallet .coin')), new Promise((ok) => setTimeout(ok, 2500))]);
        countUp($('#balance'), from, from + Number(r.coins));
      }
      if (Number(r.diamonds) > 0) toast(`獲得 ${num(r.diamonds)} D鑽`);
      await refresh();
      await loadMissions();
      // 重度任務解鎖了限時 D鑽方案：彈窗
      const offers = r.offers || (r.offer ? [r.offer] : []);
      if (offers.length) offerPopup(offers[0]);
    } catch (err) { toast(err.message); button.disabled = false; }
  }

  /** 任務解鎖的限時 D鑽方案彈窗。 */
  function offerPopup(o) {
    const left = Date.parse(o.expiresAt) - Date.now();
    const s = openSheet(`<h3>🔓 解鎖限時方案</h3><div class="gw-card"><div><small>方案</small><b>${esc(o.name)}</b></div><div><small>內容</small><b>${num(o.diamonds)} D鑽</b></div><div><small>價格</small><b>NT$ ${num(o.priceNtd)}</b></div></div>
      <small>完成任務限定，${left > 0 ? `${Math.max(1, Math.round(left / 3600000))} 小時內` : '限時'}可買一次；D鑽可送禮、在卡片市集交易、抽卡或買月卡。</small><button class="fam-btn" data-go>前往購買</button><button class="fam-btn ghost" data-later>稍後</button>`);
    $('[data-go]', s).onclick = () => { s.hidden = true; window.GDShop && window.GDShop.openDiamondPlans ? window.GDShop.openDiamondPlans() : $('#openShop')?.click(); };
    $('[data-later]', s).onclick = () => { s.hidden = true; };
  }

  /** 前往：開啟任務指定的遊戲；不限遊戲時回到大廳。 */
  function goToGame(name) {
    activityLayer.hidden = true;
    const g = catalog.find((x) => x[0] === name);
    if (g) openGame(g);
  }

  $('#openActivity').addEventListener('click', () => { if (me) loadMissions().catch((err) => console.warn('missions', err)); });
  $('[data-activity-tab="missions"]').addEventListener('click', () => { if (requireLogin()) loadMissions().catch((err) => toast(err.message)); });

  // ---------- 獎勵（右下常駐鈕）：像教練一樣帶玩家 ----------
  // 一頁看完：教練建議下一步 → 可領取（會動，直接領）→ 進行中（各任務頁的完成百分比）→ 固定優惠（月卡、優惠活動）→ 已領取（最下面）。
  // 「任務中心」（左下）是原本的任務頁；這裡只整理、帶路，領取共用 claimMissions。
  const hubStyle = document.createElement('style');
  hubStyle.textContent = `
    .gd-hub-fab{position:fixed;z-index:30;right:max(calc((100vw - 540px)/2 + 8px),8px);bottom:calc(var(--bottom) + 10px);width:68px;height:74px;border:0;padding:0;background:none;display:grid;place-items:start center;cursor:pointer;color:#fff}
    .gd-hub-fab img{position:relative;width:64px;height:64px;filter:drop-shadow(0 3px 3px #0009)}
    .gd-hub-fab b{position:absolute;bottom:0;left:-4px;right:-4px;font-size:12px;font-weight:900;color:#ffd166;text-shadow:0 0 3px #000,0 1px 2px #000}
    .gd-hub-badge{position:absolute;top:-7px;right:-7px;min-width:22px;height:22px;padding:0 5px;border-radius:11px;background:#ff3d9e;color:#fff;font-style:normal;font-size:12px;font-weight:900;line-height:22px;box-shadow:0 0 8px #ff3d9e}
    .gd-hub-fab.hot img{animation:gdHubWiggle 2.4s ease-in-out infinite}
    @keyframes gdHubWiggle{0%,70%,100%{transform:rotate(0)}74%{transform:rotate(-12deg) scale(1.08)}80%{transform:rotate(10deg) scale(1.08)}86%{transform:rotate(-6deg)}92%{transform:rotate(4deg)}}
    @keyframes gdHubGlow{from{filter:drop-shadow(0 0 2px #ffd16688)}to{filter:drop-shadow(0 0 10px #ffd166)}}
    .gd-hub-layer .activity-card{display:flex;flex-direction:column}
    .gd-hub-title{flex:none;margin:0;padding:14px;text-align:center;font-size:20px;color:#ffd166;border-bottom:1px solid #35406d;background:#111838}
    .gd-hub-body{flex:1;min-height:0;overflow:auto;overscroll-behavior:contain;padding:12px;display:grid;gap:14px;align-content:start}
    .gd-hub-coach{display:grid;grid-template-columns:54px 1fr;gap:10px;align-items:center;padding:12px;border-radius:16px;background:linear-gradient(135deg,#783dff,#ff3d9e 70%,#ff8a3d);color:#fff}
    .gd-hub-coach>i{font-style:normal;font-size:40px;text-align:center}
    .gd-hub-coach b{display:block;font-size:16px}.gd-hub-coach small{display:block;font-size:13px;opacity:.92;margin-top:2px}
    .gd-hub-coach button{margin-top:8px;border:0;border-radius:999px;padding:6px 16px;font:inherit;font-weight:900;background:#fff;color:#c2185b;cursor:pointer}
    .gd-hub-sec h4{margin:0 2px 8px;color:#ffd166;font-size:15px;display:flex;justify-content:space-between}.gd-hub-sec h4 small{color:#8d97c7;font-weight:400}
    .gd-hub-list{display:grid;gap:8px}
    .gd-hub-row{display:grid;grid-template-columns:40px minmax(0,1fr) auto;gap:10px;align-items:center;padding:10px 12px;border-radius:14px;background:#151b3d;border:1px solid #2b3566;color:#f8faff}
    .gd-hub-row>i{font-style:normal;font-size:26px;text-align:center}
    .gd-hub-row b{display:block;font-size:14px;line-height:1.3}.gd-hub-row small{display:block;color:#9aa3cf;font-size:12px;margin-top:2px}
    .gd-hub-row .bar{position:relative;height:16px;border-radius:8px;background:#0b1026;border:1px solid #35406d;margin-top:5px;overflow:hidden}
    .gd-hub-row .bar span{position:absolute;inset:0 auto 0 0;background:linear-gradient(90deg,#783dff,#ff3d9e)}
    .gd-hub-row .bar em{position:relative;display:block;text-align:center;font-style:normal;font-size:11px;font-weight:900;line-height:14px}
    .gd-hub-row button{border:0;border-radius:999px;padding:7px 14px;font:inherit;font-weight:900;cursor:pointer;white-space:nowrap;background:#2e3a78;color:#d6dcff}
    .gd-hub-row.ready{border-color:#ffd166;background:linear-gradient(135deg,#3a2a08,#1c1640);position:relative;overflow:hidden;animation:gdHubReady 1.6s ease-in-out infinite}
    .gd-hub-row.ready:after{content:"";position:absolute;top:0;bottom:0;width:40%;left:-60%;background:linear-gradient(100deg,transparent,#ffffff33,transparent);animation:gdHubShine 2.2s ease-in-out infinite;pointer-events:none}
    .gd-hub-row.ready button{background:linear-gradient(180deg,#ffd166,#f2a516);color:#3a1d05;animation:gdPulse 1.4s ease-in-out infinite}
    .gd-hub-row.offer button{background:linear-gradient(90deg,#783dff,#ff3d9e);color:#fff}
    .gd-hub-row.done{opacity:.5}.gd-hub-row.done button{background:none;color:#7ff0c4;padding:0}
    .gd-hub-row button:disabled{animation:none;opacity:.6}
    @keyframes gdHubReady{0%,100%{box-shadow:0 0 0 #ffd16600}50%{box-shadow:0 0 14px #ffd166aa}}
    @keyframes gdHubShine{0%{left:-60%}60%,100%{left:120%}}
    .gd-hub-empty{color:#8d97c7;text-align:center;padding:8px;font-size:13px}
    .gd-hico{display:block;width:100%;height:100%;object-fit:contain;filter:drop-shadow(0 2px 2px #0008)}
    .gd-rw-row>i .gd-hico{width:36px;height:36px;margin:auto}.gd-hub-row>i .gd-hico{width:42px;height:42px;margin:auto}.gd-hub-coach>i .gd-hico{width:58px;height:58px;margin:auto}
    .gd-ms-card>span .gd-hico{width:62px;height:62px}.gd-dr-ring>span>i .gd-hico{width:64px;height:64px;margin:auto}
    .gd-done-toast{position:fixed;z-index:60;left:50%;top:calc(env(safe-area-inset-top) + 10px);width:min(92vw,420px);transform:translate(-50%,-140%);display:grid;grid-template-columns:52px 1fr auto;gap:10px;align-items:center;padding:10px 12px;border:2px solid #ffd166;border-radius:16px;background:linear-gradient(135deg,#2a1c5e,#4a1f6e 60%,#6a2a4e);color:#fff;box-shadow:0 8px 24px #000a,0 0 18px #ffd16655;cursor:pointer;transition:transform .45s cubic-bezier(.2,1.4,.4,1)}
    .gd-done-toast.show{transform:translate(-50%,0)}
    .gd-done-toast>i{width:52px;height:52px;animation:gdHubWiggle 1.6s ease-in-out infinite}.gd-done-toast>i img{width:100%;height:100%;object-fit:contain;border-radius:10px}
    .gd-done-toast b{display:block;color:#ffd166;font-size:15px}.gd-done-toast small{display:block;font-size:13px;opacity:.92;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
    .gd-done-toast em{font-style:normal;font-weight:900;font-size:13px;padding:6px 10px;border-radius:999px;background:linear-gradient(180deg,#ffd166,#f2a516);color:#3a1d05;white-space:nowrap}
    @media (prefers-reduced-motion: reduce){.gd-hub-fab.hot img,.gd-hub-row.ready,.gd-hub-row.ready:after,.gd-hub-row.ready button,.gd-done-toast>i{animation:none}.gd-done-toast{transition:none}}`;
  document.head.appendChild(hubStyle);

  const hubFab = $('#openRewardHub');
  const hubLayer = document.createElement('section');
  hubLayer.className = 'activity-layer gd-hub-layer';
  hubLayer.hidden = true;
  hubLayer.setAttribute('aria-label', '獎勵');
  hubLayer.innerHTML = '<div class="activity-card"><h2 class="gd-hub-title">獎勵</h2><div class="gd-hub-body"><div class="gd-hub-empty">讀取中…</div></div><button class="activity-close gd-hub-close" aria-label="關閉獎勵">×</button></div>';
  document.body.appendChild(hubLayer);
  const hubBody = $('.gd-hub-body', hubLayer);
  $('.gd-hub-close', hubLayer).onclick = () => (hubLayer.hidden = true);
  hubLayer.addEventListener('click', (e) => { if (e.target === hubLayer) hubLayer.hidden = true; });

  // ---------- 獎勵頁上半：本期卡片碎片、每日挖寶、可重複任務（GDBO /missions/daily） ----------
  // 每 30 天一張卡（財神→羅馬→海盜→農場→惡魔→雷神 輪兩輪），30 片碎片合成；碎片來自挖寶與任務第 5／10 次。
  const DR_GAMES = { 91009: '財神', 91006: '羅馬競技場', 91005: '金銀島', 91007: '開心農場', 91008: '惡魔偵探', 91004: '雷神索爾' };
  const TERRAIN = { SAND: '砂岩', GRASS: '草地', ICE: '冰原', VOLCANO: '火山' };
  // 挖寶美術圖（icons/dig/）：1,000 G 一枚金幣、3,000 G 一疊、大獎金幣山、綁定D鑽、碎片、開箱、石頭
  const DIG_IMG = { COINS: 'coin', DIAMONDS: 'diamond', FRAGMENT: 'fragment', CHEST: 'chest-open', EMPTY: 'rock' };
  const digIcon = (c) => `<img src="icons/dig/${c.big ? 'jackpot' : c.kind === 'COINS' && c.amount >= 3000 ? 'coins' : DIG_IMG[c.kind] || 'rock'}.webp" alt="">`;
  // 開挖次數：剩幾次/最多存幾次，存滿時加 (MAX)
  const digLeft = (d) => `${d.charges}/${d.maxCharges}${d.charges >= d.maxCharges ? ' (MAX)' : ''}`;
  const FRAG_ICO = '<img class="gd-dig-ico" src="icons/dig/fragment.webp" alt="碎片">';
  const drStyle = document.createElement('style');
  drStyle.textContent = `
    .gd-dr-wallet{display:grid;grid-template-columns:1fr 1fr;gap:8px}
    .gd-dr-wallet span{display:flex;align-items:center;gap:6px;padding:8px 12px;border-radius:14px;background:#0b1026;border:1px solid #35406d;color:#cfd6ff;font-size:13px;min-width:0}
    .gd-dr-wallet b{margin-left:auto;font-size:16px;color:#ffd166;white-space:nowrap}.gd-dr-wallet .d b{color:#7fe3ff}
    .gd-dr-wallet small{display:block;font-size:10px;color:#8d97c7;text-align:right}
    .gd-dr-card{position:relative;display:grid;grid-template-columns:96px 1fr;gap:12px;align-items:center;padding:12px;border-radius:18px;background:radial-gradient(circle at 20% 0,#5b2ea8,#1a1446 60%);border:2px solid #ffd16688}
    .gd-dr-art{position:relative;width:96px;aspect-ratio:3/4;border-radius:12px;overflow:hidden;border:3px solid #ffd166;background:#0b1026;box-shadow:0 0 18px #ffd16655}
    .gd-dr-art img{width:100%;height:100%;object-fit:cover;filter:grayscale(1) brightness(.35);transition:filter .6s}
    .gd-dr-art.done img{filter:none}
    .gd-dr-art em{position:absolute;inset:auto 0 0;padding:2px;text-align:center;font-style:normal;font-weight:900;font-size:12px;background:#000a;color:#ffd166}
    .gd-dr-art i{position:absolute;inset:0;display:grid;place-items:center;font-style:normal;font-size:34px;color:#ffd166;text-shadow:0 0 8px #000}
    .gd-dr-info h5{margin:0;font-size:16px;color:#fff}.gd-dr-info small{display:block;color:#c7cdf5;font-size:12px;margin-top:3px}
    .gd-dr-frag{position:relative;height:34px;margin-top:6px;background:url(icons/dig/bar.webp) center/100% 100% no-repeat}
    .gd-dr-frag>div{position:absolute;left:10%;right:11.5%;top:31%;bottom:25%;border-radius:6px;overflow:hidden}
    .gd-dr-frag span{position:absolute;inset:0 auto 0 0;background:linear-gradient(90deg,#ffb703,#ffd166,#fff3b0);transition:width .8s cubic-bezier(.2,.9,.3,1.2)}
    .gd-dr-frag em{position:absolute;inset:0;display:flex;align-items:center;justify-content:center;gap:3px;font-style:normal;font-weight:900;font-size:13px;color:#fff;text-shadow:0 0 3px #000,0 1px 2px #000}
    .gd-dig-ico{width:18px;height:18px;object-fit:contain;vertical-align:-4px}
    .gd-dr-dig{display:grid;grid-template-columns:48px 1fr auto;gap:10px;align-items:center;width:100%;padding:10px 12px;border-radius:16px;border:2px solid #7a5a2a;background:linear-gradient(135deg,#4a3218,#2a1c10);color:#fff;font:inherit;text-align:left;cursor:pointer}
    .gd-dr-dig i{display:block;height:48px;background:url(icons/dig/shovel.webp) center/contain no-repeat}.gd-dr-dig b{display:block;font-size:15px}.gd-dr-dig small{display:block;font-size:12px;color:#e8d2a8}
    .gd-dr-dig em{font-style:normal;font-weight:900;border-radius:999px;padding:6px 14px;background:#5a4630;color:#d8c4a0}
    .gd-dr-dig.hot{border-color:#ffd166;animation:gdHubReady 1.6s ease-in-out infinite}.gd-dr-dig.hot em{background:linear-gradient(180deg,#ffd166,#f2a516);color:#3a1d05;animation:gdPulse 1.4s ease-in-out infinite}
    .gd-dr-dig.hot i{animation:gdDigSwing .9s ease-in-out infinite;transform-origin:70% 70%}
    @keyframes gdDigSwing{0%,100%{transform:rotate(0)}50%{transform:rotate(-28deg)}}
    .gd-dr-tasks{display:grid;grid-template-columns:repeat(3,1fr);gap:10px 8px}
    .gd-dr-task{display:flex;flex-direction:column;align-items:center;gap:4px;padding:0;border:0;background:none;color:#f8faff;font:inherit;cursor:pointer;min-width:0}
    .gd-dr-ring{position:relative;width:78px;height:78px;border-radius:50%;padding:6px;background:conic-gradient(#ff3d9e var(--p),#2b3566 0)}
    .gd-dr-ring>span{display:grid;place-items:center;width:100%;height:100%;border-radius:50%;overflow:hidden;background:#151b3d;border:2px solid #0b1026}
    .gd-dr-ring img{width:100%;height:100%;object-fit:cover}.gd-dr-ring>span>i{font-style:normal;font-size:28px}
    .gd-dr-ring b{position:absolute;left:50%;bottom:-6px;transform:translateX(-50%);padding:0 7px;border-radius:9px;background:#0b1026;border:1px solid #ffd166;color:#ffd166;font-size:11px;white-space:nowrap}
    .gd-dr-task small{font-size:11px;line-height:1.25;color:#c7cdf5;text-align:center;min-height:2.5em;margin-top:6px}
    .gd-dr-task em{font-style:normal;font-size:11px;color:#8d97c7}
    .gd-dr-task.ready .gd-dr-ring{background:conic-gradient(#ffd166 100%,#ffd166 0);animation:gdHubReady 1.4s ease-in-out infinite;box-shadow:0 0 14px #ffd166}
    .gd-dr-task.ready em{color:#3a1d05;background:linear-gradient(180deg,#ffd166,#f2a516);border-radius:999px;padding:2px 8px;font-weight:900}
    .gd-dr-task.max{opacity:.55}
    .gd-dig-layer{z-index:60}
    .gd-dig-card{width:min(94vw,440px);border-radius:22px;padding:14px 14px 64px;background:#1a1230;border:3px solid #7a5a2a;color:#fff;position:relative}
    .gd-dig-card h3{margin:0 0 4px;text-align:center;color:#ffd166}.gd-dig-head{display:flex;justify-content:space-between;font-size:13px;color:#e8d2a8;margin-bottom:8px}
    .gd-dig-grid{display:grid;grid-template-columns:repeat(5,1fr);gap:0;border-radius:12px;overflow:hidden;border:3px solid #5a3a1a;box-shadow:0 4px 0 #2a1a0c,0 6px 14px #0008}
    /* 整片地面：一張地面圖蓋滿 5×5，每格顯示自己那一塊，拼起來是同一張圖 */
    .gd-dig-cell{position:relative;aspect-ratio:1;border:0;padding:0;cursor:pointer;font:inherit;color:#fff;background:0 0/500% 500% no-repeat;box-shadow:inset 1px 1px 0 #ffffff30,inset -1px -1px 0 #00000038}
    .t-SAND .gd-dig-cell{background-image:url(icons/dig/ground-sand.webp)}
    .t-VOLCANO .gd-dig-cell{background-image:url(icons/dig/ground-volcano.webp)}
    .t-GRASS .gd-dig-cell{background-image:url(icons/dig/ground-grass.webp)}
    .t-ICE .gd-dig-cell{background-image:url(icons/dig/ground-ice.webp)}
    .gd-dig-cell:not(.dug):active{filter:brightness(.85)}
    /* 挖開：比地面低一層的土，上緣有陰影，相鄰的坑連成一片 */
    .gd-dig-cell.dug{cursor:default;background-color:#9c6a35;box-shadow:inset 0 10px 9px -5px #000b,inset 7px 0 7px -5px #0008,inset -2px -2px 3px #ffffff1a;display:grid;place-items:center;align-content:center}
    .t-SAND .gd-dig-cell.dug{background-image:url(icons/dig/ground-sand-under.webp)}
    .t-GRASS .gd-dig-cell.dug{background-color:#7a4a24;background-image:url(icons/dig/ground-grass-under.webp)}
    .t-ICE .gd-dig-cell.dug{background-color:#4f7ea6;background-image:url(icons/dig/ground-ice-under.webp)}
    .t-VOLCANO .gd-dig-cell.dug{background-color:#3a1f1a;background-image:url(icons/dig/ground-volcano-under.webp)}
    .gd-dig-cell.dug i{display:block;width:72%;line-height:0}.gd-dig-cell.dug i img{width:100%;height:auto;filter:drop-shadow(0 2px 2px #0008)}
    .gd-dig-cell.dug small{position:absolute;left:0;right:0;bottom:1px;font-size:10px;color:#ffd166;font-weight:900;line-height:1.1;text-shadow:0 0 3px #000,0 1px 2px #000}
    .gd-dig-cell.dug.big:before{content:'';position:absolute;inset:0;background:radial-gradient(#ffd16688,transparent 70%);pointer-events:none}
    .gd-dig-cell.hit{animation:gdDigHit .32s steps(4)}
    .gd-dig-cell.pop i{animation:gdDigPop .5s cubic-bezier(.2,1.6,.4,1)}
    @keyframes gdDigHit{0%{transform:translate(0)}25%{transform:translate(-3px,2px)}50%{transform:translate(3px,-2px)}75%{transform:translate(-2px,-1px)}100%{transform:translate(0)}}
    @keyframes gdDigPop{0%{transform:scale(0) translateY(10px)}100%{transform:scale(1)}}
    .gd-dig-msg{margin-top:10px;text-align:center;min-height:22px;color:#ffd166;font-weight:900}
    .gd-dig-legend{margin-top:6px;text-align:center;font-size:11px;color:#a99a80}
    .gd-dig-banner{position:absolute;inset:0;display:grid;place-items:center;border-radius:20px;background:#000b;text-align:center;animation:gdDigPop .5s}
    .gd-dig-banner b{display:block;font-size:24px;color:#ffd166}
    .gd-dig-ribbon{position:relative;width:min(84vw,360px);aspect-ratio:640/260;margin:0 auto;background:url(icons/dig/banner.webp) center/contain no-repeat}
    .gd-dig-ribbon b{position:absolute;left:0;right:0;top:51%;font-size:22px;color:#fff;text-shadow:0 2px 0 #7a1010,0 0 6px #000}.gd-dig-banner small{display:block;margin-top:6px;color:#fff}
    .gd-dig-banner .gd-dr-art{margin:10px auto;width:120px}
    @media (prefers-reduced-motion: reduce){.gd-dr-dig.hot,.gd-dr-dig.hot i,.gd-dr-dig.hot em,.gd-dr-task.ready .gd-dr-ring,.gd-dig-cell.hit,.gd-dig-cell.pop i{animation:none}}`;
  document.head.appendChild(drStyle);

  /** 獎勵頁音效（跟 GD 音源的音效音量）：挖掘、進度、完成、大獎、卡片合成。 */
  let drAudio;
  function drSound(kind) {
    const level = window.GDAudio ? GDAudio.sfx : 1;
    if (!level) return;
    try {
      drAudio ||= new (window.AudioContext || window.webkitAudioContext)();
      if (drAudio.state === 'suspended') drAudio.resume();
      const t = drAudio.currentTime;
      const tone = (freq, at, dur, type = 'square', vol = 0.06, slide) => {
        const o = drAudio.createOscillator(), g = drAudio.createGain();
        o.type = type; o.frequency.setValueAtTime(freq, t + at);
        if (slide) o.frequency.exponentialRampToValueAtTime(slide, t + at + dur);
        g.gain.setValueAtTime(vol * level, t + at); g.gain.exponentialRampToValueAtTime(0.001, t + at + dur);
        o.connect(g).connect(drAudio.destination); o.start(t + at); o.stop(t + at + dur + 0.02);
      };
      const noise = (at, dur, vol = 0.25, cutoff = 900) => {
        const b = drAudio.createBuffer(1, Math.floor(drAudio.sampleRate * dur), drAudio.sampleRate), d = b.getChannelData(0);
        for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length) ** 2;
        const s = drAudio.createBufferSource(), f = drAudio.createBiquadFilter(), g = drAudio.createGain();
        s.buffer = b; f.type = 'lowpass'; f.frequency.value = cutoff; g.gain.value = vol * level;
        s.connect(f).connect(g).connect(drAudio.destination); s.start(t + at);
      };
      if (kind === 'dig') { noise(0, 0.16, 0.35, 1400); tone(140, 0, 0.12, 'triangle', 0.18, 60); }
      else if (kind === 'rock') { noise(0, 0.25, 0.3, 500); tone(90, 0, 0.2, 'triangle', 0.15, 45); }
      else if (kind === 'small') { tone(988, 0, 0.15); tone(1319, 0.07, 0.2); }
      else if (kind === 'gem') { [1568, 2093, 2637].forEach((f, i) => tone(f, i * 0.06, 0.25, 'sine', 0.08)); }
      else if (kind === 'frag') { tone(660, 0, 0.1, 'triangle', 0.1, 990); tone(1320, 0.1, 0.25, 'sine', 0.07); }
      else if (kind === 'big') { [523, 659, 784, 1047, 1319, 1568].forEach((f, i) => tone(f, i * 0.07, 0.3, 'square', 0.06)); noise(0.42, 0.3, 0.12, 5000); }
      else if (kind === 'progress') { tone(700, 0, 0.08, 'square', 0.04, 1100); }
      else if (kind === 'done') { [523, 659, 784].forEach((f) => tone(f, 0, 0.5, 'triangle', 0.07)); tone(1047, 0.18, 0.5, 'square', 0.05); }
      else if (kind === 'card') { [392, 523, 659, 784, 1047].forEach((f, i) => tone(f, i * 0.12, 0.45, 'square', 0.06)); [523, 659, 784, 1047].forEach((f) => tone(f, 0.66, 1.1, 'triangle', 0.06)); noise(0.66, 0.6, 0.1, 6000); }
    } catch { /* 不支援音效時略過 */ }
  }

  const drArt = (c, done) => {
    const img = catalog.find((g) => g[0] === DR_GAMES[c.game.gameId])?.[7];
    return `<div class="gd-dr-art ${done ? 'done' : ''}">${img ? `<img src="${esc(img)}" alt="">` : ''}${done ? '' : '<i>?</i>'}<em>${esc(c.card?.rarity || '')} ${esc(c.game.name)}</em></div>`;
  };
  const drTask = (t, i) => {
    const maxed = t.claimed >= t.times, ready = t.claimable > 0;
    const pct = maxed ? 100 : Math.min(100, Math.floor((t.progress / t.target) * 100));
    const img = catalog.find((g) => g[0] === DR_GAMES[t.game])?.[7];
    const left = maxed ? '已完成' : ready ? `領 ${coins(t.claimable * t.reward)}${t.rewardKind === 'DIAMOND' ? ' D' : ''}` : `${t.metric === 'WAGER' ? coins(t.progress) : num(t.progress)}/${t.metric === 'WAGER' ? coins(t.target) : num(t.target)}`;
    return `<button class="gd-dr-task ${ready ? 'ready' : ''} ${maxed ? 'max' : ''}" data-dr-task="${i}"><span class="gd-dr-ring" style="--p:${pct}%"><span>${img ? `<img src="${esc(img)}" alt="">` : `<i>${hubIco(t.game === 'ALL' ? '🎰' : '🎯')}</i>`}</span><b>${Math.min(t.completions, t.times)}/${t.times}</b></span><small>${esc(t.title)}</small><em>${left}</em></button>`;
  };
  function dailyHtml(dd) {
    const c = dd.cycle, dg = dd.dig, frag = Math.min(c.fragments, c.need);
    return `<div class="gd-dr-wallet"><span>G幣<b>${coins(me?.mainAvailable || 0)}</b></span><span class="d">D鑽<b>${num(dd.diamonds.paid + dd.diamonds.bound)}${dd.diamonds.bound ? `<small>綁定 ${num(dd.diamonds.bound)}</small>` : ''}</b></span></div>`
      + `<section class="gd-dr-card">${drArt(c, c.granted)}<div class="gd-dr-info"><h5>第 ${c.no} 期・${esc(c.game.name)}卡片</h5><small>${c.startDay.slice(5).replace('-', '/')}–${c.endDay.slice(5).replace('-', '/')}・剩 ${c.daysLeft} 天</small>`
      + `<div class="gd-dr-frag"><div><span style="width:${Math.floor((frag / c.need) * 100)}%"></span></div><em>${FRAG_ICO} ${frag} / ${c.need}</em></div>`
      + `<small>${c.granted ? '已合成！卡片已放進卡冊' : '碎片：每日挖寶、任務第 5／10 次・期末沒集滿作廢'}</small></div></section>`
      + `<button class="gd-dr-dig ${dg.charges ? 'hot' : ''}" data-dr-dig><i></i><span><b>每日挖寶</b><small>大秘寶・已挖 ${dg.cells.filter((x) => x.dug).length}/25・開挖 ${digLeft(dg)}</small></span><em>${dg.charges ? '去挖' : digNext(dg) + ' 補'}</em></button>`
      + `<section class="gd-hub-sec"><h4>可重複任務<small>每個 10 次</small></h4><div class="gd-dr-tasks">${dd.tasks.map(drTask).join('')}</div></section>`;
  }
  /** 可領的任務次數＋可挖次數（給右下鈕紅點） */
  const dailyReady = (dd) => (dd ? dd.tasks.filter((t) => t.claimable > 0).length + (dd.dig.charges > 0 ? 1 : 0) : 0);

  function bindDaily(dd) {
    // 碎片比上次看到的多：進度條從舊值長到新值，邊長邊響
    const bar = $('.gd-dr-frag span', hubBody), key = `gd-dr-frag-${dd.cycle.no}`;
    const prev = Number(localStorage.getItem(key) || 0), cur = Math.min(dd.cycle.fragments, dd.cycle.need);
    if (bar && cur > prev) {
      bar.style.width = `${Math.floor((prev / dd.cycle.need) * 100)}%`;
      setTimeout(() => { bar.style.width = `${Math.floor((cur / dd.cycle.need) * 100)}%`; }, 120);
      for (let i = 0; i < Math.min(cur - prev, 8); i++) setTimeout(() => drSound('progress'), 200 + i * 90);
    }
    try { localStorage.setItem(key, String(cur)); } catch { /* 無痕模式 */ }
    const dig = $('[data-dr-dig]', hubBody);
    if (dig) dig.onclick = () => openDig(dd);
    $$('[data-dr-task]', hubBody).forEach((b) => (b.onclick = async () => {
      const t = dd.tasks[Number(b.dataset.drTask)];
      if (t.claimable > 0) {
        b.disabled = true;
        try {
          const from = me.mainAvailable;
          const r = await api.call(`/missions/daily/tasks/${encodeURIComponent(t.key)}/claim`, { method: 'POST' });
          drSound(r.fragments ? 'done' : 'small');
          if (!matchMedia('(prefers-reduced-motion: reduce)').matches) await Promise.race([coinBurst(b, $('#openWallet .coin')), new Promise((ok) => setTimeout(ok, 2500))]);
          if (Number(r.coins) > 0) countUp($('#balance'), from, from + Number(r.coins));
          if (Number(r.diamonds) > 0) toast(`獲得 ${num(r.diamonds)} D鑽`);
          if (r.card) await showCardWon(r.card, r.state.cycle);
          await refresh();
        } catch (err) { toast(err.message); }
        loadHub().catch(() => {});
        return;
      }
      if (t.claimed >= t.times) return;
      hubLayer.hidden = true;
      const name = DR_GAMES[t.game];
      if (name) goToGame(name);
    }));
  }

  // ----- 挖寶畫面 -----
  const digLayer = document.createElement('section');
  digLayer.className = 'activity-layer gd-dig-layer';
  digLayer.hidden = true;
  digLayer.setAttribute('aria-label', '每日挖寶');
  document.body.appendChild(digLayer);
  digLayer.addEventListener('click', (e) => { if (e.target === digLayer) closeDig(); });
  let digState = null, digBusy = false;
  function closeDig() { digLayer.hidden = true; loadHub().catch(() => {}); }
  function renderDig(msg = '') {
    const d = digState.dig;
    digLayer.innerHTML = `<div class="gd-dig-card t-${d.terrain}"><h3>每日挖寶・${TERRAIN[d.terrain]}</h3>`
      + `<div class="gd-dig-head"><span>大秘寶・已挖 ${d.cells.filter((x) => x.dug).length}/25</span><span>開挖 <b style="color:#ffd166">${digLeft(d)}</b></span></div>`
      + `<p class="fam-note" style="margin:2px 0 6px">每天 ${(d.chargeHours || [7, 12, 17, 22]).map((h) => String(h).padStart(2, '0') + ':00').join('、')} 各補 1 次，沒挖可以存著${d.charges < d.maxCharges ? `・下次 ${digNext(d)}` : '・已存滿'}</p>`
      + `<div class="gd-dig-grid">${d.cells.map((c, i) => (c.dug
        ? `<div class="gd-dig-cell dug ${c.big ? 'big' : ''}" style="background-position:${(i % 5) * 25}% ${Math.floor(i / 5) * 25}%"><i>${digIcon(c)}</i>${c.amount && c.kind !== 'FRAGMENT' ? `<small>${c.kind === 'DIAMONDS' ? num(c.amount) : compact(c.amount)}</small>` : ''}</div>`
        : `<button class="gd-dig-cell" data-cell="${i}" style="background-position:${(i % 5) * 25}% ${Math.floor(i / 5) * 25}%" aria-label="挖第 ${i + 1} 格"></button>`)).join('')}</div>`
      + `<div class="gd-dig-msg">${msg}</div><div class="gd-dig-legend">每天 07、12、17、22 點各 +1 次・每挖 4 次 ${FRAG_ICO}+1（一期 120 次集滿 30 片換本期卡）・挖完 25 格送 ${coins(d.clearReward.coins)} G 換下一張地圖</div>`
      + `<button class="activity-close" aria-label="關閉挖寶">×</button></div>`;
    $('.activity-close', digLayer).onclick = closeDig;
    $$('[data-cell]', digLayer).forEach((b) => (b.onclick = () => digCell(b, Number(b.dataset.cell))));
  }
  function openDig(dd) {
    digState = dd;
    digLayer.hidden = false;
    renderDig(dd.dig.charges ? '點一格開挖！' : `次數用完了，${digNext(dd.dig)} 補 1 次`);
  }
  async function digCell(btn, cell) {
    if (digBusy) return;
    if (!digState.dig.charges) { renderDig(`次數用完了，${digNext(digState.dig)} 補 1 次`); drSound('rock'); return; }
    digBusy = true;
    btn.classList.add('hit');
    drSound('dig');
    try {
      const [r] = await Promise.all([api.call('/missions/daily/dig', { method: 'POST', body: { cell } }), new Promise((ok) => setTimeout(ok, 340))]);
      const k = r.reward.kind;
      const label = k === 'COINS' || k === 'CHEST' ? `${k === 'CHEST' ? '寶箱開出' : '挖到'} ${coins(r.reward.amount)} G幣！` : k === 'DIAMONDS' ? `挖到 ${num(r.reward.amount)} 綁定D鑽！` : k === 'FRAGMENT' ? '挖到卡片碎片！' : '只有石頭…下次再試試';
      const fragNote = r.reward.fragment ? `　${FRAG_ICO}+1 碎片（本期第 ${r.state.cycle.fragments}/${r.state.cycle.need} 片）` : '';
      // 清圖時先顯示這張圖挖完的樣子，再換圖
      digState = r.cleared ? { ...r.state, dig: { ...digState.dig, cells: digState.dig.cells.map((c, i) => (i === cell ? { dug: true, ...r.reward } : c)), charges: r.state.dig.charges } } : r.state;
      renderDig(label + fragNote);
      const el = $$('.gd-dig-cell', digLayer)[cell];
      el?.classList.add('pop');
      drSound(r.reward.big ? 'big' : k === 'DIAMONDS' ? 'gem' : k === 'FRAGMENT' ? 'frag' : k === 'EMPTY' ? 'rock' : 'small');
      if (r.cleared) {
        await new Promise((ok) => setTimeout(ok, 900));
        drSound('done');
        const banner = document.createElement('div');
        banner.className = 'gd-dig-banner';
        banner.innerHTML = `<div><div class="gd-dig-ribbon"><b>地圖完成！</b></div><small>+${coins(r.cleared.coins)} G幣${r.cleared.fragments ? `　${FRAG_ICO}×${r.cleared.fragments}` : ''}</small><small>下一張：${TERRAIN[r.cleared.nextTerrain]}</small></div>`;
        $('.gd-dig-card', digLayer).appendChild(banner);
        await new Promise((ok) => setTimeout(ok, 2000));
        digState = r.state;
        renderDig('新地圖！');
      }
      if (r.card) await showCardWon(r.card, r.state.cycle);
      refresh().catch(() => {});
    } catch (err) {
      renderDig(esc(err.message));
    }
    digBusy = false;
  }
  /** 集滿 30 片：卡片翻開＋大音效 */
  function showCardWon(card, cycle) {
    drSound('card');
    return new Promise((done) => {
      const layer = document.createElement('section');
      layer.className = 'activity-layer gd-dig-layer';
      layer.innerHTML = `<div class="gd-dig-card" style="text-align:center"><div class="gd-dig-banner" style="position:static;background:none"><div><b>🃏 碎片集滿！</b>${drArt({ ...cycle, card }, true)}<small>獲得「${esc(card.name)}」${esc(card.rarity)} 卡，已放進卡冊</small></div></div><button class="activity-close" aria-label="關閉">×</button></div>`;
      document.body.appendChild(layer);
      const close = () => { layer.remove(); done(); };
      $('.activity-close', layer).onclick = close;
      layer.addEventListener('click', (e) => { if (e.target === layer) close(); });
    });
  }

  const pctOf = (p, t) => (t > 0 ? Math.min(100, Math.floor((p / t) * 100)) : 0);
  const MISSION_SRC = { newbie: '新手任務', daily: '每日任務', weekly: '本週加碼', family: '家族任務' };

  /** 把任務、簽到、信件、月卡整理成 可領／進行中／已領 三堆。 */
  async function hubData() {
    const [ms, mc, mailData, offerData, daily] = await Promise.all([
      api.call('/missions').catch(() => null),
      api.call('/me/month-cards').catch(() => null),
      api.call('/mail').catch(() => null),
      api.call('/promotions/offers').catch(() => null),
      api.call('/missions/daily').catch(() => null),
    ]);
    const ready = [], doing = [], done = [], offers = [];
    if (ms) {
      const c = ms.checkin, today = c.rewards.find((r) => r.day === c.day);
      (c.checkedIn ? done : ready).push({ icon: '📅', title: `每日簽到・第 ${c.day} 天`, reward: today?.coins || 0, path: '/missions/checkin' });
      const nb = ms.newbie && ms.newbie.active ? ms.newbie : null;
      const lists = [['newbie', nb ? nb.tasks.filter((t) => t.state !== 'LOCKED').map((t) => ({ ...t, metric: t.kind, claimPath: `/missions/newbie/${t.id}/claim`, go: t.kind === 'ROUNDS' || t.kind === 'WAGER' || t.kind === 'GAMES' ? '' : null })) : []],
        ...['daily', 'weekly', 'family'].map((k) => [k, (ms[k] || []).map((m) => ({ ...m, claimPath: `/missions/${m.id}/claim`, go: m.gameName || '' }))])];
      for (const [src, list] of lists) for (const m of list) {
        const item = { icon: src === 'family' ? '🛡️' : src === 'newbie' ? '🌱' : src === 'weekly' ? '🔥' : '🎯', title: m.title, src: MISSION_SRC[src], tab: src === 'family' ? 'family' : 'missions', reward: m.reward, progress: m.progress, target: m.target, wager: m.metric === 'WAGER', go: m.go };
        if (m.state === 'CLAIMABLE') ready.push({ ...item, path: m.claimPath });
        else if (m.state === 'CLAIMED') done.push(item);
        else doing.push(item);
      }
    }
    const now = Date.now();
    for (const m of mailData?.mail || []) {
      if (m.reward_coins && !m.claimed_at && (!m.expires_at || Date.parse(m.expires_at) > now)) ready.push({ icon: '📩', title: m.title, src: m.expires_at ? `信箱・領取期限 ${time(m.expires_at)}` : '信箱獎勵', reward: m.reward_coins, path: `/mail/${m.id}/claim` });
    }
    for (const c of mc?.cards || []) {
      if (c.active && !c.claimedToday) ready.push({ icon: '💳', title: `${c.name}・今日 G幣`, src: `生效中・剩 ${c.daysLeft} 天，沒領作廢`, reward: c.daily, path: `/me/month-cards/${encodeURIComponent(c.type)}/claim` });
      else if (c.active) done.push({ icon: '💳', title: `${c.name}・今日已領`, src: `剩 ${c.daysLeft} 天`, reward: c.daily });
      else offers.push({ icon: '💳', title: `${c.name}`, src: `NT$${num(c.priceNtd)}・立即 ${coins(c.instant)}＋每天 ${coins(c.daily)}，${c.days} 天共 ${coins(c.total)}`, shop: true });
    }
    for (const o of offerData?.offers || []) offers.push({ icon: '🎁', title: o.name, src: `${o.description || ''}${o.endsAt ? `${o.description ? '・' : ''}至 ${time(o.endsAt)}` : ''}` });
    doing.sort((a, b) => pctOf(b.progress, b.target) - pctOf(a.progress, a.target));
    return { ready, doing, done, offers, daily };
  }

  /** 教練：有可領的先叫你領；沒有就挑最接近完成的，告訴你還差多少。 */
  function coachTip(d) {
    if (d.ready.length) {
      const total = d.ready.reduce((s, x) => s + Number(x.reward || 0), 0);
      return { title: `有 ${d.ready.length} 項獎勵可以領！`, sub: total ? `合計 ${coins(total)} G幣，按下面「領取」就入帳` : '按下面「領取」就入帳' };
    }
    const next = d.doing[0];
    if (next) {
      const left = Math.max(0, next.target - next.progress);
      const unit = next.wager ? `${coins(left)} G 押注` : `${num(left)} 次`;
      return { title: `再 ${unit}，就能領 ${coins(next.reward)} G幣`, sub: `${next.src}「${next.title}」已完成 ${pctOf(next.progress, next.target)}%`, item: next };
    }
    if (d.offers.some((o) => o.shop)) return { title: '今天的任務都完成了！', sub: '買月卡，每天登入多領一筆 G幣' };
    return { title: '今天的任務都完成了！', sub: '明天 00:00 有新任務' };
  }

  const hubRow = (x, kind, i) => {
    const sub = kind === 'doing'
      ? `<small>${esc(x.src)}</small><div class="bar"><span style="width:${pctOf(x.progress, x.target)}%"></span><em>${pctOf(x.progress, x.target)}%・${x.wager ? coins(x.progress) : num(x.progress)}/${x.wager ? coins(x.target) : num(x.target)}</em></div>`
      : x.src ? `<small>${esc(x.src)}</small>` : '';
    const reward = x.reward ? ` ${coins(x.reward)}` : '';
    const btn = kind === 'ready' ? `<button data-hub-claim="${i}">領取${reward}</button>`
      : kind === 'doing' ? `<button data-hub-go="${i}">前往</button>`
      : kind === 'offer' ? (x.shop ? `<button data-hub-shop>購買</button>` : '')
      : `<button disabled>✓${reward}</button>`;
    return `<div class="gd-hub-row ${kind}"><i>${hubIco(x.icon)}</i><span><b>${esc(x.title)}</b>${sub}</span>${btn}</div>`;
  };
  const hubSec = (title, note, rows) => `<section class="gd-hub-sec"><h4>${title}${note ? `<small>${note}</small>` : ''}</h4><div class="gd-hub-list">${rows}</div></section>`;

  function setBadge(n) {
    const badge = $('.gd-hub-badge', hubFab);
    badge.hidden = !n;
    badge.textContent = n > 99 ? '99+' : String(n);
    hubFab.classList.toggle('hot', n > 0);
  }

  // ---------- 任務完成通知：新完成（可領）的任務從上方滑下來，點一下打開獎勵頁 ----------
  // 看過的記在 localStorage（每個會員一份），所以玩完遊戲回大廳時，剛在遊戲裡完成的任務也會跳出來。
  const doneToast = document.createElement('div');
  doneToast.className = 'gd-done-toast';
  doneToast.hidden = true;
  document.body.appendChild(doneToast);
  let doneTimer = 0;
  doneToast.addEventListener('click', () => { doneToast.classList.remove('show'); hubFab.click(); });
  function showDoneToast(list) {
    const [first] = list, more = list.length - 1;
    const total = list.reduce((a, x) => a + Number(x.reward || 0), 0);
    doneToast.innerHTML = `<i>${first.img ? `<img src="${esc(first.img)}" alt="">` : hubIco(first.icon)}</i><span><b>任務完成！${more ? `（共 ${list.length} 項）` : ''}</b><small>${esc(first.title)}${more ? ` 等 ${list.length} 項` : ''}</small></span><em>${total ? `領 ${coins(total)}` : '去領取'}</em>`;
    doneToast.hidden = false;
    requestAnimationFrame(() => requestAnimationFrame(() => doneToast.classList.add('show')));
    try { drSound('done'); } catch { /* 沒有音效就略過 */ }
    clearTimeout(doneTimer);
    doneTimer = setTimeout(() => doneToast.classList.remove('show'), 5000);
  }
  function notifyDone(d) {
    const id = me?.profile?.aid;
    if (!id) return;
    const items = d.ready.filter((x) => x.path && x.path.startsWith('/missions/') && x.path !== '/missions/checkin')
      .map((x) => ({ key: `m:${x.path}`, icon: x.icon, title: x.title, reward: x.reward }));
    for (const t of d.daily?.tasks || []) {
      if (t.claimable > 0) items.push({ key: `c:${d.daily.cycle.no}:${t.key}:${t.completions}`, icon: t.game === 'ALL' ? '🎰' : '🎯', img: catalog.find((g) => g[0] === DR_GAMES[t.game])?.[7], title: t.title, reward: t.claimable * t.reward });
    }
    const storeKey = `gd-hub-seen-${id}`;
    let seen = [];
    try { seen = JSON.parse(localStorage.getItem(storeKey) || '[]'); } catch { /* 壞掉就重來 */ }
    const fresh = items.filter((x) => !seen.includes(x.key));
    if (!fresh.length) return;
    localStorage.setItem(storeKey, JSON.stringify([...seen, ...fresh.map((x) => x.key)].slice(-300)));
    if (hubLayer.hidden) showDoneToast(fresh);
  }

  let hubSeq = 0;
  async function loadHub() {
    const seq = ++hubSeq;
    const d = await hubData();
    if (seq !== hubSeq) return;
    setBadge(d.ready.length + dailyReady(d.daily));
    notifyDone(d);
    if (hubLayer.hidden) return;
    const tip = coachTip(d);
    hubBody.innerHTML = (d.daily ? dailyHtml(d.daily) : '') + `<div class="gd-hub-coach"><i>${hubIco('🧭')}</i><div><b>${esc(tip.title)}</b><small>${esc(tip.sub)}</small>${tip.item ? '<button data-hub-tip>帶我去</button>' : ''}</div></div>`
      + hubSec('可領取', d.ready.length ? `${d.ready.length} 項` : '', d.ready.map((x, i) => hubRow(x, 'ready', i)).join('') || '<div class="gd-hub-empty">目前沒有可領取的獎勵</div>')
      + hubSec('進行中', '完成就能領', d.doing.map((x, i) => hubRow(x, 'doing', i)).join('') || '<div class="gd-hub-empty">今天的任務都完成了</div>')
      + (d.offers.length ? hubSec('固定優惠', '', d.offers.map((x) => hubRow(x, 'offer')).join('')) : '')
      + (d.done.length ? hubSec('已領取', `${d.done.length} 項`, d.done.map((x) => hubRow(x, 'done')).join('')) : '');
    const go = (x) => {
      hubLayer.hidden = true;
      if (x.go === null || x.go === undefined) { $('#openActivity').click(); openActivityTab(x.tab); return; }
      goToGame(x.go);
    };
    $$('[data-hub-claim]', hubBody).forEach((b) => (b.onclick = async () => { await claimMissions(b, d.ready[Number(b.dataset.hubClaim)].path); loadHub().catch(() => {}); }));
    $$('[data-hub-go]', hubBody).forEach((b) => (b.onclick = () => go(d.doing[Number(b.dataset.hubGo)])));
    $$('[data-hub-shop]', hubBody).forEach((b) => (b.onclick = () => { hubLayer.hidden = true; window.GDShop?.openGcoin?.(); }));
    if (d.daily) bindDaily(d.daily);
    const tipBtn = $('[data-hub-tip]', hubBody);
    if (tipBtn) tipBtn.onclick = () => go(tip.item);
  }

  hubFab.addEventListener('click', () => {
    if (!requireLogin()) return;
    hubLayer.hidden = false;
    hubBody.innerHTML = '<div class="gd-hub-empty">讀取中…</div>';
    loadHub().catch((err) => { hubBody.innerHTML = `<div class="gd-hub-empty">${esc(err.message)}</div>`; });
  });
  // 右下鈕的紅點：登入後、回到前景時、每 3 分鐘更新一次
  {
    let tries = 0;
    const first = () => (me ? loadHub().catch(() => {}) : ++tries < 60 && setTimeout(first, 500));
    first();
    setInterval(() => { if (me && !document.hidden) loadHub().catch(() => {}); }, 180_000);
    document.addEventListener('visibilitychange', () => { if (me && !document.hidden) loadHub().catch(() => {}); });
  }

  // ---------- 會員中心：遊戲紀錄 ----------
  // 版面：卡片清單（遊戲一張、投注一張），期間按鈕與「返回」固定在上面；細單一次 50 筆，「載入更多」接在後面。
  // 換期間／換頁時用序號丟掉慢回來的舊回應（不會兩頁疊在一起），切換畫面時捲回最上面。
  const RECORD_PERIODS = ['today', 'yesterday', 'week', 'lastweek'];
  const PERIOD_NAMES = { today: '今日', yesterday: '昨日', week: '本週', lastweek: '上週' };
  const recordStyle = document.createElement('style');
  recordStyle.textContent = `
    [data-panel="records"].active{display:flex;flex-direction:column}
    [data-panel="records"] .periods{flex:none}
    #recordScroll{flex:1;max-height:min(64vh,620px);overflow:auto;margin:0 -6px;padding:0 6px 44px;overscroll-behavior:contain}
    .rec-list{display:flex;flex-direction:column;gap:8px}
    .rec-empty{padding:40px 0;text-align:center;color:#8e98c7}
    .rec-total{display:grid;grid-template-columns:repeat(3,1fr);gap:6px;padding:10px;border-radius:12px;background:#111838;border:1px solid #3d477a;text-align:center}
    .rec-total small{display:block;color:#8e98c7;font-size:11px;margin-bottom:2px}
    .rec-total b{font-size:15px;color:#f8faff}
    .rec-card{display:grid;grid-template-columns:1fr auto;gap:2px 10px;align-items:center;width:100%;padding:10px 12px;border-radius:12px;background:#151d42;border:1px solid #333d6e;color:#dce2ff;text-align:left;font:inherit}
    button.rec-card{cursor:pointer}
    button.rec-card:active,button.rec-card:hover{background:#1c2654;border-color:#5a6598}
    .rec-card .t{font-weight:900;color:#f8faff;font-size:15px;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
    .rec-card .wl{font-size:16px;font-weight:900;text-align:right;white-space:nowrap}
    .rec-card .sub{grid-column:1/-1;display:flex;flex-wrap:wrap;gap:2px 12px;color:#9fa9d4;font-size:12px}
    .rec-card .sub span{white-space:nowrap}
    .rec-card .sub{align-items:center}.rec-card .go{margin-left:auto;border:1px solid #6a5a1e;border-radius:999px;background:#2a2410;color:#ffd166;font:inherit;font-size:12px;font-weight:900;padding:3px 12px;cursor:pointer}
    .rec-card.cancel{opacity:.6}.rec-card.cancel .t{text-decoration:line-through}
    .rec-list .win{color:#2fe39a}.rec-list .lose{color:#ff7a8a}
    .rec-bar{position:sticky;top:0;z-index:2;display:flex;align-items:center;gap:8px;padding:8px 0;background:#0d1430;border-bottom:1px solid #2c3563}
    .rec-bar button{flex:none;border:0;border-radius:999px;padding:5px 12px;font:inherit;font-weight:900;background:#2b3566;color:#ffd166;cursor:pointer}
    .rec-bar span{min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;color:#ffd166;font-weight:900}
    .rec-more{display:block;width:100%;border:1px dashed #4e578c;border-radius:12px;padding:10px;background:none;color:#ffd166;font:inherit;font-weight:900;cursor:pointer}
    .rec-more[disabled]{color:#8e98c7;cursor:default}
    .rec-count{text-align:center;color:#8e98c7;font-size:12px}`;
  document.head.appendChild(recordStyle);
  const winLose = (v) => `<b class="${v > 0 ? 'win' : v < 0 ? 'lose' : ''}">${v > 0 ? '+' : ''}${coins(v)}</b>`;
  let recordPeriod = 'today';
  /** 每次換畫面加一：慢回來的舊回應直接丟掉 */
  let recordSeq = 0;
  const recordBox = () => $('#recordRows');
  const recordTop = () => { const sc = $('#recordScroll'); if (sc) sc.scrollTop = 0; };
  async function loadRecords(period = 'today') {
    if (!me) return;
    recordPeriod = period;
    const seq = ++recordSeq;
    recordBox().innerHTML = '<div class="rec-empty">載入中…</div>';
    recordTop();
    let records;
    try { ({ records } = await api.call('/me/game-records?period=' + period)); }
    catch (err) { if (seq === recordSeq) recordBox().innerHTML = `<div class="rec-empty">${esc(err.message)}</div>`; throw err; }
    if (seq !== recordSeq) return;
    if (!records.length) { recordBox().innerHTML = `<div class="rec-empty">${PERIOD_NAMES[period]}沒有遊戲紀錄</div>`; return; }
    const sum = records.reduce((t, r) => ({ w: t.w + r.wager, p: t.p + r.payout, n: t.n + r.rounds }), { w: 0, p: 0, n: 0 });
    recordBox().innerHTML = `<div class="rec-total"><div><small>${PERIOD_NAMES[period]}總投注</small><b>${coins(sum.w)}</b></div><div><small>總派彩</small><b>${coins(sum.p)}</b></div><div><small>輸贏</small>${winLose(sum.p - sum.w)}</div></div>`
      + records.map((r, i) => `<button type="button" class="rec-card" data-rec="${i}"><span class="t">${esc(r.gameName)}</span><span class="wl">${winLose(r.payout - r.wager)}</span><span class="sub"><span>${num(r.rounds)} 局</span><span>投注 ${coins(r.wager)}</span><span>有效 ${coins(r.validWager ?? r.wager)}</span><span>派彩 ${coins(r.payout)}</span><span style="margin-left:auto;color:#ffd166">細單 ›</span></span></button>`).join('');
    $$('[data-rec]', recordBox()).forEach((el) => (el.onclick = () => loadBets(records[Number(el.dataset.rec)]).catch((err) => toast(err.message))));
  }
  /** 投注細單：該遊戲在同一期間的每一筆投注，新到舊，一次 50 筆。 */
  async function loadBets(r, before, seq = ++recordSeq, shown = 0) {
    const box = recordBox();
    if (!before) {
      box.innerHTML = `<div class="rec-bar"><button type="button" data-rec-back>‹ 返回</button><span>${esc(r.gameName)}・${PERIOD_NAMES[recordPeriod]}投注細單</span></div><div class="rec-empty">載入中…</div>`;
      $('[data-rec-back]', box).onclick = () => loadRecords(recordPeriod).catch(() => {});
      recordTop();
    }
    const more = $('.rec-more', box);
    if (more) { more.disabled = true; more.textContent = '載入中…'; }
    const q = `/me/bets?period=${recordPeriod}&provider=${encodeURIComponent(r.provider)}&gameId=${encodeURIComponent(r.gameId)}${before ? '&before=' + encodeURIComponent(before) : ''}`;
    let res;
    try { res = await api.call(q); }
    catch (err) { if (more && seq === recordSeq) { more.disabled = false; more.textContent = '載入失敗，再試一次'; } throw err; }
    if (seq !== recordSeq) return;
    const { bets, next } = res;
    $('.rec-empty', box)?.remove();
    box.querySelector('.rec-more')?.remove();
    box.querySelector('.rec-count')?.remove();
    const html = bets.map((b) => {
      const cancelled = b.status === 'CANCELLED';
      return `<div class="rec-card${cancelled ? ' cancel' : ''}"><span class="t">${time(b.createdAt)}</span><span class="wl">${cancelled ? '已取消' : winLose(b.payout - b.amount)}</span><span class="sub"><span>${esc(roundLabel(b.roundId))}${b.wallet === 'PROMO' ? '・優惠' : ''}</span><span>投注 ${coins(b.amount)}</span><span>派彩 ${coins(b.payout)}</span>${b.hasDetail ? `<button type="button" class="go" data-round="${esc(b.roundId)}">${r.gameId === '92001' ? '每轉細單' : '盤面'} ›</button>` : ''}</span></div>`;
    }).join('');
    box.insertAdjacentHTML('beforeend', html || '<div class="rec-empty">這段期間沒有投注</div>');
    $$('[data-round]', box).forEach((el) => (el.onclick = (e) => { e.stopPropagation(); openRound(el.dataset.round).catch((err) => toast(err.message)); }));
    shown += bets.length;
    if (shown) box.insertAdjacentHTML('beforeend', `<div class="rec-count">已顯示 ${num(shown)} 筆${next ? '' : '・沒有更多了'}</div>`);
    if (next) {
      box.insertAdjacentHTML('beforeend', '<button type="button" class="rec-more">載入更多</button>');
      $('.rec-more', box).onclick = () => loadBets(r, next, seq, shown).catch((err) => toast(err.message));
    }
  }
  /** 局號顯示：柏青斯洛的批次回合「座位:s段:第一轉-最後一轉」→「第 1024–1056 轉」；其他取最後 10 碼 */
  function roundLabel(id) {
    const m = /:(\d+)-(\d+)$/.exec(String(id));
    if (m) return m[1] === m[2] ? `第 ${m[1]} 轉` : `第 ${m[1]}–${m[2]} 轉`;
    return '局號 ' + String(id).slice(-10);
  }
  // ---------- SLOTS 每局盤面（GDBO /me/rounds；符號圖取自 SLOTS 的 skin） ----------
  // gdclub.cc：SLOTS 與大廳同網址；舊網址（GitHub Pages）讀 lks Worker
  const SLOTS_BASE = /(^|\.)gdclub\.cc$/.test(location.hostname) ? '/slots' : 'https://lks.sha-platform.workers.dev/slots';
  const SLOT_SKINS = { 91004: 'thor', 91008: 'demon', 91009: 'gof', 91006: 'roma', 91005: 'pirate', 91007: 'farm' };
  const skinCache = {};
  const loadSkin = (game) => (skinCache[game] ??= fetch(`${SLOTS_BASE}/skins/${game}/skin.json`).then((r) => r.json()).catch(() => ({ symbols: {} })));
  const roundStyle = document.createElement('style');
  roundStyle.textContent = `
    .gd-round{position:fixed;inset:0;z-index:80;display:grid;place-items:center;background:#05081acc}
    .gd-round[hidden]{display:none}
    .gd-round article{width:min(94vw,420px);max-height:86vh;overflow:auto;border-radius:16px;background:#121a40;border:1px solid #35406d;color:#eef1ff;padding:14px}
    .gd-round header{display:flex;justify-content:space-between;align-items:center;font-weight:900;color:#ffd166}
    .gd-round header button{border:0;background:none;color:#fff;font-size:22px;cursor:pointer}
    .gd-round .sum{margin:6px 0 10px;color:#aeb8e8;font-size:13px}
    .gd-round h4{margin:12px 0 6px;color:#ffd166;font-size:14px}
    .gd-board{display:grid;grid-template-columns:repeat(var(--reels),1fr);gap:3px;background:#0a0f2a;border-radius:10px;padding:5px}
    .gd-board img{width:100%;aspect-ratio:1;object-fit:contain;display:block}
    .gd-board span{display:grid;place-items:center;aspect-ratio:1;background:#1b2350;border-radius:6px;font-size:11px}
    .gd-awards{margin:6px 0 0;padding:0;list-style:none;font-size:12px;color:#d7dcff}
    .gd-awards li{display:flex;justify-content:space-between;border-bottom:1px solid #ffffff12;padding:3px 0}
    .gd-free{display:grid;grid-template-columns:1fr 1fr;gap:8px}
    .gd-free small{display:block;color:#aeb8e8;margin-bottom:3px}`;
  document.head.appendChild(roundStyle);
  const roundLayer = document.createElement('div');
  roundLayer.className = 'gd-round';
  roundLayer.hidden = true;
  roundLayer.addEventListener('click', (e) => { if (e.target === roundLayer || e.target.closest('[data-round-close]')) roundLayer.hidden = true; });
  document.body.appendChild(roundLayer);
  // ---------- 柏青斯洛（龍与虎）每轉細單：GDBO slot_rounds detail v2（一個回合 = 一段時間的多轉） ----------
  const PACHI_FLAG = { hazure: '未中', replay: '再遊戲', pushBell: '押順鈴', commonBell: '共通鈴', weakCherry: '弱櫻', strongCherry: '強櫻', suika: '西瓜', chance: '機會目', big: 'BIG', reg: 'REG', ryuko: '龍虎相搏' };
  const PACHI_ENTRY = { cz: '前哨戰', ceiling: '天井', bonus: '出陣', gungi: '軍議', ryuko: '龍虎相搏', gunshin: '軍神降臨' };
  const PACHI_STAGE = ['', '第一次', '第二次', '第三次', '第四次', '第五次'];
  const PACHI_MODE = { base: '通常', cz: '前哨戰', bonus: 'BONUS', at: '川中島' };
  // 中線停出的組合（細單的 display）→ 左中右三個圖案；null＝不是固定圖案（ハズレ、弱櫻與軍配的右兩格）
  const PACHI_LINE = {
    ryuko: ['B7', 'R7', 'B7'], bigBlue: ['B7', 'B7', 'B7'], bigRed: ['R7', 'R7', 'R7'], regBi: ['BI', 'BI', 'BI'], regFu: ['FU', 'FU', 'FU'],
    bell: ['GB', 'GB', 'GB'], suika: ['TC', 'TC', 'TC'], strongCherry: ['SK', 'SK', 'SK'], chance: ['BI', 'FU', 'BI'], replay: ['JG', 'JG', 'JG'],
    weakCherry: ['SK', null, null], bellMiss: ['GB', null, null], hazure: [null, null, null],
  };
  const PACHI_SYM = { B7: '龍7', R7: '虎7', BI: '毘', FU: '菱', GB: '軍配', TC: '太刀', SK: '櫻', JG: '陣笠' };
  // 圖案圖檔：gdclub.cc 與大廳同網域；其他網址（本機、舊 GitHub Pages）讀開發站
  const PACHI_ART = (/(^|\.)gdclub\.cc$/.test(location.hostname) ? '' : 'https://dev.gdclub.cc') + '/GD_Pachislot/ryuko/art/symbol/';
  // 細單有 line（伺服器存的中線三格）就照它畫；舊資料只有 display，就畫組合的固定圖案（其餘空格）
  const pachiLine = (display, stored) => {
    const fixed = PACHI_LINE[display];
    const line = Array.isArray(stored) && stored.length === 3 ? stored : fixed;
    if (!line) return '';
    const win = !!fixed && fixed.every(Boolean);
    return `<span class="ln${win ? ' win' : ''}" title="${esc(line.map((x) => PACHI_SYM[x] || '─').join(' '))}">${line.map((x) => (x ? `<img src="${PACHI_ART}${x}.webp" alt="${esc(PACHI_SYM[x])}" loading="lazy" onerror="this.replaceWith(Object.assign(document.createElement('b'),{textContent:this.alt}))">` : '<i></i>')).join('')}</span>`;
  };
  /** 一轉的事件 → 小標籤（hot＝金色、bad＝灰色） */
  function pachiTags(x) {
    const tags = [];
    const add = (t, k = '') => tags.push(`<i class="${k}">${esc(t)}</i>`);
    for (const e of x.events || []) {
      const [a, b, c] = String(e).split(':');
      if (a === 'bonus') add(b === 'big' ? 'BIG 出陣' : b === 'reg' ? '軍議 BONUS' : '龍虎 BIG', 'hot');
      else if (a === 'cz') add(b === 'start' ? '前哨戰' : b === 'win' ? '前哨戰成功' : '前哨戰結束', b === 'win' ? 'hot' : b === 'fail' ? 'bad' : '');
      else if (a === 'at' && b === 'start') add(`川中島開始（${PACHI_ENTRY[c] || c}）`, 'hot');
      else if (a === 'at' && b === 'end') add(c === 'cap' ? '完全決着（上限）' : '川中島結束', 'hot');
      else if (a === 'set') add(PACHI_STAGE[Number(b)] || `第${b}次`);
      else if (a === 'uwanose') add(`上乘 ${b}G`, Number(String(b).replace('+', '')) >= 30 ? 'hot' : '');
      else if (a === 'stock') add(`續戰 ${b}`);
      else if (a === 'ikkiuchi') add(b === 'win' ? '決戰勝利' : b === 'zan' ? '山之陣' : x.atEnd?.retreat ? '敵軍撤退' : '決戰敗北', b === 'lose' && !x.atEnd?.retreat ? 'bad' : 'hot');
      else if (a === 'gunbai') add('軍配擋下', 'hot');
      else if (a === 'bishamon') add('軍神降臨', 'hot');
      else if (a === 'engun') add('援軍');
      else if (a === 'hachimanbara') add('八幡原', 'hot');
      else if (a === 'kirigakure') add('霧中奇襲');
      else if (a === 'ceiling') add('天井');
      else if (a === 'gungi') add(`軍議 ${b} 回目`);
      else if (a === 'chase' && b === 'start') add('追擊戰');
    }
    if (x.atEnd) add(`${Math.round((x.atEnd.net || 0) / 3).toLocaleString()} 倍・${(x.atEnd.games || 0).toLocaleString()} 局`, 'hot');
    if (x.tokuri) add(`戰場得利 +${x.tokuri.medals} 枚`, 'hot');
    if (x.buy) add(`購買 ${String(x.buy).toUpperCase()}`);
    if (x.force) add('強制小役（開發）', 'bad');
    return tags.join('');
  }
  function pachiSpins(d) {
    const list = d.spins;
    const w = list.reduce((t, x) => t + x.w, 0) / 100, p = list.reduce((t, x) => t + x.p, 0) / 100;
    const sides = [...new Set(list.map((x) => x.side || x.route))].map((s) => (s === 'takeda' ? '武田（虎）' : '上杉（龍）')).join('・');
    const rows = list.map((x) => {
      const ev = (x.events || []).length || x.atEnd || x.tokuri;
      const side = (x.side || x.route) === 'takeda' ? '虎' : '龍';
      const mode = PACHI_MODE[x.before?.mode] || '';
      return `<li class="${ev ? 'ev' : 'plain'}"><span class="n">#${x.n}<small>${side}${mode ? '・' + mode : ''}</small></span><span class="f">${esc(PACHI_FLAG[x.flag] || x.flag || '')}</span>${pachiLine(x.display, x.line)}<span class="m">${x.p ? '<b class="win">+' + coins(x.p / 100) + '</b>' : '<b>0</b>'}<small>押 ${coins(x.w / 100)}</small></span>${ev ? `<span class="tags">${pachiTags(x)}</span>` : ''}</li>`;
    }).join('');
    const evs = list.filter((x) => (x.events || []).length || x.atEnd || x.tokuri).length;
    return `<div class="pachi-sum"><span>${list.length} 轉・${sides}</span><span>投注 ${coins(w)}</span><span>派彩 ${coins(p)}</span><span>${winLose(p - w)}</span></div>
      <label class="pachi-only"><input type="checkbox" data-pachi-only ${evs && evs < list.length ? '' : 'disabled'}> 只看有事件的轉（${evs}）</label>
      ${d.trimmed ? '<small style="color:#8e98c7">這段太長，只保留結果（沒有重播資料）</small>' : ''}
      <ol class="pachi-list">${rows}</ol>`;
  }
  function bindPachi() {
    const cb = $('[data-pachi-only]', roundLayer);
    if (cb) cb.onchange = () => $('.pachi-list', roundLayer).classList.toggle('only', cb.checked);
  }
  const pachiStyle = document.createElement('style');
  pachiStyle.textContent = `
    .gd-round article.wide{width:min(96vw,520px);max-height:90vh;display:flex;flex-direction:column}
    .pachi-sum{display:flex;flex-wrap:wrap;gap:4px 14px;margin:2px 0 6px;font-size:13px;color:#d7dcff}
    .pachi-sum .win{color:#2fe39a}.pachi-sum .lose{color:#ff7a8a}
    .pachi-only{display:flex;align-items:center;gap:6px;font-size:13px;color:#aeb8e8;margin-bottom:6px}
    .pachi-list{list-style:none;margin:0;padding:0;overflow:auto;flex:1;min-height:0;border-top:1px solid #2c3563}
    .pachi-list li{display:grid;grid-template-columns:58px 1fr auto auto;gap:4px 8px;align-items:center;padding:6px 10px 6px 2px;border-bottom:1px solid #ffffff12;font-size:13px}
    .pachi-list li.ev{background:#ffd16608}
    .pachi-list.only li.plain{display:none}
    .pachi-list .n{font-weight:900;color:#f8faff}.pachi-list small{display:block;color:#8e98c7;font-size:11px;font-weight:400}
    .pachi-list .f{min-width:0;color:#dce2ff}
    .pachi-list .n{grid-row:span 2;align-self:start}.pachi-list .tags{grid-column:2/-1;display:flex;flex-wrap:wrap;gap:3px;margin-top:-2px}
    .pachi-list .tags i{font-style:normal;font-size:11px;padding:1px 6px;border-radius:999px;background:#26305e;color:#cfd6ff}
    .pachi-list .tags i.hot{background:#3a2e08;color:#ffd166}.pachi-list .tags i.bad{background:#2a2d40;color:#8e98c7}
    .pachi-list .ln{display:flex;gap:2px;padding:2px;border-radius:6px;background:#0a0f2a;border:1px solid #2c3563;align-self:start}
    .pachi-list .ln.win{border-color:#ffd16699;box-shadow:0 0 6px #ffd16644}
    .pachi-list .ln img,.pachi-list .ln i,.pachi-list .ln b{width:30px;height:20px;border-radius:3px;background:#f3ead2;object-fit:contain;display:block}
    .pachi-list .ln i{background:#1b2350}
    .pachi-list .ln b{font-size:10px;line-height:20px;text-align:center;color:#3a2a10}
    .pachi-list .m{text-align:right;white-space:nowrap;min-width:52px}.pachi-list .m .win{color:#2fe39a}`;
  document.head.appendChild(pachiStyle);

  async function openRound(roundId) {
    const r = await api.call('/me/rounds/' + encodeURIComponent(roundId));
    const d = r.detail;
    const head = `<header><span>${esc(r.gameName)}・${d && d.v === 2 ? esc(roundLabel(r.roundId)) : '本局明細'}</span><button type="button" data-round-close aria-label="關閉">×</button></header>
      <div class="sum">${time(r.createdAt)}・局號 ${esc(String(r.roundId).slice(-12))}<br>投注 ${coins(r.wager ?? 0)}　派彩 ${coins(r.payout ?? 0)}　${winLose((r.payout ?? 0) - (r.wager ?? 0))}</div>`;
    if (d && d.v === 2 && Array.isArray(d.spins)) { roundLayer.innerHTML = `<article class="wide">${head}${pachiSpins(d)}</article>`; bindPachi(); roundLayer.hidden = false; return; }
    const game = SLOT_SKINS[r.gameId];
    if (!game || !d || d.v !== 1) {
      // 戰神賽特等其他格式：只顯示金額
      roundLayer.innerHTML = `<article>${head}</article>`;
      roundLayer.hidden = false;
      return;
    }
    const skin = await loadSkin(game);
    const rows = d.boards[0].g.length / 5;
    const cell = (id) => (skin.symbols?.[id] ? `<img src="${SLOTS_BASE}/skins/${game}/${skin.symbols[id]}" alt="">` : `<span>${esc(String(id))}</span>`);
    const grid = (b) => {
      let h = '';
      for (let row = 0; row < rows; row++) for (let reel = 0; reel < 5; reel++) h += cell(b.g[reel * rows + row]);
      return `<div class="gd-board" style="--reels:5">${h}</div>`;
    };
    const awards = (b) => (b.a.length ? `<ul class="gd-awards">${b.a.map(([line, sym, count, win]) => `<li><span>${line >= 0 ? `第 ${line + 1} 線` : '任意位置'}・${cell(sym).replace('<img', '<img style="width:18px;vertical-align:middle"')} × ${count}</span><b>${coins(win)}</b></li>`).join('')}</ul>` : '');
    const [main, ...free] = d.boards;
    roundLayer.innerHTML = `<article>${head}<h4>主遊戲・贏 ${coins(main.w)}</h4>${grid(main)}${awards(main)}${free.length ? `<h4>免費遊戲 ${free.length} 次・贏 ${coins(free.reduce((t, b) => t + b.w, 0))}</h4><div class="gd-free">${free.map((b, i) => `<div><small>第 ${i + 1} 轉・贏 ${coins(b.w)}${b.r ? `・再觸發 +${b.r}` : ''}</small>${grid(b)}</div>`).join('')}</div>` : ''}</article>`;
    roundLayer.hidden = false;
  }

  $('[data-panel="records"] .page-note').textContent = '遊戲紀錄即時更新（台灣時間）・點遊戲可看投注細單';
  $$('.periods button').forEach((b, i) => b.addEventListener('click', () => loadRecords(RECORD_PERIODS[i]).catch(() => {})));
  $('[data-page="records"]').addEventListener('click', () => loadRecords(RECORD_PERIODS[$$('.periods button').findIndex((b) => b.classList.contains('active'))] || 'today').catch(() => {}));

  // ---------- 會員選單：登出 ----------
  // ---------- 推薦與分享 ----------
  // 分享連結 ?ref=<UID>&family=<家族ID>、推廣員連結 ?p=<推廣碼>：先記下來，登入後綁定推薦人／推廣員並開啟家族邀請頁
  const SHARE_KEY = 'gd-share';
  (() => {
    const q = new URLSearchParams(location.search);
    if (!q.get('ref') && !q.get('family') && !q.get('p')) return;
    try { localStorage.setItem(SHARE_KEY, JSON.stringify({ ref: q.get('ref') || '', family: q.get('family') || '', p: q.get('p') || '' })); } catch {}
    history.replaceState(null, '', location.pathname);
  })();
  const shareLink = (family) => `${location.origin}${location.pathname}?ref=${encodeURIComponent(me.profile.aid)}${family ? '&family=' + encodeURIComponent(family) : ''}`;

  async function handleShareLink() {
    let share = null;
    try { share = JSON.parse(localStorage.getItem(SHARE_KEY) || 'null'); localStorage.removeItem(SHARE_KEY); } catch {}
    if (!share) return;
    if (share.p) await api.call('/referrals/promoter', { method: 'POST', body: { code: share.p } }).catch(() => {});
    if (share.ref && share.ref !== me.profile.aid) await api.call('/referrals/bind', { method: 'POST', body: { code: share.ref } }).then(() => loadReferral()).catch(() => {});
    if (share.family) familyInviteSheet(share.family, share.ref).catch(() => {});
  }

  /** 分享連結開啟的家族邀請頁。 */
  async function familyInviteSheet(familyId, ref) {
    const f = await api.call('/families/' + familyId);
    const mine = me.family?.id === f.id;
    const s = openSheet(`<div class="clan-crest" style="margin:0 auto">${familyIcon(esc(f.crest || '⚔️'))}</div><h3>${esc(f.name)}</h3><small>Lv.${f.level}・成員 ${f.members.length} / ${f.max_members}</small>
      ${noticeBubble(f, false)}${mine ? '<p class="fam-note">你已經是這個家族的成員</p>' : me.family ? `<p class="fam-note">你已加入「${esc(me.family.name)}」，需先退出才能加入</p>` : '<button class="fam-btn" data-join>加入家族</button>'}`);
    const join = $('[data-join]', s);
    if (join) join.onclick = async () => {
      try {
        const r = await api.call(`/families/${f.id}/join-link`, { method: 'POST', body: { ref } });
        sheet.hidden = true;
        await refresh();
        toast(r.status === 'JOINED' ? `已加入「${f.name}」` : '已送出入族申請，等待家族長審核');
      } catch (err) { toast(err.message); }
    };
  }

  const REF_STATUS = { PAID: '已發獎勵', BELOW_MIN: '首儲未達門檻', BLOCKED_SAME_IP: '同 IP 不發' };
  let referral = null;
  async function loadReferral() {
    referral = await api.call('/referrals/me');
    const r = referral;
    $$('.profile-list li strong')[3].textContent = r.referrer ? `${r.referrer.nickname || 'GD會員'}（${r.referrer.aid}）` : '無';
    $$('.profile-list li button')[3].hidden = Boolean(r.referrer) || !r.canBind;
  }

  /** 我推薦的會員：首儲與獎勵（推薦分享頁內）。 */
  const referralList = (r) => `<div class="fam-section"><h4>我的推薦（${r.totals.count} 人・已首儲 ${r.totals.deposited}・累計 ${coins(r.totals.earned)}）</h4>${r.referred.length
    ? `<table class="data-table"><thead><tr><th>暱稱</th><th>加入日</th><th>首儲</th><th>獎勵</th></tr></thead><tbody>${r.referred.map((x) => `<tr><td>${esc(x.nickname || 'GD會員')}<br><small>${esc(x.aid)}</small></td><td>${day(x.referred_at)}</td><td>${x.status ? esc(REF_STATUS[x.status]) : '尚未儲值'}</td><td>${x.status === 'PAID' ? coins(x.referrer_amount) : '—'}</td></tr>`).join('')}</tbody></table>`
    : '<small>還沒有推薦的會員</small>'}</div>`;

  // ---------- 會員中心：優惠紀錄（近一個月領取與進行中） ----------
  const PROMO_STATE = { ACTIVE: '進行中', ACTIVE_STARTED: '進行中', CLAIMABLE: '可領取', CLAIMED: '已領取', EXPIRED_UNUSED: '已過期', FORCED_SETTLEMENT_REVIEW: '結算審核中', FORCED_SETTLED: '已結算' };
  async function loadPromoRecords() {
    const { promotions } = await api.call('/promotions/me?days=30');
    $('#promoRows').innerHTML = promotions.map((p) => `<tr><td>${esc(p.promotion)}<br><small>${esc(PROMO_STATE[p.status] || p.status)}</small></td><td><div class="promo-bar"><i style="width:${p.percent}%"></i></div><small>${p.percent}%</small></td><td>${day(p.acceptedAt)}${p.closedAt ? `<br><small>${day(p.closedAt)} 結束</small>` : ''}</td></tr>`).join('')
      || '<tr><td colspan="3" style="text-align:center">近一個月沒有優惠紀錄</td></tr>';
  }
  $('[data-page="referral"]').addEventListener('click', () => { if (me) loadPromoRecords().catch((err) => toast(err.message)); });

  async function copyText(text, done) {
    try { await navigator.clipboard.writeText(text); toast(done); } catch { prompt('請複製連結', text); }
  }
  const shareButtons = (url, text) => `<input readonly value="${esc(url)}"><button class="fam-btn" data-copy>複製連結</button>
    <a class="fam-btn ghost" style="text-decoration:none" target="_blank" rel="noopener" href="https://social-plugins.line.me/lineit/share?url=${encodeURIComponent(url)}">用 LINE 分享</a>
    ${navigator.share ? '<button class="fam-btn ghost" data-native>其他分享方式</button>' : ''}`;
  const bindShare = (s, url, text) => {
    $('[data-copy]', s).onclick = () => copyText(url, '已複製連結');
    if ($('[data-native]', s)) $('[data-native]', s).onclick = () => navigator.share({ title: 'GD 金龍俱樂部', text, url }).catch(() => {});
  };

  /** 推薦分享：一個連結同時帶推薦碼與家族邀請；顯示獎勵規則與補綁推薦人。 */
  async function referralSheet() {
    await loadReferral();
    const r = referral;
    const f = me.family;
    const url = shareLink(f?.id);
    const text = f ? `一起加入「${f.name}」家族，在 GD 一起玩！首儲雙方都有獎勵。` : '用我的推薦碼加入 GD，首儲雙方都有獎勵！';
    const how = f ? `朋友點連結進入 GD，登入後會看到「${esc(f.name)}」的邀請頁${f.myRole === 'MEMBER' ? '並送出入族申請' : '並可直接加入'}；還沒有推薦人的會自動綁定你` : '朋友點連結註冊即綁定你為推薦人；加入家族後，同一個連結也會帶家族邀請';
    const bind = r.referrer ? `<small>推薦人：${esc(r.referrer.nickname || 'GD會員')}（${esc(r.referrer.aid)}）</small>`
      : r.canBind ? `<small>還沒有推薦人？${day(r.bindUntil)} 前可補填</small><div class="gd-search"><input name="code" inputmode="numeric" placeholder="推薦人 UID"><button class="fam-btn" data-bind>綁定</button></div>` : '<small>已超過可補填推薦人的期限</small>';
    const s = openSheet(`<h3>推薦分享</h3><div class="gw-card"><div><small>我的推薦碼</small><b>${esc(r.code)}</b></div><div><small>好友首儲滿 ${num(r.rules.minDepositNtd)} 元</small><b>雙方各得 ${coins(r.rules.referrerReward)}</b></div></div>
      <small>${how}</small>${shareButtons(url, text)}${bind}${referralList(r)}`);
    bindShare(s, url, text);
    const b = $('[data-bind]', s);
    if (b) b.onclick = async () => {
      try { await api.call('/referrals/bind', { method: 'POST', body: { code: $('[name=code]', s).value.trim() } }); toast('已綁定推薦人'); referralSheet(); } catch (err) { toast(err.message); }
    };
  }

  const refBtn = $('.person-actions button');
  refBtn.onclick = () => { if (requireLogin()) referralSheet().catch((err) => toast(err.message)); };
  $$('.profile-list li button')[3].onclick = refBtn.onclick;

  /** 會員中心「所屬家族」：未加入時開家族中心；已加入時可開啟家族或退出。 */
  $$('.profile-list li button')[4].onclick = () => {
    if (!requireLogin()) return;
    const f = me.family;
    if (!f) return $('#openClan').click();
    const lone = f.myRole === 'LEADER' && f.members.length === 1;
    const locked = f.lockedUntil && f.lockedUntil > new Date().toISOString();
    const s = openSheet(`<h3>${esc(f.name)}</h3><small>我的身分：${ROLE[f.myRole]}${locked ? `・${day(f.lockedUntil)} 前不可退出（入會G幣）` : ''}</small>
      <button class="fam-btn" data-open>開啟家族</button><button class="fam-btn danger" data-leave>${lone ? '解散家族' : '退出家族'}</button>`);
    $('[data-open]', s).onclick = () => { s.hidden = true; $('#openClan').click(); };
    $('[data-leave]', s).onclick = () => { if (confirm(f.myRole === 'LEADER' && !lone ? '家族長需先移交職位才能退出。仍要繼續？' : lone ? '確定解散家族？' : '確定退出家族？')) familyAction('/families/me/leave', { method: 'POST' }, lone ? '已解散家族' : '已退出家族'); };
  };

  const logout = document.createElement('div');
  logout.innerHTML = '<span>會員帳號</span> <button>登出</button>';
  $('.tool-legal').appendChild(logout);
  $('button', logout).onclick = () => { api.logout(); location.reload(); };

  // 點會員頭像或錢包時，未登入就先登入
  ['#openProfile', '#openProfileAvatar', '#openWallet', '#openShop'].forEach((s) => $(s).addEventListener('click', () => { if (!me) requireLogin(); }));

  // 先取得會員資料，公告才有已讀狀態
  // LINE 授權回來時先完成登入／綁定，再照常啟動；沒成功一定要告訴玩家（不要默默回到登入畫面）
  finishLine().catch((err) => 'LINE 登入失敗：' + err.message).then((msg) => {
    if (api.isLoggedIn()) { refresh().then(() => { if (me && location.hash === '#family') { history.replaceState(null, '', location.pathname + location.search); document.querySelector('#openClan').click(); } return loadContent(); }); if (msg) toast(msg); return; }
    loadContent();
    showLogin();
    if (msg) { const e = $('.error', loginForm); e.textContent = msg; e.hidden = false; }
  });

  // 同來源的另一分頁完成 LINE 登入或切換帳戶時，重建會員畫面，勿沿用舊資料。
  window.addEventListener('storage', (e) => {
    if (e.key === 'gd-member-token' && e.storageArea === localStorage && e.oldValue !== e.newValue) location.reload();
  });
  window.addEventListener('online', () => { if (!document.hidden && !me) resumeMember(); });
  // 從遊戲返回大廳（瀏覽器返回鍵會還原快取頁面）或切回此分頁時，重新取得餘額
  window.addEventListener('pageshow', (e) => { if (e.persisted) resumeMember(); });
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') resumeMember(); });
})();
