export const POI_LEGEND=[
 ['🗞️','Kiosque'],['🍕','Pizzeria'],['🍽️','Restaurant'],['💎','Bijouterie'],['🛍️','Magasin'],['💊','Pharmacie'],['🏥','Soins'],['🚆','Gare / m2'],['⚓','Bateau'],
 ['❗','Quête'],['🔑','À vendre'],['🏠','Chez toi'],['♦','Casino'],['⚽','Parc sportif'],['🏀','Basket'],['●','Pétanque'],['🚘','Achat auto'],['🔧','Garage tuning'],['🚤','Concession nautique'],['P','Parking'],['✈','Navette aviation'],['🏁','Club automobile'],['♫','Scène, musique ou cabaret'],['ⓘ','Repère de quartier'],['🌷','Jardin public'],['🌿','Halte'],['🏋','Fitness'],
];
export function drawPoi(c,q,x,y,r=7,label=false){
 if(x< -320||y< -320||x>2200||y>2200)return;
 c.save();c.fillStyle=q.col||'#385063';c.strokeStyle='#101219';c.lineWidth=1.5;
 c.beginPath();c.roundRect?c.roundRect(x-r,y-r,r*2,r*2,3):c.rect(x-r,y-r,r*2,r*2);c.fill();c.stroke();
 c.textAlign='center';c.textBaseline='middle';c.fillStyle='#fff';c.font='700 '+Math.ceil(r*1.33)+'px system-ui';c.fillText(q.t,x,y+.5);
 if(label){c.font='600 11px system-ui';c.lineWidth=3;c.strokeText(q.name,x,y+r+9);c.fillText(q.name,x,y+r+9);}
 c.restore();
}
export function pickPoi(list,x,z,r){
 let found=null;
 for(const q of list){const d=Math.hypot(q.x-x,q.z-z);if(d<r){found=q;r=d;}}
 return found;
}
export function mainPoi(rooms,venues,quests,givers,places){
 const arr=[...venues,...quests,...givers.map(q=>({x:q.x,z:q.z,t:'❗',name:'Quête de quartier',col:'#a66b1b'}))];
 for(const R of rooms){
  if(R.zone!=='lausanne'||arr.some(q=>q.id===R.id))continue;
  const t=R.poi || (R.id==='bij_lausanne'?'💎':R.id==='pharma'?'💊':/shop|snack|boulanger|market|coiff|épicerie/i.test(R.id+' '+R.name)?'🛍️':null);
  if(t)arr.push({id:R.id,x:R.x,z:R.z,t,name:R.name,col:t==='💎'?'#27748d':t==='🚘'?'#186182':t==='🔧'?'#825018':'#4c6275'});
 }
 if(places)arr.push(places);
 return arr;
}
