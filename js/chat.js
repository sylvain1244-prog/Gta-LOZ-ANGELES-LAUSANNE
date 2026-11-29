// Messagerie intelligente : phrases enregistrées qui déclenchent des actions dans la ville,
// texte libre compris par mots-clés (action) + réponse écrite par une mini IA (capacité « sample » de l'artefact),
// avec repli sur des réponses enregistrées quand l'IA n'est pas disponible. Tout reste fictif et arcade.
import { S, RANKS, addMoney, addRep } from './game.js';
import { CONTACTS, phoneState, receive } from './phone.js';
import { charOf } from './chars.js';
import { callGiver, job } from './city.js';
import { WANTED, lowerWanted } from './wanted.js';
import { RUELLES, GANGS, myGang, ownerName } from './gangs.js';
import { PL } from './mission.js';

let A = null, ai = null, aiState = 'wait'; // wait | on | off | denied
export function initChat(api) {
  A = api;
  try {
    const p = window.claude && window.claude.use ? window.claude.use('sample') : null;
    if (!p) { aiState = 'off'; return; }
    p.then(s => { ai = s; aiState = s ? 'on' : 'off'; A.onChatState && A.onChatState(); }, () => { aiState = 'off'; });
  } catch (e) { aiState = 'off'; }
}
export const chatAI = () => aiState === 'on' && phoneState().ai !== false;
export const aiLabel = () => aiState === 'on' ? (phoneState().ai !== false ? 'Mini IA active' : 'Mini IA coupée') : aiState === 'denied' ? 'Mini IA refusée · réponses enregistrées' : aiState === 'wait' ? 'Connexion à la mini IA…' : 'Réponses enregistrées (mini IA indisponible ici)';
export const aiAvailable = () => aiState === 'on';

// personnalités (fictives) utilisées par l'IA et par les réponses enregistrées
const PERSONA = {
  aurelio: 'Aurelio Varenne, lieutenant et fils du chef de la Black Leman. Loyal, sûr de lui, tutoie, appelle le joueur « associé ».',
  vaucher: 'Maître Vaucher, avocat d’affaires de la Black Leman. Très poli, vouvoie, phrases soignées, aime les honoraires.',
  orsini: 'Madame Orsini, cheffe du Velvet Syndicate. Élégante, ironique, vouvoie, parle de marbre et de bonnes tables.',
  notaire: 'Le Notaire, Helvetic Shadow. Froid, phrases très courtes, ne donne jamais de détails.',
  horloger: 'L’Horloger, contact anonyme. Parle par images liées au temps et aux aiguilles, énigmatique.',
  saskia: 'Reine Saskia, cheffe de la Night Crown, reine des nuits du Flon. Fière, cash, tutoie.',
  ilyan: 'Ilyan Rochat, chef des North Ghosts, rival méfiant. Sec, menaçant mais sans violence explicite.',
  gunnar: 'Gunnar Stalder, chef des Iron Wolves. Bourru, direct, parle de moteurs.',
};
const persona = th => PERSONA[th] || (th === 'bande' ? CONTACTS.bande.name + ', chef de la bande « ' + GANGS[myGang()].name + ' » du joueur. Parle comme un grand frère du quartier, tutoie, encourage à tenir les ruelles.' : CONTACTS[th]?.name || 'Un contact');

// phrases enregistrées : qui peut les recevoir, et ce qu'elles font
const ALL = Object.keys(PERSONA).concat('bande');
export const PRESETS = [
  { id: 'car', label: 'Amène-moi ma voiture', who: ['aurelio', 'bande', 'gunnar'] },
  { id: 'job', label: 'T’as un boulot pour moi ?', who: ['aurelio', 'bande', 'orsini', 'saskia'] },
  { id: 'turf', label: 'Quelle ruelle on prend ?', who: ['bande', 'aurelio'] },
  { id: 'cover', label: 'Couvre-moi (500 CHF)', who: ['vaucher', 'notaire'] },
  { id: 'where', label: 'On en est où ?', who: ['aurelio', 'notaire', 'horloger', 'bande'] },
  { id: 'meet', label: 'On se voit ?', who: ALL },
  { id: 'thanks', label: 'Merci, je te revaux ça', who: ALL },
];
export const presetsFor = th => PRESETS.filter(p => p.who.includes(th));

