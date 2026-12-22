/*
 * GDW-LAND-01 六都街區：每頁六戶，看鄰居、選空地購地、升級換外觀、建築圖鑑。
 * 美術為秀吉 land-demo（GD_Lobby 59a91fb）；規則見 FAMILY.md「六都街區與家族購地」。
 * 土地、庫存、權限、扣料全部由 GDBO 判定；沒連上線上家族時只能看街景與圖鑑，不做本機假購地、假捐料。
 * 整個畫面放在 Shadow DOM：不受地圖的全域樣式影響，也不影響地圖。圖片只在需要時載入。
 */
window.GDWLand=(()=>{
 // 順序同 Family.cities（龍虎港 0…高山市 5）；圖檔 land/<城市>-<0 底圖｜1..5 等級>.webp
 const towns=[
  ['珊瑚灣','帆影 燈塔 漁灣 椰林 貝灘 碼頭','海風漁屋 珊瑚船塢 遠洋燈塔 帆船會館 噴金鯨港'],
  ['月下古街','月門 紫藤 鐘樓 靈泉 石獅 古巷','香火祠 晨鐘樓 靈晶工坊 鎮山古殿 金鳳凰樓'],
  ['星軌科技園','磁浮站 天線塔 星河橋 實驗區 光電港 發射台','星核工坊 機械工廠 星際觀測站 量子研究院 黃金機甲庫'],
  ['御龍大道','雲門 龍庭 金橋 御園 蓮池 宮門','迎龍亭 御景別院 皇家會館 碧玉九重塔 飛馬王宮'],
  ['燈火夜市','茶街 湯包街 糖巷 烤物街 菓舖 燈市','香味小攤 鳳梨酥屋 珍奶茶樓 湯包食堂 聚寶夜市'],
  ['櫻泉一街','山門 茶園 溪橋 湯泉 櫻林 車站','森林驛站 水車山莊 櫻泉旅館 櫻花鐘樓 日出金鷹塔'],
 ].map(([street,sites,styles])=>({street,sites:sites.split(' '),styles:styles.split(' ')}))
 // 各底圖三排空地的高度（%）
 const rows=c=>c===2?[24.3,42,60.5]:c===1?[25,42.8,60.3]:[25.5,43.1,61]
 const esc=v=>String(v).replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';')
 const src=(c,l)=>'land/'+c+'-'+l+'.webp'
 const img=(c,l,x='')=>'<img '+x+' src="'+src(c,l)+'" alt="" draggable="false">'
 const no=lot=>String(lot+1).padStart(3,'0')
 const css=`
:host{all:initial;position:absolute;inset:0;display:grid;place-items:center;background:radial-gradient(#28555e,#081b2b);font:700 15px system-ui,"Microsoft JhengHei",sans-serif;color:#fff8dc}
*{box-sizing:border-box}
button{font:inherit;color:inherit;cursor:pointer;border:0;background:none;touch-action:manipulation;padding:0}
button:active{transform:scale(.97)}button:disabled{opacity:.5;cursor:default}button:focus-visible{outline:3px solid #fff}
main{position:relative;width:min(100vw,56.28dvh);aspect-ratio:941/1672;background:#3d6b52 center/cover;overflow:hidden;container-type:inline-size;box-shadow:0 0 50px #0007}
header{position:absolute;inset:0 0 auto;height:17%;background:linear-gradient(#082345b3,transparent);text-align:center;padding:3.4cqw 14cqw 0}
h1{font:1000 7.6cqw/1.15 serif;letter-spacing:.1em;margin:0;color:#fff6cc;-webkit-text-stroke:.18cqw #502910;paint-order:stroke fill;text-shadow:0 2px 3px #172242}
.pill{font-size:3.3cqw;display:inline-flex;align-items:center;gap:1.5cqw;background:#122841de;border:1px solid #ffe3a5;min-height:7.4cqw;padding:0 3cqw;border-radius:4cqw;margin-top:.8cqw}
.pill button{min-width:10cqw;min-height:10cqw;margin:-1.5cqw 0;font-size:4.4cqw;color:#ffdb75}.pill button:disabled{opacity:.3}
.round{position:absolute;top:3.4cqw;width:11.5cqw;height:11.5cqw;border-radius:50%;font:900 6cqw/1 Arial;background:linear-gradient(#354f6b,#0d1c37);border:.55cqw solid #ffda89;box-shadow:0 2px 0 #50291b}
#leave{left:3cqw}#list{right:3cqw}
.lot{position:absolute;translate:-50% -50%;width:36%;height:16%;display:grid;place-items:center}
.lot img{position:absolute;width:94%;height:104%;object-fit:contain;bottom:9%;filter:drop-shadow(0 1.2cqw .7cqw #3a250a75)}
.tag{position:absolute;bottom:3%;max-width:104%;border-radius:4cqw;background:linear-gradient(#2d4661,#101e36);border:.45cqw solid #ffe196;box-shadow:0 .6cqw 0 #562a1d;padding:.55cqw 2cqw;font-size:3.2cqw;white-space:nowrap;display:flex;gap:1cqw}
.tag span{overflow:hidden;text-overflow:ellipsis}.tag b{color:#ffdb75}.mine .tag{background:#006d5f;border-color:#fffa75}.frozen img{filter:grayscale(1) opacity(.7)}
.booth{display:contents}.booth img{width:98%;filter:drop-shadow(0 0 1.6cqw #ffd23f) drop-shadow(0 1.2cqw .7cqw #3a250a75)}
.cab{position:absolute;right:-3%;bottom:20%;width:11.5cqw;height:11.5cqw;border-radius:2.4cqw;border:.6cqw solid #ffd45c;background:#1a1730;box-shadow:0 .7cqw 0 #562a1d}.cab img{position:static;width:100%;height:100%;border-radius:1.7cqw;filter:none}.cab b{position:absolute;right:-1.6cqw;top:-1.8cqw;font-size:2.7cqw;padding:.2cqw 1.1cqw;border-radius:3cqw;background:#b5281a;color:#fff}
.vacant:before{content:"";position:absolute;inset:12% 7%;border:.6cqw dashed #ffffcf;border-radius:4cqw;background:#64932833}
.sign{position:relative;font-size:3.7cqw;color:#fff5ce;text-shadow:0 1px 2px #582910;background:linear-gradient(#bf7236,#89451d);border:.45cqw solid #ffe19a;box-shadow:0 .7cqw #5c3117;padding:1.1cqw 2.4cqw;border-radius:1.6cqw}
nav{position:absolute;bottom:12.2%;width:100%;display:flex;justify-content:space-between;padding:0 4%;align-items:center}
main:has(footer.mybooth) nav{bottom:16%}
nav button{border:.45cqw solid #ffe09b;border-radius:7cqw;background:#102747e8;color:#ffebbd;box-shadow:0 .6cqw #522b14;font-size:3.6cqw;min-height:11.5cqw;padding:0 4cqw}
nav .step{width:11.5cqw;padding:0;font:900 8cqw/1 Arial}
footer{position:absolute;bottom:1.5%;left:3%;width:94%;min-height:9.4%;background:linear-gradient(#243e59,#0c213d);box-shadow:0 1cqw 0 #4a291c;border:.5cqw solid #ffdd8e;border-radius:4cqw;display:flex;align-items:center;justify-content:space-between;gap:2cqw;padding:1.4cqw 2.5cqw;font-size:3.4cqw}
footer div{min-width:0}footer small{display:block;color:#f3d99b;font-size:2.9cqw}footer .stock{display:flex;flex-wrap:wrap;column-gap:2.4cqw}
footer.mybooth{justify-content:flex-start}footer .crest{width:17cqw;height:17cqw;flex:none;margin:-4cqw 0 -1cqw}footer .do{display:flex;gap:2cqw;margin-top:1.2cqw}footer .do button{flex:1;min-height:44px;padding:0 1cqw;font-size:3.6cqw;white-space:nowrap}footer.mybooth>div{flex:1}footer #set{border:1.5px solid #ffdb9a;border-radius:30px}footer.mybooth .fam{font-size:4.4cqw;color:#ffe9b0;text-align:center}
footer .fam{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.gold{background:linear-gradient(#fff4bb,#ffbc32);border-radius:30px;color:#593011;box-shadow:0 3px #a35110;padding:.7em 1em;min-height:44px;white-space:nowrap}
dialog{width:min(90vw,370px);max-height:92dvh;overflow:auto;border:3px solid #ffda84;background:linear-gradient(#233e5e,#0c1a31);color:#fff5ce;border-radius:24px;text-align:center;padding:20px 18px;box-shadow:0 10px 40px #00152e88}
dialog::backdrop{background:#06112c96}
dialog img{display:block;margin:auto;width:60%;height:min(24dvh,170px);object-fit:contain}
dialog h2{margin:8px 0;color:#ffdc85;font-size:21px}dialog p{color:#e9f2ff;font-size:14px;line-height:1.7;margin:8px 0}
dialog small{color:#aee9d8}.act{display:flex;flex-wrap:wrap;justify-content:center;gap:8px;margin-top:14px}.act button{min-height:44px;padding:0 16px}.act button:not(.gold){border:1px solid #ffdb9a;border-radius:30px}
.req{display:flex;justify-content:space-between;padding:4px 12px}.ok{color:#aef8d1}.lack{color:#ffad91}
.grid{display:grid;grid-template-columns:repeat(3,1fr);gap:6px;margin:12px 0}.grid button{padding:5px 0;border-radius:12px;background:#102442;color:#fff2c3;font-size:13px}.grid img{width:90%;height:74px}.grid small{display:block}.grid .on{outline:2px solid #ffd076}
.levels{display:flex;justify-content:center;gap:4px}.levels button{min-height:40px;padding:0 9px;font-size:14px}.levels .on{color:#ffce5d;text-decoration:underline}
.toast{position:absolute;left:50%;bottom:21%;translate:-50%;margin:0;padding:8px 16px;border-radius:20px;background:#142744f0;color:#ffe7a8;font-size:14px;width:max-content;max-width:88%;text-align:center}.toast:empty{display:none}
@media(prefers-reduced-motion:no-preference){.new img{animation:pop .5s}@keyframes pop{from{scale:0}70%{scale:1.1}}}`

 let host=null
 /** 開街區；關閉後回到原本的畫面（地圖、進站卡都不動），回傳關閉時完成的 Promise */
 function open(start){
  if(host)return Promise.resolve()
  const srv=window.GDWServer,fam=()=>srv&&srv.online&&Array.isArray(srv.remote.family.lands)?srv.remote.family:null
  const dialog=document.createElement('dialog')
  dialog.className='gdwLand';dialog.setAttribute('aria-label','六都街區')
  dialog.innerHTML='<div></div>'
  const root=dialog.firstChild.attachShadow({mode:'open'})
  root.innerHTML='<style>'+css+'</style><main><section></section><header><h1></h1><span class="pill"></span><button class="round" id="leave" aria-label="返回旅程">‹</button><button class="round" id="list" aria-label="切換城市">☰</button></header><nav><button class="step" id="prev" aria-label="上一城">‹</button><button id="gallery">建築圖鑑</button><button class="step" id="next" aria-label="下一城">›</button></nav><footer></footer><p class="toast" role="status"></p></main><dialog></dialog>'
  const $=q=>root.querySelector(q),box=$('dialog')
  host=dialog
  let city=start??GDW.state.family.target,view=null,load=0,busy=false,timer
  const say=msg=>{$('.toast').textContent=msg;clearTimeout(timer);timer=setTimeout(()=>{$('.toast').textContent=''},2600)}
  const name=(c=city)=>Family.cities[c]
  const land=(c=city)=>fam()?.lands.find(l=>l.city===c)
  const role=()=>srv.remote.me.role
  const why=()=>!srv||!srv.online?'家族購地僅限開發站測試家族，目前可先看街景與建築圖鑑':'家族土地尚未開放'

  /** page 不帶＝自家那頁；沒有地＝有空地的最新一頁 */
  async function show(c,page,fresh){
   city=(c+6)%6;box.close();view=null;$('.toast').textContent='';draw()
   if(!fam())return
   const id=++load
   try{
    const v=await srv.get('/gd-world/land?city='+city+(page===undefined?'':'&page='+page))
    if(id!==load||!dialog.isConnected)return
    view=v;draw(fresh)
   }catch(e){if(id===load)say(e.status?e.message:'讀不到街區，請檢查網路後重開')}
  }
  function draw(fresh){
   const t=towns[city],f=fam(),own=land()
   const bg='url('+src(city,0)+')'
   if(!$('main').style.backgroundImage.includes(src(city,0)))$('main').style.backgroundImage=bg
   $('h1').textContent=name()
   $('.pill').innerHTML=t.street+(view&&view.pages>1?' <button id="pback" aria-label="上一街區" '+(view.page?'':'disabled')+'>◀</button>第 '+(view.page+1)+' / '+view.pages+' 街區<button id="pnext" aria-label="下一街區" '+(view.page<view.pages-1?'':'disabled')+'>▶</button>':'')
   if($('#pback')){$('#pback').onclick=()=>show(city,view.page-1);$('#pnext').onclick=()=>show(city,view.page+1)}
   $('section').innerHTML=t.sites.map((site,i)=>{
    const l=view&&view.lots[i],o=l&&l.owner
    const pos='left:'+(i%2?69:29.6)+'%;top:'+rows(city)[i>>1]+'%'
    if(!o)return '<button class="lot vacant" style="'+pos+'" data-i="'+i+'" '+(f&&!view?'disabled':'')+' aria-label="'+site+'，空地"><span class="sign">'+(f&&!view?'載入中':!f||own?'空地':'＋ 可購地')+'</span></button>'
    return '<button class="lot '+(o.mine?'mine ':'')+(o.frozen?'frozen ':'')+(fresh&&o.mine?'new':'')+'" style="'+pos+'" data-i="'+i+'" aria-label="'+site+'，'+esc(o.name)+' LV.'+o.level+'">'+(o.theme&&GDWTheme.machine(o.theme.key)?'<span class="booth">'+GDWTheme.machine(o.theme.key)+'</span>':img(city,o.level)+(o.theme?'<span class="cab">'+GDWTheme.pic(o.theme.key)+'<b>'+o.theme.level+'</b></span>':''))+'<span class="tag"><span>'+esc(o.name)+'</span><b>'+(o.frozen?'凍結':'LV.'+o.level)+'</b></span></button>'
   }).join('')
   $('footer').innerHTML=f?'<div><div class="fam">'+esc(f.name)+'</div><small class="stock"><span>'+f.energy+' E</span><span>'+f.metal+' R</span><span>特產 '+f.goodsByCity[city]+'</span><span>強化 '+f.alloy+'</span></small></div><button class="gold">'+(own?'我的據點':'選購土地')+'</button>'
    :'<div><div class="fam">'+name()+'街景</div><small>'+why()+'</small></div>'
   if(f)$('footer .gold').onclick=()=>own?mine():choose()
   // 自家機台掛在這座城：底部換成機台招牌，可直接設定或進場；據點升級點地塊
   const lv=own&&f.theme&&f.theme.city===city?GDWTheme.ready():0
   $('footer').className=lv?'mybooth':''
   if(!lv)return
   $('footer').innerHTML='<img class="crest" src="crest-tiger.webp" alt=""><div><div class="fam">'+GDWTheme.title(f.name,f.theme.key)+'</div><div class="do"><button id="set">機台設定</button><button class="gold" id="enter">進入遊戲 LV.'+lv+'</button></div></div>'
   $('#set').onclick=()=>GDWTheme.open().then(()=>{if(dialog.isConnected)show(city,view?view.page:undefined)})
   $('#enter').onclick=()=>{
    if(busy)return
    busy=true;$('#enter').disabled=true
    GDWTheme.enter(lv).catch(e=>{if($('#enter'))$('#enter').disabled=false;say(e.message)}).finally(()=>{busy=false})
   }
  }
  function modal(title,body,ok,fn,pic='',back='返回'){
   box.innerHTML='<small>'+name()+' · '+towns[city].street+'</small>'+pic+'<h2>'+title+'</h2><div>'+body+'</div><div class="act"><button id="close">'+back+'</button>'+(ok?'<button class="gold" id="ok">'+ok+'</button>':'')+'</div>'
   $('#close').onclick=()=>box.close()
   if(ok)$('#ok').onclick=fn
   if(!box.open)box.showModal()
   box.scrollTop=0
  }
  /** 自家據點的視窗加上主題機台入口；關掉後更新街景 */
  function themeButton(){
   const b=document.createElement('button');b.textContent=fam().theme?'主題機台':'掛主題招牌'
   b.onclick=()=>{box.close();GDWTheme.open().then(()=>{if(dialog.isConnected)show(city,view?view.page:undefined)})}
   $('.act').append(b)
  }
  function cities(){
   modal('六都街區','<div class="grid">'+towns.map((_,i)=>'<button data-go="'+i+'" class="'+(i===city?'on':'')+'">'+img(i,5,'loading="lazy"')+name(i)+'<small>'+(fam()?(land(i)?'LV.'+land(i).level:'未購地'):'街景')+'</small></button>').join('')+'</div>'+(fam()?'<p>每城限一塊地，六都共用家族倉庫。<br>已購 '+fam().lands.length+' 塊，目前可擁有 '+fam().landSlots+' 塊。</p>':''))
   box.querySelectorAll('[data-go]').forEach(b=>b.onclick=()=>show(+b.dataset.go))
  }
  function gallery(l=1){
   modal(towns[city].styles[l-1]+' · LV.'+l,'<div class="levels">'+[1,2,3,4,5].map(i=>'<button data-l="'+i+'" class="'+(i===l?'on':'')+'">LV.'+i+'</button>').join('')+'</div>','','',img(city,l),'關閉')
   box.querySelectorAll('[data-l]').forEach(b=>b.onclick=()=>gallery(+b.dataset.l))
  }
  /** 回到自家所在的那一頁再打開據點 */
  async function mine(){
   const {lot}=land(),page=Math.floor(lot/6)
   if(!view||view.page!==page)await show(city,page)
   if(view&&view.page===page)inspect(lot%6)
  }
  function choose(){
   if(!view)return
   const free=view.lots.map((l,i)=>l.owner?-1:i).filter(i=>i>=0)
   if(!free.length)return show(city,view.pages-1).then(()=>{if(view&&view.lots.some(l=>!l.owner))choose()})
   modal('選擇一塊土地','<p>每城限購一塊，位置只影響景觀。</p><div class="grid">'+free.map(i=>'<button data-pick="'+i+'" style="min-height:48px">'+towns[city].sites[i]+'<small>'+view.lots[i].no+' 號</small></button>').join('')+'</div>')
   box.querySelectorAll('[data-pick]').forEach(b=>b.onclick=()=>inspect(+b.dataset.pick))
  }
  /** 一次確認用同一把 key：斷線重按不會重複扣料；伺服器有明確回覆失敗才換新 key */
  function submit(action,body,done){
   let key=srv.key(action)
   return async()=>{
    if(busy)return
    busy=true
    const ok=$('#ok'),label=ok.textContent
    ok.disabled=true;ok.textContent='處理中…'
    try{
     await GDW.landAct(action,body,key)
     busy=false
     if(!dialog.isConnected)return
     const page=action==='buy-land'?Math.floor(body.lot/6):view&&view.page
     await show(city,page,true);say(done)
    }catch(e){
     busy=false
     if(!dialog.isConnected)return
     if(!e.status){say('連線中斷，請再按一次確認（不會重複扣料）');if(ok.isConnected){ok.disabled=false;ok.textContent=label}return}
     key=srv.key(action)
     await srv.refresh().catch(()=>{})
     await show(city,view?view.page:undefined);say(e.message)
    }
   }
  }
  function inspect(i){
   if(!fam())return modal('空地','<p>'+why()+'。</p>','看建築圖鑑',()=>gallery())
   const f=fam(),l=view.lots[i],o=l.owner,t=towns[city],own=land(),at='<p>'+l.no+' 號 · '+t.sites[i]+'</p>'
   if(o&&!o.mine)return modal(esc(o.name)+' · LV.'+o.level,at+'<p>'+t.styles[o.level-1]+(o.frozen?' · 家族已解散，土地凍結中':' · 鄰居的據點')+'</p>'+(o.theme?'<p>主題機台 '+GDWTheme.name(o.theme.key)+' LV.'+o.theme.level+'</p>':''),'看建築圖鑑',()=>gallery(o.level),img(city,o.level))
   if(!o&&own)return modal('空地',at+'<p>家族在本城的據點是 '+no(own.lot)+' 號。</p>','查看據點',mine)
   if(!o&&f.lands.length>=f.landSlots)return modal('空地',at+'<p>先把任一座自有城市升到 LV.2，就能再買一塊地。</p><p>已購 '+f.lands.length+' 塊，目前可擁有 '+f.landSlots+' 塊。</p>')
   const level=o?o.level:0
   if(level>=5){modal(esc(f.name)+' · LV.5',at+'<p>'+t.styles[4]+'已成為'+name()+'的地標！</p>','看建築圖鑑',()=>gallery(5),img(city,5));if(f.themeSaved)themeButton();return}
   const c=GDWServer.remote.rules.costs[level-1],need=o?c:[f.landCost.energy,f.landCost.metal,f.landCost.goods,f.landCost.alloy]
   const have=[f.energy,f.metal,f.goodsByCity[city],f.alloy],ready=need.every((n,j)=>have[j]>=n)
   const can=o?role()==='LEADER'||(role()==='VICE'&&f.viceCanUpgrade):role()==='LEADER'
   const info=need.map((n,j)=>n?'<div class="req"><span>'+['E 能量','R 合金',name()+'特產','強化合金'][j]+'</span><span class="'+(have[j]>=n?'ok':'lack')+'">'+have[j]+' / '+n+'</span></div>':'').join('')
   const note=!ready?'材料還沒備齊，族人可從「家族」捐獻。'+(f.target===city?'':'<br>特產只收指定城市，目前指定'+name(f.target)+'。'):!can?(o?'由族長或獲授權的副族長升級。':'由族長決定購地。'):'確認後從家族倉庫扣料，不能退回。'
   const title=(o?'LV.'+level+' → LV.'+(level+1):'購地')+' · '+t.styles[level]
   if(ready&&can)modal(title,at+'<p>家族庫存 / 本次所需</p>'+info+'<p>'+note+'</p>',o?'確認升級':'確認購地',
    submit(o?'upgrade':'buy-land',o?{city,level}:{city,lot:l.lot,energy:need[0]},o?name()+'升到 LV.'+(level+1)+'！':'購入'+name()+' '+l.no+' 號地！'),img(city,level+1))
   else modal(title,at+'<p>家族庫存 / 本次所需</p>'+info+'<p>'+note+'</p>',ready?'':'去家族捐料',()=>{box.close();GDW.openBuild()},img(city,level+1))
   if(o&&f.themeSaved)themeButton()
  }
  $('section').onclick=e=>{const b=e.target.closest('.lot');if(b)inspect(+b.dataset.i)}
  $('#leave').onclick=()=>dialog.close()
  $('#list').onclick=cities
  $('#prev').onclick=()=>show(city-1)
  $('#next').onclick=()=>show(city+1)
  $('#gallery').onclick=()=>gallery(land()?.level)
  // 從街區打開的家族面板關掉後，更新庫存
  const closed=e=>{if(e.target.matches?.('dialog.gdw-sheet'))draw()}
  document.addEventListener('close',closed,true)
  document.body.append(dialog)
  return new Promise(resolve=>{
   dialog.onclose=e=>{
    if(e.target!==dialog)return
    document.removeEventListener('close',closed,true);clearTimeout(timer)
    dialog.remove();host=null;resolve()
   }
   dialog.showModal()
   // 剛進遊戲時線上家族可能還在連線：先顯示街景，連上再載入
   show(city)
   if(!fam())GDW.ready?.then(ok=>{if(ok&&dialog.isConnected&&!view)show(city)})
  })
 }
 return {open}
})()
