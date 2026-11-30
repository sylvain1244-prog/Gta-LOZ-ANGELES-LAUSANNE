// V16 : histoires. Suite de la campagne « Les Ombres du Léman » (chapitres 2 et 3), un arc personnel pour chacun
// des quatre personnages et trois braquages. Les missions démarrent à des points de rendez-vous (colonnes de
// lumière : or = campagne, bleu = histoire personnelle, rouge = braquage), visibles sur la grande carte.
// Tout est fictif ; les « braquages » restent abstraits (tenir une zone, fuir), sans méthode réelle.
import { THREE, scene, rand, clamp, pick } from './core.js';
import { W, groundAt, edgePoint, inPlay } from './world.js';
import { S, FACTIONS, say, addMoney, addRep, skillUp, checkRank, save, RANKS } from './game.js';
import { PL } from './mission.js';
import { makeHuman, bakeHuman, animate } from './human.js';
import { spawnCar, CARS, MODELS } from './vehicle.js';
import { makeHostile, removeHostile, HOSTILES, weapState } from './weapons.js';
import { addWanted, clearWanted, WANTED } from './wanted.js';
import { charOf, rewardMul } from './chars.js';
import { receive } from './phone.js';

let A = null;
const ME = '#ffffff', C = k => FACTIONS[k].col;
// lieux (repère local, calés sur les vraies rues ; ramenés sur le trottoir ou la chaussée au chargement)
const SPOTS = {
  belair: [-254, -40], bourg: [230, 200], montbenon: [-254, 215], gare: [-260, 500], grancy: [-300, 770], delices: [-361, 1087], jordils: [-410, 1319],
  port: [-363, 1649], navigation: [-558, 1597], cour: [-600, 1000], dapples: [-574, 730], chauderon: [-440, -160], vigie: [-640, 20], portfranc: [-485, -31],
  sebeillon: [-1033, -191], prelaz: [-1550, -300], morges: [-1500, -520], malley: [-2154, -325], martinet: [-2022, -534], chablais: [-2234, -560],
  europe: [-202, 119], midi: [11, 383], grotte: [99, 437], derriere: [236, 300], palud: [38, -3], milan: [-690, 668],
};
function spot(k) { if (PL[k]) return PL[k]; const s = SPOTS[k]; return s ? { x: s[0], z: s[1] } : PL.riponne; }

