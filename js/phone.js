// SmartphoneSystem « LEMAN-OS » : lanceur d'applications + MessageApp, Contacts, GPS, Banque & Empire, Garage, Équipement, Armes.
// Ouvert en exploration (Tab ou bouton Tél.) : le personnage sort son téléphone et s'arrête (semi-pause, le monde continue).
import { $, clamp } from './core.js';
import { S, FACTIONS, RANKS, addMoney, addRep, save } from './game.js';
import { ITEMS, SLOTS, eqState, prestige, discretion, protection, rewardBonus } from './equipment.js';
import { WEAPONS, WORDER, weapState, selectWeapon, renderWeapon } from './weapons.js';
import { MODELS, spawnCar, CARS, attachHeadlight } from './vehicle.js';
import { PL } from './mission.js';
import { QUESTS } from './content.js';
import { questStatus, sideActive } from './sidequest.js';
import { WANTED } from './wanted.js';

let A = null, app = 'home', thread = null;
export const PHONE = { open: false };

// ------------------------------------------------------------------ données
export const CONTACTS = {
  aurelio: { name: 'Aurelio Varenne', f: 'bl', role: 'Lieutenant, fils du chef' },
  vaucher: { name: 'Maître Vaucher', f: 'bl', role: 'Avocat d’affaires' },
  orsini: { name: 'Madame Orsini', f: 'vs', role: 'Cheffe du Velvet Syndicate' },
  notaire: { name: 'Le Notaire', f: 'hs', role: 'Helvetic Shadow' },
  horloger: { name: 'L’Horloger', f: 'hs', role: 'Contact anonyme · messages chiffrés' },
  saskia: { name: 'Reine Saskia', f: 'nc', role: 'Cheffe de la Night Crown' },
  ilyan: { name: 'Ilyan Rochat', f: 'ng', role: 'Chef des North Ghosts' },
  gunnar: { name: 'Gunnar Stalder', f: 'iw', role: 'Chef des Iron Wolves' },
};
// propriétés fictives dans les quartiers de la zone pilote (revenu par heure de jeu = 1 minute réelle)
export const PROPS = {
  p_studio: { name: 'Studio rue Centrale', at: 'flon', dx: 20, dz: 15, price: 8000, inc: 150 },
  p_lounge: { name: 'Lounge « Le Velours Noir »', at: 'flon', dx: -30, dz: -10, price: 18000, inc: 420 },
  p_galerie: { name: 'Galerie d’art Saint-François', at: 'stf', dx: 15, dz: 10, price: 32000, inc: 780 },
  p_appart: { name: 'Appartement de la Cité', at: 'cath', dx: -25, dz: 10, price: 45000, inc: 1100 },
  p_hotel: { name: 'Hôtel particulier de la Riponne', at: 'riponne', dx: 30, dz: -20, price: 90000, inc: 2400 },
};
export const GARAGE_SHOP = { valmont: { price: 0 }, citadine: { price: 9000 }, taxi: { price: 14000 } };

export function phoneState() {
  if (!S.phone) S.phone = { msgs: [], props: [], garage: ['valmont'], flags: {}, contract: null, incT: 0, n: 0 };
  return S.phone;
}
const rel = r => r >= 30 ? ['Allié', 'ok'] : r >= 10 ? ['Favorable', 'ok'] : r > -10 ? ['Neutre', ''] : r > -30 ? ['Méfiant', 'neg'] : ['Hostile', 'neg'];
const chf = v => 'CHF ' + Math.round(v).toLocaleString('fr-CH');
export const unread = () => phoneState().msgs.filter(m => m.from !== 'me' && !m.read).length;

