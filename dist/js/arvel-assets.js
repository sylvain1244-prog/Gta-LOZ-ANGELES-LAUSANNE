const loaded=new Map();
export const ARVEL_FOCUS=[[522,303],[491,245]];
export const arvelDistance=(x,z)=>Math.min(...ARVEL_FOCUS.map(([a,b])=>Math.hypot(x-a,z-b)));
export function arvelTexture(T,name,colour=false){
 if(loaded.has(name))return loaded.get(name);
 const t=new T.TextureLoader().load('./assets/arvel/'+name);
 t.wrapS=t.wrapT=T.RepeatWrapping;t.anisotropy=4;
 if(colour)t.colorSpace=T.SRGBColorSpace;
 loaded.set(name,t);return t;
}
