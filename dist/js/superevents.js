// CityLife (phase 2) : événements dynamiques (fourgon blindé, chute dans le vide, rival super-puissant)
// et réactions des civils selon ta réputation (acclamations, fuite, témoins qui appellent la Garde).
import { THREE, scene, camera, clamp, rand } from './core.js';
import { groundAt } from './world.js';
import { S, addMoney } from './game.js';
import { PEDS } from './npc.js';
import { HOSTILES, makeHostile } from './weapons.js';
import { addWanted } from './wanted.js';
import { makeHuman, animate } from './human.js';
import { supState, isOn, codeName } from './powers.js';
import { bossActive } from './boss.js';
import { addStyle, raceOn, activityBusy } from './activities.js';

let A = null, ready = false;
const evState = () => { const s = supState(); if (!s.ev) s.ev = { done: 0, failed: 0, saved: 0 }; return s.ev; };
const hero = () => supState().align === 'hero';
const karma = v => { const s = supState(); s.karma = clamp(s.karma + v, -100, 100); };
const pick = a => a[Math.random() * a.length | 0];

// ------------------------------------------------------------------ bulles au-dessus des têtes
const labels = []; let labelBox = null;
const V = new THREE.Vector3();
function say3d(x, y, z, txt, col = '#fff3cf', life = 2.4) {
  let l = labels.find(o => o.t <= 0);
  if (!l) { if (labels.length >= 8) l = labels[0]; else { const e = document.createElement('div'); e.className = 'flt'; labelBox.appendChild(e); l = { e }; labels.push(l); } }
  l.x = x; l.y = y; l.z = z; l.t = life; l.e.textContent = txt; l.e.style.color = col; l.e.style.display = '';
}
function labelsTick(dt) {
  for (const l of labels) {
    if (l.t <= 0) continue; l.t -= dt; l.y += dt * .4;
    V.set(l.x, l.y, l.z).project(camera);
    if (l.t <= 0 || V.z > 1) { l.e.style.display = 'none'; continue; }
    l.e.style.left = ((V.x + 1) / 2 * innerWidth) + 'px'; l.e.style.top = ((1 - V.y) / 2 * innerHeight) + 'px'; l.e.style.opacity = Math.min(1, l.t * 2);
  }
}

// ------------------------------------------------------------------ réactions des civils
let reactT = 0, witnessCd = 0, lastEn = 100;
const cheer = new Map(); // ped -> temps restant
function reactTick(dt) {
  const p = A.pl, s = supState();
  // les animations de foule passent après celles des passants
  for (const [q, t] of cheer) {
    const left = t - dt; if (left <= 0 || q.down || q.frozenT) { cheer.delete(q); if (!q.down && !q.role.stand) q.state = 'walk'; continue; }
    cheer.set(q, left);
    if (q.mode === 'cheer') { q.state = 'stand'; q.hm.g.rotation.y = Math.atan2(p.x - q.x, p.z - q.z); animate(q.hm, Math.sin(left * 9) > 0 ? 'jump' : 'idle', dt); }
    else { q.hm.g.rotation.y = Math.atan2(q.x - p.x, q.z - p.z); animate(q.hm, 'run', dt); }
  }
  witnessCd -= dt;
  const used = (s.spent || 0) - lastEn > 8; if (used) lastEn = s.spent || 0; // v53 : énergie illimitée
  reactT -= dt; if (reactT > 0 && !used) return; reactT = .5;
  if (!isOn() || A.inside()) return;
  const near = PEDS.filter(q => !q.down && !q.frozenT && q.hm.g.visible && Math.hypot(q.x - p.x, q.z - p.z) < (hero() ? 11 : 14));
  if (hero() && s.karma >= 15) {
    for (const q of near) if (!cheer.has(q) && cheer.size < 3 && Math.random() < .08) {
      q.mode = 'cheer'; cheer.set(q, 2.6);
      say3d(q.x, q.y + 2.1, q.z, pick(['Merci, ' + codeName() + ' !', 'Bravo !', 'C’est ' + codeName() + ' !', 'Notre héros !', 'Allez, ' + codeName() + ' !']), '#bfe8ff');
    }
  } else if (!hero() && s.karma <= -15) {
    for (const q of near) if (!cheer.has(q) && Math.random() < .2) {
      q.mode = 'flee'; q.dir = -(q.dir || 1); cheer.set(q, 3);
      if (Math.random() < .5) say3d(q.x, q.y + 2.1, q.z, pick(['Au secours !', 'C’est ' + codeName() + ' !', 'Fuyez !', 'Appelez la Garde !']), '#ffb0a8');
    }
  }
  // des témoins voient un pouvoir utilisé par un vilain : ils appellent la Garde
  if (used && !hero() && near.length >= 2 && witnessCd <= 0 && Math.random() < .35) {
    witnessCd = 35; addWanted(1, 'des témoins appellent la Garde');
    const q = near[0]; say3d(q.x, q.y + 2.1, q.z, 'J’appelle la Garde !', '#ffb0a8'); A.toast('Des témoins appellent la Garde', true);
  }
}

