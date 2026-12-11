import { prepareMobiverse } from './mobiverse.js';
import {THREE} from './core.js';
import {cabinetGlass,dressShop} from './shop-fitout.js';
// Bijouteries (noms inventés), une par ville : acheter, ou casser les vitrines puis écouler le butin dans un garage
import { S, addMoney } from './game.js';
import { addInteriorDef, addInterior, INT, IH } from './interiors.js';
import { addWanted } from './wanted.js';
import { PL } from './mission.js';
import { trCur } from './trains.js';
import { nearGarage } from './garages.js';
import { meuble } from './meubles.js';

const SHOPS = { lausanne: 'Joaillerie Delacrêt', montreux: 'Bijoux Belle-Rive', vevey: 'Écrin de la Veveyse', villeneuve: 'Orfèvre du Chablais' };
const CASES = [[-3, -1.8], [-1, -1.8], [1, -1.8], [3, -1.8]];
const done = {}, cool = {}; let A = null, sac = 0, fuite = 0, hud = null;
export function initBijoux(api) { A = api; }
const cityId = () => { const c = trCur(); return c ? c.id : 'lausanne'; };

function def(city) {
  const st = { broken: [], alarme: 0, gems: [], light: null };
  const reset = () => { st.broken = []; st.alarme = 0; for (const g of st.gems) g.visible = true; if (st.light) st.light.visible = false; };
  const acts = CASES.map(([x, z], i) => ({
    at: [x, z + .9], txt: 'casser la vitrine ' + (i + 1),
    when: () => !st.broken[i] && !(cool[city] > Date.now()),
    run: () => {
      if (!st.alarme) { st.alarme = 20; if (city === 'lausanne') addWanted(2, 'braquage de bijouterie'); }
      st.broken[i] = true; st.gems[i].visible = false; const v = 500 + Math.floor(Math.random() * 5) * 100; sac += v;
      return '💎 +' + v + ' CHF de bijoux dans le sac';
    },
  }));
  acts.push({ at: [3.4, 1], txt: 'acheter une montre · 900 CHF', cost: 900, when: () => !st.alarme, run: () => { S.hp = 100; return 'Montre au poignet. La classe, santé au maximum.'; } });
  addInteriorDef({
    id: 'bij_' + city, name: SHOPS[city], zone:city, recall:true, hw: 5, hd: 4, H: 3.4, wall: 0x14352e, floor: 0x2a221c, ceil: 0x1c1a18, acts,
    build: R => {
      dressShop(THREE,IH,R,'jewel',{trim:true});
      CASES.forEach(([x, z], i) => {
        IH.box(R, 1.3, .9, .8, 0x3a2416, x, 0, z, {}, true);
        IH.box(R, 1.2, .04, .7, 0xe8dcc0, x, .9, z);
        const g = IH.box(R, .6, .14, .3, [0x8ad8ff, 0xff4a6a, 0x4affa0, 0xffd23a][i], x, .96, z, { ei: 1.4, m: .6, r: .15 });
        st.gems[i] = g;
        cabinetGlass(THREE,R,x,z,1.26);
        IH.box(R, 1.25, .04, .75, 0xd0b060, x, 1.28, z, { m: .8, r: .3 });
      });
      const payCounter=IH.box(R,.8,1,1.8,0x4a2e1c,4.2,0,1,{},true);
      prepareMobiverse(R,'bijouterie_comptoir_1_6m',4.2,0,1,-Math.PI/2,{old:[payCounter]});
      prepareMobiverse(R,'kiosque_terminal',4.17,.95,1.42,-Math.PI/2);
      st.light = IH.box(R, 1.2, .15, .3, 0xff2020, 0, 3.15, 0, { e: 0xff2020, ei: 2.5, tm: false }); st.light.visible = false;
      IH.npc(R, IH.LK({ outfit: 1, hair: 2 }), 4.7, 1, -Math.PI / 2, 'idle');
      // décor : collection « Hôtel Émeraude » de la bibliothèque Home Sweet Home
      const M = (id, x, y, z, ry = 0) => meuble(R.g, id, x, y, z, ry);
      M('hotel_tapis', 0, .01, .8);
      M('hotel_bibliotheque', -3.4, 0, -3.65); M('hotel_garde_manger', 3.4, 0, -3.65);
      const central=IH.box(R,1.7,.82,.42,0x563928,0,0,-3.57);
      prepareMobiverse(R,'bijouterie_vitrine_murale_1_8m_miroir_bordeaux',0,0,-3.87,0,{old:[central]});
      prepareMobiverse(R,'bijouterie_fauteuil_champagne',-4.25,0,1,Math.PI/2);
      M('hotel_table_basse',-3.18,0,1.26);
      M('hotel_lampe', -4.5, 0, 3.2); M('hotel_lampe', 4.5, 0, -2.6);
      M('hotel_tableau', -4.92, 1.5, -.8, Math.PI / 2); M('tableau_emeraude', 4.92, 1.5, -.8, -Math.PI / 2);
      R.solids.push([-5, -3.7, .1, 2.3], [-4.6, -2.2, -4, -3.2], [2.2, 4.6, -4, -3.2], [-1, 1, -4, -3.2]);
    },
    onEnter: () => { reset(); if (cool[city] > Date.now()) A.toast('La boutique vient d’être braquée : vitrines vides pour l’instant'); },
    onLeave: () => {
      if (st.broken.some(Boolean)) { cool[city] = Date.now() + 5 * 60e3; fuite = 90; A.toast('🚨 Fuis ! Va dans un garage 🔧 pour écouler le butin'); }
      st.alarme = 0;
    },
    tick: dt => {
      if (!st.alarme || !st.broken.some(Boolean)) return;
      st.alarme -= dt; st.light.visible = Math.sin(performance.now() / 90) > 0;
      if (st.alarme <= 0 && sac) { sac = 0; st.alarme = .001; A.toast('Trop lent : le vigile reprend le sac. Sors !', true); }
    },
  });
}

