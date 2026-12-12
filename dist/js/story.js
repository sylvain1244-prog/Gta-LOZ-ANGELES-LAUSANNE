// StorySystem : la saga « Mafia Hero Lausanne » en 4 actes, les autres héros du Léman et les 6 Jetons du Léman.
// Posé par-dessus le mode Super : l'état vit dans S.sup.story (sauvegardé avec la partie).
import { THREE, scene, clamp } from './core.js';
import { W, groundAt } from './world.js';
import { S, addMoney } from './game.js';
import { PL } from './mission.js';
import { HOSTILES, makeHostile } from './weapons.js';
import { makeHuman, animate } from './human.js';
import { supState, isOn, codeName } from './powers.js';
import { initBoss, startBoss, bossTick, bossActive, bossMini, BOSSES } from './boss.js';

let A = null;
const GOLD = '#ffd36a';

// ------------------------------------------------------------------ les 4 actes
const ACTS = [
  { name: 'Acte I · Le Réveil au Flon', at: 'flon', menaces: 3, jet: 1,
    intro: 'Les néons du Flon clignotent sous la bise. Des hommes de main rôdent sous les ponts, et un premier Jeton du Léman brille quelque part dans le quartier.' },
  { name: 'Acte II · Tension à Saint-François', at: 'stf', menaces: 7, jet: 2,
    intro: 'Autour de Saint-François, les livraisons nocturnes attirent les familles. Ta réputation commence à faire parler la ville.' },
  { name: 'Acte III · L’Arrivée des Autres Héros', at: 'riponne', heroes: 2,
    intro: 'Ton nom résonne au-dessus du Léman : d’autres figures costumées sortent enfin de l’ombre. Va les trouver.' },
  { name: 'Acte IV · L’Éclipse sur le Léman', at: 'cath', menaces: 12, jet: 4,
    intro: 'Le ciel au-dessus de la Cité s’embrase. Héros protecteur ou maître du chaos, Lausanne attend ton verdict.' },
];
// ------------------------------------------------------------------ les autres héros (apparaissent selon ta progression)
const HEROES = [
  { id: 'aiguille', name: 'L’Aiguille d’Or', role: 'Vitesse et reconnaissance', score: 15, at: 'flon', dx: 26, dz: -18, col: 0xf1d9a0, cape: 0xd9a21a, outfit: 3,
    hero: 'Tu vas vite, mais le Flon a besoin d’yeux dans le ciel. Je couvre tes arrières sur les hauteurs.',
    villain: 'Tu as tous les pouvoirs, mais même un éclair peut être rattrapé. Ne brûle pas Lausanne.' },
  { id: 'boree', name: 'Borée du Léman', role: 'Cryo-gardien des quais', score: 38, at: 'stf', dx: -22, dz: 20, col: 0x67d8ff, cape: 0x1d5fae, outfit: 1,
    hero: 'Les eaux du Léman restent calmes tant que tu tiens la ligne. Utilise ton souffle glacé avec précision.',
    villain: 'Tu fais fondre l’équilibre de la ville. Prépare-toi à affronter le froid du lac.' },
  { id: 'eclipse', name: 'Éclipse de Sauvabelin', role: 'Ombre et foudre', score: 65, at: 'cath', dx: 18, dz: -26, col: 0xc06bff, cape: 0x3a0b5a, outfit: 0,
    hero: 'J’ai observé chacun de tes pas depuis Sauvabelin. Ton camp est clair : la ville te suit.',
    villain: 'Enfin quelqu’un qui ose faire trembler les familles. Montrons-leur ce qu’est un vrai règne.' },
];
// ------------------------------------------------------------------ 6 Jetons du Léman (2 sont en hauteur : il faut voler)
const JETONS = [
  { at: 'flon', dx: -30, dz: 14, air: 0 }, { at: 'riponne', dx: 20, dz: 10, air: 0 }, { at: 'stf', dx: 16, dz: -14, air: 0 },
  { at: 'cath', dx: -14, dz: 18, air: 0 }, { mid: ['flon', 'stf'], air: 36 }, { mid: ['riponne', 'cath'], air: 40 },
];