// ------------------------------------------------------------------ événements dynamiques
const RIVALS = ['Le Brise-Glace', 'Néon Rouge', 'Le Chacal du Lac', 'Mâchoire d’Acier', 'La Sirène d’Ouchy', 'Le Ferrailleur'];
let ev = null, evT = 50, banner = null, van = null;
const vanGeo = new THREE.BoxGeometry(2.3, 2.1, 5.2), vanMat = new THREE.MeshStandardMaterial({ color: 0xc9ccd2, metalness: .5, roughness: .45 });
const bagGeo = new THREE.SphereGeometry(.45, 10, 8), bagMat = new THREE.MeshStandardMaterial({ color: 0x3b5a2a, roughness: .8 });
function spot(minD, maxD) {
  const p = A.pl, a = rand(0, 6.28), d = rand(minD, maxD);
  const q = A.snapToWalk(p.x + Math.sin(a) * d, p.z + Math.cos(a) * d);
  return { x: q.x, z: q.z, y: groundAt(q.x, q.z, (q.y ?? 0) + 2) };
}
const CARD = ['nord', 'nord-est', 'est', 'sud-est', 'sud', 'sud-ouest', 'ouest', 'nord-ouest'];
const dirTo = (x, z) => { const p = A.pl, h = Math.atan2(x - p.x, -(z - p.z)); return CARD[Math.round(((h % 6.2832) + 6.2832) / .7854) % 8]; };

