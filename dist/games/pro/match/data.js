/* Foudre FC v2 — données de jeu (personnages et stades créés par le joueur, repris de la v1) */
'use strict';
const FL=36,FW=22,GW=4.8,GH=3.6,TAU=Math.PI*2;var NP=11; // NP vaut 5 en match rapide
const TH=[
{id:'dome',n:'Stade du Dôme',d:'Pelouse hybride, soir de gala. Conditions normales.',sky:['#f2915c','#56388c','#0b1138'],sun:[-.45,.8,-.4],amb:[.5,.5,.64],sunC:[.66,.58,.5],fogK:.00006,p:['#3f9c47','#35893d'],gr:'#2b5c3c',ln:'#f4f7ff',bd:['#1d2a6a','#ffd23a','#e8502e'],crowd:['#e8502e','#ffd23a','#2a5cd0','#f4f4f4','#7a3cc8'],grav:1,fr:1,grip:14,deco:'village',spot:1,beam:[1,.95,.7]},
{id:'west',n:'Place du Far West',d:'Terre battue : le ballon freine vite, il faut frapper fort.',sky:['#f7dfb4','#9fc6ea','#3d7fd2'],sun:[.5,.75,-.4],amb:[.6,.56,.5],sunC:[.6,.55,.45],fogK:.00009,p:['#cc9d60','#c08f52'],gr:'#b3824a',ln:'#fff4dc',bd:['#6a3f22','#8a5630','#b8793f'],crowd:['#8a5630','#d8b06a','#b8402a','#e8dcc0','#4a6a8a'],grav:1,fr:1.8,grip:12,deco:'west',spot:.25},
{id:'givre',n:'Arène de Givre',d:'Glace vive : le ballon file et les appuis glissent.',sky:['#e4f0fb','#a8c8ec','#5578bc'],sun:[-.3,.85,.4],amb:[.62,.66,.74],sunC:[.5,.52,.56],fogK:.00016,p:['#cfe7f6','#bddbf0'],gr:'#eaf3fb',ln:'#3a6ad0',bd:['#2a4a9a','#7ac8f0','#f4f8ff'],crowd:['#2a5cd0','#7ac8f0','#f4f4f4','#e8502e','#3a3f6a'],grav:1,fr:.42,grip:4.2,deco:'ice',snow:1,spot:.3},
{id:'zerog',n:'Terrain Zéro-G',d:'Gravité réduite : les ballons flottent, les lobs deviennent des armes.',sky:['#2c1b5e','#0e0a2c','#04040f'],sun:[-.3,.8,-.5],amb:[.42,.42,.6],sunC:[.6,.62,.75],fogK:.00006,p:['#2f8170','#287062'],gr:'#1b1d3c',ln:'#8affe0',bd:['#3a2a7a','#8affe0','#ff5ad2'],crowd:['#8affe0','#ff5ad2','#7a5cff','#f4f4f4','#ffd23a'],grav:.3,fr:.8,grip:10,deco:'space',stars:1,spot:.9,beam:[.55,1,.9]},
{id:'neon',n:'Stade Néon',d:'Arène e-sport : lumières violettes et cyan, terrain rapide.',lock:2,sky:['#3a1a7a','#12082e','#05030f'],sun:[-.4,.8,-.4],amb:[.5,.46,.7],sunC:[.62,.52,.82],fogK:.00006,p:['#241a52','#1c1440'],gr:'#0e0a22',ln:'#4affea',bd:['#2a1a6a','#4affea','#ff4ad8'],crowd:['#4affea','#ff4ad8','#7a5cff','#f4f4f4','#ffd23a'],grav:1,fr:.9,grip:14,deco:'space',stars:1,spot:1,beam:[.7,.4,1]},
{id:'champ',n:'Stade des Champions',d:'La grande finale, de nuit, devant une foule immense.',lock:5,sky:['#22357a','#0a1230','#03050f'],sun:[-.35,.82,-.45],amb:[.52,.52,.66],sunC:[.68,.64,.56],fogK:.00005,p:['#2f9a44','#278a3b'],gr:'#1f4a30',ln:'#ffffff',bd:['#101a4a','#ffd23a','#ffffff'],crowd:['#ffd23a','#f4f4f4','#2a5cd0','#e8502e','#ffffff'],grav:1,fr:1,grip:14,deco:'village',stars:1,spot:1,beam:[1,1,.9]},
{id:'celeste',n:'Arène Céleste',d:'Suspendue dans les nuages : gravité légère, ballons aériens.',lock:10,sky:['#fff1d6','#a8d8ff','#5aa0f0'],sun:[.3,.85,-.3],amb:[.5,.52,.6],sunC:[.5,.48,.42],fogK:.00008,p:['#4fb882','#45aa76'],gr:'#cfe6f8',ln:'#ffffff',bd:['#ffffff','#ffd23a','#a8d8ff'],crowd:['#ffffff','#ffd23a','#a8d8ff','#ffb8d8','#c8a0ff'],grav:.8,fr:1,grip:13,deco:'ice',spot:.3}];
for(const t of TH){const l=Math.hypot(...t.sun);t.sun=t.sun.map(v=>v/l)}
const EL={feu:{n:'Feu',c:'#ff6a2a',g:'🔥'},terre:{n:'Terre',c:'#d09a4a',g:'⛰️'},vent:{n:'Vent',c:'#4fe0d0',g:'🌪️'},foudre:{n:'Foudre',c:'#ffd23a',g:'⚡'},ombre:{n:'Ombre',c:'#a06aff',g:'🌑'},lumiere:{n:'Lumière',c:'#fff0b8',g:'✨'}};
const BEATS={feu:'vent',vent:'terre',terre:'foudre',foudre:'feu',ombre:'lumiere',lumiere:'ombre'};
const elemMul=(a,b)=>BEATS[a]===b?1.18:BEATS[b]===a?.87:1;
const KA={sh:'#2456d8',sh2:null,so:'#f2f4fb',so2:null,sk:'#2456d8',sk2:null,tr:'#ffd23a'},KB={sh:'#3b3454',so:'#231f33',sk:'#5a3cc0',tr:'#c9a24a'};
const CH={
bastien:{n:'Bastien',role:'GK',el:'foudre',skin:'#f1c9a5',hair:{s:'spiky',c:'#3fae5a'},kit:{sh:'#ff8a2a',so:'#22264a',sk:'#ff8a2a'},st:{spd:6,shot:5,dri:5,def:7,gk:26},tech:{n:'Paume Foudroyante',fx:'bolt',c:['#ffd23a','#fff6c8']}},
adrien:{n:'Adrien',role:'DF',el:'feu',skin:'#e0b08a',hair:{s:'short',c:'#4a2f1e',beard:'#4a2f1e'},scarf:'#ff7a1a',st:{spd:6,shot:7,dri:6,def:9,gk:0},tech:{n:'Comète Ardente',pow:62,fx:'flame',c:['#ff6a2a','#ffd23a']}},
hugo:{n:'Hugo',role:'DF',el:'vent',skin:'#f1c9a5',hair:{s:'spiky',c:'#8a5a34'},st:{spd:8,shot:6,dri:6,def:8,gk:0},tech:{n:'Rafale d’Azur',pow:58,fx:'spiral',c:['#4fe0d0','#e8fffb']}},
terra:{n:'Terra',role:'MF',el:'terre',skin:'#f1c9a5',hair:{s:'spiky',c:'#8b5a2b'},st:{spd:7,shot:8,dri:8,def:7,gk:0},tech:{n:'Séisme Terrestre',pow:68,fx:'rock',c:['#d09a4a','#7a5230']}},
mira:{n:'Mira',role:'FW',el:'foudre',skin:'#f6d2b4',hair:{s:'twin',c:'#f07aa8'},st:{spd:9,shot:7,dri:8,def:4,gk:0},tech:{n:'Éclair Rose',pow:64,fx:'bolt',c:['#ff8ac8','#fff0a0']}},
kaito:{n:'Kaito',role:'FW',el:'lumiere',skin:'#e0aa82',hair:{s:'dual',c:'#2a1f3d',c2:'#eef0fa',hornL:1,hwR:1},kit:{sh:'#2c2140',sh2:'#f4f3fb',so:'#2c2140',so2:'#f4f3fb',sk:'#2c2140',sk2:'#f4f3fb',tr:'#d8b04a',st:'#d83ac0'},armor:['D','A'],wingL:'demon',wingR:'angel',eyeL:'#c85aff',eyeR:'#ffd23a',st:{spd:8,shot:10,dri:9,def:6,gk:0},def:'Arrêt Céleste',tech:{n:'Rayon Zéro',pow:76,fx:'dual',c:['#ffd65a','#a04aff','#fff6d0']},
 forms:{ange:{hair:{s:'dual',c:'#e4e6f8',c2:'#eef0fa',hwL:1,hwR:1},kit:{sh:'#f4f3fb',sh2:'#f4f3fb',so:'#f4f3fb',so2:'#f4f3fb',sk:'#f4f3fb',sk2:'#f4f3fb',tr:'#d8b04a',st:'#d8b04a'},armor:['A','A'],wingL:'angel',wingR:'angel',eyeL:'#4a9aff',eyeR:'#4a9aff'},
  demon:{hair:{s:'dual',c:'#2a1f3d',c2:'#2a1f3d',hornL:1,hornR:1},kit:{sh:'#2c2140',sh2:'#2c2140',so:'#2c2140',so2:'#2c2140',sk:'#2c2140',sk2:'#2c2140',tr:'#8a3ad0',st:'#d83ac0'},armor:['D','D'],wingL:'demon',wingR:'demon',eyeL:'#c85aff',eyeR:'#c85aff'}}},
leo:{n:'Léo',role:'DF',el:'terre',skin:'#e0b08a',hair:{s:'short',c:'#2a2a34'},st:{spd:7,shot:6,dri:6,def:8,gk:0},tech:{n:'Mur de Granit',pow:58,fx:'rock',c:['#b8a078','#6a5a48']}},
sami:{n:'Sami',role:'DF',el:'foudre',skin:'#b98560',hair:{s:'spiky',c:'#16161c'},st:{spd:8,shot:6,dri:7,def:8,gk:0},tech:{n:'Volt Rasant',pow:58,fx:'bolt',c:['#ffe86a','#ffffff']}},
noe:{n:'Noé',role:'MF',el:'vent',skin:'#f1c9a5',hair:{s:'bob',c:'#d8b25a',c2:'#f0d890'},st:{spd:8,shot:7,dri:8,def:6,gk:0},tech:{n:'Spirale Mistral',pow:62,fx:'spiral',c:['#7af0e0','#ffffff']}},
ines:{n:'Inès',role:'MF',el:'feu',skin:'#d8a880',hair:{s:'long',c:'#a0301e',c2:'#e8603a'},st:{spd:8,shot:8,dri:7,def:6,gk:0},tech:{n:'Brasier Écarlate',pow:64,fx:'flame',c:['#ff4a2a','#ffb03a']}},
yuna:{n:'Yuna',role:'FW',el:'vent',skin:'#f6d2b4',hair:{s:'twin',c:'#7a5ad8'},st:{spd:9,shot:8,dri:8,def:4,gk:0},tech:{n:'Typhon Lilas',pow:66,fx:'spiral',c:['#b08aff','#e8fffb']}},
kaelen:{n:'Kaelen',role:'GK',el:'terre',skin:'#555a66',hair:{s:'helmet',c:'#4a4e5c',c2:'#2c2f3a'},kit:{sh:'#4a4e5c',so:'#2c2f3a',sk:'#3a3d48'},pads:1,st:{spd:6,shot:5,dri:4,def:8,gk:26},tech:{n:'Mur Sentinelle',fx:'wall',c:['#8a8fa6','#ff3a3a']}},
zeloth:{n:'Zeloth',role:'DF',el:'ombre',skin:'#d8a880',hair:{s:'hood',c:'#2a2634',c2:'#c9a24a'},st:{spd:6,shot:7,dri:6,def:9,gk:0},tech:{n:'Manifeste d’Ombre',pow:64,fx:'spiral',c:['#7a4cff','#1a1030']}},
nyx:{n:'Nyx',role:'DF',el:'ombre',skin:'#c89a78',hair:{s:'long',c:'#22202c',c2:'#b8b4e8'},st:{spd:7,shot:7,dri:7,def:8,gk:0},tech:{n:'Éclipse Lunaire',pow:66,fx:'flame',c:['#b8b4ff','#4a3a9a']}},
fae:{n:'Fae',role:'MF',el:'foudre',skin:'#b98560',hair:{s:'bob',c:'#1c1a22',c2:'#f0f0f8'},st:{spd:8,shot:7,dri:8,def:7,gk:0},tech:{n:'Piège de Fils',pow:60,fx:'bolt',c:['#c8b8ff','#ffffff']}},
vance:{n:'Vance',role:'FW',el:'feu',skin:'#a87450',hair:{s:'wild',c:'#2a2733'},st:{spd:7,shot:9,dri:7,def:5,gk:0},tech:{n:'Jugement Abyssal',pow:72,fx:'flame',c:['#a03aff','#ff3a6a']}},
xylia:{n:'Xylia',role:'FW',el:'vent',skin:'#b07c58',hair:{s:'long',c:'#24222c',c2:'#3a3848'},wingL:'dark',wingR:'dark',st:{spd:9,shot:8,dri:8,def:4,gk:0},tech:{n:'Vol de Nuit',pow:68,fx:'spiral',c:['#5a6aff','#101030']}},
orrin:{n:'Orrin',role:'DF',el:'terre',skin:'#9a7a66',hair:{s:'helmet',c:'#3a3d48',c2:'#5a3cc0',nov:1},st:{spd:6,shot:6,dri:5,def:9,gk:0},tech:{n:'Écrasement',pow:60,fx:'rock',c:['#6a6a8a','#3a3a4a']}},
selka:{n:'Selka',role:'DF',el:'vent',skin:'#c89a78',hair:{s:'bob',c:'#3a2a5a',c2:'#8a6aff'},st:{spd:8,shot:6,dri:7,def:8,gk:0},tech:{n:'Brume Coupante',pow:60,fx:'spiral',c:['#8a9aff','#d8d8ff']}},
morwen:{n:'Morwen',role:'MF',el:'ombre',skin:'#d8b8a0',hair:{s:'hood',c:'#3a1f4a',c2:'#c9a24a'},st:{spd:7,shot:8,dri:7,def:7,gk:0},tech:{n:'Litanie Noire',pow:64,fx:'flame',c:['#c04aff','#3a1050']}},
dain:{n:'Dain',role:'MF',el:'feu',skin:'#b07c58',hair:{s:'spiky',c:'#5a1a1a'},st:{spd:8,shot:7,dri:8,def:6,gk:0},tech:{n:'Cendre Vive',pow:62,fx:'flame',c:['#ff5a3a','#5a1a1a']}},
zero:{n:'Kaito Zéro',role:'FW',el:'ombre',skin:'#c98f66',hair:{s:'dual',c:'#b8b2c4',c2:'#1d1a24'},kit:{sh:'#2a1020',so:'#1a1018',sk:'#3a1a20',tr:'#c9a24a'},eyeL:'#ff2a2a',eyeR:'#ff2a2a',st:{spd:9,shot:10,dri:8,def:4,gk:0},def:'Miroir du Néant',tech:{n:'Zéro Magnum',pow:74,fx:'spiral',c:['#c0142a','#3a0a2a','#ff5a6a']}}};
Object.assign(CH,{
jiro:{n:'Jiro',role:'FW',el:'foudre',skin:'#d8a07a',hair:{s:'spiky',c:'#1a1a24'},st:{spd:8,shot:9,dri:8,def:4,gk:0},tech:{n:'Tir de l’Éclipse',pow:70,fx:'bolt',c:['#ffe14a','#3a2a6a']}},
taiyo:{n:'Taiyo',role:'FW',el:'feu',skin:'#f1c9a5',hair:{s:'spiky',c:'#ff6a1a'},st:{spd:9,shot:8,dri:8,def:4,gk:0},tech:{n:'Tir de la Rose',pow:68,fx:'flame',c:['#ff4a6a','#ffd23a']}},
yuki:{n:'Yuki',role:'DF',el:'terre',skin:'#f1c9a5',hair:{s:'long',c:'#e8eef8',c2:'#c8d8ee'},st:{spd:6,shot:5,dri:6,def:9,gk:0},tech:{n:'Mur de Glace',pow:60,fx:'rock',c:['#bfe8ff','#ffffff']}},
kanon:{n:'Kanon',role:'MF',el:'vent',skin:'#f1c9a5',hair:{s:'spiky',c:'#9ad8ff'},st:{spd:8,shot:7,dri:9,def:6,gk:0},tech:{n:'Ouragan Blanc',pow:66,fx:'spiral',c:['#e8fbff','#7ad0ff']}},
ryu:{n:'Ryu',role:'FW',el:'ombre',skin:'#e0b08a',hair:{s:'long',c:'#141018',c2:'#3a2a5a'},st:{spd:8,shot:9,dri:7,def:5,gk:0},tech:{n:'Feuille Morte',pow:69,fx:'spiral',c:['#5a2a8a','#2aff8a']}},
rika:{n:'Rika',role:'MF',el:'vent',skin:'#f6d2b4',hair:{s:'twin',c:'#f2d26a',c2:'#e8b84a'},st:{spd:9,shot:6,dri:9,def:5,gk:0},tech:{n:'Passe Papillon',pow:60,fx:'spiral',c:['#ffe08a','#8ad8ff']}}});
for(const k in CH)CH[k].id=k;
const TEAMS=[['bastien','adrien','hugo','leo','sami','noe','terra','ines','mira','kaito','yuna'],['kaelen','zeloth','nyx','orrin','selka','fae','morwen','dain','vance','zero','xylia']];
const FORMS=[{n:'4-3-3',d:'offensive',l:[0,1,1,1,1,2,2,2,3,3,3],p:[[-FL+1.3,0],[-22,-15],[-25,-5.5],[-25,5.5],[-22,15],[-9,-11],[-12,0],[-9,11],[7,-14],[10,0],[7,14]]},
{n:'4-4-2',d:'équilibrée',l:[0,1,1,1,1,2,2,2,2,3,3],p:[[-FL+1.3,0],[-22,-15],[-25,-5.5],[-25,5.5],[-22,15],[-8,-15],[-12,0],[-11,-6.5],[-8,15],[8,-6],[9,6]]},
{n:'3-5-2',d:'milieu fort',l:[0,1,1,1,2,2,2,2,2,3,3],p:[[-FL+1.3,0],[-24,-10],[-26,0],[-24,10],[-7,-17],[-11,-8],[-14,0],[-11,8],[-7,17],[8,-6],[9,6]]},
{n:'5-3-2',d:'défensive',l:[0,1,1,1,1,1,2,2,2,3,3],p:[[-FL+1.3,0],[-20,-17],[-24,-9],[-26,0],[-24,9],[-20,17],[-10,0],[-9,-11],[-9,11],[8,-6],[9,6]]}];

