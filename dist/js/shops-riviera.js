import {THREE} from './core.js';
import {addInteriorDef,addInterior,INT,IH} from './interiors.js';
import {S,addMoney} from './game.js';
import {dressShop,SHOP_STYLES} from './shop-fitout.js';
export const SHOPS={
 cff:[['news','Presse de la Gare','place_gare']],
 ouchy:[['bread','Le Fournil des Platanes',[-92,-91]],['cake','Une Rose au Sucre',[-70,-90]],['news','Kiosque de la Jetée',[115,-80]]],
 villeneuve:[['bread','Fournil du Bourg','grand_rue'],['cake','Saveurs de la Grand-Rue','hotel_de_ville'],['news','Les Nouvelles du Port','gare']],
 montreux:[['bread','Le Pain des Arcades','grand_rue'],['cake','Pâtisserie des Rives','marche'],['news','Gazette du Débarcadère','debarcadere']],
 vevey:[['bread','Fournil de la Place','grand_place'],['cake','Douceurs de la Veveyse','rue_du_lac'],['news','Le Kiosque du Marché','gare']],
};
const kinds={bread:['Pain au levain',8,30,8,'🥖'],cake:['Pâtisserie du jour',12,17,22,'🍰'],news:['Gazette du quai',3,0,0,'🗞️']};
export function treatShop(state,row,write,charge){
 const [_,cost,sp,hp]=row;if(state.money<cost)return 'funds';
 const old=[state.money,state.stamina,state.hp,state.ledger.length];
 charge(-cost);state.stamina=Math.min(100,state.stamina+sp);state.hp=Math.min(100,state.hp+hp);
 if(write())return 'ok';
 [state.money,state.stamina,state.hp]=old;state.ledger.length=old[3];return 'failed';
}
const poly=(p,x,z)=>{let inside=false;for(let i=0,j=p.length-1;i<p.length;j=i++){const[a,b]=p[i],[c,d]=p[j];if((b>z)!==(d>z)&&x<(c-a)*(z-b)/(d-b)+a)inside=!inside;}return inside;};
export function shopDoor(sc,anchor,occupied,claimed=[]){
 const P=sc.solids;
 const free=(x,z)=>sc.hAt(x,z)>.26&&!P.some(b=>b.poly?x>=b.bb[0]&&x<=b.bb[1]&&z>=b.bb[2]&&z<=b.bb[3]&&poly(b.poly,x,z):b.r?Math.hypot(x-b.x,z-b.z)<b.r+.34:Math.abs(x-b.x)<b.hw+.34&&Math.abs(z-b.z)<b.hd+.34);
 const nodes=sc.map?.graph.N||[],candidates=[];
 const pavement=(x,z)=>{
  let best=25;
  for(const n of nodes){const d=Math.hypot(n.x-x,n.z-z);if(d>=best||!n.adj.length)continue;
   if([.2,.4,.6,.8,1].every(t=>free(x+(n.x-x)*t,z+(n.z-z)*t)))best=d;
  }return best;
 };
 for(const b of P){
  if(claimed.includes(b))continue;
  let F=b.poly;
  if(!F&&sc.id==='ouchy'&&b.hw>3&&b.hd>2&&b.top-sc.Y>4&&b.z<-80)F=[[b.x-b.hw,b.z-b.hd],[b.x+b.hw,b.z-b.hd],[b.x+b.hw,b.z+b.hd],[b.x-b.hw,b.z+b.hd]];
  if(!F)continue;
  for(let i=0,j=F.length-1;i<F.length;j=i++){
   const[a,c]=F[j],[d,e]=F[i],l=Math.hypot(d-a,e-c);
   if(l<3.9)continue;
   const wx=(a+d)*.5,wz=(c+e)*.5;const da=Math.hypot(wx-anchor[0],wz-anchor[1]);if(da>112)continue;
   let nx=(e-c)/l,nz=-(d-a)/l;if(poly(F,wx+nx*.26,wz+nz*.26)){nx=-nx;nz=-nz;}
   const x=wx+nx*1.02,z=wz+nz*1.02;
   if(occupied.some(o=>Math.hypot(o.x-x,o.z-z)<7.5))continue;
   if(![0,.6,1.25,2.10].every(d=>free(x+nx*d,z+nz*d)))continue;
   const y=sc.floor(x,z);if(!Number.isFinite(y)||Math.abs(sc.floor(x+nx*2.1,z+nz*2.1)-y)>.95)continue;
   candidates.push({x,z,y,wx,wz,nx,nz,b,da:da-l*.025});
  }
 }
 const options=candidates.sort((a,b)=>a.da-b.da).slice(0,48).map(o=>({...o,rd:pavement(o.x,o.z)})).filter(o=>o.rd<25);
 return options.sort((a,b)=>a.da+a.rd*1.45-b.da-b.rd*1.45)[0]||null;
}
export function attachRivieraShops(sc,A,landmarks={}){
 const defs=SHOPS[sc.id];if(!defs||!sc.map||sc.localStores)return;
 sc.localStores=[];const claimed=[];
 for(const [i,[kind,name,w]] of defs.entries()){
   const anchor=Array.isArray(w)?w:landmarks[w]; if(!anchor)continue;
   const occupied=[...sc.localStores,...INT.list.filter(i=>Math.abs(i.y-sc.Y)<160)];
   const d=shopDoor(sc,anchor,occupied,claimed);if(!d)continue;claimed.push(d.b);
   const id='store_'+sc.id+'_'+kind,row=kinds[kind],theme=SHOP_STYLES[kind];
   const read=()=>A.say([{who:name,txt:'Édition du jour : la balade est indiquée dans Carte → Balade locale. Les commerces ouverts ont un pictogramme sur la carte.'}]);
   addInteriorDef({id,name,zone:sc.id,recall:true,hw:4.8,hd:5.0,H:3.3,wall:theme.wall,floor:0x818175,ceil:0xeae1cd,
    build(R){dressShop(THREE,IH,R,kind);R.acts=[
     {at:[0,-.70],txt:kind==='news'?'Consulter la gazette':row[0]+' · '+row[1]+' CHF',run:()=>{
       if(kind==='news'){read();return;}
       A.say([{who:name,txt:'Commander '+row[0].toLowerCase()+' ?',choices:[
        {txt:'Confirmer · '+row[1]+' CHF',fn:()=>{const r=treatShop(S,row,A.commitPosition,v=>addMoney(v,name));A.toast({ok:row[0]+' servi. Bonne dégustation !',funds:'Pas assez de CHF.',failed:'Sauvegarde indisponible : achat annulé.'}[r],r!=='ok');}}, {txt:'Annuler',fn:()=>{}}]}]);
     }},
     {at:[-2.75,1.35],txt:'Lire la vitrine',run:()=>({bread:'La prochaine fournée refroidit sur la grille.',cake:'Une sélection de tartelettes et d’entremets maison.',news:'Les cartes du lac sont en libre consultation.'}[kind])}
    ];}}
   );
   const R=addInterior(id,d);if(!R)continue;
   sc.g.add(R.out);sc.localStores.push(R);
   sc.map.icons.push({id,x:d.x,z:d.z,t:kind==='news'?'🗞️':'🛍️',col:i===1?'#a75a70':'#597a64',name,big:true});
 }
}