// détection d'intention dans un texte libre (seulement les actions que ce contact peut rendre)
const INTENT = [
  ['car', /voiture|bagnole|caisse|v[ée]hicule|moto|scooter|garage|ram[eè]ne/i],
  ['job', /boulot|job|travail|taf|mission|gagner|thune|fric|argent|course/i],
  ['turf', /ruelle|territoire|drapeau|terrain|bande|quartier/i],
  ['cover', /couvr|flic|police|garde|recherch|avocat|aide.*(loi|justice)|amende/i],
  ['where', /o[uù] on en est|on en est|objectif|quoi faire|que faire|prochaine|suite/i],
  ['meet', /voir|rencontr|rendez|rdv|retrouv|passer te voir/i],
  ['thanks', /merci|thanks|revaux|cool|parfait|bien jou/i],
];
const intentOf = (th, text) => { for (const [id, re] of INTENT) if (re.test(text) && PRESETS.find(p => p.id === id).who.includes(th)) return id; return null; };

// meeting points : lieu de la mission le plus lié à la famille du contact
const MEET = { aurelio: 'flon', vaucher: 'stf', orsini: 'stf', notaire: 'cath', horloger: 'riponne', saskia: 'flon', ilyan: 'riponne', gunnar: 'flon', bande: 'riponne' };

// exécute l'action ; renvoie { ok, fact } où fact décrit ce qui s'est passé (pour l'IA et le repli)
function run(id, th) {
  const pl = A.pl, P = phoneState();
  if (id === 'car') {
    const k = P.garage.includes(charOf().sig) ? charOf().sig : P.garage[P.garage.length - 1];
    if (!k) return { ok: false, fact: 'le joueur n’a aucun véhicule au garage' };
    if (pl.car) return { ok: false, fact: 'le joueur est déjà au volant' };
    A.deliverCar(k); return { ok: true, fact: 'tu fais livrer son véhicule à côté de lui, un repère bleu le montre' };
  }
  if (id === 'job') {
    if (job) return { ok: false, fact: 'le joueur a déjà un petit boulot en cours' };
    const g = callGiver();
    return g ? { ok: true, fact: 'tu lui envoies quelqu’un avec un petit boulot, un repère jaune le montre à ' + Math.round(Math.hypot(g.x - pl.x, g.z - pl.z)) + ' m' } : { ok: false, fact: 'pas de boulot pour l’instant, il est déjà occupé par une mission ou un contrat' };
  }
  if (id === 'turf') {
    const me = myGang(), ally = GANGS[me].ally;
    const list = RUELLES.filter(r => S.ru?.[r.id] !== 'me').map(r => ({ r, d: Math.hypot(r.x - pl.x, r.z - pl.z), o: S.ru?.[r.id] })).filter(x => x.o !== me && x.o !== ally).sort((a, b) => a.d - b.d);
    if (!list.length) return { ok: false, fact: 'le joueur tient déjà toutes les ruelles prenables' };
    const t = list[0]; A.setMarker(t.r.x, t.r.z, 0xe9b44c);
    return { ok: true, fact: 'tu conseilles la ruelle ' + t.r.id + ' « ' + t.r.name + ' » tenue par ' + ownerName(t.o) + ', à ' + Math.round(t.d) + ' m, un repère la montre ; il faut y planter le drapeau avec E et tenir' };
  }
  if (id === 'cover') {
    if (!WANTED.level) return { ok: false, fact: 'le joueur n’est pas recherché, rien à couvrir' };
    if (S.money < 500) return { ok: false, fact: 'le joueur n’a pas les 500 CHF demandés' };
    addMoney(-500, 'Honoraires : ' + CONTACTS[th].name); lowerWanted();
    return { ok: true, fact: 'contre 500 CHF tu calmes la Garde Lémanique, la recherche baisse d’une étoile (reste ' + WANTED.level + ')' };
  }
  if (id === 'where') {
    const o = A.objective() || 'Explore Loz’Angeles';
    return { ok: true, fact: 'l’objectif du joueur est : « ' + o + ' » ; il est à ' + A.district() + ', ' + S.money.toLocaleString('fr-CH') + ' CHF en poche' };
  }
  if (id === 'meet') {
    const p = PL[MEET[th] || 'flon']; if (!p) return { ok: false, fact: 'pas de lieu' };
    const q = A.snapToWalk(p.x, p.z); A.setMarker(q.x, q.z, 0xd9b46a);
    return { ok: true, fact: 'tu donnes rendez-vous du côté de ' + p.name + ', un repère le montre' };
  }
  if (id === 'thanks') { const f = CONTACTS[th].f; if (f && !P.flags['thx_' + th]) { P.flags['thx_' + th] = 1; addRep(f, 1); } return { ok: true, fact: 'le joueur te remercie' }; }
  return { ok: true, fact: '' };
}