const BADGES={win1:['Première victoire','pixel'],goals5:['5 buts en un match','buteur'],clean:['Cage inviolée','stratege'],legend:['Victoire en Légende','legende'],tour:['Vainqueur du tournoi','capitaine'],win10:['10 victoires','collection']};
const BENCH=['jiro','taiyo','yuki','kanon','ryu','rika'];
const TOUR=[['Huitième de finale',0,0],['Quart de finale',1,1],['Demi-finale',1,3],['Finale',2,5]];
const DEF_T={feu:'Rempart de Braise',terre:'Faille Sismique',vent:'Mur de Rafales',foudre:'Cage d’Éclairs',ombre:'Voile d’Ombre',lumiere:'Jugement Dual'};
const DRIB_T={feu:'Danse des Flammes',terre:'Pas de Granit',vent:'Tourbillon Fantôme',foudre:'Éclair Zigzag',ombre:'Ombre Furtive',lumiere:'Pas Divin'};
const AVN={feu:'Archange de Flammes',terre:'Esprit Guerrier de la Terre',vent:'Esprit Guerrier du Vent',foudre:'Esprit de la Fusion Élémentaire',ombre:'Seigneur des Ombres',lumiere:'Gardien d’Or',glace:'Reine des Glaces'};

/* techniques ultimes (80 % d'énergie) : nom, famille d'effet, puissance, couleurs */
const T2={adrien:['Météore Écarlate','meteor',76,['#ff4a1a','#ffd23a']],hugo:['Cyclone Saphir','spiral',72,['#3a8aff','#e8fffb']],terra:['Colère de Gaïa','rock',82,['#e0a040','#5a3a1a']],mira:['Tonnerre de Sakura','bolt',78,['#ff6ab8','#ffffff']],
kaito:['Apocalypse Céleste','beam',92,['#ffd65a','#a04aff','#fff6d0']],leo:['Avalanche de Fer','rock',70,['#a8a8b8','#4a4a5a']],sami:['Foudre Noire','bolt',72,['#ffe86a','#3a2a6a']],noe:['Lame du Mistral','beam',76,['#7af0e0','#ffffff']],
ines:['Phénix Écarlate','flame',78,['#ff3a1a','#ffc83a']],yuna:['Danse des Pétales','spiral',80,['#d08aff','#ffd0f0']],zeloth:['Trou Noir','shadow',78,['#8a4cff','#1a1030']],nyx:['Croissant de Minuit','shadow',80,['#b8b4ff','#2a1a6a']],
fae:['Toile Foudroyante','bolt',74,['#c8b8ff','#ffffff']],vance:['Enfer Abyssal','meteor',86,['#a03aff','#ff3a6a']],xylia:['Serres de la Nuit','shadow',82,['#5a6aff','#101030']],orrin:['Marteau de Titan','rock',74,['#8a8aaa','#3a3a4a']],
selka:['Blizzard Tranchant','ice',74,['#8ac8ff','#ffffff']],morwen:['Requiem','shadow',78,['#c04aff','#3a1050']],dain:['Éruption','flame',76,['#ff5a1a','#8a1a0a']],zero:['Néant Absolu','beam',88,['#ff1a3a','#3a0018','#ff8a9a']],
jiro:['Éclipse Totale','bolt',84,['#ffe14a','#5a3aaa']],taiyo:['Soleil Levant','meteor',82,['#ff8a1a','#fff0a0']],yuki:['Ère Glaciaire','ice',74,['#bfe8ff','#ffffff']],kanon:['Aurore Boréale','ice',80,['#7affd0','#b0c8ff']],
ryu:['Lame Fantôme','shadow',83,['#6a3aaa','#2aff8a']],rika:['Envol d’Azur','beam',74,['#8ad8ff','#ffe08a']]};
for(const k in T2){const[n,fx,pow,c]=T2[k];CH[k].tech2={n,fx,pow,c}}
/* techniques combinées (100 % d'énergie, coéquipier proche) : nom selon la paire d'éléments */
const COMBO_N={'foudre+lumiere':'Éclipse Foudroyante','feu+vent':'Tornade de Feu','feu+terre':'Volcan Titanesque','lumiere+vent':'Ailes Célestes','foudre+vent':'Tempête Électrique','lumiere+ombre':'Dualité Absolue','feu+foudre':'Plasma Ardent','terre+vent':'Tempête de Sable','foudre+terre':'Séisme Électrique','feu+lumiere':'Soleil Divin',
'feu+ombre':'Flamme Noire','ombre+terre':'Abîme de Pierre','ombre+vent':'Souffle du Néant','foudre+ombre':'Orage des Ténèbres','lumiere+terre':'Cathédrale de Cristal','feu+feu':'Double Brasier','foudre+foudre':'Tonnerre Jumeau','vent+vent':'Tornade Jumelle','terre+terre':'Double Séisme','ombre+ombre':'Nuit Éternelle','lumiere+lumiere':'Double Aurore'};