// porte sur un vrai bâtiment de la ville
function inPoly(p, x, z) { let c = false; for (let i = 0, j = p.length - 1; i < p.length; j = i++) { const [xi, zi] = p[i], [xj, zj] = p[j]; if ((zi > z) !== (zj > z) && x < (xj - xi) * (z - zi) / (zj - zi) + xi) c = !c; } return c; }
export function townDoor(sc, dist = 60) {
  const polys = sc.solids.filter(s => s.poly), blocked = (x, z) => polys.some(s => x > s.bb[0] && x < s.bb[1] && z > s.bb[2] && z < s.bb[3] && inPoly(s.poly, x, z));
  let best = null, bd = 1e9;
  for (const s of polys) for (let k = 0, j = s.poly.length - 1; k < s.poly.length; j = k++) {
    const [ax, az] = s.poly[j], [cx, cz] = s.poly[k], ex = cx - ax, ez = cz - az, l = Math.hypot(ex, ez); if (l < 4) continue;
    const mx = (ax + cx) / 2, mz = (az + cz) / 2; let nx = ez / l, nz = -ex / l;
    if (inPoly(s.poly, mx + nx * .8, mz + nz * .8)) { nx = -nx; nz = -nz; }
    const x = mx + nx, z = mz + nz, h = sc.hAt(x, z), d = Math.abs(Math.hypot(x - sc.spawn.x, z - sc.spawn.z) - dist);
    if (h === null || h < 1.5 || d >= bd || blocked(x, z) || blocked(mx + nx * 3, mz + nz * 3) || INT.list.some(o => o.y > 300 && Math.hypot(o.x - x, o.z - z) < 20)) continue;
    bd = d; best = { x, z, y: sc.floor(x, z), wx: mx, wz: mz, nx, nz };
  }
  return best;
}
export function ensureJeweler(city) {
  if (!SHOPS[city] || city in done) return;
  const sc = trCur();
  if (city !== 'lausanne' && !(sc && sc.hAt && sc.solids)) return;
  def(city);
  done[city] = city === 'lausanne'
    ? PL.stf && addInterior('bij_lausanne', null, { x: PL.stf.x - 20, z: PL.stf.z - 10 }, 50)
    : addInterior('bij_' + city, townDoor(sc), null);
  const R=done[city];
  if(R&&city!=='lausanne'&&sc?.map){sc.g.add(R.out);sc.map.icons.push({id:R.id,x:R.x,z:R.z,t:'💎',col:'#27748d',name:R.name,big:true});}
}

export function bijouxTick(dt) {
  if (!A) return;
  const city = cityId(); if (SHOPS[city]) ensureJeweler(city);
  for (const k in done) if (done[k] && INT.cur !== done[k]) done[k].out.visible = k === city;
  if (!hud) { hud = document.createElement('div'); hud.style.cssText = 'position:fixed;left:50%;top:18%;transform:translateX(-50%);z-index:30;padding:5px 12px;border-radius:8px;background:rgba(120,10,20,.85);color:#fff;font:700 17px "Barlow Condensed",sans-serif;pointer-events:none;white-space:nowrap;display:none'; document.body.appendChild(hud); }
  if (fuite > 0 && !INT.cur) {
    fuite -= dt;
    if (nearGarage(A.pl)) { addMoney(sac, 'Butin écoulé au garage'); A.toast('💰 Butin écoulé : +' + sac + ' CHF'); sac = 0; fuite = 0; }
    else if (fuite <= 0) { sac = 0; A.toast('Butin perdu : le receleur est parti', true); }
  }
  const show = sac > 0; hud.style.display = show ? 'block' : 'none';
  if (show) hud.textContent = '💎 Sac ' + sac + ' CHF' + (fuite > 0 ? ' · garage 🔧 en ' + Math.ceil(fuite) + ' s' : '');
}
export function bijouxMap(c, P, r, blip) { const k = cityId(), R = done[k]; if (R) blip(c, ...P(R.x, R.z), r, 'gem'); }

export const jewelDoor = city => done[city] || null;