export function storyState() {
  const s = supState();
  if (!s.story) s.story = { act: 0, menaces: 0, jet: [], met: [], talked: [], done: false };
  return s.story;
}
const st = storyState;

let jetMeshes = [], heroObjs = [], ready = false, spawnT = 4, wave = [], counted = new WeakSet(), introShown = false, hudKey = '';

export function initStory(api) {
  A = api; initBoss(api);
  const geo = new THREE.OctahedronGeometry(.7, 0), mat = new THREE.MeshStandardMaterial({ color: 0xf1d9a0, emissive: 0xd9b46a, emissiveIntensity: .9, metalness: .7, roughness: .25 });
  const beamG = new THREE.CylinderGeometry(.18, .18, 60, 8, 1, true); beamG.translate(0, 30, 0);
  const beamM = new THREE.MeshBasicMaterial({ color: 0xffd36a, transparent: true, opacity: .22, depthWrite: false, blending: THREE.AdditiveBlending });
  JETONS.forEach((j, i) => {
    let x, z;
    if (j.mid) { const a = PL[j.mid[0]], b = PL[j.mid[1]]; x = (a.x + b.x) / 2; z = (a.z + b.z) / 2; }
    else { const q = A.snapToWalk(PL[j.at].x + j.dx, PL[j.at].z + j.dz); x = q.x; z = q.z; }
    const y = groundAt(x, z, 600) + (j.air || 1.3);
    const g = new THREE.Group(); g.position.set(x, y, z);
    const m = new THREE.Mesh(geo, mat); g.add(m);
    const b = new THREE.Mesh(beamG, beamM); b.position.y = -(j.air || 1.3); g.add(b);
    const light = new THREE.PointLight(0xffd36a, 3, 10, 2); g.add(light);
    scene.add(g); jetMeshes.push({ i, g, m, x, y, z, air: j.air });
  });
  HEROES.forEach(h => {
    const q = A.snapToWalk(PL[h.at].x + h.dx, PL[h.at].z + h.dz);
    const hm = makeHuman({ skin: 1, hair: 2, hairCol: 2, beard: 0, build: 1, outfit: h.outfit, shoes: 0, watch: false, chain: false });
    const cg = new THREE.PlaneGeometry(.62, 1.2, 1, 6); cg.translate(0, -.6, 0);
    const cape = new THREE.Mesh(cg, new THREE.MeshStandardMaterial({ color: h.cape, roughness: .7, side: THREE.DoubleSide })); cape.position.set(0, .6, -.15); cape.rotation.x = .2; hm.torso.add(cape);
    const em = new THREE.Mesh(new THREE.CircleGeometry(.075, 6), new THREE.MeshStandardMaterial({ color: h.col, emissive: h.col, emissiveIntensity: .8 })); em.position.set(0, .4, .135); hm.torso.add(em);
    const ring = new THREE.Mesh(new THREE.RingGeometry(.7, .95, 40).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: h.col, transparent: true, opacity: .6, depthWrite: false }));
    const y = groundAt(q.x, q.z, (q.y ?? 0) + 2);
    hm.g.position.set(q.x, y, q.z); ring.position.set(q.x, y + .08, q.z);
    hm.g.visible = ring.visible = false; scene.add(hm.g); scene.add(ring);
    heroObjs.push({ h, hm, ring, x: q.x, y, z: q.z, cape });
  });
  ready = true;
}

