const board=document.querySelector('main'),playing=document.body.classList.contains('play')
const nodes=[],edges=[],stops=new Map()
function line(coords){
 const ids=coords.map(pt=>{
 if(typeof pt==='number')return pt
 let id=nodes.length
 nodes.push({x:pt[0],y:pt[1],links:[]})
 if(pt[2])stops.set(id,pt[2])
 return id
 })
 ids.slice(1).forEach((v,i)=>{
 const u=ids[i];edges.push([u,v]);nodes[u].links.push(v);nodes[v].links.push(u)
 })
}
line([[1080,1740,'龍虎港'],[960,1740],[840,1740],[746,1646],[650,1550],[520,1550],[390,1550,'古天都'],[336,1424],[336,1295],[370,1160],[370,1030],[370,900],[430,765,'科巨城'],[550,765],[660,765],[760,665],[880,665],[980,665],[1080,665,'天龍國'],[1190,665],[1300,665],[1410,775],[1515,850],[1630,850],[1740,850,'東蘭鎮'],[1815,940],[1815,1060],[1815,1180],[1815,1300],[1815,1420],[1700,1535,'高山市'],[1570,1535],[1450,1535],[1350,1635],[1245,1740],[1160,1740],0])
line([0,[1080,1620],[1080,1500],[1080,1380],[1080,1260],[1080,1140],[1080,1020],[1080,900],[1080,780],18])
nodes[35].x=1190
nodes[34].x=1300
nodes[33].x=1375
const path=edges.map(([u,v])=>'M'+nodes[u].x+' '+nodes[u].y+'L'+nodes[v].x+' '+nodes[v].y).join(' ')
let art=''
for(const [w,c,d] of [[53,'#362119'],[48,'#bd8050','10 7'],[35,'#fff2cd'],[24,'#433633'],[22,'#c88854','9 8']])art+='<path d="'+path+'" fill="none" stroke="'+c+'" stroke-width="'+w+'" stroke-dasharray="'+(d||'none')+'"/>'
nodes.forEach(({x,y},id)=>{
 if(stops.has(id))return
 const n=[0,1,2,3,5,4][tileType(id)]
 const tile=document.createElement('ins')
 tile.className='space'
 tile.style.cssText='left:'+x/21.6+'%;top:'+y/25.6+'%;background-position:'+(n%3)*50+'% '+Math.floor(n/3)*50+'%'
 board.append(tile)
})
board.insertAdjacentHTML('afterbegin','<svg viewBox="0 0 2160 2560" preserveAspectRatio="none">'+art+'</svg>')
const cityLevels=Object.fromEntries(Family.cities.map((name,i)=>[name,GDW.state.family.levels[i]]))
for(const [id,name] of stops){
 const city=board.querySelector('[data-city="'+name+'"]')
 const {x,y}=nodes[id]
 city.style.left=x/21.6+'%'
 city.style.top=(y-96)/25.6+'%'
 city.style.width='14%'
 const level=document.createElement('strong')
 level.className='cityLevel';level.textContent='LV.'+(cityLevels[name]??1)
 city.querySelector('b').append(level)
}
installTravel()
if(playing)play()
else {
 const launch=document.createElement('button')
 launch.textContent='從龍虎港出發'
 launch.onclick=()=>location.href='travel.html'
 document.body.append(launch)
}
function play(){
 board.insertAdjacentHTML('beforeend','<div id="pawn"><i></i></div>')
 document.body.insertAdjacentHTML('beforeend','<header><span></span><button>六都全景</button></header><footer></footer>')
 const pawn=document.querySelector('#pawn'),sprite=pawn.firstChild,bar=document.querySelector('footer'),zoom=document.querySelector('header button')
 zoom.id='panorama'
 album.install()
 const saved=nodes[GDW.state.pos]?GDW.state.pos:0
 let current=saved,prev=-1,left=0,overview=false,wood=GDW.state.wood,at=nodes[saved],facing=0
 GDW.install();GDW.onWood=w=>{wood=w}
 const hud=document.querySelector('header span')
 const pack=installPack(hud)
 const race=createRace()
 const top=hud.parentElement
 top.insertAdjacentHTML('afterbegin','<a class="worldBack" href="../#family" aria-label="返回家族">‹</a>')
 top.insertAdjacentHTML('beforeend','<button data-gd-audio aria-label="音源">♫</button>')
 const tools=document.createElement('div')
 tools.className='mapTools'
 tools.append(zoom,document.querySelector('#album'),document.querySelector('#satchel'))
 const district=document.createElement('button')
 district.textContent='街區'
 district.onclick=()=>GDWLand.open(Family.cities.indexOf(stops.get(current)))
 tools.append(district)
 bar.before(tools)
 livingMap(board,pawn)
 let pan=null,drag=null
 board.onpointerdown=e=>{
  if(overview||!bar.querySelector('button')||drag)return
  const {m41:x,m42:y}=new DOMMatrix(getComputedStyle(board).transform)
  drag={id:e.pointerId,x:e.clientX-x,y:e.clientY-y}
  board.setPointerCapture(e.pointerId)
 }
 board.onpointermove=e=>{
  if(!drag||drag.id!==e.pointerId)return
  pan=[e.clientX-drag.x,e.clientY-drag.y]
  zoom.textContent='回到火車';camera()
 }
 board.onlostpointercapture=()=>drag=null
 function center(){pan=null;drag=null;zoom.textContent='六都全景';camera()}
 let roaming=false
 const spirits=makeSpirits(board,nodes,current,guest=>{
  const delta=Math.max(guest.amount,-(guest.currency?Math.max(wallet,0):wood))
  if(guest.currency)wallet+=delta
  else wood+=delta
  return delta
 })
 const dirs=['東','東南','南','西南','西','西北','北','東北']
 const angle=(a,b)=>(Math.round(Math.atan2(b.y-a.y,b.x-a.x)*4/Math.PI)+8)%8
 function face(n){
 pawn.style.setProperty("--wind",n>=3&&n<=5?"62px":"-62px")
 facing=n
 const [x,y,flip]=[[1,0,0],[0,1,1],[0,0,0],[0,1,0],[1,0,1],[1,1,1],[0,1,0],[1,1,0]][n]
 sprite.className=n===1||n===3?'front':''
 sprite.style.backgroundPosition=sprite.className?'center':x*100+'% '+y*100+'%'
 sprite.style.transform='scaleX('+(flip?-1:1)+')'
 }
 function camera(){
 const h=overview?1920:2560
 const s=overview?Math.min(innerWidth/2160,innerHeight/h):Math.min(innerHeight/920,innerWidth/660,1)
 const clamp=(a,size,view,axis)=>size*s<view?(view-size*s)/2:Math.min(0,Math.max(view-size*s,pan?pan[axis]:view/2-a*s))
 pawn.style.left=at.x+'px';pawn.style.top=at.y/25.6+'%'
 board.style.transform='translate('+clamp(at.x,2160,innerWidth,0)+'px,'+clamp(at.y,h,innerHeight,1)+'px) scale('+s+')'
 }
 zoom.onclick=()=>{if(pan)return center();overview=!overview;board.classList.toggle('over',overview);zoom.textContent=overview?'回到火車':'六都全景';camera()}
 window.onresize=camera
 function ui(msg,actions=[]){
 race.render(current);race.chip.disabled=!actions.length
 GDW.sync(wood,wallet,current);GDW.busy(!actions.length)
 document.querySelector('#album').disabled=!actions.length

 pack.busy(!actions.length)

 pack.paint(wood,left)
 district.hidden=!stops.has(current)
 tools.hidden=!actions.some(a=>a[2]==='gdw-roll')
 bar.replaceChildren()
 let note=document.createElement('small');note.textContent=msg;bar.append(note)
 for(const [label,fn,cls] of actions){let b=document.createElement('button');b.textContent=label;b.onclick=fn;if(cls)b.className=cls;bar.append(b)}
 }
 async function ready(msg){
 if(roaming){
 roaming=false;ui('旅伴移動中…');await spirits.roam(current);await delay(350)
 }
 // GDW-DEMO-03：擲骰先扣庫存（同一次只扣一顆），旁邊放任務與建設
 let rollOp=null
 const idle=()=>[[GDW.diceLabel(),async()=>{
 GDW.dayCheck()
 if(rollOp)return
 energyTick()
 if(wallet<=0)return pack.energy()
 rollOp=GDW.newOp('roll')
 if(!(await GDW.spend(rollOp))){rollOp=null;return}
 GDW.setRerender(null)
 center();roaming=true
 if(overview)zoom.click()
 ui(eventConfig.rolling)
 left=await toss()
 rollOp=null
 window.GDWSound&&GDWSound.depart()
 next()
 },'gdw-roll'],['任務',GDW.openTasks,'gdw-side'],['家族',GDW.openBuild,'gdw-side']]
 GDW.setRerender(()=>ui(msg,idle()))
 ui(msg,idle())}
 function dest(v){
 let u=current
 while(!stops.has(v)){let w=nodes[v].links.find(i=>i!==u);u=v;v=w}
 return stops.get(v)
 }
 async function next(){
 if(!left){
 ui('翻開事件卡')
 const event=await mapCard(current)
 wood+=event.amount
 wallet+=event.energy
 return ready(event.title+' · E '+wallet+' / R '+wood)
 }
 const opts=nodes[current].links.filter(i=>nodes[current].links.length>2||i!==prev)
 if(opts.length===1)return move(opts[0])
 if(overview)zoom.click()
 center()
 ui('金色指向目的地 · 剩 '+left+' 步')
 zoom.disabled=true
 const buttons=[]
 for(const v of opts){
  const dir=angle(at,nodes[v]),arrow=document.createElement('button')
  arrow.className='forkArrow'
  arrow.classList.toggle('direct',race.target().d[v]<race.target().d[current])
  arrow.setAttribute('aria-label',dirs[dir]+'往'+dest(v))
  arrow.style.cssText='left:'+nodes[v].x+'px;top:'+nodes[v].y/25.6+'%;--turn:'+dir*45+'deg'
  arrow.onclick=()=>{
   for(const b of buttons)b.remove()
   zoom.disabled=false
   move(v)
  }
  board.append(arrow);buttons.push(arrow)
 }
 }
 function move(v){

 wallet-=power.step
 center()
 const a=nodes[current],b=nodes[v]
 face(angle(a,b));ui('前往'+dest(v)+'　·　'+dirs[facing]+'行')
 window.GDWSound&&GDWSound.step('train',435)
 let start=performance.now()
 async function frame(t){
 let k=Math.min(1,Math.max(0,(t-start)/435))
 at={x:a.x+(b.x-a.x)*k,y:a.y+(b.y-a.y)*k};camera()
 if(k<1)return requestAnimationFrame(frame)
 prev=current;current=v;left--
 GDW.sync(wood,wallet,current)
 pack.pass(v,left)
 await spirits.step(prev,current)
 if(stops.has(v)){
 await race.arrive(v,wood)
 wood+=await visitCity(stops.get(v),left)
 return left?next():ready('已抵達'+stops.get(v))
 }
 if(gate.has(v)&&Math.random()<.5){
 const trip=trips[gate.get(v)]
 if(!trip.revealed){
 const [tx,ty]=[[929,2130],[1890,1970],[1990,666],[173,585],[145,1920]][gate.get(v)]
 board.querySelector('svg').insertAdjacentHTML('beforeend','<g><path d="M'+b.x+' '+b.y+' L'+tx+' '+ty+'" stroke="#512774" stroke-width="19" stroke-dasharray="15 10"/><path d="M'+b.x+' '+b.y+' L'+tx+' '+ty+'" stroke="#ffdf68" stroke-width="10" stroke-dasharray="15 10"/><circle cx="'+tx+'" cy="'+ty+'" r="54" fill="#fff6d6" stroke="#48257c" stroke-width="8"/><text x="'+tx+'" y="'+(ty+22)+'" text-anchor="middle" font-size="64">'+trip.icon+'</text></g>')
 trip.revealed=true
 }
 const options=[['留在本島',next]]
 if(wallet>=30&&GDW.state.dice.today.trips<2)options.unshift([trip.go+' · 30 E',()=>{
  GDW.familyAct('trip')
  ui('探索 '+trip.name)
  excursion(trip,()=>left?next():ready('回到本島 · 旅程結束'))
 }])
 return ui(trip.name+(options.length===1?' · 能量不足或今日已探索兩次':' · 專用探索骰'),options)
 }
 next()
 }
 requestAnimationFrame(frame)
 }
 face(3);camera();ready(current?'從'+(stops.get(current)||'上次的位置')+'繼續 · 擲骰後選擇路線':'龍虎港出發 · 擲骰後選擇路線')
}


if(playing&&location.search==='?dice')GDW.openTasks()
