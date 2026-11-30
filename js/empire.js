// V17 : empire. Commerces à racheter (les vraies vitrines à enseigne parodique de la V15), caisse à encaisser
// sur place, améliorations, influence par quartier (les 15 quartiers de la carte), prise de contrôle,
// raids des familles rivales sur tes commerces et assauts que tu lances sur leurs quartiers.
import { THREE, scene, rand, pick, clamp, hash } from './core.js';
import { W, groundAt } from './world.js';
import { S, FACTIONS, addMoney, addRep, save } from './game.js';
import { DISTRICTS, districtAt } from './lausanne.js';
import { LIFE } from './streetlife.js';
import { makeHostile, removeHostile, HOSTILES, weapState } from './weapons.js';
import { addWanted } from './wanted.js';
import { perk, cost } from './chars.js';
import { receive } from './phone.js';
import { storyBusy } from './story.js';

let A = null;
// propriétaire de départ de chaque quartier (familles de game.js) et force de sa présence
const HOME = { 1: 'nc', 2: 'bl', 3: 'bl', 4: 'vs', 5: 'ng', 6: 'hs', 7: 'bl', 8: 'hs', 9: 'ng', 10: 'nc', 11: 'vs', 12: 'vs', 13: 'iw', 14: 'iw', 15: 'iw' };
const NAMES = {}; for (const d of DISTRICTS) NAMES[d.code] = d.name;
export const ZONES = []; // { code, name, x, z, rects }
const CAT = { cafe: [9000, 260], food: [12000, 330], shop: [16000, 420], bar: [22000, 560], lux: [38000, 900], bank: [60000, 1350] };
const DMUL = { 4: 1.4, 12: 1.35, 2: 1.15, 3: 1.1, 7: 1.15, 15: .8, 14: .8, 13: .85, 9: .9, 11: 1.05 };
export const BIZ = [];
const chf = v => Math.round(v).toLocaleString('fr-CH') + ' CHF';

export function empireState() {
  if (!S.x) S.x = {};
  if (!S.x.emp) S.x.emp = { own: {}, infl: {}, ctrl: {}, raidT: 240, log: [] };
  const E = S.x.emp; for (const z of ZONES) { if (E.infl[z.code] === undefined) E.infl[z.code] = 0; }
  return E;
}
const strength = code => 35 + (hash(code * 3.7) * 30 | 0); // 35 à 65
export const ownerOf = code => empireState().ctrl[code] ? 'me' : HOME[code];