// ------------------------------------------------------------------ missions
// pas : talk (répliques), phone, goto (car: 'any' | 'own'), timed, collect, kill, hold, escape, chase, getaway, choice, end
const MAIN = '#e9b44c', PERSO = '#5bb8dc', HEIST = '#e0453a', ANNEXE = '#7ad05a';
export const STORY = [
  // ---------------- Chapitre 2 · Les maîtres de la ville
  { id: 'c2m1', kind: 'main', chapter: 'Chapitre 2 · Les maîtres de la ville', title: 'La nuit du Flon', giver: 'riponne', who: 'Aurelio Varenne', f: 'bl', need: ['c1m1'], reward: 4000, rep: { bl: 8, ng: -6 },
    brief: ["Les North Ghosts vendent de la protection aux bars du Flon. Sous notre nez.", "Reine Saskia ferme les yeux tant qu'on lui laisse ses néons. Va voir son portier, puis montre aux Ghosts que le Flon n'est pas à vendre."],
    steps: [
      { t: 'goto', at: 'flon', r: 10, obj: 'Retrouve le portier de la Night Crown au Flon', npc: { name: 'Malo Ferrand', f: 'nc' } },
      { t: 'talk', lines: [['Malo Ferrand', 'nc', "Saskia t'attendait. Les Ghosts sont trois, en bas de la Voie du Chariot. Ils ont des armes et pas beaucoup de cervelle."], ['Malo Ferrand', 'nc', "La Night Crown ne bougera pas. Ce soir, c'est ton problème."]] },
      { t: 'kill', at: 'europe', n: 4, col: 0x5bb8dc, obj: 'Chasse les North Ghosts de la Place de l’Europe' },
      { t: 'escape', level: 2, obj: 'La Garde Lémanique arrive : sème-la' },
      { t: 'phone', who: 'Aurelio Varenne', f: 'bl', lines: ["Le Flon parle de toi ce soir. Mon père aussi. Repose-toi, la suite se passe au bord du lac."] },
    ] },
  { id: 'c2m2', kind: 'main', chapter: 'Chapitre 2 · Les maîtres de la ville', title: 'Les quais d’Ouchy', giver: 'navigation', who: 'Madame Orsini', f: 'vs', need: ['c2m1'], reward: 5500, rep: { vs: 10 },
    brief: ["Ouchy est à moi : les palaces, les terrasses, les bateaux. Un comptable des Ghosts a pris des photos de mes invités.", "Il va s'enfuir en voiture dès qu'il te verra. Rattrape-le. Je veux l'appareil, pas un scandale."],
    steps: [
      { t: 'getcar', kind: 'coupe', obj: 'Monte dans le coupé du Velvet Syndicate' },
      { t: 'chase', at: 'jordils', kind: 'citadine', col: 0x2a6a8a, time: 150, obj: 'Rattrape la voiture du comptable des Ghosts' },
      { t: 'talk', lines: [['Le comptable', 'ng', "D'accord, d'accord ! Prenez l'appareil ! Ilyan va me tuer de toute façon…"], ['Toi', null, "Dis à Ilyan qu'Ouchy n'est pas à vendre non plus."]] },
      { t: 'goto', at: 'port', r: 9, car: 'any', obj: 'Rapporte l’appareil à Madame Orsini, au port d’Ouchy', npc: { name: 'Madame Orsini', f: 'vs' } },
      { t: 'talk', lines: [['Madame Orsini', 'vs', "Pas une rayure, pas un cri. Tu apprends vite. La Brume d'Ouchy part à l'heure, et toi aussi."]] },
    ] },
  { id: 'c2m3', kind: 'main', chapter: 'Chapitre 2 · Les maîtres de la ville', title: 'Fer et rouille', giver: 'malley', who: 'Gunnar Stalder', f: 'iw', need: ['c2m2'], reward: 6500, rep: { iw: 12, ng: -8 },
    brief: ["Malley, c'est du fer, de la rouille et des gens qui travaillent. Les Iron Wolves tiennent les entrepôts depuis trente ans.", "Les Ghosts veulent mon dépôt du Martinet. Tiens-le avec mes gars jusqu'à ce que le camion soit chargé."],
    steps: [
      { t: 'goto', at: 'martinet', r: 12, obj: 'Rejoins le dépôt des Iron Wolves, chemin du Martinet' },
      { t: 'hold', at: 'martinet', r: 22, time: 60, waves: 3, col: 0x5bb8dc, obj: 'Tiens le dépôt pendant le chargement' },
      { t: 'phone', who: 'Gunnar Stalder', f: 'iw', lines: ["Le camion est parti. Les Wolves ont la mémoire longue, l'ami. Dans les deux sens."] },
    ] },
  { id: 'c2m4', kind: 'main', chapter: 'Chapitre 2 · Les maîtres de la ville', title: 'Le guet de la Cathédrale', giver: 'cath', who: 'Le Notaire', f: 'hs', need: ['c2m3'], reward: 7000, rep: { hs: 12 },
    brief: ["Trois enveloppes ont été déposées cette nuit dans la Cité. Personne ne doit les lire avant moi.", "Le guet crie les heures depuis six siècles. Ramène-les avant qu'il ne crie la prochaine."],
    steps: [
      { t: 'collect', pts: ['cath', 'derriere', 'riponne'], spread: 30, time: 210, obj: 'Récupère les trois enveloppes dans la Cité' },
      { t: 'timed', at: 'cath', r: 9, time: 90, obj: 'Rapporte les enveloppes au Notaire', npc: { name: 'Le Notaire', f: 'hs' } },
      { t: 'talk', lines: [['Le Notaire', 'hs', "Les cachets sont intacts. Tu ne les as pas ouvertes. Je le sais, parce que moi, je l'aurais fait."]] },
    ] },
  { id: 'c2m5', kind: 'main', chapter: 'Chapitre 2 · Les maîtres de la ville', title: 'Le conseil de Montbenon', giver: 'montbenon', who: 'Ottavio Varenne', f: 'bl', need: ['c2m4'], reward: 9000, rep: { bl: 5, vs: 5 }, rank: 3,
    brief: ["Six familles, une esplanade, et le lac pour témoin. Le conseil se réunit ce soir sous les tilleuls de Montbenon.", "Tu y seras, comme garde du corps. Et peut-être un peu plus."],
    steps: [
      { t: 'goto', at: 'montbenon', r: 10, obj: 'Rejoins le conseil sur l’esplanade de Montbenon', npc: { name: 'Ottavio Varenne', f: 'bl' } },
      { t: 'choice', who: 'Ottavio Varenne', f: 'bl', txt: "Orsini veut Ouchy, moi la Cité, Gunnar Malley. Et Ilyan veut tout. Le conseil te demande de choisir ton camp, devant eux.", choices: [
        ['La famille Varenne. Comme toujours.', { bl: 12, vs: -4 }, "Ottavio sourit. Pour la première fois depuis dix ans."],
        ['Le Velvet Syndicate. Ouchy a de l’avenir.', { vs: 12, bl: -6 }, "Madame Orsini lève son verre. Ottavio, lui, ne dit rien."],
        ['Personne. Je travaille pour moi.', { bl: -3, vs: -3, ng: 4 }, "Un silence glacé tombe sur l'esplanade. Le Notaire note quelque chose."]] },
      { t: 'kill', at: 'montbenon', n: 5, col: 0x5bb8dc, obj: 'Les North Ghosts attaquent le conseil : repousse-les' },
      { t: 'phone', who: 'Le Notaire', f: 'hs', lines: ["Ilyan Rochat a montré son jeu. Le chapitre suivant s'écrira avec lui ou sans lui. Je vous appellerai."] },
    ] },
  // ---------------- Chapitre 3 · Légende du Léman
  { id: 'c3m1', kind: 'main', chapter: 'Chapitre 3 · Légende du Léman', title: 'L’Horloger', giver: 'bourg', who: 'L’Horloger', f: 'hs', need: ['c2m5'], reward: 9000, rep: { hs: 10 },
    brief: ["(message chiffré) Rue de Bourg. Un coursier des Ghosts transporte le registre des terrains du lac.", "Il roule vite. Toi, roule plus vite."],
    steps: [
      { t: 'getcar', kind: 'sport', obj: 'Une sportive t’attend Rue de Bourg' },
      { t: 'chase', at: 'grotte', kind: 'roadster', col: 0x2a6a8a, time: 140, obj: 'Intercepte le coursier des Ghosts' },
      { t: 'escape', level: 2, obj: 'Sème la Garde Lémanique' },
      { t: 'goto', at: 'cath', r: 10, obj: 'Dépose le registre à l’étude du Notaire' },
    ] },
  { id: 'c3m2', kind: 'main', chapter: 'Chapitre 3 · Légende du Léman', title: 'Le registre du lac', giver: 'cath', who: 'Le Notaire', f: 'hs', need: ['c3m1'], reward: 12000, rep: { hs: 10, ng: -10 },
    brief: ["Ce registre dit qui possède les rives du Léman depuis 1890. Ilyan le veut pour faire chanter la ville entière.", "Ses hommes vont venir. Garde l'étude pendant que je fais les copies."],
    steps: [
      { t: 'hold', at: 'cath', r: 20, time: 75, waves: 4, col: 0x5bb8dc, obj: 'Protège l’étude du Notaire' },
      { t: 'escape', level: 3, obj: 'Toute la Cité a entendu : sème la Garde Lémanique' },
    ] },
  { id: 'c3m3', kind: 'main', chapter: 'Chapitre 3 · Légende du Léman', title: 'Légende du Léman', giver: 'gare', who: 'Aurelio Varenne', f: 'bl', need: ['c3m2'], reward: 30000, rep: { bl: 10, vs: 10, iw: 8, ng: -20 }, rank: 6,
    brief: ["Ilyan Rochat a réservé la Brume d'Ouchy pour quitter la ville avec le registre original.", "Toutes les familles sont avec toi ce soir. Descends au lac. Finis-le."],
    steps: [
      { t: 'goto', at: 'navigation', r: 14, car: 'any', obj: 'Descends à Ouchy, Place de la Navigation' },
      { t: 'kill', at: 'navigation', n: 6, col: 0x5bb8dc, obj: 'Élimine la garde d’Ilyan Rochat' },
      { t: 'chase', at: 'jordils', kind: 'suv', col: 0x1d3a4a, time: 160, obj: 'Ilyan s’enfuit en tout-terrain : rattrape-le' },
      { t: 'choice', who: 'Ilyan Rochat', f: 'ng', txt: "Tu crois que la ville t'appartient, maintenant ? Elle n'appartient à personne. Elle te mangera comme moi.", choices: [
        ['Le livrer à la Garde Lémanique.', { hs: 6, bl: -2 }, "La Garde Lémanique l'emmène. Le Notaire range le registre dans un coffre que personne ne retrouvera."],
        ['L’exiler. Le premier train pour ailleurs.', { bl: 4, ng: 6 }, "Ilyan monte dans le dernier train de la Gare, sans un regard en arrière."],
        ['Le remettre aux familles.', { bl: 8, vs: 6, ng: -10 }, "Les familles l'emmènent. On ne le reverra plus à Loz'Angeles."]] },
      { t: 'phone', who: 'Le Notaire', f: 'hs', lines: ["La ville a un nouveau nom sur ses lèvres. Le tien. Bienvenue parmi les légendes du Léman."] },
    ] },

  // ---------------- Histoires personnelles
  // Alanovic : les fantômes de la guerre
  { id: 'pa1', kind: 'perso', ch: 'alanovic', title: 'Le frère d’armes', giver: 'prelaz', who: 'Dragan', f: null, need: ['c1m1'], reward: 3500, skill: 'endurance',
    brief: ["Alanovic ? Alanovic le Silencieux, ici, à Prélaz ? Tu te souviens de moi ? La colline, l'hiver, la radio qui ne marchait plus…", "Je travaille pour les Iron Wolves maintenant. Et ils me demandent des choses que je ne veux plus faire. Aide-moi."],
    steps: [
      { t: 'goto', at: 'sebeillon', r: 12, obj: 'Retrouve le contremaître des Iron Wolves, rue de Sébeillon', npc: { name: 'Brik Hoxha', f: 'iw' } },
      { t: 'choice', who: 'Brik Hoxha', f: 'iw', txt: "Dragan doit 8000 francs aux Wolves. Il paiera, ou il travaillera. C'est simple.", choices: [
        ['Je paie sa dette. 2000 francs maintenant, le reste en services.', { iw: 4 }, "Brik compte les billets. « Les services, on en reparlera. »", -2000],
        ['Dragan a fini de travailler pour toi.', { iw: -8 }, "Brik siffle entre ses dents. Trois gars sortent de l'entrepôt."]] },
      { t: 'kill', at: 'sebeillon', n: 3, col: 0x8a9098, obj: 'Défends-toi', ifChoice: 1 },
      { t: 'goto', at: 'prelaz', r: 10, obj: 'Retourne voir Dragan à Prélaz', npc: { name: 'Dragan', f: null } },
      { t: 'talk', lines: [['Dragan', null, "Tu n'as pas changé. Toujours le premier debout quand ça tire."], ['Alanovic', null, "La guerre est finie, Dragan. Pour toi aussi."]] },
    ] },
  { id: 'pa2', kind: 'perso', ch: 'alanovic', title: 'Dettes de sang', giver: 'prelaz', who: 'Dragan', f: null, need: ['pa1'], reward: 5500, skill: 'endurance',
    brief: ["Ils ont trouvé l'épicerie de ma sœur, à Malley. Ils disent que la dette a des intérêts.", "Elle ne fermera pas. Pas cette fois."],
    steps: [
      { t: 'goto', at: 'chablais', r: 12, car: 'any', obj: 'Rejoins l’épicerie de la sœur de Dragan, à Malley' },
      { t: 'hold', at: 'chablais', r: 18, time: 50, waves: 3, col: 0x8a9098, obj: 'Protège l’épicerie' },
      { t: 'talk', lines: [['Mirela', null, "Mon frère m'avait parlé de toi. Il avait oublié de dire que tu étais têtu."]] },
    ] },
  { id: 'pa3', kind: 'perso', ch: 'alanovic', title: 'Le dernier ordre', giver: 'malley', who: 'Gzim', f: null, need: ['pa2', 'c2m3'], reward: 9000, rep: { iw: -10 }, skill: 'endurance',
    brief: ["Brik Hoxha a mis un prix sur ta tête. Les Svrenjak ne laissent pas faire ça. Moi non plus.", "Il se cache dans les entrepôts de Malley. Fais ce que tu sais faire, soldat. Une dernière fois."],
    steps: [
      { t: 'kill', at: 'martinet', n: 5, col: 0x8a9098, obj: 'Entre dans les entrepôts de Malley' },
      { t: 'chase', at: 'chablais', kind: 'pickup', col: 0x5a5a5a, time: 120, obj: 'Brik s’enfuit en pick-up : rattrape-le' },
      { t: 'escape', level: 2, obj: 'Sème la Garde Lémanique' },
      { t: 'phone', who: 'Gzim', f: null, lines: ["Brik a quitté le canton. Dragan dort tranquille. Toi aussi, j'espère. Les Svrenjak te doivent une fière chandelle."] },
    ] },
  // Giuseppe : le sourire de Naples
  { id: 'pg1', kind: 'perso', ch: 'giuseppe', title: 'Un nom d’emprunt', giver: 'stf', who: 'Don Enzo', f: null, need: ['c1m1'], reward: 3500, skill: 'charisme',
    brief: ["Giuseppe… c'est ton vrai nom ? Non ? Peu importe. À Naples on dit : un nom, c'est un manteau.", "Le Caffè Lozangelo s'est fait voler le carnet de recettes de ma grand-mère. Trois pages sont dispersées dans le quartier. Ramène-les."],
    steps: [
      { t: 'collect', pts: ['stf', 'bourg', 'midi'], spread: 25, time: 200, obj: 'Retrouve les trois pages du carnet de recettes' },
      { t: 'goto', at: 'stf', r: 10, obj: 'Rapporte le carnet à Don Enzo', npc: { name: 'Don Enzo', f: null } },
      { t: 'talk', lines: [['Don Enzo', null, "La ricetta del ragù ! Tu viens de gagner un ami. Et un plat de pâtes par semaine, à vie."]] },
    ] },
  { id: 'pg2', kind: 'perso', ch: 'giuseppe', title: 'La dolce vita d’Ouchy', giver: 'port', who: 'Madame Orsini', f: 'vs', need: ['pg1'], reward: 6000, rep: { vs: 6 }, skill: 'charisme',
    brief: ["Un invité très important arrive à la gare. Il a besoin d'un chauffeur élégant, discret et qui sourit.", "Tu coches deux cases sur trois. Ramène-le au port sans une rayure sur la limousine."],
    steps: [
      { t: 'getcar', kind: 'limo', obj: 'Prends la limousine du Velvet Syndicate' },
      { t: 'goto', at: 'gare', r: 12, car: 'own', obj: 'Va chercher l’invité à la Gare', npc: { name: 'Le comte Valdieri', f: null } },
      { t: 'talk', lines: [['Le comte Valdieri', null, "Au port, je vous prie. Et sans secousses : j'ai bu trop de chasselas dans le train."]] },
      { t: 'timed', at: 'port', r: 12, time: 120, car: 'own', careful: 40, obj: 'Conduis le comte au port d’Ouchy, en douceur' },
      { t: 'talk', lines: [['Le comte Valdieri', null, "Charmant. Vous avez des mains de pianiste et un pied de pilote. Je dirai du bien de vous à Madame."]] },
    ] },
  { id: 'pg3', kind: 'perso', ch: 'giuseppe', title: 'Il passato', giver: 'europe', who: 'Inconnu', f: null, need: ['pg2', 'c2m2'], reward: 8000, skill: 'negociation',
    brief: ["(SMS) Je sais qui tu étais avant Loz'Angeles. J'ai les photos. Place de l'Europe, maintenant."],
    steps: [
      { t: 'goto', at: 'europe', r: 10, obj: 'Rends-toi Place de l’Europe' },
      { t: 'chase', at: 'grancy', kind: 'scooter', col: 0xe9e2d0, time: 130, obj: 'Le photographe s’enfuit à scooter : rattrape-le' },
      { t: 'choice', who: 'Le photographe', f: null, txt: "Je… je voulais juste de l'argent ! Les photos de Naples, de l'incendie… Je les détruis, promis !", choices: [
        ['Acheter son silence. 3000 francs.', {}, "Il prend l'argent et la carte mémoire change de main. Giuseppe n'a jamais existé à Naples.", -3000],
        ['Lui faire peur. Très peur.', { vs: -2 }, "Il prend le premier train pour Genève. On ne reverra jamais ses photos."]] },
      { t: 'phone', who: 'Don Enzo', f: null, lines: ["On m'a dit pour le photographe. Bien joué, ragazzo. Ton passé reste à Naples. Ton avenir est ici."] },
    ] },
  // Nicolas : enfant du pays
  { id: 'pn1', kind: 'perso', ch: 'nicolas', title: 'Les escaliers', giver: 'flon', who: 'Fred', f: null, need: ['c1m1'], reward: 3000, skill: 'endurance',
    brief: ["Nico ! Le gamin du Flon qui connaît chaque escalier de la ville ! Prouve-le.", "Un paquet doit monter du Flon à la Cathédrale en moins de deux minutes. À pied. Les voitures, c'est pour les touristes."],
    steps: [
      { t: 'timed', at: 'cath', r: 9, time: 120, foot: true, obj: 'Monte à pied du Flon à la Cathédrale' },
      { t: 'phone', who: 'Fred', f: null, lines: ["T'as pas perdu la main. Les gars du TrailerPark ont parié contre toi. Moi, j'ai gagné cent balles."] },
    ] },
  { id: 'pn2', kind: 'perso', ch: 'nicolas', title: 'La fête de Sévelin', giver: 'vigie', who: 'Fred', f: null, need: ['pn1'], reward: 5000, rep: { nc: -4 }, skill: 'conduite',
    brief: ["La Night Crown a « emprunté » nos trois sonos pour sa fête dans les anciennes usines. Je les veux pour samedi.", "Prends une camionnette, ramasse les caisses, ramène tout à la Vigie."],
    steps: [
      { t: 'getcar', kind: 'fourgon', obj: 'Prends la fourgonnette du TrailerPark' },
      { t: 'collect', pts: ['portfranc', 'sebeillon', 'chauderon'], spread: 25, time: 260, car: true, obj: 'Récupère les trois sonos (en fourgonnette)' },
      { t: 'goto', at: 'vigie', r: 12, car: 'own', obj: 'Ramène les sonos à la Vigie' },
    ] },
  { id: 'pn3', kind: 'perso', ch: 'nicolas', title: 'Le canton contre-attaque', giver: 'gare', who: 'Fred', f: null, need: ['pn2', 'c2m3'], reward: 8000, skill: 'conduite',
    brief: ["La Garde Lémanique a ta photo. Quelqu'un t'a balancé. Il faut quitter le centre avant qu'ils ferment la ville.", "La Brume d'Ouchy t'attend au port. Le capitaine est un cousin. Trois étoiles au cul : bonne chance."],
    steps: [
      { t: 'escape', level: 3, obj: 'Sème la Garde Lémanique (trois étoiles)' },
      { t: 'goto', at: 'port', r: 12, obj: 'Rejoins la Brume d’Ouchy au port', npc: { name: 'Capitaine Rapin', f: null } },
      { t: 'talk', lines: [['Capitaine Rapin', null, "Monte, petit. Le lac ne pose pas de questions. Demain, on dira que tu étais à la pêche."]] },
    ] },
  // Pedro : l'autre rive
  { id: 'pp1', kind: 'perso', ch: 'pedro', title: 'Le créancier', giver: 'gare', who: 'Nacho', f: null, need: ['c1m1'], reward: 3500, skill: 'negociation',
    brief: ["Pedro, on a un problème. Un homme est descendu du train de Genève. Il demande après toi. Il dit qu'il s'appelle El Contador.", "Va voir ce qu'il veut. Et ne signe rien."],
    steps: [
      { t: 'goto', at: 'midi', r: 10, obj: 'Retrouve El Contador rue du Midi', npc: { name: 'El Contador', f: null } },
      { t: 'choice', who: 'El Contador', f: null, txt: "Pedro Alcázar. Tu as quitté Medellín avec une valise qui n'était pas à toi. Mes patrons veulent la valise. Ou sa valeur.", choices: [
        ['Je n’ai plus rien. Dis-leur que je suis mort.', {}, "El Contador sourit. « Les morts ne prennent pas le métro. Je reviendrai. »"],
        ['Je paierai. À ma façon, à mon rythme.', {}, "« Ton rythme, c'est le mien. Tu as un mois. » Il te tend une carte de visite blanche."]] },
      { t: 'phone', who: 'Nacho', f: null, lines: ["El Contador ne vient jamais seul. Prépare-toi, hermano. L'Atlantique, c'est pas assez large."] },
    ] },
  { id: 'pp2', kind: 'perso', ch: 'pedro', title: 'Le prix des choses', giver: 'grancy', who: 'Nacho', f: null, need: ['pp1'], reward: 6500, skill: 'negociation',
    brief: ["Pour payer le Contador, il faut de l'argent propre et vite. Trois commerçants de Sous-Gare nous doivent des services.", "Passe les voir. Gentiment. Toi, tu sais le prix des choses."],
    steps: [
      { t: 'collect', pts: ['grancy', 'dapples', 'delices'], spread: 20, time: 240, obj: 'Passe chez les trois commerçants de Sous-Gare' },
      { t: 'goto', at: 'gare', r: 12, obj: 'Rapporte l’argent à Nacho, Place de la Gare', npc: { name: 'Nacho', f: null } },
      { t: 'talk', lines: [['Nacho', null, "Pas un mot plus haut que l'autre et les comptes sont bons. Tu aurais fait un excellent banquier, Pedro."]] },
    ] },
  { id: 'pp3', kind: 'perso', ch: 'pedro', title: 'Cuentas claras', giver: 'cour', who: 'Nacho', f: null, need: ['pp2', 'c2m2'], reward: 9500, skill: 'negociation',
    brief: ["El Contador ne veut plus l'argent. Il veut un exemple. Ses hommes t'attendent avenue de Cour.", "On y va ensemble. Les Latinos n'abandonnent pas les leurs."],
    steps: [
      { t: 'kill', at: 'cour', n: 5, col: 0xc0a040, obj: 'Neutralise les hommes d’El Contador' },
      { t: 'chase', at: 'delices', kind: 'berline', col: 0xe8e8e8, time: 140, obj: 'El Contador s’enfuit : rattrape sa berline' },
      { t: 'talk', lines: [['El Contador', null, "Bien. Très bien. Mes patrons comprendront que la Suisse est trop loin. Cuentas claras, Pedro."], ['Pedro', null, "Cuentas claras. Et ne remets jamais les pieds au bord du lac."]] },
    ] },

  // ---------------- Braquages (abstraits : tenir la zone, fuir, livrer)
  { id: 'h1', kind: 'heist', title: 'Braquage · Bijouterie Diamantine', giver: 'bourg', who: 'Corvo', f: null, need: ['c2m1'], reward: 18000, rep: { vs: -4 },
    brief: ["Rue de Bourg, la Bijouterie Diamantine. Vitrines blindées, alarme reliée à la Garde. Mais les vitrines s'ouvrent pour les bons clients.", "Tu tiens la boutique, mon équipe s'occupe du reste. Puis tu files au garage du Port-Franc."],
    steps: [
      { t: 'plan', txt: 'Comment veux-tu jouer le coup ?', choices: [['Discret : on attend la fermeture (moins de police, plus long)', { time: 55, level: 2 }], ['Rapide : on entre maintenant (plus de police, plus court)', { time: 30, level: 3 }]] },
      { t: 'goto', at: 'bourg', r: 10, obj: 'Rejoins l’équipe devant la bijouterie' },
      { t: 'hold', at: 'bourg', r: 16, time: 'plan', waves: 2, col: 0x2a3a5a, guards: true, obj: 'Tiens la boutique pendant que l’équipe travaille' },
      { t: 'getaway', kind: 'berline', level: 'plan', obj: 'Monte dans la voiture de fuite' },
      { t: 'escape', level: 'plan', obj: 'Sème la Garde Lémanique' },
      { t: 'goto', at: 'portfranc', r: 12, car: 'any', obj: 'Dépose le butin au garage du Port-Franc' },
    ] },
  { id: 'h2', kind: 'heist', title: 'Braquage · Le fourgon de la Gare', giver: 'midi', who: 'Corvo', f: null, need: ['h1'], reward: 26000,
    brief: ["Chaque jeudi, un fourgon de transport de fonds quitte la Gare vers Ouchy. Il ne s'arrête jamais.", "Toi, tu vas l'arrêter. Sans blesser les convoyeurs : on veut l'argent, pas une guerre."],
    steps: [
      { t: 'getcar', kind: 'suv', obj: 'Prends le tout-terrain préparé par Corvo' },
      { t: 'chase', at: 'gare', kind: 'fourgon', col: 0x6b7378, time: 150, obj: 'Intercepte le fourgon blindé' },
      { t: 'hold', at: 'here', r: 14, time: 35, waves: 2, col: 0x2a3a5a, guards: true, obj: 'Tiens la position pendant l’ouverture du fourgon' },
      { t: 'escape', level: 3, obj: 'Sème la Garde Lémanique' },
      { t: 'goto', at: 'malley', r: 14, car: 'any', obj: 'Planque l’argent dans un entrepôt de Malley' },
    ] },
  { id: 'h3', kind: 'heist', title: 'Braquage · Casino de Montbenon', giver: 'europe', who: 'Corvo', f: null, need: ['h2', 'c2m5'], reward: 45000, rank: 5,
    brief: ["Le coup d'une vie. Le casino de Montbenon, la nuit du grand tournoi. Trois badges d'accès sont cachés chez des employés.", "Récupère les badges, tiens la salle des coffres, puis disparais à Malley. Si ça marche, on ne travaillera plus jamais."],
    steps: [
      { t: 'collect', pts: ['montbenon', 'belair', 'chauderon'], spread: 30, time: 260, obj: 'Récupère les trois badges d’accès' },
      { t: 'goto', at: 'montbenon', r: 12, obj: 'Entre dans le casino de Montbenon' },
      { t: 'hold', at: 'montbenon', r: 20, time: 70, waves: 4, col: 0x2a3a5a, guards: true, obj: 'Tiens la salle des coffres' },
      { t: 'getaway', kind: 'sport', level: 4, obj: 'Monte dans la sportive de fuite' },
      { t: 'escape', level: 4, obj: 'Sème la Garde Lémanique (quatre étoiles)' },
      { t: 'goto', at: 'malley', r: 14, car: 'any', obj: 'Disparais à Malley' },
    ] },
  // ---------------- V20 : quêtes annexes (vert, « A » sur la carte)
  { id: 'an1', kind: 'annexe', title: 'Le latte de 8 h 02', giver: 'gare', who: 'Jessica, gérante Starbubuck', f: null, need: [], reward: 650,
    brief: ["Le directeur de la Banque Crédit Suissou veut son latte à l'avoine à 8 h 02. Pas 8 h 03.", "Mon livreur est tombé dans les escaliers du Grand-Pont. Tu cours vite ?"],
    steps: [
      { t: 'timed', at: 'europe', r: 8, time: 75, obj: 'Livre le latte Place de l’Europe avant qu’il refroidisse', npc: { name: 'Le directeur', f: null } },
      { t: 'talk', lines: [['Le directeur', null, "Avoine, sans sucre, 64 degrés. Parfait. Dites à Jessica que la banque reste cliente."]] },
    ] },
  { id: 'an2', kind: 'annexe', title: 'Les vélos de la Riponne', giver: 'palud', who: 'Mme Pittet, marché de la Palud', f: null, need: [], reward: 900,
    brief: ["Quelqu'un vole les vélos-cargos du marché. Trois ont été cachés dans la Cité.", "Rapporte les cadenas et les plaques : la police dit qu'elle a « d'autres priorités »."],
    steps: [
      { t: 'collect', pts: ['cath', 'bourg', 'derriere'], spread: 22, time: 200, obj: 'Retrouve les trois plaques de vélos volés' },
      { t: 'goto', at: 'palud', r: 9, obj: 'Rapporte-les à Mme Pittet, Place de la Palud', npc: { name: 'Mme Pittet', f: null } },
      { t: 'talk', lines: [['Mme Pittet', null, "Des gamins de Prélaz, hein ? Je vais leur offrir un stand. Ça les occupera."]] },
    ] },
  { id: 'an3', kind: 'annexe', title: 'Taxi pour Ouchy', giver: 'midi', who: 'Bertrand, touriste égaré', f: null, need: ['c1m1'], reward: 1200,
    brief: ["Mon bateau de la Brume d'Ouchy part dans quelques minutes et mon taxi Ubeurre m'a laissé tomber.", "Vous avez une voiture ? Je paie bien. Mais doucement, j'ai le mal de mer avant même d'embarquer."],
    steps: [
      { t: 'getcar', kind: 'berline', obj: 'Monte dans la berline garée Rue du Midi' },
      { t: 'timed', at: 'navigation', r: 12, time: 160, car: 'any', careful: 40, obj: 'Conduis Bertrand au débarcadère d’Ouchy sans trop de chocs' },
      { t: 'talk', lines: [['Bertrand', null, "Vous conduisez comme un pilote de la Patrouille Suisse ! Gardez la monnaie."]] },
    ] },
  { id: 'an4', kind: 'annexe', title: 'Graffitis au Flon', giver: 'portfranc', who: 'Kenzo, graffeur', f: null, need: ['c1m1'], reward: 1100, rep: { ng: -3 },
    brief: ["Les North Ghosts recouvrent mes fresques avec leurs tags. Trois de leurs guetteurs traînent vers la Vigie.", "Fais-les déguerpir. Après, je te peins un portrait géant sur le Port-Franc."],
    steps: [
      { t: 'kill', at: 'vigie', n: 3, col: 0x5bb8dc, obj: 'Chasse les guetteurs des North Ghosts près de la Vigie' },
      { t: 'goto', at: 'portfranc', r: 9, obj: 'Retourne voir Kenzo au Port-Franc', npc: { name: 'Kenzo', f: null } },
      { t: 'talk', lines: [['Kenzo', null, "Le mur est à nous. Je te dessine avec une couronne. Ou un chapeau ? On verra."]] },
    ] },
  { id: 'an5', kind: 'annexe', title: 'La fondue qui fuit', giver: 'grotte', who: 'Chef Rösti, Le Caquelon d’Or', f: null, need: ['c1m1'], reward: 1500,
    brief: ["Mon livreur de fromage s'est fait doubler : un camion de la Gruyère-Express roule vers Malley avec MES meules.", "Rattrape-le avant qu'il sorte de la ville. Une fondue sans fromage, c'est une soupe."],
    steps: [
      { t: 'getcar', kind: 'sport', obj: 'Prends la sportive du Chef devant la Grotte' },
      { t: 'chase', at: 'sebeillon', kind: 'van', col: 0xf2c200, time: 160, obj: 'Rattrape le camion de fromage volé' },
      { t: 'talk', lines: [['Le chauffeur', null, "D'accord ! Les meules sont à lui ! Personne ne m'avait dit que c'était votre Chef !"]] },
    ] },
  { id: 'an6', kind: 'annexe', title: 'Garde rapprochée', giver: 'delices', who: 'Lina, chanteuse de Flon FM', f: null, need: ['c2m1'], reward: 2200,
    brief: ["Un fan un peu trop insistant m'attend avec ses copains devant le studio, avenue de Cour.", "Ce soir je chante au Flon. Je veux arriver entière."],
    steps: [
      { t: 'goto', at: 'cour', r: 12, obj: 'Rejoins le studio de Flon FM, avenue de Cour' },
      { t: 'hold', at: 'cour', r: 18, time: 40, waves: 2, col: 0x8a3a8a, obj: 'Protège Lina pendant qu’elle quitte le studio' },
      { t: 'phone', who: 'Lina', f: null, lines: ["Merci ! J'ai dédicacé ma prochaine chanson « au garde du corps ». Écoute Flon FM ce soir."] },
    ] },
  { id: 'an7', kind: 'annexe', title: 'Courses de nuit', giver: 'dapples', who: 'Mehdi, livreur Kayoss', f: null, need: ['c1m1'], reward: 1300,
    brief: ["Rush du samedi soir : trois commandes à livrer en même temps et mon scooter est en panne.", "Les sacs sont prêts. Les clients sont à Grancy, aux Jordils et à Milan."],
    steps: [
      { t: 'collect', pts: ['grancy', 'jordils', 'milan'], spread: 6, time: 240, obj: 'Livre les trois commandes Kayoss' },
      { t: 'phone', who: 'Mehdi', f: null, lines: ["Cinq étoiles partout ! Tu veux un job ? Non ? Dommage, tu as le niveau."] },
    ] },
  { id: 'an8', kind: 'annexe', title: 'Le chat du syndic', giver: 'derriere', who: 'Mme de Montrichoud', f: null, need: [], reward: 500,
    brief: ["Mon chat Godefroy s'est encore enfui. Il adore la Cathédrale et les pigeons de la Riponne.", "Il porte un collier doré. Ramenez-le-moi, je vous en prie, avant la séance du conseil."],
    steps: [
      { t: 'collect', pts: ['cath'], spread: 18, time: 120, obj: 'Retrouve Godefroy, le chat, près de la Cathédrale' },
      { t: 'goto', at: 'derriere', r: 8, obj: 'Ramène Godefroy à Mme de Montrichoud', npc: { name: 'Mme de Montrichoud', f: null } },
      { t: 'talk', lines: [['Mme de Montrichoud', null, "Godefroy ! Mon trésor ! Tenez, jeune homme, et ne dites rien au syndic."]] },
    ] },
];