const actOf = () => ACTS[Math.min(st().act, ACTS.length - 1)];
const metN = () => st().talked.length;
function goalTxt() {
  const s = st(), a = actOf();
  if (s.done) return 'Saga terminée · ' + legend();
  if (bossPending()) return 'BOSS : ' + BOSSES[s.act].name + (bossActive() ? '' : ' (près de ' + PL[actOf().at].name + ')');
  const p = [];
  if (a.menaces) p.push('Menaces ' + Math.min(s.menaces, a.menaces) + '/' + a.menaces);
  if (a.jet) p.push('Jetons ' + Math.min(s.jet.length, a.jet) + '/' + a.jet);
  if (a.heroes) p.push('Héros rencontrés ' + Math.min(metN(), a.heroes) + '/' + a.heroes);
  return p.join(' · ');
}
const legend = () => supState().align === 'hero' ? 'Gardien du Léman' : 'Maître de Lausanne';
function actDone(a, s) {
  return (!a.menaces || s.menaces >= a.menaces) && (!a.jet || s.jet.length >= a.jet) && (!a.heroes || metN() >= a.heroes);
}
function progressScore() { const s = st(), k = supState().karma; return Math.abs(k) / 2 + s.menaces * 8 + s.jet.length * 10 + st().act * 6; }

// ------------------------------------------------------------------ menaces : groupes d'hommes de main liés à l'acte
function spawnWave() {
  const a = actOf(), base = PL[a.at]; if (!base) return;
  const ang = Math.random() * 6.28, cx = base.x + Math.cos(ang) * 22, cz = base.z + Math.sin(ang) * 22;
  const n = st().act >= 3 ? 4 : 3;
  for (let i = 0; i < n; i++) {
    const q = A.snapToWalk(cx + (i - 1) * 3, cz + (i % 2) * 3);
    wave.push(makeHostile(q.x, groundAt(q.x, q.z, (q.y ?? 0) + .5), q.z, 0xffd36a, { gang: 'story', onKill: () => { addMoney(120, 'Menace neutralisée'); A.toast('Menace neutralisée · +120 CHF'); } }));
  }
  A.toast(n + ' menaces repérées près de ' + base.name + ' (points rouges)');
}
function waveTick(dt) {
  const s = st(), a = actOf();
  // toutes les menaces neutralisées comptent, quel que soit le moyen (pouvoirs, armes, poings)
  for (const h of HOSTILES) if (h.dead && !counted.has(h)) { counted.add(h); if (!s.done && !h.noCount) s.menaces++; }
  for (let i = wave.length - 1; i >= 0; i--) { const h = wave[i]; if (h.dead && h.deadT > 12) { const k = HOSTILES.indexOf(h); if (k >= 0) HOSTILES.splice(k, 1); scene.remove(h.hm.g); wave.splice(i, 1); } }
  if (s.done || !a.menaces || s.menaces >= a.menaces || A.inside()) return;
  if (wave.some(h => !h.dead)) return;
  spawnT -= dt; if (spawnT <= 0) { spawnT = 25; if (!(window.__APPART && window.__APPART.TRD.cur)) spawnWave(); } // v50 : pas de menaces « près de Lausanne-Flon » quand on est à Vevey, Montreux…
}