/* super arrêts des gardiens : coût en énergie, puissance ajoutée, recharge (s), objet d'effet */
const SAVE_T={titan:{n:'Main du Titan',cost:50,pow:24,cd:18,fx:'hand',c:['#ffb03a','#fff0c0']},bouclier:{n:'Bouclier Céleste',cost:60,pow:28,cd:22,fx:'shield',c:['#7ad8ff','#ffffff']},
dragon:{n:'Griffe du Dragon',cost:90,pow:34,cd:30,fx:'dragon',c:['#3a8aff','#bfe8ff']},eclipse:{n:'Barrière de l’Éclipse',cost:100,pow:40,cd:34,fx:'eclipse',c:['#ffd23a','#9a4aff']}};
const GKSV={bastien:['titan','dragon','eclipse'],kaelen:['bouclier','dragon']};
/* Kaito : une technique par forme */
CH.kaito.tech={n:'Dual Shot',pow:78,fx:'dual',c:['#ffd65a','#a04aff','#fff6d0']};
CH.kaito.tech2={n:'Éclipse Angélo-Démoniaque',pow:90,fx:'beam',fx2:'dual',c:['#ffd65a','#a04aff','#fff6d0']};
CH.kaito.formTech={ange:{tech:{n:'Tempête Céleste',pow:84,fx:'spiral',fx2:'bolt',c:['#fff0a0','#ffffff']}},demon:{tech:{n:'Impact du Néant',pow:86,fx:'shadow',fx2:'meteor',c:['#a03aff','#2a0a3a']}},
 ultime:{tech:{n:'Dragon Infinity',pow:94,fx:'dragon',fx2:'dual',c:['#ffd65a','#a04aff','#ffffff']},tech2:{n:'Jugement des Deux Mondes',pow:104,fx:'beam',fx2:'dual',c:['#ffd65a','#a04aff','#ffffff']}}};
