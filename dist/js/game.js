// FactionManager, ReputationSystem, EconomyManager (base), SaveManager, DialogueEngine, MissionEngine
import { $, clamp } from './core.js';
import { DEFAULT_LOOK } from './human.js';

// six organisations entièrement fictives
export const FACTIONS = {
  bl: { name: 'Black Leman', desc: "Réseau d'influence et de prestige", col: '#d9b46a', chef: 'Ottavio Varenne', lieutenants: ['Aurelio Varenne', 'Claire Dumont-Sauge'], turf: 'Cité et Riponne', allies: ['hs'], rivals: ['ng'] },
  nc: { name: 'Night Crown', desc: 'Organisation de la vie nocturne', col: '#b44ad8', chef: 'Reine Saskia', lieutenants: ['Malo Ferrand'], turf: 'Flon City', allies: [], rivals: ['iw'] },
  iw: { name: 'Iron Wolves', desc: 'Faction industrielle', col: '#8a9098', chef: 'Gunnar Stalder', lieutenants: ['Brik Hoxha'], turf: 'Blécherette North', allies: ['ng'], rivals: ['nc'] },
  vs: { name: 'Velvet Syndicate', desc: 'Clan luxueux et mystérieux', col: '#a01e2e', chef: 'Madame Orsini', lieutenants: ['Ines Valloton'], turf: 'Ouchy Bay', allies: [], rivals: ['bl'] },
  ng: { name: 'North Ghosts', desc: 'Organisation rivale indépendante', col: '#5bb8dc', chef: 'Ilyan Rochat', lieutenants: ['Tess Morel'], turf: 'Sallaz Heights', allies: ['iw'], rivals: ['bl'] },
  hs: { name: 'Helvetic Shadow', desc: 'Société secrète', col: '#e8e4dc', chef: 'Le Notaire', lieutenants: [], turf: 'Inconnu', allies: ['bl'], rivals: [] },
};
export const RANKS = ['Inconnu', 'Associé', 'Initié', 'Soldat', 'Homme de confiance', 'Lieutenant', 'Capitaine', 'Consigliere', 'Parrain', 'Légende du Léman'];
// compétences réellement suivies dans la phase 1
export const SKILLS = { endurance: 'Endurance', conduite: 'Conduite', charisme: 'Charisme', negociation: 'Négociation' };

export const S = {
  state: 'title', money: 1500, rank: 0, rep: { bl: 0, nc: 0, iw: 0, vs: 0, ng: 0, hs: 0 }, skills: { endurance: 0, conduite: 0, charisme: 0, negociation: 0 },
  xp: { endurance: 0, conduite: 0 }, look: { ...DEFAULT_LOOK }, mission: { id: 'c1m1', step: 0, done: [] }, side: { active: null, step: null, bonus: 0, done: [] }, eq: null, weap: null, phone: null, hp: 100, stamina: 100, log: [],
  pos: null, carDamage: 0, ledger: [],
};
export const SAVE_KEY = 'loza-save-v1';
const KEY = SAVE_KEY;
let positionOf = p => p.saveAt || { x: p.x, z: p.z };
export function bindSavePosition(fn) { positionOf = fn; }
export function save(pl, car) {
  try {
    S.pos = pl ? positionOf(pl) : S.pos; S.carDamage = car ? car.damage : S.carDamage;
    localStorage.setItem(KEY, JSON.stringify({ v: 1, money: S.money, rank: S.rank, rep: S.rep, skills: S.skills, xp: S.xp, look: S.look, ch: S.ch, mission: S.mission, side: S.side, eq: S.eq, weap: S.weap, phone: S.phone, ru: S.ru, gr: S.gr, career: S.career, sup: S.sup, pos: S.pos, carDamage: S.carDamage, ledger: S.ledger.slice(-30), waterfront: S.waterfront || null, venues: S.venues || null, t: Date.now() }));
    return true;
  } catch (e) { return false; }
}
export function load() { try { const s = JSON.parse(localStorage.getItem(KEY)); return s && s.v === 1 ? s : null; } catch (e) { return null; } }
export function wipe() { try { localStorage.removeItem(KEY); } catch (e) {} }
export function apply(s) { Object.assign(S, { ch: s.ch || 'alanovic', money: s.money, rank: s.rank, rep: { ...S.rep, ...s.rep }, skills: { ...S.skills, ...s.skills }, xp: { ...S.xp, ...s.xp }, look: { ...DEFAULT_LOOK, ...s.look }, mission: s.mission, side: s.side || { active: null, step: null, bonus: 0, done: [] }, eq: s.eq || null, weap: s.weap || null, phone: s.phone || null, ru: s.ru || null, gr: s.gr || null, career: s.career || null, sup: s.sup || null, waterfront: s.waterfront || null, venues: s.venues || null, pos: s.pos, carDamage: s.carDamage || 0, ledger: s.ledger || [] }); }

export function addMoney(v, why) { S.money += v; S.ledger.push({ v, why, t: Date.now() }); }
export function addRep(f, v) { S.rep[f] = clamp((S.rep[f] || 0) + v, -100, 100); }
export function skillUp(k, v = 1) { S.skills[k] = clamp(S.skills[k] + v, 0, 10); }
export function promote(to, toast) { if (to > S.rank) { S.rank = to; toast && toast('Promotion : ' + RANKS[to]); } }
// promotion automatique : réputation + missions accomplies
export function checkRank(toast) {
  const best = Math.max(...Object.values(S.rep)), n = S.mission.done.length;
  const need = [[0, 0], [1, 10], [3, 25], [6, 40], [10, 55], [15, 65], [22, 75], [30, 85], [36, 92], [40, 100]];
  let r = 0; need.forEach(([m, rep], i) => { if (n >= m && best >= rep) r = i; });
  promote(r, toast);
}

// ---------------------------------------------------------------- DialogueEngine (répliques + choix)
let dq = [], onEnd = null, choiceCb = null;
export const dialogOpen = () => !$('dialog').classList.contains('hidden');
export function say(lines, cb) { dq.push(...lines); if (cb) { const p = onEnd; onEnd = p ? () => { p(); cb(); } : cb; } if (!dialogOpen()) next(); }
export function next() {
  if (choiceCb) return;
  const box = $('dialog');
  if (!dq.length) { box.classList.add('hidden'); document.body.classList.remove('talking'); const cb = onEnd; onEnd = null; cb && cb(); return; }
  const l = dq.shift(); l.onShow && l.onShow();
  box.classList.remove('hidden'); document.body.classList.add('talking');
  $('dwho').textContent = l.who || ''; $('dwho').style.color = l.col || ''; $('dtxt').textContent = l.txt;
  const ch = $('dchoices'); ch.innerHTML = '';
  $('dnext').style.display = l.choices ? 'none' : '';
  if (l.choices) {
    choiceCb = true;
    l.choices.forEach((c, i) => {
      const b = document.createElement('button'); b.className = 'dch'; b.type = 'button'; b.innerHTML = '<b>' + (i + 1) + '</b> ' + c.txt;
      b.onclick = e => { e.stopPropagation(); choiceCb = null; c.fn && c.fn(); next(); };
      ch.appendChild(b);
    });
  }
}
export function pickChoice(i) { const b = $('dchoices').children[i]; if (b) b.click(); }
