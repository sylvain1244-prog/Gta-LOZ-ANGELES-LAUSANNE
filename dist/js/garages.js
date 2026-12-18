import {pactPrice,activePact} from './family-pacts.js';
// Garages-ateliers : 3 par ville (Lausanne, Montreux, Vevey, Villeneuve), icônes rondes sur les cartes,
// réparation, peinture, moteur, freins, pneus, néons, aileron, et sortie d'un véhicule possédé
import { THREE, scene } from './core.js';
import { S, save, addMoney } from './game.js';
import { MODELS, PAINTS, CARS, makeCar, spawnCar, placeCar, attachHeadlight } from './vehicle.js';
import { carPaint } from './materials.js';
import { W, groundAt } from './world.js';
import { PL } from './mission.js';
import { DEALERS } from './city.js';
import { phoneState } from './phone.js';
import { getToledoDoor } from './toledo-hall.js';
import { trCur, label } from './trains.js';
import { initStations, stationsTick, stationsMap } from './stations.js'; // v64 : stations-service et coin atelier du garage

const NOMS = {
  lausanne: ['Atelier du Flon', 'Garage de la Riponne', 'Carrosserie Saint-François'],
  montreux: ['Atelier du Casino', 'Garage des Palmiers', 'Carrosserie du Marché'],
  vevey: ['Garage de la Veveyse', 'Atelier Grande-Place', 'Carrosserie du Lac'],
  villeneuve: ['Garage Da Silva', 'Atelier du Port', 'Mécanique du Chablais'],
};
const KEY = 'lzs-atelier';
let T = {}; try { T = JSON.parse(localStorage.getItem(KEY)) || {}; } catch (e) {}
const sv = () => { if(A)save(A.pl,A.pl.car); };
const tune = k => {const P=phoneState();const p=P.toledoTune??={};return p[k]??=(T[k]?{...T[k]}:{mot:0,fr:0,pn:0,neon:null,ail:0});};
const LISTS = {}; let A = null, ov = null, townCars = [], lastId = null, dry = null, t0 = 0;
export function initGarages(api) { A = api; initStations(api); }
const cityId = () => { const c = trCur(); return c ? c.id : 'lausanne'; };

// ---------------------------------------------------------------- icônes (dessins originaux)
export function blip(c, x, y, r, type) {
  c.save(); c.translate(x, y); c.lineCap = c.lineJoin = 'round';
  c.fillStyle = '#10131a'; c.strokeStyle = type === 'garage' ? '#ffd23a' : type==='car'?'#75d6fa':'#f4f1ea'; c.lineWidth = r * .18;
  c.beginPath(); c.arc(0, 0, r, 0, 7); c.fill(); c.stroke();
  c.scale(r / 10, r / 10); c.fillStyle = c.strokeStyle = '#fff';
  if (type === 'garage') { // clé plate
    c.rotate(Math.PI / 4); c.lineWidth = 2.6; c.beginPath(); c.moveTo(0, -2); c.lineTo(0, 5); c.stroke();
    c.lineWidth = 2.2; c.beginPath(); c.arc(0, -3.6, 2.7, -Math.PI / 2 + .6, Math.PI * 1.5 - .6); c.stroke();
  } else if (type === 'gem') { // diamant (bijouterie)
    c.fillStyle = '#7fe4ff'; c.beginPath(); c.moveTo(-6, -2); c.lineTo(-3, -5); c.lineTo(3, -5); c.lineTo(6, -2); c.lineTo(0, 6); c.closePath(); c.fill();
  } else if (type === 'bed') { // lit (palace)
    c.fillStyle = '#ffd88a'; c.fillRect(-6, -4, 2, 9); c.fillRect(-6, 0, 12, 3); c.fillRect(4, 0, 2, 5); c.fillRect(-3.5, -2.5, 4, 2.5);
  } else if (type === 'fork') { // couverts (restaurant)
    c.lineWidth = 1.4; c.beginPath(); for (const x of [-5, -3, -1]) { c.moveTo(x, -6); c.lineTo(x, -2); } c.moveTo(-5, -2); c.lineTo(-1, -2); c.moveTo(-3, -2); c.lineTo(-3, 6); c.moveTo(3.5, 6); c.lineTo(3.5, -6); c.quadraticCurveTo(7, -3, 3.5, 1); c.stroke();
  } else { // voiture (concession)
    c.beginPath(); c.moveTo(-6, 2); c.lineTo(-5, -1); c.lineTo(-3, -4); c.lineTo(3, -4); c.lineTo(5, -1); c.lineTo(6, 2); c.closePath(); c.fill();
    for (const s of [-3.5, 3.5]) { c.beginPath(); c.arc(s, 3.2, 1.7, 0, 7); c.fill(); }
  }
  c.restore();
}
function iconSprite() {
  const cv = document.createElement('canvas'); cv.width = cv.height = 128; blip(cv.getContext('2d'), 64, 64, 56, 'garage');
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace;
  return new THREE.Sprite(new THREE.SpriteMaterial({ map: t, depthWrite: false }));
}