CH.kaito.forms.ultime={hair:{s:'dual',c:'#e4e6f8',c2:'#1d1626',hwL:1,hornR:1},kit:{sh:'#f4f3fb',sh2:'#1d1626',so:'#f4f3fb',so2:'#1d1626',sk:'#f4f3fb',sk2:'#1d1626',tr:'#d8b04a',st:'#d83ac0'},armor:['A','D'],wingL:'angel',wingR:'demon',eyeL:'#ffd23a',eyeR:'#ff2a4a'};
const FORM5={n:'5 contre 5',l:[0,1,2,3,3],p:[[-FL+1.3,0],[-20,0],[-10,0],[2,-7],[3,7]]};

/* stades ajoutés : décors construits en 3D, inspirés des ambiances proposées par le joueur */
TH.push(
{id:'abysse',n:'Temple Englouti',d:'Au fond de l’océan, parmi les colonnes d’un temple. L’eau freine le ballon, les lobs flottent.',sky:['#0a4a7a','#0a2a58','#041030'],sun:[-.2,.95,-.2],amb:[.42,.58,.78],sunC:[.45,.62,.78],fogK:.00022,p:['#2a6a8a','#245e7c'],gr:'#1a3a52',ln:'#9af0ff',bd:['#0a2a4a','#4ae0ff','#ff6ad8'],crowd:['#4ae0ff','#ff6ad8','#ffd23a','#f4f4f4','#7a5cff'],grav:.6,fr:1.5,grip:11,deco:'sea',bubbles:1,spot:.6,beam:[.5,.9,1]},
{id:'cite',n:'Cité des Lanternes',d:'Une ville d’Orient illuminée de pagodes et de néons. Terrain rapide.',lock:3,sky:['#3a1a3a','#140a26','#05030f'],sun:[-.4,.8,-.4],amb:[.62,.46,.55],sunC:[.75,.55,.45],fogK:.00005,p:['#2f8a4a','#287a40'],gr:'#2a1a1a',ln:'#ffe9b0',bd:['#5a0a0a','#ffb03a','#ff4a6a'],crowd:['#ff4a3a','#ffb03a','#ffd23a','#f4f4f4','#4affea'],grav:1,fr:.9,grip:14,deco:'city',stars:1,spot:1,beam:[1,.75,.45]},
{id:'forteresse',n:'Forteresse de Givre',d:'Un château de glace sur la banquise. Sol glissant, tours et pics de cristal.',sky:['#d8f4fb','#7ad0e8','#3a8ab8'],sun:[.3,.8,.4],amb:[.6,.7,.78],sunC:[.5,.55,.6],fogK:.00012,p:['#d6f0f8','#c4e6f2'],gr:'#e8f6fb',ln:'#2a8ac8',bd:['#1a5a8a','#7ae0ff','#f4fbff'],crowd:['#1a5a8a','#7ae0ff','#f4f4f4','#2a2a3a','#ff6a3a'],grav:1,fr:.5,grip:5,deco:'fort',snow:1,spot:.3});
for(const t of TH.slice(-3)){const l=Math.hypot(...t.sun);t.sun=t.sun.map(v=>v/l)}
Object.assign(TH.find(t=>t.id==='celeste'),{n:'Îles Célestes',d:'Une arène posée sur une île suspendue dans le ciel. Gravité légère, ballons aériens.',deco:'islands',void:1});