export function initEmpire(api) {
  A = api;
  // zones : centre et rectangles de chaque quartier
  const by = new Map();
  for (const d of DISTRICTS) { if (!by.has(d.code)) by.set(d.code, []); by.get(d.code).push(d); }
  for (const [code, list] of by) {
    let sx = 0, sz = 0, n = 0; const rects = [];
    for (const d of list) { if (d.rect) { const [x0, x1, z0, z1] = d.rect; sx += (x0 + x1) / 2; sz += (z0 + z1) / 2; rects.push(d.rect); } else { const [cx, cz, r] = d.circle; sx += cx; sz += cz; rects.push([cx - r, cx + r, cz - r, cz + r]); } n++; }
    const q = A.snapToWalk(sx / n, sz / n);
    ZONES.push({ code, name: list[0].name, x: q.x, z: q.z, rects });
  }
  // commerces : vitrines à enseigne, au plus 2 par quartier, espacées de 60 m
  const shops = (LIFE.shops || []).slice().sort((a, b) => hash(a.x * .13 + a.z * .7) - hash(b.x * .13 + b.z * .7)), per = {};
  for (const s of shops) {
    const d = districtAt(s.x, s.z).code; per[d] = per[d] || 0; if (per[d] >= 2 || BIZ.length >= 30) continue;
    if (BIZ.some(b => Math.hypot(b.x - s.x, b.z - s.z) < 60 || b.name === s.name)) continue;
    const [p0, i0] = CAT[s.cat] || CAT.shop, m = DMUL[d] || 1;
    BIZ.push({ id: 'b' + Math.round(s.x) + '_' + Math.round(s.z), name: s.name, cat: s.cat, d, x: s.x, z: s.z, y: s.y, nx: s.nx, nz: s.nz, price: Math.round(p0 * m / 500) * 500, inc: Math.round(i0 * m / 10) * 10 });
    per[d]++;
  }
  empireState();
  for (const b of BIZ) makeSign(b);
  A.mapLayer && A.mapLayer(drawMap);
  return { zones: ZONES.length, biz: BIZ.length };
}
// plaque au sol devant la vitrine : blanche = à vendre, verte = à toi, rouge = saccagé
function makeSign(b) {
  const g = new THREE.Group(), y = groundAt(b.x, b.z);
  const ring = new THREE.Mesh(new THREE.RingGeometry(.9, 1.15, 24), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: .55, depthWrite: false, toneMapped: false, side: THREE.DoubleSide }));
  ring.rotation.x = -Math.PI / 2; ring.position.y = .06; g.add(ring);
  const c = document.createElement('canvas'); c.width = 256; c.height = 64; b.cv = c;
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(c), depthWrite: false, transparent: true })); sp.scale.set(2.6, .65, 1); sp.position.y = 3.4; g.add(sp);
  g.position.set(b.x, y, b.z); scene.add(g); b.g = g; b.ring = ring; b.sp = sp; paintSign(b);
}
function paintSign(b) {
  const E = empireState(), o = E.own[b.id], x = b.cv.getContext('2d');
  x.clearRect(0, 0, 256, 64); x.fillStyle = 'rgba(10,10,14,.7)'; x.fillRect(0, 6, 256, 52);
  const col = !o ? '#e8e4dc' : o.wreck ? '#e0453a' : '#52d681'; x.fillStyle = col; x.fillRect(0, 6, 8, 52);
  x.font = '600 22px Barlow Condensed, sans-serif'; x.fillStyle = '#efe6d6'; x.textBaseline = 'middle'; x.fillText(b.name, 16, 24);
  x.font = '500 17px Barlow Condensed, sans-serif'; x.fillStyle = col; x.fillText(!o ? 'À racheter · ' + chf(cost(b.price)) : o.wreck ? 'Saccagé · à réparer' : 'À toi · caisse ' + chf(o.cash || 0), 16, 46);
  b.sp.material.map.needsUpdate = true; b.ring.material.color.set(col);
}
const incomeOf = (b, o) => Math.round(b.inc * (1 + (o.reno || 0) * .25) * (empireState().ctrl[b.d] ? 1.15 : 1) * perk('income'));