// ---------------------------------------------------------------- placement sur de vraies routes
function lausanneSpots() {
  const want = [PL.flon && [PL.flon.x - 30, PL.flon.z + 30], PL.riponne && [PL.riponne.x + 25, PL.riponne.z - 15], PL.stf && [PL.stf.x + 35, PL.stf.z + 20]].filter(Boolean);
  return want.map(([x, z]) => { const q = A.snapToCarRoad(x, z); return { x: q.x, z: q.z, h: q.h || 0 }; });
}
function townSpots(sc) {
  const cand = [];
  for (const r of sc.roadsD || []) {
    if (!r.p || r.p.length < 2 || /foot|path|steps|pedestrian|cycle|rail/.test(r.k || '') || (r.w || 5) < 4.5) continue;
    for (let i = 1; i < r.p.length; i++) {
      const [ax, az] = r.p[i - 1], [bx, bz] = r.p[i], x = (ax + bx) / 2, z = (az + bz) / 2, h = sc.hAt(x, z);
      if (h === null || h < .8 || h > 60 || Math.hypot(bx - ax, bz - az) < 6) continue;
      const d = Math.hypot(x - sc.spawn.x, z - sc.spawn.z); if (d > 15 && d < 420) cand.push({ x, z, h: Math.atan2(bx - ax, bz - az), d });
    }
  }
  if (!cand.length) return [];
  cand.sort((a, b) => a.d - b.d);
  const out = [cand[Math.min(cand.length - 1, 3)]];
  while (out.length < 3) { // les deux autres : le plus loin possible des précédents
    let best = null, bd = 0; for (const q of cand) { const d = Math.min(...out.map(o => Math.hypot(o.x - q.x, o.z - q.z))); if (d > bd) { bd = d; best = q; } }
    if (!best) break; out.push(best);
  }
  return out;
}
function floorY(x, z) { const c = trCur(); return c ? (c.floor(x, z) ?? c.Y) : groundAt(x, z); }
function build(id) {
  if (LISTS[id]) return LISTS[id];
  const sc = trCur(); if (id !== 'lausanne' && (!sc || !sc.hAt)) return [];
  const spots = id === 'lausanne' ? lausanneSpots() : townSpots(sc), parent = id === 'lausanne' ? scene : sc.g;
  return LISTS[id] = spots.map((q, i) => {
    const y = floorY(q.x, q.z), g = new THREE.Group(); g.position.set(q.x, y, q.z); parent.add(g);
    const ring = new THREE.Mesh(new THREE.CylinderGeometry(2.6, 2.6, 1.1, 28, 1, true), new THREE.MeshBasicMaterial({ color: 0xffd23a, transparent: true, opacity: .35, side: THREE.DoubleSide, depthWrite: false }));
    ring.position.y = .55; g.add(ring);
    const ic = iconSprite(); ic.scale.set(1.6, 1.6, 1); ic.position.y = 3.2; g.add(ic);
    const l = label(NOMS[id][i], '#ffd23a', 'rgba(10,12,18,.85)', 4.2); l.position.y = 4.5; g.add(l);
    return { ...q, y, name: NOMS[id][i], g, ic };
  });
}