/* orages sur les stades de nuit */
for (const id of ['champ', 'neon', 'zerog']) { const t = TH.find(x => x.id === id); if (t) t.storm = 1; }

/* clubs rivaux du mode Saison : maillot, stade à domicile, niveau, bonus de stats */
const RIVALS=[
{n:'Les Élus',kit:{},stad:'champ',diff:1,st:0},
{n:'Ombres de Minuit',kit:{sh:'#16163a',so:'#0a0a1c',sk:'#3a3ab8',tr:'#8a8aff'},stad:'neon',diff:1,st:-.5},
{n:'Légion de Cendre',kit:{sh:'#6a1a10',so:'#2a0a08',sk:'#ff5a1a',tr:'#ffb03a'},stad:'west',diff:1,st:.5},
{n:'Marée Abyssale',kit:{sh:'#0a4a6a',so:'#062a3a',sk:'#4ae0ff',tr:'#9af0ff'},stad:'abysse',diff:1,st:0},
{n:'Givre Éternel',kit:{sh:'#cfeaff',so:'#7ab0d8',sk:'#f4fbff',tr:'#1a5a8a'},stad:'forteresse',diff:2,st:0}];

/* tenue extérieure de Foudre FC contre les clubs en bleu ; succès de saison */
for (const n of ['Ombres de Minuit', 'Marée Abyssale']) RIVALS.find(r => r.n === n).away = 1;
BADGES.saison = ['Champion de la saison', 'saison'];

