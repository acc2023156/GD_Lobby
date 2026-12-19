// 每次進站先領R 合金，再判斷是否遇見當地傳說。delta 為 Demo E 能量。
const cityRules={chance:0.2,arrive:'進站',legend:'都市傳說',continue:'繼續旅程',leave:'離站',discover:'揭開都市傳說'}
const cityCards={
 '龍虎港':[
  {tile:0,title:'漁市第一拍',description:'漁船剛靠岸！幫忙卸下鮪魚，魚販送你一疊合金板。',wood:1},
  {tile:10,title:'霧中的幽靈船',description:'無人掌舵的帆船穿過防波堤，浪花把古錢沖上了岸。',delta:15}],
 '古天都':[
  {tile:1,title:'古廟迎香',description:'跟著鑼鼓穿過老街，廟公把搭戲臺剩下的合金送給你。',wood:1},
  {tile:11,title:'白狐帶路',description:'跟著青色狐火繞過石燈籠，竟找到失落的香客錢袋，物主送來謝禮。',delta:12}],
 '科巨城':[
  {tile:2,title:'晶片小工廠',description:'小機器人演示自動回收，把展場廢料提煉成合金。',wood:1},
  {tile:8,title:'迷路的小灰人',description:'你幫小灰人把星圖轉正，牠開心地留下能量晶體。',delta:18}],
 '天龍國':[
  {tile:3,title:'皇城放天燈',description:'金殿上空亮起萬千燈火，工匠送你做燈架的合金支架。',wood:1},
  {tile:6,title:'目擊飛碟',description:'天燈全往東飄，只有一道綠光逆風而行！觀測站買下你的照片。',delta:20}],
 '東蘭鎮':[
  {tile:4,title:'夜市開張',description:'幫珍奶攤推車進夜市，老闆送你一捆備用合金。',wood:1},
  {tile:7,title:'巨鉗獸襲城',description:'巨鉗獸夾斷了夜市旁的石橋！小龍搭接駁船繞路回站。',delta:-10}],
 '高山市':[
  {tile:5,title:'櫻花林鐵',description:'穿過粉紅花海，林場站長把山中發現的 R 合金裝上車。',wood:1},
  {tile:9,title:'飛碟降落農場',description:'乳牛對著麥田哞哞叫，飛碟剛飛走！幫農夫修好圍欄，領到謝禮。',delta:14}]
}
async function visitCity(city,left){
 const [local,myth]=cityCards[city],cfg=cityRules
 const extra=Math.random()<cfg.chance
 const action=left?cfg.continue:cfg.leave
 const signed=n=>n>0?'+'+n:String(n)
 await dealCard(local,city+' · '+cfg.arrive,eventConfig.unit+' '+signed(local.wood),extra?cfg.discover:action,['逛逛'+city+'街區',()=>GDWLand.open(Family.cities.indexOf(city))])
 if(extra){
  const first=album.collect(city)
  const amount=Math.max(-Math.max(0,wallet),myth.delta)
  await dealCard({...myth,legend:true},city+' · '+(first?albumText.first:cfg.legend),eventConfig.coin+' '+signed(amount),action)
  wallet+=amount
 }
 return local.wood
}