// ---------------------------------------------------------------- améliorations
function neon(c, col) {
  if (c.neonM) { c.g.remove(c.neonM); c.neonM = null; }
  if (col === null || col === undefined) return;
  const m = new THREE.Mesh(new THREE.PlaneGeometry(c.M.wid + .7, c.M.len + .5), new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: .55, depthWrite: false, blending: THREE.AdditiveBlending }));
  m.rotation.x = -Math.PI / 2; m.position.y = .1; c.g.add(m); c.neonM = m;
}
function spoiler(c, on) {
  if (c.ailM) { c.chassis.remove(c.ailM); c.ailM = null; }
  if (!on || c.bike || c.M.bike) return;
  const g = new THREE.Group(), z = -c.M.len / 2 + .3, plank = new THREE.Mesh(new THREE.BoxGeometry(c.M.wid - .15, .06, .38), c.paint);
  plank.position.set(0, 1.28, z); g.add(plank);
  for (const s of [-.55, .55]) { const p = new THREE.Mesh(new THREE.BoxGeometry(.07, .4, .12), c.paint); p.position.set(s, 1.08, z); g.add(p); }
  c.chassis.add(g); c.ailM = g;
}
export function applyGarageTuning(c) {
  const t = tune(c.kind), B = MODELS[c.kind];
  c.M = { ...B, maxV: B.maxV * (1 + t.mot * .07), acc: B.acc * (1 + t.mot * .12), brake: B.brake * (1 + t.fr * .15), grip: B.grip * (1 + t.pn * .12) };
  neon(c, t.neon); spoiler(c, t.ail); c._atelier = true;
}
function repaint(c, col) {
  const m = carPaint(col), old = c.paint;
  c.chassis.traverse(o => { if (o.material === old) o.material = m; }); c.paint = m;
  phoneState().paint[c.kind] = col;
}
function bring(q, kind) {
  const id = cityId(), col = phoneState().paint[kind] ?? MODELS[kind].col ?? 0x3a3f48;
  for (const c of townCars) if (c !== A.pl.car) drop(c);
  const c = spawnCar(kind, q.x + Math.sin(q.h) * 5, q.z + Math.cos(q.h) * 5, q.h, { color: col, owner: 'player' });
  c.y = floorY(c.x, c.z); placeCar(c, 0); attachHeadlight(c); applyGarageTuning(c); c.atelierVille = id; townCars.push(c);
  A.toast('🔧 ' + MODELS[kind].name + ' est prête devant l’atelier');
}
function drop(c) { const i = CARS.indexOf(c); if (i >= 0) { scene.remove(c.g); CARS.splice(i, 1); } townCars = townCars.filter(o => o !== c); }

