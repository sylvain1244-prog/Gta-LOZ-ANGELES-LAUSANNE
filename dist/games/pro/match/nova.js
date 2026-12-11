/* Préréglage « Éclairs NOVA » (effectif de Foudre FC — NOVA V22) pour Battle 3D v2.
   Actif seulement avec ?team=nova : rhabille l'équipe de base, remplace le banc, sauvegarde séparée. */
(function(){
 if(new URLSearchParams(location.search).get('team')!=='nova')return;
 var K='foudre3d',KN='foudre3d_nova',g=Storage.prototype.getItem,s=Storage.prototype.setItem,r=Storage.prototype.removeItem;
 Storage.prototype.getItem=function(k){return g.call(this,k===K?KN:k)};
 Storage.prototype.setItem=function(k,v){return s.call(this,k===K?KN:k,v)};
 Storage.prototype.removeItem=function(k){return r.call(this,k===K?KN:k)};
 Object.assign(KA,{sh:'#1d2350',sh2:'#3ad0f0',so:'#1d2350',so2:null,sk:'#1d2350',sk2:null,tr:'#3ad0f0'});
 var IMG='../img/eq/nova_',pad=function(n){return(n<10?'0':'')+n};
 // id, n°, nom, rôle, élément, peau, coiffure, couleur cheveux, [vit,tir,drib,déf,gard], technique, effet, couleurs, ultime, effet ultime, tenue
 var N=[
  ['bastien',1,'Raïko Kazehara','GK','vent','#f1c9a5','spiky','#1f3a8a',[6,5,5,8,27],'Mur du Dragon Bleu','wall',['#3a8aff','#e8f4ff'],null,null,{sh:'#ff8a2a',so:'#ff8a2a',sk:'#ff8a2a'}],
  ['adrien',2,'Goro Iwatani','DF','terre','#d9a47c','short','#5a3a1e',[6,6,5,10,0],'Rempart de Roche','rock',['#b08a5a','#f4e8d0'],'Avalanche de Granit','rock'],
  ['hugo',3,'Shin Kurogiri','DF','ombre','#f1c9a5','long','#2a1f3d',[7,6,7,9,0],'Voile de Brume','shadow',['#9a8ad8','#2a1f3d'],'Brume Abyssale','shadow'],
  ['leo',4,'Toma Hayase','DF','vent','#f1c9a5','spiky','#8a3a1e',[8,6,6,9,0],'Serres du Faucon','spiral',['#ffd23a','#fff6d0'],'Piqué du Faucon d’Or','spiral'],
  ['sami',5,'Reiji Kanemori','DF','foudre','#f6d2b4','short','#c8c8d0',[6,6,6,9,0],'Champ Magnétique','bolt',['#d83a4a','#3a6aff'],'Polarité Inversée','bolt'],
  ['noe',6,'Sora Amatsuki','MF','vent','#f6d2b4','wild','#7ab8f0',[9,7,9,6,0],'Vent d’Amatsuki','spiral',['#7ad8ff','#e8fffb'],'Ciel Déchiré','spiral'],
  ['terra',7,'Ren Hoshikawa','MF','lumiere','#f6d2b4','wild','#5a4ab8',[8,8,8,5,0],'Pluie d’Étoiles','beam',['#c8b8ff','#fff6c8'],'Galaxie Hoshikawa','beam'],
  ['ines',8,'Akira Hibana','MF','feu','#f1c9a5','spiky','#e8502e',[8,8,7,6,0],'Étincelle Hibana','flame',['#ff6a2a','#ffd23a'],'Brasier Fulgurant','meteor'],
  ['mira',9,'Yuto Shiranami','FW','vent','#f1c9a5','wild','#3ab8b8',[9,7,9,4,0],'Vague Déferlante','spiral',['#3ab8f0','#e8fffb'],'Tsunami Bleu','ice'],
  ['yuna',11,'Haru Akeboshi','FW','lumiere','#f6d2b4','wild','#f4c86a',[9,9,8,4,0],'Comète de l’Aube','meteor',['#ffd27a','#ff9ac8'],'Aube Éternelle','beam']
 ];
 var B=[
  ['arashiro',10,'Kaito Arashiro','FW','vent','#f1c9a5','spiky','#1c1c24',[9,9,8,4,0],'Tornade Arashiro','spiral',['#c8d0e8','#ffffff'],'Œil du Cyclone','spiral'],
  ['daigo',12,'Daigo Fuyumine','GK','vent','#f1c9a5','spiky','#bfeaff',[5,4,4,8,25],'Paume Glaciaire','wall',['#bfeaff','#ffffff'],null,null,{sh:'#6a3ab8',so:'#6a3ab8',sk:'#6a3ab8'}],
  ['riku',13,'Riku Sunahara','DF','terre','#c08a60','wild','#e8c86a',[7,6,6,9,0],'Tempête de Sable','rock',['#e8c86a','#fff0c0'],'Dune Mouvante','rock'],
  ['jin',14,'Jin Tetsukawa','DF','terre','#c08a60','short','#1c1c24',[6,6,5,10,0],'Bouclier d’Acier','rock',['#c8d0e0','#6a7a9a'],'Forteresse d’Acier','rock'],
  ['nagi',15,'Nagi Mizuhara','DF','vent','#f1c9a5','long','#1f6a6a',[7,6,7,9,0],'Courant Inversé','spiral',['#3ab8f0','#e8fffb'],'Ressac','ice'],
  ['kei',16,'Kei Tsukishiro','MF','ombre','#f6e0cc','bob','#eef0fa',[7,7,8,7,0],'Échec et Mat Lunaire','shadow',['#c8b8ff','#2a1f3d'],'Éclipse de la Reine','shadow'],
  ['nao',17,'Nao Otohara','MF','foudre','#f6d2b4','wild','#8a5ad8',[8,7,9,5,0],'Symphonie Foudroyante','bolt',['#c85aff','#ffd23a'],'Crescendo Électrique','bolt'],
  ['ibuki',18,'Ibuki Morikaze','MF','terre','#f1c9a5','wild','#4aa84a',[7,7,8,6,0],'Racines Sylvestres','rock',['#5ab84e','#d8f0c8'],'Forêt Millénaire','rock'],
  ['sena',19,'Sena Kagamino','FW','lumiere','#f6d2b4','short','#f07aa8',[9,7,9,4,0],'Éclats de Miroir','beam',['#e8f4ff','#ff9ac8'],'Palais des Glaces','beam'],
  ['ryuga',20,'Ryuga Akatsume','FW','feu','#e0b08a','spiky','#c8282a',[9,9,7,5,0],'Griffe du Dragon Rouge','dragon',['#ff3a3a','#ffd23a'],'Dragon Écarlate','flame'],
  ['yukih',21,'Yuki Hakurei','FW','vent','#f6e0cc','long','#eef0fa',[8,8,8,4,0],'Rose de Glace','ice',['#bfeaff','#ffffff'],'Jardin de Givre','ice'],
  ['taiga',22,'Taiga Raidenji','FW','foudre','#d9a47c','spiky','#ffd23a',[10,9,7,4,0],'Tigre Électrique','bolt',['#ffd23a','#1c1c24'],'Rugissement du Tonnerre','bolt']
 ];
 function mk(a){var o={id:a[0],n:a[2],role:a[3],el:a[4],skin:a[5],hair:{s:a[6],c:a[7]},st:{spd:a[8][0],shot:a[8][1],dri:a[8][2],def:a[8][3],gk:a[8][4]},num:a[1]};
  o.tech=a[3]==='GK'?{n:a[9],fx:a[10],c:a[11]}:{n:a[9],pow:56+a[8][1]*2,fx:a[10],c:a[11]};
  if(a[12]){o.tech2={n:a[12],fx:a[13],pow:70+a[8][1]*2,c:a[11]};if(typeof T2!=='undefined')T2[a[0]]=[a[12],a[13],o.tech2.pow,a[11]]}else if(typeof T2!=='undefined')delete T2[a[0]];
  if(a[14])o.kit=a[14];CH[a[0]]=o;if(window.ASSETS&&ASSETS.PORT)ASSETS.PORT[a[0]]=IMG+pad(a[1])+'.webp'}
 N.forEach(mk);B.forEach(mk);
 BENCH.length=0;B.forEach(function(a){BENCH.push(a[0])});
 window.__NOVA=1;
 addEventListener('DOMContentLoaded',function(){var t=document.querySelector('title');if(t)t.textContent='Éclairs NOVA — Battle 3D';
  setInterval(function(){var a=document.querySelector('.sb .tn.a');if(a&&a.textContent==='Foudre FC')a.textContent='Éclairs NOVA'},400)});
})();
