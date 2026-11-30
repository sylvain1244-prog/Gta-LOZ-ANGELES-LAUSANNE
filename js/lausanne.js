// V11 : « Bible » de Lausanne fournie par Toledo (GTA_Lausanne_Bible.html, 7 secteurs, palette PBR, mobilier suisse),
// recoupée avec les vraies données swisstopo du jeu. Les coordonnées de la bible sont approximatives : dans la zone
// jouable, ce sont les rues swissTLM3D et les bâtiments swissBUILDINGS3D qui font foi. Les secteurs hors carte
// (Ouchy, Gare, Montbenon, Malley) sont gardés ici pour l'extension de la carte.

// palette PBR de la bible (couleur sRGB, rugosité, métal)
export const PBR = {
  molasse_stone: [0xc8bfa8, .82, 0], flon_corten: [0x8c4227, .65, .78], mirror_glass: [0x334e68, .08, .9],
  swiss_asphalt: [0x23262b, .74, .02], oldtown_cobble: [0x6b7280, .78, .05], leman_water: [0x0284c7, .12, .1],
  ouchy_promenade: [0xb98365, .76, 0], gare_marquise: [0x1b3b2b, .45, .85], riponne_wood: [0xb47b48, .68, 0],
  eole_white: [0xf8fafc, .25, .6], crosswalk_yellow: [0xfacc15, .55, 0], copper_patina: [0x3e524b, .52, .65],
};
// couleurs du mobilier suisse (bible, section transit et mobilier)
export const PROPS = { bin: 0x14532d, hydrant: 0xeab308, post: 0xf2c200, blueZone: 0x1d4ed8, tl: 0x0055a4 };

// les 7 secteurs de la bible ; E/N = coordonnées LV95 données par la bible, inMap = dans la carte actuelle (±400 m)
export const SECTORS = [
  { id: 'flon', name: 'Le Flon', E: 2537950, N: 1152420, inMap: true,
    look: 'Entrepôts ferroviaires XIXe en brique et béton, cubes en verre miroir (Les Miroirs), acier Corten, toits-terrasses plats' },
  { id: 'riponne', name: 'Riponne et Cité', E: 2538220, N: 1152780, inMap: true,
    look: 'Esplanade minérale, Palais de Rumine en molasse, ruelles médiévales pavées de la Cité, Cathédrale gothique' },
  { id: 'stf', name: 'Saint-François et Rue de Bourg', E: 2538350, N: 1152180, inMap: true,
    look: 'Immeubles bancaires en pierre de taille, toits mansardés en ardoise, église au centre du rond-point' },
  { id: 'montbenon', name: 'Montbenon et Chauderon', E: 2537620, N: 1152250, inMap: true,
    look: 'Esplanade en terrasse, Palais de Justice à dôme, Casino, belvédère sur le Léman' },
  { id: 'gare', name: 'Gare et Sous-Gare', E: 2538180, N: 1151750, inMap: true,
    look: 'Gare CFF 1916 en pierre claire, marquises vert foncé, immeubles bourgeois 1900' },
  { id: 'ouchy', name: "Quais d'Ouchy", E: 2537750, N: 1150750, inMap: true,
    look: 'Promenade ocre, palaces Belle Époque, Château d’Ouchy, bateaux à roues à aubes' },
  { id: 'malley', name: 'Malley et Sébeillon', E: 2536300, N: 1152500, inMap: true,
    look: 'Halles industrielles, gare de marchandises, échangeur autoroutier' },
];