// ---------------------------------------------------------------- menu
function close() { if (ov) { ov.remove(); ov = null; } }
function menu(q, msg) {
  close(); ov = document.createElement('div');
  ov.style.cssText = 'position:fixed;inset:0;z-index:60;background:rgba(4,6,10,.6);display:flex;align-items:center;justify-content:center;font-family:"Barlow Condensed",system-ui,sans-serif';
  const box = document.createElement('div');
  box.style.cssText = 'width:min(430px,94vw);max-height:90vh;overflow:auto;background:#10131a;border:2px solid #ffd23a;border-radius:12px;padding:12px;color:#f4f1ea;font-size:17px;touch-action:pan-y';
  ov.appendChild(box); document.body.appendChild(ov); document.exitPointerLock?.();
  const el = (tag, css, txt, parent = box) => { const e = document.createElement(tag); e.style.cssText = css; if (txt) e.textContent = txt; parent.appendChild(e); return e; };
  const btn = (txt, fn, parent = box, css = '') => { const b = el('button', 'display:block;width:100%;margin:5px 0;padding:10px;border:0;border-radius:8px;background:#222836;color:#fff;font:inherit;text-align:left;' + css, txt, parent); b.type = 'button'; b.onclick = fn; return b; };
  const gp=n=>pactPrice(S,'garage',n);
  const pay = (price, why, fn, done) => () => { if (S.money < price) return menu(q, 'Pas assez de CHF'); addMoney(-price, why); fn(); sv(); menu(q, done); };
  el('div', 'font-size:23px;font-weight:700;color:#ffd23a', '🔧 ' + q.name);
  el('div', 'margin-bottom:6px;opacity:.85', 'CHF ' + S.money.toLocaleString('fr-CH') + (msg ? ' · ' + msg : ''));
  const c = A.pl.car;
  if (c) {
    const t = tune(c.kind);
    el('div', 'font-weight:700', MODELS[c.kind].name + ' · dégâts ' + Math.round(c.damage) + ' %');
    btn('Réparer · '+gp(200)+' CHF', pay(gp(200), 'Réparation', () => { c.damage = 0; const g = c.shell.geometry, o = g.userData.orig; if (o) { g.attributes.position.array.set(o); g.attributes.position.needsUpdate = true; g.computeVertexNormals(); } }, 'Comme neuve'));
    for (const [k, n, base] of [['mot', 'Moteur', 1200], ['fr', 'Freins', 600], ['pn', 'Pneus', 500]]) {
      const lv = t[k], price = gp(base * (lv + 1));
      btn(lv >= 3 ? n + ' · niveau 3 (max)' : n + ' niveau ' + (lv + 1) + ' · ' + price + ' CHF', lv >= 3 ? null : pay(price, n, () => { t[k]++; applyGarageTuning(c); }, n + ' amélioré'));
    }
    if (!c.M.bike) btn(t.ail ? 'Retirer l’aileron' : 'Aileron · '+gp(700)+' CHF', t.ail ? () => { t.ail = 0; applyGarageTuning(c); sv(); menu(q); } : pay(gp(700), 'Aileron', () => { t.ail = 1; applyGarageTuning(c); }, 'Aileron posé'));
    const row = title => { el('div', 'margin-top:8px', title); return el('div', 'display:flex;flex-wrap:wrap;gap:6px;margin-top:4px'); };
    const dot = (parent, col, name, fn) => { const b = btn('', fn, parent, `width:38px;height:38px;margin:0;border:2px solid #fff6;border-radius:50%;background:#${col.toString(16).padStart(6, '0')}`); b.setAttribute('aria-label', name); };
    const peint = row('Peinture · '+gp(150)+' CHF'); for (const [n, col] of PAINTS) dot(peint, col, n, pay(gp(150), 'Peinture ' + n, () => repaint(c, col), 'Peinture ' + n));
    const ne = row('Néons · '+gp(400)+' CHF'); for (const [n, col] of [['bleu', 0x20b0ff], ['rose', 0xff30b0], ['vert', 0x30ff70], ['rouge', 0xff3020], ['violet', 0x9040ff]]) dot(ne, col, n, pay(gp(400), 'Néons', () => { t.neon = col; applyGarageTuning(c); }, 'Néons ' + n));
    if (t.neon !== null) btn('Retirer les néons', () => { t.neon = null; applyGarageTuning(c); sv(); menu(q); });
  } else {
    el('div', '', 'Sortir un de tes véhicules (monte dedans, puis reviens dans le cercle pour le modifier) :');
    for (const k of phoneState().garage) if (MODELS[k]) btn('🚗 ' + MODELS[k].name, () => { close(); bring(q, k); });
  }
  btn('Fermer', close, box, 'text-align:center;background:#ffd23a;color:#10131a;font-weight:700');
}