// ------------------------------------------------------------------ simulation
let minT = 0, raid = null, assault = null, paintT = 0;
export function empireTick(dt) {
  if (!A) return; const E = empireState(), pl = A.pl;
  // caisses : chaque minute réelle = une heure d'activité ; plafond = 8 heures
  minT += dt;
  if (minT >= 60) {
    minT = 0; let tax = 0;
    for (const b of BIZ) { const o = E.own[b.id]; if (!o || o.wreck) continue; o.cash = Math.min(incomeOf(b, o) * 8, (o.cash || 0) + incomeOf(b, o)); }
    for (const z of ZONES) if (E.ctrl[z.code]) tax += 150;
    if (tax) { addMoney(Math.round(tax * perk('income')), 'Protection des quartiers'); A.toast('Quartiers contrôlés · +' + chf(tax * perk('income'))); }
  }
  paintT -= dt; if (paintT <= 0) { paintT = 1.5; for (const b of BIZ) { const d = Math.hypot(b.x - pl.x, b.z - pl.z); b.g.visible = d < 160; b.sp.visible = d > 3.5; if (d < 60) paintSign(b); } }
  raidTick(dt); assaultTick(dt);
  // interactions devant la vitrine
  if (pl.car || A.dialogOpen() || A.hasPrompt()) return;
  for (const b of BIZ) {
    if (Math.hypot(b.x - pl.x, b.z - pl.z) > 2.6) continue;
    const o = E.own[b.id];
    if (!o) { const p = cost(b.price); A.prompt('<b>E</b> racheter ' + b.name + ' · ' + chf(p) + ' · rapporte ' + chf(b.inc) + '/h', () => buy(b)); return; }
    if (o.wreck) { const rc = Math.round(b.price * .2); A.prompt('<b>E</b> réparer ' + b.name + ' · ' + chf(rc), () => repair(b, rc)); return; }
    A.prompt('<b>E</b> ' + b.name + ' · encaisser ' + chf(o.cash || 0) + ' · gérer', () => manage(b)); return;
  }
}
function buy(b) {
  const E = empireState(), p = cost(b.price); if (S.money < p) return A.toast('Pas assez d’argent : il faut ' + chf(p), true);
  addMoney(-p, 'Rachat : ' + b.name); E.own[b.id] = { cash: 0, reno: 0, sec: 0, t: Date.now() };
  influence(b.d, 22, 'rachat de ' + b.name); paintSign(b); save(A.pl, A.pl.car);
  A.toast(b.name + ' est à toi · ' + chf(b.inc) + ' par heure');
  if (Object.keys(E.own).length === 1) receive('aurelio', 'Un commerce à ton nom ? Bien. Les familles vont te tester : si on attaque une de tes vitrines, fonce la défendre.');
}
function repair(b, rc) { if (S.money < rc) return A.toast('Pas assez d’argent', true); addMoney(-rc, 'Réparation : ' + b.name); empireState().own[b.id].wreck = false; paintSign(b); A.toast(b.name + ' rouvre ses portes'); }
function manage(b) {
  const o = empireState().own[b.id], renoP = Math.round(b.price * .35 * (o.reno + 1)), secP = Math.round(b.price * .2 * (o.sec + 1));
  const cash = o.cash || 0;
  A.say([{ who: b.name, col: '#52d681', txt: 'Gérant : « La caisse contient ' + chf(cash) + '. Rénovation niveau ' + o.reno + '/2, sécurité niveau ' + o.sec + '/2. Recette : ' + chf(incomeOf(b, o)) + ' par heure. »', choices: [
    { txt: 'Encaisser ' + chf(cash), fn: () => { if (cash > 0) { addMoney(cash, 'Caisse : ' + b.name); o.cash = 0; A.toast('+' + chf(cash)); paintSign(b); } } },
    ...(o.reno < 2 ? [{ txt: 'Rénover (+25 % de recette) · ' + chf(renoP), fn: () => { if (S.money < renoP) return A.toast('Pas assez d’argent', true); addMoney(-renoP, 'Rénovation : ' + b.name); o.reno++; A.toast('Rénovation terminée'); } }] : []),
    ...(o.sec < 2 ? [{ txt: 'Sécurité (raids moins fréquents) · ' + chf(secP), fn: () => { if (S.money < secP) return A.toast('Pas assez d’argent', true); addMoney(-secP, 'Sécurité : ' + b.name); o.sec++; A.toast('Vigiles engagés'); } }] : []),
    { txt: 'Rien pour l’instant' }] }]);
}
function influence(code, v, why) {
  const E = empireState(); E.infl[code] = clamp((E.infl[code] || 0) + v, 0, 100);
  const z = ZONES.find(z => z.code === code); if (!z) return;
  if (!E.ctrl[code] && E.infl[code] >= strength(code)) { E.ctrl[code] = 1; A.toast('Tu contrôles ' + z.name + ' !'); addRep(HOME[code], -6); receive('aurelio', z.name + ' passe sous ton contrôle. Les ' + FACTIONS[HOME[code]].name + ' ne vont pas apprécier.'); }
  else if (E.ctrl[code] && E.infl[code] < strength(code) - 15) { E.ctrl[code] = 0; A.toast(z.name + ' t’échappe : ' + FACTIONS[HOME[code]].name + ' reprend la main', true); }
}

