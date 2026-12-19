// GD WORLD 離線試玩。角色切換與族友均為本機模擬。
const Family=(()=>{
 const cities=['龍虎港','古天都','科巨城','天龍國','東蘭鎮','高山市']
 const costs=[[500,50,30,0],[1500,150,100,3],[3000,300,200,10],[6000,600,400,25]]
 const roles=['成員','副族長','族長'],tiers=['N','R','SR','SSR']
 const points=[1,3,8,20],tier=id=>id%18<8?0:id%18<13?1:id%18<16?2:3
 const day=()=>Math.floor((Date.now()+28800000)/86400000)
 const week=n=>Math.floor((n+3)/7)
 function init(s){
  if(!s.family){
   const legacy=s.build.points
   s.family={role:0,delegate:false,target:3,levels:cities.map(()=>1),energy:0,metal:legacy,alloy:0,items:{},record:[],weekly:[s.build.mine,...Object.values(s.build.friends)],level:GDWEco.level(s,GDW_CONFIG).level,keep:true,reserve:true,stamp:day(),offset:0}
   s.family.record.push('舊版建設轉入 '+legacy+' R 合金')
  }
  for(const src of GDW_CONFIG.sources)s.dice.today.bySource[src.key]??=0
  s.stock??={counts:{},bags:[],last:0}
  s.stock.seen??={}
  for(const id in s.stock.counts)if(s.stock.counts[id])s.stock.seen[id]=true
  s.alloy??=0
  const t=s.dice.today
  t.visited??=[s.pos===0?0:cities.indexOf(s.build.city)].filter(i=>i>=0&&s.pos===i*6)
  t.donated??=0;t.trips??=0;t.crafts??=0;t.rare??=0
  return s
 }
 function log(f,msg){f.record.unshift(msg);f.record.length=Math.min(f.record.length,80)}
 function advance(s,manual=false){
  const f=s.family
  if(manual)f.offset++
  const now=day()+f.offset
  if(now<=f.stamp)return s
  if(week(now)!==week(f.stamp))f.weekly=[0,0,0,0]
  f.stamp=now
  s.day++;s.dice.today=GDWEco.create({...GDW_CONFIG,dice:{...GDW_CONFIG.dice,loginAuto:false}}).dice.today
  for(let i=1;i<=3;i++){
   const n=1+(s.day+i)%3
   f.metal+=n;f.energy+=30;f.weekly[i]+=n+3
   f.items[f.target*18+i]=(f.items[f.target*18+i]||0)+1;f.weekly[i]++
  }
  log(f,'模擬族友合捐 90 E、6 R、3 件特產')
  const r=GDWEco.claim(s,'login','day'+s.day+'-login',GDW_CONFIG)
  return init(r.state)
 }
 function count(items,r){return Array.from({length:18},(_,j)=>items[r*18+j]||0).reduce((a,b)=>a+b,0)}
 function amounts(f){return [f.energy,f.metal,count(f.items,f.target),f.alloy]}
 // 線上時以伺服器為準：指定城市還沒有地＝購地材料，有地＝升級材料
 function need(f){
  const online=window.GDWServer&&GDWServer.online&&GDWServer.remote.family
  if(online)return online.need?[online.need.energy,online.need.metal,online.need.goods,online.need.alloy]:undefined
  return costs[f.levels[f.target]-1]
 }
 /** 線上且該城還沒購地（後端未提供土地資料時視為已有地） */
 function unowned(i){
  const online=window.GDWServer&&GDWServer.online&&GDWServer.remote.family
  return !!(online&&online.lands)&&!online.lands.some(l=>l.city===i)
 }
 function take(items,r,n,keep){
  let used=0,score=0
  for(let j=0;j<18&&used<n;j++){
   const id=r*18+j,k=Math.min(n-used,Math.max(0,(items[id]||0)-Number(keep)))
   if(k){items[id]-=k;used+=k;score+=k*points[tier(id)]}
  }
  return {used,score}
 }
 function change(state,action,arg){
  const s=structuredClone(state),f=s.family,t=s.dice.today,b=s.stock,r=f.target
  const check=(ok,msg)=>{if(!ok)throw Error(msg)}
  let score=0,msg=''
  switch(action){
   case 'aid':check(!t.aided && t.bySource.aid,'今日無可用幫工');t.aided=true;f.metal++;score=1;msg='幫工入庫 1 R';break
   case 'role':check(roles[arg],'角色不存在');f.role=arg;break
   case 'delegate':check(f.role===2,'需族長授權');f.delegate=!f.delegate;break
   case 'keep':case 'reserve':f[action]=!f[action];break
   case 'target':
    check(f.role>=1&&cities[arg],'限族長、副族長');f.target=arg;msg='指定建設 '+cities[arg];break
   case 'energy':
    check([10,30,50,100].includes(arg)&&t.donated+arg<=100,'每天最多捐 100 E')
    check(s.wallet-arg>=(f.reserve?60:0),'能量不足或需保留 60 E')
    s.wallet-=arg;t.donated+=arg;f.energy+=arg;score=arg/10;msg='捐獻 '+arg+' E';break
   case 'metal':case 'alloy':{
    const key=action==='metal'?'wood':'alloy'
    check(Number.isInteger(arg)&&arg>0&&s[key]>=arg,'材料不足')
    s[key]-=arg;f[action]+=arg;score=arg*(key==='wood'?1:10)
    msg='捐獻 '+arg+(key==='wood'?' R 合金':' 強化合金');break
   }
   case 'goods':{
    const missing=need(f)?Math.max(0,need(f)[2]-count(f.items,r)):0
    check(missing,'此城特產已備齊')
    const old={...b.counts},out=take(b.counts,r,missing,f.keep)
    check(out.used,'沒有可捐的當地特產')
    for(const id in old)if(old[id]>b.counts[id])f.items[id]=(f.items[id]||0)+old[id]-b.counts[id]
    score=out.score;msg='捐獻 '+out.used+' 件'+cities[r]+'特產';break
   }
   case 'upgrade':{
    check(f.role===2||(f.role===1&&f.delegate),'僅限族長或獲授權的副族長')
    const req=need(f)
    check(req&&amounts(f).every((n,i)=>n>=req[i]),'尚未備齊或已滿級')
    f.energy-=req[0];f.metal-=req[1];take(f.items,r,req[2],false);f.alloy-=req[3]
    f.levels[r]++;f.level=Math.max(f.level,f.levels[r])
    msg=cities[r]+' 升至 LV.'+f.levels[r];break
   }
   case 'craft':{
    check(t.crafts<2,'今日已製作兩次')
    if(arg===-1){
     check(s.wallet>=100&&s.wood>=3,'需要 100 E、3 R 合金')
     s.wallet-=100;s.wood-=3;s.alloy++;msg='製成強化合金'
    }else{
     const area=Math.floor(arg/18),k=tier(arg),cost=[30,60,120][k],dupes=[0,3,5][k]
     check(Number.isInteger(arg)&&arg>=0&&arg<108&&k<3&&t.visited.includes(area),'限今日到過的城市')
     check(k!==2||!t.rare,'每日限一次稀有製作')
     check(s.wallet>=cost,'E 能量不足')
     check(take(b.counts,area,dupes,true).used===dupes,'當地重複特產不足')
     s.wallet-=cost;b.counts[arg]=(b.counts[arg]||0)+1;b.seen[arg]=true
     if(k===2)t.rare++
     msg='製作 '+goods[area][arg%18]
    }
    t.crafts++;break
   }
   case 'trip':
    check(t.trips<2&&s.wallet>=30,'支線需 30 E，每日限兩次')
    t.trips++;s.wallet-=30;break
   default:throw Error('未知操作')
  }
  if(score){f.weekly[0]+=score;s.contribution+=score;t.helped=true;if(action!=='aid')t.commission=true}
  if(msg)log(f,roles[f.role]+' · '+msg+(score?'　+'+score+' 貢獻':''))
  return s
 }
 return {cities,costs,roles,tiers,tier,init,advance,count,amounts,need,unowned,change,day}
})()