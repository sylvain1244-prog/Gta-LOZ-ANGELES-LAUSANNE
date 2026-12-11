export const boats=[
 {id:'azur',name:'Azur 88',kind:'Yacht à flybridge',type:'yacht',l:26,b:7.2,c:0xe8e9e5,accent:0x202f40,price:60000,source:'Sunseeker · Ocean 182',url:'https://www.sunseeker.com/news/news/sunseeker-ocean-182-launches-in-the-united-states-at-newport-international-boat-show',copy:'De grandes baies noires, trois niveaux et une plage arrière en teck. À bord : salon panoramique, suite et flybridge.',rooms:['salon','suite','flybridge']},
 {id:'alize',name:'Alizé 46',kind:'Catamaran de croisière',type:'cat',l:14.3,b:7.4,c:0xf1f2ed,accent:0x315764,price:42000,source:'Lagoon · 46',url:'https://www.catamarans-lagoon.com/boats/lagoon-46',copy:'Deux coques espacées, filets à l’avant et coin repas ouvert sur le cockpit.',rooms:['carre','cockpit']},
 {id:'fjord',name:'Brume 37',kind:'Vedette à cabine',type:'xc',l:11.5,b:3.55,c:0xcfdadd,accent:0x253b46,price:24500,source:'Axopar · 37 XC Cross Cabin',url:'https://www.axopar.com/boat-models/axopar-37/axopar-37-xc-cross-cabin/',copy:'Étrave affûtée, deux hors-bords et cabine vitrée. Passe-avant de chaque côté du pilotage.',rooms:['pilote']},
 {id:'acajou',name:'Acajou 33',kind:'Canot classique',type:'riva',l:10,b:2.72,c:0x8c4826,accent:0xead2ad,price:31500,source:'Riva · Aquariva Super',url:'https://www.riva-yacht.com/en-us/model/p/2-22-38-PUB-EXT/n/Riva-Aquariva-Super',copy:'Acajou verni, pare-brise enveloppant et sellerie crème. Le cockpit ouvert se visite comme un petit salon nautique.',rooms:['cockpit']},
 {id:'rescousse',name:'Rescousse 75',kind:'Semi-rigide',type:'rib',l:7.5,b:2.9,c:0x26333a,accent:0xe96e41,price:13500,source:'Zodiac · Medline 7.5',url:'https://www.zodiac-nautic.com/fr/bateaux/medline-7-5/',copy:'Boudins rapportés et pare-brise court. Banc arrière et sol dégagé autour de la console.',rooms:[]},
 {id:'voilier',name:'Vent d’Ouchy 40',kind:'Voilier habitable',type:'sail',l:12.5,b:4.15,c:0xeff2f0,accent:0x355a72,price:29500,source:'Beneteau · Oceanis 40.1',url:'https://www.beneteau.com/fr/oceanis/oceanis-401',copy:'Monocoque à voile, double barre et rouf bas. Descends dans le carré aménagé.',rooms:['carre']},
 {id:'vapeur',name:'Belle Riviera',kind:'Vapeur Belle Époque',type:'steam',l:29,b:6.3,c:0xe7e6d9,accent:0x27383d,price:55500,source:'CGN · Savoie',url:'https://www.cgn.ch/fr/savoie.html',copy:'Deux roues à aubes, cheminée et pont promenade. Le salon et la passerelle ont chacun leur ambiance.',rooms:['belle','passerelle']},
 {id:'eclair',name:'Éclair Mini',kind:'Scooter des mers',type:'ski',l:3.45,b:1.15,c:0x29b7ac,accent:0x263036,price:4200,source:'Sea-Doo · Spark',url:'https://www.brp-world.com/ch/de/unsere-produkte/sea-doo/modelle-2021/spark.html',copy:'Coque compacte, selle noire et guidon surélevé. Un modèle ouvert, sans cabine.',rooms:[]}
];
export const ports=[['Ouchy · Lausanne','Milo','Le salon du yacht donne sur le lac.'],['Vevey','Lina','Regarde le canot en acajou, c’est mon préféré.'],['Montreux','Hugo','La Belle Riviera cache un salon en boiseries.'],['Villeneuve','Nino','Le catamaran est mon choix pour une journée à bord.']];
export const rooms={
 salon:{name:'Salon panoramique',w:6.4,l:9,style:'modern',items:[[-2,-1.55,'sofa'],[2.08,-1.9,'sofa'],[.15,-2.1,'table'],[-2.06,2.1,'galley'],[1.68,2.9,'table'],[2.32,.7,'chair']],points:[[1.08,1.95,'Coin repas','La table est orientée vers la baie arrière.'],[-1.2,1.1,'Cuisine','Plaque, évier et rangement dessinent la cuisine ouverte.']]},
 suite:{name:'Suite avant',w:5.4,l:7.2,style:'modern',items:[[0,-1.65,'bed'],[-1.65,1.05,'desk'],[1.8,0,'closet'],[1.7,2.45,'sofa']],points:[[0,.10,'Suite','Tête de lit capitonnée et éclairage indirect.'],[-1.05,1.8,'Bureau','Un coin écriture en bois clair.']]},
 flybridge:{name:'Flybridge',w:6.5,l:9,style:'outside',items:[[0,-2.4,'helm'],[2,1,'sofa'],[-1.95,1.15,'sun'],[-1.95,-.85,'sun'],[.75,2.65,'table']],points:[[0,-1.17,'Pilotage haut','Le tableau de bord domine l’étrave.'],[.7,1.5,'Terrasse','Coin repas en plein air, face au lac.']]},
 carre:{name:'Carré de croisière',w:5.2,l:7.05,style:'sail',items:[[-1.6,-1.95,'galley'],[1.68,0,'sofa'],[.66,-1.1,'table'],[-1.64,1.5,'desk']],points:[[-.66,-1.45,'Cuisine de bord','Le plan compact libère le passage central.'],[.55,.45,'Carré','Une banquette latérale et une table de carte.']]},
 cockpit:{name:'Cockpit ouvert',w:4.7,l:6.3,style:'outside',items:[[0,-1.4,'helm'],[1.39,.66,'sofa'],[-1.39,.5,'sun']],points:[[0,-.32,'Barre','Le poste de pilotage est encadré de banquettes.']]},
 pilote:{name:'Cabine de pilotage',w:3.5,l:5.5,style:'modern',items:[[0,-1.55,'helm'],[-.90,.4,'sofa'],[1.04,.35,'chair']],points:[[0,-.35,'Console','Deux écrans et une grande visibilité vers l’avant.']]},
 belle:{name:'Salon Belle Époque',w:6.1,l:11.5,style:'heritage',items:[[-1.73,-3.3,'table'],[1.73,-3.3,'table'],[-1.73,0,'table'],[1.73,0,'table'],[-1.73,3.3,'table'],[1.73,3.3,'table'],[-2.3,-1.65,'sofa'],[2.3,1.65,'sofa']],points:[[0,-3.1,'Tables du salon','Les boiseries et les lampes opalines s’inspirent des salons du Léman.'],[0,.7,'Promenade','Les grandes fenêtres presque continues laissent voir le lac.']]},
 passerelle:{name:'Passerelle du capitaine',w:4.8,l:5.8,style:'heritage',items:[[0,-1.45,'helm'],[-1.4,.33,'desk'],[1.43,.43,'closet']],points:[[0,-.15,'Barre du capitaine','Barre à rayons, cadrans et carte du Léman.']]}
};
export const roomFor=(boat,key)=>boat.type==='riva'&&key==='cockpit'?{...rooms.cockpit,w:3.45,l:5.65,style:'classic',items:[[0,-1.5,'helm'],[.72,.5,'chair'],[-.76,.5,'chair']],points:[[0,-.32,'Pare-brise','Sellerie ivoire et tableau de bord en bois verni.']]}:rooms[key];
export const dims={sofa:[.84,1.8],table:[1.13,.72],galley:[.7,1.74],bed:[1.98,2.15],desk:[.6,1.34],closet:[.53,.94],helm:[1.52,.79],sun:[.72,1.54],chair:[.59,.65]};
export function move(pos,x,z,dt,valid,speed=3.05){
 const n=Math.hypot(x,z);if(n===0)return false;
 const a=pos.x,b=pos.z,f=speed*Math.min(.065,Math.max(0,dt))/n;
 if(valid(a+x*f,b))pos.x+=x*f;
 if(valid(pos.x,b+z*f))pos.z+=z*f;
 return pos.x!==a||pos.z!==b;
}
export const portStart=()=>({x:0,z:5.55});
export const traderNear=p=>p.z>.55&&Math.hypot(p.x+3.15,p.z-.90)<=1.18;
export const validPort=(x,z)=>x>-5.4&&x<5.4&&z>-.43&&z<6.3&&!(x>-4.27&&x<-2.09&&z<.54)&&!(x>2.82&&x<4.96&&z>2.9&&z<4.62);
export const validRoom=(r,x,z)=>Math.abs(x)<r.w/2-.24&&Math.abs(z)<r.l/2-.23&&!r.items.some(([a,b,k])=>Math.abs(x-a)<dims[k][0]/2+.14&&Math.abs(z-b)<dims[k][1]/2+.15);
export const roomStart=r=>{for(const x of [0,.35,-.35,.85,-.85])for(const z of [r.l/2-.42,r.l/2-.85,r.l/2-1.25,0])if(validRoom(r,x,z))return {x,z};throw Error('Aucun départ');};
export function portfolio(){
 const ledger=new Set();let cash=boats.reduce((x,b)=>x+b.price,0);
 return {get cash(){return cash;},owns:id=>ledger.has(id),get size(){return ledger.size;},buy(id){const b=boats.find(x=>x.id===id);if(!b||ledger.has(id)||b.price>cash)return false;cash-=b.price;ledger.add(id);return true;}};
}
