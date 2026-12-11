// Height correction, not a second road mesh. Keeps the source road axes, stairs and bridge decks.
const clamp=(v,a,b)=>Math.min(b,Math.max(a,v));
const fade=(t)=>{t=clamp(t,0,1);return t*t*(3-2*t);};
const near=(x,z,a,b)=>{
 const dx=b[0]-a[0],dz=b[1]-a[1],dd=dx*dx+dz*dz,t=clamp(((x-a[0])*dx+(z-a[1])*dz)/(dd||1),0,1);
 const X=a[0]+t*dx,Z=a[1]+t*dz;
 return {t,d:Math.hypot(x-X,z-Z),X,Z};
};
const key=(i,j)=>i+':'+j;
function indexLines(lines,cell,extra=8){
 const m=new Map();
 for(const r of lines||[])for(let s=1;s<(r.p||[]).length;s++){
  const a=r.p[s-1],b=r.p[s];
  for(let j=Math.floor((Math.min(a[1],b[1])-extra)/cell);j<=Math.floor((Math.max(a[1],b[1])+extra)/cell);j++)
   for(let i=Math.floor((Math.min(a[0],b[0])-extra)/cell);i<=Math.floor((Math.max(a[0],b[0])+extra)/cell);i++){
    const k=key(i,j);if(!m.has(k))m.set(k,[]);m.get(k).push([a,b]);
   }
 }
 return (x,z,r)=>m.get(key(Math.floor(x/cell),Math.floor(z/cell)))?.some(([a,b])=>near(x,z,a,b).d<r)||false;
}
export const SAINTE_LUCE_APPROACH=[
 [-159.65,424.7],[-154,426],[-151.8,434.4],[-150.5,441],[-143.5,445],[-127,447],[-108,447.6],
];
// Authored longitudinal profile: retain the height difference, take out the two abrupt humps.
// Heights expressed relative to the baseline at the upper anchor (the gare patch itself may be offset).
const CHENE=[0,.04,-.49,-1.64,-2.32,-.67,-.34];
export function streetGrade(grid,roads,height,{city,rails=[],limit=Infinity}={}){
 const {x0,z0,nx,nz,step,h}=grid, deltas=new Float32Array(h.length), scores=new Float32Array(h.length);
 const guard=indexLines(rails,14,8);
 const center=city==='lausanne';
 const footName=/steps|escaliers|tunnel|pont\b|passerelle/i;
 const available=(x,z,y)=>{
   if(!Number.isFinite(y)||Math.abs(x)>limit||Math.abs(z)>limit||guard(x,z,4.65))return false;
   if(!center&&(y<(city==='cff'?2:1.7)||[[-1,0],[1,0],[0,-1],[0,1]].some(([i,j])=>!(height(x+step*i,z+step*j)>1.2))))return false;
   // Grand-Pont arch corridor and the pre-existing Hélène-Monastier ramp keep their terrain.
   if(center&&x>-244&&x<-107&&z>-10&&z<132)return false;
   return true;
 };
 let segments=0;
 function stamp(a,b,A,B,width,ry,maxDelta,priority=0){
  const dx=b[0]-a[0],dz=b[1]-a[1],len=Math.hypot(dx,dz);
  if(len<.05||!Number.isFinite(A)||!Number.isFinite(B))return;
  const ux=-dz/len,uz=dx/len,R=width+step*1.35+.75;
  const xMin=Math.max(1,Math.floor((Math.min(a[0],b[0])-R-x0)/step)),xMax=Math.min(nx-2,Math.ceil((Math.max(a[0],b[0])+R-x0)/step));
  const zMin=Math.max(1,Math.floor((Math.min(a[1],b[1])-R-z0)/step)),zMax=Math.min(nz-2,Math.ceil((Math.max(a[1],b[1])+R-z0)/step));
  for(let j=zMin;j<=zMax;j++)for(let i=xMin;i<=xMax;i++){
    const x=x0+i*step,z=z0+j*step,k=j*nx+i,y=h[k],q=near(x,z,a,b);
    if(q.d>=R||!available(x,z,y))continue;
    const t=fade((R-q.d)/(R-width));
    const w=t*(1.01+.29*(1-Math.min(1,q.d/Math.max(width,.8))))+priority;
    if(w<=scores[k])continue;
    const yTarget=A+(B-A)*q.t+clamp((x-q.X)*ux+(z-q.Z)*uz,-width,width)*ry;
    const change=clamp(yTarget-y,-maxDelta,maxDelta);
    scores[k]=w; deltas[k]=Math.abs(change)<.025?0:change*t;
  }
 }
 for(const r of roads||[]){
   if(!r.p||r.p.length<2||!Number.isFinite(r.w)||r.w<1.5||r.w>30||r.bridge||r.tunnel||Number(r.layer||0)!==0||footName.test((r.k||'')+' '+(r.n||''))||
      /^Route Hélène-Monastier$/.test(r.n||''))continue;
   const walk=center?!r.car:/^foot|^path|pedestrian|cycle/.test(r.k||'');
   if(!center&&!walk&&!/primary|secondary|tertiary|residential|service|living|unclassified|trunk/.test(r.k||''))continue;
   const P=[],S=[0],spacing=step<=2?2.25:3.2;
   for(let i=1;i<r.p.length;i++){
    const a=r.p[i-1],b=r.p[i],s=Math.hypot(a[0]-b[0],a[1]-b[1]),n=Math.max(1,Math.ceil(s/spacing));
    if(s<.10)continue;
    for(let q=0;q<n;q++)P.push([a[0]+q/n*(b[0]-a[0]),a[1]+q/n*(b[1]-a[1])]);
   }
   P.push(r.p.at(-1));if(P.length<3)continue;
   for(let i=1;i<P.length;i++)S.push(S.at(-1)+Math.hypot(P[i][0]-P[i-1][0],P[i][1]-P[i-1][1]));
   const raw=P.map(p=>height(...p));
   const H=P.map((p,i)=>{
    if(!Number.isFinite(raw[i]))return null;
    let a=0,b=0,c=0,d=0,e=0;
    for(let j=Math.max(0,i-4);j<=Math.min(P.length-1,i+4);j++){
     const dx=S[j]-S[i],w=Math.max(0,1-Math.abs(dx)/(spacing*4.1)),y=raw[j];
     if(!Number.isFinite(y)||(!center&&y<1.1))continue;
     a+=w;b+=w*dx;c+=w*dx*dx;d+=w*y;e+=w*dx*y;
    }
    return a*c-b*b>.001?clamp((d*c-e*b)/(a*c-b*b),raw[i]-.89,raw[i]+.89):raw[i];
   });
   for(let i=1;i<P.length;i++){
    const a=P[i-1],b=P[i],s=S[i]-S[i-1],y0=H[i-1],y1=H[i];
    if(s<.05||y0==null||y1==null||Math.abs(y1-y0)/s>(walk?.39:.30))continue;
    const x=(a[0]+b[0])*.5,z=(a[1]+b[1])*.5, normal=[-(b[1]-a[1])/s,(b[0]-a[0])/s];
    if(!available(x,z,height(x,z)))continue;
    const w=r.w*.5, ry=((height(x+normal[0]*w,z+normal[1]*w)??y0)-(height(x-normal[0]*w,z-normal[1]*w)??y0))/(2*w);
    // Preserve gentle drainage crossfall. Don't simply flatten the entire city.
    stamp(a,b,y0,y1,w+(walk?.16:1.2),clamp(ry,walk?-.035:-.053,walk?.035:.053),center?.70:.82,walk?0:.08);segments++;
   }
 }
 if(city==='cff'){
   const points=SAINTE_LUCE_APPROACH, start=height(...points[0]);
   if(Number.isFinite(start))for(let i=1;i<points.length;i++)stamp(points[i-1],points[i],start+CHENE[i-1],start+CHENE[i],3.6,.022,1.23,2);
 }
 let adjusted=0,maxChange=0;
 for(let i=0;i<deltas.length;i++)if(Math.abs(deltas[i])>.015){h[i]+=deltas[i];adjusted++;maxChange=Math.max(maxChange,Math.abs(deltas[i]));}
 return {adjusted,segments,maxChange};
}

