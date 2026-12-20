const albumText={
 title:'旅程圖鑑',open:'✦ 圖鑑',locked:'尚未遇見',close:'關閉',back:'回圖鑑',
 first:'首次點亮',temporary:'無法儲存，僅本次遊玩有效',
 island:'本島奇遇',islandHint:'停在特殊格或遇見旅伴就能點亮',islandDone:'本島奇遇已集齊！',
 city:'都市傳說',trip:'支線冒險',cityHint:'進站時有機會遇見當地傳說',tripHint:'抵達支線終點點亮卡片，試玩也能收集',
 cityDone:'六都傳說已集齊！',tripDone:'支線事件已集齊！'
}
const album=(()=>{
 const t=albumText
 const pages=[
  {key:'gd-six.legends.v1',name:t.city,hint:t.cityHint,done:t.cityDone,found:new Set(),
   entries:Object.entries(cityCards).map(([name,[,card]])=>({id:name,name,card}))},
  {key:'gd-six.trips.v1',name:t.trip,hint:t.tripHint,done:t.tripDone,found:new Set(),
   entries:trips.flatMap(trip=>trip.events.map(card=>({id:card.id,name:trip.name,card})))},
  {key:'gd-six.island.v1',name:t.island,hint:t.islandHint,done:t.islandDone,found:new Set(),
   entries:[...eventConfig.tiles,...eventConfig.guests].filter(card=>card.id).map(card=>({id:card.id,name:card.label||card.name,card}))}
 ]
 let temporary=false,trigger,active=0
 function read(){
  for(const page of pages)try{
   const saved=JSON.parse(localStorage.getItem(page.key)||'[]')
   if(Array.isArray(saved))for(const {id} of page.entries)if(saved.includes(id))page.found.add(id)
  }catch{temporary=true}
 }
 function update(){
  const sum=f=>pages.reduce((n,p)=>n+f(p),0)
  trigger.textContent=t.open+' '+sum(p=>p.found.size)+' / '+sum(p=>p.entries.length)
 }
 function collect(id,index=0){
  read()
  const {key,found}=pages[index]
  active=index
  if(found.has(id))return false
  found.add(id)
  try{localStorage.setItem(key,JSON.stringify([...found]))}catch{temporary=true}
  update()
  return true
 }
 function open(){
  read();update()
  const d=document.createElement('dialog')
  d.className='legendBook'
  d.setAttribute('aria-label',t.title)
  d.innerHTML='<button class="dismiss">×</button><h2></h2><menu></menu><progress></progress><b></b><div></div><p></p>'
  const [close,title,tabs,bar,total,grid,hint]=d.children
  title.textContent=t.title
  close.setAttribute('aria-label',t.close)
  close.onclick=()=>d.close()
  pages.forEach((page,i)=>{
   const tab=document.createElement('button')
   tab.textContent=page.name
   tab.onclick=()=>render(i)
   tabs.append(tab)
  })
  function render(index){
   active=index
   const page=pages[index],{found,entries}=page
   d.classList.toggle('island',index===2)
   d.classList.toggle('adventures',index===1)
   Array.from(tabs.children).forEach((tab,i)=>tab.setAttribute('aria-pressed',String(i===index)))
   grid.replaceChildren()
   bar.max=entries.length;bar.value=found.size
   total.textContent=found.size+' / '+entries.length
   hint.textContent=temporary?t.temporary:found.size===entries.length?page.done:page.hint
   for(const {id,name,card} of entries){
    const seen=found.has(id),item=document.createElement('button')
    item.innerHTML='<small></small><figure></figure><b></b>'
    const [place,art,label]=item.children
    place.textContent=name
    if(index===2)art.style.backgroundPosition=(card.sprite%3)*50+'% '+Math.floor(card.sprite/3)*100+'%'
    else art.style.backgroundPosition=(card.tile%4)*100/3+'% '+Math.floor(card.tile/4)*50+'%'
    label.textContent=seen?card.title:t.locked
    item.disabled=!seen
    if(seen&&index===2)item.onclick=()=>{
     const cfg=eventConfig
     const value=card.choices?card.choices.join(' / '):card.amount
     const effect=card.effect||((card.currency?cfg.coin:cfg.unit)+' '+(card.amount<0?'':'+')+value+(card.name?' · 同行 '+cfg.follow+' 格':''))
     return dealCard(card,name,effect,t.back)
    }
    else if(seen)item.onclick=()=>dealCard(index?card:{...card,legend:true},index?name:name+' · '+cityRules.legend,eventConfig.coin+' '+(card.delta>0?'+':'')+card.delta,t.back)
    grid.append(item)
   }
   d.scrollTop=0
  }
  render(active)
  const club=document.createElement('a')
  club.href='island.html'
  club.target='_blank'
  club.rel='noopener'
  club.textContent='星光列車 · 小龍衣櫥與夥伴卡（試玩） ›'
  club.style.cssText='display:block;text-align:center;padding:10px;color:#ffdc8a;background:#183857;border-radius:18px;font:700 14px system-ui;text-decoration:none'
  title.after(club)
  d.onclose=()=>d.remove()
  document.body.append(d);d.showModal()
 }
 function install(){
  read()
  trigger=document.createElement('button')
  trigger.id='album'
  trigger.onclick=open
  document.querySelector('header').append(trigger)
  update()
 }
 return {install,collect}
})()