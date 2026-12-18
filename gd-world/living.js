const power={start:100,step:10,charge:60}
function recharge(resume){
 const d=document.createElement('dialog')
 d.innerHTML='<h2>E 能量不足</h2><p></p><button></button>'
 d.querySelector('p').textContent='每格消耗 '+power.step+' E，補充後繼續剩餘步數。'
 d.querySelector('button').textContent='試玩補充 +'+power.charge+' E'
 d.oncancel=e=>e.preventDefault()
 d.querySelector('button').onclick=()=>{wallet+=power.charge;d.close();d.remove();resume()}
 document.body.append(d);d.showModal()
}
function livingMap(board,pawn){
 function add(type,x,y,w,delay=0){
  const el=document.createElement('ins')
  el.className=type
  el.style.cssText='left:'+x+'%;top:'+y+'%;width:'+w+'px;animation-delay:-'+delay+'s'
  board.append(el)
  return el
 }
 for(const [x,y,d] of [[40,42,2],[56,50,10],[80,82,4],[15,83,9]])add('sail',x,y,54,d)
 for(const [x,y,d] of [[32,34,1],[70,40,2],[34,65,0],[60,61,3],[26,74,2],[73,74,1],[35,24,3],[65,26,0]])add('palm',x,y,86,d)
 for(const [y,d] of [[7,8],[32,29],[54,24],[72,39],[89,23]])add('mist',0,y,310,d).style.backgroundPosition=d%2?'100% 0':'0 0'
 for(const [y,d] of [[38,9],[56,16],[78,4],[19,23]]){
  const flock=add('flock',0,y,110,d)
  flock.innerHTML='<em></em><em></em><em></em>'
 }
 for(let i=0;i<5;i++){
  const puff=document.createElement('ins')
  puff.className='steam';puff.style.animationDelay=-i*.4+'s'
  pawn.append(puff)
 }
}