// réponses enregistrées (repli ou phrases toutes faites)
const CANNED = {
  car: ['C’est réglé, ta caisse arrive. Ne la raye pas.', 'Un gars te la dépose au coin de la rue.', 'Livraison en route. Regarde le repère bleu.'],
  car_no: ['Tu es déjà au volant, associé.', 'Ton garage est vide. Passe chez un concessionnaire.'],
  job: ['J’ai quelqu’un pour toi. Suis le repère jaune.', 'Une commerçante cherche un coursier discret. Le repère te guide.'],
  job_no: ['Finis d’abord ce que tu as sur le feu.', 'Rien pour l’instant. Reviens plus tard.'],
  turf: ['Celle-là, sur ton GPS. Plante le drapeau et tiens bon.', 'Va voir la ruelle marquée. Leurs gars ne s’attendent à rien.'],
  turf_no: ['Tu tiens déjà tout ce qui se prend. Respect.'],
  cover: ['Votre dossier s’égare un peu. La Garde regarde ailleurs.', 'Considérez que la patrouille a d’autres priorités ce soir.'],
  cover_no: ['Personne ne vous cherche. Gardez votre argent.', 'Mes honoraires sont de 500 francs. Revenez quand vous les aurez.'],
  where: ['Regarde ton objectif en haut de l’écran. Et ne traîne pas.', 'Tu sais ce que tu as à faire.'],
  meet: ['Rendez-vous au repère. Viens seul.', 'Je t’attends là-bas.'],
  thanks: ['Pas de quoi. On s’en souviendra.', 'Avec plaisir. La famille, c’est la famille.'],
  chat: ['Bien reçu.', 'Je note.', 'On en reparle de vive voix.', 'Pas au téléphone.', 'Hm. Intéressant.'],
};
const pickOf = a => a[Math.random() * a.length | 0];
const canned = (id, ok) => pickOf(CANNED[id + (ok ? '' : '_no')] || CANNED[id] || CANNED.chat);

function context() {
  const P = phoneState();
  return 'Situation du joueur (' + charOf().name + ') : ' + S.money.toLocaleString('fr-CH') + ' CHF, rang ' + (RANKS[S.rank] || 'Inconnu') + ', quartier ' + A.district() + ', recherche ' + WANTED.level + '/5, ' + RUELLES.filter(r => S.ru?.[r.id] === 'me').length + ' ruelles tenues, ' + P.props.length + ' propriétés, heure ' + A.clock() + '.';
}
function history(th) { return phoneState().msgs.filter(m => m.th === th).slice(-6).map(m => (m.from === 'me' ? 'Joueur' : 'Toi') + ' : ' + m.text).join('\n'); }

const busy = {};
function addMine(th, text) { const P = phoneState(); P.msgs.push({ id: ++P.n, th, from: 'me', text, t: A.clock(), read: true }); }

// envoi depuis la messagerie (phrase enregistrée ou texte libre)
export async function chatSend(th, text, presetId) {
  if (!text || busy[th]) return; text = String(text).slice(0, 280);
  const P = phoneState(); addMine(th, text);
  const id = presetId || intentOf(th, text), res = id ? run(id, th) : { ok: true, fact: '' };
  busy[th] = true; P.typing = th; A.onChatState && A.onChatState();
  let out = null;
  if (!presetId && chatAI()) {
    const prompt = 'Tu joues un personnage de LOZ’ANGELES, un jeu vidéo arcade de mafia entièrement fictif dans un Lausanne stylisé. ' +
      'Personnage : ' + persona(th) + '\n' + context() + '\n' +
      (res.fact ? 'Ce que tu viens de faire ou de constater : ' + res.fact + '. Mentionne-le naturellement.\n' : '') +
      'Derniers messages :\n' + history(th) + '\n\n' +
      'Réponds au dernier message du joueur par un SMS en français, 1 ou 2 phrases courtes, dans ton personnage. ' +
      'Règles : fiction de jeu uniquement ; aucune méthode criminelle réelle, aucun détail pratique d’arme, de drogue ou de piratage ; aucun football ; pas de vraie personne ; pas de Markdown, pas d’émoji, pas de guillemets autour du message. ' +
      'Si on te demande quelque chose hors du jeu, réponds en restant dans le personnage et ramène la conversation au jeu.';
    const ctl = new AbortController(), to = setTimeout(() => ctl.abort(), 25000);
    try { const r = await ai(prompt, { modelTier: 'quick', cache: false, signal: ctl.signal }); out = (r && r.text || '').trim().replace(/^["«»\s]+|["«»\s]+$/g, '').slice(0, 400) || null; }
    catch (e) { if (e && e.code === 'not_granted') { aiState = 'denied'; } else if (e && e.code === 'rate_limited') A.toast('Mini IA saturée, réponse enregistrée', true); }
    clearTimeout(to);
  } else await new Promise(r => setTimeout(r, 700 + Math.random() * 600));
  busy[th] = false; if (P.typing === th) P.typing = null;
  if (!out && id === 'where') out = 'Ton objectif : ' + (A.objective() || 'explore Loz’Angeles') + '.';
  receive(th, out || canned(id || 'chat', res.ok));
}
export const isTyping = th => phoneState().typing === th;