function startEvent(force) {
  const kind = force || pick(hero() ? ['fourgon', 'chute', 'rival', 'fourgon', 'chute'] : ['fourgon', 'rival', 'chute', 'fourgon']);
  const at = spot(45, 80);
  ev = { kind, ...at, t: kind === 'chute' ? 40 : kind === 'rival' ? 120 : 100, foes: [], state: 'go' };
  if (kind === 'fourgon') {
    van = new THREE.Mesh(vanGeo, vanMat); van.position.set(at.x, at.y + 1.05, at.z); van.rotation.y = rand(0, 6.28); van.castShadow = true; scene.add(van);
    const col = hero() ? 0xd84a4a : 0x3a6aff;
    for (let i = 0; i < 3; i++) { const q = A.snapToWalk(at.x + Math.cos(i * 2.1) * 5, at.z + Math.sin(i * 2.1) * 5); ev.foes.push(makeHostile(q.x, groundAt(q.x, q.z, (q.y ?? 0) + 2), q.z, col, { gang: 'sev', onKill: () => {} })); }
    ev.title = hero() ? 'Braquage d’un fourgon blindé' : 'Fourgon de fonds en livraison';
    ev.goal = () => hero() ? 'Neutralise les braqueurs' : 'Neutralise les convoyeurs, prends le butin';
  } else if (kind === 'chute') {
    const hm = makeHuman({ skin: rand(0, 6) | 0, hair: rand(0, 4) | 0, hairCol: rand(0, 5) | 0, beard: 0, build: 1, outfit: 5, shoes: 0, watch: false, chain: false });
    ev.y = at.y + 55; hm.g.position.set(at.x, ev.y, at.z); scene.add(hm.g); ev.hm = hm;
    ev.title = 'Un ouvrier tombe d’une grue !'; ev.goal = () => 'Rattrape-le en vol avant le sol';
  } else {
    const name = pick(RIVALS), q = at;
    const h = makeHostile(q.x, q.y, q.z, 0xb47cff, { gang: 'sev', hp: 450, alert: true, onKill: () => {}, look: { skin: 2, hair: 3, hairCol: 0, beard: 1, build: 2, outfit: 2, shoes: 0, watch: false, chain: true } });
    h.hm.g.scale.setScalar(1.2);
    const cg = new THREE.PlaneGeometry(.62, 1.2, 1, 6); cg.translate(0, -.6, 0);
    const cape = new THREE.Mesh(cg, new THREE.MeshStandardMaterial({ color: 0x4a1a7a, side: THREE.DoubleSide })); cape.position.set(0, .6, -.15); cape.rotation.x = .3; h.hm.torso.add(cape);
    ev.foes.push(h); ev.name = name; ev.max = 450;
    ev.title = 'Un rival super-puissant débarque : ' + name; ev.goal = () => 'Mets-le K.-O. (' + Math.max(0, Math.round(h.hp / ev.max * 100)) + ' %)';
  }
  A.toast(ev.title + ' · ' + dirTo(ev.x, ev.z).toUpperCase());
  banner.classList.remove('hidden');
}
function endEvent(ok, msg, money, k) {
  const e = ev; ev = null; banner.classList.add('hidden');
  const st = evState();
  if (ok) { st.done++; if (money) addMoney(money, e.title); if (k) karma(k); addStyle(300, 'Événement'); A.toast(msg + (money ? ' · +' + money.toLocaleString('fr-CH') + ' CHF' : '')); }
  else { st.failed++; A.toast(msg, true); }
  setTimeout(() => {
    for (const h of e.foes) { const i = HOSTILES.indexOf(h); if (i >= 0) HOSTILES.splice(i, 1); scene.remove(h.hm.g); }
    if (e.hm) scene.remove(e.hm.g); if (e.bag) scene.remove(e.bag);
    if (van && !ev) { scene.remove(van); van = null; }
  }, ok ? 9000 : 2000);
}
function eventTick(dt) {
  const p = A.pl;
  if (!ev) {
    if (S.state !== 'play' || A.inside() || !isOn() || bossActive() || raceOn() || activityBusy() || A.busyUI()) return;
    evT -= dt; if (evT <= 0) { evT = rand(70, 110); startEvent(); }
    return;
  }
  ev.t -= dt;
  const d = Math.hypot(p.x - ev.x, p.z - ev.z);
  if (ev.kind === 'fourgon') {
    const alive = ev.foes.filter(h => !h.dead).length;
    if (!alive && ev.state === 'go') {
      if (hero()) { endEvent(true, 'Fourgon sauvé, braqueurs neutralisés', 900, 6); return; }
      ev.state = 'loot'; ev.bag = new THREE.Mesh(bagGeo, bagMat); ev.bag.position.set(ev.x + 1.8, ev.y + .45, ev.z); scene.add(ev.bag); ev.goal = () => 'Prends le butin (sac vert)';
    }
    if (ev.state === 'loot' && Math.hypot(p.x - ev.bag.position.x, p.z - ev.bag.position.z) < 2.4 && !p.car) A.prompt('<b>E</b> prendre le butin', () => { if (ev && ev.state === 'loot') { addWanted(2, 'fourgon de fonds braqué'); karma(-6); endEvent(true, 'Butin du fourgon empoché', 1500, 0); } });
    if (ev && ev.state === 'go') ev.goal = () => (hero() ? 'Neutralise les braqueurs ' : 'Neutralise les convoyeurs ') + (3 - alive) + '/3';
  } else if (ev.kind === 'chute') {
    ev.y -= dt * 2.1; const gy = groundAt(ev.x, ev.z, ev.y + 1);
    ev.hm.g.position.set(ev.x, ev.y, ev.z); ev.hm.g.rotation.y += dt * 1.5; animate(ev.hm, 'jump', dt);
    if (Math.random() < dt * .7) say3d(ev.x, ev.y + 2.2, ev.z, pick(['À l’aide !', 'Je tombe !', 'Au secours !']), '#ffd36a', 1.4);
    if (Math.hypot(p.x - ev.x, p.z - ev.z) < 3.2 && Math.abs(p.y + 1 - (ev.y + 1)) < 3.2) {
      const ny = groundAt(p.x + 1.2, p.z, p.y + 1); ev.hm.g.position.set(p.x + 1.2, ny, p.z); ev.y = ny; animate(ev.hm, 'idle', 0);
      say3d(p.x + 1.2, ny + 2.2, p.z, 'Merci ! Tu m’as sauvé la vie !', '#bfe8ff', 3); evState().saved++;
      if (hero()) endEvent(true, 'Ouvrier rattrapé en plein vol', 700, 8); else endEvent(true, 'Tu le rattrapes… contre une « récompense »', 400, -2);
      return;
    }
    if (ev.y <= gy + .1) { ev.hm.g.position.y = gy; animate(ev.hm, 'fallen', 0); endEvent(false, 'Trop tard : l’ouvrier est tombé (il est blessé)'); return; }
  } else {
    const h = ev.foes[0];
    if (h.dead) { endEvent(true, ev.name + ' est K.-O.', 1000, hero() ? 5 : -5); return; }
    if (!h.frozenT && Math.hypot(p.x - h.x, p.z - h.z) > 5) { const dx = p.x - h.x, dz = p.z - h.z, l = Math.hypot(dx, dz); h.x += dx / l * 4.2 * dt; h.z += dz / l * 4.2 * dt; h.y = groundAt(h.x, h.z, h.y + 2); h.hm.g.position.set(h.x, h.y, h.z); }
    ev.x = h.x; ev.z = h.z;
  }
  if (ev && ev.t <= 0) { endEvent(false, ev.kind === 'rival' ? ev.name + ' repart dans la nuit' : 'Événement terminé sans toi'); return; }
  if (ev) {
    banner.querySelector('b').textContent = ev.title;
    banner.querySelector('span').textContent = ev.goal() + ' · ' + Math.round(d) + ' m ' + dirTo(ev.x, ev.z) + ' · ' + Math.ceil(ev.t) + ' s';
  }
}

