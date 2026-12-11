// Plans et modèles Möbiverse d’origine : Leïla & Charlie — Têtard Studio.
import {Box3, Group, AmbientLight, HemisphereLight, PointLight, Mesh, MeshStandardMaterial, BoxGeometry, BackSide} from 'three';
const directory=new URL('../assets/mobiverse/',import.meta.url);
const roomKeys={kiosk_lausanne:'kiosk',store_cff_news:'kiosk',pizza_bourg:'pizza',velours:'velvet',casino_montreux:'palace',notaire:'concrete',maison_nacre_montreux:'nacre',store_vevey_news:'kiosk',store_ouchy_news:'kiosk',store_montreux_news:'kiosk',store_villeneuve_news:'kiosk'};
export const studioKey=id=>roomKeys[id]??null;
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
 return loadStudio(await response.json(),{stop});
}
