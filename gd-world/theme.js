/*
 * GDW-THEME-01 家族主題機台：選主題掛牌、機台八階、材料與任務章、點亮的符號。
 * 規則見 FAMILY.md「家族主題機台」。土地、權限、每季更換次數、扣料全部由 GDBO 判定；沒連上線上家族時只能看主題，不做本機假升級。
 * 只是家族的冠名與養成：不影響任何遊戲的結果，也不接 GD_Slots。
 */
window.GDWTheme=(()=>{
 // 代碼同 GD_Slots；正式機台美術（GDW-THEME-ART）到位後只要換 cabinet()
 const art={gof:['財神','god_of_fortune','#c8281c'],roma:['羅馬','colosseum','#8a4b1f'],pirate:['海盜','treasure_island','#14608c'],farm:['農場','happy_farm','#3f8a2a'],demon:['惡魔','demon_archive','#5b2a86'],thor:['雷神','thor','#2b4aa8']}
 const keys=Object.keys(art)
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
.sym{display:grid;grid-template-columns:repeat(4,1fr);gap:6px}
.sym span{display:grid;place-items:center;min-height:46px;border-radius:10px;border:1.5px dashed #6f82a5;color:#a9b8d3;font-size:14px;line-height:1.25;padding:3px}
.sym span small{color:inherit;font-size:11px}.sym .on{border:2px solid #ffd45c;background:linear-gradient(#fff4bb,#ffbc32);color:#593011}
.req{display:flex;justify-content:space-between;padding:4px 6px;font-size:14.5px}.ok{color:#aef8d1}.lack{color:#ffad91}
.pick{display:grid;grid-template-columns:repeat(3,1fr);gap:7px}.pick button{min-height:112px;padding:6px 2px;border-radius:14px;background:#102442;border:2px solid transparent;font-size:14px}
.pick img{width:62px;height:62px;border-radius:10px;display:block;margin:0 auto 3px}.pick .on{border-color:#ffd45c}
.city{display:flex;flex-wrap:wrap;gap:7px}.city button{min-height:44px;padding:0 14px;border-radius:22px;background:#102442;border:2px solid #44608a}.city .on{border-color:#ffd45c;color:#ffe28a}
.act{display:flex;flex-wrap:wrap;justify-content:center;gap:8px;margin-top:14px}.act button{min-height:46px;padding:0 18px;border-radius:30px;border:1px solid #ffdb9a}
.act .gold{background:linear-gradient(#fff4bb,#ffbc32);border:0;color:#593011;box-shadow:0 3px #a35110}
.toast{position:sticky;bottom:0;margin:10px 0 0;padding:9px 14px;border-radius:20px;background:#142744f5;color:#ffe7a8}.toast:empty{display:none}`
 /** 八階外觀：1–2 木框、3–4 銀框、5–7 金框、8 典藏 */
 const cabinet=(k,level,name)=>'<div class="cab t'+(level>=8?4:level>=5?3:level>=3?2:1)+'" style="--c:'+art[k][2]+'"><b>'+name+'</b>'+pic(k)+'<i>LV.'+level+'</i></div>'
 let host=null
 function open(){
  if(host)return Promise.resolve()
  const srv=window.GDWServer,fam=()=>srv&&srv.online&&srv.remote.family.themeSaved?srv.remote.family:null
  const dialog=document.createElement('dialog');dialog.className='gdwTheme';dialog.setAttribute('aria-label','家族主題機台');dialog.innerHTML='<div></div>'
  const root=dialog.firstChild.attachShadow({mode:'open'});root.innerHTML='<style>'+css+'</style><main></main>'
  const main=root.querySelector('main'),$=q=>main.querySelector(q)
  host=dialog
  let mode='',theme=null,city=null,busy=false,opKey=null
  const cityName=i=>Family.cities[i]
  let timer
  const say=msg=>{$('.toast').textContent=msg;clearTimeout(timer);timer=setTimeout(()=>{if($('.toast'))$('.toast').textContent=''},3200)}
  function frame(head,html,note){
   main.innerHTML='<header><span style="width:44px"></span><h2>'+head+'</h2><button class="x" aria-label="關閉">×</button></header>'+html+'<p class="toast" role="status"></p>'
   $('.x').onclick=()=>dialog.close();say(note||'')
  }
  function draw(note=''){
   const f=fam()
   if(!f)return frame('六大主題機台','<p>每個家族可以選一個主題，掛上自己的家族名。</p><div class="pick">'+keys.map(k=>'<button disabled style="opacity:1">'+pic(k)+art[k][0]+'</button>').join('')+'</div><p>主題機台尚未開放。</p>',note)
   if(mode==='pick'||!f.theme)return choose(f,note)
   machine(f,note)
  }
  function machine(f,note){
   const t=f.theme,r=srv.remote,rule=r.rules.theme,sym=rule.themes[t.key].symbols
   const labels=['E 能量','R 合金',cityName(t.city)+'特產','強化合金','任務章'],need=t.need&&[t.need.energy,t.need.metal,t.need.goods,t.need.alloy,t.need.stamps]
   const have=[f.energy,f.metal,f.goodsByCity[t.city],f.alloy,t.stamps],ready=need&&need.every((n,i)=>have[i]>=n)
   const lead=r.me.role==='LEADER',can=lead||(r.me.role==='VICE'&&f.viceCanUpgrade)
   // 同一座城也在做城建時，伺服器收到兩個缺口相加為止
   const lack=need?Math.max(0,need[2]+(f.target===t.city&&f.need?f.need.goods:0)-have[2]):0
   let mine=0;for(let j=0;j<18;j++)mine+=Math.max(0,(r.me.items[t.city*18+j]||0)-1)
   frame('主題機台',cabinet(t.key,t.level,title(f.name,t.key))+
    '<p>掛牌城市 '+cityName(t.city)+' · 任務章 '+t.stamps+' 枚</p>'+
    '<h3>點亮的符號</h3><div class="sym">'+sym.map((s,i)=>'<span class="'+(t.level>=i+2?'on':'')+'">'+(s?s.replace('、M','、').replace('M','主圖'):'典藏外殼')+'<small>LV.'+(i+2)+'</small></span>').join('')+'</div><small>符號目前只展示造型，不影響遊戲。</small>'+
    (need?'<h3>升到 LV.'+(t.level+1)+' · 家族庫存 / 需要</h3>'+need.map((n,i)=>n?'<div class="req"><span>'+labels[i]+'</span><span class="'+(have[i]>=n?'ok':'lack')+'">'+have[i]+' / '+n+'</span></div>':'').join(''):'<p>八階全部完成，這是家族的典藏機台！</p>')+
    '<small>'+(r.me.stamped?'今天的任務章已入庫，明天可再得 1 枚。':'今天擲骰、幫工或捐料任一次，就替家族得 1 枚任務章。')+'</small>'+
    '<div class="act">'+(need?(can?'<button class="gold" id="up" '+(ready?'':'disabled')+'>'+(ready?'從倉庫扣料升級':'材料還沒備齊')+'</button>':'<button disabled>'+(ready?'等族長或授權的副族長升級':'材料還沒備齊')+'</button>'):'')+
    (lack?'<button id="give" '+(mine?'':'disabled')+'>'+(mine?'捐'+cityName(t.city)+'特產 × '+Math.min(mine,lack):'沒有多的'+cityName(t.city)+'特產')+'</button>':'')+
    (lead?'<button id="change">更換主題</button>':'')+'</div>',note)
   if($('#up'))$('#up').onclick=()=>send($('#up'),'theme-upgrade',{theme:t.key,level:t.level},'升到 LV.'+(t.level+1)+'！')
   if($('#give'))$('#give').onclick=()=>send($('#give'),'donate-goods',{city:t.city},'特產已捐進家族倉庫')
   if($('#change'))$('#change').onclick=()=>{mode='pick';opKey=null;theme=t.key;city=t.city;draw();dialog.scrollTop=0}
  }
  function choose(f,note){
   const lead=srv.remote.me.role==='LEADER',cur=f.theme,locked=cur&&!f.themeChangesLeft
   if(!lead)return frame('選擇家族主題','<p>族長還沒選主題。掛牌後，大家就能一起替家族機台收集任務章。</p><div class="pick">'+keys.map(k=>'<button disabled style="opacity:1">'+pic(k)+art[k][0]+'</button>').join('')+'</div>',note)
   if(!f.lands.length)return frame('選擇家族主題','<p>先替家族買一塊地，才能掛上主題招牌。</p><div class="act"><button class="gold" id="land">去選地</button></div>',note),$('#land').onclick=()=>{dialog.close();if(!document.querySelector('dialog.gdwLand'))GDWLand.open()}
   if(!f.lands.some(l=>l.city===city))city=f.lands[0].city
   theme=theme||keys[0]
   const same=cur&&cur.key===theme&&cur.city===city,saved=f.themeSaved[theme]
   frame(cur?'更換主題':'選擇家族主題',cabinet(theme,saved?saved.level:1,title(f.name,theme))+
    '<div class="pick">'+keys.map(k=>'<button data-k="'+k+'" class="'+(k===theme?'on':'')+'" aria-pressed="'+(k===theme)+'">'+pic(k)+art[k][0]+(f.themeSaved[k]?'<small>LV.'+f.themeSaved[k].level+'</small>':'')+'</button>').join('')+'</div>'+
    '<h3>掛在哪一塊地（升級用當地特產）</h3><div class="city">'+f.lands.map(l=>'<button data-c="'+l.city+'" class="'+(l.city===city?'on':'')+'" aria-pressed="'+(l.city===city)+'">'+cityName(l.city)+'</button>').join('')+'</div>'+
    '<p>'+(locked?'這一季已更換過，'+f.themeNextSeason+' 起可再換。':cur?'每季可更換一次（換地也算）。目前主題的等級與任務章會保留，換回來就恢復。':'其他家族也能選同一主題。掛牌後每季可更換一次。')+'</p>'+
    '<div class="act">'+(cur?'<button id="back">返回</button>':'')+'<button class="gold" id="hang" '+(same||locked?'disabled':'')+'>'+(same?'目前的主題':cur?'確認更換':'掛上招牌')+'</button></div>',note)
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
   if(!fam())GDW.ready?.then(ok=>{if(ok&&dialog.isConnected)draw()})
  })
 }
 return {open,pic,name:k=>art[k]?art[k][0]:''}
})()
