# 星光列車六站巡遊（GDC-TOUR-01）

`tour.html`：財神、金銀島、羅馬競技場、雷神索爾、開心農場、惡魔偵探各一站，每站看一次一般遊戲和一次免費遊戲（BUY FEATURE 免費示範）才算完成，順序不限。

- 示範用 GD_Slots 的無 token 模式（`demo-play`、`demo-buy`），不動錢包。只有 DEV 開啟（`SLOTS_DEMO`）；正式站關閉，所以大廳入口在 `gdclub.cc` 不顯示。
- 遊戲嵌在同網域 iframe，播完一局送出 `{ type: 'gd-demo-round', game, bought }`。導覽頁核對訊息來源與遊戲代號後才記完成。需要 GD_Slots 的同名分支先上線，否則看完不會打勾。
- 進度在 localStorage `gd-tour-v1`（每台裝置一份），只用來顯示，**不能當發獎依據**。

等 GDC-NEW-01（家康）訂好再接：伺服器確認完成、2 顆骰子與待領、未入族個人檔、家族邀請意願、漏斗事件。