// ------------------------------------------------------------------ raids des familles rivales
function free() { return !storyBusy() && !S.mission.id && !A.busy() && !W.inside; }
function raidTick(dt) {
  const E = empireState(), owned = BIZ.filter(b => E.own[b.id] && !E.own[b.id].wreck);
  if (!raid) {
    if (!owned.length || !free() || assault || S.state !== 'play') return;
    E.raidT -= dt; if (E.raidT > 0) return;
    const b = pick(owned), o = E.own[b.id]; E.raidT = rand(260, 420) * (1 + o.sec * .6);
    if (Math.random() < o.sec * .25) { A.toast('Les vigiles de ' + b.name + ' ont fait fuir des rôdeurs'); return; }
    const f = HOME[b.d] === 'bl' && S.rep.bl > 20 ? 'ng' : HOME[b.d];
    raid = { b, f, t: 150, hostiles: [], started: false };
    A.toast(FACTIONS[f].name + ' attaquent ' + b.name + ' (' + NAMES[b.d] + ') !', true); A.alert && A.alert('⚠ RAID', FACTIONS[f].name + ' attaquent ' + b.name + ' · ' + Math.round(Math.hypot(b.x - A.pl.x, b.z - A.pl.z)) + ' m');
    receive('aurelio', 'Les ' + FACTIONS[f].name + ' s’en prennent à ' + b.name + '. Tu as deux minutes et demie.');
    A.setMarker(b.x, b.z, 0xe0453a); A.setObjective('Défends ' + b.name + ' contre les ' + FACTIONS[f].name, 'Guerre des gangs');
    return;
  }
  const pl = A.pl, b = raid.b, d = Math.hypot(pl.x - b.x, pl.z - b.z);
  if (!raid.started) { raid.t -= dt; A.timer(raid.t);
    if (d < 70) { raid.started = true; A.timer(null); const n = 3 + (Math.random() * 3 | 0), col = new THREE.Color(FACTIONS[raid.f].col).getHex();
      for (let k = 0; k < n; k++) { const q = A.snapToWalk(b.x + rand(-12, 12), b.z + rand(-12, 12)); raid.hostiles.push(makeHostile(q.x, groundAt(q.x, q.z), q.z, col, { gang: 'raid', alert: true, onKill: () => { addMoney(80, 'Butin'); } })); }
      ammo(); A.toast('Ils sont ' + n + ' devant la vitrine', true); }
    else if (raid.t <= 0) return endRaid(false);
    return;
  }
  const alive = raid.hostiles.filter(h => !h.dead).length; A.hint('Attaquants restants : ' + alive);
  if (!alive) endRaid(true); else if (d > 200) endRaid(false);
}
function endRaid(ok) {
  const E = empireState(), r = raid; raid = null; A.timer(null); A.setMarker();
  const hs = r.hostiles; setTimeout(() => hs.forEach(h => { if (HOSTILES.includes(h)) removeHostile(h); }), 15000);
  if (ok) { influence(r.b.d, 10); addRep(r.f, -4); addMoney(500, 'Raid repoussé'); A.toast('Raid repoussé · +500 CHF · influence +10 à ' + NAMES[r.b.d]); }
  else { E.own[r.b.id].wreck = true; E.own[r.b.id].cash = 0; influence(r.b.d, -15); paintSign(r.b); A.toast(r.b.name + ' a été saccagé. Répare-le sur place.', true); }
  A.setObjective(ok ? 'Ton empire tient bon' : 'Répare ' + r.b.name, 'Empire');
  save(A.pl, A.pl.car);
}
function ammo() { const w = weapState(); if ((w.ammo.vipere || 0) + (w.mag.vipere || 0) < 30) w.ammo.vipere = 30; }

// ------------------------------------------------------------------ assauts sur un quartier rival
export function launchAssault(code) {
  const E = empireState(), z = ZONES.find(z => z.code === code); if (!z || E.ctrl[code] || assault || raid) return false;
  if (!free()) { A.toast('Termine d’abord ce que tu as en cours', true); return false; }
  const price = 2500; if (S.money < price) { A.toast('Il faut ' + chf(price) + ' pour payer tes gars', true); return false; }
  addMoney(-price, 'Assaut : ' + z.name);
  assault = { z, prog: 0, total: 70, wave: 0, waves: 3, hostiles: [], f: HOME[code], go: false };
  A.setMarker(z.x, z.z, 0xe9b44c); A.setObjective('Assaut sur ' + z.name + ' : rejoins tes gars au point de ralliement', 'Guerre des gangs');
  A.toast('Assaut lancé sur ' + z.name + ' (' + FACTIONS[assault.f].name + ')'); return true;
}
function assaultTick(dt) {
  if (!assault) return; const a = assault, pl = A.pl, d = Math.hypot(pl.x - a.z.x, pl.z - a.z.z);
  if (!a.go) { if (d < 15) { a.go = true; ammo(); addWanted(1, 'fusillade'); A.toast('Tiens le quartier contre les ' + FACTIONS[a.f].name, true); } return; }
  if (d < 25) a.prog += dt; else if (d > 120) return endAssault(false);
  A.timer(Math.max(0, a.total - a.prog)); A.hint(d < 25 ? 'Tiens le point de ralliement' : 'Retourne au point de ralliement !');
  if (a.wave < a.waves && a.prog >= a.total * (a.wave + .1) / a.waves) {
    a.wave++; const col = new THREE.Color(FACTIONS[a.f].col).getHex();
    for (let k = 0; k < 2 + a.wave; k++) { const an = rand(0, 6.28), q = A.snapToWalk(a.z.x + Math.sin(an) * rand(24, 36), a.z.z + Math.cos(an) * rand(24, 36)); a.hostiles.push(makeHostile(q.x, groundAt(q.x, q.z), q.z, col, { gang: 'raid', alert: true })); }
    A.toast('Vague ' + a.wave + '/' + a.waves, true);
  }
  if (a.prog >= a.total) endAssault(true);
}
function endAssault(ok) {
  const a = assault; assault = null; A.timer(null); A.setMarker();
  const hs = a.hostiles; setTimeout(() => hs.forEach(h => { if (HOSTILES.includes(h)) removeHostile(h); }), 15000);
  if (ok) { influence(a.z.code, 45); addRep(a.f, -8); A.toast('Assaut réussi sur ' + a.z.name + ' · influence +45'); }
  else { influence(a.z.code, -5); A.toast('Assaut abandonné : ' + a.z.name, true); }
  A.setObjective(null); save(A.pl, A.pl.car);
}
// échec d'un raid ou d'un assaut quand on est interpellé ou K.-O.
export function empireBusted() { if (raid && raid.started) endRaid(false); if (assault) endAssault(false); }

