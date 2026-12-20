/* GD 會員後端（Cloudflare Workers）連線設定與共用呼叫。
 * 後端網址只在這裡設定；登入後的 token 存在 localStorage，關閉瀏覽器後仍保持登入（期限由會員後端判定）。 */
window.GD_API = (() => {
  // 依網址選 API：開發 dev.gdclub.cc → api-dev.gdclub.cc；正式 gdclub.cc → api.gdclub.cc；舊網址（GitHub Pages）仍用 workers.dev
  const host = location.hostname;
  const baseUrl = host === 'dev.gdclub.cc' ? 'https://api-dev.gdclub.cc'
    : /(^|\.)gdclub\.cc$/.test(host) ? 'https://api.gdclub.cc'
    : 'https://gdbo-api.sha-platform.workers.dev';
  const TOKEN_KEY = 'gd-member-token';
  const store = {
    get: () => { try { return localStorage.getItem(TOKEN_KEY); } catch { return null; } },
    set: (t) => {
      try {
        t ? localStorage.setItem(TOKEN_KEY, t) : localStorage.removeItem(TOKEN_KEY);
        // 換 token（登入、登出、過期）時清掉大廳暫存的最愛，避免顯示到上一位玩家的設定
        localStorage.removeItem('gd-lobby-favorites');
      } catch {}
    },
  };

  /** 後端錯誤碼轉成玩家看得懂的訊息。 */
  const MESSAGES = {
    ERR_UNAUTHORIZED: '登入已過期，請重新登入',
    ERR_OTP_INVALID: '驗證碼錯誤或已過期',
    ERR_OTP_RATE_LIMITED: '驗證碼請求太頻繁，請稍後再試',
    ERR_INSUFFICIENT_BALANCE: '餘額不足',
    ERR_GIFT_NOT_ALLOWED: '目前 VIP 等級尚未開放贈禮',
    ERR_WAGER_NOT_MET: '有效投注尚未達標',
    ERR_GIFT_DAILY_CAP: '已達今日贈禮額度',
    ERR_GIFT_PARTNER_LIMIT: '已達今日贈禮對象上限',
    ERR_GIFT_RECEIVER_INVALID: '找不到這位玩家',
    ERR_GIFT_NOT_PENDING: '這筆禮物已處理',
    ERR_OFFER_CARD_NOT_READY: '只能掛沒在使用、戰鬥力已充滿的卡',
    ERR_OFFER_TOO_MANY: '最多同時掛 20 張卡',
    ERR_OFFER_NOT_OPEN: '這張掛單已經結束了',
    ERR_OFFER_NOT_FOR_YOU: '這張掛單指定給其他玩家',
    ERR_OFFER_OWN: '不能買自己的掛單',
    ERR_RECEIVER_NEW_ACCOUNT: '新註冊帳號 72 小時內，從其他玩家收到的 G幣有上限（新帳號保護），請降低金額或稍後再試',
    ERR_GIFT_DEPOSIT_HOLD: '剛儲值的 G幣暫時不能送出（儲值保護），保護你的帳戶不被盜刷轉走',
    ERR_MEMBER_NOT_ACTIVE: '帳號已停用，請聯絡客服',
    ERR_VALIDATION: '輸入資料有誤',
    ERR_CARD_NOT_OWNED: '還沒有這張卡',
    ERR_CARD_GAME_NOT_OPEN: '這張卡的遊戲尚未開放',
    ERR_CARD_VIP_TOO_LOW: 'VIP 等級未達這款遊戲的限制',
    ERR_CARD_NO_POWER: '這張卡的戰鬥力已用完，等待回復',
    ERR_CARD_PROMOTION_IN_USE: '這款遊戲已領取優惠，不能再使用卡片',
    ERR_CARD_GAME_TAKEN: '這款遊戲已有其他卡片在使用',
    ERR_CARD_IN_USE: '這款遊戲正在使用免費投注卡，請先解除',
    ERR_CARD_NO_SLOT: '上場的卡已滿（VIP 越高可同時上場越多張），先解除一張',
    ERR_CARD_COOLDOWN: '這張卡冷卻中，聽完一首單曲可縮短 1 小時',
    ERR_NICKNAME_TAKEN: '這個暱稱已經有人使用了',
    ERR_NICKNAME_LOCKED: '暱稱通過後 2 週內不能再修改',
    ERR_NICKNAME_UNCHANGED: '和目前的暱稱相同',
    ERR_CODE_INVALID: '兌換碼無效或已過期',
    ERR_CODE_ALREADY_REDEEMED: '這個兌換碼已經用過了',
    ERR_CODE_EXHAUSTED: '兌換碼已被領完',
    ERR_CODE_VIP_REQUIRED: 'VIP 等級不足，無法使用這個兌換碼',
    ERR_NOTHING_TO_CLAIM: '這封信沒有可領取的獎勵',
    ERR_PROMOTION_NOT_AVAILABLE: '這個優惠已結束或不符資格',
    ERR_PROMOTION_LIMIT: '進行中的優惠已達上限',
    ERR_PROMOTION_ALREADY_TAKEN: '這個優惠已經領過了',
    ERR_PROMOTION_NOT_CLAIMABLE: '流水尚未達標，暫時不能領取',
    ERR_PROMOTION_VIP_TOO_LOW: 'VIP 等級不足，無法參加這個優惠',
    ERR_MISSION_NOT_COMPLETE: '任務尚未完成',
    ERR_MISSION_ALREADY_CLAIMED: '這個任務的獎勵已經領過了',
    ERR_ALREADY_CHECKED_IN: '今天已經簽到過了',
    ERR_FAMILY_VIP_TOO_LOW: 'VIP 等級不足',
    ERR_FAMILY_ALREADY_MEMBER: '已經加入家族了',
    ERR_FAMILY_NOT_MEMBER: '尚未加入家族',
    ERR_FAMILY_NOT_OFFICER: '只有家族長或副家族長可以操作',
    ERR_FAMILY_NAME_TAKEN: '這個家族名稱已經有人使用',
    ERR_FAMILY_FULL: '家族人數已滿',
    ERR_FAMILY_LEADER_CANNOT_LEAVE: '家族長需先移交職位才能退出',
    ERR_FAMILY_INVITE_PENDING: '已經邀請過這位玩家，等待對方回覆',
    ERR_FAMILY_INVITE_INVALID: '邀請已過期或失效',
    ERR_FAMILY_LEAVE_LOCKED: '收邀請金幣入會後 14 天內不可退出',
    ERR_FAMILY_REQUEST_PENDING: '已有審核中的建立申請',
    ERR_FAMILY_REQUEST_NOT_PENDING: '沒有審核中的申請',
    ERR_CHAT_NOT_ALLOWED: '同家族成員或互相關注後才能私訊',
    ERR_REFERRAL_INVALID: '推薦碼無效，不能填自己或你推薦的人',
    ERR_REFERRAL_ALREADY_BOUND: '已經綁定過推薦人',
    ERR_REFERRAL_EXPIRED: '已超過可補填推薦人的期限',
    ERR_PHONE_NOT_BOUND: '請先綁定手機（私訊、送禮、儲值都需要）',
    ERR_PHONE_TAKEN: '這個手機號碼已經註冊過 GD 帳號。請改用手機登入，再到個人頁綁定 LINE',
    ERR_PHONE_ALREADY_BOUND: '已經綁定手機',
    ERR_LINE_TAKEN: '這個 LINE 帳號已經綁定其他 GD 帳號',
    ERR_LINE_ALREADY_LINKED: '這個帳號已經綁定別的 LINE',
    ERR_LINE_AUTH_FAILED: 'LINE 登入失敗，請再試一次',
    ERR_LINE_DISABLED: 'LINE 登入暫時無法使用',
    ERR_LINE_STATE: 'LINE 登入逾時或已使用過，請再按一次 LINE 登入',
    ERR_CHAT_RATE_LIMITED: '訊息太頻繁，請稍後再試',
    ERR_CHAT_BLOCKED_WORD: '訊息含有不允許的內容（例如買賣遊戲幣、站外交易），請修改後再送出。玩家之間轉移請使用遊戲內贈禮或卡片市集',
    ERR_PROMOTER_INVALID: '推廣碼無效',
    ERR_PROMOTER_ALREADY_BOUND: '已綁定推廣員',
    ERR_PROMOTER_EXPIRED: '已超過可綁定推廣碼的期限',
    ERR_NOT_FOUND: '找不到這位玩家或資料',
    ERR_VIP_REQUIRED: 'VIP 等級不足，無法進入這款遊戲',
    ERR_GAME_CLOSED: '這款遊戲目前未開放',
    ERR_FAVORITES_FULL: '每個分類最多 3 個最愛，請先取消一個',
    ERR_NO_CHARGE: '充能池沒有可用的戰鬥力',
    ERR_CARD_FULL: '這張卡已經充滿了',
    ERR_TICKET_NOT_FOUND: '沒有可用的充能券',
    ERR_TICKET_EXPIRED: '充能券已過期',
    ERR_TICKET_NOT_DONE: '歌曲還沒播完',
    ERR_INSUFFICIENT_DIAMONDS: 'D鑽不足',
  };

  async function call(path, { method = 'GET', body, idempotent } = {}) {
    const headers = {};
    const token = store.get();
    if (token) headers.Authorization = 'Bearer ' + token;
    if (body !== undefined) headers['Content-Type'] = 'application/json';
    if (idempotent) headers['Idempotency-Key'] = crypto.randomUUID();
    const res = await fetch(baseUrl + path, { method, headers, body: body === undefined ? undefined : JSON.stringify(body) });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      // 只有當前憑證的會員身分查詢確認失效才清除，忽略過期請求與其他服務的 401。
      const invalid = res.status === 401 && data?.error === 'ERR_UNAUTHORIZED'
        && method === 'GET' && ['/me', '/me/summary', '/me/vip'].includes(path);
      if (invalid && token && token === store.get()) store.set(null);
      const err = new Error(MESSAGES[data.error] || data.message || '連線失敗，請稍後再試');
      err.code = data.error;
      err.detail = data;
      throw err;
    }
    return data;
  }

  return {
    call,
    isLoggedIn: () => Boolean(store.get()),
    async login(challengeId, code) {
      const { token } = await call('/auth/otp/verify', { method: 'POST', body: { challengeId, code } });
      store.set(token);
    },
    requestOtp: (phone) => call('/auth/otp/request', { method: 'POST', body: { phone } }),
    /** LINE 登入：用 LINE 授權回來的 code 換 GD 登入 token。 */
    async lineLogin(code, state) {
      const r = await call('/auth/line', { method: 'POST', body: { code, state } });
      if (r.token) store.set(r.token);
      return r;
    },
    logout: () => store.set(null),
  };
})();
