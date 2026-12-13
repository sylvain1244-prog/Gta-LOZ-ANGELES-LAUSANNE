import {sermentsPhone,sermentsPhoneClick} from './serments.js';
import {pactsPanel,movePact,pactPrice} from './family-pacts.js';
import {profilePanel} from './profile-progress.js';
// SmartphoneSystem « LEMAN-OS » : lanceur d'applications + MessageApp, Contacts, GPS, Banque & Empire, Garage, Équipement, Armes.
// Ouvert en exploration (Tab ou bouton Tél.) : le personnage sort son téléphone et s'arrête (semi-pause, le monde continue).
import {hallDirectory,openHallTable,venuesState} from './leman-venues.js';
import {agendaPanel,agendaLocate,agendaBook} from './vie-villes.js';
import { $, clamp } from './core.js';
import { S, FACTIONS, RANKS, addMoney, addRep, save } from './game.js';
import { ITEMS, SLOTS, eqState, prestige, discretion, protection, rewardBonus } from './equipment.js';
import { WEAPONS, WORDER, weapState, selectWeapon, renderWeapon } from './weapons.js';
import { MODELS, PAINTS } from './vehicle.js';
import { cost, perk, charOf, rewardMul } from './chars.js';
import { DEALERS } from './city.js';
import { PL } from './mission.js';
import { QUESTS } from './content.js';
import { questStatus, sideActive } from './sidequest.js';
import { WANTED } from './wanted.js';
import { RUELLES, gangCol, ruIncome, __gang } from './gangs.js';
import { initChat, chatSend, presetsFor, isTyping, aiLabel, aiAvailable } from './chat.js';
import { ENV } from './env.js';
import { job } from './city.js';
import { EVENTS } from './events.js';

let A = null, app = 'home', thread = null, sel = null;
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
  b_snack: { name: 'Snack du Flon', at: 'flon', dx: 45, dz: 5, price: 4000, inc: 120 },
  b_coiffeur: { name: 'Salon de coiffure de la Riponne', at: 'riponne', dx: -15, dz: 25, price: 6000, inc: 180 },
  b_neon: { name: 'Bar Le Néon', at: 'flon', dx: -50, dz: 20, price: 12000, inc: 330 },
  b_cave: { name: 'Cave de la Cité', at: 'cath', dx: 20, dz: -15, price: 22000, inc: 600 },
  b_club: { name: 'Club du Flon', at: 'flon', dx: 10, dz: -35, price: 40000, inc: 1050 },
};

export function phoneState() {
  if (!S.phone) S.phone = { msgs: [], props: [], garage: [charOf().sig], paint: {}, flags: {}, contract: null, incT: 0, n: 0 };
  if (!S.phone.paint) S.phone.paint = {};
  return S.phone;
}
const fcol = c => c.f && FACTIONS[c.f] ? FACTIONS[c.f].col : gangCol('me'), fname = c => c.f && FACTIONS[c.f] ? FACTIONS[c.f].name : 'Ta bande';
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
      const cash = Math.round(1800 * (1 + rewardBonus()) * rewardMul());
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
  const v = Math.round(P.props.reduce((a, k) => a + PROPS[k].inc, 0) * perk('income')); addMoney(v, 'Revenus des propriétés'); A.toast('Revenus encaissés · +' + v.toLocaleString('fr-CH') + ' CHF');
}

// ------------------------------------------------------------------ interface
export function initPhone(api) {
  A = api;
  const el = document.createElement('div'); el.id = 'phone'; el.className = 'hidden';
  el.innerHTML = '<div class="ph-top"><span id="ph-clock"></span><b>LEMAN-OS</b><span id="ph-sig">●●●○</span></div><div class="ph-head"><button id="ph-back" type="button">‹</button><span id="ph-title"></span><button id="ph-close" type="button">✕</button></div><div id="ph-body"></div><div id="ph-compose" class="hidden"><div id="ph-chips" class="ph-chips"></div><form id="ph-form" autocomplete="off"><input id="ph-input" maxlength="280" placeholder="Écris un message…" enterkeyhint="send"><button id="ph-send" type="submit" aria-label="Envoyer">➤</button></form><div class="ph-ai"><span id="ph-aist"></span><button id="ph-aitog" type="button" class="hidden"></button></div></div><div class="ph-home"><button id="ph-homeb" type="button" aria-label="Accueil"></button></div>';
  document.body.appendChild(el);
  $('ph-close').onclick = closePhone; $('ph-homeb').onclick = () => go('home'); $('ph-back').onclick = () => go(thread ? 'msgs' : app === 'paint' ? 'garage' : 'home', null);
  el.addEventListener('pointerdown', e => e.stopPropagation());
  // les touches tapées dans le champ ne doivent pas piloter le personnage
  for (const t of ['keydown', 'keyup']) $('ph-input').addEventListener(t, e => e.stopPropagation());
  $('ph-form').onsubmit = e => { e.preventDefault(); const v = $('ph-input').value.trim(); if (!v || !thread) return; $('ph-input').value = ''; chatSend(thread, v); render(); };
  $('ph-aitog').onclick = () => { const P = phoneState(); P.ai = P.ai === false; render(); };
  A.onChatState = () => render();
  initChat(A); initDl();
  badge();
}
export function togglePhone() { PHONE.open ? closePhone() : openPhone(); }
export function openPhone(a, s2) { if (S.state !== 'play' || A.dialogOpen()) return; PHONE.open = true; document.exitPointerLock?.(); $('phone').classList.remove('hidden'); document.body.classList.add('phoneon'); sel = s2 || null; go(a || 'home'); }
export function closePhone() { PHONE.open = false; $('phone').classList.add('hidden'); document.body.classList.remove('phoneon'); thread = null; A.onPhoneClose && A.onPhoneClose(); }
function go(a, th) { if (a !== 'photo') photoSel = null; app = a; thread = th === undefined ? thread : th; if (a !== 'msgs') thread = null; render(); }
function badge() { const n = unread(); document.querySelectorAll('.ph-badge').forEach(b => { b.textContent = n || ''; b.classList.toggle('on', n > 0); }); }

