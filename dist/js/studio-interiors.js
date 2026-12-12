// Plans et modèles Möbiverse d’origine : Leïla & Charlie — Têtard Studio.
import {Box3, Group, AmbientLight, HemisphereLight, PointLight, Mesh, MeshStandardMaterial, BoxGeometry, BackSide, SphereGeometry, CylinderGeometry, CircleGeometry, MeshBasicMaterial} from 'three';
const directory=new URL('../assets/mobiverse/',import.meta.url);
const roomKeys={kiosk_lausanne:'kiosk',store_cff_news:'kiosk',pizza_bourg:'pizza',velours:'velvet',casino_montreux:'palace',notaire:'concrete',maison_nacre_montreux:'nacre',store_vevey_news:'kiosk',store_ouchy_news:'kiosk',store_montreux_news:'kiosk',store_villeneuve_news:'kiosk'};
export const studioKey=id=>roomKeys[id]??null;
let reserveTip=null; export function setStudioTip(fn){reserveTip=fn;} // v61 : interiors.js branche addMoney
export function releaseStudio(scene){
  if(!scene)return;
  const geometry=new Set(),materials=new Set(),textures=new Set();
  scene.traverse(n=>{
    if(n.geometry)geometry.add(n.geometry);
    if(n.material)for(const m of [].concat(n.material))materials.add(m);
  });
  for(const m of materials){for(const v of Object.values(m))if(v?.isTexture)textures.add(v);m.dispose();}
  for(const g of geometry)g.dispose();for(const t of textures)t.dispose();
}
export async function loadStudio(plan,{model,stop=()=>false,refine}={}){
  // Comme les visionneuses Möbiverse : murs du mode fermé (murs_avant) affichés avec le reste du plan.
  const group=new Group(), loaded=new Map(), objects=[...plan.objets,...(plan.murs_avant??[])].filter(o=>!o.optional);
  const names=[...new Set(objects.map(o=>o.id))];
  let index=0, failure;
  const disposeUnattached=()=>{const all=new Group();for(const k of loaded.values())all.add(k);releaseStudio(all);};
  const fetcher=model??(new (await import('three/addons/loaders/GLTFLoader.js')).GLTFLoader());
  const fetchModel=typeof fetcher==='function'?fetcher:id=>fetcher.loadAsync(new URL(id+'.glb',directory).href).then(r=>r.scene);
  try{
    await Promise.all(Array.from({length:Math.min(3,names.length)},async()=>{
      while(!failure&&!stop()&&index<names.length){
        const id=names[index++];
        try{loaded.set(id,await fetchModel(id));}catch(e){failure=e;}
      }
    }));
    if(failure)throw failure;
    if(stop())throw new Error('Visite annulée');
    const solids=[], baked=plan.gameCollision??null, bb=new Box3();const visibleLights=[], positions={};
    for(const o of objects){
      const mount=new Group();mount.name=o.id;mount.position.fromArray(o.pos);(positions[o.id]??=[]).push([o.pos[0],o.pos[2]]);
      mount.rotation.set(...(o.rot??[0,0,0]),'YXZ'); // ordre de rotation des visionneuses (coussins inclinés)
      mount.add(loaded.get(o.id).clone(true));mount.updateMatrixWorld(true);
      group.add(mount);bb.expandByObject(mount);
      // Les petites décorations et les tapis ne bloquent pas le passage.
      if(!baked&&(o.pos[1]??0)<.4&&!/sol_|tapis_|marquage_|cadres_|neon_|coussin_|plafond_|suspension_|lustre_/.test(o.id)){
        const walkableArch=/arche_|devanture_/.test(o.id);
        mount.traverse(m=>{
          if(!m.isMesh)return;
          if(!m.geometry.boundingBox)m.geometry.computeBoundingBox();
          const b=m.geometry.boundingBox?.clone().applyMatrix4(m.matrixWorld);
          if(!b||b.max.y<.15||b.min.y>1.27||b.max.x-b.min.x<.025||b.max.z-b.min.z<.025)return;
          if(walkableArch&&b.min.y>.3)return;
          const area=(b.max.x-b.min.x)*(b.max.z-b.min.z);
          if(refine&&area>2.3&&Math.min(b.max.x-b.min.x,b.max.z-b.min.z)>.86){solids.push(...refine(m,b));return;}
          solids.push([b.min.x-.09,b.max.x+.09,b.min.z-.09,b.max.z+.09]);
        });
      }
      mount.traverse(n=>{if(n.isLight){n.castShadow=false;visibleLights.push(n);}});
    }
    if(bb.isEmpty())throw new Error('Plan sans géométrie');
    // Collisions du mobilier fournies par le plan (gameCollision) : elles bloquent le joueur sans déplacer les meubles.
    if(baked){
      // Les portes intérieures du plan (cuisine, office, salon privé, toilettes…) restent passables : on ouvre leur largeur dans les murs.
      const {w:pw,d:pd}=plan.piece, doors=[];
      for(const m of group.children)if(/porte/.test(m.name)&&Math.abs(m.position.x)<pw/2-.15&&Math.abs(m.position.z)<pd/2-.15){
        const b=new Box3().setFromObject(m);if(!b.isEmpty())doors.push(b);
      }
      const cut=(s,b)=>{
        const [a,c,e,f]=s;if(c<=b.min.x||a>=b.max.x||f<=b.min.z||e>=b.max.z)return [s];
        const alongX=b.max.x-b.min.x>=b.max.z-b.min.z, lo=(alongX?b.min.x:b.min.z)+.04, hi=(alongX?b.max.x:b.max.z)-.04, out=[];
        if(alongX){if(a<lo)out.push([a,lo,e,f]);if(c>hi)out.push([hi,c,e,f]);}
        else{if(e<lo)out.push([a,c,e,lo]);if(f>hi)out.push([a,c,hi,f]);}
        return out;
      };
      let boxes=baked.map(b=>b.slice(0,4));
      for(const b of doors)boxes=boxes.flatMap(s=>cut(s,b));
      solids.push(...boxes);
    }
    // Le plan règle les limites de la salle. Seuls des supports neutres sont ajoutés pour le jeu.
    const {w,d,h}=plan.piece;
    const hw=Math.max(w/2+.16,Math.abs(bb.min.x)+.16,bb.max.x+.16);
    const hd=Math.max(d/2+.16,Math.abs(bb.min.z)+.16,bb.max.z+.16);
    const H=Math.max(h+.07,bb.max.y+.08);
    const frame=new Mesh(new BoxGeometry(hw*2,H+.07,hd*2),new MeshStandardMaterial({color:0x383234,side:BackSide,roughness:.95}));
    frame.position.y=H/2-.035;group.add(frame);
    if(!baked&&hd>d/2+.5&&objects.some(o=>o.id==="sol_tomettes_3x2m")){
      solids.push([.32+1.46,hw,d/2-.1,hd+.1],[-hw,-1.23,-hd-.1,-d/2+.02],[1.83,hw,-hd-.1,-d/2+.02]);
    }
    // La lumière ambiante d’inspection reste légère ; les modèles conservent matériaux et émissifs.
    if(plan.lumieres_presentation){
      // Maison Nacre : toutes les lumières de la visionneuse, réglées comme elle (portée infinie, atténuation 2), avec son ciel d'appoint.
      group.add(new HemisphereLight('#fff1dc','#5a5048',.7));
      for(const [x,y,z,c,power] of plan.lumieres_presentation){const L=new PointLight(c,power,0,2);L.position.set(x,y,z);group.add(L);}
    }else{
      group.add(new AmbientLight(0xffeee1,1.05));
      const L=new PointLight('#ffe5c9',4,9,1.6);L.position.set(0,h-.15,0);group.add(L);
    }
    for(const n of visibleLights.slice(8))n.visible=false;
    const free=(x,z)=>Math.abs(x)<hw-.35&&Math.abs(z)<hd-.35&&!solids.some(([a,b,c,d])=>x>a-.16&&x<b+.16&&z>c-.16&&z<d+.16);
    let spawn=null;
    const centre=d/2-1.07;
    for(let ring=0;ring<16&&!spawn;ring++)for(let x=-ring;x<=ring&&!spawn;x++)for(let z=-ring;z<=ring;z++){
      if(Math.max(Math.abs(x),Math.abs(z))!==ring)continue;
      if(free(x*.26,centre+z*.26)){spawn=[x*.26,centre+z*.26];break;}
    }
    if(!spawn)throw new Error('Aucun dégagement depuis la porte');
    // Points d'interaction limités au sol accessible depuis l'entrée.
    const step=.27,nx=Math.ceil(hw*2/step)+3,nz=Math.ceil(hd*2/step)+3;
    const ix=Math.ceil(hw/step)+1,iz=Math.ceil(hd/step)+1;
    const start=[Math.round(spawn[0]/step)+ix,Math.round(spawn[1]/step)+iz];
    const queue=[];for(let dx=-1;dx<=1;dx++)for(let dz=-1;dz<=1;dz++)queue.push([start[0]+dx,start[1]+dz]);const seen=new Set();const walk=[];
    for(let qi=0;qi<queue.length;qi++){
      const [i,j]=queue[qi],tag=j*nx+i;
      if(i<0||i>=nx||j<0||j>=nz||seen.has(tag))continue;seen.add(tag);
      const x=(i-ix)*step,z=(j-iz)*step;
      if(!free(x,z))continue;
      walk.push([x,z]);
      queue.push([i-1,j],[i+1,j],[i,j-1],[i,j+1]);
    }
    const nearest=(target,used=[])=>{
      let best=null,score=Infinity;
      for(const [x,z] of walk){
        if(Math.abs(x)<1.55&&z>d/2-2.24||used.some(([a,b])=>Math.hypot(a-x,b-z)<1.3))continue;
        const dd=(x-target[0])**2+(z-target[1])**2;
        if(dd<score){best=[x,z];score=dd;}
      }
      return best;
    };
    return {group,solids,hw,hd,H,spawn,front:d/2,positions,nearest,walkable:walk.length,objects:objects.length};
  }catch(e){releaseStudio(group);disposeUnattached();throw e;}
}
// Les boutons gardent les dialogues/prix du jeu mais sont déplacés vers les meubles du plan.
const interactionTargets={
 pizza:[[.3,-3.6],[2.85,-1.1]],
 kiosk:[[1.1,2.0],[-2.65,.9]],
 palace:[[-2.1,-1.3],[.26,1.65],[2.56,1.2],[3.7,-.6],[-2.2,2.55]],
 velvet:[[3.1,1.3],[3.25,2.8],[-3.1,-1.8],[-3.45,1.7],[1.45,2.75],[0,-1.05]],
 concrete:[[.2,-.95]],
 nacre:[[.35,6.0],[4.3,-1.1],[6.45,-3.85]],
};
export function studioActions(R, g, key){
 const list=[...(R.acts??[])];
 if(R.actAt&&R.act)list.push({...R.act,at:R.actAt});
 // v61 (cahier, section 5) : la porte de réserve du kiosque devient utile (un coup de main, une fois par heure de jeu)
 if(key==='kiosk')list.push({at:[3.31,-4.3],txt:'Réserve · aider à ranger les cartons',run:()=>{
  const h=Math.floor(Date.now()/36e5);R.reserveT??=-1;
  if(R.reserveT===h)return 'Le gérant : « Tout est rangé pour l’instant, merci ! Repasse plus tard. »';
  R.reserveT=h;try{reserveTip&&reserveTip(25);}catch{}return 'Tu ranges les cartons de canettes et les piles de journaux. Le gérant te glisse 25 CHF.';}});
 const targets=interactionTargets[key]??[],used=[];
 return list.flatMap((a,i)=>{
  const at=g.nearest(targets[i]??a.at??g.spawn,used);
  if(!at)return [];
  used.push(at);
  return [{...a,at,run:()=>a.run(R)}];
 });
}
export async function fetchStudio(key,stop){
 const response=await fetch(new URL('plans/'+key+'.json',directory));
 if(!response.ok)throw new Error('Plan indisponible');
 const g=await loadStudio(await response.json(),{stop});
 if(key==='pizza')try{pizzaKitchen(g.group);}catch(e){console.warn('cuisine Pizza Bourg',e);}
 return g;
}
// v61 (cahier, section 5) : le plan de Têtard Studio garde derrière l'arche un petit coin carrelé (3 × 2 m) laissé vide.
// On y ajoute une cuisine visible depuis la salle : four à bois, plan de travail, étagère. Rien du plan d'origine n'est déplacé ni retiré.
function pizzaKitchen(group){
 const k=new Group();k.name='v61 · cuisine Pizza Bourg (ajout)';group.add(k);
 const M=(c,o={})=>new MeshStandardMaterial({color:c,roughness:o.r??.8,metalness:o.m??0,emissive:o.e??0,emissiveIntensity:o.ei??0});
 const add=(geo,mat,x,y,z,ry=0)=>{const m=new Mesh(geo,mat);m.position.set(x,y,z);m.rotation.y=ry;k.add(m);return m;};
 const brick=M(0xa4553a),stone=M(0xd9cdb8,{r:.9}),steel=M(0xb9bec4,{r:.35,m:.8}),wood=M(0x8a5a32);
 // four à bois : socle, coupole, bouche rougeoyante, conduit
 add(new BoxGeometry(1.5,.9,1.15),stone,.3,.45,-5.95);
 const dome=add(new SphereGeometry(.72,24,12,0,Math.PI*2,0,Math.PI/2),brick,.3,.9,-5.95);dome.scale.set(1,.78,.86);
 add(new BoxGeometry(.62,.42,.12),M(0x1a0f0a),.3,1.12,-5.44);
 add(new CircleGeometry(.24,18,0,Math.PI),new MeshBasicMaterial({color:0xff8a2a,toneMapped:false}),.3,.95,-5.375);
 add(new CylinderGeometry(.11,.13,1.2,12),brick,.3,1.85,-6.2);
 const fire=new PointLight(0xff9a40,2.2,4.5,1.6);fire.position.set(.3,1.0,-5.2);k.add(fire);
 fire.userData.flicker=true;
 // plan de travail inox et billots, pâte et ingrédients
 add(new BoxGeometry(.6,.88,1.3),steel,-.85,.44,-5.6);add(new BoxGeometry(.66,.05,1.36),wood,-.85,.905,-5.6);
 [[0xf2e4c8,-5.95],[0xc8382a,-5.6],[0x5a9a3a,-5.3]].forEach(([c,z])=>add(new CylinderGeometry(.09,.09,.08,14),M(c),-.85,.97,z));
 // étagère murale avec bocaux
 add(new BoxGeometry(.25,.04,1.1),wood,1.62,1.55,-5.6);
 for(let i=0;i<5;i++)add(new CylinderGeometry(.05,.05,.16,10),M([0xe8d8a8,0xb04a2a,0x6a8a3a,0xd8c070,0x8a3a2a][i],{r:.4}),1.62,1.65,-6.05+i*.22);
}