// La base des abribus est plane sur une courte distance ; seuls les bords rejoignent le relief.
export function stopLanding(THREE,{x,z,face,floor,free,parent,span=2.04}){
 const ux=Math.cos(face),uz=-Math.sin(face),vx=Math.sin(face),vz=Math.cos(face);
 const point=(a,b)=>[x+a*ux+b*vx,z+a*uz+b*vz];
 if(![[-span,-.91],[span,-.91],[-span,.87],[span,.87]].every(([a,b])=>free(...point(a,b))))return null;
 const mid=floor(x,z),coords=[[-span,-.9],[span,-.9],[span,.90],[-span,.90]];
 const corners=coords.map(([a,b])=>floor(...point(a,b)));
 if(corners.some(h=>!Number.isFinite(h)||Math.abs(h-mid)>.21)||Math.max(...corners)-Math.min(...corners)>.27)return null;
 const y=Math.max(mid,...corners)+.023;
 const geo=new THREE.BufferGeometry();const vertices=[];
 const push=(a,b,h)=>{const [X,Z]=point(a,b);vertices.push(X,h,Z);};
 for(const [a,b] of coords)push(a,b,y);
 for(let i=0;i<coords.length;i++)push(...coords[i],corners[i]-.025);
 geo.setAttribute('position',new THREE.Float32BufferAttribute(vertices,3));
 geo.setIndex([0,2,1,0,3,2,0,1,4,1,5,4,1,2,5,2,6,5,2,3,6,3,7,6,3,0,7,0,4,7]);geo.computeVertexNormals();
 const p=new THREE.Mesh(geo,new THREE.MeshStandardMaterial({color:0xa4a49d,roughness:.96,flatShading:true,side:THREE.DoubleSide}));
 p.name='Assise du mobilier · granit';p.receiveShadow=true;parent.add(p);
 return y;
}