// ------------------------------------------------------------------ boucle
let introWait = 0;
export function storyTick(dt) {
  if (!ready || !A) return;
  const s = st(), p = A.pl, on = isOn(), t = performance.now() * .001, inside = A.inside();
  // 12 déc. : une nouvelle partie commence à Ouchy avec Leïla ; l'Acte I attend la fin de l'arrivée
  if (!s.intro && S.state === 'play') introWait = (window.__APPART_HOLD || (S.sup && S.sup.arr && !S.sup.arr.seen)) ? 0 : introWait + dt;
  if (!s.intro && introWait > 2 && !A.busyUI() && S.state === 'play') { s.intro = 1; introShown = true; A.say([{ who: ACTS[0].name, col: GOLD, txt: ACTS[0].intro }, { who: 'Objectif', col: GOLD, txt: 'Neutralise 3 menaces et trouve 1 Jeton du Léman (losanges dorés sur la carte, avec un faisceau doré dans le ciel).' }]); }
  waveTick(dt);
  // jetons : rotation, collecte
  for (const j of jetMeshes) {
    const got = s.jet.includes(j.i); j.g.visible = !got && !inside;
    if (got || inside) continue;
    j.m.rotation.y += dt * 2; j.m.position.y = Math.sin(t * 2 + j.i) * .25;
    if (Math.hypot(p.x - j.x, p.z - j.z) < (j.air ? 3.5 : 2.4) && Math.abs(p.y + 1 - j.y) < (j.air ? 5 : 3)) {
      s.jet.push(j.i); addMoney(500, 'Jeton du Léman');
      A.toast('Jeton du Léman ' + s.jet.length + '/6 · +500 CHF'); A.shake && A.shake(.3);
      if (s.jet.length === 6) { supState().tokens = (supState().tokens || 0) + 1; addMoney(2000, 'Les 6 Jetons du Léman'); A.say([{ who: 'Jetons du Léman', col: GOLD, txt: 'Les six Jetons sont réunis. Le lac te reconnaît : +2 000 CHF et 1 point de pouvoir pour le magasin.' }]); }
    }
  }
  // héros : apparition selon la progression, dialogue quand on s'approche
  const sc = progressScore();
  for (const o of heroObjs) {
    const h = o.h;
    if (!s.met.includes(h.id) && sc >= h.score && on) {
      s.met.push(h.id); A.toast('Un autre héros est apparu : ' + h.name + ' (' + PL[h.at].name + ')');
    }
    const vis = s.met.includes(h.id) && !inside; o.hm.g.visible = o.ring.visible = vis; if (!vis) continue;
    const d = Math.hypot(p.x - o.x, p.z - o.z);
    if (d < 60) {
      o.hm.g.rotation.y = Math.atan2(p.x - o.x, p.z - o.z);
      o.hm.g.position.y = o.y + .35 + Math.sin(t * 1.6) * .15; // lévitation
      o.cape.rotation.x = .25 + Math.sin(t * 3) * .08; o.ring.material.opacity = .4 + Math.sin(t * 3) * .2;
      animate(o.hm, d < 8 ? 'talk' : 'idle', dt);
    }
    if (d < 5 && !s.talked.includes(h.id) && !A.busyUI() && !p.car) meet(o);
  }
  // passage d'un acte à l'autre
  bossTick(dt);
  if (!s.done && actDone(actOf(), s) && !A.busyUI() && !inside) { if ((s.bossBeat || 0) > s.act) advance(); else if (!bossActive()) bossFor(); }
  renderStory();
}
const bossPending = () => { const s = st(); return !s.done && actDone(actOf(), s) && (s.bossBeat || 0) <= s.act; };
function bossFor() {
  const s = st(), i = s.act, base = PL[actOf().at], a = Math.random() * 6.28;
  const q = A.snapToWalk(base.x + Math.cos(a) * 14, base.z + Math.sin(a) * 14);
  startBoss(i, q.x, q.z, def => {
    const hero = supState().align === 'hero', k = supState(), v = 1500 * (i + 1);
    s.bossBeat = i + 1; k.karma = clamp(k.karma + (hero ? 15 : -15), -100, 100); addMoney(v, 'Boss vaincu : ' + def.name);
    A.say([{ who: 'Boss vaincu', col: GOLD, txt: def.win + ' +' + v.toLocaleString('fr-CH') + ' CHF.' }]);
  });
}
function meet(o) {
  const s = st(), h = o.h, hero = supState().align === 'hero';
  s.talked.push(h.id);
  A.say([
    { who: h.name + ' · ' + h.role, col: '#' + h.col.toString(16).padStart(6, '0'), txt: '« ' + (hero ? h.hero : h.villain) + ' »' },
    { who: codeName(), col: GOLD, txt: hero ? 'Alors, on fait équipe ?' : 'Tu crois pouvoir m’arrêter ?', choices: [
      { txt: hero ? 'Faire équipe (+10 réputation de héros, +500 CHF)' : 'Le défier sur le terrain (+10 réputation de vilain, +500 CHF)', fn: () => { const k = supState(); k.karma = clamp(k.karma + (hero ? 10 : -10), -100, 100); addMoney(500, 'Rencontre : ' + h.name); A.toast(h.name + (hero ? ' rejoint ta cause' : ' recule devant toi') + ' · +500 CHF'); } },
      { txt: 'Passer ton chemin', fn: () => { A.toast(h.name + ' te salue de loin'); } },
    ] },
  ]);
}
function advance() {
  const s = st();
  const sp = supState(); sp.tokens = (sp.tokens || 0) + 1;
  if (s.act >= ACTS.length - 1) {
    s.done = true; addMoney(5000, 'Saga Mafia Hero Lausanne');
    A.say([{ who: 'Fin de la saga', col: GOLD, txt: 'Lausanne a choisi son camp : ' + codeName() + ' devient « ' + legend() + ' ». +5 000 CHF et 1 point de pouvoir. Mais au-dessus de la Cathédrale, le ciel gronde encore… L’histoire n’est pas finie.' }]);
    return;
  }
  s.act++; spawnT = 6; addMoney(1000, 'Acte terminé');
  const a = actOf();
  A.say([{ who: a.name, col: GOLD, txt: a.intro }, { who: 'Récompense', col: GOLD, txt: 'Acte terminé : +1 000 CHF et 1 point de pouvoir pour le magasin. Nouvel objectif : ' + goalTxt() + '.' }]);
}

