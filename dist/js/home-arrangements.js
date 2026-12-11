// Sélection de modèles Möbiverse (Leïla & Charlie — Têtard Studio).
// Positions originales pour le jeu; les GLB et les plans des lieux sources restent intacts.
// modèle, usage, x, z, rotation, éventuelle hauteur au-dessus du sol.
export const HOME_ARRANGEMENTS={
 lausanne:{
  name:'Salon du Grand-Pont',style:'palace',rug:[.45,-1.66,4.7,3.25],colors:[0x463750,0xe2c590,0x611f32],
  pieces:[
   ['fauteuil_majordome_3p_bordeaux','sofa',.65,-.48,Math.PI],
   ['table_lanterne_84','table',.65,-2.22,0],
   ['fauteuil_majordome_1p_emeraude','chair',-1.85,-1.95,Math.PI/2],
   ['lampe_bouillotte','lamp',.72,-4.70,0,.51],
  ],
 },
 vevey:{
  name:'Alcôve des Rives',style:'nacre',rug:[.45,.16,4.1,3.65],colors:[0xc3c4a5,0xece4cc,0x778b72],
  pieces:[
   ['nacre_banquette_alcove_2_6m','sofa',.62,-.54,0],
   ['nacre_table_basse_galet','table',.51,.63,Math.PI*.12],
   ['nacre_fauteuil_salon_sauge','chair',4.08,3.54,Math.PI],
   ['nacre_lampe_lampadaire','lamp',4.85,3.7,0],
   ['table_bourg_1_2x0_7_miel_fonte','dining',-5.1,-1.3,0],
   ['chaise_bourg_miel_3b_vichy','chair',-5.32,-.42,Math.PI],
   ['chaise_bourg_miel_3b_vichy','chair',-4.86,-2.19,0],
  ],
 },
 montreux:{
  name:'Boudoir du Palace',style:'velvet',rug:[-.3,-.87,4.0,4.05],colors:[0x3f263f,0xb1836b,0x731c3a],
  pieces:[
   ['banquette_corolle_bordeaux','sofa',-1.47,-.96,Math.PI/2],
   ['table_ouchy_bordeaux','table',.45,-.96,Math.PI/2],
   ['fauteuil_coquille_bordeaux','chair',4.14,3.48,Math.PI*.82],
   ['lampadaire_franges','lamp',5.16,3.5,0],
  ],
 },
 villeneuve:{
  name:'Atelier des Vignes',style:'concrete',rug:[.15,-1.21,4.6,3.02],colors:[0xc8b491,0x6b5644,0xa2704e],
  pieces:[
   ['canape_quai_3p_cognac_fume','sofa',1.28,-1.28,-Math.PI/2],
   ['table_basse_dalle_1_3x0_7m_brut_fume','table',-.53,-1.28,Math.PI/2],
   ['fauteuil_atelier_cognac_fume_ecru','chair',-1.93,-1.32,Math.PI/2],
   ['lampe_compas_brut','lamp',-2.72,3.86,0,.79],
  ],
 },
};
