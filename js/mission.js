// MissionEngine : campagne « Les Ombres du Léman », chapitre 1, mission 1 (jouable de bout en bout)
import { S, FACTIONS, say, addRep, addMoney, skillUp, promote, checkRank, save, RANKS } from './game.js';
import { clamp } from './core.js';
import { rewardMul } from './chars.js';

// lieux réels (LV95) convertis dans le repère local au chargement
export const PLACES_LV95 = {
  flon: [2537979, 1152455, 'Lausanne-Flon'], riponne: [2538077, 1152765, 'Place de la Riponne'],
  stf: [2538130, 1152390, 'Place Saint-François'], cath: [2538305, 1152707, 'Place de la Cathédrale'],
};
export const PL = {};
export function initPlaces(meta) { for (const k in PLACES_LV95) { const [e, n, name] = PLACES_LV95[k]; PL[k] = { x: e - meta.E0, z: -(n - meta.N0), name }; } }

const BL = FACTIONS.bl.col, VS = FACTIONS.vs.col, HS = FACTIONS.hs.col, ME = '#ffffff';
export const MISSIONS = {
  c1m1: {
    chapter: 'Chapitre 1 · Le retour à Loz’Angeles', title: 'Le retour',
    steps: [
      { t: 'intro' },
      { t: 'phone', who: 'Aurelio Varenne', col: BL, lines: ["Alors c'est vrai, tu es revenu. Dix ans, et la ville a changé de maîtres.", "Monte à la Place de la Riponne. Je t'attends devant le palais. Viens seul."], obj: 'Rejoins Aurelio, Place de la Riponne' },
      { t: 'goto', at: 'riponne', r: 9, obj: 'Rejoins Aurelio, Place de la Riponne', contact: 'aurelio' },
      { t: 'talk', who: 'aurelio', run: ctx => say([
        { who: 'Aurelio Varenne', col: BL, txt: "Regarde-toi. Le costume a pris un peu de poussière, mais c'est bien toi." },
        { who: 'Aurelio Varenne', col: BL, txt: "Mon père tient encore la Cité. Les North Ghosts grignotent la Sallaz, la Night Crown règne sur le Flon. Pourquoi revenir maintenant ?" },
        { who: 'Toi', col: ME, txt: '…', choices: [
          { txt: "Pour reprendre ma place. Avec la famille.", fn: () => { addRep('bl', 6); skillUp('charisme'); say([{ who: 'Aurelio Varenne', col: BL, txt: "Bonne réponse. Mon père aime la loyauté." }]); } },
          { txt: "Je ne dois rien à personne. Je viens pour moi.", fn: () => { addRep('bl', -2); addRep('ng', 4); say([{ who: 'Aurelio Varenne', col: BL, txt: "Attention. À Loz'Angeles, ceux qui travaillent seuls finissent dans le lac." }]); } },
        ] },
        { who: 'Aurelio Varenne', col: BL, txt: "Prends ma Valmont, garée juste là. Madame Orsini t'attend Place Saint-François avec une enveloppe pour la famille." },
      ], () => ctx.advance()) },
      { t: 'car', obj: 'Monte dans la Valmont d’Aurelio' },
      { t: 'drive', at: 'stf', r: 12, obj: 'Conduis jusqu’à la Place Saint-François', contact: 'orsini' },
      { t: 'talk', who: 'orsini', run: ctx => say([
        { who: 'Madame Orsini', col: VS, txt: "Le revenant. Les Varenne envoient leurs fantômes faire les courses, maintenant ?" },
        { who: 'Madame Orsini', col: VS, txt: "L'enveloppe est pour Le Notaire, Place de la Cathédrale. Personne d'autre ne l'ouvre." },
        { who: 'Toi', col: ME, txt: '…', choices: [
          { txt: "Je prends l'enveloppe. Sans discuter.", fn: () => { addRep('vs', 3); say([{ who: 'Madame Orsini', col: VS, txt: "Poli. C'est rare." }]); } },
          { txt: "Le service a un prix : 600 francs pour le chauffeur.", fn: () => { skillUp('negociation'); addRep('vs', -4); addMoney(Math.round(600 * rewardMul()), 'Commission Orsini'); say([{ who: 'Madame Orsini', col: VS, txt: "Tiens. Et souviens-toi que je n'oublie jamais une dette." }]); } },
        ] },
        { who: 'Madame Orsini', col: VS, txt: "Fais vite. Les North Ghosts ont des yeux partout ce soir." },
      ], () => ctx.advance()) },
      { t: 'timed', at: 'cath', r: 12, time: 150, obj: 'Livre l’enveloppe au Notaire, Place de la Cathédrale', contact: 'notaire', chase: true },
      { t: 'talk', who: 'notaire', run: ctx => say([
        { who: 'Le Notaire', col: HS, txt: "Ponctuel. Et l'enveloppe est intacte. Les Varenne ont eu raison de te faire confiance." },
        { who: 'Le Notaire', col: HS, txt: "Ce qu'elle contient ne te regarde pas encore. Mais retiens mon visage : à Loz'Angeles, rien ne se signe sans moi." },
        { who: 'Aurelio Varenne', col: BL, txt: "(au téléphone) Le Notaire t'a vu. C'est le début. Bienvenue dans le Black Leman, associé." },
      ], () => ctx.advance()) },
      { t: 'end', run: ctx => { addMoney(Math.round(2500 * rewardMul()), 'Mission : Le retour'); addRep('bl', 10); addRep('hs', 5); promote(1); S.mission.done.push('c1m1'); checkRank(); ctx.toast('Mission accomplie · +' + Math.round(2500 * rewardMul()).toLocaleString('fr-CH') + ' CHF · rang ' + RANKS[S.rank]); ctx.finish(); } },
    ],
  },
};
export function currentStep() { const M = MISSIONS[S.mission.id]; return M ? M.steps[S.mission.step] : null; }