// ---------------------------------------------------------------- boucle et cartes
export function garagesTick(dt) {
  if (!A) return;
  try { stationsTick(dt); } catch (e) { if (!window.__stErr) { window.__stErr = 1; console.warn('stations', e); } }
  const p = A.pl, id = cityId(), sc = trCur(); t0 += dt;
  if (id !== lastId) { close(); dry = null; for (const c of [...townCars]) if (c.atelierVille !== id) drop(c); lastId = id; }
  if (W.inside) return;
  if (p.car && p.car.owner === 'player' && !p.car._atelier && MODELS[p.car.kind]) applyGarageTuning(p.car);
  // dans les villes de la Riviera : le lac arrête aussi les voitures
  if (p.car && sc && sc.hAt) { const h = sc.hAt(p.car.x, p.car.z), c = p.car; if (h !== null && h >= .25) dry = { x: c.x, z: c.z }; else if (dry) { c.x = dry.x; c.z = dry.z; c.vx = c.vz = c.speed = 0; } }
  if (ov && p.car) { p.car.vx = p.car.vz = p.car.speed = 0; }
  if (id !== 'lausanne' && !NOMS[id]) return;
  for (const q of build(id)) {
    q.ic.position.y = 3.2 + Math.sin(t0 * 2.5) * .15;
    if (!ov && Math.hypot(p.x - q.x, p.z - q.z) < (p.car ? 4.5 : 3.2) && Math.abs(p.y - q.y) < 5 && (!p.car || Math.abs(p.car.speed) < 4))
      A.prompt('<b>E</b> 🔧 ' + q.name + (p.car ? ' · modifier ' + MODELS[p.car.kind].name : ' · sortir un véhicule'), () => menu(q));
  }
  // v67b : atelier de la concession Auto-Toledo (Riviera) : on y entre en voiture pour réparer, ou à pied pour se faire livrer un véhicule
  const q = dealerAtelier(id);
  if (q && !ov && Math.hypot(p.x - q.x, p.z - q.z) < (p.car ? 7 : 4.5) && Math.abs(p.y - q.y) < 5 && (!p.car || Math.abs(p.car.speed) < 4))
    A.prompt('<b>E</b> 🔧 ' + q.name + (p.car ? ' · réparer, améliorer' : ' · se faire livrer un véhicule'), () => menu(q));
}
const dealerAtelier = id => window.__G3V?.cities?.[id]?.concession?.atelier || null;
export const nearGarage = p => !W.inside && (LISTS[cityId()] || []).some(q => Math.hypot(p.x - q.x, p.z - q.z) < 5 && Math.abs(p.y - q.y) < 5);
// P : fonction (x, z) -> position sur le canevas ; r : rayon des icônes ; clamp : rayon du bord de la mini-carte
export function garagesMap(c, P, r, edge) {
  const id = cityId(), L = LISTS[id] || [];
  if (id === 'lausanne') for (const d of DEALERS) if (d.x !== undefined) blip(c, ...P(d.x, d.z), r, 'car');
  try { stationsMap(c, P, r, edge); } catch (e) {}
  for (const q of [...L, dealerAtelier(id)].filter(Boolean)) { let [x, y] = P(q.x, q.z); if (edge) { const l = Math.hypot(x, y); if (l > edge) { x *= edge / l; y *= edge / l; } } blip(c, x, y, r, 'garage'); }
}

