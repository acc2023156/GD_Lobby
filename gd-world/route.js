function drawRoute(svg,pts,realm){
 const colors=['#007bad','#22814b','#087c92','#7141cd','#1465af']
 const lights=['#63ecff','#a1f865','#53ffea','#ec99ff','#62d9ff']
 const icons=[
 'M-2-5H-9V-8H-2V-10A4 4 0 1 1 2-10V-8H9V-5H2V8Q8 8 10 2L7 2L13-3V5L12 4Q9 12 0 14Q-10 11-12 4L-13 5V-3L-7 2H-10Q-8 8-2 8Z',
 'M0-14L-9-3H-5L-12 5H-7L-13 10H-2V14H2V10H13L7 5H12L5-3H9Z',
 'M-12 0Q-4-10 7-3L13-8V8L7 3Q-4 10-12 0ZM-6-1a1.6 1.6 0 1 0 3.2 0a1.6 1.6 0 1 0-3.2 0',
 'M0-14L4-5L14-4L6 3L9 13L0 7L-9 13L-6 3L-14-4L-4-5Z',
 'M-12 0Q-4-10 7-3L13-8V8L7 3Q-4 10-12 0ZM-6-1a1.6 1.6 0 1 0 3.2 0a1.6 1.6 0 1 0-3.2 0'
 ]
 const route=pts.join(' ')
 const layers=realm===1?[[24,'#422818'],[33,'#422818','9 6'],[30,'#be7841','6 9'],[22,'#392221'],[19,'#fff2c6'],[13,'#653a28'],[10,'#a86435','6 9']]:
 [[16,'#102749aa'],[12,lights[realm]],[9,colors[realm]],[4,'#fffbe2','8 9']]
 let art='<defs><linearGradient id="gem" x2="0" y2="1"><stop stop-color="'+lights[realm]+'"/><stop offset=".65" stop-color="'+colors[realm]+'"/><stop offset="1" stop-color="#152e58"/></linearGradient></defs>'
 for(const [width,color,dash] of layers)art+='<polyline points="'+route+'" stroke="'+color+'" stroke-width="'+width+'" stroke-linejoin="round" stroke-dasharray="'+(dash||'none')+'" fill="none"/>'
 pts.forEach(([x,y],i)=>{
  const end=i===pts.length-1
  art+='<g transform="translate('+x+' '+y+')"><circle cy="4" r="22" fill="#162039" stroke="#192444" stroke-width="2"/><circle r="22" fill="#ffcf57" stroke="#693822" stroke-width="2"/><circle r="18.5" fill="'+(end?'#ff9824':'url(#gem)')+'" stroke="#fff6cd" stroke-width="2"/><path d="M-12-10Q0-20 12-10" stroke="#fff9" stroke-width="2" fill="none"/>'
  if(!end)art+='<path d="'+icons[realm]+'" fill="#fffde5" fill-rule="evenodd"/>'
  art+='</g>'
 })
 svg.innerHTML=art
}