// ------------------------------------------------------------------ état et sauvegarde
export function storyState() { if (!S.x) S.x = {}; if (!S.x.story) S.x.story = { done: [], choices: {} }; return S.x.story; }
const done = id => id === 'c1m1' ? S.mission.done.includes('c1m1') : storyState().done.includes(id);
export function available() {
  if (S.mission.id) return [];
  return STORY.filter(m => !done(m.id) && (!m.ch || m.ch === charOf().id) && m.need.every(done) && (!m.rank || S.rank >= m.rank - 1));
}
let cur = null; // { m, i, st, data… }
export const storyBusy = () => !!cur;
export const storyCur = () => cur;

// ------------------------------------------------------------------ objets du monde
const givers = new Map(); // id -> { g, x, z }
function column(col, letter) {
  const g = new THREE.Group();
  const beam = new THREE.Mesh(new THREE.CylinderGeometry(.9, .9, 40, 14, 1, true), new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: .22, depthWrite: false, side: THREE.DoubleSide, toneMapped: false })); beam.position.y = 20; g.add(beam);
  const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d');
  x.fillStyle = '#' + new THREE.Color(col).getHexString(); x.beginPath(); x.arc(64, 64, 58, 0, 7); x.fill(); x.lineWidth = 6; x.strokeStyle = '#111'; x.stroke();
  x.fillStyle = '#111'; x.font = 'bold 76px Georgia, serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(letter, 64, 70);
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(c), depthWrite: false, toneMapped: false })); s.scale.set(1.6, 1.6, 1); s.position.y = 3.2; g.add(s);
  g.userData.keepFar = true; return g;
}
function snapped(k, car) { const p = spot(k); const q = car ? A.snapToCarRoad(p.x, p.z) : A.snapToWalk(p.x, p.z); return { x: q.x, z: q.z, h: q.h || 0 }; }
function refreshGivers() {
  const av = new Set(available().map(m => m.id));
  for (const [id, gv] of givers) if (!av.has(id) || cur) { scene.remove(gv.g); givers.delete(id); }
  if (cur) return;
  for (const m of available()) {
    if (givers.has(m.id)) continue;
    const p = snapped(m.giver), col = m.kind === 'main' ? MAIN : m.kind === 'heist' ? HEIST : m.kind === 'annexe' ? ANNEXE : PERSO;
    // décale les points qui tombent au même endroit
    let x = p.x, z = p.z; for (const o of givers.values()) if (Math.hypot(o.x - x, o.z - z) < 5) { x += 4; z += 3; }
    const g = column(col, m.kind === 'main' ? 'L' : m.kind === 'heist' ? 'B' : m.kind === 'annexe' ? 'A' : charOf().name[0]); g.position.set(x, groundAt(x, z), z); scene.add(g);
    givers.set(m.id, { g, x, z, m, col });
  }
}

