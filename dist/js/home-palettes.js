// Quatre finitions du plan « Chez nous », sans muter les matériaux partagés.
export const HOME_PALETTES=Object.freeze({
 lausanne:Object.freeze({name:'Bleu nuit et laiton',wall:0x273852,neutral:0xe5ded4,fabric:0x3b536f,cream:0xeaddc9,metal:0xc1a16b,wood:0x624530,floor:'#a37f5e',stone:0xdad0c3,horizon:'#8cafd0'}),
 vevey:Object.freeze({name:'Bleu lac et chêne clair',wall:0x4b707d,neutral:0xeeeae0,fabric:0x487e8f,cream:0xf3e7ce,metal:0xb7a077,wood:0x8f6843,floor:'#be9b71',stone:0xe2dfd1,horizon:'#9bc8da'}),
 montreux:Object.freeze({name:'Prune et champagne',wall:0x654353,neutral:0xeee5de,fabric:0x875067,cream:0xf2e2cb,metal:0xd4ae78,wood:0x65483e,floor:'#a27b65',stone:0xdbcbd2,horizon:'#b8b4da'}),
 villeneuve:Object.freeze({name:'Terracotta et noyer',wall:0x9a5846,neutral:0xefe6d6,fabric:0xa66a51,cream:0xf2e2c4,metal:0xab8055,wood:0x735039,floor:'#a37653',stone:0xe0cbb5,horizon:'#add0cb'}),
});
const surface={vert:'wall',velours:'fabric',creme:'cream',email:'cream',laiton:'metal',fume:'wood',Reservoir:'wall',Cadre:'metal',Filet:'metal',Bouton:'metal',Bonde:'metal',Receveur:'stone',Plan:'stone',Lavabo:'stone',Caisson:'wood',Carrelage_fond:'stone'};
export function tintHomeFurniture(root,palette,id){
 if(id==='retro70_plant')return;
 const cache=new Map();
 function convert(m){
  const key=surface[m?.name], tint=key!=null?palette[key]:null;
  if(tint==null||!m?.color)return m;
  if(!cache.has(m)){
   const c=m.clone();c.color.setHex(tint);
   // Les textures originales restent en place. La lumière émise suit la peinture,
   // mais pas les ampoules ni la verdure.
   if(c.emissive?.equals(m.color))c.emissive.copy(c.color);
   cache.set(m,c);
  }
  return cache.get(m);
 }
 root.traverse(n=>{if(n.isMesh)n.material=Array.isArray(n.material)?n.material.map(convert):convert(n.material);});
}
