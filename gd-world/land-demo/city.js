const towns=[["科巨城","星軌科技園","磁浮站 天線塔 星河橋 實驗區 光電港 發射台","星核工坊 機械工廠 星際觀測站 量子研究院 黃金機甲庫"],["天龍國","御龍大道","雲門 龍庭 金橋 御園 蓮池 宮門","迎龍亭 御景別院 皇家會館 碧玉九重塔 飛馬王宮"],["東蘭鎮","燈火夜市","茶街 湯包街 糖巷 烤物街 菓舖 燈市","香味小攤 鳳梨酥屋 珍奶茶樓 湯包食堂 聚寶夜市"],["古天都","月下古街","月門 紫藤 鐘樓 靈泉 石獅 古巷","香火祠 晨鐘樓 靈晶工坊 鎮山古殿 金鳳凰樓"],["龍虎港","珊瑚灣","帆影 燈塔 漁灣 椰林 貝灘 碼頭","海風漁屋 珊瑚船塢 遠洋燈塔 帆船會館 噴金鯨港"],["高山市","櫻泉一街","山門 茶園 溪橋 湯泉 櫻林 車站","森林驛站 水車山莊 櫻泉旅館 櫻花鐘樓 日出金鷹塔"]]
const $=q=>document.querySelector(q),box=$('dialog'),key='gd.six.towns.1'
const cost=[[100,5,0,0],[500,50,30,0],[1500,150,100,3],[3000,300,200,10],[6000,600,400,25]]
const start=()=>({city:0,land:towns.map(()=>({id:-1,l:0,goods:30})),bank:[600,55,0,0]})
let state=start()
try{state=JSON.parse(localStorage.getItem(key))||state}catch{}
function save(){try{localStorage.setItem(key,JSON.stringify(state))}catch{}}
let c,s,name,street,sites,styles
const src=(level,i=c)=>images[i][level],img=(level,i=c)=>'<img src="'+src(level,i)+'" alt="">'
const neighbors=['旭日家族','赤焰家族','蒼浪家族','星野家族','雲海家族','金羽家族']
function owner(i){return [0,3,4].includes(i)?neighbors[(c+i)%6]:''}
function draw(ani=false){
 c=state.city;s=state.land[c];[name,street]=towns[c];sites=towns[c][2].split(' ');styles=towns[c][3].split(' ')
 $('main').style.setProperty('--town','url('+src(0)+')')
 $('h1').textContent=name
 $('#city small').textContent=street+'  ▾'
 $('section').innerHTML=sites.map((site,i)=>{
 const mine=i===s.id,l=mine?s.l:[5,0,0,2,3,0][i],x=i%2?69:29.6,y=(c===0?[24.3,42,60.5]:c===3?[25,42.8,60.3]:[25.5,43.1,61])[i>>1]
 return '<button style="left:'+x+'%;top:'+y+'%" class="lot '+(mine?'mine '+(ani?'new':''):l?'':'vacant')+'" data-id="'+i+'" aria-label="'+site+(mine?'金鑫3':owner(i)||'空地')+'">'+(l?img(l)+'<span class="tag">'+(mine?'金鑫3':owner(i))+' <b>LV.'+l+'</b></span>':'<span class="sign">'+(s.l?'空地':'<i>+</i>可購地')+'</span>')+'</button>'
 }).join('')
 $('footer').innerHTML='<div>金鑫3<small>家族倉庫 · 試玩</small></div><span><em></em>'+state.bank[0]+' E</span><span><em class="r"></em>'+state.bank[1]+' R</span><button class="gold">'+(s.l?'我的據點':'選購土地')+'</button>'
 $('footer button').onclick=()=>s.l?inspect(s.id):choose()
}
function go(i){box.close();state.city=(i+6)%6;save();draw()}
$('#prev').onclick=()=>go(c-1)
$('#next').onclick=()=>go(c+1)
function modal(title,body,label,fn,pic='',sub='GD WORLD · '+name){
 box.innerHTML='<small>'+sub+'</small>'+pic+'<h2>'+title+'</h2><div>'+body+'</div><button id="close">'+(label?'返回':'關閉')+'</button>'+(label?'<button class="gold" id="ok">'+label+'</button>':'')
 $('#close').onclick=()=>box.close()
 if(label)$('#ok').onclick=fn
 if(!box.open)box.showModal()
}
$('#help').onclick=$('#city').onclick=()=>{
 modal('六都街區','<div class="grid">'+towns.map(([n],i)=>'<button data-go="'+i+'" class="'+(c===i?'chosen':'')+'">'+img(5,i)+n+'<small>'+(state.land[i].l?'LV.'+state.land[i].l:'可購地')+'</small></button>').join('')+'</div><p>每城限一地，六都共用家族倉庫。<br>離線試玩，點空地購地或參觀鄰居。</p>','重設試玩',reset)
 box.querySelectorAll('[data-go]').forEach(b=>b.onclick=()=>go(+b.dataset.go))
}
function gallery(l=1){
 modal(styles[l-1],'<div id="levels">'+styles.map((_,i)=>'<button class="'+(l===i+1?'sel':'')+'" data-level="'+(i+1)+'">LV.'+(i+1)+'</button>').join('')+'</div>',null,null,'<img id="preview" src="'+src(l)+'" alt="">',name+' · 建築圖鑑')
 box.querySelectorAll('[data-level]').forEach(b=>b.onclick=()=>gallery(+b.dataset.level))
}
$('#gallery').onclick=()=>gallery(s.l||1)
function choose(){
 modal('選擇一塊土地','<p>每城限購一塊，地點只影響景觀。</p><div class="grid">'+[1,2,5].map(i=>'<button data-choose="'+i+'">'+sites[i]+'</button>').join('')+'</div>')
 box.querySelectorAll('[data-choose]').forEach(b=>b.onclick=()=>inspect(+b.dataset.choose))
}
function inspect(i){
 const mine=s.id===i,l=s.l,sub=street+' · 00'+(i+1)+' 號 · '+sites[i]
 if(owner(i)){const j=[5,0,0,2,3][i];return modal(owner(i)+' LV.'+j,'<p>'+styles[j-1]+' · 鄰居的據點</p>','看建築圖鑑',()=>gallery(j),img(j),sub)}
 if(!mine&&l)return modal('空地','<p>本城已購地，據點在 00'+(s.id+1)+' 號。</p>','查看據點',()=>inspect(s.id),'',sub)
 if(l===5)return modal('金鑫3 · LV.5','<p>'+styles[4]+' 已成為'+name+'的地標！</p>','前往下一城',()=>go(c+1),img(5),sub)
 const req=!l&&state.land.some(t=>t.l)?[500,50,10,0]:cost[l],have=[state.bank[0],state.bank[1],s.goods,state.bank[3]],ok=req.every((n,j)=>have[j]>=n)
 const info=req.map((v,j)=>v?'<div style="display:flex;justify-content:space-between;padding:4px 12px"><span>'+['E POWER','R 合金',name+'特產','強化合金'][j]+'</span><span style="color:'+(have[j]>=v?'#aef8d1':'#ffad91')+'">'+have[j]+' / '+v+'</span></div>':'').join('')
 modal((l?'LV.'+l+' → '+(l+1):'購地')+' · '+styles[l],'<p>家族庫存 / 本次所需</p>'+info+'<p>'+(ok?'確認後扣除試玩材料':'可模擬族友捐入缺少的材料')+'</p>',ok?(l?'升級建築':'確認購地'):'模擬族友捐料',()=>{
 const after=have.map((v,j)=>ok?v-req[j]:Math.max(v,req[j]))
 s.goods=after[2];after[2]=0;state.bank=after
 if(ok){s.id=i;s.l++;box.close()}
 save();draw(ok);if(!ok)inspect(i)
 },img(l+1),sub)
}
$('section').onclick=e=>{let b=e.target.closest('button');if(b)inspect(+b.dataset.id)}
function reset(){modal('重設六都試玩？','<p>清除本機六都據點，恢復試玩倉庫。</p>','確認重設',()=>{state=start();save();draw();box.close()})}
$('#reset').onclick=reset
draw()