// PNJ de mission (contacts) posés au point d'arrivée
const npcs = [];
const LOOKS = { bl: { skin: 2, hair: 1, hairCol: 0, beard: 1, build: 1, outfit: 0 }, vs: { skin: 0, hair: 2, hairCol: 3, beard: 0, build: 0, outfit: 3, body: 1 }, hs: { skin: 1, hair: 3, hairCol: 4, beard: 2, build: 2, outfit: 1 },
  nc: { skin: 4, hair: 0, hairCol: 0, beard: 0, build: 2, outfit: 2 }, iw: { skin: 1, hair: 3, hairCol: 1, beard: 2, build: 2, outfit: 9 }, ng: { skin: 0, hair: 0, hairCol: 2, beard: 0, build: 1, outfit: 2 } };
function spawnNpc(name, f, x, z) {
  const look = { ...(LOOKS[f] || { skin: rand(0, 6) | 0, hair: rand(0, 4) | 0, hairCol: rand(0, 4) | 0, beard: rand(0, 2) | 0, build: 1, outfit: pick([0, 1, 3, 5]) }), shoes: 1, watch: true, chain: false };
  const hm = bakeHuman(makeHuman(look)); hm.g.position.set(x, groundAt(x, z), z); scene.add(hm.g);
  const n = { hm, x, z, name }; npcs.push(n); return n;
}
function clearNpcs() { for (const n of npcs) scene.remove(n.hm.g); npcs.length = 0; }
// objets à ramasser
function pickupMesh(col) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(.5, .35, .35), new THREE.MeshStandardMaterial({ color: col, emissive: col, emissiveIntensity: .8 }));
  const ring = new THREE.Mesh(new THREE.TorusGeometry(.6, .05, 6, 20), new THREE.MeshBasicMaterial({ color: col, toneMapped: false })); ring.rotation.x = Math.PI / 2; ring.position.y = -.6; m.add(ring);
  scene.add(m); return m;
}

