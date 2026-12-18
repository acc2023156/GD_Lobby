let wallet=power.start
const delay=ms=>new Promise(r=>setTimeout(r,ms))
const tripCardUI={preview:'試算',action:'返回本島'}
const trips=[
 {name:'神秘小島',city:'龍虎港',go:'搭船探險',icon:'⛵',bg:0,events:[
  {id:'oil',tile:0,title:'挖到石油！',description:'鑽頭剛穿過岩層，黑金就噴上了天！',delta:60},
  {id:'ogre',tile:1,title:'遇上食人族',description:'趁食人魔忙著煮湯，小龍丟下補給溜回船上。',delta:-25}]},
 {name:'高山森林',city:'高山市',go:'搭森林火車',icon:'🚂',bg:1,events:[
  {id:'mushroom',tile:2,title:'珍稀松茸',description:'松針底下藏著一叢松茸，山腳的餐館全收了！',delta:25},
  {id:'rocks',tile:3,title:'山路落石',description:'碎石砸壞了車輪，得請山站師傅幫忙維修。',delta:-10}]},
 {name:'海底都市',city:'東蘭鎮',go:'搭潛艇',icon:'🤿',bg:2,events:[
  {id:'pearl',tile:4,title:'深海珍珠',description:'珊瑚叢裡的巨蚌張開了，露出一顆發光的珍珠。',delta:35},
  {id:'wave',tile:5,title:'行李漂走了',description:'海流捲走行李箱，只好到海底市集補買裝備。',delta:-15}]},
 {name:'外太空',city:'科巨城',go:'搭火箭',icon:'🚀',bg:3,events:[
  {id:'ore',tile:6,title:'星際礦石',description:'小行星上閃著紫光，研究站高價收購這批晶礦。',delta:45},
  {id:'repair',tile:7,title:'太空艙搶修',description:'隕石撞裂了舷窗，快換上備用零件！',delta:-20}]},
 {name:'出海釣魚',city:'古天都',go:'出海釣魚',icon:'🎣',bg:0,events:[
  {id:'tuna',tile:8,title:'大鮪魚上鉤！',description:'釣竿彎成了月牙，今晚魚市的主角就是牠！',delta:40},
  {id:'pirate',tile:9,title:'海盜來襲',description:'貓船長趁你收網，拎走了滿滿一籃魚。',delta:-20},
  {id:'shark',tile:10,title:'鯊魚咬斷釣竿',description:'魚餌還在，釣竿卻斷了！回港得換根新的。',delta:-10}]}
]
async function tripCard(trip,event,preview){
 const gain=Math.max(-Math.max(0,wallet),event.delta)
 const effect=(preview?tripCardUI.preview:'')+eventConfig.coin+' '+(gain>0?'+':'')+gain
 const first=album.collect(event.id,1)
 await dealCard(preview?event:{...event,description:event.description+" 取得特殊福袋！"},trip.name+(first?' · '+albumText.first:''),effect,tripCardUI.action)
 if(!preview){wallet+=gain;GDW.patch({wallet})}
 return event.title+' · '+effect
}
const gate=new Map([[1,0],[35,0],[36,0],[29,1],[31,1],[23,2],[25,2],[11,3],[13,3],[5,4],[7,4]])
const rotations=['rotateY(0deg)','rotateY(90deg)','rotateX(90deg)','rotateX(-90deg)','rotateY(-90deg)','rotateY(180deg)']
function installTravel(){
 if(!playing)return
 document.body.insertAdjacentHTML('beforeend','<aside hidden><article></article></aside><section hidden></section>')
 const cube=document.querySelector('article')
 ;[[5],[1,9],[1,5,9],[1,3,7,9],[1,3,5,7,9],[1,3,4,6,7,9]].forEach((pips,i)=>{
 const side=document.createElement('em')
 side.style.transform=rotations[i]+' translateZ(46px)'
 for(const pip of pips){
 let dot=document.createElement('u')
 dot.style.gridArea=Math.ceil(pip/3)+' / '+((pip-1)%3+1)
 side.append(dot)
 }
 cube.append(side)
 })
}
async function toss(){
 const box=document.querySelector('aside'),cube=box.firstChild
 const n=GDW.takeFace()||Math.floor(Math.random()*6)+1 // 線上：主線點數由伺服器決定
 box.dataset.text=eventConfig.rolling
 box.hidden=false
 cube.style.transition='none'
 cube.style.transform='rotateX(30deg) rotateY(40deg)'
 cube.getBoundingClientRect()
 cube.style.transition=''
 const end=[[0,0],[0,-90],[-90,0],[90,0],[0,90],[0,180]][n-1]
 cube.style.transform='rotateX('+(720+end[0])+'deg) rotateY('+(1080+end[1])+'deg)'
 box.animate([{translate:'0 -18%'},{translate:'0 6%',offset:.55},{translate:'0 -4%',offset:.7},{translate:'0 0'}],{duration:950})
 await delay(960)
 cube.style.transition='none'
 cube.style.transform='rotateX('+end[0]+'deg) rotateY('+end[1]+'deg)'
 box.dataset.text=eventConfig.result.replace('{n}',n)
 await delay(720);box.hidden=true;return n
}
function guide(){
 const sheet=document.querySelector('section')
 sheet.hidden=false
 sheet.innerHTML='<nav>支線試玩 · 不計入本局<br><small>經過城外？有機會開啟支線</small></nav>'
 const menu=sheet.firstChild
 for(const trip of trips){
 let b=document.createElement('button');b.textContent=trip.city+' › '+trip.name
 b.onclick=()=>excursion(trip,()=>{},true);menu.append(b)
 }
 let b=document.createElement('button');b.textContent='回到本島';b.onclick=()=>sheet.hidden=true;menu.append(b)
}
const fleet=['小龍遊艇','森林火車','小龍潛水艇','太空火箭']
function heading(a,b){
 return (Math.round(Math.atan2(b[0]-a[0],a[1]-b[1])*4/Math.PI)+8)%8
}
function excursion(trip,done,preview=false){
 const sheet=document.querySelector('section')
 const total=trip===trips[0]?6+Math.floor(Math.random()*5):6
 let step=0,trial=power.start
 sheet.hidden=false
 sheet.innerHTML='<figure><picture><svg viewBox="0 0 360 1260"></svg><output><i></i></output></picture><h2></h2><p></p></figure>'
 const fig=sheet.firstChild,[world,title,bar]=fig.children,[svg,pawn]=world.children
 const vehicle=pawn.firstChild
 vehicle.style.backgroundPosition=(trip.bg%2)*100+'% '+Math.floor(trip.bg/2)*100+'%'
 vehicle.setAttribute('aria-label',fleet[trip.bg])
 const realm=trips.indexOf(trip)
 world.style.backgroundImage='url('+(realm<3?'valleys':'galaxy')+'.webp)'
 world.style.backgroundSize=realm<3?'310% 100%':'205% 100%'
 world.style.backgroundPosition=[1,50,99,1,99][realm]+'% 0'
 const [endX,endY]=[[180,236],[180,205],[180,230],[180,239],[170,196]][realm]
 const mid=Math.floor(total/2)
 const pts=Array.from({length:total+1},(_,i)=>{
 const k=i<=mid?i:i-1
 if(i===total)return [endX,endY]
 const y=1040-(1040-endY)*k/(total-1)
 let x=i===mid?86:i===mid+1?274:i<mid?(i===0?86:274):(i===total?180:86)
 if(trip.bg%2||trip===trips[4])x=360-x
 return [x,y]
 })
 drawRoute(svg,pts,realm)
 const flag=document.createElement('mark')
 flag.className='finish'
 flag.style.left=endX/3.6+'%'
 flag.style.top=endY/12.6+'%'
 flag.append(document.createElement('label'))
 flag.firstChild.textContent=eventConfig.finish
 world.append(flag)
 let bearing=0
 function show(back=false){
 const [x,y]=pts[step]
 const dir=back?heading(pts[step+1],pts[step]):heading(pts[Math.max(step-1,0)],pts[Math.max(step,1)])
 bearing+=((dir-bearing+804)%8)-4
 vehicle.style.transform='rotate('+bearing*45+'deg)'
 const [px,py]=pts[Math.max(0,step-1)]
 const offset=step===total?Math.min(.56,73/Math.hypot(px-x,py-y)):0
 pawn.style.left=(x+(px-x)*offset)/3.6+'%';pawn.style.top=(y+(py-y)*offset)/12.6+'%'
 world.style.transform='translateY('+Math.max(-50,Math.min(0,(315-y)/12.6))+'%)'
 title.textContent=trip.name+' · '+fleet[trip.bg]+' '+step+'/'+total+' · E '+(preview?trial:wallet)
 }
 function action(label,fn){const b=document.createElement('button');b.textContent=label;b.onclick=fn;bar.append(b)}
 function leave(){sheet.hidden=true;done()}
 function turn(){
 bar.textContent=(preview?'試玩 · ':'')+'距離終點 '+(total-step)+' 格'
 bar.append(document.createElement('br'))
 if(!preview)energyTick()
 if(preview||wallet>0)action(preview?'擲骰前進':'擲探索骰',async()=>{

 bar.textContent='擲骰中…'
 const count=await toss()
 bar.textContent='擲出 '+count+' 點'
 for(let i=0;i<count&&step<total;i++){ if(preview)trial-=power.step
 else{

  wallet-=power.step
  GDW.patch({wallet})
 }
 step++;show();window.GDWSound&&GDWSound.step(['boat','train','sub','rocket'][trip.bg],880);await delay(950)}
 if(step<total)return turn()
 const event=trip.events[Math.floor(Math.random()*trip.events.length)]
 bar.textContent=eventConfig.finish
 await delay(650)
 if(!preview){
  const stock=GDW.state.stock
  GDW.patch({stock:{...stock,bags:[...stock.bags,6+Family.cities.indexOf(trip.city)]}})
 }
 await tripCard(trip,event,preview)
 leave()
 })
 if(preview)action('退出',leave)
 else if(wallet<=0)action('能量不足 · 返回本島',leave)
 }
 show();turn()
}