// MessageApp : réception, historique, lu/non lu, réponses rapides, contrats
export function receive(th, text, opts = {}) {
  const P = phoneState(); P.n++;
  const m = { id: P.n, th, from: th, text, t: clockStamp(), read: false, enc: !!opts.enc, choices: opts.choices || null, done: false };
  P.msgs.push(m); A.toast('Nouveau message · ' + CONTACTS[th].name); badge(); if (PHONE.open && app === 'msgs') render();
  return m;
}
function clockStamp() { return A.clock(); }
function reply(m, ch) {
  const P = phoneState(); m.done = true; m.picked = ch.label;
  P.msgs.push({ id: ++P.n, th: m.th, from: 'me', text: ch.label, t: clockStamp(), read: true });
  ACTIONS[ch.act] && ACTIONS[ch.act](m);
  save(A.pl, A.pl.car); render();
}
const ACTIONS = {
  gps_vaucher: () => { if (A.places.vaucher) { A.setMarker(A.places.vaucher.x, A.places.vaucher.z, 0xd9b46a); A.toast('Itinéraire : Pont Bessières'); } },
  contract_hs: m => startContract(),
  refuse_hs: () => { addRep('hs', -2); },
  nc_pay: () => { if (S.money >= 500) { addMoney(-500, 'Excuses à la Night Crown'); addRep('nc', 6); later('saskia', 'Accepté. Le Flon garde la mémoire courte quand on paye.', 4); } else { A.toast('Pas assez de CHF', true); } },
  nc_ignore: () => { addRep('nc', -6); later('saskia', 'Comme tu voudras. Mes portiers ont ta photo.', 4); },
  orsini_yes: () => { addRep('vs', 3); },
};
const pending = [];
function later(th, text, sec, opts) { pending.push({ th, text, at: performance.now() + sec * 1000, opts }); }

// déclencheurs des messages (vérifiés chaque seconde)
let trigT = 0, playT = 0;
function triggers(dt) {
  const P = phoneState(), F = P.flags, done = (S.side?.done || []);
  playT += dt;
  for (let i = pending.length - 1; i >= 0; i--) if (performance.now() >= pending[i].at) { const p = pending.splice(i, 1)[0]; receive(p.th, p.text, p.opts); }
  if (!S.mission.id && !F.welcome && playT > 4) { F.welcome = 1;
    receive('aurelio', "Le Notaire t'a à l'œil, associé. Maître Vaucher a une course pour toi sur le Pont Bessières. Ne le fais pas attendre.", { choices: [{ label: 'J’y vais.', act: 'gps_vaucher' }, { label: 'Plus tard.', act: '' }] }); }
  if (done.includes('SQ_01_DESCENTE_DOSSIERS') && !F.vaucherThanks) { F.vaucherThanks = 1; later('vaucher', 'Les actes sont au coffre. Les North Ghosts vont chercher un coupable : garde la tête basse quelques jours.', 6); }
  if (!S.mission.id && !F.horloger && (done.length || playT > 240)) { F.horloger = 1;
    later('horloger', "Minuit moins le quart. Une enveloppe scellée attend sous les arcades du Palais de la Riponne. Porte-la au parvis de la Cathédrale en moins de deux minutes. Ne l'ouvre pas.", 8, { enc: true, choices: [{ label: 'Accepter le contrat', act: 'contract_hs' }, { label: 'Refuser', act: 'refuse_hs' }] }); }
  if (F.shotFlon && !F.ncWarn) { F.ncWarn = 1; later('saskia', "Des coups de feu dans MON Flon ? Tu me dois des excuses. 500 francs, ce soir.", 3, { choices: [{ label: 'Payer 500 CHF', act: 'nc_pay' }, { label: 'Ignorer', act: 'nc_ignore' }] }); }
  if (P.props.length && !F.firstProp) { F.firstProp = 1; later('orsini', 'On me dit que tu achètes des murs en ville. Le marbre te va bien. Garde-moi une table.', 5, { choices: [{ label: 'Toujours une table pour vous.', act: 'orsini_yes' }] }); }
}

