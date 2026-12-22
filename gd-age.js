/* 進站 18+ 宣告：放在 <head> 最前面、同步載入，確認前看不到也點不到任何內容。
 * - 已滿 18 歲：本次瀏覽不再問（sessionStorage）；勾「不再提示」則記在 localStorage。
 * - 未滿 18 歲：轉到 legal.html#under18，這個分頁之後再開任何頁都會被轉走。
 * - 同網址（gdclub.cc）底下其他專案的遊戲頁也能共用：<script src="/gd-age.js"></script>
 * 這是本站自訂的年齡限制，不是遊戲軟體分級；分級完成登錄前，不要在這裡放官方分級標識或寫「限制級」。
 */
(() => {
  const KEY = 'gd-age-ok', UNDER = 'gd-age-under';
  const legal = new URL('legal.html', document.currentScript.src).href;
  const read = (s, k) => { try { return window[s].getItem(k); } catch { return null; } };
  const save = (s, k) => { try { window[s].setItem(k, '1'); } catch { /* 無痕模式存不了：下次再問 */ } };
  const leave = () => location.replace(legal + '#under18');

  if (read('sessionStorage', UNDER)) return leave();
  if (read('localStorage', KEY) || read('sessionStorage', KEY)) return;

  const style = document.createElement('style');
  style.textContent = `
html.gd-age-lock,html.gd-age-lock body{overflow:hidden!important}
html.gd-age-lock body{visibility:hidden!important}
#gdAge{visibility:visible;box-sizing:border-box;position:fixed;inset:0;margin:auto;width:min(calc(100% - 28px),430px);max-width:none;height:fit-content;max-height:calc(100dvh - 24px);overflow:auto;padding:0;border:2px solid #783dff;border-radius:26px;background:radial-gradient(circle at 82% 4%,#3d1764 0,transparent 42%),linear-gradient(160deg,#171f49,#0a1028 68%);color:#f8faff;box-shadow:0 20px 75px #000d,0 0 28px #783dff77,inset 0 1px #ffffff19;font-family:"Plus Jakarta Sans","Noto Sans TC","Microsoft JhengHei",sans-serif;text-align:center}
#gdAge::backdrop{background:radial-gradient(circle at 50% 30%,#23114f,#070b1d 70%)}
#gdAge *{box-sizing:border-box}
#gdAge h2{margin:0;padding:13px;font-size:20px;color:#fff;background:linear-gradient(100deg,#783dff,#ff3d9e 60%,#ff8a3d);border-bottom:1px solid #ff8ed0;text-shadow:0 2px 4px #0006}
#gdAge .in{padding:20px 20px 18px}
#gdAge .b18{width:92px;height:92px;margin:0 auto 14px;display:grid;place-items:center;border:4px solid #ffd166;border-radius:50%;background:#151d42;color:#ffd166;font-size:34px;font-weight:900;line-height:1;box-shadow:0 0 18px #ffd16666,inset 0 0 14px #783dff}
#gdAge p{margin:0 0 8px;font-size:16px;line-height:1.65}
#gdAge p.s{font-size:13px;color:#aeb8e8}
#gdAge .row{display:grid;grid-template-columns:1fr 1fr;gap:10px;margin:16px 0 12px}
#gdAge button{width:100%;max-width:none;margin:0;min-height:50px;padding:10px 6px;border-radius:14px;font:inherit;font-size:17px;font-weight:900;cursor:pointer}
#gdAge .no{border:1px solid #545e94;background:#202956;color:#dce2ff}
#gdAge .ok{border:1px solid #ff8ed0;background:linear-gradient(100deg,#783dff,#ff3d9e 66%,#ff8a3d);color:#fff;box-shadow:0 5px 13px #0007}
#gdAge button:focus-visible,#gdAge a:focus-visible,#gdAge input:focus-visible{outline:3px solid #ffd166;outline-offset:2px}
#gdAge label{display:inline-flex;align-items:center;gap:8px;min-height:44px;padding:0 10px;font-size:15px;cursor:pointer}
#gdAge input{width:20px;height:20px;margin:0;accent-color:#ff3d9e}
#gdAge footer{margin-top:6px;padding-top:12px;border-top:1px solid #343e6c;font-size:12px;line-height:1.7;color:#aeb8e8}
#gdAge a{color:#ffd166}`;
  document.head.appendChild(style);

  const box = document.createElement('dialog');
  box.id = 'gdAge';
  box.setAttribute('aria-labelledby', 'gdAgeTitle');
  box.innerHTML = `<h2 id="gdAgeTitle">年齡確認</h2><div class="in"><div class="b18" aria-hidden="true">18+</div>
<p>金龍俱樂部僅供年滿 18 歲者使用，<br>進入前請確認您已滿 18 歲。</p>
<p class="s">本站遊戲含牌類及益智娛樂內容，不得用於賭博；請注意使用時間，避免沉迷。</p>
<div class="row"><button type="button" class="no">未滿 18 歲</button><button type="button" class="ok">已滿 18 歲</button></div>
<label><input type="checkbox">不再提示</label>
<footer>樂卡迪遊戲有限公司 LA CALADE GAMES CO., LTD.<br><a href="${legal}#company">公司資訊</a>・<a href="${legal}#terms">服務條款</a>・<a href="${legal}#privacy">隱私條款</a></footer></div>`;
  document.documentElement.classList.add('gd-age-lock');
  document.documentElement.appendChild(box);
  box.addEventListener('cancel', (e) => e.preventDefault()); // Esc 或手機返回手勢不能略過
  box.addEventListener('close', () => { if (box.isConnected) box.showModal(); }); // 有些瀏覽器連按兩次 Esc 仍會關閉
  box.querySelector('.no').onclick = () => { save('sessionStorage', UNDER); leave(); };
  box.querySelector('.ok').onclick = () => {
    save('sessionStorage', KEY);
    if (box.querySelector('input').checked) save('localStorage', KEY);
    document.documentElement.classList.remove('gd-age-lock');
    box.remove(); style.remove();
  };
  // 宣告開著時，鍵盤不傳給後面的遊戲（空白鍵會下注）；按鈕與勾選框仍可用鍵盤操作
  const hold = (e) => { if (box.isConnected) e.stopImmediatePropagation(); else removeEventListener(e.type, hold, true); };
  for (const t of ['keydown', 'keypress', 'keyup']) addEventListener(t, hold, true);
  box.showModal();
  box.querySelector('.ok').focus();
})();