// ------------------------------------------------------------------ HUD, mini-carte et tableau « Empire »
function renderStory() {
  const e = document.getElementById('sup-story'); if (!e) return;
  const s = st(), key = [s.act, s.done, s.menaces, s.jet.length, metN(), supState().align, bossPending(), bossActive()].join('|');
  if (key === hudKey) return; hudKey = key;
  e.innerHTML = '<b>' + (s.done ? 'Légende' : actOf().name.split(' · ')[0]) + '</b> ' + goalTxt();
}
export function storyMini(dot) {
  if (!ready) return; const s = st(); bossMini(dot);
  for (const j of jetMeshes) if (!s.jet.includes(j.i)) dot(j.x, j.z, '#ffd36a', j.air ? 5.5 : 4.5, true);
  for (const o of heroObjs) if (s.met.includes(o.h.id) && !s.talked.includes(o.h.id)) dot(o.x, o.z, '#' + o.h.col.toString(16).padStart(6, '0'), 6);
}
export function storyPanel() {
  const s = st();
  const acts = ACTS.map((a, i) => `<div class="sk"><span><b style="color:${i < s.act || s.done ? '#7fd08a' : i === s.act ? 'var(--gold)' : 'var(--muted)'}">${i < s.act || s.done ? '✓' : i === s.act ? '▶' : '○'}</b> ${a.name}</span><span style="color:var(--muted)">${i === s.act && !s.done ? goalTxt() : ''}</span><span></span></div>`).join('');
  const heroes = HEROES.map(h => `${h.name} : ${s.talked.includes(h.id) ? 'rencontré' : s.met.includes(h.id) ? 'présent à ' + PL[h.at].name : 'pas encore apparu'}`).join(' · ');
  return `<h4 class="emp-sub">La saga · ${s.done ? legend() : actOf().name}</h4>${acts}`
    + `<p style="color:var(--muted);margin:6px 0">Jetons du Léman : <b style="color:var(--gold)">${s.jet.length}/6</b> (losanges dorés sur la carte, 2 sont en hauteur) · Menaces neutralisées : ${s.menaces}<br>Autres héros : ${heroes}</p>`;
}
export const STORY_DBG = { jets: () => jetMeshes.map(j => ({ x: j.x, y: j.y, z: j.z, air: j.air })), heroes: () => heroObjs.map(o => ({ id: o.h.id, x: o.x, y: o.y, z: o.z })) };