// contrat Helvetic Shadow accepté depuis la messagerie
const C_PICK = 'Récupère l’enveloppe scellée sous les arcades de la Riponne', C_DROP = 'Dépose l’enveloppe sur le parvis de la Cathédrale';
function startContract() {
  const P = phoneState();
  if (S.mission.id || sideActive() || P.contract) { later('horloger', 'Tu es occupé. Le contrat reste ouvert, reviens vers moi.', 2, { enc: true, choices: [{ label: 'Accepter le contrat', act: 'contract_hs' }] }); return; }
  const r = A.snapToWalk(PL.riponne.x - 18, PL.riponne.z - 12);
  P.contract = { step: 'pick', x: r.x, z: r.z, t: 0 };
  A.setMarker(r.x, r.z, 0xe8e4dc); A.setObjective(C_PICK, 'Contrat · Helvetic Shadow');
  closePhone();
}
function contractTick(dt) {
  const P = phoneState(), c = P.contract; if (!c) return;
  const pl = A.pl;
  if (c.step === 'pick') {
    if (Math.hypot(pl.x - c.x, pl.z - c.z) < 3) { if (pl.car) A.hint('Descends pour prendre l’enveloppe'); else A.prompt('<b>E</b> prendre l’enveloppe scellée', () => { c.step = 'drop'; c.t = 120; const q = A.snapToWalk(PL.cath.x, PL.cath.z); c.x = q.x; c.z = q.z; A.setMarker(q.x, q.z, 0xe8e4dc); A.setObjective(C_DROP, 'Contrat · Helvetic Shadow'); A.toast('Deux minutes. Pas une de plus.'); }); }
  } else if (c.step === 'drop') {
    c.t -= dt; A.timer(c.t);
    if (Math.hypot(pl.x - c.x, pl.z - c.z) < 4 && (!pl.car || Math.abs(pl.car.speed) < 3)) {
      const cash = Math.round(1800 * (1 + rewardBonus()));
      addMoney(cash, 'Contrat Helvetic Shadow'); addRep('hs', 6); P.contract = null; A.timer(null); A.setMarker(); A.setObjective(null);
      A.toast('Contrat rempli · +' + cash.toLocaleString('fr-CH') + ' CHF · Helvetic Shadow +6');
      later('horloger', 'Reçu. Le virement est fait. Tu sais rester invisible quand il le faut.', 3, { enc: true }); save(pl, pl.car);
    } else if (c.t <= 0) { P.contract = null; A.timer(null); A.setMarker(); A.setObjective(null); addRep('hs', -3); A.toast('Contrat échoué · l’enveloppe a été récupérée par quelqu’un d’autre', true); }
  }
}

// revenus passifs (chaque minute réelle = 1 heure de jeu)
function income(dt) {
  const P = phoneState(); if (!P.props.length) return;
  P.incT += dt; if (P.incT < 60) return; P.incT = 0;
  const v = P.props.reduce((a, k) => a + PROPS[k].inc, 0); addMoney(v, 'Revenus des propriétés'); A.toast('Revenus encaissés · +' + v.toLocaleString('fr-CH') + ' CHF');
}

// ------------------------------------------------------------------ interface
export function initPhone(api) {
  A = api;
  const el = document.createElement('div'); el.id = 'phone'; el.className = 'hidden';
  el.innerHTML = '<div class="ph-top"><span id="ph-clock"></span><b>LEMAN-OS</b><span id="ph-sig">●●●○</span></div><div class="ph-head"><button id="ph-back" type="button">‹</button><span id="ph-title"></span><button id="ph-close" type="button">✕</button></div><div id="ph-body"></div><div class="ph-home"><button id="ph-homeb" type="button" aria-label="Accueil"></button></div>';
  document.body.appendChild(el);
  $('ph-close').onclick = closePhone; $('ph-homeb').onclick = () => go('home'); $('ph-back').onclick = () => go(thread ? 'msgs' : 'home', null);
  el.addEventListener('pointerdown', e => e.stopPropagation());
  badge();
}
export function togglePhone() { PHONE.open ? closePhone() : openPhone(); }
export function openPhone(a) { if (S.state !== 'play' || A.dialogOpen()) return; PHONE.open = true; document.exitPointerLock?.(); $('phone').classList.remove('hidden'); document.body.classList.add('phoneon'); go(a || 'home'); }
export function closePhone() { PHONE.open = false; $('phone').classList.add('hidden'); document.body.classList.remove('phoneon'); thread = null; A.onPhoneClose && A.onPhoneClose(); }
function go(a, th) { app = a; thread = th === undefined ? thread : th; if (a !== 'msgs') thread = null; render(); }
function badge() { const n = unread(); document.querySelectorAll('.ph-badge').forEach(b => { b.textContent = n || ''; b.classList.toggle('on', n > 0); }); }

