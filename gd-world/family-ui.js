function familySheet(sheet){
 GDW.dayCheck();energyTick()
 const F=Family
 let tab=0,area=GDW.state.dice.today.visited[0],grade=0
 const dialog=sheet('GD 夢幻島 · 家族戰','')
 dialog.classList.add('guild')
 const body=dialog.querySelector('.gdw-body')
 const button=(title,op,n=0,on=true)=>'<button class="gdw-btn" data-op="'+op+'" data-n="'+n+'" '+(on?'':'disabled')+'>'+title+'</button>'
 const labels=['E 能量','R 合金','當地特產','強化合金']
 function render(note=''){
  const s=GDW.state,f=s.family,t=s.dice.today,r=f.target,city=F.cities[r],lv=f.levels[r]
  const req=F.need(f),have=F.amounts(f)
  const buy=F.unowned(r),mark=i=>F.unowned(i)?'未購地':'Lv.'+f.levels[i]
  const ready=req&&have.every((v,i)=>v>=req[i])
  const can=f.role===2||(f.role===1&&f.delegate)
  const missing=req?req.map((v,i)=>Math.max(0,v-have[i])):[]
  const role=GDW.online?'<span>我的職位 '+F.roles[f.role]+'</span>':'<label>試玩身分 <select id="role">'+F.roles.map((x,i)=>'<option value="'+i+'" '+(i===f.role?'selected':'')+'>'+x+'</option>').join('')+'</select></label>'
  let html='<div class="topline"><strong>'+(GDW.online?f.name:'旭日家族')+' Lv.'+f.level+'</strong>'+role+'</div>'+
   '<p class="gdw-stats"><span>我的 E '+s.wallet+'</span><span>R 合金 '+s.wood+'</span><span>強化 '+s.alloy+'</span></p>'+
   '<div class="tabs">'+['委託','倉庫','改造','週榜'].map((x,i)=>button(x,'tab',i,i!==tab)).join('')+'</div>'
  if(tab===0){
   html+='<article class="blueprint"><h3>'+city+(buy?'　購地':'　LV.'+lv+(req?' → '+(lv+1):' · 已滿級'))+'</h3>'
   if(req)html+=req.map((v,i)=>'<p>'+labels[i]+'<strong>'+have[i]+' / '+v+'</strong></p><progress value="'+Math.min(have[i],v)+'" max="'+(v||1)+'"></progress>').join('')
   html+='</article>'
   if(req){
    html+='<h3>支援家族 · 今日已捐 '+t.donated+' / 100 E</h3><div class="tabs">'+[10,30,50,100].map(n=>button(n+' E','energy',n,n+t.donated<=100&&s.wallet-n>=(f.reserve?60:0))).join('')+'</div>'
    html+='<p>'+button('捐 1 R','metal',1,s.wood>0)+button('捐 '+Math.min(s.wood,missing[1])+' R','metal',Math.min(s.wood,missing[1]),s.wood>0&&missing[1]>1)+button('捐強化合金','alloy',1,s.alloy>0)+'</p>'
    const available=goods[r].reduce((a,_,j)=>a+Math.max(0,(s.stock.counts[r*18+j]||0)-Number(f.keep)),0)
    html+=button('一鍵捐當地特產 × '+Math.min(available,missing[2]),'goods',0,available>0&&missing[2]>0)
    html+='<p><label><input type="checkbox" data-op="reserve" '+(f.reserve?'checked':'')+'>保留 60 E</label> <label><input type="checkbox" data-op="keep" '+(f.keep?'checked':'')+'>每種留 1 件</label></p><small>特產先用低稀有度，僅補缺口。捐出後保留圖鑑。</small>'
   }
   if(f.role){
    html+='<h3>指定城建 · 自動發布缺料委託</h3><div class="towns">'+F.cities.map((x,i)=>button(x+' '+mark(i),'target',i,i!==r)).join('')+'</div>'
    if(f.role===2)html+='<p><label><input type="checkbox" data-op="delegate" '+(f.delegate?'checked':'')+'>授權副族長升級</label></p>'
    html+=buy?button(ready?'選地購入':'看看空地','land'):button(ready?'從倉庫扣料升級':'等待材料','upgrade',0,can&&ready)
   }
   html+='<p>'+button('開始冒險','leave')+' '+button('六都街區','land')+' '+button('主題機台','theme')+' '+button('領取骰子','tasks')+'</p>'
  }
  if(tab===1){
   html+='<h3>共同倉庫 · 僅供建設</h3><p>能源 '+f.energy+' E　合金 '+f.metal+' R　強化 '+f.alloy+'</p><ul class="gdw-list">'+F.cities.map((c,i)=>'<li>'+c+' '+mark(i)+'<strong>'+F.count(f.items,i)+' 件</strong></li>').join('')+'</ul><h3>最近紀錄</h3>'
   html+=f.record.map(line=>'<p class="ledger"></p>').join('')
  }
  if(tab===2&&GDW.online)html+='<p>線上家族試玩暫不開放製作，請用倉庫捐獻與城建。</p>'
  else if(tab===2){
   html+='<h3>整備工坊 · 今日 '+t.crafts+' / 2</h3>'+button('強化合金 · 100 E ＋ 3 R','craft',-1,t.crafts<2&&s.wallet>=100&&s.wood>=3)
   html+='<h3>今日到訪城市</h3><div class="towns">'+t.visited.map(i=>button(F.cities[i],'area',i,i!==area)).join('')+'</div>'
   if(area!==undefined){
    html+='<p>'+['普通 30 E','進階 60 E','稀有 120 E'].map((x,i)=>button(x,'grade',i,i!==grade)).join('')+'</p><small>消耗當地重複特產 '+[0,3,5][grade]+' 件，從普通開始扣，每種留一件。稀有每日限一次。</small><div class="towns">'
    goods[area].forEach((name,j)=>{const id=area*18+j;if(F.tier(id)===grade)html+=button(itemPic(id)+'<br>'+name,'craft',id,t.crafts<2&&!(grade===2&&t.rare))})
    html+='</div>'
   }else html+='<p>進站後可製作當地特產。</p>'
  }
  if(tab===3){
   const rows=GDW.online?f.weeklyRows:f.weekly.map((score,i)=>({score,name:i?GDW.cfg.friends[i-1].name:'我'}))
   html+='<h3>本週家族貢獻 · '+(GDW.online?'家族成員':'模擬族友')+'</h3><ul class="gdw-list">'+rows.sort((a,b)=>b.score-a.score).map((x,i)=>'<li>'+(i+1)+'　'+x.name+'<strong>'+x.score+' 點</strong></li>').join('')+'</ul><p>10 E 或 1 R 合金各 1 點，強化合金 10 點。特產 N／R／SR／SSR 各 1／3／8／20 點。</p><small>週一重算貢獻，城建與倉庫保留。試玩資料不計入正式週結算。</small>'
  }
  html+='<p class="feedback" role="status"></p>'
  body.innerHTML=html
  body.querySelector('.feedback').textContent=note
  body.querySelectorAll('.ledger').forEach((el,i)=>el.textContent=f.record[i])
  if(!GDW.online)body.querySelector('#role').onchange=e=>act('role',+e.target.value)
  body.querySelectorAll('[data-op]').forEach(b=>b.onclick=()=>{if(b.isConnected)act(b.dataset.op,+b.dataset.n)})
 }
 function act(op,n){
  if(op==='leave')return dialog.close()
  if(op==='land'){dialog.close();return GDWLand.open(GDW.state.family.target)}
  if(op==='theme'){dialog.close();return GDWTheme.open()}
  if(op==='tasks'){dialog.close();return GDW.openTasks()}
  if(op==='tab'){tab=n;dialog.scrollTop=0;return render()}
  if(op==='grade'){grade=n;return render()}
  if(op==='area'){area=n;return render()}
  try{
   GDW.dayCheck();energyTick()
   const prev=GDW.state.family.record[0]
   const done=()=>{const msg=GDW.state.family.record[0];render(prev===msg?'已更新':msg)}
   const r=GDW.familyAct(op,n)
   if(r&&r.then){body.querySelectorAll('button,input,select').forEach(b=>b.disabled=true);r.then(done,err=>render(err.message))}
   else done()
  }catch(err){render(err.message)}
 }
 render()
}