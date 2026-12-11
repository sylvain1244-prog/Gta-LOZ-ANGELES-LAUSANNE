import * as THREE from 'three';
import {prepareMobiverse} from './mobiverse.js';
import {HOME_ARRANGEMENTS} from './home-arrangements.js';
import {BOUNDS,DIMS} from './home-furniture-bounds.js';

const look=(color,roughness=.84)=>new THREE.MeshStandardMaterial({color,roughness});
const plank=(g,mat,w,h,d,x,y,z)=>{
 const m=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),mat);
 m.position.set(x,y+h/2,z);g.add(m);return m;
};
function fallback(root,role,x,y,z,a,dim,p){
 const g=new THREE.Group();g.position.set(x,y,z);g.rotation.y=a;root.add(g);
 const [w,h,d]=dim, frame=look(p.wood), soft=look(p.fabric), trim=look(p.metal,.48);
 if(role==='sofa'||role==='chair'){
  plank(g,frame,w*.91,.13,d*.89,0,.07,0);
  plank(g,soft,w*.98,.26,d*.88,0,.2,0);
  plank(g,soft,w*.98,Math.min(.67,h-.22),d*.22,0,.33,-d*.37);
  for(const s of [-1,1])plank(g,soft,w*.12,.28,d*.75,s*w*.44,.28,0);
 }else if(role==='lamp'){
  const foot=Math.min(.22,w*.66);
  plank(g,trim,foot,.026,foot,0,0,0);
  plank(g,trim,.036,h*.72,.036,0,.026,0);
  plank(g,look(p.cream),w*.88,h*.24,d*.80,0,h*.73,0);
 }else{
  plank(g,role==='table'?trim:frame,w,.055,d,0,h-.055,0);
  for(const s of [-1,1])for(const t of [-1,1])
   plank(g,frame,.055,h-.05,.055,s*w*.36,0,t*d*.30);
 }
 return g;
}
export function decorateVisitHome(R,city,palette){
 const v=HOME_ARRANGEMENTS[city];if(!v)return;
 const [rugColor,edgeColor,accentColor]=v.colors;
 const [x,z,w,d]=v.rug;
 const fabric=look(rugColor), trim=look(edgeColor), inset=look(accentColor);
 plank(R.g,fabric,w,.006,d,x,.004,z);
 for(const q of [-1,1]){
  plank(R.g,trim,w-.20,.004,.035,x,.011,z+q*(d-.21)/2);
  plank(R.g,trim,.035,.004,d-.20,x+q*(w-.21)/2,.011,z);
 }
 if(v.style==='palace'){
  for(const q of [-1,1])for(const y of [.46,2.35])plank(R.g,trim,1.38,.022,.05,2.20*q,y,-4.965);
 }else if(v.style==='nacre'){
  // Un soubassement clair au bord du lac, derrière la baie.
  for(const q of [-1,1])plank(R.g,look(0xd8cfbb),6.75,.19,.032,4.37*q,.13,4.795);
 }else if(v.style==='velvet'){
  for(const q of [-1,1]){
   plank(R.g,inset,1.08,2.32,.03,q*2.08,.14,-4.965);
   plank(R.g,trim,1.08,.031,.041,q*2.08,2.455,-4.954);
  }
 }else{
  // Huit lames de noyer à mi-hauteur, sans toucher au tracé des murs.
  const timber=look(palette.wood);
  for(let i=0;i<8;i++)plank(R.g,timber,.083,1.38,.039,-.92+i*.25,.37,-4.955);
 }
 v.pieces.forEach(([id,role,x,z,a,h=0],i)=>{
  const [hw,,hd]=BOUNDS[city][i], old=fallback(R.g,role,x,h,z,a,DIMS[id],palette);
  prepareMobiverse(R,id,x,h,z,a,{old:[old],foot:h>0?null:[hw,hd]});
 });
}