/* recrues issues des autres jeux de Kaito (Elementa FC, L'Ère des Éclipses, Inazuma III) */
const RECR = {
ryo:{n:'Ryo Flambard',role:'FW',el:'feu',skin:'#f1c9a5',hair:{s:'wild',c:'#e04a1a'},st:{spd:8,shot:9,dri:7,def:4,gk:0},tech:{n:'Envol du Phénix',pow:70,fx:'flame',c:['#ff6a1a','#ffd23a']},tech2:{n:'Renaissance',fx:'flame',pow:82,c:['#ff3a1a','#fff0a0']}},
lysa:{n:'Lysa Frimas',role:'MF',el:'vent',skin:'#f6d2b4',hair:{s:'long',c:'#cfeaff'},st:{spd:9,shot:7,dri:9,def:5,gk:0},tech:{n:'Blizzard du Néant',pow:68,fx:'spiral',c:['#bfe8ff','#ffffff']},tech2:{n:'Tempête de Givre Noir',fx:'ice',pow:80,c:['#8ac8ff','#2a2a4a']}},
bruno:{n:'Bruno Rempart',role:'DF',el:'terre',skin:'#c89a78',hair:{s:'short',c:'#3a2a1a'},st:{spd:6,shot:6,dri:5,def:10,gk:0},tech:{n:'Séisme Titan',pow:66,fx:'rock',c:['#d09a4a','#5a3a1a']},tech2:{n:'Ordre Impérial',fx:'rock',pow:78,c:['#e0b060','#4a3020']}},
hector:{n:'Hector Brasier',role:'MF',el:'feu',skin:'#e0b08a',hair:{s:'spiky',c:'#8a1a10'},st:{spd:7,shot:8,dri:8,def:6,gk:0},tech:{n:'Souffle du Dragon',pow:72,fx:'dragon',c:['#ff5a1a','#ffd23a']},tech2:{n:'Couronne de Braise',fx:'meteor',pow:82,c:['#ff3a1a','#ffb03a']}},
celeste:{n:'Céleste Alizé',role:'MF',el:'vent',skin:'#f6d2b4',hair:{s:'twin',c:'#8ad8ff'},st:{spd:9,shot:7,dri:9,def:5,gk:0},tech:{n:'Vague Céleste',pow:68,fx:'spiral',c:['#4fe0d0','#e8fffb']},tech2:{n:'Vent du Néant',fx:'spiral',pow:80,c:['#7affe0','#2a3a6a']}},
sylvain:{n:'Sylvain Racine',role:'DF',el:'terre',skin:'#a87450',hair:{s:'bob',c:'#3fae5a'},st:{spd:7,shot:6,dri:6,def:9,gk:0},tech:{n:'Forêt Sacrée',pow:66,fx:'rock',c:['#3fae5a','#7a5230']},tech2:{n:'Racines du Titan',fx:'spiral',pow:78,c:['#5ad070','#2a5a20']}},
raiden:{n:'Raiden Éclair',role:'FW',el:'foudre',skin:'#f1c9a5',hair:{s:'spiky',c:'#ffd23a'},st:{spd:10,shot:8,dri:8,def:4,gk:0},tech:{n:'Tir Chrono',pow:72,fx:'bolt',c:['#ffe14a','#ffffff']},tech2:{n:'Temps Arrêté',fx:'bolt',pow:86,c:['#fff6a0','#5a3aaa']}},
soren:{n:'Soren',role:'FW',el:'lumiere',skin:'#e0b08a',hair:{s:'long',c:'#f4f4ff'},st:{spd:8,shot:9,dri:8,def:5,gk:0},tech:{n:'Aube Dorée',pow:72,fx:'beam',c:['#fff0b8','#ffd23a']},tech2:{n:'Soleil du Zénith',fx:'beam',pow:86,c:['#fff6d0','#ffb03a']}}};
for (const k in RECR) { RECR[k].id = k; CH[k] = RECR[k]; BENCH.push(k); }
/* clubs rivaux issus des Dimensions, du Lycée Fujin, de l'Académie Oméga et du Secteur V */
RIVALS.push(
{n:'Apôtres du Ciel',kit:{sh:'#f4f4ff',so:'#d8c890',sk:'#ffd65a',tr:'#c9a24a'},stad:'celeste',diff:2,st:.5},
{n:'Armée Démoniaque Z',kit:{sh:'#1a0a10',so:'#0a0508',sk:'#c41c26',tr:'#ff5a6a'},stad:'cite',diff:2,st:.3},
{n:'Dragons du Ciel',kit:{sh:'#1a6a3a',so:'#0a3a1a',sk:'#ffd23a',tr:'#ffe9a0'},stad:'dome',diff:1,st:.2},
{n:'Titans Éternels',kit:{sh:'#6a6a7a',so:'#3a3a4a',sk:'#d09a4a',tr:'#f0d0a0'},stad:'west',diff:1,st:.4},
{n:'Gardiens du Temps',kit:{sh:'#3a2a6a',so:'#1a1040',sk:'#7affd0',tr:'#c8fff0'},stad:'zerog',diff:1,st:0},
{n:'Légion du Zéro',kit:{sh:'#0a0a0e',so:'#1a1a22',sk:'#e8e8f4',tr:'#8a8a9a'},stad:'champ',diff:2,st:.8},
{n:'Lycée Fujin',kit:{sh:'#e8f4ff',so:'#3a7ad8',sk:'#4fe0d0',tr:'#1a3a6a'},stad:'givre',diff:0,st:0,away:1},
{n:'Académie Oméga',kit:{sh:'#2a1a4a',so:'#1a0a2a',sk:'#ff7ad8',tr:'#ffd0f0'},stad:'neon',diff:1,st:.1},
{n:'Éclairs Noirs',kit:{sh:'#14141c',so:'#0a0a10',sk:'#ffd23a',tr:'#ffe86a'},stad:'abysse',diff:1,st:.3});