const APPS = [['serments', 'Serments', '⚖'],['maison', 'Maison', '🏠'],['avion', 'Avion', '✈'],['pacts','Alliances','🤝'],['profile','Profil','◆'],['racing','Courses','🏁'],['casinos','Casinos','♦'],['agenda','Rendez-vous','📅'],['journal', 'Journal de bord', '📓'], ['msgs', 'Messages', '✉'], ['contacts', 'Contacts', '☏'], ['gps', 'GPS', '⌖'], ['taxi', 'Taxi Léman', '🚕'], ['voyage', 'Voyage rapide', '⇆'], ['bank', 'Banque & Empire', '₣'], ['garage', 'Garage', '⛟'], ['equip', 'Équipement', '◈'], ['arms', 'Armes', '⌁'], ['photo', 'Photo', '◉'], ['meteo', 'Météo', '☁']];
function render() {
  if (!PHONE.open) return;
  const b = $('ph-body'), P = phoneState();
  $('ph-clock').textContent = A.clock();
  $('ph-back').style.visibility = app === 'home' ? 'hidden' : 'visible';
  const D = DEALERS.find(d => d.id === sel);
  const T = {serments:'Les Deux Serments',maison:'Maison · Leïla',avion:'Avion · survol de la ville',pacts:'Alliances des familles',racing:'Léman Motorsport', profile:'Profil · Niveau & Karma', casinos:'Casinos du Léman',agenda:'Rendez-vous · habitués', dealer: D ? D.name : 'Concession', paint: 'Atelier peinture', home: 'Accueil', msgs: thread ? CONTACTS[thread].name : 'Messages', contacts: 'Contacts', gps: 'GPS · Lausanne', bank: 'Banque & Empire', garage: 'Garage', equip: 'Équipement', arms: 'Armes', taxi: 'Taxi Léman', voyage: 'Voyage rapide', photo: photoSel !== null ? 'Photo ' + (photoSel + 1) : 'Photo', meteo: 'Météo Lémanique' };
  $('ph-title').textContent = app === 'journal' ? 'Journal de bord' : T[app]; // v54 : journal de bord (journal.js)
  let h = '';
  if (app === 'home') {
    h = '<div class="ph-wall"><div class="ph-big">' + A.clock() + '</div><div class="ph-sub">' + chf(S.money) + ' · ' + RANKS[S.rank] + (WANTED.level ? ' · <span class="neg">recherche ' + '★'.repeat(WANTED.level) + '</span>' : '') + '</div></div><div class="ph-grid">' +
      APPS.map(([k, n, ic]) => `<button class="ph-app" data-app="${k}" type="button"><i>${ic}</i><span>${n}</span>${k === 'msgs' && unread() ? '<em>' + unread() + '</em>' : ''}</button>`).join('') + '</div>';
  }
  if(app==='profile')h=profilePanel(S);
  if(app==='pacts')h=pactsPanel(S,A.currentCity());
  if(app==='racing')h='<div class="ph-card big"><small>LÉMAN MOTORSPORT</small><b>Courses et tuning</b><span>Six voitures · deux tours · prime fictive pour le podium.</span></div><div class="ph-card"><div><b>Club officiel</b><span>Dix circuits asphalte, dont le Huit des Alpes.</span></div><button type="button" class="ph-btn" data-entry-race="club">Ouvrir</button></div><div class="ph-card"><div><b>Docks de Minuit</b><span>Course clandestine fictive · piste fermée.</span></div><button type="button" class="ph-btn" data-entry-race="street">Ouvrir</button></div>';
  if(app==='agenda')h=agendaPanel();
  if(app==='casinos'){
    const zone=A.currentCity();
    h='<div class="ph-card big"><small>Casinos du Léman</small><b>'+venuesState().tokens.toLocaleString('fr-CH')+' jetons</b><span>Jeu fictif. Pas d’achat ni de retrait.</span></div>'+
      hallDirectory(zone).map(c=>{const distance=c.local?Math.round(Math.hypot(c.local.x-A.pl.x,c.local.z-A.pl.z)):null;
       return `<div class="ph-card"><div><b>${c.name}</b><span>${c.label} · ${c.jackpot.toLocaleString('fr-CH')} jetons max</span>${distance!==null?`<span>${c.inHall?'Tu es à l’intérieur':distance+' m'}</span>`:''}</div>${c.inHall?'<button class="ph-btn" data-hall-table type="button">Jouer ici</button>':distance!==null?`<button class="ph-btn" data-hall="${c.city}" type="button">GPS</button>`:''}</div>`;
      }).join('');
  }
  if (app === 'msgs' && !thread) {
    const ths = [...new Set(P.msgs.map(m => m.th))].reverse();
    h = ths.length ? ths.map(th => { const ms = P.msgs.filter(m => m.th === th), last = ms[ms.length - 1], u = ms.filter(m => m.from !== 'me' && !m.read).length, c = CONTACTS[th];
      return `<button class="ph-row" data-th="${th}" type="button"><i style="background:${fcol(c)}"></i><div><b>${c.name}</b><span>${last.enc && !last.decoded ? '▒▒▒ message chiffré ▒▒▒' : esc(last.text).slice(0, 60)}</span></div><small>${last.t}${u ? '<em>' + u + '</em>' : ''}</small></button>`; }).join('') : '<p class="ph-empty">Aucun message.</p>';
  }
  if (app === 'msgs' && thread) {
    const ms = P.msgs.filter(m => m.th === thread);
    ms.forEach(m => { if (m.from !== 'me' && (!m.enc || m.decoded)) m.read = true; });
    h = '<div class="ph-chat">' + ms.map(m => {
      if (m.from === 'me') return `<div class="bub me">${esc(m.text)}<small>${m.t}</small></div>`;
      const body = m.enc && !m.decoded ? `<span class="enc">${scramble(m.text)}</span><button class="ph-btn" data-dec="${m.id}" type="button">Déchiffrer</button>` : esc(m.text);
      const ch = m.choices && !m.done && (!m.enc || m.decoded) ? '<div class="ph-ch">' + m.choices.map((c, i) => `<button class="ph-btn" data-m="${m.id}" data-c="${i}" type="button">${esc(c.label)}</button>`).join('') + '</div>' : '';
      return `<div class="bub">${body}<small>${m.t}${m.from !== 'me' ? (m.read ? ' · lu' : ' · non lu') : ''}</small>${ch}</div>`;
    }).join('') + (isTyping(thread) ? '<div class="bub typing"><span></span><span></span><span></span></div>' : '') + '</div>';
  }
  if (app === 'contacts') {
    h = Object.entries(CONTACTS).map(([k, c]) => { const r = c.f ? S.rep[c.f] || 0 : 0, [rl, cls] = rel(r);
      return `<button class="ph-row" data-th="${k}" type="button"><i style="background:${fcol(c)}"></i><div><b>${c.name}</b><span>${fname(c)} · ${c.role}</span></div><small class="${cls}">${c.f ? rl + '<br>' + (r > 0 ? '+' : '') + r : 'Ta bande'}</small></button>`; }).join('');
  }
  if (app === 'gps') {
    h = '<canvas id="ph-map" width="300" height="300"></canvas><div class="ph-legend"><span class="lq">● quêtes</span><span class="lp">● propriétés</span><span class="lz">● quartiers</span><span style="color:#ff9a5a">● concessions</span><span style="color:#e9b44c">● ruelles (couleur de la bande, or = à toi)</span></div><p class="ph-empty">Touche un repère pour définir l’itinéraire.</p>';
  }
  if (app === 'bank') {
    const inc = P.props.reduce((a, k) => a + PROPS[k].inc, 0);
    h = `<div class="ph-card big"><small>Solde</small><b>${chf(S.money)}</b><span>Revenus passifs : +${chf(inc)} / heure de jeu</span></div><h4>Propriétés</h4>` +
      Object.entries(PROPS).map(([k, p]) => { const own = P.props.includes(k),price=pactPrice(S,'property',cost(p.price));
        return `<div class="ph-card"><div><b>${p.name}</b><span>${PL[p.at]?.name || ''} · +${chf(p.inc)} / h</span></div>${own ? '<em class="ok">Acquise</em>' : `<button class="ph-btn" data-buyp="${k}" ${S.money < price ? 'disabled' : ''} type="button">${chf(price)}</button>`}</div>`; }).join('') +
      `<h4>Ruelles (${RUELLES.filter(r => S.ru?.[r.id] === 'me').length}/${RUELLES.length})</h4><div class="ph-card"><div><b>+${chf(ruIncome())} / minute</b><span>${RUELLES.filter(r => S.ru?.[r.id] === 'me').map(r => r.id + ' ' + r.name).join(', ') || 'Aucune ruelle pour l’instant. Plante ton drapeau (E) dans une ruelle.'}</span></div></div>` +
      '<h4>Virements aux familles (+3 réputation)</h4><div class="ph-ch">' + Object.entries(FACTIONS).map(([k, f]) => `<button class="ph-btn" data-tr="${k}" ${S.money < 1000 ? 'disabled' : ''} type="button">1 000 → ${f.name}</button>`).join('') + '</div>' +
      '<h4>Derniers mouvements</h4>' + (S.ledger.slice(-6).reverse().map(l => `<div class="ph-led"><span>${esc(l.why)}</span><b class="${l.v < 0 ? 'neg' : 'ok'}">${l.v > 0 ? '+' : ''}${l.v.toLocaleString('fr-CH')}</b></div>`).join('') || '<p class="ph-empty">Aucun mouvement.</p>');
  }
  if (app === 'garage') {
    h = P.garage.map(k => { const M = MODELS[k]; if (!M) return ''; const col = P.paint[k] ?? M.col ?? 0x111111;
      return `<div class="ph-card"><i class="sw" style="background:#${col.toString(16).padStart(6, '0')}"></i><div><b>${M.name}</b><span>${M.bike ? 'moto' : 'voiture'} · ${Math.round(M.maxV * 3.6 * (perk('carMul')))} km/h max</span></div><div class="ph-ch"><button class="ph-btn" data-car="${k}" type="button">Livrer</button><button class="ph-btn" data-paint="${k}" type="button">Peindre</button></div></div>`; }).join('') +
      '<h4>Concessions</h4>' + DEALERS.map(d => `<div class="ph-card"><div><b>${d.name}</b><span>${d.sub} · ${PL[d.at]?.name || ''}</span></div><button class="ph-btn" data-gpsd="${d.id}" type="button">Itinéraire</button></div>`).join('');
  }
  if (app === 'paint') {
    const M = MODELS[sel],price=pactPrice(S,'garage',300);
    h = `<div class="ph-card big"><small>${M ? M.name : ''}</small><span>${price} CHF la couleur, livrée tout de suite.</span></div><div class="ph-paints">` + PAINTS.map(([n, c]) => `<button class="ph-paint" data-col="${c}" ${S.money < price ? 'disabled' : ''} type="button"><i style="background:#${c.toString(16).padStart(6, '0')}"></i>${n}</button>`).join('') + '</div>';
  }
  if (app === 'dealer') {
    h = `<div class="ph-card big"><small>${D.sub}</small><span>${chf(S.money)} disponibles${perk('discount') < 1 ? ' · remise Giuseppe −20 %' : ''}</span></div>` +
      Object.entries(MODELS).filter(([, M]) => M.dealer === D.id).map(([k, M]) => { const own = P.garage.includes(k), pr = cost(M.price);
        return `<div class="ph-card"><i class="sw" style="background:#${(M.col || 0).toString(16).padStart(6, '0')}"></i><div><b>${M.name}</b><span>${M.bike ? 'moto' : 'voiture'} · ${Math.round(M.maxV * 3.6)} km/h${M.maxV >= 80 ? ' · la plus rapide' : ''}</span></div>${own ? `<button class="ph-btn" data-car="${k}" type="button">Livrer</button>` : `<button class="ph-btn" data-buyc="${k}" ${S.money < pr ? 'disabled' : ''} type="button">${chf(pr)}</button>`}</div>`; }).join('');
  }
  if (app === 'equip') {
    const E = eqState();
    h = `<div class="ph-card big"><small>Effets portés</small><span>Prestige ${prestige()} (+${Math.round(rewardBonus() * 100)} % de récompenses) · Discrétion ${discretion()} · Protection ${Math.round(protection() * 100)} %</span></div>` +
      Object.entries(SLOTS).map(([s, sn]) => '<h4>' + sn + '</h4>' + Object.entries(ITEMS).filter(([, it]) => it.slot === s).map(([k, it]) => {
        const own = E.owned.includes(k), on = E.slots[s] === k, fx = Object.entries(it.fx).map(([a, v]) => ({ prestige: 'prestige', discretion: 'discrétion', protection: 'protection', endurance: 'endurance' }[a]) + (a === 'protection' || a === 'endurance' ? ' ' + Math.round(v * 100) + ' %' : ' +' + v)).join(' · ');
        return `<div class="ph-card"><div><b>${it.name}</b><span>${fx || (it.torch ? 'éclaire la nuit (touche G)' : '')}</span></div>${own ? `<button class="ph-btn ${on ? 'on' : ''}" data-eq="${k}" type="button">${on ? (s === 'tenue' ? 'Portée' : 'Retirer') : 'Porter'}</button>` : `<button class="ph-btn" data-buye="${k}" ${S.money < cost(it.price) ? 'disabled' : ''} type="button">${chf(cost(it.price))}</button>`}</div>`;
      }).join('')).join('');
  }
  if (app === 'arms') {
    const Wp = weapState();
    h = WORDER.map(k => { const w = WEAPONS[k], own = Wp.owned.includes(k);
      const pack = w.mag * 2, pp = cost(pack * w.ammoPrice);
      return `<div class="ph-card"><div><b>${w.name}</b><span>${w.melee ? 'corps à corps' : 'chargeur ' + w.mag + ' · ' + (Wp.mag[k] || 0) + ' / ' + (Wp.ammo[k] || 0) + (w.loud ? '' : ' · silencieux')}</span></div><div class="ph-ch">` +
        (own ? `<button class="ph-btn ${Wp.cur === k ? 'on' : ''}" data-sel="${k}" type="button">${Wp.cur === k ? 'En main' : 'Prendre'}</button>` + (w.melee ? '' : `<button class="ph-btn" data-ammo="${k}" ${S.money < pp ? 'disabled' : ''} type="button">+${pack} · ${chf(pp)}</button>`) : w.find ? `<span class="ph-find">${w.find}</span>` : `<button class="ph-btn" data-buyw="${k}" ${S.money < cost(w.price) ? 'disabled' : ''} type="button">${chf(cost(w.price))}</button>`) + '</div></div>'; }).join('') +
      '<p class="ph-empty">Armes fictives d’un jeu arcade. Le bruit des tirs déclenche la recherche de la Garde Lémanique.</p>';
  }
  h += appExtra(P);
  composer();
  b.innerHTML = h; b.scrollTop = app === 'msgs' && thread ? 1e6 : b.scrollTop;
  bind(b); badge();
  if (app === 'journal' && window.__JOURNAL) window.__JOURNAL.bind(b, closePhone);
  if (app === 'gps') drawGps();
}
// barre de composition (hors de #ph-body pour garder le texte tapé pendant les rafraîchissements)
function composer() {
  const on = app === 'msgs' && !!thread && !!CONTACTS[thread]; $('ph-compose').classList.toggle('hidden', !on); if (!on) return;
  const busyT = isTyping(thread);
  $('ph-chips').innerHTML = presetsFor(thread).map(p => `<button class="ph-chip" data-pre="${p.id}" type="button" ${busyT ? 'disabled' : ''}>${esc(p.label)}</button>`).join('');
  $('ph-chips').querySelectorAll('[data-pre]').forEach(x => x.onclick = () => { const p = presetsFor(thread).find(p => p.id === x.dataset.pre); chatSend(thread, p.label, p.id); render(); });
  $('ph-send').disabled = busyT; $('ph-aist').textContent = aiLabel();
  const t = $('ph-aitog'); t.classList.toggle('hidden', !aiAvailable()); t.textContent = phoneState().ai === false ? 'Activer' : 'Couper';
}
// ------------------------------------------------------------------ Taxi, Photo, Météo
let photos = [], photoSel = null, dl = null;
function initDl() { try { const p = window.claude && window.claude.use ? window.claude.use('downloads') : null; p && p.then(d => { dl = d; }, () => {}); } catch (e) { } }
function taxiBlock() {
  if (A.inside()) return 'Sors d’abord du bâtiment pour appeler un taxi.';
  if (WANTED.level) return 'Aucun taxi ne prend un client recherché par la Garde Lémanique.';
  if (S.mission.id && A.busy()) return 'Termine d’abord ta course en cours.';
  if (A.busy() || job || __gang.capture || __gang.attack || (EVENTS.cur && EVENTS.cur.type !== 'env')) return 'Pas de taxi pendant un boulot, un contrat ou une bagarre de ruelles.';
  return null;
}
function taxiDests() {
  const L = [];
  for (const k in PL) L.push({ id: 'pl_' + k, name: PL[k].name, x: PL[k].x, z: PL[k].z });
  for (const d of DEALERS) if (d.x !== undefined) L.push({ id: 'd_' + d.id, name: d.name, x: d.x, z: d.z });
  for (const r of RUELLES) if (S.ru?.[r.id] === 'me') L.push({ id: 'r_' + r.id, name: 'Ruelle ' + r.id + ' · ' + r.name, x: r.x, z: r.z });
  const m = A.marker(); if (m) L.push({ id: 'mk', name: 'Repère GPS actuel', x: m.x, z: m.z });
  return L.map(p => { const d = Math.hypot(p.x - A.pl.x, p.z - A.pl.z); return { ...p, d, fare: Math.round((12 + d * .45) / 5) * 5 }; }).filter(p => p.d > 25);
}
// V10 : voyage rapide gratuit, seulement vers les lieux d'une mission déjà accomplie
function c1Past(step) { return S.mission.done.includes('c1m1') || (S.mission.id === 'c1m1' && S.mission.step > step); }
export function fastDests() {
  const L = [], sq = (S.side && S.side.done) || [];
  const add = (id, name, x, z, ok, need) => L.push({ id, name, x, z, ok: !!ok, need });
  if (PL.riponne) add('riponne', PL.riponne.name, PL.riponne.x, PL.riponne.z, c1Past(3), 'Le retour : rejoindre Aurelio');
  if (PL.stf) add('stf', PL.stf.name, PL.stf.x, PL.stf.z, c1Past(6), 'Le retour : voir Madame Orsini');
  if (PL.cath) add('cath', PL.cath.name, PL.cath.x, PL.cath.z, c1Past(8), 'Le retour : livrer le Notaire');
  if (PL.flon) add('flon', PL.flon.name, PL.flon.x, PL.flon.z, S.mission.done.includes('c1m1'), 'Terminer la mission « Le retour »');
  const v = A.places.vaucher; if (v) add('vaucher', v.name, v.x, v.z, sq.includes('SQ_01_DESCENTE_DOSSIERS'), 'Quête annexe « La Descente des Dossiers »');
  for (const r of RUELLES) add('r_' + r.id, 'Ruelle ' + r.id + ' · ' + r.name, r.x, r.z, S.ru?.[r.id] === 'me', 'Prendre cette ruelle');
  return L.map(p => ({ ...p, d: Math.hypot(p.x - A.pl.x, p.z - A.pl.z) }));
}
function fastBlock() {
  if (A.inside()) return 'Sors d’abord du bâtiment.';
  if (WANTED.level) return 'Impossible pendant une recherche de la Garde Lémanique.';
  if (A.busy() || job || __gang.capture || __gang.attack || (EVENTS.cur && EVENTS.cur.type !== 'env')) return 'Impossible pendant une mission, un boulot ou une bagarre de ruelles.';
  const st = S.mission.id && A.step && A.step(); if (st && (st.t === 'timed' || st.t === 'drive' || st.t === 'car')) return 'Termine d’abord l’étape de mission en cours.';
  return null;
}
function appExtra(P) {
  if (app === 'serments') { try { return sermentsPhone(esc); } catch (e) { console.warn('serments', e); return ''; } } // 12 déc. : campagne
  if (app === 'journal') { try { return window.__JOURNAL ? window.__JOURNAL.html() : ''; } catch (e) { console.warn('journal', e); return ''; } }
  // v55 Claude : la maison (Leïla, les chats, le garage) toujours à un geste ; HTML fourni par maison.js
  // v57 : survol en avion de la ville où l'on est (Lausanne, Ouchy, Vevey, Montreux, Villeneuve)
  if (app === 'avion') { const bl = fastBlock(); const S57 = window.__SURVOL; if (!S57) return '';
    return '<div class="ph-card big"><small>AÉRO-CLUB DU LÉMAN</small><b>Survoler la ville</b><span>L’avion apparaît au-dessus de toi. Joystick : virer, monter, descendre. Sprint : plein gaz. Action (E) : atterrir.</span></div>' +
      (S57.active() ? '<div class="ph-card"><div><b>Tu es en vol</b><span>Appuie sur Action pour atterrir.</span></div><button class="ph-btn" data-avion="stop" type="button">Atterrir</button></div>' :
      S57.types().map(t => `<div class="ph-card"><div><b>✈ ${esc(t.label)}</b><span>${t.speed * 3.6 | 0} km/h · plein gaz ${t.turbo * 3.6 | 0} km/h</span></div><button class="ph-btn" data-avion="${t.id}" ${bl ? 'disabled' : ''} type="button">Décoller</button></div>`).join('') + (bl ? `<p class="ph-note">${esc(bl)}</p>` : '')); }
  if (app === 'maison') { const bl = fastBlock(); try { return window.__MAISON ? window.__MAISON.phoneHtml(bl, esc) : ''; } catch (e) { console.warn('maison', e); return ''; } }
  if (app === 'voyage') {
    const bl = fastBlock(), D = fastDests().sort((a, b) => b.ok - a.ok), n = D.filter(p => p.ok).length;
    return `<div class="ph-card big"><small>Voyage rapide · gratuit</small><span>${bl ? '<span class="neg">' + bl + '</span>' : n ? 'Tu peux revenir d’un coup aux lieux de tes missions accomplies.' : 'Aucun lieu débloqué : termine une mission pour pouvoir y revenir d’un coup.'}</span></div>` +
      D.map(p => `<div class="ph-card${p.ok ? '' : ' dim'}"><div><b>${esc(p.name)}</b><span>${p.ok ? Math.round(p.d) + ' m' : '🔒 ' + esc(p.need)}</span></div>${p.ok ? `<button class="ph-btn" data-fast="${p.id}" ${bl || p.d < 25 ? 'disabled' : ''} type="button">Y aller</button>` : ''}</div>`).join('');
  }
  if (app === 'taxi') {
    const bl = taxiBlock();
    return `<div class="ph-card big"><small>Taxi Léman · 24 h/24</small><span>${bl ? '<span class="neg">' + bl + '</span>' : 'Choisis une destination : le taxi te dépose aussitôt. Prix selon la distance.'}</span></div>` +
      taxiDests().map(p => `<div class="ph-card"><div><b>${esc(p.name)}</b><span>${Math.round(p.d)} m</span></div><button class="ph-btn" data-taxi="${p.id}" ${bl || S.money < p.fare ? 'disabled' : ''} type="button">${chf(p.fare)}</button></div>`).join('');
  }
  if (app === 'photo') {
    if (photoSel !== null && photos[photoSel]) return `<img class="ph-shot" src="${photos[photoSel].url}" alt="Photo ${photoSel + 1}"><div class="ph-ch">${dl ? '<button class="ph-btn" data-psave="1" type="button">Enregistrer sur l’appareil</button>' : ''}<button class="ph-btn" data-pdel="1" type="button">Supprimer</button><button class="ph-btn" data-pback="1" type="button">Galerie</button></div><p class="ph-empty" id="ph-pmsg">${esc(photos[photoSel].where)} · ${photos[photoSel].t}</p>`;
    return `<button class="ph-btn wide" data-shoot="1" type="button">◉ Prendre une photo</button><p class="ph-empty">Le téléphone se range une seconde, la photo capture la vue du jeu.${dl ? '' : ' L’enregistrement sur l’appareil n’est pas disponible ici, les photos restent dans la galerie jusqu’à la fermeture du jeu.'}</p><div class="ph-gal">` +
      photos.map((p, i) => `<button class="ph-th" data-pv="${i}" type="button"><img src="${p.url}" alt="Photo ${i + 1}"></button>`).join('') + '</div>' + (photos.length ? '' : '<p class="ph-empty">Aucune photo pour l’instant.</p>');
  }
  if (app === 'meteo') {
    const w = ENV.weather, ic = { clair: '☀', brouillard: '🌫', pluie: '🌧', orage: '⛈' }[w], night = ENV.hour >= 20 || ENV.hour < 6.5;
    const min = Math.max(1, Math.round(ENV.weatherT / 60));
    const tip = { clair: 'Routes sèches, bonne adhérence.', brouillard: 'Visibilité réduite : idéal pour rester discret.', pluie: 'Chaussée mouillée : les voitures glissent davantage, freine plus tôt.', orage: 'Chaussée mouillée et éclairs : prudence au volant.' }[w];
    return `<div class="ph-card big meteo"><i>${ic}</i><div><b>${ENV.names[w]}</b><span>Lausanne-Centre · ${A.clock()} · ${night ? 'nuit' : 'jour'}</span></div></div>` +
      `<div class="ph-card"><div><b>Conseil route</b><span>${tip}</span></div></div><div class="ph-card"><div><b>Prochain changement</b><span>dans environ ${min} min de jeu réel</span></div></div>` +
      `<div class="ph-card"><div><b>Lac Léman</b><span>${w === 'orage' ? 'Avis de coup de vent, bise forte' : w === 'pluie' ? 'Lac agité, vent du sud-ouest' : 'Lac calme'}</span></div></div>`;
  }
  return '';
}
const esc = t => String(t).replace(/[&<>]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]));
const scramble = t => t.replace(/[^\s]/g, () => '▓▒░#%&$'[Math.random() * 7 | 0]).slice(0, 80);
function bind(b) {
  const P = phoneState(), on = (sel, fn) => b.querySelectorAll(sel).forEach(x => x.onclick = () => fn(x.dataset, x));
  on('[data-app]', d => go(d.app));
  const pactAction=(id,op)=>{const r=movePact(S,id,op,A.currentCity(),()=>save(A.pl,A.pl.car));A.toast(r.message,!r.ok);render();};
  on('[data-pact-sign]', d=>pactAction(d.pactSign,'sign'));
  on('[data-pact-activate]', d=>pactAction(d.pactActivate,'activate'));
  on('[data-entry-race]', d=>{closePhone();A.openRacing?.(d.entryRace);});
  on('[data-hall]', d=>{const q=hallDirectory(A.currentCity()).find(c=>c.city===d.hall)?.local;if(q){closePhone();A.venueGPS(q);}});
  on('[data-vv-loc]', d=>{if(agendaLocate(d.vvLoc))closePhone();});
  on('[data-vv-rdv]', d=>{agendaBook(d.vvRdv);render();});
  on('[data-hall-table]', ()=>{closePhone();openHallTable(A.currentCity());});
  on('[data-th]', d => go('msgs', d.th));
  on('[data-dec]', d => { const m = P.msgs.find(m => m.id == d.dec); m.decoded = true; m.read = true; render(); });
  on('[data-m]', d => { const m = P.msgs.find(m => m.id == d.m); reply(m, m.choices[d.c]); });
  on('[data-buyp]', d => {
    const p=PROPS[d.buyp];if(!p||P.props.includes(d.buyp))return;
    const price=pactPrice(S,'property',cost(p.price));if(S.money<price)return;
    const money=S.money,n=S.ledger.length;
    addMoney(-price,'Achat : '+p.name);P.props.push(d.buyp);
    if(save(A.pl,A.pl.car))A.toast('Propriété acquise : '+p.name);
    else{S.money=money;S.ledger.length=n;P.props.pop();A.toast('Sauvegarde indisponible. Aucun CHF débité.',true);}
    render();
  });
  on('[data-tr]', d => { if (S.money < 1000) return; addMoney(-1000, 'Virement à ' + FACTIONS[d.tr].name); addRep(d.tr, 3); render(); });
  on('[data-buyc]', d => { const pr = cost(MODELS[d.buyc].price); if (S.money < pr) return; addMoney(-pr, 'Achat : ' + MODELS[d.buyc].name); P.garage.push(d.buyc); save(A.pl, A.pl.car); A.toast(MODELS[d.buyc].name + ' achetée'); A.deliverCar(d.buyc, sel); closePhone(); });
  on('[data-paint]', d => { sel = d.paint; go('paint'); });
  on('[data-col]', d => {
    const price=pactPrice(S,'garage',300),m=MODELS[sel];if(!m||S.money<price||!P.garage.includes(sel))return;
    const money=S.money,n=S.ledger.length,old=P.paint[sel];addMoney(-price,'Peinture : '+m.name);P.paint[sel]=+d.col;
    if(!save(A.pl,A.pl.car)){S.money=money;S.ledger.length=n;if(old===undefined)delete P.paint[sel];else P.paint[sel]=old;A.toast('Aucun CHF débité.',true);return;}
    A.deliverCar(sel);closePhone();
  });
  on('[data-gpsd]', d => { const D = DEALERS.find(x => x.id === d.gpsd); A.setMarker(D.x, D.z, D.col); A.toast('Itinéraire : ' + D.name); });
  on('[data-car]', d => { A.deliverCar(d.car); closePhone(); });
  on('[data-buye]', d => { const it = ITEMS[d.buye]; if (S.money < cost(it.price)) return; addMoney(-cost(it.price), 'Achat : ' + it.name); eqState().owned.push(d.buye); equip(d.buye); });
  on('[data-eq]', d => equip(d.eq));
  on('[data-buyw]', d => { const w = WEAPONS[d.buyw]; if (S.money < cost(w.price)) return; addMoney(-cost(w.price), 'Achat : ' + w.name); const Wp = weapState(); Wp.owned.push(d.buyw); Wp.mag[d.buyw] = w.mag; Wp.ammo[d.buyw] = w.mag; selectWeapon(d.buyw); save(A.pl, A.pl.car); render(); });
  on('[data-ammo]', d => { const w = WEAPONS[d.ammo], pack = w.mag * 2, pp = cost(pack * w.ammoPrice); if (S.money < pp) return; addMoney(-pp, 'Munitions : ' + w.name.split(' (')[0]); const Wp = weapState(); Wp.ammo[d.ammo] = (Wp.ammo[d.ammo] || 0) + pack; renderWeapon(); render(); });
  on('[data-sel]', d => { selectWeapon(d.sel); render(); });
  if (app === 'serments') $('ph-body').querySelectorAll('[data-serm],[data-serm-scene]').forEach(b => b.onclick = e => { e.stopPropagation(); sermentsPhoneClick(b, closePhone); });
  on('[data-avion]', d => { const S57 = window.__SURVOL; if (!S57) return; if (d.avion === 'stop') { S57.stop(); closePhone(); return; } if (fastBlock()) return; closePhone(); S57.start(d.avion); });
  on('[data-mgo]', d => { if (fastBlock() || !window.__MAISON) return; closePhone(); window.__MAISON.travelGo(d.mgo); }); // v55 Claude : voyages de l'app Maison
  on('[data-fast]', d => { const p = fastDests().find(p => p.id === d.fast); if (!p || !p.ok || fastBlock()) return; closePhone(); A.teleport(p.x, p.z); A.toast('Voyage rapide : ' + p.name); });
  on('[data-taxi]', d => { const p = taxiDests().find(p => p.id === d.taxi); if (!p || taxiBlock() || S.money < p.fare) return; addMoney(-p.fare, 'Taxi Léman : ' + p.name); closePhone(); A.teleport(p.x, p.z); A.toast('Le taxi te dépose : ' + p.name + ' · −' + p.fare + ' CHF'); });
  on('[data-shoot]', () => { closePhone(); setTimeout(() => { try { const url = A.snapshot(); photos.unshift({ url, where: A.district(), t: A.clock() }); photos = photos.slice(0, 12); A.toast('Photo prise · galerie du téléphone'); } catch (e) { A.toast('Photo impossible sur cet appareil', true); } }, 250); });
  on('[data-pv]', d => { photoSel = +d.pv; render(); });
  on('[data-pback]', () => { photoSel = null; render(); });
  on('[data-pdel]', () => { photos.splice(photoSel, 1); photoSel = null; render(); });
  on('[data-psave]', () => { const p = photos[photoSel]; if (!p || !dl) return; fetch(p.url).then(r => r.blob()).then(blob => dl.save({ filename: 'lausanne-' + Date.now() + '.jpg', data: blob })).then(() => { const m = $('ph-pmsg'); if (m) m.textContent = 'Photo enregistrée.'; }, e => { const m = $('ph-pmsg'); if (m) m.textContent = e && e.code === 'declined' ? 'Enregistrement annulé.' : 'Enregistrement impossible ici.'; }); });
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
  for (const d of DEALERS) if (d.x !== undefined) dot(d.x, d.z, '#ff9a5a', null, 5);
  for (const r of RUELLES) dot(r.x, r.z, gangCol(S.ru?.[r.id]), r.id, 4.5);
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