// ------------------------------------------------------------------ déroulement
export function initStory(api) {
  A = api; storyState();
  A.onBusted && A.onBusted(why => { if (cur) fail(why === 'arrest' ? 'Interpellé : mission échouée' : 'K.-O. : mission échouée'); });
  A.mapLayer && A.mapLayer((c, P) => {
    for (const gv of givers.values()) { const [x, y] = P(gv.x, gv.z); c.fillStyle = gv.col; c.strokeStyle = '#000'; c.lineWidth = 2; c.beginPath(); c.arc(x, y, 7, 0, 7); c.fill(); c.stroke(); c.fillStyle = '#111'; c.font = 'bold 10px sans-serif'; c.fillText(gv.m.kind === 'heist' ? 'B' : gv.m.kind === 'main' ? 'L' : gv.m.kind === 'annexe' ? 'A' : charOf().name[0], x, y + 3.5); }
  });
  refreshGivers();
}
let refreshT = 0, announced = false;
export function storyTick(dt) {
  if (!A) return; const pl = A.pl;
  refreshT -= dt; if (refreshT <= 0) { refreshT = 2; refreshGivers(); announce(); }
  for (const gv of givers.values()) { gv.g.children[1].position.y = 3.2 + Math.sin(performance.now() / 400) * .2; }
  for (const n of npcs) { const d = Math.hypot(pl.x - n.x, pl.z - n.z); if (d < 30) { n.hm.g.rotation.y = Math.atan2(pl.x - n.x, pl.z - n.z); animate(n.hm, 'talk', dt); } }
  if (!cur) {
    if (pl.car || A.dialogOpen() || A.busy()) return;
    for (const gv of givers.values()) if (Math.hypot(pl.x - gv.x, pl.z - gv.z) < 3.2) {
      const m = gv.m; A.prompt('<b>E</b> ' + (m.kind === 'heist' ? '' : m.kind === 'perso' ? 'Histoire de ' + charOf().name + ' · ' : m.kind === 'annexe' ? 'Annexe · ' : '') + m.title + ' · ' + m.who, () => begin(m)); return;
    }
    return;
  }
  stepTick(dt);
}
function announce() {
  const av = available(); if (!av.length || announced || cur) return;
  announced = true;
  const m = av.find(x => x.kind === 'main') || av.find(x => x.kind !== 'annexe') || av[0];
  A.setObjective('Nouvelle mission : ' + m.title + ' (' + m.who + ', voir la carte)', 'Missions');
}
function begin(m) {
  cur = { m, i: -1, plan: null, choice: null }; refreshGivers();
  for (const g of givers.values()) scene.remove(g.g); givers.clear();
  const col = m.f ? C(m.f) : '#d9d4c8';
  A.setObjective(m.title, m.chapter || (m.kind === 'heist' ? 'Braquage' : m.kind === 'annexe' ? 'Quête annexe' : 'Histoire de ' + charOf().name));
  say(m.brief.map(t => ({ who: m.who, col, txt: t })), () => next());
}
function next() {
  if (!cur) return; cleanStep(); cur.i++;
  const st = cur.m.steps[cur.i]; if (!st) return complete();
  if (st.ifChoice !== undefined && cur.choice !== st.ifChoice) return next();
  cur.st = st; cur.t = 0; startStep(st);
}
function lineOf(l) { return { who: l[0], col: l[1] ? C(l[1]) : ME, txt: l[2] ?? l[1] }; }
function startStep(st) {
  const pl = A.pl, obj = st.obj || '';
  if (obj) A.setObjective(obj, cur.m.title);
  const pv = v => v === 'plan' ? cur.plan[st.t === 'hold' ? 'time' : 'level'] : v;
  if (st.t === 'talk') { say(st.lines.map(l => ({ who: l[0], col: l[1] ? C(l[1]) : ME, txt: l[2] })), () => next()); return; }
  if (st.t === 'phone') { A.pl.act = 'phone'; say(st.lines.map(t => ({ who: st.who + ' · téléphone', col: st.f ? C(st.f) : '#d9d4c8', txt: t })), () => { A.pl.act = 0; next(); }); return; }
  if (st.t === 'choice' || st.t === 'plan') {
    const col = st.f ? C(st.f) : '#d9d4c8';
    say([{ who: st.who || cur.m.who, col, txt: st.txt, choices: st.choices.map((c, i) => ({ txt: c[0], fn: () => {
      cur.choice = i; storyState().choices[cur.m.id] = i;
      if (st.t === 'plan') { cur.plan = c[1]; return; }
      for (const k in c[1]) addRep(k, c[1][k]);
      if (c[3]) { if (S.money + c[3] < 0) A.toast('Pas assez d’argent : tu promets de payer plus tard', true); else addMoney(c[3], cur.m.title); }
      if (c[2]) setTimeout(() => say([{ who: '', txt: c[2] }]), 20);
    } })) }], () => setTimeout(next, 40));
    return;
  }
  if (st.t === 'goto' || st.t === 'timed') {
    const p = snapped(st.at, st.car === 'any' || st.car === 'own'); cur.tx = p.x; cur.tz = p.z; A.setMarker(p.x, p.z, 0xe9b44c);
    if (st.npc) cur.npc = spawnNpc(st.npc.name, st.npc.f, p.x + 1.5, p.z + 1.5);
    if (st.t === 'timed') cur.left = st.time;
    return;
  }
  if (st.t === 'getcar' || st.t === 'getaway') {
    const q = A.snapToCarRoad(pl.x + 7, pl.z + 7);
    cur.car = spawnCar(st.kind, q.x, q.z, q.h, { owner: 'player', color: MODELS[st.kind]?.col }); cur.car.keep = true; cur.myCar = cur.car;
    A.setMarker(q.x, q.z, 0x5bb8dc);
    if (st.t === 'getaway') addWanted(pv(st.level), 'braquage');
    return;
  }
  if (st.t === 'collect') {
    cur.items = st.pts.map(k => { const s = spot(k), q = st.car ? A.snapToCarRoad(s.x + rand(-st.spread, st.spread), s.z + rand(-st.spread, st.spread)) : A.snapToWalk(s.x + rand(-st.spread, st.spread), s.z + rand(-st.spread, st.spread)); const m = pickupMesh(0xffc94a); const y = groundAt(q.x, q.z) + 1; m.position.set(q.x, y, q.z); return { m, x: q.x, z: q.z, y }; });
    cur.left = st.time; markNearest(); return;
  }
  if (st.t === 'kill') {
    const s = st.at === 'here' ? { x: pl.x, z: pl.z } : spot(st.at); cur.hostiles = [];
    for (let k = 0; k < st.n; k++) { const q = A.snapToWalk(s.x + rand(-14, 14), s.z + rand(-14, 14)); cur.hostiles.push(makeHostile(q.x, groundAt(q.x, q.z), q.z, st.col, { gang: 'story', alert: false, onKill })); }
    ammoUp();
    A.setMarker(s.x, s.z, 0xe0453a); return;
  }
  if (st.t === 'hold') {
    const s = st.at === 'here' ? { x: pl.x, z: pl.z } : snapped(st.at); cur.hx = s.x; cur.hz = s.z; cur.prog = 0; cur.total = pv(st.time); cur.wave = 0; cur.hostiles = [];
    A.setMarker(s.x, s.z, 0xe9b44c); if (st.guards) addWanted(1, 'alarme'); ammoUp(); return;
  }
  if (st.t === 'escape') { addWanted(Math.max(WANTED.level, pv(st.level)), cur.m.kind === 'heist' ? 'braquage' : 'fusillade'); A.setMarker(); return; }
  if (st.t === 'chase') {
    // la cible démarre sur une rue carrossable à 45-90 m du joueur (repli : près du lieu prévu)
    const s = spot(st.at), G = W.carGraph, near = []; let best = null, bd = 1e9;
    for (const e of G.edges) { if (e.r.w < 5) continue; const q = edgePoint(e, e.len / 2), dp = Math.hypot(q.x - pl.x, q.z - pl.z); if (dp > 45 && dp < 90 && inPlay(q.x, q.z, 40)) near.push(e);
      const d = Math.hypot(q.x - s.x, q.z - s.z); if (d < bd && inPlay(q.x, q.z, 40)) { bd = d; best = e; } }
    if (near.length) best = pick(near);
    const q = edgePoint(best, best.len / 2), tgt = spawnCar(st.kind, q.x, q.z, q.h, { color: st.col, ai: { e: best, t: best.len / 2, dir: 1, v: 0 } });
    tgt.keep = true; tgt.chaseTarget = true; cur.tgt = tgt; cur.left = st.time; cur.close = 0;
    A.toast('La cible démarre !', true); return;
  }
}
function onKill(o) { addMoney(60, 'Butin'); A.toast('Ennemi neutralisé · +60 CHF'); }
// les combats de l'histoire : munitions de pistolet complétées au besoin
function ammoUp() { const w = weapState(); if (!w.owned.includes('vipere')) w.owned.push('vipere'); if ((w.ammo.vipere || 0) + (w.mag.vipere || 0) < 36) { w.ammo.vipere = 36; A.toast('Ton contact te glisse des munitions (touche 3 : Vipère 9)'); } }
function markNearest() { const pl = A.pl; let b = null, bd = 1e9; for (const it of cur.items) { const d = Math.hypot(it.x - pl.x, it.z - pl.z); if (d < bd) { bd = d; b = it; } } if (b) A.setMarker(b.x, b.z, 0xffc94a); }
function cleanStep() {
  if (!cur) return;
  if (cur.items) { cur.items.forEach(it => scene.remove(it.m)); cur.items = null; }
  if (cur.hostiles) { const hs = cur.hostiles; cur.hostiles = null; setTimeout(() => hs.forEach(h => { if (HOSTILES.includes(h)) removeHostile(h); }), 12000); }
  if (cur.tgt) { const t = cur.tgt; cur.tgt = null; setTimeout(() => { if (CARS.includes(t) && A.pl.car !== t) { scene.remove(t.g); CARS.splice(CARS.indexOf(t), 1); } }, 8000); }
  if (cur.npc) { const n = cur.npc; cur.npc = null; setTimeout(() => { const i = npcs.indexOf(n); if (i >= 0) { scene.remove(n.hm.g); npcs.splice(i, 1); } }, 20000); }
  A.timer(null); A.setMarker();
}
function stepTick(dt) {
  const st = cur.st; if (!st || A.dialogOpen()) return;
  const pl = A.pl; cur.t += dt;
  const pv = v => v === 'plan' ? cur.plan[st.t === 'hold' ? 'time' : 'level'] : v;
  if (cur.myCar && cur.myCar.damage >= 98) return fail('Le véhicule est détruit');
  if (st.t === 'goto' || st.t === 'timed') {
    if (st.t === 'timed') { cur.left -= dt; A.timer(cur.left); if (cur.left <= 0) return fail('Trop tard'); }
    if (st.foot && pl.car) A.hint('À pied ! Descends de voiture');
    if (st.careful && pl.car && cur.myCar && cur.myCar.damage > st.careful) return fail('Le passager est furieux : trop de chocs');
    const d = Math.hypot(pl.x - cur.tx, pl.z - cur.tz);
    const carOk = !st.car || (st.car === 'any' ? true : pl.car === cur.myCar), footOk = !st.foot || !pl.car;
    if (d < st.r && carOk && footOk && (!pl.car || Math.abs(pl.car.speed) < 6)) next();
    return;
  }
  if (st.t === 'getcar' || st.t === 'getaway') { if (pl.car === cur.car) next(); return; }
  if (st.t === 'collect') {
    cur.left -= dt; A.timer(cur.left); if (cur.left <= 0) return fail('Trop tard');
    for (const it of [...cur.items]) { it.m.rotation.y += dt * 2; it.m.position.y = it.y + Math.sin(cur.t * 3) * .15;
      if (Math.hypot(pl.x - it.x, pl.z - it.z) < (pl.car ? 4 : 2.2) && (!st.car || pl.car === cur.myCar)) { scene.remove(it.m); cur.items.splice(cur.items.indexOf(it), 1); A.toast('Récupéré · ' + (st.pts.length - cur.items.length) + '/' + st.pts.length); markNearest(); } }
    if (!cur.items.length) next();
    return;
  }
  if (st.t === 'kill') { const alive = cur.hostiles.filter(h => !h.dead); if (alive.length) { if (cur.t > 1) A.hint('Ennemis restants : ' + alive.length); } else next(); return; }
  if (st.t === 'hold') {
    const d = Math.hypot(pl.x - cur.hx, pl.z - cur.hz);
    if (d < st.r) cur.prog += dt; else if (d > st.r * 4) return fail('Tu as abandonné la position');
    A.timer(Math.max(0, cur.total - cur.prog)); A.hint(d < st.r ? 'Tiens la position' : 'Retourne dans la zone !');
    const waveAt = cur.total * (cur.wave + .15) / st.waves;
    if (cur.wave < st.waves && cur.prog >= waveAt) { cur.wave++; spawnWave(st); }
    if (cur.prog >= cur.total) next();
    return;
  }
  if (st.t === 'escape') { A.hint('Recherche : ' + '★'.repeat(WANTED.level)); if (WANTED.level === 0 && cur.t > 1) next(); return; }
  if (st.t === 'chase') {
    const t = cur.tgt; cur.left -= dt; A.timer(cur.left); chaseDrive(t, dt);
    A.setMarker(t.x, t.z, 0xe0453a);
    const d = Math.hypot(pl.x - t.x, pl.z - t.z);
    if (d < 9) cur.close += dt * (pl.car ? 1 : .6); else cur.close = Math.max(0, cur.close - dt * .5);
    A.hint('Cible à ' + Math.round(d) + ' m · interception ' + Math.min(100, Math.round(cur.close / 2.5 * 100)) + ' %');
    if (cur.close >= 2.5 || t.damage > 60) { t.ai = null; t.speed = 0; A.toast('Cible interceptée !'); next(); return; }
    if (cur.left <= 0 || (d > 320 && cur.t > 6)) return fail('La cible s’est échappée');
  }
}
function spawnWave(st) {
  const n = 2 + Math.min(2, cur.wave);
  for (let k = 0; k < n; k++) {
    const a = rand(0, 6.28), q = A.snapToWalk(cur.hx + Math.sin(a) * rand(22, 34), cur.hz + Math.cos(a) * rand(22, 34));
    const h = makeHostile(q.x, groundAt(q.x, q.z), q.z, st.col, { gang: 'story', alert: true, onKill }); cur.hostiles.push(h);
  }
  A.toast('Vague ' + cur.wave + '/' + st.waves + ' : ils arrivent !', true);
}
// fuite : suit le graphe routier en fuyant le joueur, plus vite que la circulation
function chaseDrive(c, dt) {
  const a = c.ai; if (!a) return; const G = W.carGraph, pl = A.pl;
  const d = Math.hypot(pl.x - c.x, pl.z - c.z), want = d < 60 ? 19 : d < 140 ? 15 : 9;
  a.v += clamp(want - a.v, -10 * dt, 4 * dt); a.t += a.dir * a.v * dt;
  if (a.t > a.e.len || a.t < 0) {
    const nd = G.nodes[a.t > a.e.len ? a.e.b : a.e.a]; let opts = nd.e.filter(i => i !== a.e.i && G.edges[i].r.w >= 4);
    if (!opts.length) opts = [a.e.i];
    // choisit la branche qui l'éloigne le plus du joueur
    let best = opts[0], bs = -1e9; for (const i of opts) { const e = G.edges[i], o = e.a === nd.i ? e.b : e.a, q = G.nodes[o], s = Math.hypot(q.x - pl.x, q.z - pl.z) + rand(0, 25) + (inPlay(q.x, q.z, 40) ? 0 : -1e6); if (s > bs) { bs = s; best = i; } }
    const ne = G.edges[best]; a.dir = ne.a === nd.i ? 1 : -1; a.t = a.dir > 0 ? 0 : ne.len; a.e = ne;
  }
  const q = edgePoint(a.e, clamp(a.t, 0, a.e.len)), h = q.h + (a.dir < 0 ? Math.PI : 0), lane = Math.min(1.6, a.e.r.w / 4);
  c.x = q.x - Math.cos(h) * lane; c.z = q.z + Math.sin(h) * lane; let dh = h - c.h; dh = Math.atan2(Math.sin(dh), Math.cos(dh)); c.h += dh * Math.min(1, dt * 6);
  c.speed = a.v; c.y = groundAt(c.x, c.z, c.y); c.g.position.set(c.x, c.y, c.z); c.g.rotation.set(0, c.h, 0); c.g.visible = true;
  if (c.headM) c.headM.emissiveIntensity = 3; if (c.tailM) c.tailM.emissiveIntensity = 1;
  const sp = a.v * dt / .36; c.wheels.forEach(w => w.children.forEach(m => m.rotation.x += sp));
}
function complete() {
  const m = cur.m, r = Math.round(m.reward * rewardMul());
  addMoney(r, (m.kind === 'heist' ? 'Braquage : ' : m.kind === 'annexe' ? 'Annexe : ' : 'Mission : ') + m.title);
  for (const k in m.rep || {}) addRep(k, m.rep[k]);
  if (m.skill) skillUp(m.skill);
  storyState().done.push(m.id);
  if (m.rank && S.rank < m.rank) S.rank = m.rank;
  checkRank(A.toast);
  if (cur.myCar && A.pl.car !== cur.myCar) cur.myCar.keep = false;
  cleanStep(); clearNpcs(); cur = null; announced = false;
  A.toast((m.kind === 'heist' ? 'Braquage réussi' : 'Mission accomplie') + ' · +' + r.toLocaleString('fr-CH') + ' CHF · ' + RANKS[S.rank], false);
  A.setObjective(nextHint(), 'Missions');
  if (m.id === 'c3m3') receive('aurelio', 'Toute la ville parle de toi. Les six familles te saluent, Légende du Léman. La suite t’appartient : affaires, quartiers, ruelles.');
  save(A.pl, A.pl.car); refreshT = 0;
}
function nextHint() { const av = available(); return av.length ? 'Mission suivante : ' + av[0].title + ' (' + av[0].who + ')' : 'Explore Loz’Angeles, développe ton empire'; }
function fail(why) {
  if (!cur) return; const m = cur.m;
  if (cur.myCar && A.pl.car !== cur.myCar) cur.myCar.keep = false;
  if (cur.hostiles) cur.hostiles.forEach(h => { if (!h.dead) h.calm = () => true; });
  cleanStep(); clearNpcs(); cur = null; announced = false;
  A.toast(why + ' · ' + m.title + ' : retourne au point de départ pour réessayer', true);
  A.setObjective('Mission échouée : ' + m.title + '. Réessaie depuis son point de départ.', 'Missions');
  refreshT = 0;
}
export function abandonStory() { if (cur) fail('Mission abandonnée'); }
export function storyProgress() {
  const st = storyState(), mine = STORY.filter(m => !m.ch || m.ch === charOf().id);
  return { done: mine.filter(m => st.done.includes(m.id)).length, total: mine.length, main: STORY.filter(m => m.kind === 'main' && st.done.includes(m.id)).length, heists: STORY.filter(m => m.kind === 'heist' && st.done.includes(m.id)).length };
}
// outils de test (console) : lancer une mission précise
export function beginById(id) { const m = STORY.find(x => x.id === id); if (m && !cur) begin(m); return !!m; }