export function initCityLife(api) {
  A = api; evState();
  labelBox = document.getElementById('hud');
  banner = document.createElement('div'); banner.id = 'sev'; banner.className = 'hidden'; banner.innerHTML = '<b></b><span></span>'; labelBox.appendChild(banner);
  lastEn = supState().spent || 0; ready = true;
}
export function cityLifeTick(dt) { if (!ready || !A) return; reactTick(dt); eventTick(dt); labelsTick(dt); }
export function cityLifeMini(dot) {
  if (!ev) return;
  const pulse = 4 + (performance.now() % 800) / 800 * 4;
  if (ev.kind === 'chute') dot(ev.x, ev.z, '#ffd36a', pulse);
  else for (const h of ev.foes) if (!h.dead) dot(h.x, h.z, '#ff4aff', pulse);
  if (ev.bag) dot(ev.bag.position.x, ev.bag.position.z, '#52d681', 6);
}
export function cityLifePanel() {
  const e = evState();
  return `<h4 class="emp-sub">Vie de la ville</h4><p style="color:var(--muted);margin:2px 0 6px">Événements réussis : ${e.done} · manqués : ${e.failed} · personnes rattrapées en vol : ${e.saved}. Toutes les 1 à 2 minutes, un événement surgit (fourgon blindé, chute d’une grue, rival super-puissant). Les civils t’acclament si tu es un héros reconnu, fuient et appellent la Garde si tu es un vilain redouté.</p>`;
}
export const EV_DBG = { ev: () => ev, start: k => startEvent(k), labels };
