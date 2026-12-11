// v55 : salle d'exposition 3D des concessions (Hypercars du Léman, Moto Loz).
// La voiture tourne sur un plateau, on la fait pivoter au doigt, on choisit la teinte, puis on achète ou on se fait livrer.
// Rendu avec le renderer du jeu (pas de 2e contexte WebGL) dans la case « vue » ; le reste de l'écran est en HTML opaque.
import { THREE, renderer, clamp } from './core.js';
import { ENVTEX } from './materials.js';
import { MODELS, PAINTS, makeCar } from './vehicle.js';
import { DEALERS } from './city.js';
import { S, save, addMoney } from './game.js';
import { phoneState } from './phone.js';
import { cost } from './chars.js';
import {TOLEDO_IDS} from './toledo-vehicles.js';
import {getToledoDoor} from './toledo-hall.js';
import { SPECS } from './supercars.js';

let A = null;
export const SHOWROOM = { on: false, render: null };
const $ = id => document.getElementById(id);
const chf = v => 'CHF ' + Math.round(v).toLocaleString('fr-CH');
const hex = c => '#' + (c >>> 0).toString(16).padStart(6, '0');

let catalog=[],confirming=null;
let root, view, scn, cam, car = null, turn, cur = null, dealer = null, col = 0, ang = .7, dragX = null, spin = .25, prevState = 'play', zoom = 1;