// ------------------------------------------------------------------ affichage
function drawMap(c, P, z) {
  const E = empireState();
  for (const zo of ZONES) {
    const own = ownerOf(zo.code), col = own === 'me' ? '#e9b44c' : FACTIONS[own].col;
    c.globalAlpha = .1; c.fillStyle = col;
    for (const [x0, x1, z0, z1] of zo.rects) { const [a, b] = P(x0, z0), [e, f] = P(x1, z1); c.fillRect(a, b, e - a, f - b); }
    c.globalAlpha = 1;
    if (z >= 2) { const [x, y] = P(zo.x, zo.z); c.font = '600 12px Barlow Condensed, sans-serif'; c.lineWidth = 3; c.strokeStyle = '#000'; const t = zo.name + ' · ' + (own === 'me' ? 'à toi' : FACTIONS[own].name) + ' · ' + (E.infl[zo.code] || 0) + '/' + strength(zo.code); c.strokeText(t, x, y + 22); c.fillStyle = col; c.fillText(t, x, y + 22); }
  }
  for (const b of BIZ) { const o = E.own[b.id], [x, y] = P(b.x, b.z); c.fillStyle = !o ? '#e8e4dc' : o.wreck ? '#e0453a' : '#52d681'; c.strokeStyle = '#000'; c.lineWidth = 1.5; c.beginPath(); c.rect(x - 4, y - 4, 8, 8); c.fill(); c.stroke(); if (z >= 5) { c.fillStyle = '#efe6d6'; c.fillText(b.name, x, y - 7); } }
  if (raid) { const [x, y] = P(raid.b.x, raid.b.z); c.strokeStyle = '#e0453a'; c.lineWidth = 3; c.beginPath(); c.arc(x, y, 14, 0, 7); c.stroke(); }
}
export function empirePanel() {
  const E = empireState(), mine = BIZ.filter(b => E.own[b.id]);
  const inc = mine.filter(b => !E.own[b.id].wreck).reduce((a, b) => a + incomeOf(b, E.own[b.id]), 0), ctrl = ZONES.filter(z => E.ctrl[z.code]).length;
  let h = `<div class="sq"><b>${mine.length} commerce(s) sur ${BIZ.length} · ${ctrl} quartier(s) contrôlé(s) sur ${ZONES.length}</b><span>Recettes ${chf(inc)}/h · protection ${chf(ctrl * 150)}/h · plaques blanches devant les vitrines à racheter</span></div>`;
  h += mine.map(b => { const o = E.own[b.id]; return `<div class="sq"><b>${b.name} · ${NAMES[b.d]}</b><span>${o.wreck ? 'Saccagé, à réparer sur place' : 'Caisse ' + chf(o.cash || 0) + ' · ' + chf(incomeOf(b, o)) + '/h · rénovation ' + o.reno + ' · sécurité ' + o.sec}</span></div>`; }).join('');
  h += '<h4 class="emp-sub">Quartiers · influence / présence rivale</h4>' + ZONES.slice().sort((a, b) => a.code - b.code).map(z => {
    const own = ownerOf(z.code), can = own !== 'me' && !assault && !raid && (E.infl[z.code] || 0) >= 15;
    return `<div class="fac"><i style="background:${own === 'me' ? '#e9b44c' : FACTIONS[own].col}"></i><b>${z.name}</b><span>${own === 'me' ? 'Contrôlé par toi' : FACTIONS[own].name} · influence ${E.infl[z.code] || 0}/${strength(z.code)}</span>${can ? `<button class="btn small" data-assault="${z.code}" type="button">Assaut · 2 500 CHF</button>` : ''}</div>`;
  }).join('') + '<div class="sq"><span>Un assaut demande au moins 15 d’influence dans le quartier (rachète un commerce ou tiens une ruelle).</span></div>';
  return h;
}
export const EMPIRE = { get raid() { return raid; }, get assault() { return assault; }, influence, setRaidT: v => { empireState().raidT = v; } };
