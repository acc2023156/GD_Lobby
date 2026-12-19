function makeSpirits(board,nodes,start,apply){
 const names=eventConfig.guests.map(g=>g.name)
 const pick=a=>a[Math.floor(Math.random()*a.length)]
 const actors=names.map((_,i)=>{
  const token=document.createElement('address')
  token.innerHTML='<i></i><label></label>'
  token.className='spirit s'+i
  board.append(token)
  return {id:null,i,token,name:names[i],remain:0,last:0}
 })
 const display=a=>{
  const p=nodes[a.id]
  a.token.style.left=p.x/21.6+'%'
  a.token.style.top=p.y/25.6+'%'
  a.token.lastChild.textContent=a.name+(a.remain?' · '+a.remain:'')
  a.token.classList.toggle('following',!!a.remain)
 }
 function spawn(a,pos,chance){
  a.id=null
  a.token.hidden=true
  a.rest=false
  if(Math.random()>=chance)return
  const candidates=nodes.map((_,i)=>i).filter(i=>!stops.has(i)&&i!==pos&&!nodes[pos].links.includes(i)&&!actors.some(b=>b.id===i))
  if(!candidates.length)return
  a.id=pick(candidates)
  a.token.hidden=false
  display(a)
 }
 actors.forEach(a=>spawn(a,start,.5))
 async function meet(a){
  a.remain=eventConfig.follow
  display(a)
  const guest=eventConfig.guests[a.i]
  await guestCard(guest,apply(guest))
 }
 let trail=[]
 async function step(from,to){
  trail.unshift(from);trail.length=Math.min(trail.length,3)
  let slot=0
  for(const a of actors){
   if(a.remain){
    a.id=trail[Math.min(slot++,trail.length-1)]
    a.last=to
    if(--a.remain===0)a.rest=true
    display(a)
   }else if(!a.rest&&a.id===to){
    await meet(a)
    a.id=from;display(a)
   }
  }
 }
 async function roam(to){
  for(const a of actors){
   if(a.remain)continue
   if(a.id===null){spawn(a,to,.25);continue}
   if(a.rest||Math.random()<.15){spawn(a,to,0);continue}
   const opts=nodes[a.id].links.filter(id=>(!a.rest||id!==to)&&!actors.some(b=>b!==a&&b.id===id))
   a.rest=false
   if(!opts.length)continue
   const old=a.id
   a.id=pick(opts);a.last=old;display(a)
   if(a.id===to){
    await delay(320);await meet(a);a.id=old;display(a)
   }
  }
 }
 return {step,roam}
}