/* ---------- identité des clubs rivaux ---------- */
const STYLES = { pressing: 'Pressing haut', possession: 'Possession', contre: 'Contre-attaque', physique: 'Physique', tir: 'Tir de loin' };
const ELTECH = { feu: [['Flamme Rugissante', 'flame'], ['Comète de Braise', 'meteor'], ['Spirale Ardente', 'flame'], ['Volcan Furieux', 'meteor']], terre: [['Poing de Roche', 'rock'], ['Faille Sismique', 'rock'], ['Avalanche', 'rock'], ['Montagne Mouvante', 'rock']],
  vent: [['Rafale Tranchante', 'spiral'], ['Cyclone Bleu', 'spiral'], ['Lame de Vent', 'spiral'], ['Tempête Glacée', 'ice']], foudre: [['Éclair Fendeur', 'bolt'], ['Orage Rugissant', 'bolt'], ['Tonnerre Bleu', 'bolt'], ['Foudre Céleste', 'bolt']],
  ombre: [['Ombre Perçante', 'shadow'], ['Nuit Sans Fin', 'shadow'], ['Griffe Obscure', 'shadow'], ['Voile Noir', 'shadow']], lumiere: [['Rayon Sacré', 'beam'], ['Aube Éclatante', 'beam'], ['Halo Divin', 'beam'], ['Prisme Doré', 'beam']] };
