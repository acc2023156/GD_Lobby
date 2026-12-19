// 美術圖集不含文字。修改 amount 即同步改變主地圖結算與卡面。
const eventConfig={
 roll:'擲骰子',rolling:'骰子滾動中…',result:'擲出 {n} 點',finish:'終點',
 confirm:'收下補給',photo:'收藏回憶',unit:'R 合金',
 tiles:[
 {title:'沿途補給',description:'驛站為你準備了旅行物資。',amount:1,art:3},
 {title:'賞景留影',description:'拍下沿途風景，留下旅行回憶。',amount:0,art:2},
 {title:'發現寶箱',description:'打開路旁的寶箱，帶回建設材料。',amount:2,art:1},
  {label:'機會卡',title:'族友來信',description:'族友寄來一份建設物資。',amount:1,sprite:0,id:'chance'},
 {label:'命運卡',title:'月光預言',description:'水晶球亮起，照出路旁藏著的R 合金。',choices:[1,2,3],sprite:1,id:'fate'},
 {label:'監獄卡',title:'小龍被困住了！',description:'族友送來備用鑰匙，快打開門吧。',amount:0,effect:'免費出獄，不停回合',action:'開鎖出發',sprite:2,id:'jail'}
 ],
 guests:[
 {name:'財神',title:'元寶從天降',description:'財神把一枚能量元寶塞進你的行囊。',amount:10,currency:true,sprite:3,id:'wealth'},
 {name:'福神',title:'福神送禮',description:'福神送來一箱堅硬的 R 合金。',amount:3,sprite:4,id:'luck'},
 {name:'搗蛋鬼',title:'行李大作戰',description:'搗蛋鬼偷偷藏起了你的R 合金。',empty:'背包裡沒有R 合金，搗蛋鬼撲空了！',amount:-1,sprite:5,id:'imp'}
 ],
 follow:3,coin:'E 能量',resume:'繼續旅程',
 labels:['合金補給','愛心互助','寶箱'],keepsake:'旅行照片',photos:0
}
// 順序對應合金、愛心、寶箱、機會、命運、監獄。每類含原卡與四種變化。
const islandPools=[
 [
  ['隕石碎片','鐵軌旁的隕石閃著紫光，裡面藏了罕見金屬。',2,0,{tile:6}],
  ['報廢的太空艙','拆下太空艙的外殼，回收完整的合金板。',3,0,{tile:7}],
  ['山洞探礦','跟著礦車留下的痕跡，找到一小段礦脈。',2,0,{tile:6}],
  ['維修站回收','舊車輪送進熔爐，餘熱還能為火車充電。',1,10,{tile:3}]
 ],[
  ['溫暖的晚餐','族友在月台等你，還帶來熱騰騰的便當。',0,30,{art:3}],
  ['福桃分享','福神把桃子分給全車乘客，小龍精神百倍！',0,40,{sprite:4}],
  ['送迷路旅客回家','旅客送你一枚合金徽章當謝禮。',1,10,{sprite:0}],
  ['族友來充電','隔壁列車接上電纜，分給你備用電力。',0,50,{sprite:0}]
 ],[
  ['發光的寶箱','打開雙層箱底，裡面還有一組電池！',2,20],
  ['深海珍寶','從海底撈起的珍珠竟然能儲存能量。',0,60,{tile:4}],
  ['失落的礦箱','鉛封完好，箱內合金全都保存了下來。',4,0],
  ['空箱的祕密','看似空空如也，原來箱子本身就是合金做的！',1,0]
 ],[
  ['星際快遞','小灰人寄來研究樣本，請你幫忙保管。',3,0,{tile:8,legend:true}],
  ['舊電池換新','站長替你換了一組充飽的電池。',0,50],
  ['神祕藏寶圖','循著信紙背面的地圖，在橋下找到補給箱。',2,20,{art:1}],
  ['順風列車','前方列車帶你滑行，回收了一些動能。',0,30]
 ],[
  ['磁暴來襲','天空忽然變紫，車上的電量流失了一些。',0,-20],
  ['流星雨','一顆流星落在路旁，留下溫熱的合金。',3,10,{tile:6}],
  ['時空漩渦','穿過藍光後，電池竟然自己充了電！',0,50],
  ['搗蛋鬼的交易','搗蛋鬼偷接充電線，卻把合金落在座位上。',2,-10,{sprite:5}]
 ],[
  ['烏龍通緝令','站警認錯了龍，送你一份補給賠罪。',1,0],
  ['電鎖故障','小龍用備用電力重啟門鎖，順利脫困。',0,-10],
  ['密道逃脫','沿著舊隧道回到車站，途中找到廢棄合金。',2,0],
  ['族友救援','族友帶來鑰匙，還順手替列車充了電。',0,20,{sprite:0}]
 ]
].map((rows,i)=>[eventConfig.tiles[i],...rows.map(([title,description,amount,energy,art])=>({
 title,description,amount,energy,...(art|| (i===2?{art:1}:{sprite:i-3}))
}))])
const islandDecks=islandPools.map(()=>({rest:[],last:null}))
function drawIsland(idx){
 const deck=islandDecks[idx]
 if(!deck.rest.length)deck.rest=islandPools[idx].slice()
 const options=deck.rest.filter(e=>e!==deck.last)
 deck.last=options[Math.floor(Math.random()*options.length)]
 deck.rest.splice(deck.rest.indexOf(deck.last),1)
 return deck.last
}
function tileType(id){
 if(gate.has(id))return 3
 if([9,27,40].includes(id))return 5
 if([3,15,21,33,38,42].includes(id))return 4
 if([4,10,16,22,28,34,39].includes(id))return 0
 return [8,14,20,26,32,37,43].includes(id)?1:2
}
function mapCard(id){
 const cfg=eventConfig,idx=tileType(id),base=cfg.tiles[idx],entry=drawIsland(idx)
 const amount=entry.choices?entry.choices[Math.floor(Math.random()*entry.choices.length)]:entry.amount
 const energy=Math.max(-Math.max(0,wallet),entry.energy||0)
 const effects=[]
 if(amount)effects.push(cfg.unit+' +'+amount)
 if(entry.energy)effects.push(cfg.coin+' '+(energy>0?'+':'')+energy)
 const effect=entry.effect||effects.join(' · ')||cfg.keepsake+' × '+(++cfg.photos)
 const first=base.id&&album.collect(base.id,2)
 const label=base.label||cfg.labels[idx]
 return dealCard({...entry,amount,energy},label+(first?' · '+albumText.first:''),effect,entry.action||(entry===cfg.tiles[1]?cfg.photo:cfg.resume))
}
function guestCard(entry,amount){
 const cfg=eventConfig
 const first=album.collect(entry.id,2)
 const delta=(entry.currency?cfg.coin:cfg.unit)+' '+(amount>0?'+':'')+amount
 return dealCard({...entry,description:amount?entry.description:entry.empty},entry.name+'卡'+(first?' · '+albumText.first:''),delta+' · 同行 '+cfg.follow+' 格',cfg.resume)
}
function dealCard(entry,label,effect,action,side){
 const card=document.createElement('dialog')
 card.className='travelCard'
 card.innerHTML='<small></small><figure></figure><h2></h2><p></p><strong></strong><button></button>'
 const [category,art,title,copy,gain,button]=card.children
  category.textContent=label
 if(entry.tile!==undefined){
  const i=entry.tile
  const city=entry.wood!==undefined||entry.legend
  if(entry.legend)card.classList.add('legend')
  card.style.setProperty('--accent',city?(entry.legend?'#65368c':'#15517c'):(entry.delta>0?'#006853':'#a32c13'))
  art.style.backgroundImage=city?'url(cities.webp)':'url(trip-cards.webp)'
  art.style.backgroundSize='400% 300%'
  art.style.backgroundPosition=(i%4)*100/3+'% '+Math.floor(i/4)*50+'%'
  art.style.clipPath='inset(0 round 12%)'
 }else if(entry.sprite!==undefined){
 const i=entry.sprite
 card.style.setProperty('--accent',['#087253','#69359c','#345372','#b52716','#006b60','#733097'][i])
 art.style.backgroundImage='url(cards.webp)'
 art.style.backgroundSize='300% 200%'
 art.style.backgroundPosition=(i%3)*50+'% '+Math.floor(i/3)*100+'%'
 }else
 art.style.backgroundPosition=(entry.art%2)*100+'% '+Math.floor(entry.art/2)*100+'%'
 title.textContent=entry.title
 copy.textContent=entry.description
 gain.textContent=effect
 button.textContent=action
 if(side){ // 次要按鈕：不關卡片，回來後照原旅程繼續
  const more=document.createElement('button')
  more.className='side';more.textContent=side[0];more.onclick=side[1]
  card.append(more)
 }
 document.body.append(card)
 return new Promise(resolve=>{
 card.onclose=()=>{card.remove();resolve(entry)}
 button.onclick=()=>card.close()
 card.showModal()
 })
}
