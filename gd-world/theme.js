/*
 * GDW-THEME-01 家族主題機台：選主題掛牌、機台八階、材料與任務章、點亮的符號。
 * 規則見 FAMILY.md「家族主題機台」。土地、權限、每季更換次數、扣料全部由 GDBO 判定；沒連上線上家族時只能看主題，不做本機假升級。
 * 冠名與養成不影響一般入口的遊戲。財神另有黃金版試玩（只在開發站）：在這一頁選 LV.1～5，再進自家機台用真實 G 幣投注；等級由 GDBO 寫進進場憑證。
 */
window.GDWTheme=(()=>{
 // 代碼同 GD_Slots。有正式機台美術（GDW-THEME-ART）的主題列在 built，其餘先用大廳遊戲圖加框
 const art={gof:['財神','god_of_fortune','#c8281c'],roma:['羅馬','colosseum','#8a4b1f'],pirate:['海盜','treasure_island','#14608c'],farm:['農場','happy_farm','#3f8a2a'],demon:['惡魔','demon_archive','#5b2a86'],thor:['雷神','thor','#2b4aa8']}
 const keys=Object.keys(art),built={gof:'machine-gof.webp'}
 const esc=v=>String(v).replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';')
 const pic=k=>'<img src="../'+art[k][1]+'_TCH.webp" alt="" draggable="false">'
 /** 家族名本來就叫「…家族」時不重複 */
 const title=(fam,k)=>esc(String(fam).replace(/家族$/,''))+'家族之'+art[k][0]
 const css=`
:host{all:initial;font:700 15px system-ui,"Microsoft JhengHei",sans-serif;color:#fff5ce}
*{box-sizing:border-box}
button{font:inherit;color:inherit;cursor:pointer;border:0;background:none;touch-action:manipulation;padding:0}
button:disabled{opacity:.5;cursor:default}button:focus-visible{outline:3px solid #fff}
main{padding:14px 14px 18px;text-align:center;font:700 15px system-ui,"Microsoft JhengHei",sans-serif;color:#fff5ce}
header{display:flex;align-items:center;justify-content:space-between;gap:8px}
h2{margin:0;font-size:18px;color:#ffdc85}h3{margin:16px 0 6px;font-size:15px;color:#ffdc85;text-align:left}
.x{width:44px;height:44px;font-size:24px;border-radius:50%;border:2px solid #ffda89;background:#0d1c37}
p{margin:8px 0;font-size:14px;line-height:1.6;color:#e9f2ff}small{color:#aee9d8;font-size:12.5px;line-height:1.5;display:block}
.cab{position:relative;width:200px;margin:10px auto 14px;padding:8px 14px 26px;border-radius:26px 26px 14px 14px;background:linear-gradient(var(--c),#17162c);border:4px solid #8b6b45;box-shadow:0 8px 0 #0a0f20}
.cab b{display:block;margin:0 -22px 8px;padding:6px 8px;border-radius:12px;background:linear-gradient(#3a2412,#6d431b);border:2px solid #b98f55;color:#ffe9b0;font-size:15px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.cab img{display:block;width:100%;border-radius:12px;background:#0006}
.cab i{position:absolute;left:0;right:0;bottom:5px;font:900 13px system-ui;color:#ffe9b0}
.cab.t2{border-color:#cfd6e2}.cab.t2 b{border-color:#dfe6f2}
.cab.t3{border-color:#ffc94d;box-shadow:0 8px 0 #6b3d0c,0 0 22px #ffb83288}.cab.t3 b{border-color:#ffe07a;background:linear-gradient(#a86a12,#6d3a08)}
.cab.t4{border-color:#fff0a0;box-shadow:0 8px 0 #7a4710,0 0 0 4px #c98a1e,0 0 34px #ffd76acc}.cab.t4 b{border-color:#fff6c4;background:linear-gradient(#e0a02a,#93530c);color:#fffbe6}
.booth{position:relative;width:min(300px,86%);margin:6px auto 12px;padding:8px 0 30px}
.booth>img{display:block;width:100%;filter:saturate(.72) brightness(.9)}
.booth b{position:absolute;left:0;right:0;bottom:0;display:flex;align-items:center;gap:7px;min-height:48px;padding:3px 14px 3px 4px;border-radius:26px;background:#0f1f3cf5;border:2px solid #b98f55;font-size:16px;color:#ffe9b0}
.booth b img{width:42px;height:42px;flex:none}.booth b span{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.booth i{font:900 15px system-ui;color:#ffd45c}
.booth.t2>img{filter:none}.booth.t2 b{border-color:#dfe6f2}
.booth.t3>img{filter:drop-shadow(0 0 10px #ffc23f)}.booth.t3 b{border-color:#ffd45c}
.booth.t4>img{filter:drop-shadow(0 0 8px #fff0a0) drop-shadow(0 0 20px #ffb020)}.booth.t4 b{border-color:#fff0a0;background:linear-gradient(#7a4a0c,#3d2206);box-shadow:0 0 16px #ffd76a99}
.sym{display:grid;grid-template-columns:repeat(4,1fr);gap:6px}
.sym span{display:grid;place-items:center;min-height:46px;border-radius:10px;border:1.5px dashed #6f82a5;color:#a9b8d3;font-size:14px;line-height:1.25;padding:3px}
.sym span small{color:inherit;font-size:11px}.sym .on{border:2px solid #ffd45c;background:linear-gradient(#fff4bb,#ffbc32);color:#593011}
.req{display:flex;justify-content:space-between;padding:4px 6px;font-size:14.5px}.ok{color:#aef8d1}.lack{color:#ffad91}
.pick{display:grid;grid-template-columns:repeat(3,1fr);gap:7px}.pick button{min-height:112px;padding:6px 2px;border-radius:14px;background:#102442;border:2px solid transparent;font-size:14px}
.pick img{width:62px;height:62px;border-radius:10px;display:block;margin:0 auto 3px}.pick .on{border-color:#ffd45c}
.city{display:flex;flex-wrap:wrap;gap:7px}.city button{min-height:44px;padding:0 14px;border-radius:22px;background:#102442;border:2px solid #44608a}.city .on{border-color:#ffd45c;color:#ffe28a}
.act{display:flex;flex-wrap:wrap;justify-content:center;gap:8px;margin-top:14px}.act button{min-height:46px;padding:0 18px;border-radius:30px;border:1px solid #ffdb9a}
.act .gold{background:linear-gradient(#fff4bb,#ffbc32);border:0;color:#593011;box-shadow:0 3px #a35110}
.gold-lv{display:grid;grid-template-columns:repeat(5,1fr);gap:6px;margin:8px 0}
.gold-lv button{min-height:58px;padding:4px 0;border-radius:12px;background:#102442;border:2px solid #44608a;font-size:14px;line-height:1.35}
.gold-lv button small{color:#ffd45c;font-size:12px}.gold-lv .on{border-color:#fff0a0;background:linear-gradient(#fff4bb,#ffbc32);color:#593011}.gold-lv .on small{color:#7a2c00}
.bench{margin-top:16px;padding-top:12px;border-top:1px dashed #6f82a5}
.toast{position:sticky;bottom:0;margin:10px 0 0;padding:9px 14px;border-radius:20px;background:#142744f5;color:#ffe7a8}.toast:empty{display:none}`
 /** 八階外觀：1–2 木框、3–4 銀框、5–7 金框、8 典藏 */
 const tier=level=>level>=8?4:level>=5?3:level>=3?2:1
 /** 主題機台建築（透明底）；還沒有美術的主題回傳空字串 */
 const machine=k=>built[k]?'<img src="'+built[k]+'" alt="" draggable="false">':''
 const cabinet=(k,level,name)=>built[k]?'<div class="booth t'+tier(level)+'">'+machine(k)+'<b><img src="crest-tiger.webp" alt=""><span>'+name+'</span><i>LV.'+level+'</i></b></div>'
  :'<div class="cab t'+tier(level)+'" style="--c:'+art[k][2]+'"><b>'+name+'</b>'+pic(k)+'<i>LV.'+level+'</i></div>'
 /** 進自家財神機台：等級由伺服器核對；從遊戲返回會回到主題機台頁 */
 async function enter(level){
  const back=location.origin+location.pathname+'?machine=1'+location.hash
  location.href=(await GDWServer.post('/gd-world/machine',{level,returnUrl:back})).url
 }
 const recall=()=>{try{return +localStorage.getItem('gdw-gold-lv')}catch{return 0}}
 /** 目前可直接進場的等級（上次選的，沒選過＝最高）；沒開放回 0 */
 function ready(){
  const s=window.GDWServer,g=s&&s.online&&s.remote.rules.gold,t=g&&s.remote.family.theme
  if(!t||t.key!==g.theme)return 0
  const max=Math.min(g.maxLevel,t.level),v=recall();return v>=1&&v<=max?v:max
 }
 let host=null
 function open(){
  if(host)return Promise.resolve()
  const srv=window.GDWServer,fam=()=>srv&&srv.online&&srv.remote.family.themeSaved?srv.remote.family:null
  const dialog=document.createElement('dialog');dialog.className='gdwTheme';dialog.setAttribute('aria-label','家族主題機台');dialog.innerHTML='<div></div>'
  const root=dialog.firstChild.attachShadow({mode:'open'});root.innerHTML='<style>'+css+'</style><main></main>'
  const main=root.querySelector('main'),$=q=>main.querySelector(q)
  host=dialog
  let lv=0,mode='',theme=null,city=null,busy=false,opKey=null
  const cityName=i=>Family.cities[i]
  let timer
  const say=msg=>{$('.toast').textContent=msg;clearTimeout(timer);timer=setTimeout(()=>{if($('.toast'))$('.toast').textContent=''},3200)}
  function frame(head,html,note){
   main.innerHTML='<header><span style="width:44px"></span><h2>'+head+'</h2><button class="x" aria-label="關閉">×</button></header>'+html+'<p class="toast" role="status"></p>'
   $('.x').onclick=()=>dialog.close();say(note||'')
  }
  /** 財神黃金版：機台外選等級，再進場。伺服器沒開放（rules.gold 沒有）就不顯示 */
  const gold=()=>srv&&srv.online&&srv.remote.rules.gold
  function goldPanel(t){
   const g=gold();if(!g||t.key!==g.theme)return ''
   const max=Math.min(g.maxLevel,t.level);if(!lv||lv>max)lv=Math.min(max,recall()||max)
   return '<h3>黃金版等級</h3><div class="gold-lv">'+g.symbols.map((s,i)=>'<button data-lv="'+(i+1)+'" class="'+(i+1===lv?'on':'')+'" aria-pressed="'+(i+1===lv)+'" '+(i<max?'':'disabled')+'>LV.'+(i+1)+'<small>'+s+'</small></button>').join('')+'</div>'+
    '<small>'+g.symbols[lv-1]+' 有機會變黃金。黃金符號中獎後變成 WILD，固定到下一轉。</small>'+
    '<div class="act"><button class="gold" id="play">進入 LV.'+lv+' 機台</button></div><small>投注使用真實 G 幣。換等級請回到這一頁。</small>'
  }
  const bench=()=>gold()||srv&&srv.noFamily?'<div class="bench"><button id="bench" style="min-height:44px;padding:0 16px;border-radius:22px;border:1px dashed #ffdb9a">測試：建地並掛財神 LV.5</button><small>只有開發站有，不扣家族材料。</small></div>':''
  function bindGold(){
   main.querySelectorAll('[data-lv]').forEach(b=>b.onclick=()=>{lv=+b.dataset.lv;try{localStorage.setItem('gdw-gold-lv',lv)}catch{}const y=dialog.scrollTop;draw();dialog.scrollTop=y})
   if($('#play'))$('#play').onclick=()=>run($('#play'),'進入中…',()=>enter(lv))
   if($('#bench'))$('#bench').onclick=()=>run($('#bench'),'佈置中…',async()=>{
    const r=await srv.post('/gd-world/machine/setup',{});if(!srv.online){location.replace(location.pathname+'?machine=1'+location.hash);return}
    await srv.refresh();mode='';lv=0;if(dialog.isConnected)draw(r.family+' 的財神機台已備好，LV.'+r.level)
   })
  }
  async function run(b,label,fn){
   if(busy)return
   busy=true;const text=b.textContent;b.disabled=true;b.textContent=label
   try{await fn()}catch(e){if(b.isConnected){b.disabled=false;b.textContent=text}if(dialog.isConnected)say(e.message)}
   busy=false
  }
  function draw(note=''){paint(note);bindGold()}
  function paint(note){
   const f=fam()
   if(!f)return frame('六大主題機台','<p>每個家族可以選一個主題，掛上自己的家族名。</p><div class="pick">'+keys.map(k=>'<button disabled style="opacity:1">'+pic(k)+art[k][0]+'</button>').join('')+'</div><p>'+(srv&&srv.noFamily?'你還沒有加入家族。':srv&&!srv.online&&srv.why?'尚未連線：'+srv.why.replace(/[&<>]/g,'')+'。':'主題機台尚未開放。')+'</p>'+bench(),note)
   if(mode==='pick'||!f.theme)return choose(f,note)
   detail(f,note)
  }
  function detail(f,note){
   const t=f.theme,r=srv.remote,rule=r.rules.theme,sym=rule.themes[t.key].symbols
   const labels=['E 能量','R 合金',cityName(t.city)+'特產','強化合金','任務章'],need=t.need&&[t.need.energy,t.need.metal,t.need.goods,t.need.alloy,t.need.stamps]
   const have=[f.energy,f.metal,f.goodsByCity[t.city],f.alloy,t.stamps],ready=need&&need.every((n,i)=>have[i]>=n)
   const lead=r.me.role==='LEADER',can=lead||(r.me.role==='VICE'&&f.viceCanUpgrade)
   // 同一座城也在做城建時，伺服器收到兩個缺口相加為止
   const lack=need?Math.max(0,need[2]+(f.target===t.city&&f.need?f.need.goods:0)-have[2]):0
   let mine=0;for(let j=0;j<18;j++)mine+=Math.max(0,(r.me.items[t.city*18+j]||0)-1)
   frame('主題機台',cabinet(t.key,t.level,title(f.name,t.key))+
    goldPanel(t)+'<p>掛牌城市 '+cityName(t.city)+' · 任務章 '+t.stamps+' 枚</p>'+
    '<h3>點亮的符號</h3><div class="sym">'+sym.map((s,i)=>'<span class="'+(t.level>=i+2?'on':'')+'">'+(s?s.replace('、M','、').replace('M','主圖'):'典藏外殼')+'<small>LV.'+(i+2)+'</small></span>').join('')+'</div><small>'+(gold()&&t.key===gold().theme?'這一排是機台外觀；遊戲裡的黃金符號看上面選的等級。':'符號目前只展示造型，不影響遊戲。')+'</small>'+
    (need?'<h3>升到 LV.'+(t.level+1)+' · 家族庫存 / 需要</h3>'+need.map((n,i)=>n?'<div class="req"><span>'+labels[i]+'</span><span class="'+(have[i]>=n?'ok':'lack')+'">'+have[i]+' / '+n+'</span></div>':'').join(''):'<p>八階全部完成，這是家族的典藏機台！</p>')+
    '<small>'+(r.me.stamped?'今天的任務章已入庫，明天可再得 1 枚。':'今天擲骰、幫工或捐料任一次，就替家族得 1 枚任務章。')+'</small>'+
    '<div class="act">'+(need?(can?'<button class="gold" id="up" '+(ready?'':'disabled')+'>'+(ready?'從倉庫扣料升級':'材料還沒備齊')+'</button>':'<button disabled>'+(ready?'等族長或授權的副族長升級':'材料還沒備齊')+'</button>'):'')+
    (lack?'<button id="give" '+(mine?'':'disabled')+'>'+(mine?'捐'+cityName(t.city)+'特產 × '+Math.min(mine,lack):'沒有多的'+cityName(t.city)+'特產')+'</button>':'')+
    (lead?'<button id="change">更換主題</button>':'')+'</div>'+(lead&&(t.key!=='gof'||t.level<5)?bench():''),note)
   if($('#up'))$('#up').onclick=()=>send($('#up'),'theme-upgrade',{theme:t.key,level:t.level},'升到 LV.'+(t.level+1)+'！')
   if($('#give'))$('#give').onclick=()=>send($('#give'),'donate-goods',{city:t.city},'特產已捐進家族倉庫')
   if($('#change'))$('#change').onclick=()=>{mode='pick';opKey=null;theme=t.key;city=t.city;draw();dialog.scrollTop=0}
  }
  function choose(f,note){
   const lead=srv.remote.me.role==='LEADER',cur=f.theme,locked=cur&&!f.themeChangesLeft
   if(!lead)return frame('選擇家族主題','<p>族長還沒選主題。掛牌後，大家就能一起替家族機台收集任務章。</p><div class="pick">'+keys.map(k=>'<button disabled style="opacity:1">'+pic(k)+art[k][0]+'</button>').join('')+'</div>',note)
   if(!f.lands.length)return frame('選擇家族主題','<p>先替家族買一塊地，才能掛上主題招牌。</p><div class="act"><button class="gold" id="land">去選地</button></div>'+bench(),note),$('#land').onclick=()=>{dialog.close();if(!document.querySelector('dialog.gdwLand'))GDWLand.open()}
   if(!f.lands.some(l=>l.city===city))city=f.lands[0].city
   theme=theme||keys[0]
   const same=cur&&cur.key===theme&&cur.city===city,saved=f.themeSaved[theme]
   frame(cur?'更換主題':'選擇家族主題',cabinet(theme,saved?saved.level:1,title(f.name,theme))+
    '<div class="pick">'+keys.map(k=>'<button data-k="'+k+'" class="'+(k===theme?'on':'')+'" aria-pressed="'+(k===theme)+'">'+pic(k)+art[k][0]+(f.themeSaved[k]?'<small>LV.'+f.themeSaved[k].level+'</small>':'')+'</button>').join('')+'</div>'+
    '<h3>掛在哪一塊地（升級用當地特產）</h3><div class="city">'+f.lands.map(l=>'<button data-c="'+l.city+'" class="'+(l.city===city?'on':'')+'" aria-pressed="'+(l.city===city)+'">'+cityName(l.city)+'</button>').join('')+'</div>'+
    '<p>'+(locked?'這一季已更換過，'+f.themeNextSeason+' 起可再換。':cur?'每季可更換一次（換地也算）。目前主題的等級與任務章會保留，換回來就恢復。':'其他家族也能選同一主題。掛牌後每季可更換一次。')+'</p>'+
    '<div class="act">'+(cur?'<button id="back">返回</button>':'')+'<button class="gold" id="hang" '+(same||locked?'disabled':'')+'>'+(same?'目前的主題':cur?'確認更換':'掛上招牌')+'</button></div>'+bench(),note)
   main.querySelectorAll('[data-k]').forEach(b=>b.onclick=()=>{theme=b.dataset.k;opKey=null;draw()})
   main.querySelectorAll('[data-c]').forEach(b=>b.onclick=()=>{city=+b.dataset.c;opKey=null;draw()})
   if($('#back'))$('#back').onclick=()=>{mode='';opKey=null;draw()}
   $('#hang').onclick=()=>send($('#hang'),'theme',{theme,city},title(f.name,theme).replace(/&#(\d+);/g,(_,n)=>String.fromCharCode(n))+'，掛牌完成！')
  }
  /** 斷線重按沿用同一把 key，不會重複扣料；伺服器有明確回覆後才換新 key */
  async function send(b,action,body,done){
   if(busy)return
   busy=true
   const label=b.textContent;opKey=opKey||srv.key(action)
   main.querySelectorAll('button:not(.x)').forEach(x=>x.disabled=true);b.textContent='處理中…'
   try{
    await GDW.landAct(action,body,opKey)
    opKey=null;mode='';if(dialog.isConnected){draw(done);dialog.scrollTop=0}
   }catch(e){
    if(e.status){opKey=null;await srv.refresh().catch(()=>{});if(dialog.isConnected)draw(e.message)}
    else if(dialog.isConnected){b.disabled=false;b.textContent=label;say('連線中斷，請再按一次（不會重複扣料）')}
   }
   busy=false
  }
  document.body.append(dialog)
  return new Promise(resolve=>{
   dialog.onclose=()=>{dialog.remove();host=null;resolve()}
   dialog.showModal();draw()
   if(!fam())GDW.ready?.then(()=>{if(dialog.isConnected)draw()})
  })
 }
 // 從自家機台回來：直接打開這一頁，方便換等級再進去
 if(new URLSearchParams(location.search).has('machine'))addEventListener('load',()=>{history.replaceState(null,'',location.pathname+location.hash);open()})
 return {open,pic,machine,enter,ready,title,name:k=>art[k]?art[k][0]:''}
})()
