const goods=[
 '打嗝鮪魚 暴怒螃蟹 捲鬚蝦 八爪按摩師 眨眼海星 月光珍珠 拋錨神器 迷路船舵 水手帽 漂流情書 辣椒珊瑚 反向藏寶圖 墨鏡河豚 彩虹魚尾 迷你潛艇 海王牙叉 海盜貓 噴金鯨',
 '不滅燈籠 噴嚏香爐 失傳竹簡 桃花扇 叫醒鼓 長明燭 碎念茶壺 同心結 轉運玉 古早木屐 晨鐘銅鑼 龍脊瓦 狐仙面具 藍焰小鬼 飛天牙籤 照妖鏡 打盹石獅 金鳳凰',
 '讀心晶片 倒轉齒輪 搔癢機械手 乾電池殼 八卦天線 桃花磁鐵 吐舌機器人 迷你火箭 藍星旅客 迷路飛碟 靜電球 縮小光槍 機械貓 口袋土星 燙手隕石 空間方糖 任意門 黃金機甲',
 '歪歪皇冠 乾癟錢袋 皇家長槍 千杯盞 自動寫字筆 偷懶印章 仙池蓮花 青花寶瓶 疾風馬 月宮玉兔 隱形龍袍 金龍蛋 大笑皇帝 御前橘貓 雲上宮殿 龍王金印 星河寶鏡 飛天白馬',
 '巨無霸珍奶 千里臭豆腐 逃跑香腸 爆漿鳳梨酥 雷鳴雞排 草莓雪山 爆笑湯包 永遠吃不完麵 雲朵棉糖 暴走辣椒 跳舞香蕉 大笑西瓜 金磚鬆餅 加班招財貓 存不滿小豬 夾空氣機 榴槤大王 聚寶金鍋',
 '松鼠存糧 變大蘑菇 櫻花書籤 彈簧竹筍 高山草莓 不睡茶葉 自走登山鞋 靈異相機 泡湯溫泉蛋 發芽木頭 蜂蜜熊 口袋火車 夜班貓頭鷹 賴床熊貓 飛奔山鹿 獨角武士 雪峰水晶 日出金鷹'
].map(s=>s.split(' '))

