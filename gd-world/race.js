// 共用週種子，個人進度與 E 能量寫入同一筆 Demo 存檔。
const raceRules={base:60,bonus:[30,20,10],bots:['阿福','小蘭','大牛']}
function createRace(){
 const rules=raceRules,ids=[...stops.keys()]
 const saved=GDW.state.race
 const race=saved&&Number.isSafeInteger(saved.leg)&&saved.leg>=0&&saved.leg<10000?saved:{seed:Math.floor((Date.now()+8*3600000+3*86400000)/604800000),leg:0,start:Date.now(),last:null}
 let seed=race.seed+107
 const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
 function distances(goal){
  const q=[goal],d={[goal]:0}
  for(const id of q)for(const v of nodes[id].links)if(d[v]===undefined){d[v]=d[id]+1;q.push(v)}
  return d
 }
 const route=[],times=rules.bots.map((_,i)=>i*11000)
 let from=0
 function extend(){
  const pool=ids.filter(id=>id!==from)
  const goal=pool[Math.floor(rand()*pool.length)],d=distances(goal)
  const arrivals=times.map((time,i)=>times[i]=time+Math.round((d[from]*(2+rand()*5)+rand()*14)*1000))
  route.push({goal,d,arrivals});from=goal
 }
 while(route.length<=race.leg)extend()
 const target=()=>route[race.leg]
 const chip=document.createElement('button')
 chip.id='raceGoal'
 document.body.append(chip)
 function ranking(){return target().arrivals.filter(t=>t<=Date.now()-race.start).length+1}
 function render(pos){
  const city=stops.get(target().goal)
  for(const el of board.querySelectorAll('[data-city]'))el.classList.toggle('targetCity',el.dataset.city===city)
  chip.textContent='第 '+(race.leg+1)+' 站　'+city+'　·　'+target().d[pos]+' 格　›'
 }
 chip.onclick=()=>{
  const d=document.createElement('dialog')
  d.className='raceInfo'
  d.innerHTML='<h2></h2><p></p><p></p><p></p><p></p><button>回地圖</button>'
  const [title,desc,extra,results,last,close]=d.children
  title.textContent='目的地 · '+stops.get(target().goal)
  desc.textContent='經過即可領取 '+rules.base+' E。各自抵達後才換下一站。'
  extra.textContent='前三名加碼 +'+rules.bonus.join(' / +')+' E'
  results.textContent='模擬族友 · '+rules.bots.map((n,i)=>{
   let k=0
   while(k<route.length&&route[k].arrivals[i]<=Date.now()-race.start)k++
   return n+(k>race.leg?' 已到站':k<race.leg?' 尚在前站':' 在途中')
  }).join('、')
  last.textContent=race.last||'同週開局共用路線，排名為本機模擬'
  close.onclick=()=>d.close();d.onclose=()=>d.remove()
  document.body.append(d);d.showModal()
 }
 async function arrive(pos,wood){
  if(pos!==target().goal)return
  const rank=ranking(),bonus=rules.bonus[rank-1]||0,amount=rules.base+bonus
  const name=stops.get(pos)
  race.last=name+' · 第 '+rank+' 名 · +'+amount+' E'
  race.leg++;extend()
  wallet+=amount
  GDW.saveRace(race,wood,wallet,pos)
  const stock=GDW.state.stock
  GDW.patch({stock:{...stock,bags:[...stock.bags,pos/6]}})
  render(pos)
  await dealCard({...cityCards[name][0],title:name+' · 第 '+rank+' 名',description:'到站 '+rules.base+' E'+(bonus?'，加碼 '+bonus+' E':'')+'。下一站是'+stops.get(target().goal)+'！'},'目的地達成 · 模擬賽','E 能量 +'+amount,'繼續旅程')
 }
 if(race!==saved)GDW.saveRace(race,GDW.state.wood,wallet,GDW.state.pos)
 return {render,arrive,target,chip}
}