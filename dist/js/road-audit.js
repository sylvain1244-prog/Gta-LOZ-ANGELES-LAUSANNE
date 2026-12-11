// Déduplication du rendu seulement : les identifiants et chemins des missions restent intacts.
const vertex=([x,z])=>Math.round(x*100)+','+Math.round(z*100);
export function segmentKeys(roads,category=r=>r.car?'car':'path'){
 const seen=new Set(),out=[];let duplicate=0,degenerate=0,edges=0;
 for(const r of roads){
   if(!r.p||r.p.length<2)continue;
   const band=category(r)+':'+Math.round((r.w||0)*10)+':'+(r.bridge?.name||'base');
   let run=[];
   const flush=()=>{if(run.length>=2)out.push(run.length===r.p.length?r:{...r,p:run});run=[];};
   for(let i=1;i<r.p.length;i++){
      const p=r.p[i-1],q=r.p[i],a=vertex(p),b=vertex(q);
      if(a===b){degenerate++;continue;}
      const key=band+(a<b?a+'|'+b:b+'|'+a);
      if(seen.has(key)){duplicate++;flush();continue;}
      seen.add(key);edges++;
      if(!run.length)run.push(p);
      run.push(q);
   }
   flush();
 }
 return {roads:out,duplicate,degenerate,edges};
}
export function tidyStairRoads(roads){
 const seen=new Set(),out=[];
 for(const r of roads){
  const p=(r.p||[]).map(vertex).join(';'),q=(r.p||[]).slice().reverse().map(vertex).join(';'),key=(p<q?p:q)+':'+(r.w||0);
  if(seen.has(key))continue;seen.add(key);out.push(r);
 }return out;
}
export function curbY(base,samples,offset,height,terrain){
 // Near the asphalt, the curb uses the same height as the carriageway.
 // At the outer edge it blends back into the existing ground profile.
 const dist=Math.min(1,Math.max(0,(offset-.2)/1.9));
 const edge=Math.min(1,Math.max(0,offset/.72));
 const near=base+(Math.min(base+.35,Math.max(base-.12,samples))-base)*edge;
 return near+(terrain-near)*dist+height;
}