function energyInfo(){
 const level=GDW.state.family.level
 const cfg=GDW.cfg.energy,rate=cfg.rate
 return {level,rate,cap:cfg.caps[level-1]}
}
function energyTick(now=Date.now()){
 if(GDW.online)return // 線上家族：E 由伺服器每小時回復
 const {rate,cap}=energyInfo(),stamp=GDW.state.energyAt??now
 const hours=Math.floor((now-stamp)/3600000)
 if(hours>0&&wallet<cap)wallet=Math.min(cap,wallet+hours*rate)
 const energyAt=wallet>=cap?now:stamp+Math.max(0,hours)*3600000
 if(GDW.state.energyAt!==energyAt||wallet!==GDW.state.wallet)GDW.patch({wallet,energyAt})
}
function kit(i){return '<ins class="kit" style="background-position:'+i%3*50+'% '+Math.floor(i/3)*50+'%"></ins>'}
function itemPic(id){
 const i=id%36
 return '<ins class="itemPic" style="background-image:url('+['port','tech','food'][Math.floor(id/36)]+'.webp);background-position:'+i%6*20+'% '+Math.floor(i/6)*20+'%"></ins>'
}
function installPack(hud){
 const cityNames=[...stops.values()]
 energyTick()
 const btn=document.createElement('button')
 btn.id='satchel';document.body.append(btn)
 const stock=()=>GDW.state.stock||{counts:{},bags:[],last:0}
 const regions=nodes.map((p,id)=>{
  const dist=[...stops.keys()].map(n=>Math.hypot(p.x-nodes[n].x,p.y-nodes[n].y))
  return dist.indexOf(Math.min(...dist))
 })
 const sites=new Map()
 for(const id of [2,5,8,11,14,17,20,23,26,29,32,35,38,42]){
  const p=nodes[id],el=document.createElement('ins')
  el.className='bagPin';el.innerHTML=kit(6)
  el.style.left=p.x/21.6+'%';el.style.top=p.y/25.6+'%'
  board.append(el);sites.set(id,el)
 }
 function pass(id,left){
  if(!sites.has(id)&&!stops.has(id)&&left)return
  const s=stock(),region=regions[id]
  if(stops.has(id)){
   const dice=structuredClone(GDW.state.dice)
   if(!dice.today.visited.includes(region))dice.today.visited.push(region)
   GDW.patch({dice})
  }
  GDW.patch({stock:{...s,bags:[...s.bags,region],last:region}})
  GDW.toast('收下 '+cityNames[region]+' 福袋')
  refresh()
 }
 function refresh(){
  const n=stock().bags.length
  btn.innerHTML=kit(n?6:7)+'背包'+(n?' '+n:'')
 }
 function paint(wood,left){
  hud.innerHTML=kit(3)+'E '+wallet+kit(4)+'R '+wood+(left?' · '+left+' 步':'')
  refresh()
 }
 function modal(){
  const d=document.createElement('dialog')
  d.className='goodsBook'
  document.body.append(d);d.onclose=()=>d.remove()
  return d
 }
 function energy(){
  energyTick()
  const d=modal(),{rate,level,cap}=energyInfo()
  const mins=Math.max(1,Math.ceil((GDW.state.energyAt+3600000-Date.now())/60000))
  d.innerHTML=kit(3)+'<h2>E POWER　'+wallet+'</h2><p>家族 Lv.'+level+' · 每小時 +'+rate+' E<br>自然回復上限 '+cap+' E</p><p>'+(wallet>=cap?'已達自然回復上限':'下次回復約 '+mins+' 分鐘後')+'</p><p>每格消耗 10 E。能量大於零才能擲骰，已擲出的步數可以走完。抵達目的地能補充能量。</p><button>知道了</button>'
  d.querySelector('button').onclick=()=>d.close();d.showModal()
 }
 hud.onclick=energy
 btn.onclick=()=>{
  const d=modal()
  let r=stock().bags.length?stock().bags[0]%6:stock().last
  function draw(prize){
   const s=stock(),total=Object.keys(s.seen).length
   const bags=i=>s.bags.filter(x=>x%6===i).length
   const count=goods[r].filter((_,j)=>s.seen[r*18+j]).length
   d.innerHTML='<button class="quit" aria-label="關閉">×</button><h2>六都奇物誌</h2><p>已收集 '+total+' / '+goods.flat().length+'　·　'+cityNames[r]+' '+count+'/18</p><menu>'+cityNames.map((n,i)=>'<button aria-pressed="'+(i===r)+'">'+n+(bags(i)?' · '+bags(i):'')+'</button>').join('')+'</menu>'+
   (prize!==undefined?'<p class="prize">'+itemPic(prize)+'獲得 '+goods[r][prize%18]+' × 1</p>':'')+
   (bags(r)?'<button class="unwrap">'+kit(6)+'開啟'+cityNames[r]+'福袋 × '+bags(r)+'</button>':'<p>經過福袋、進站或停在當地地格可收集</p>')+
   '<ul>'+goods[r].map((name,j)=>{
    const id=r*18+j,n=s.counts[id]||0
    return '<li class="'+(s.seen[id]?'owned':'missing')+'">'+itemPic(id)+Family.tiers[Family.tier(id)]+' '+name+'<small>× '+n+'</small></li>'
   }).join('')+'</ul>'
   d.querySelector('.quit').onclick=()=>d.close()
   d.querySelectorAll('menu button').forEach((b,i)=>b.onclick=()=>{r=i;draw()})
   const open=d.querySelector('.unwrap')
   if(open)open.onclick=()=>{
    const bags=s.bags.slice(),index=bags.findIndex(x=>x%6===r)
    if(index<0||!open.isConnected)return
    bags.splice(index,1)
    const id=r*18+(s.bags[index]>=6?12+Math.floor(Math.random()*6):Math.floor(Math.random()*18))
    GDW.patch({stock:{bags,last:r,seen:{...s.seen,[id]:true},counts:{...s.counts,[id]:(s.counts[id]||0)+1}}})
    refresh();draw(id)
   }
  }
  draw();d.showModal()
 }
 setInterval(()=>{const old=wallet;energyTick();if(wallet!==old)paint(GDW.state.wood,0)},15000)
 return {pass,paint,energy,busy:on=>btn.disabled=on}
}