const APPS = [['msgs', 'Messages', '✉'], ['contacts', 'Contacts', '☏'], ['gps', 'GPS', '⌖'], ['bank', 'Banque & Empire', '₣'], ['garage', 'Garage', '⛟'], ['equip', 'Équipement', '◈'], ['arms', 'Armes', '⌁']];
function render() {
  if (!PHONE.open) return;
  const b = $('ph-body'), P = phoneState();
  $('ph-clock').textContent = A.clock();
  $('ph-back').style.visibility = app === 'home' ? 'hidden' : 'visible';
  const T = { home: 'Accueil', msgs: thread ? CONTACTS[thread].name : 'Messages', contacts: 'Contacts', gps: 'GPS · Loz’Angeles', bank: 'Banque & Empire', garage: 'Garage', equip: 'Équipement', arms: 'Armes' };
  $('ph-title').textContent = T[app];
  let h = '';
  if (app === 'home') {
    h = '<div class="ph-wall"><div class="ph-big">' + A.clock() + '</div><div class="ph-sub">' + chf(S.money) + ' · ' + RANKS[S.rank] + (WANTED.level ? ' · <span class="neg">recherche ' + '★'.repeat(WANTED.level) + '</span>' : '') + '</div></div><div class="ph-grid">' +
      APPS.map(([k, n, ic]) => `<button class="ph-app" data-app="${k}" type="button"><i>${ic}</i><span>${n}</span>${k === 'msgs' && unread() ? '<em>' + unread() + '</em>' : ''}</button>`).join('') + '</div>';
  }
  if (app === 'msgs' && !thread) {
    const ths = [...new Set(P.msgs.map(m => m.th))].reverse();
    h = ths.length ? ths.map(th => { const ms = P.msgs.filter(m => m.th === th), last = ms[ms.length - 1], u = ms.filter(m => m.from !== 'me' && !m.read).length, c = CONTACTS[th];
      return `<button class="ph-row" data-th="${th}" type="button"><i style="background:${FACTIONS[c.f].col}"></i><div><b>${c.name}</b><span>${last.enc && !last.decoded ? '▒▒▒ message chiffré ▒▒▒' : esc(last.text).slice(0, 60)}</span></div><small>${last.t}${u ? '<em>' + u + '</em>' : ''}</small></button>`; }).join('') : '<p class="ph-empty">Aucun message.</p>';
  }
  if (app === 'msgs' && thread) {
    const ms = P.msgs.filter(m => m.th === thread);
    ms.forEach(m => { if (m.from !== 'me' && (!m.enc || m.decoded)) m.read = true; });
    h = '<div class="ph-chat">' + ms.map(m => {
      if (m.from === 'me') return `<div class="bub me">${esc(m.text)}<small>${m.t}</small></div>`;
      const body = m.enc && !m.decoded ? `<span class="enc">${scramble(m.text)}</span><button class="ph-btn" data-dec="${m.id}" type="button">Déchiffrer</button>` : esc(m.text);
      const ch = m.choices && !m.done && (!m.enc || m.decoded) ? '<div class="ph-ch">' + m.choices.map((c, i) => `<button class="ph-btn" data-m="${m.id}" data-c="${i}" type="button">${esc(c.label)}</button>`).join('') + '</div>' : '';
      return `<div class="bub">${body}<small>${m.t}${m.from !== 'me' ? (m.read ? ' · lu' : ' · non lu') : ''}</small>${ch}</div>`;
    }).join('') + '</div>';
  }
  if (app === 'contacts') {
    h = Object.entries(CONTACTS).map(([k, c]) => { const r = S.rep[c.f] || 0, [rl, cls] = rel(r);
      return `<button class="ph-row" data-th="${k}" type="button"><i style="background:${FACTIONS[c.f].col}"></i><div><b>${c.name}</b><span>${FACTIONS[c.f].name} · ${c.role}</span></div><small class="${cls}">${rl}<br>${r > 0 ? '+' : ''}${r}</small></button>`; }).join('');
  }
  if (app === 'gps') {
    h = '<canvas id="ph-map" width="300" height="300"></canvas><div class="ph-legend"><span class="lq">● quêtes</span><span class="lp">● propriétés</span><span class="lz">● quartiers</span></div><p class="ph-empty">Touche un repère pour définir l’itinéraire.</p>';
  }
  if (app === 'bank') {
    const inc = P.props.reduce((a, k) => a + PROPS[k].inc, 0);
    h = `<div class="ph-card big"><small>Solde</small><b>${chf(S.money)}</b><span>Revenus passifs : +${chf(inc)} / heure de jeu</span></div><h4>Propriétés</h4>` +
      Object.entries(PROPS).map(([k, p]) => { const own = P.props.includes(k);
        return `<div class="ph-card"><div><b>${p.name}</b><span>${PL[p.at]?.name || ''} · +${chf(p.inc)} / h</span></div>${own ? '<em class="ok">Acquise</em>' : `<button class="ph-btn" data-buyp="${k}" ${S.money < p.price ? 'disabled' : ''} type="button">${chf(p.price)}</button>`}</div>`; }).join('') +
      '<h4>Virements aux familles (+3 réputation)</h4><div class="ph-ch">' + Object.entries(FACTIONS).map(([k, f]) => `<button class="ph-btn" data-tr="${k}" ${S.money < 1000 ? 'disabled' : ''} type="button">1 000 → ${f.name}</button>`).join('') + '</div>' +
      '<h4>Derniers mouvements</h4>' + (S.ledger.slice(-6).reverse().map(l => `<div class="ph-led"><span>${esc(l.why)}</span><b class="${l.v < 0 ? 'neg' : 'ok'}">${l.v > 0 ? '+' : ''}${l.v.toLocaleString('fr-CH')}</b></div>`).join('') || '<p class="ph-empty">Aucun mouvement.</p>');
  }
  if (app === 'garage') {
    h = Object.entries(GARAGE_SHOP).map(([k, g]) => { const own = P.garage.includes(k), M = MODELS[k];
      return `<div class="ph-card"><div><b>${M.name}</b><span>${Math.round(M.maxV * 3.6)} km/h max</span></div>${own ? `<button class="ph-btn" data-car="${k}" type="button">Faire livrer</button>` : `<button class="ph-btn" data-buyc="${k}" ${S.money < g.price ? 'disabled' : ''} type="button">${chf(g.price)}</button>`}</div>`; }).join('') + '<p class="ph-empty">Le véhicule est livré sur la route la plus proche.</p>';
  }
  if (app === 'equip') {
    const E = eqState();
    h = `<div class="ph-card big"><small>Effets portés</small><span>Prestige ${prestige()} (+${Math.round(rewardBonus() * 100)} % de récompenses) · Discrétion ${discretion()} · Protection ${Math.round(protection() * 100)} %</span></div>` +
      Object.entries(SLOTS).map(([s, sn]) => '<h4>' + sn + '</h4>' + Object.entries(ITEMS).filter(([, it]) => it.slot === s).map(([k, it]) => {
        const own = E.owned.includes(k), on = E.slots[s] === k, fx = Object.entries(it.fx).map(([a, v]) => ({ prestige: 'prestige', discretion: 'discrétion', protection: 'protection', endurance: 'endurance' }[a]) + (a === 'protection' || a === 'endurance' ? ' ' + Math.round(v * 100) + ' %' : ' +' + v)).join(' · ');
        return `<div class="ph-card"><div><b>${it.name}</b><span>${fx || (it.torch ? 'éclaire la nuit (touche G)' : '')}</span></div>${own ? `<button class="ph-btn ${on ? 'on' : ''}" data-eq="${k}" type="button">${on ? (s === 'tenue' ? 'Portée' : 'Retirer') : 'Porter'}</button>` : `<button class="ph-btn" data-buye="${k}" ${S.money < it.price ? 'disabled' : ''} type="button">${chf(it.price)}</button>`}</div>`;
      }).join('')).join('');
  }
  if (app === 'arms') {
    const Wp = weapState();
    h = WORDER.map(k => { const w = WEAPONS[k], own = Wp.owned.includes(k);
      const pack = w.mag * 2, pp = pack * w.ammoPrice;
      return `<div class="ph-card"><div><b>${w.name}</b><span>${w.melee ? 'corps à corps' : 'chargeur ' + w.mag + ' · ' + (Wp.mag[k] || 0) + ' / ' + (Wp.ammo[k] || 0) + (w.loud ? '' : ' · silencieux')}</span></div><div class="ph-ch">` +
        (own ? `<button class="ph-btn ${Wp.cur === k ? 'on' : ''}" data-sel="${k}" type="button">${Wp.cur === k ? 'En main' : 'Prendre'}</button>` + (w.melee ? '' : `<button class="ph-btn" data-ammo="${k}" ${S.money < pp ? 'disabled' : ''} type="button">+${pack} · ${chf(pp)}</button>`) : `<button class="ph-btn" data-buyw="${k}" ${S.money < w.price ? 'disabled' : ''} type="button">${chf(w.price)}</button>`) + '</div></div>'; }).join('') +
      '<p class="ph-empty">Armes fictives d’un jeu arcade. Le bruit des tirs déclenche la recherche de la Garde Lémanique.</p>';
  }
  b.innerHTML = h; b.scrollTop = app === 'msgs' && thread ? 1e6 : b.scrollTop;
  bind(b); badge();
  if (app === 'gps') drawGps();
}
const esc = t => String(t).replace(/[&<>]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]));
const scramble = t => t.replace(/[^\s]/g, () => '▓▒░#%&$'[Math.random() * 7 | 0]).slice(0, 80);
function bind(b) {
  const P = phoneState(), on = (sel, fn) => b.querySelectorAll(sel).forEach(x => x.onclick = () => fn(x.dataset, x));
  on('[data-app]', d => go(d.app));
  on('[data-th]', d => go('msgs', d.th));
  on('[data-dec]', d => { const m = P.msgs.find(m => m.id == d.dec); m.decoded = true; m.read = true; render(); });
  on('[data-m]', d => { const m = P.msgs.find(m => m.id == d.m); reply(m, m.choices[d.c]); });
  on('[data-buyp]', d => { const p = PROPS[d.buyp]; if (S.money < p.price) return; addMoney(-p.price, 'Achat : ' + p.name); P.props.push(d.buyp); A.toast('Propriété acquise : ' + p.name); save(A.pl, A.pl.car); render(); });
  on('[data-tr]', d => { if (S.money < 1000) return; addMoney(-1000, 'Virement à ' + FACTIONS[d.tr].name); addRep(d.tr, 3); render(); });
  on('[data-buyc]', d => { const g = GARAGE_SHOP[d.buyc]; if (S.money < g.price) return; addMoney(-g.price, 'Achat : ' + MODELS[d.buyc].name); P.garage.push(d.buyc); save(A.pl, A.pl.car); render(); });
  on('[data-car]', d => { A.deliverCar(d.car); closePhone(); });
  on('[data-buye]', d => { const it = ITEMS[d.buye]; if (S.money < it.price) return; addMoney(-it.price, 'Achat : ' + it.name); eqState().owned.push(d.buye); equip(d.buye); });
  on('[data-eq]', d => equip(d.eq));
  on('[data-buyw]', d => { const w = WEAPONS[d.buyw]; if (S.money < w.price) return; addMoney(-w.price, 'Achat : ' + w.name); const Wp = weapState(); Wp.owned.push(d.buyw); Wp.mag[d.buyw] = w.mag; Wp.ammo[d.buyw] = w.mag; selectWeapon(d.buyw); save(A.pl, A.pl.car); render(); });
  on('[data-ammo]', d => { const w = WEAPONS[d.ammo], pack = w.mag * 2, pp = pack * w.ammoPrice; if (S.money < pp) return; addMoney(-pp, 'Munitions : ' + w.name.split(' (')[0]); const Wp = weapState(); Wp.ammo[d.ammo] = (Wp.ammo[d.ammo] || 0) + pack; renderWeapon(); render(); });
  on('[data-sel]', d => { selectWeapon(d.sel); render(); });
}
function equip(k) {
  const E = eqState(), it = ITEMS[k];
  E.slots[it.slot] = E.slots[it.slot] === k && it.slot !== 'tenue' ? null : k;
  A.rebuildPlayer(); save(A.pl, A.pl.car); render();
}
let gpsPts = [];
function drawGps() {
  const cv = $('ph-map'), c = cv.getContext('2d'), s = cv.width, half = 280; // ±280 m autour du centre
  const P = (x, z) => [(x + half) / (half * 2) * s, (z + half) / (half * 2) * s];
  c.drawImage(A.mapCanvas, 650 - half * A.MS, 650 - half * A.MS, half * 2 * A.MS, half * 2 * A.MS, 0, 0, s, s);
  gpsPts = [];
  const dot = (x, z, col, label, r = 5) => { const [u, v] = P(x, z); c.fillStyle = col; c.beginPath(); c.arc(u, v, r, 0, 7); c.fill(); if (label) { c.font = '600 11px Barlow Condensed, sans-serif'; c.fillStyle = '#efe6d6'; c.textAlign = 'center'; c.fillText(label, u, v - 8); } gpsPts.push({ u, v, x, z, label }); };
  for (const k in PL) dot(PL[k].x, PL[k].z, '#9fb4c8', PL[k].name, 3.5);
  const Ph = phoneState();
  for (const k in PROPS) { const p = PROPS[k], b = PL[p.at]; if (b) dot(b.x + p.dx, b.z + p.dz, Ph.props.includes(k) ? '#52d681' : '#3c8a5a', null, 4.5); }
  const v = A.places.vaucher; if (v && questStatus(QUESTS.SQ_01_DESCENTE_DOSSIERS).startsWith('Disponible')) dot(v.x, v.z, '#ffd36a', 'Maître Vaucher', 6);
  if (Ph.contract) dot(Ph.contract.x, Ph.contract.z, '#e8e4dc', 'Contrat', 6);
  const m = A.marker(); if (m) dot(m.x, m.z, '#ffd36a', null, 3);
  const [px, py] = P(A.pl.x, A.pl.z); c.fillStyle = '#fff'; c.beginPath(); c.arc(px, py, 5, 0, 7); c.fill(); c.strokeStyle = '#000'; c.stroke();
  cv.onclick = e => { const r = cv.getBoundingClientRect(), u = (e.clientX - r.left) / r.width * s, w = (e.clientY - r.top) / r.height * s;
    let best = null, bd = 18; for (const p of gpsPts) { const d = Math.hypot(p.u - u, p.v - w); if (d < bd) { bd = d; best = p; } }
    if (best) { A.setMarker(best.x, best.z, 0xffd36a); A.toast('Itinéraire défini' + (best.label ? ' : ' + best.label : '')); drawGps(); } };
}

let rT = 0;
export function phoneTick(dt) {
  if (!A) return; trigT += dt;
  if (trigT > 1) { triggers(trigT); trigT = 0; }
  contractTick(dt); income(dt);
  if (PHONE.open) { rT += dt; if (rT > 1) { rT = 0; $('ph-clock').textContent = A.clock(); if (app === 'home' || app === 'bank') render(); } }
}
export function flag(k) { phoneState().flags[k] = 1; }