const ELC = { feu: ['#ff6a2a', '#ffd23a'], terre: ['#d09a4a', '#5a3a1a'], vent: ['#4fe0d0', '#e8fffb'], foudre: ['#ffd23a', '#fff6c8'], ombre: ['#a06aff', '#1a1030'], lumiere: ['#fff0b8', '#ffd23a'] };
const CLUBDEF = {
'Ombres de Minuit': { s: 'contre', el: ['ombre', 'vent'], hc: ['#16163a', '#3a3ab8', '#c8c8ff', '#22202c'], gk: 'Garm', nm: ['Corvin', 'Selen', 'Mirk', 'Vesper', 'Nox', 'Ébène', 'Sablon', 'Lunor', 'Brume'], cap: ['Noctis', 'ombre', 'Lame de Minuit', 'shadow', 'Éclipse Silencieuse', 'shadow', ['#8a8aff', '#16163a']] },
'Légion de Cendre': { s: 'physique', el: ['feu', 'terre'], hc: ['#3a1a10', '#ff5a1a', '#1c1a1a', '#8a3a1a'], gk: 'Brazen', nm: ['Cendrix', 'Pyra', 'Ashka', 'Tison', 'Fumeron', 'Scoria', 'Calcin', 'Braise', 'Ignar'], cap: ['Ardent', 'feu', 'Marteau de Cendre', 'meteor', 'Cataclysme Ardent', 'flame', ['#ff5a1a', '#ffb03a']] },
'Marée Abyssale': { s: 'possession', el: ['vent', 'ombre'], hc: ['#0a4a6a', '#4ae0ff', '#1a2a3a', '#9af0ff'], gk: 'Abyssin', nm: ['Coralie', 'Nérée', 'Lagon', 'Thalos', 'Écume', 'Maris', 'Ondin', 'Perla', 'Ressac'], cap: ['Neptis', 'vent', 'Lance des Abysses', 'spiral', 'Raz-de-Marée', 'spiral', ['#4ae0ff', '#0a4a6a']] },
'Givre Éternel': { s: 'physique', el: ['vent'], hc: ['#cfeaff', '#f4fbff', '#7ab0d8', '#3a5a7a'], gk: 'Glacius', nm: ['Frimelle', 'Boréa', 'Nivo', 'Grésil', 'Polaire', 'Cristo', 'Hivernal', 'Stalla', 'Verglas'], cap: ['Yukon', 'vent', 'Lance de Givre', 'ice', 'Hiver Éternel', 'ice', ['#cfeaff', '#1a5a8a']] },
'Apôtres du Ciel': { s: 'possession', el: ['lumiere', 'vent'], hc: ['#f4f0d8', '#ffd65a', '#e8c050', '#fff6e0'], gk: 'Séraphin', nm: ['Auréa', 'Célio', 'Lumen', 'Zéphyrine', 'Halo', 'Gloria', 'Angelo', 'Solenne', 'Vespérine'], cap: ['Archéon', 'lumiere', 'Jugement Céleste', 'beam', 'Trompette du Ciel', 'beam', ['#ffd65a', '#fff6d0']] },
'Armée Démoniaque Z': { s: 'pressing', el: ['ombre', 'feu'], hc: ['#1a0a10', '#c41c26', '#2a1a2a', '#ff5a6a'], gk: 'Gorgaz', nm: ['Malrok', 'Vexa', 'Draknor', 'Zarka', 'Belzo', 'Kraz', 'Morgul', 'Sinra', 'Vorax'], cap: ['Zégron', 'ombre', 'Griffe Infernale', 'shadow', 'Portail Démoniaque', 'meteor', ['#c41c26', '#1a0a10']] },
'Dragons du Ciel': { s: 'tir', el: ['feu', 'vent'], hc: ['#1a6a3a', '#ffd23a', '#2a4a2a', '#e8a040'], gk: 'Wyrm', nm: ['Drako', 'Ailée', 'Scalia', 'Ryuga', 'Flamel', 'Cobalt', 'Draxa', 'Écaille', 'Volgan'], cap: ['Draconis', 'feu', 'Souffle de Wyverne', 'dragon', 'Dragon Ascendant', 'dragon', ['#ffd23a', '#1a6a3a']] },
'Titans Éternels': { s: 'physique', el: ['terre'], hc: ['#6a6a7a', '#3a3a4a', '#d09a4a', '#8a6a4a'], gk: 'Monolithe', nm: ['Granitor', 'Basalte', 'Colosse', 'Rocca', 'Menhir', 'Atlas', 'Quartz', 'Obsidien', 'Magma'], cap: ['Titanos', 'terre', 'Poing du Colosse', 'rock', 'Séisme Éternel', 'rock', ['#d09a4a', '#6a6a7a']] },
'Gardiens du Temps': { s: 'possession', el: ['lumiere', 'foudre'], hc: ['#3a2a6a', '#7affd0', '#c8fff0', '#1a1040'], gk: 'Horlogus', nm: ['Chronia', 'Tempo', 'Sablier', 'Minuit', 'Seconde', 'Époque', 'Aïon', 'Pendule', 'Cadran'], cap: ['Kairos', 'foudre', 'Boucle Temporelle', 'bolt', 'Fin des Temps', 'beam', ['#7affd0', '#3a2a6a']] },
'Légion du Zéro': { s: 'contre', el: ['ombre', 'foudre'], hc: ['#e8e8f4', '#0a0a0e', '#8a8a9a', '#1a1a22'], gk: 'Néantor', nm: ['Vide', 'Écho', 'Spectra', 'Nul', 'Abîme', 'Fêlure', 'Silence', 'Ombra', 'Givrenuit'], cap: ['Zéro Absolu', 'ombre', 'Faille du Néant', 'shadow', 'Effacement Total', 'beam', ['#e8e8f4', '#0a0a0e']] },
'Lycée Fujin': { s: 'pressing', el: ['vent'], hc: ['#1a1a24', '#3a7ad8', '#4fe0d0', '#4a2f1e'], gk: 'Kaze', nm: ['Hayato', 'Sora', 'Fuu', 'Arashi', 'Tsumuji', 'Nagi', 'Hibiki', 'Shippu', 'Kogarashi'], cap: ['Fujin', 'vent', 'Danse du Vent Divin', 'spiral', 'Typhon Sacré', 'spiral', ['#4fe0d0', '#e8f4ff']] },
'Académie Oméga': { s: 'tir', el: ['lumiere', 'ombre'], hc: ['#2a1a4a', '#ff7ad8', '#ffd0f0', '#7a5ad8'], gk: 'Omégard', nm: ['Mirage', 'Prisma', 'Reflet', 'Illusia', 'Fata', 'Optik', 'Spectre', 'Lueur', 'Écran'], cap: ['Miro', 'ombre', 'Mirage Fantôme', 'shadow', 'Oméga Final', 'beam', ['#ff7ad8', '#2a1a4a']] },
'Éclairs Noirs': { s: 'contre', el: ['foudre'], hc: ['#14141c', '#ffd23a', '#2a2a34', '#ffe86a'], gk: 'Volt', nm: ['Ampère', 'Tesla', 'Statik', 'Fulgor', 'Orago', 'Zap', 'Joule', 'Ohm', 'Arc'], cap: ['Noirfoudre', 'foudre', 'Éclair Noir', 'bolt', 'Tempête du Secteur V', 'bolt', ['#ffd23a', '#14141c']] } };
{ const HS = ['spiky', 'short', 'long', 'bob', 'wild', 'twin', 'spiky', 'short'], SK = ['#f6d2b4', '#f1c9a5', '#e0b08a', '#c89a78', '#a87450', '#7a5038'], ROLE = ['GK', 'DF', 'DF', 'DF', 'DF', 'MF', 'MF', 'MF', 'FW', 'FW', 'FW'],
    BASE = { GK: { spd: 6, shot: 5, dri: 4, def: 8, gk: 24 }, DF: { spd: 7, shot: 6, dri: 6, def: 9, gk: 0 }, MF: { spd: 8, shot: 7, dri: 8, def: 7, gk: 0 }, FW: { spd: 8, shot: 9, dri: 8, def: 4, gk: 0 } };
  RIVALS.forEach((r, ci) => { const c = CLUBDEF[r.n]; if (!c) return; r.style = c.s; r.ids = [];
    let h = 7; for (const ch of r.n) h = (h * 31 + ch.charCodeAt(0)) >>> 0; const rnd = () => (h = (h * 1103515245 + 12345) >>> 0) / 4294967296;
    for (let i = 0; i < 11; i++) { const id = 'c' + ci + '_' + i, role = ROLE[i], cap = i === 9, el = cap ? c.cap[1] : c.el[Math.floor(rnd() * c.el.length)], st = Object.assign({}, BASE[role]);
      for (const k of ['spd', 'shot', 'dri', 'def']) st[k] = Math.max(3, Math.min(10, st[k] + Math.round(rnd() * 2 - 1) + (cap ? 1 : 0)));
      const pool = ELTECH[el], t1 = pool[Math.floor(rnd() * pool.length)], t2 = pool[(pool.indexOf(t1) + 1) % pool.length], col = ELC[el], hc = c.hc[Math.floor(rnd() * c.hc.length)];
      const d = { id, n: role === 'GK' ? c.gk : cap ? c.cap[0] : c.nm[i - 1 - (i > 9 ? 1 : 0)], role, el, skin: SK[Math.floor(rnd() * SK.length)], hair: { s: role === 'GK' && rnd() < .4 ? 'short' : HS[Math.floor(rnd() * HS.length)], c: hc, c2: c.hc[0] }, st, club: r.n };
      if (role === 'GK') { d.pads = 1; d.tech = { n: 'Rempart de ' + c.gk, fx: 'wall', pow: 60, c: [c.cap[6][0], '#ffffff'] }; }
      else if (cap) { d.tech = { n: c.cap[2], pow: 74, fx: c.cap[3], c: c.cap[6] }; d.tech2 = { n: c.cap[4], fx: c.cap[5], pow: 88, c: c.cap[6] }; d.cap = 1; }
      else { d.tech = { n: t1[0], pow: 60 + Math.round(rnd() * 8), fx: t1[1], c: col }; if (role !== 'DF') d.tech2 = { n: t2[0], fx: t2[1], pow: 74 + Math.round(rnd() * 6), c: col }; }
      CH[id] = d; r.ids.push(id); } }); }
