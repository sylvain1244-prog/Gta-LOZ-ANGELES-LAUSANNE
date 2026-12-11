// Real street anchors in the game's swissTLM3D reference frame (MN95).
// The gym entrance is deliberately condensed beside the Fnac for this adaptation.
export const FLON_REFERENCES44={
 fnac:{at:[-235.75,20.28],address:'Rue de Genève 6'},
 gym:{at:[-279.56,-5.08],address:'Rue de Genève 8'},
 decathlon:{at:[-280.38,-40.30],address:'Place Bel-Air 1'}
};
export function planFlonCommerces44({foot,floor,solid,rooms}){
 const walk=(x,z)=>!solid(x,z,floor(x,z)+.77);
 const options=(ref,r)=>foot.flatMap(f=>f.p.flatMap(([x,z],i)=>{
   const [ax,az]=f.p[(i+1)%f.p.length],l=Math.hypot(ax-x,az-z);
   if(l<5.7||(!f.bb||f.bb[1]<ref[0]-r||f.bb[0]>ref[0]+r||f.bb[3]<ref[1]-r||f.bb[2]>ref[1]+r))return [];
   const ux=(ax-x)/l,uz=(az-z)/l,out=[];
   for(let s=2.85;s<=l-2.85;s+=.85){
    const wx=x+ux*s,wz=z+uz*s,y0=floor(wx,wz),score=Math.hypot(wx-ref[0],wz-ref[1]);
    if(score>r||y0+3.6>=f.top)continue;
    for(const side of [-1,1]){
     const nx=-uz*side,nz=ux*side,doorX=wx+1.15*nx,doorZ=wz+1.15*nz;
     const y=floor(doorX,doorZ);
     if(!solid(wx-nx*.36,wz-nz*.36,y+.90)||rooms.some(p=>Math.hypot(doorX-p.x,doorZ-p.z)<5))continue;
     let ok=true;
     for(const d of [.34,1.15,2.10,3.25])for(const b of [-.68,0,.68]){
      const a=wx+nx*d+ux*b,c=wz+nz*d+uz*b;
      if(!walk(a,c)||Math.abs(floor(a,c)-y)>.68)ok=false;
     }
     if(ok)out.push({x:doorX,z:doorZ,y,wx,wz,nx,nz,ux,uz,score,building:f.b});
    }
   }
   return out;
 })).sort((a,b)=>a.score-b.score);
 const fnac=options(FLON_REFERENCES44.fnac.at,18), gym=options(FLON_REFERENCES44.fnac.at,32);
 let pair=null;
 for(const a of fnac)for(const b of gym){
    const d=Math.hypot(a.x-b.x,a.z-b.z);
    if(a.building!==b.building||d<5.8||d>18||a.nx*b.nx+a.nz*b.nz<.86||b.x>a.x)continue;
    const y=a.y,steps=Math.ceil(d/.45);
    if(Array.from({length:steps+1},(_,i)=>i/steps).some(i=>{
      const x=a.x+(b.x-a.x)*i,z=a.z+(b.z-a.z)*i;
      return !walk(x,z)||Math.abs(floor(x,z)-(y+(b.y-y)*i))>.6;
    }))continue;
    const score=a.score+b.score*.28+Math.abs(d-8)*.65;
    if(!pair||score<pair.score)pair={a,b,score};
 }
 const dec=options(FLON_REFERENCES44.decathlon.at,21).find(p=>!pair||[pair.a,pair.b].every(a=>Math.hypot(a.x-p.x,a.z-p.z)>7));
 return {...(pair?{fnac:pair.a,gym:pair.b}:{}),...(dec?{decathlon:dec}:{})};
}