// quartiers de la zone jouable, dans le repère local du jeu (x vers l'est, z vers le sud), calés sur les vraies rues
// code : 0 centre, 1 Flon, 2 Cité, 3 Riponne, 4 Bourg / Saint-François, 5 Bel-Air, 6 Grand-Chêne, 7 Palud / Rôtillon,
// 8 Montbenon, 9 Chauderon (V12)
export const DISTRICTS = [
  { code: 1, name: 'Flon', rect: [-330, -95, 40, 235] },
  // V12 : prolongement ouest (Voie du Chariot, Port-Franc, Côtes-de-Montbenon), Montbenon et Chauderon
  { code: 1, name: 'Flon', rect: [-620, -380, -60, 125] },
  { code: 8, name: 'Montbenon', rect: [-660, -330, 125, 340] },
  { code: 9, name: 'Chauderon', rect: [-780, -380, -270, -60] },
  { code: 2, name: 'Cité', rect: [150, 330, -330, -20] },
  { code: 3, name: 'Riponne', circle: [-25, -195, 80] },
  { code: 4, name: 'Saint-François', rect: [-40, 340, 150, 330] },
  { code: 5, name: 'Bel-Air', rect: [-430, -180, -170, 40] },
  { code: 6, name: 'Grand-Chêne', rect: [-430, -95, 235, 430] },
  { code: 7, name: 'Palud', rect: [-170, 300, -150, 150] },
  // V14 : carte agrandie au sud (Gare, Sous-Gare, Ouchy) et à l'ouest (Sévelin, Prélaz, Malley)
  { code: 10, name: 'Gare', rect: [-380, 120, 420, 660] },
  { code: 11, name: 'Sous-Gare', rect: [-720, 170, 660, 1280] },
  { code: 12, name: 'Ouchy', rect: [-760, 200, 1280, 1800] },
  { code: 13, name: 'Sévelin', rect: [-1250, -740, -680, 40] },
  { code: 14, name: 'Prélaz', rect: [-1850, -1250, -680, 40] },
  { code: 15, name: 'Malley', rect: [-2600, -1850, -780, 40] },
];
// style par quartier : part de façades en molasse, part de toits en ardoise, part de volets peints,
// largeur des maisons (m, min et plage) le long d'une façade
export const STYLE = {
  0: { molasse: .22, slate: .32, shutters: .58, house: [9, 8] },
  1: { molasse: 0, slate: .2, shutters: 0, house: [20, 20] },
  2: { molasse: .25, slate: .12, shutters: .85, house: [6, 5] },
  3: { molasse: .75, slate: .6, shutters: .2, house: [16, 14] },
  4: { molasse: .6, slate: .78, shutters: .3, house: [11, 9] },
  5: { molasse: .45, slate: .45, shutters: .25, house: [14, 12] },
  6: { molasse: .5, slate: .6, shutters: .4, house: [12, 10] },
  7: { molasse: .2, slate: .3, shutters: .7, house: [7, 6] },
  8: { molasse: .7, slate: .6, shutters: .35, house: [18, 14] },
  9: { molasse: .3, slate: .3, shutters: .3, house: [16, 12] },
  10: { molasse: .55, slate: .55, shutters: .35, house: [16, 12] },
  11: { molasse: .35, slate: .45, shutters: .6, house: [14, 10] },
  12: { molasse: .4, slate: .5, shutters: .45, house: [22, 16] },
  13: { molasse: .15, slate: .15, shutters: .3, house: [18, 14] },
  14: { molasse: .1, slate: .25, shutters: .55, house: [15, 10] },
  15: { molasse: .05, slate: .1, shutters: .2, house: [24, 20] },
};
// V14 : stations du métro M2 (arrêts officiels, repère local) du lac à la Riponne
export const M2_STATIONS = [
  { id: 'ouchy', name: 'Ouchy–Olympique', x: -474, z: 1592 }, { id: 'jordils', name: 'Jordils', x: -410, z: 1319 },
  { id: 'delices', name: 'Délices', x: -361, z: 1087 }, { id: 'grancy', name: 'Grancy', x: -294, z: 765 },
  { id: 'gare', name: 'Lausanne-Gare', x: -231, z: 468 }, { id: 'flon', name: 'Lausanne-Flon', x: -196, z: 190 },
  { id: 'riponne', name: 'Riponne–M. Béjart', x: -43, z: -138 },
];
export function districtAt(x, z) {
  for (const d of DISTRICTS) {
    if (d.rect) { const [x0, x1, z0, z1] = d.rect; if (x >= x0 && x <= x1 && z >= z0 && z <= z1) return d; }
    else { const [cx, cz, r] = d.circle; if ((x - cx) ** 2 + (z - cz) ** 2 < r * r) return d; }
  }
  return { code: 0, name: 'Lausanne-Centre' };
}

// fontaines de Lausanne posées sur les vraies places (centre des places swissTLM3D) ; Palud = Fontaine de la Justice
export const FOUNTAINS = [
  { name: 'Fontaine de la Justice', x: 38, z: -3, justice: true },
  { name: 'Place de la Riponne', x: -11, z: -188 }, { name: 'Place de la Cathédrale', x: 211, z: -72 },
  { name: 'Place Saint-François', x: 49, z: 243 }, { name: 'Place Pépinet', x: -15, z: 76 },
  { name: 'Place de la Louve', x: -18, z: 25 }, { name: 'Place Madeleine', x: 71, z: -112 },
  { name: 'Place Centrale', x: -64, z: 107 }, { name: 'Place Bel-Air', x: -254, z: -42 },
  { name: 'Place Grand-Saint-Jean', x: -113, z: -5 }, { name: 'Place Marc-Louis-Arlaud', x: -42, z: -98 },
];
// grands axes parcourus par les trolleybus TL (lignes aériennes doubles)
export const TROLLEY_STREETS = new Set(['Rue du Grand-Pont', 'Rue Centrale', 'Place Saint-François', 'Rue de Genève', 'Rue Neuve',
  "Avenue de l'Université", 'Avenue Benjamin-Constant', 'Rue de la Paix', 'Place Bel-Air', 'Rue William-Haldimand', 'Pont Charles-Bessières',
  'Rue Pierre-Viret', 'Rue Saint-Laurent', 'Avenue de Montbenon', 'Rue du Grand-Chêne',
  // V14 : nouvelles lignes de la carte agrandie
  'Avenue de la Gare', 'Place de la Gare', "Avenue d'Ouchy", 'Avenue de Morges', 'Avenue de Provence', 'Avenue de Cour', 'Avenue de Rhodanie', 'Avenue du Théâtre', 'Rue du Petit-Chêne']);
