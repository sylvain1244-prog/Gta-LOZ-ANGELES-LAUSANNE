// Un palace et une table gastronomique par ville (noms inventés), meublés avec la bibliothèque Home Sweet Home
import { S } from './game.js';
import { addInteriorDef, addInterior, INT, IH } from './interiors.js';
import { PL } from './mission.js';
import { trCur } from './trains.js';
import { meuble } from './meubles.js';
import { townDoor } from './bijoux.js';

const NOMS = {
  lausanne: ['Palace Beau-Lac', 'La Table du Grand-Chêne'],
  montreux: ['Palace des Cygnes', 'Le Belvédère'],
  vevey: ['Hôtel de la Coupole', 'Les Forges du Lac'],
  villeneuve: ['Auberge du Château', 'La Barque du Quai'],
};
const done = {}; let A = null;
export function initPalaces(api) { A = api; }
const cityId = () => { const c = trCur(); return c ? c.id : 'lausanne'; };
const eat = (hp, txt) => () => { S.hp = Math.min(100, S.hp + hp); S.stamina = 100; return txt; };

function palace(city) {
  addInteriorDef({
    id: 'pal_' + city, name: NOMS[city][0], hw: 7, hd: 5.5, H: 3.8, wall: 0x1d4a40, floor: 0x7a5a3a, ceil: 0xe8dcc4,
    acts: [
      { at: [3.8, 2.2], txt: 'un café au salon · 9 CHF', cost: 9, run: eat(10, 'Café servi sur plateau d’argent.') },
      { at: [-3.6, -2], txt: 'dormir dans la suite · 600 CHF', cost: 600, run: eat(100, 'Nuit de palace. Santé et endurance au maximum.') },
      { at: [3.2, -2.6], txt: 'un bain dans la salle de marbre', run: eat(15, 'Un bain chaud. Tu te sens neuf.') },
    ],
    build: R => {
      const M = (id, x, z, ry = 0, y = 0) => meuble(R.g, id, x, y, z, ry), S2 = (...b) => R.solids.push(b);
      // suite (fond gauche)
      M('hotel_lit', -3.8, -4, 0); M('hotel_chevet', -5.6, -4.9); M('hotel_chevet', -2, -4.9); M('hotel_commode', -6.5, -2, Math.PI / 2); M('hotel_lampe', -6.5, -4.8); M('hotel_tableau', -3.8, -5.42, 0, 1.8);
      S2(-5, -2.6, -5.5, -2.8); S2(-7, -6, -2.8, -1.2);
      // salle de bain (fond droit), derrière une cloison
      IH.box(R, .12, 3, 3.2, 0xe8e2d4, .8, 0, -3.9, {}, true);
      M('vasque_emeraude', 3.2, -4.9); M('miroir_emeraude', 3.2, -5.4, 0, 1.2); M('douche_emeraude', 5.9, -4.4); M('wc_emeraude', 1.6, -4.9);
      S2(2.4, 4, -5.5, -4.4); S2(5, 7, -5.5, -3.5);
      // salon
      M('hotel_tapis', 3.8, 1.2); M('hotel_meridienne', 6.1, 1.2, -Math.PI / 2); M('hotel_table_basse', 4.4, 1.2); M('hotel_bibliotheque', -6.6, 1.4, Math.PI / 2); M('hotel_desserte', 6.4, 3.8, -Math.PI / 2); M('tableau_emeraude', 6.92, 1.2, -Math.PI / 2, 1.7);
      S2(5.4, 7, 0, 2.4); S2(-7, -6.1, .5, 2.3);
      // réception
      IH.box(R, 2.4, 1.05, .7, 0x3a2416, -3.6, 0, 2.2, {}, true); IH.box(R, 2.5, .06, .8, 0xd0b060, -3.6, 1.05, 2.2, { m: .8, r: .3 });
      IH.npc(R, IH.LK({ outfit: 1, hair: 3 }), -3.6, 1.4, 0, 'idle');
      for (const x of [-1.8, 1.8]) IH.cyl(R, .22, 3.8, 0xe8e2d4, x, 0, .2, { r: .3 }, true);
    },
  });
}
function resto(city) {
  addInteriorDef({
    id: 'res_' + city, name: NOMS[city][1], hw: 6.5, hd: 5, H: 3.4, wall: 0x3a1f26, floor: 0x4a3424, ceil: 0x221a18,
    acts: [
      { at: [-2.8, 2.6], txt: 'le menu dégustation · 280 CHF', cost: 280, run: eat(100, 'Sept services, filet de perche du Léman et accord de vins. Santé au maximum.') },
      { at: [2.8, 2.6], txt: 'le plat du jour · 48 CHF', cost: 48, run: eat(40, 'Plat du jour parfait. Santé +40.') },
      { at: [0, -2.2], txt: 'saluer la cheffe', run: () => 'La cheffe : « Reviens avec du monde, la table du fond est à toi. »' },
    ],
    build: R => {
      const M = (id, x, z, ry = 0, y = 0) => meuble(R.g, id, x, y, z, ry);
      for (const [x, z] of [[-3.8, 1], [3.8, 1], [-3.8, -1.5], [3.8, -1.5]]) {
        M('hotel_table_repas', x, z); M('hotel_tabouret', x - 1.1, z); M('hotel_tabouret', x + 1.1, z);
        R.solids.push([x - .9, x + .9, z - .6, z + .6]);
      }
      // cuisine ouverte au fond
      IH.box(R, 6, 1, .5, 0x3a2416, 0, 0, -3.1, {}, true);
      M('hotel_cuisiniere', -1.2, -4.5); M('hotel_hotte', -1.2, -4.75, 0, 1.7); M('hotel_evier', .4, -4.5); M('hotel_garde_manger', 2.2, -4.55);
      IH.npc(R, IH.LK({ outfit: 2, hair: 4 }), 0, -3.8, 0, 'idle');
      M('hotel_desserte', -6, 3.4, Math.PI / 2); M('hotel_lampe', 5.9, 4.3); M('hotel_lampe', -5.9, -4.4); M('hotel_tableau', -6.42, 0, Math.PI / 2, 1.5); M('tableau_emeraude', 6.42, 0, -Math.PI / 2, 1.5); M('hotel_tapis', 0, 1.4);
    },
  });
}
function ensure(city) {
  if (done[city]) return;
  const sc = trCur();
  if (city !== 'lausanne' && !(sc && sc.hAt && sc.solids)) return;
  palace(city); resto(city);
  done[city] = [
    ['pal_', 130, PL.stf && { x: PL.stf.x - 60, z: PL.stf.z + 15 }, 'bed'],
    ['res_', 95, PL.cath && { x: PL.cath.x - 20, z: PL.cath.z + 35 }, 'fork'],
  ].map(([pre, dist, ref, icon]) => {
    const R = city === 'lausanne' ? ref && addInterior(pre + city, null, ref, 60) : addInterior(pre + city, townDoor(sc, dist), null);
    return R && { R, icon };
  }).filter(Boolean);
}
export function palacesTick() {
  if (!A) return;
  const city = cityId(); if (NOMS[city]) ensure(city);
  for (const k in done) for (const { R } of done[k]) if (INT.cur !== R) R.out.visible = k === 'lausanne' || k === city;
}
export function palacesMap(c, P, r, blip) { for (const { R, icon } of done[cityId()] || []) blip(c, ...P(R.x, R.z), r, icon); }