function css() {
  if ($('sr-css')) return; const s = document.createElement('style'); s.id = 'sr-css';
  s.textContent = `
body.sr-open > *:not(#c):not(#sr):not(script):not(style){visibility:hidden!important}
#sr#sr#sr{visibility:visible!important}
#sr{position:fixed;inset:0;z-index:60;display:grid;grid-template-columns:1fr min(270px,44vw);grid-template-rows:1fr 58px;grid-template-areas:"view info" "list info";color:#f2efe8;font:13px/1.3 system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;padding:env(safe-area-inset-top) env(safe-area-inset-right) env(safe-area-inset-bottom) env(safe-area-inset-left);box-sizing:border-box}
#sr *{box-sizing:border-box}
#sr-view{grid-area:view;touch-action:none;cursor:grab;min-height:0;position:relative}
#sr-nav{position:absolute;left:9px;right:9px;top:50%;transform:translateY(-50%);display:flex;align-items:center;justify-content:space-between;pointer-events:none}
#sr-nav button,#sr-cancel{pointer-events:auto;min-width:44px;min-height:44px;background:#182735;border:1px solid #5d8697;border-radius:9px;color:#f4f6eb;font:700 16px system-ui}
#sr-count{align-self:flex-end;font-weight:800;color:#f0cd92;background:#151f2be8;padding:.29rem .55rem;border-radius:6px}
#sr-cancel{font-size:13px}
#sr-list{grid-area:list;display:flex;gap:6px;overflow-x:auto;overflow-y:hidden;align-items:center;padding:6px 8px;background:rgba(9,11,15,.94);border-top:1px solid rgba(91,208,255,.25);-webkit-overflow-scrolling:touch;scrollbar-width:thin}
#sr-list button{flex:none;display:flex;align-items:center;gap:6px;height:40px;padding:0 10px;border-radius:10px;border:1px solid rgba(255,255,255,.14);background:#161a20;color:#e9e6df;font:inherit;font-size:12px;white-space:nowrap;cursor:pointer}
#sr-list button.on{border-color:#5bd0ff;background:#1b2836;color:#fff}
#sr-list i{width:14px;height:14px;border-radius:50%;flex:none;box-shadow:inset 0 0 0 1px rgba(255,255,255,.35)}
#sr-info{grid-area:info;min-height:0;background:rgba(10,12,16,.97);border-left:1px solid rgba(91,208,255,.3);padding:8px 12px 10px;display:flex;flex-direction:column;gap:6px}
#sr-body{flex:1;min-height:0;overflow-y:auto;display:flex;flex-direction:column;gap:6px;-webkit-overflow-scrolling:touch;padding-right:2px}
#sr-top{display:flex;align-items:center;gap:8px}
#sr-top small{flex:1;min-width:0;color:#5bd0ff;text-transform:uppercase;letter-spacing:.06em;font-size:11px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
#sr-x{flex:none;width:34px;height:34px;border-radius:50%;border:1px solid rgba(255,255,255,.25);background:#1a1e24;color:#fff;font-size:16px;cursor:pointer}
#sr-name{margin:0;font-size:18px;line-height:1.15;font-weight:700}
#sr-insp{color:#a9b0b8;font-size:12px}
#sr-stats{display:grid;grid-template-columns:auto 1fr;gap:3px 10px;font-size:12px}
#sr-stats span{color:#8d949c}#sr-stats b{font-weight:600;text-align:right}
#sr-paints{display:flex;flex-wrap:wrap;gap:6px}
#sr-paints button{width:24px;height:24px;border-radius:50%;border:2px solid transparent;cursor:pointer;padding:0;box-shadow:inset 0 0 0 1px rgba(255,255,255,.3)}
#sr-paints button.on{border-color:#ffd36a}
#sr-buy{flex:none;display:flex;flex-direction:column;gap:5px;padding-top:6px;border-top:1px solid rgba(255,255,255,.08)}
#sr-buy .pr{display:flex;justify-content:space-between;align-items:baseline;gap:8px;font-size:11px;color:#a9b0b8}#sr-buy .pr span{flex:1;min-width:0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}#sr-buy .pr b{flex:none;white-space:nowrap}
#sr-buy .pr b{color:#fff;font-size:15px}
#sr-go{height:42px;border-radius:12px;border:0;background:linear-gradient(180deg,#5bd0ff,#2a8fc8);color:#061018;font:inherit;font-weight:700;font-size:14px;cursor:pointer}
#sr-go:disabled{background:#2a2f36;color:#7d848c;cursor:default}
#sr h5{margin:2px 0 0;font-size:11px;color:#8d949c;text-transform:uppercase;letter-spacing:.06em;font-weight:600}
@media (max-aspect-ratio:1/1){#sr{grid-template-columns:1fr;grid-template-rows:40vh 58px 1fr;grid-template-areas:"view" "list" "info"}#sr-info{border-left:0;border-top:1px solid rgba(91,208,255,.3)}}
@media (max-height:340px) and (min-aspect-ratio:1/1){#sr-name{font-size:15px}#sr-info{padding:6px 10px 8px;gap:4px}#sr-stats{font-size:11px;gap:2px 8px}#sr-go{height:34px}#sr-x{width:30px;height:30px}#sr{grid-template-rows:1fr 50px}#sr-list button{height:34px}}
`;
  document.body.appendChild(s);
}
function blobTex() { const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d'), g = x.createRadialGradient(64, 64, 6, 64, 64, 64); g.addColorStop(0, 'rgba(0,0,0,.85)'); g.addColorStop(.6, 'rgba(0,0,0,.45)'); g.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = g; x.fillRect(0, 0, 128, 128); return new THREE.CanvasTexture(c); }
function stage() {
  if (scn) return;
  scn = new THREE.Scene(); scn.background = new THREE.Color(0x14171c);
  cam = new THREE.PerspectiveCamera(32, 1, .1, 100);
  scn.add(new THREE.HemisphereLight(0xdfe8f5, 0x202326, 1.1));
  const key = new THREE.DirectionalLight(0xffffff, 2.4); key.position.set(4, 7, 5); scn.add(key);
  const rim = new THREE.DirectionalLight(0x9fd8ff, 1.4); rim.position.set(-5, 3, -6); scn.add(rim);
  const fill = new THREE.DirectionalLight(0xffe6c8, .7); fill.position.set(-4, 2, 5); scn.add(fill);
  turn = new THREE.Group(); scn.add(turn);
  const disc = new THREE.Mesh(new THREE.CylinderGeometry(3.4, 3.5, .08, 64), new THREE.MeshStandardMaterial({ color: 0x24282e, roughness: .35, metalness: .6 })); disc.position.y = -.04; turn.add(disc);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(3.45, .025, 6, 96).rotateX(Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0x5bd0ff })); ring.position.y = .005; scn.add(ring);
  const floor = new THREE.Mesh(new THREE.CircleGeometry(30, 48).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0x101215, roughness: .8 })); floor.position.y = -.08; scn.add(floor);
  const blob = new THREE.Mesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: blobTex(), transparent: true, depthWrite: false })); blob.position.y = .006; blob.name = 'blob'; turn.add(blob);
}
const models = id => id?.startsWith('toledo_') ? TOLEDO_IDS.filter(k=>MODELS[k]).map(k=>[k,MODELS[k]]) : Object.entries(MODELS).filter(([, M]) => M.dealer === id);
function cycle(n){if(catalog.length){const i=catalog.findIndex(([k])=>k===cur);show(catalog[(i+n+catalog.length)%catalog.length][0]);}}
function specOf(k) { return MODELS[k].spec || null; }
function show(k) {
  if(!catalog.some(([id])=>id===k))return;confirming=null;
  cur = k; const M = MODELS[k], P = phoneState();
  col = P.paint[k] ?? M.col ?? 0x9aa0a8;
  build(); fill();
  for (const b of root.querySelectorAll('#sr-list button')) { b.classList.toggle('on', b.dataset.k === k); if (b.dataset.k === k) b.scrollIntoView({ block: 'nearest', inline: 'center' }); }
}
function build() {
  if (car) { turn.remove(car.g); car.paint?.dispose?.(); car.headM?.dispose?.(); car.tailM?.dispose?.(); }
  car = makeCar(cur, col); turn.add(car.g); car.g.traverse(o => { if (o.isMesh) o.castShadow = false; });
  const M = MODELS[cur], L = M.len || 4.4, Wd = M.wid || 1.9, blob = turn.getObjectByName('blob'); blob.scale.set(Wd * 1.25, 1, L * 1.1);
  zoom = M.bike ? (Wd > 1 ? .62 : .5) : clamp(L / 4.5, .8, 1.25);
}
function fill() {
  const M = MODELS[cur], sp = specOf(cur), P = phoneState(), own = P.garage.includes(cur), pr = cost(M.price);
  $('sr-name').textContent = M.name;
  $('sr-count').textContent=(catalog.findIndex(([k])=>k===cur)+1)+' / '+catalog.length;
  $('sr-cancel').hidden=confirming!==cur;
  $('sr-insp').textContent = M.desc || (sp?.insp ? `D’après : ${sp.insp}${sp.years?' ('+sp.years+')':''}` : (M.bike ? 'Moto' : 'Voiture') + ' · Collection du Léman');
  const st = sp ? sp.stats : null, rows = [];
  if(st?.mot)rows.push(['Moteur',st.mot]);
  for(const [k,txt] of [['ch','Puissance'],['kmh','Vitesse max réelle'],['s100','0 à 100 km/h'],['kg','Poids']])if(Number.isFinite(st?.[k]))rows.push([txt,st[k].toLocaleString('fr-CH')+({ch:' ch',kmh:' km/h',s100:' s',kg:' kg'})[k]]);
  rows.push(['Dans le jeu', Math.round(M.maxV * 3.6) + ' km/h']);
  $('sr-stats').innerHTML = rows.map(([a, b]) => `<span>${a}</span><b>${b}</b>`).join('');
  const pal = [[sp ? 'Teinte d’origine' : 'Origine', M.col ?? 0x9aa0a8], ...PAINTS];
  $('sr-paints').innerHTML = pal.map(([n, c]) => `<button type="button" title="${n}" aria-label="${n}" data-c="${c}" class="${c === col ? 'on' : ''}" style="background:${hex(c)}"></button>`).join('');
  $('sr-pr').innerHTML = own ? '<span>Déjà dans ton garage</span><b>Livraison offerte</b>' : `<span>Tu as ${chf(S.money)}</span><b>${chf(pr)}</b>`;
  const go = $('sr-go'); go.textContent = own ? 'Me la faire livrer' : S.money >= pr ? 'Acheter et livrer' : 'Pas assez d’argent'; go.disabled = !own && S.money < pr;
  if(confirming===cur&&!own)go.textContent='Confirmer · '+chf(pr);
  if (M.bike && own) go.textContent = 'Me la faire livrer';
}
function buy() {
  const M = MODELS[cur], P = phoneState(), own = P.garage.includes(cur), pr = cost(M.price);
  if(!own&&S.money<pr)return;
  if(!own&&confirming!==cur){confirming=cur;fill();return;}
  const old={money:S.money,ledger:S.ledger.length,paint:P.paint[cur]};
  if(!own){addMoney(-pr,'Achat : '+M.name);P.garage.push(cur);}
  P.paint[cur]=col;
  if(save(A.pl,A.pl.car)===false){
    S.money=old.money;S.ledger.length=old.ledger;
    if(!own)P.garage.pop();if(old.paint===undefined)delete P.paint[cur];else P.paint[cur]=old.paint;
    A.toast('Sauvegarde indisponible. Aucun débit.',true);confirming=null;fill();return;
  }
  const k=cur,d=dealer;close();A.deliverCar(k,d);

}
function ui() {
  root = document.createElement('div'); root.id = 'sr';
  root.innerHTML = `<div id="sr-view"><div id="sr-nav"><button id="sr-prev" aria-label="Véhicule précédent">←</button><span id="sr-count" aria-live="polite"></span><button id="sr-next" aria-label="Véhicule suivant">→</button></div></div><div id="sr-list"></div>
  <div id="sr-info"><div id="sr-top"><small id="sr-dealer"></small><button id="sr-x" type="button" aria-label="Fermer">✕</button></div>
  <div id="sr-body"><h3 id="sr-name"></h3><div id="sr-insp"></div><h5>Teinte</h5><div id="sr-paints"></div><div id="sr-stats"></div></div>
  <div id="sr-buy"><div class="pr" id="sr-pr"></div><button id="sr-go" type="button"></button><button id="sr-cancel" type="button" hidden>Annuler</button></div></div>`;
  root.style.display = 'none'; document.body.appendChild(root);
  $('sr-x').onclick = close; $('sr-go').onclick = buy;
  $('sr-prev').onclick=()=>cycle(-1);$('sr-next').onclick=()=>cycle(1);$('sr-cancel').onclick=()=>{confirming=null;fill();};
  $('sr-list').onclick = e => { const b = e.target.closest('button'); if (b) show(b.dataset.k); };
  $('sr-paints').onclick = e => { const b = e.target.closest('button'); if (!b) return; col = +b.dataset.c; build(); fill(); };
  view = $('sr-view');
  view.addEventListener('pointerdown', e => { if(e.target.closest('button'))return;dragX = e.clientX; view.setPointerCapture(e.pointerId); spin = 0; });
  view.addEventListener('pointermove', e => { if (dragX === null) return; ang -= (e.clientX - dragX) * .012; dragX = e.clientX; });
  const up = () => { dragX = null; spin = .25; }; view.addEventListener('pointerup', up); view.addEventListener('pointercancel', up);
  view.addEventListener('wheel', e => { zoom = clamp(zoom * (e.deltaY > 0 ? 1.08 : .92), .35, 1.6); e.preventDefault(); }, { passive: false });
  addEventListener('keydown', e => { if (!SHOWROOM.on) return; if (e.key === 'Escape') close(); if(e.key==='ArrowLeft'||e.key==='ArrowRight')cycle(e.key==='ArrowLeft'?-1:1); e.stopPropagation(); if(e.key!=='Tab'&&e.key!=='Enter'&&e.key!==' ')e.preventDefault(); }, true);
  addEventListener('keyup', e => { if (SHOWROOM.on) { e.stopPropagation(); } }, true);
}
export function openShowroom(id, first) {
  const list = models(id); if (!list.length) return false; // seulement les concessions qui ont les nouveaux modèles
  if (!root) { css(); ui(); } stage();
  dealer = id; catalog=list; confirming=null;const D = getToledoDoor(id) || DEALERS.find(d => d.id === id);
  $('sr-dealer').textContent = D ? D.name : 'Concession';
  // les nouveaux modèles d'abord
  if(id.startsWith('toledo_'))list.sort((a,b)=>a[1].price-b[1].price);
  else list.sort((a, b) => (b[1].spec ? 1 : 0) - (a[1].spec ? 1 : 0));
  $('sr-list').innerHTML = list.map(([k, M]) => `<button type="button" data-k="${k}"><i style="background:${hex(phoneState().paint[k] ?? M.col ?? 0x9aa0a8)}"></i>${M.name}</button>`).join('');
  document.exitPointerLock?.(); prevState = S.state; S.state = 'shop'; SHOWROOM.on = true;
  root.style.display = ''; document.body.classList.add('sr-open');
  show(first && list.some(([k])=>k===first) ? first : list[0][0]);
  return true;
}
export function closeShowroom() { close(); }
function close() {
  if (!SHOWROOM.on) return; SHOWROOM.on = false; root.style.display = 'none'; document.body.classList.remove('sr-open');
  if (S.state === 'shop') S.state = prevState === 'shop' ? 'play' : prevState;
  if (car) { turn.remove(car.g); car.paint?.dispose?.(); car = null; }
}
SHOWROOM.render = dt => {
  if (!car) return;
  ang += spin * dt; turn.rotation.y = ang;
  const r = view.getBoundingClientRect(), w = Math.max(1, r.width), h = Math.max(1, r.height);
  const M = MODELS[cur], L = (M.len || 4.4) * zoom;
  cam.aspect = w / h; cam.fov = w / h < 1 ? 40 : 30; cam.updateProjectionMatrix();
  const d = (L * 1.05 + 1.2) / Math.tan(cam.fov * Math.PI / 360) / Math.min(1.6, Math.max(.75, cam.aspect)) * .52;
  cam.position.set(0, M.bike ? .9 + d * .22 : 1.0 + d * .2, d); cam.lookAt(0, M.bike ? .62 : .5, 0);
  if (ENVTEX.tex && scn.environment !== ENVTEX.tex) { scn.environment = ENVTEX.tex; }
  const H = innerHeight;
  renderer.setScissorTest(true); renderer.setViewport(r.left, H - r.bottom, w, h); renderer.setScissor(r.left, H - r.bottom, w, h);
  renderer.render(scn, cam);
  renderer.setScissorTest(false); renderer.setViewport(0, 0, innerWidth, innerHeight);
};
export function initShowroom(api) { A = api; }
// essai rapide (console) : __SR.open('hyper')
window.__SR = { open: (id, k) => openShowroom(id, k), close, SPECS };