export function openToledoTuning(R){
 close();const p=phoneState(),ids=p.garage.filter(k=>MODELS[k]);
 if(!ids.length){A.toast('Achète d’abord un véhicule au showroom Auto-Toledo.',true);return;}
 const previous=S.state;
 const wrap=document.createElement('div');wrap.setAttribute('role','dialog');wrap.setAttribute('aria-modal','true');wrap.setAttribute('aria-label',R.name);
 wrap.style.cssText='position:fixed;inset:0;z-index:65;display:grid;place-items:center;background:#070b13a8;padding:8px';
 const panel=document.createElement('section');panel.style.cssText='width:min(490px,96vw);max-height:90dvh;overflow:auto;background:#131f26;border:1px solid #e3bd84;color:#edf6ef;border-radius:14px;padding:16px;font:16px system-ui;touch-action:pan-y;';
 wrap.append(panel);document.body.append(wrap);document.exitPointerLock?.();S.state='toledo-tune';
 const release=()=>{removeEventListener('keydown',esc,true);wrap.remove();if(S.state==='toledo-tune')S.state=previous;};
 const esc=e=>{e.stopImmediatePropagation();if(e.key==='Escape'){e.preventDefault();release();}};
 addEventListener('keydown',esc,true);wrap.addEventListener('click',e=>{if(e.target===wrap)release();});
 let pick=ids[0],note='';
 const button=(label,fn,disabled=false)=>{const n=document.createElement('button');n.type='button';n.style.cssText='display:block;min-height:43px;width:100%;margin:6px 0;background:#273845;color:#f0e8d8;border:1px solid #51616b;border-radius:7px;font:inherit;text-align:left;padding:7px 11px;';n.textContent=label;n.disabled=disabled;n.onclick=fn;panel.append(n);return n;};
 const label=(txt,tag='p')=>{const e=document.createElement(tag);e.textContent=txt;panel.append(e);return e;};
 const update=()=>{for(const c of CARS.filter(c=>c.kind===pick&&c.owner==='player')){repaint(c,p.paint[pick]??MODELS[pick].col??0x315e92);applyGarageTuning(c);}R.setToledoPreview?.(pick,p.paint[pick]??MODELS[pick].col??0x315e92);};
 const gp=n=>pactPrice(S,'garage',n);
 const change=(price,what,f)=>{
   if(S.money<price){note='Solde insuffisant';draw();return;}
   const old=JSON.stringify(tune(pick)), oldMoney=S.money,oldPaint=p.paint[pick],oldLedger=S.ledger.length;
   const ts=tune(pick);f(ts);
   if(price)addMoney(-price,'Auto-Toledo · '+what);
   if(!save(A.pl,A.pl.car)){
     p.toledoTune[pick]=JSON.parse(old);S.money=oldMoney;S.ledger.length=oldLedger;if(oldPaint===undefined)delete p.paint[pick];else p.paint[pick]=oldPaint;
     note='Sauvegarde indisponible. Rien n’a été débité.';draw();return;
   }
   update();note=what+' · enregistré';draw();
 };
 function draw(){
   panel.replaceChildren();
   const head=label(R.name,'h2');head.style.color='#e9c888';head.style.margin='.25rem 0';
   label('Solde · '+S.money.toLocaleString('fr-CH')+' CHF'+(activePact(S)?.kind==='garage'?' · Pacte des Ateliers −12 %':''));
   const s=document.createElement('select');s.setAttribute('aria-label','Véhicule possédé');s.style.cssText='min-height:44px;max-width:100%;background:#253845;color:#fff;font:inherit;';
   for(const k of ids){const o=document.createElement('option');o.value=k;o.textContent=MODELS[k].name;s.append(o);}s.value=pick;s.onchange=()=>{pick=s.value;update();note='';draw();};panel.append(s);
   const t=tune(pick);
   for(const [k,n,base] of [['mot','Moteur',1200],['fr','Freins',600],['pn','Pneus',500]]){
     const lv=t[k]||0,price=gp(base*(lv+1));button(n+' · '+lv+'/3'+(lv>=3?'':' · '+price+' CHF'),()=>change(price,n,o=>o[k]=(o[k]||0)+1),lv>=3);
   }
   const palettes=document.createElement('select');palettes.setAttribute('aria-label','Couleur de carrosserie');palettes.style.cssText=s.style.cssText;
   for(const [name,c] of PAINTS){const o=document.createElement('option');o.textContent=name;o.value=c;palettes.append(o);}panel.append(palettes);
   button('Peindre · '+gp(150)+' CHF',()=>change(gp(150),'Peinture',()=>p.paint[pick]=Number(palettes.value)));
   button(t.neon==null?'Poser néon bleu · '+gp(400)+' CHF':'Retirer le néon · gratuit',()=>change(t.neon==null?gp(400):0,'Néon',o=>o.neon=o.neon==null?0x4fc4ff:null));
   if(!MODELS[pick].bike)button(t.ail?'Retirer l’aileron · gratuit':'Poser l’aileron · '+gp(700)+' CHF',()=>change(t.ail?0:gp(700),'Aileron',o=>o.ail=o.ail?0:1));
   const msg=label(note);msg.setAttribute('role','status');
   button('Sortir le véhicule devant le garage',()=>{release();A.deliverCar(pick,R.id);});
   button('Fermer',release);
 }
 update();draw();
}
export const toledoOldTuningIcons=()=> (LISTS[cityId()]||[]).map(q=>({id:'old_tune_'+q.name,name:q.name,x:q.x,z:q.z,t:'🔧',col:'#825018',big:true}));
