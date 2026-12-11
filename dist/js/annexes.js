// v53 : RENCONTRES DE LAUSANNE. Des habitants de la ville avec un « ? » doré au-dessus de la tête proposent des
// quêtes annexes (chaînes de 2 ou 3 missions chacun) : poursuites, livraisons chronométrées, combats, escortes, photos,
// défis de vol ou à pied. Moteur d'étapes autonome, lieux réels du centre (centres des rues de roads.json).
// Les villes de la Riviera ont leurs propres « ? » dans riviera.js (quêtes annexes du même tableau Q).
import { THREE, scene, rand } from './core.js';
import { W, edgePoint, groundAt } from './world.js';
import { makeHuman, animate } from './human.js';
import { S, addMoney, save } from './game.js';
import { makeHostile, removeHostile } from './weapons.js';
import { supState, isOn } from './powers.js';
import { addStyle } from './activities.js';
import { SCENE_MAP } from './trains.js';
import { sideActive } from './sidequest.js';
import { rewardMul } from './chars.js';

let A = null, ready = false, act = null, ov = null, pend = null, tipT = 0, lastErr = 0;
const NPCS = [];
const st = () => { const s = supState(); if (!s.annexes) s.annexes = { done: [], t: {}, tip: 0 }; return s.annexes; };
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const hero = () => supState().align !== 'villain';
const COOLDOWN = 45; // secondes avant que le « ? » revienne chez le même habitant

// ------------------------------------------------------------------ lieux (repère local, centre = 2538150 / 1152600)
const SP = {
  cath: ['la Place de la Cathédrale', 211, -72], marche: ['les Escaliers du Marché', 117, -54], palud: ['la Place de la Palud', 38, -3],
  riponne: ['la Place de la Riponne', -11, -188], stf: ['la Place Saint-François', 49, 243], europe: ['la Place de l’Europe (Flon)', -193, 113],
  centrale: ['la Place Centrale', -64, 107], pepinet: ['la Place Pépinet', -15, 76], bourg: ['la Rue de Bourg', 215, 204],
  chateau: ['la Place du Château', 263, -286], bessieres: ['le Pont Bessières', 292, 74], grandpont: ['le Grand-Pont', -60, 215],
  tunnel: ['la Place du Tunnel', 158, -403], laurent: ['la Rue Saint-Laurent', -194, -107], louve: ['la Place de la Louve', -18, 25],
  mercerie: ['la Rue Mercerie', 64, -2], gsj: ['la Place Grand-Saint-Jean', -113, -5], rotillon: ['la Rue du Rôtillon', 221, 154],
  madeleine: ['la Place Madeleine', 71, -112], universite: ['les Escaliers de l’Université', 56, -133], arlaud: ['la Place Arlaud', -42, -98],
  montbenon: ['l’Esplanade de Montbenon', -396, 205], grandchene: ['la Rue du Grand-Chêne (Montbenon)', -231, 206], juin: ['la Place du 14-Juin', -152, -65], valentin: ['la Rue du Valentin', -144, -222],
  academie: ['la Rue de l’Académie', 231, -185], tanneurs: ['la Ruelle des Tanneurs', 230, 138],
};
const PT = {}; // points accrochés au réseau piéton
function pt(k) { if (PT[k]) return PT[k]; const s = SP[k]; if (!s) return null; const q = A.snapToWalk(s[1], s[2]); return PT[k] = { x: q.x, z: q.z, y: q.y ?? groundAt(q.x, q.z), name: s[0] }; }

// ------------------------------------------------------------------ les habitants et leurs quêtes
// étapes : talk, choice, go (car/foot/time), cp (points de passage), collect, chase, fight, defend, escort, high (altitude), photo, back, pay
const L = (o) => ({ skin: 1, hair: 0, hairCol: 1, beard: 0, build: 1, outfit: 5, shoes: 1, watch: false, chain: false, body: 0, hat: 0, glasses: 0, ...o });
export const GENS = [
  { id: 'gilberte', name: 'Gilberte, apprentie guet', at: 'cath', col: '#ffd36a', look: L({ body: 1, outfit: 12, hair: 7, hairCol: 4, hat: 3, glasses: 1 }), quests: [
    { id: 'an_g1', title: 'La lanterne du guet', steps: [
      { t: 'talk', lines: ['Depuis 1405, chaque nuit, un guet crie l’heure du haut de la Cathédrale. Cette année, c’est moi l’apprentie !', 'Mais un chenapan m’a pris ma lanterne et a filé vers les Escaliers du Marché. Sans elle, je ne peux pas crier « C’est le guet, il a sonné l’heure » !'] },
      { t: 'chase', at: 'marche', who: 'Le chenapan', look: L({ outfit: 6, build: 0, hat: 1, skin: 2 }), obj: 'Rattrape le chenapan qui a volé la lanterne' },
      { t: 'talk', lines: [['Le chenapan', 'D’accord, d’accord ! C’était pour un selfie sur la tour… Tenez, votre lanterne.']] },
      { t: 'back', obj: 'Rapporte la lanterne à Gilberte, Place de la Cathédrale' },
      { t: 'talk', lines: ['Ma lanterne ! Ce soir, Lausanne aura son guet. Tu entendras l’heure jusqu’au Flon.'] },
      { t: 'pay', money: 400, karma: 3, txt: 'Le guet a retrouvé sa lanterne' }] },
    { id: 'an_g2', title: 'Marius sur la flèche', steps: [
      { t: 'talk', lines: ['Catastrophe ! Marius, mon chat, a suivi un pigeon jusqu’en haut de la tour de la Cathédrale.', 'Les pompiers disent qu’ils viennent « dans l’heure ». Toi, tu voles, non ? Active ton mode Super et monte le chercher !'] },
      { t: 'high', at: 'cath', h: 34, r: 45, obj: 'Vole jusqu’au sommet de la Cathédrale chercher Marius (bouton doré → Vol)' },
      { t: 'talk', lines: [['Marius', 'Miaou.'], ['Toi', 'Allez, viens. On redescend… doucement.']] },
      { t: 'back', obj: 'Redescends Marius auprès de Gilberte' },
      { t: 'talk', lines: ['Marius ! Tu sens le pigeon… Merci, merci ! Les Lausannois diront qu’un ange a sauvé le chat du guet.'] },
      { t: 'pay', money: 650, karma: 5, style: 300, txt: 'Marius est sauvé' }] },
  ] },
  { id: 'pittet', name: 'Monsieur Pittet, maraîcher', at: 'riponne', col: '#7ad86a', look: L({ outfit: 9, build: 2, beard: 1, hat: 3, hairCol: 4 }), quests: [
    { id: 'an_p1', title: 'Les pommes de la Riponne', steps: [
      { t: 'talk', lines: ['Un livreur pressé a renversé mes cageots en reculant. J’ai des pommes de Lavaux qui roulent jusqu’au Palais de Rumine !', 'Ramasse-les avant que les pigeons et les étudiants les mangent.'] },
      { t: 'collect', at: 'riponne', n: 6, spread: 34, item: 'pomme de Lavaux', obj: 'Ramasse les pommes sur la Place de la Riponne', time: 90, kind: 'pomme' },
      { t: 'back', obj: 'Rapporte les pommes à Monsieur Pittet' },
      { t: 'pay', money: 350, txt: 'Un panier de pommes et quelques francs' }] },
    { id: 'an_p2', title: 'Le racket du samedi', steps: [
      { t: 'talk', lines: ['Chaque samedi, trois gars de la Night Crown passent « encaisser la protection » sur le marché.', 'Ils sont là, devant les stands. J’en ai assez de payer pour des gens qui protègent seulement leurs poches.'] },
      { t: 'fight', at: 'riponne', n: 3, col: 0x9a5aff, obj: 'Chasse les racketteurs du marché de la Riponne' },
      { t: 'choice', q: 'Les racketteurs sont à terre, avec la recette du matin.', opts: [
        { txt: 'Rendre la recette aux maraîchers', karma: 6, money: 300, lines: [['Monsieur Pittet', 'Tout le marché te remercie. Reviens quand tu veux, ton panier est offert.']] },
        { txt: 'Garder la recette pour toi', karma: -6, money: 1100, lines: [['Monsieur Pittet', 'Hé ! Tu es pire qu’eux… Enfin, au moins tu fais peur à la Night Crown.']] }] },
      { t: 'pay', money: 250, txt: 'Le marché respire' }] },
  ] },
  { id: 'yasmine', name: 'Yasmine, livreuse à vélo', at: 'europe', col: '#ff8a3a', look: L({ body: 1, outfit: 4, hair: 5, hairCol: 0, skin: 3, hat: 1 }), quests: [
    { id: 'an_y1', title: 'Course contre la fondue', steps: [
      { t: 'talk', lines: ['Mon vélo a crevé et j’ai une fondue moitié-moitié à livrer Rue de Bourg. Si elle refroidit, le client met une étoile.', 'Tu cours vite ? Alors cours !'] },
      { t: 'go', at: 'bourg', time: 75, foot: true, obj: 'Livre la fondue Rue de Bourg avant qu’elle refroidisse' },
      { t: 'talk', lines: [['Le client', 'Encore chaude ! Et le livreur vole presque. Cinq étoiles.']] },
      { t: 'pay', money: 380, txt: 'Fondue livrée, 5 étoiles' }] },
    { id: 'an_y2', title: 'Le vélo volé', steps: [
      { t: 'talk', lines: ['On m’a volé mon vélo de remplacement ! Le voleur pousse le vélo vers la Place Centrale, il n’a même pas su l’enfourcher.'] },
      { t: 'chase', at: 'centrale', who: 'Le voleur de vélo', look: L({ outfit: 6, build: 2, skin: 0, hat: 2 }), obj: 'Rattrape le voleur de vélo' },
      { t: 'talk', lines: [['Le voleur de vélo', 'Il a même pas de vitesses, ce vélo ! Reprends-le.']] },
      { t: 'back', obj: 'Ramène le vélo à Yasmine, Place de l’Europe' },
      { t: 'pay', money: 450, karma: 3, txt: 'Yasmine reprend ses tournées' }] },
    { id: 'an_y3', title: 'Le colis du Château', steps: [
      { t: 'talk', lines: ['Dernière livraison : un colis urgent pour le Château Saint-Maire, tout en haut de la Cité. Ça monte, ça monte…', 'Tu as 95 secondes. Les escaliers, c’est gratuit ; voler, c’est plus rapide.'] },
      { t: 'go', at: 'chateau', time: 95, obj: 'Livre le colis au Château Saint-Maire' },
      { t: 'talk', lines: [['L’huissier du Château', 'Le Conseil d’État vous remercie. Ne racontez à personne ce qu’il y avait dedans. (C’étaient des croissants.)']] },
      { t: 'pay', money: 600, style: 200, txt: 'Yasmine te propose un job à plein temps' }] },
  ] },
  { id: 'rochat', name: 'Professeur Rochat, historien', at: 'palud', col: '#9fc8ff', look: L({ outfit: 12, beard: 2, hairCol: 4, glasses: 1, hat: 3 }), quests: [
    { id: 'an_r1', title: 'Lausanne d’autrefois', steps: [
      { t: 'talk', lines: ['Jeune homme ! Je prépare une exposition : « Lausanne, la ville aux trois étages ». Il me faut des photos d’aujourd’hui.', 'La Palud et sa fontaine de la Justice, les Escaliers du Marché couverts depuis le Moyen Âge, et la Cathédrale. Ne bouge pas trop.'] },
      { t: 'photo', pts: ['palud', 'marche', 'cath'], obj: 'Photographie les trois lieux du Professeur' },
      { t: 'back', obj: 'Rapporte les photos au Professeur Rochat, Place de la Palud' },
      { t: 'talk', lines: ['Magnifique. On voit même le guet sur la tour… ou alors c’est un chat.'] },
      { t: 'pay', money: 420, txt: 'Tes photos seront exposées à Rumine' }] },
    { id: 'an_r2', title: 'Le manuscrit du Rôtillon', steps: [
      { t: 'talk', lines: ['Un antiquaire peu scrupuleux a déchiré un manuscrit de 1536 pour vendre les pages une par une. Elles traînent Rue du Rôtillon.', 'Ses hommes de main vont essayer de les reprendre. Sois prudent.'] },
      { t: 'collect', at: 'rotillon', n: 4, spread: 26, item: 'page du manuscrit', obj: 'Retrouve les pages du manuscrit, Rue du Rôtillon', kind: 'page' },
      { t: 'fight', at: 'rotillon', n: 3, col: 0x8a6a3a, obj: 'Les hommes de l’antiquaire veulent les pages' },
      { t: 'back', obj: 'Rapporte le manuscrit au Professeur Rochat' },
      { t: 'talk', lines: ['Toutes les pages… La Bibliothèque cantonale te doit une fière chandelle. Et moi un café.'] },
      { t: 'pay', money: 900, karma: 4, txt: 'Le manuscrit est sauvé' }] },
  ] },
  { id: 'kenji', name: 'Kenji, touriste égaré', at: 'stf', col: '#4ad8ff', look: L({ outfit: 11, hat: 1, glasses: 1, skin: 0, hair: 0 }), quests: [
    { id: 'an_k1', title: 'Le touriste égaré', steps: [
      { t: 'talk', lines: ['Excuse me… pardon ! Je cherche la Cathédrale. Mon GPS dit « monte », puis « monte », puis « monte encore ».', 'Tu peux m’accompagner ? Pas trop vite, j’ai des chaussures neuves.'] },
      { t: 'escort', to: 'cath', obj: 'Accompagne Kenji jusqu’à la Cathédrale (reste près de lui)' },
      { t: 'talk', lines: ['Wahou… Lausanne, c’est une ville où même les escaliers ont des escaliers. Merci, mon ami !'] },
      { t: 'pay', money: 300, karma: 3, txt: 'Kenji te prend en photo' }] },
    { id: 'an_k2', title: 'Le selfie impossible', steps: [
      { t: 'talk', lines: ['Mes amis à Osaka ne croient pas que je connais un super-héros. Il me faut une preuve !', 'Vole au-dessus de la Place Saint-François, très haut, et fais un signe. Je photographie d’en bas !'] },
      { t: 'high', at: 'stf', h: 28, r: 40, obj: 'Vole très haut au-dessus de Saint-François pour la photo de Kenji' },
      { t: 'talk', lines: ['Sugoi ! Une photo parfaite : toi, l’église, les trolleybus. Cent mille likes, minimum.'] },
      { t: 'pay', money: 500, style: 400, txt: 'Te voilà célèbre au Japon' }] },
  ] },
  { id: 'lina', name: 'Lina, graffeuse du Flon', at: 'centrale', col: '#ff5ad8', look: L({ body: 1, outfit: 6, hair: 4, hairCol: 8, skin: 4 }), quests: [
    { id: 'an_l1', title: 'Les tags de la Night Crown', steps: [
      { t: 'talk', lines: ['La Night Crown tague sa couronne sur toutes mes fresques. C’est leur façon de dire « ce quartier est à nous ».', 'J’ai du solvant. Efface leurs couronnes autour de la Place Centrale avant qu’ils reviennent.'] },
      { t: 'collect', at: 'centrale', n: 4, spread: 40, item: 'tag effacé', press: true, verb: 'effacer le tag', obj: 'Efface les tags de la Night Crown', time: 120, kind: 'tag' },
      { t: 'back', obj: 'Retourne voir Lina' },
      { t: 'pay', money: 380, karma: 2, txt: 'Les fresques du Flon respirent' }] },
    { id: 'an_l2', title: 'Vernissage sous le Grand-Pont', steps: [
      { t: 'talk', lines: ['Ce soir, j’expose sous les arches du Grand-Pont. La Night Crown a promis de tout casser.', 'Tiens la Place Centrale pendant le vernissage. Je te dessine en échange.'] },
      { t: 'defend', at: 'centrale', dur: 40, every: 9, n: 2, col: 0x9a5aff, obj: 'Protège le vernissage de Lina' },
      { t: 'talk', lines: ['Personne n’a touché une seule toile ! Et ton portrait sera le clou de l’expo.'] },
      { t: 'pay', money: 850, style: 300, txt: 'Ton portrait trône sous le Grand-Pont' }] },
  ] },
  { id: 'morel', name: 'Inspectrice Morel, Garde Lémanique', at: 'louve', col: '#5aa0ff', look: L({ body: 1, outfit: 8, hair: 7, hairCol: 1, skin: 2 }), quests: [
    { id: 'an_m1', title: 'Le pickpocket de la Louve', steps: [
      { t: 'talk', lines: ['Je ne travaille pas avec les justiciers masqués. En général.', 'Mais un pickpocket vient de vider trois sacs sur la Place de la Louve et mes agents sont coincés dans le trafic de Chauderon. Il file vers la Palud.'] },
      { t: 'chase', at: 'palud', who: 'Le pickpocket', look: L({ outfit: 2, build: 0, skin: 1, hat: 1 }), obj: 'Attrape le pickpocket de la Louve' },
      { t: 'back', obj: 'Remets le pickpocket à l’Inspectrice Morel' },
      { t: 'talk', lines: ['Hm. Efficace. Ne crois pas que ça fait de nous des amis.'] },
      { t: 'pay', money: 450, karma: 4, txt: 'La Garde Lémanique prend note' }] },
    { id: 'an_m2', title: 'Le braquage de la Palud', steps: [
      { t: 'talk', lines: ['Alerte : une bijouterie de la Rue Mercerie est attaquée. Quatre hommes armés. Mes renforts arrivent dans dix minutes.', 'Dix minutes, c’est trop. Vas-y. Et essaie de ne rien casser de classé.'] },
      { t: 'fight', at: 'mercerie', n: 4, col: 0xff3a3a, hp: 95, obj: 'Arrête les braqueurs de la Rue Mercerie' },
      { t: 'back', obj: 'Fais ton rapport à l’Inspectrice Morel' },
      { t: 'talk', lines: ['Quatre braqueurs, zéro blessé. Le commandant veut savoir qui tu es. Je lui ai dit que je ne savais pas.'] },
      { t: 'pay', money: 1000, karma: 6, txt: 'Prime de la Garde Lémanique' }] },
    { id: 'an_m3', title: 'L’indic de Saint-Laurent', steps: [
      { t: 'talk', lines: ['Dernier service. Un indic m’attend Rue Saint-Laurent avec le nom du chef des braqueurs. Moi, on me reconnaît.', 'Va le voir, écoute, et reviens vite. Il paraît qu’on l’a suivi.'] },
      { t: 'go', at: 'laurent', obj: 'Retrouve l’indic, Rue Saint-Laurent' },
      { t: 'talk', lines: [['L’indic', 'Le chef ? On l’appelle « le Notaire de nuit ». Il signe tout ce qui se vole entre le Flon et la Cité.'], ['L’indic', 'Attention, derrière toi !']] },
      { t: 'fight', at: 'laurent', n: 3, col: 0xff3a3a, obj: 'Protège l’indic des hommes qui l’ont suivi' },
      { t: 'back', obj: 'Rapporte le nom à l’Inspectrice Morel' },
      { t: 'talk', lines: ['« Le Notaire de nuit »… Je m’en doutais. Merci. Et si un jour tu as besoin d’un service, je n’ai rien dit.'] },
      { t: 'pay', money: 1200, karma: 5, txt: 'L’Inspectrice Morel te doit un service' }] },
  ] },
  { id: 'teresa', name: 'Nonna Teresa', at: 'gsj', col: '#ff6a5a', look: L({ body: 1, outfit: 7, hair: 7, hairCol: 7, glasses: 1, build: 2 }), quests: [
    { id: 'an_t1', title: 'Le prix de la sauce', steps: [
      { t: 'talk', lines: ['Assieds-toi, mange. Tu es tout maigre. Bon. Maintenant, écoute.', 'Le petit Bertoli me doit six mois de sauce tomate. Six mois ! Il traîne vers la Place du 14-Juin. Va lui rappeler les bonnes manières.'] },
      { t: 'chase', at: 'juin', who: 'Le petit Bertoli', look: L({ outfit: 3, build: 1, skin: 1, hair: 6 }), obj: 'Rattrape le petit Bertoli' },
      { t: 'choice', q: 'Le petit Bertoli tremble : « J’ai pas l’argent, je le jure sur ma mère ! »', opts: [
        { txt: 'Lui laisser une semaine', karma: 3, lines: [['Le petit Bertoli', 'Une semaine ! Merci ! Je paierai, et je dirai à la Nonna que tu as été gentil.']] },
        { txt: 'Lui faire peur et prendre sa montre', karma: -4, money: 500, lines: [['Le petit Bertoli', 'Ma montre ! Elle venait de mon parrain… D’accord, d’accord.']] }] },
      { t: 'back', obj: 'Retourne voir Nonna Teresa, Place Grand-Saint-Jean' },
      { t: 'talk', lines: ['Bravo. Dans la famille, on ne lève jamais la voix. On envoie quelqu’un qui court plus vite.'] },
      { t: 'pay', money: 500, txt: 'Nonna Teresa t’offre des cannoli' }] },
    { id: 'an_t2', title: 'Les cannoli de la paix', steps: [
      { t: 'talk', lines: ['La Night Crown et nous, on se regarde de travers depuis trop longtemps. Je veux la paix pour la fête de mon petit-fils.', 'Porte cette boîte de cannoli à leur lieutenant, Rue du Valentin. Vite, la crème ne supporte pas l’attente.'] },
      { t: 'go', at: 'valentin', time: 100, obj: 'Livre les cannoli de la paix, Rue du Valentin' },
      { t: 'talk', lines: [['Le lieutenant', 'Des cannoli de la Nonna… On ne refuse pas ça. Dis-lui : trêve jusqu’au Nouvel An.']] },
      { t: 'back', obj: 'Annonce la trêve à Nonna Teresa' },
      { t: 'talk', lines: ['La paix grâce à la pâtisserie. Mon grand-père disait déjà ça à Naples.'] },
      { t: 'pay', money: 800, karma: 4, txt: 'Trêve jusqu’au Nouvel An' }] },
  ] },
  { id: 'melanie', name: 'Mélanie, coureuse', at: 'marche', col: '#ff4a6a', look: L({ body: 1, outfit: 4, hair: 5, hairCol: 3, skin: 1 }), quests: [
    { id: 'an_e1', title: 'Le défi des escaliers', steps: [
      { t: 'talk', lines: ['Je m’entraîne pour les 20 km de Lausanne. Tu me défies ? Escaliers du Marché, Cathédrale, Escaliers de l’Université, Riponne.', 'À pied seulement. Si tu voles, tu as perdu. Prêt ? Partez !'] },
      { t: 'cp', pts: ['cath', 'universite', 'riponne'], time: 85, foot: true, obj: 'Course à pied : passe par tous les points avant Mélanie' },
      { t: 'talk', lines: [['Mélanie', '(essoufflée) Pas mal… Pas mal du tout. La prochaine fois, je prends le m2.']] },
      { t: 'pay', money: 400, style: 250, txt: 'Tu bats Mélanie à la course' }] },
    { id: 'an_e2', title: 'Le grand tour de la Cité', steps: [
      { t: 'talk', lines: ['Revanche ! Le grand tour : Académie, Château Saint-Maire, Cathédrale, et retour ici. Toujours à pied.'] },
      { t: 'cp', pts: ['academie', 'chateau', 'cath', 'marche'], time: 120, foot: true, obj: 'Grand tour de la Cité à pied' },
      { t: 'talk', lines: [['Mélanie', 'Tu dois me donner ton programme d’entraînement. Ou ton pouvoir.']] },
      { t: 'pay', money: 650, style: 300, txt: 'Champion des escaliers de Lausanne' }] },
  ] },
  { id: 'aloys', name: 'Aloys, chauffeur de maître', at: 'bourg', col: '#d8c08a', look: L({ outfit: 0, hat: 3, hairCol: 4, beard: 1 }), quests: [
    { id: 'an_a1', title: 'Le chauffeur malade', steps: [
      { t: 'talk', lines: ['Mon patron, un banquier très ponctuel, doit être au Lausanne-Palace, Rue du Grand-Chêne, dans deux minutes. Et moi, j’ai mangé un papet douteux.', 'Prends n’importe quelle voiture, monte, et file Rue du Grand-Chêne, devant Montbenon. Je t’y retrouve en taxi.'] },
      { t: 'go', at: 'grandchene', time: 120, car: true, obj: 'En voiture : conduis jusqu’à la Rue du Grand-Chêne' },
      { t: 'talk', lines: [['Le banquier', 'Deux minutes pile. Je ne demande pas d’où vient la voiture.']] },
      { t: 'pay', money: 700, txt: 'Le banquier laisse un gros pourboire' }] },
    { id: 'an_a2', title: 'Les paparazzi de Bourg', steps: [
      { t: 'talk', lines: ['Une actrice dîne en secret Rue de Bourg. Trois paparazzi lui collent aux basques et la Night Crown leur vend les photos.', 'Débarrasse-nous d’eux, sans abîmer la vitrine du joaillier si possible.'] },
      { t: 'fight', at: 'bourg', n: 3, col: 0xd8d8d8, hp: 70, obj: 'Chasse les paparazzi de la Rue de Bourg' },
      { t: 'talk', lines: ['Madame vous remercie. Elle dit que vous avez « la mâchoire d’un premier rôle ».'] },
      { t: 'pay', money: 750, karma: 2, txt: 'Une invitation à l’avant-première' }] },
  ] },
];
const QBY = {}; for (const g of GENS) for (const q of g.quests) QBY[q.id] = { g, q };

// ------------------------------------------------------------------ « ? » flottant
function qTex(ch = '?', bg = '#ffd36a', fg = '#1a1200') {
  const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d');
  const g = x.createRadialGradient(64, 64, 20, 64, 64, 64); g.addColorStop(0, 'rgba(255,220,120,.55)'); g.addColorStop(1, 'rgba(255,220,120,0)');
  x.fillStyle = g; x.fillRect(0, 0, 128, 128);
  x.fillStyle = bg; x.strokeStyle = '#1a1200'; x.lineWidth = 6; x.beginPath(); x.arc(64, 64, 40, 0, 7); x.fill(); x.stroke();
  x.fillStyle = fg; x.font = '900 62px system-ui,sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(ch, 64, 68);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
let QT = null;
function qMark() { if (!QT) QT = qTex('?', '#2f8bff', '#ffffff'); // v56 Claude : « ? » bleu des quêtes annexes (le jaune est pour le Mode Histoire)
 const m = new THREE.Sprite(new THREE.SpriteMaterial({ map: QT, depthWrite: false, transparent: true })); m.scale.set(1.4, 1.4, 1); m.renderOrder = 5; return m; }
function ring(col) { const m = new THREE.Mesh(new THREE.RingGeometry(.75, 1.05, 32).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: .55, depthWrite: false })); m.position.y = .06; return m; }

// ------------------------------------------------------------------ état
function avail(g) { const s = st(); return g.quests.find(q => !s.done.includes(q.id)) || null; }
function ready2(g) { const s = st(), t = s.t[g.id] || 0; return (Date.now() - t) / 1000 > COOLDOWN; }
function inLausanne() { const p = A.pl; return !SCENE_MAP.active() && !W.inside && p.y < 300 && Math.abs(p.x) < 900 && Math.abs(p.z) < 900; }
function othersBusy() { return !!(S.mission && S.mission.id) || sideActive() || !!window.__HUB_BUSY || !!(window.__HUB && window.__HUB.ch) || (A.busy && A.busy()); }
export const annexesActive = () => !!act;

export function initAnnexes(api) {
  A = api;
  for (const g of GENS) {
    const p = pt(g.at); if (!p) continue;
    const hm = makeHuman(g.look); hm.g.position.set(p.x, p.y, p.z); scene.add(hm.g);
    const mk = qMark(); mk.position.set(p.x, p.y + 2.55, p.z); scene.add(mk);
    const rg = ring(new THREE.Color(g.col).getHex()); rg.position.set(p.x, p.y + .06, p.z); scene.add(rg);
    NPCS.push({ g, hm, mk, rg, x: p.x, z: p.z, y: p.y, ph: rand(0, 6), home: p });
  }
  ready = true;
  window.ANNEXES_DBG = { GENS, NPCS, st, get S() { return S; }, get A() { return A; }, start: id => { const e = QBY[id]; if (!e || act) return false; const n = NPCS.find(n => n.g === e.g); begin(n, e.q, true); return true; }, get act() { return act; }, next: () => act && nextStep(), journal: () => openJournal(), finish: () => act && finish() };
  setTimeout(addHubCard, 400);
}

// ------------------------------------------------------------------ déroulement
function setObj(t) { A.setObjective(t, '❓ ' + act.q.title); }
function begin(n, q, skipTalk) {
  act = { n, g: n.g, q, i: -1, foes: [], items: [], tmp: [] };
  n.mk.visible = false; n.rg.visible = false;
  A.toast('❓ Quête annexe · ' + q.title);
  if (skipTalk) { act.i = 0; } nextStep();
}
function clearStep() {
  const a = act; if (!a) return;
  for (const h of a.foes) removeHostile(h); a.foes = [];
  for (const it of a.items) scene.remove(it.m); a.items = [];
  for (const o of a.tmp) { if (o.hm) scene.remove(o.hm.g); if (o.m) scene.remove(o.m); } a.tmp = [];
  a.run = null; a.esc = null; a.cp = null; A.timer(null); A.setMarker();
}
const lineOf = (a, l) => { const [w, txt] = Array.isArray(l) ? l : [a.g.name.split(',')[0], l]; return { who: w, col: w === 'Toi' ? '#ffffff' : w === a.g.name.split(',')[0] ? a.g.col : '#d8c08a', txt, onShow: () => { if (a.n) a.n.talk = 1.5; } }; };
function nextStep() {
  const a = act; if (!a) return; clearStep(); a.i++;
  const s = a.q.steps[a.i]; if (!s) return finish();
  a.s = s; a.t = s.time || 0; a.k = 0; a.g0 = 0;
  if (s.t === 'talk') { A.say(s.lines.map(l => lineOf(a, l)), () => act === a && nextStep()); return; }
  if (s.t === 'choice') {
    A.say([{ who: 'Toi', col: '#ffffff', txt: s.q, choices: s.opts.map(o => ({ txt: o.txt + (o.karma > 0 ? ' 😇' : o.karma < 0 ? ' 😈' : ''), fn: () => {
      if (o.money) addMoney(Math.round(o.money * rewardMul()), a.q.title); if (o.karma) karma(o.karma);
      A.say((o.lines || []).map(l => lineOf(a, l)), () => act === a && nextStep()); } })) }]); return;
  }
  if (s.t === 'pay') return pay(s);
  if (s.t === 'back') { const n = a.n; A.setMarker(n.x, n.z, 0xffd36a); setObj(s.obj || 'Retourne voir ' + a.g.name); return; }
  if (s.t === 'cp') { a.cp = { i: 0 }; const p = pt(s.pts[0]); A.setMarker(p.x, p.z, 0xffc94a); a.t = s.time; A.timer(a.t); setObj(s.obj + ' · 1/' + s.pts.length); spawnCpRing(p); return; }
  if (s.t === 'photo') { a.ph = 0; const p = pt(s.pts[0]); A.setMarker(p.x, p.z, 0x9fc8ff); setObj(s.obj + ' · 0/' + s.pts.length); spawnCpRing(p, 0x9fc8ff); return; }
  let p = pt(s.at || s.to); if (s.car) { const q = A.snapToCarRoad(p.x, p.z); p = { x: q.x, z: q.z, y: q.y ?? groundAt(q.x, q.z), name: p.name }; } a.at = p;
  if (s.t === 'go') { A.setMarker(p.x, p.z, s.car ? 0x5bb8dc : 0xffc94a); setObj(s.obj || 'Va à ' + p.name); if (s.time) A.timer(a.t); spawnCpRing(p); return; }
  if (s.t === 'high') { A.setMarker(p.x, p.z, 0x4ad8ff); setObj(s.obj); spawnBeam(p); if (!isOn()) A.toast('Active le mode Super (bouton doré) pour voler', true); return; }
  if (s.t === 'collect') { spawnItems(p, s); A.setMarker(p.x, p.z, 0xffd36a); updObj(); if (s.time) A.timer(a.t); return; }
  if (s.t === 'fight') { A.setMarker(p.x, p.z, 0xff4a4a); a.fightOn = false; setObj(s.obj); return; }
  if (s.t === 'defend') { A.setMarker(p.x, p.z, 0xff4a4a); a.d = s.dur; a.sp = 0; a.away = 0; a.started = false; setObj(s.obj + ' · rejoins la place'); return; }
  if (s.t === 'chase') return startChase(p, s);
  if (s.t === 'escort') return startEscort(p, s);
}
function karma(v) { const s = supState(); s.karma = Math.max(-100, Math.min(100, (s.karma || 0) + v)); }
function pay(s) {
  const a = act, v = Math.round(s.money * rewardMul());
  addMoney(v, 'Quête annexe : ' + a.q.title); if (s.karma) karma(hero() ? s.karma : Math.round(s.karma / 2)); if (s.style) addStyle(s.style, a.q.title);
  A.toast('✔ ' + a.q.title + ' · +' + v.toLocaleString('fr-CH') + ' CHF · ' + s.txt);
  nextStep();
}
function finish() {
  const a = act; if (!a) return; clearStep(); act = null;
  const s = st(); if (!s.done.includes(a.q.id)) s.done.push(a.q.id); s.t[a.g.id] = Date.now();
  A.setObjective(null); A.setMarker();
  const left = GENS.reduce((k, g) => k + g.quests.filter(q => !s.done.includes(q.id)).length, 0);
  if (!left) setTimeout(() => A.toast('🏆 Toutes les rencontres de Lausanne sont terminées !'), 3500);
  else if (!avail(a.g)) setTimeout(() => A.toast('★ ' + a.g.name.split(',')[0] + ' n’a plus rien à te demander. Cherche les autres « ? » sur la carte.'), 3500);
  try { save(A.pl, A.pl.car); } catch (e) {}
}
function fail(msg) {
  const a = act; if (!a) return; clearStep(); act = null;
  A.toast('✖ ' + a.q.title + ' · ' + msg, true); A.setObjective(null);
  st().t[a.g.id] = Date.now() - (COOLDOWN - 8) * 1000; // le « ? » revient vite
}
export function abandonAnnexe() { if (act) fail('quête abandonnée'); }

// ------------------------------------------------------------------ objets, balises, PNJ temporaires
function spawnCpRing(p, col = 0xffc94a) {
  const g = new THREE.Group(); const r = ring(col); r.scale.setScalar(2.4); g.add(r);
  const b = new THREE.Mesh(new THREE.CylinderGeometry(1.6, 1.6, 30, 20, 1, true), new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: .16, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending })); b.position.y = 15; g.add(b);
  g.position.set(p.x, p.y, p.z); scene.add(g); act.tmp.push({ m: g });
}
function spawnBeam(p) {
  const b = new THREE.Mesh(new THREE.CylinderGeometry(2.4, 2.4, 140, 20, 1, true), new THREE.MeshBasicMaterial({ color: 0x4ad8ff, transparent: true, opacity: .2, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending }));
  b.position.set(p.x, p.y + 70, p.z); scene.add(b); act.tmp.push({ m: b });
}
const ITEM = {
  pomme: () => { const m = new THREE.Mesh(new THREE.SphereGeometry(.2, 12, 8), new THREE.MeshStandardMaterial({ color: 0xc8202a, roughness: .45, emissive: 0x401010 })); return m; },
  page: () => new THREE.Mesh(new THREE.BoxGeometry(.4, .02, .3), new THREE.MeshStandardMaterial({ color: 0xe8dcb4, roughness: .9, emissive: 0x30281a })),
  tag: () => { const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'); x.fillStyle = '#9a5aff'; x.font = '900 52px sans-serif'; x.textAlign = 'center'; x.fillText('♛', 32, 50); const t = new THREE.CanvasTexture(c); const m = new THREE.Mesh(new THREE.PlaneGeometry(1.4, 1.4), new THREE.MeshBasicMaterial({ map: t, transparent: true, side: THREE.DoubleSide })); return m; },
};
function walkNear(p, rmin, rmax) {
  const G = W.walkGraph;
  for (let k = 0; k < 120; k++) { const e = G.edges[(Math.random() * G.edges.length) | 0], q = edgePoint(e, rand(0, e.len)), d = Math.hypot(q.x - p.x, q.z - p.z); if (d > rmin && d < rmax && Math.abs(q.y - p.y) < 14) return { ...q, e }; }
  return null;
}
function spawnItems(p, s) {
  const a = act;
  for (let i = 0; i < s.n; i++) {
    let q = null; for (let k = 0; k < 6 && !q; k++) { q = walkNear(p, 3, s.spread || 30); if (q && a.items.some(it => Math.hypot(it.x - q.x, it.z - q.z) < 5)) q = null; }
    if (!q) q = { x: p.x + rand(-6, 6), z: p.z + rand(-6, 6), y: p.y };
    const y = groundAt(q.x, q.z, q.y + 1), g = new THREE.Group(), m = (ITEM[s.kind] || ITEM.page)(); g.add(m);
    if (s.kind === 'tag') { m.position.y = 1.6; } else m.position.y = .35;
    const glow = new THREE.Mesh(new THREE.CylinderGeometry(.5, .5, 3, 12, 1, true), new THREE.MeshBasicMaterial({ color: 0xffd36a, transparent: true, opacity: .22, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending })); glow.position.y = 1.5; g.add(glow);
    g.position.set(q.x, y, q.z); scene.add(g); a.items.push({ m: g, x: q.x, z: q.z, y, inner: m });
  }
}
function updObj() { const a = act, s = a.s; if (s.t === 'collect') setObj(s.obj + ' · ' + (s.n - a.items.length) + '/' + s.n); }
function startChase(p, s) {
  const a = act, q = walkNear(p, 2, 16) || { x: p.x, z: p.z, y: p.y, e: W.walkGraph.edges[0] };
  const hm = makeHuman(s.look); hm.g.position.set(q.x, q.y, q.z); scene.add(hm.g);
  const e = q.e; a.run = { hm, e, t: Math.max(0, Math.min(e.len, Math.hypot(q.x - edgePoint(e, 0).x, q.z - edgePoint(e, 0).z))), dir: 1, x: q.x, z: q.z, y: q.y, go: false, caught: false, lost: 0, trip: rand(4, 7), slow: 0 };
  a.tmp.push({ hm }); a.t = 100; A.timer(a.t);
  A.setMarker(q.x, q.z, 0xff5a5a); setObj(s.obj);
}
function startEscort(p, s) {
  const a = act, n = a.n; n.mk.visible = false;
  a.esc = { to: p, warn: 0 }; A.setMarker(p.x, p.z, 0x4ad8ff); setObj(s.obj); spawnCpRing(p, 0x4ad8ff);
}
function spawnFoes(p, n, s, alert = true) {
  for (let i = 0; i < n; i++) {
    const q = walkNear(p, 5, 16) || { x: p.x + rand(-6, 6), z: p.z + rand(-6, 6), y: p.y };
    const h = makeHostile(q.x, groundAt(q.x, q.z, q.y + 1), q.z, s.col || 0xff3a3a, { gang: 'annexe', noCount: true, hp: s.hp || 80, onKill: () => addStyle(120, act ? act.q.title : 'Rencontre') });
    h.alert = alert; act.foes.push(h);
  }
}

// ------------------------------------------------------------------ boucle
export function annexesTick(dt) {
  if (!ready || !A) return;
  try { tick(dt); } catch (e) { if (Date.now() - lastErr > 5000) { lastErr = Date.now(); console.warn('annexes', e); } }
}
function tick(dt) {
  const p = A.pl, here = inLausanne(), t = performance.now() / 1000;
  pendTick();
  // les habitants : visibles près du joueur, « ? » si une quête est disponible
  const busy = othersBusy() || !!act;
  for (const n of NPCS) {
    const d = here ? Math.hypot(p.x - n.x, p.z - n.z) : 1e9, has = !!avail(n.g) && ready2(n.g);
    const escorting = act && act.n === n && act.esc;
    n.hm.g.visible = d < 170 || escorting;
    const showQ = has && !busy && here;
    n.mk.visible = showQ && d < 420; n.rg.visible = showQ && d < 60;
    if (n.mk.visible) { const k = Math.max(1, d / 38); n.mk.scale.set(1.4 * k, 1.4 * k, 1); n.mk.position.set(n.x, n.y + 2.55 + (k - 1) * .5 + Math.sin(t * 3 + n.ph) * .12, n.z); }
    if (!n.hm.g.visible) continue;
    if (!escorting) { n.hm.g.rotation.y = d < 14 ? Math.atan2(p.x - n.x, p.z - n.z) : n.ph; n.talk = Math.max(0, (n.talk || 0) - dt); animate(n.hm, n.talk > 0 || (d < 5 && A.dialogOpen()) ? 'talk' : d < 9 && showQ ? 'talk_cautious' : 'idle', dt); }
    if (here && !p.car && d < 3.2 && !A.dialogOpen()) {
      if (showQ) { const q = avail(n.g); A.prompt('<b>E</b> ❓ ' + esc(n.g.name.split(',')[0]) + ' · ' + esc(q.title), () => { p.act = 'talk'; begin(n, q); }); }
      else if (!act && !has) { A.prompt('<b>E</b> parler à ' + esc(n.g.name.split(',')[0]), () => barkDone(n)); }
    }
  }
  // premier passage près d'un « ? » : explication
  const s = st();
  if (!s.tip && here && !busy) { tipT += dt; if (tipT > 2) { const nn = NPCS.find(n => n.mk.visible && Math.hypot(p.x - n.x, p.z - n.z) < 70); if (nn) { s.tip = 1; A.toast('❓ Un « ? » bleu = un habitant qui a une quête pour toi. Approche-toi et appuie sur Action.'); } } }
  if (act) stepTick(dt);
}
// course « à pied » : 3 s pour se poser si on volait au départ, puis interdit de voler (ou d'être en voiture)
function cheat(p, dt) { const a = act; a.g0 = (a.g0 || 0) + dt; if (a.g0 < 3) { if (p.fly || p.car) A.hint('À pied seulement : pose-toi'); return false; } return !!p.car || (p.fly && p.y - groundAt(p.x, p.z, p.y) > 2.5); }
function barkDone(n) {
  const B = ['Encore merci pour tout. Lausanne a de la chance de t’avoir.', 'Si je croise quelqu’un qui a besoin d’aide, je lui dis de chercher le héros du Flon.', 'Tu repasses quand tu veux. La porte est ouverte, le café est chaud.'];
  n.talk = 2; A.say([{ who: n.g.name.split(',')[0], col: n.g.col, txt: B[(Date.now() / 7000 | 0) % B.length] }]);
}
function stepTick(dt) {
  const a = act, s = a.s, p = A.pl; if (!s) return;
  if (S.state !== 'play') return;
  if (!inLausanne()) { if (s.t !== 'talk' && s.t !== 'choice') return fail('tu as quitté Lausanne'); return; }
  if (S.hp <= 3 && /fight|defend|chase/.test(s.t)) return fail('tu es tombé au combat');
  if (a.t > 0 && s.time) { a.t -= dt; A.timer(a.t); if (a.t <= 0) return fail(s.t === 'cp' ? 'trop lent ! Mélanie a gagné' : 'temps écoulé'); }
  const dAt = a.at ? Math.hypot(p.x - a.at.x, p.z - a.at.z) : 0;
  if (s.t === 'back') { if (Math.hypot(p.x - a.n.x, p.z - a.n.z) < 3.4 && !p.car) A.prompt('<b>E</b> parler à ' + esc(a.g.name.split(',')[0]), () => nextStep()); return; }
  if (s.t === 'go') {
    if (s.car && !p.car) { if ((a.k += dt) > 4) { a.k = -6; A.hint('Monte dans une voiture (approche-toi d’une voiture et appuie sur F)'); } }
    if (s.foot && cheat(p, dt)) return fail('tu as volé ! La fondue a été secouée');
    if (dAt < (s.car ? 14 : 7) && (!s.car || p.car)) { A.timer(null); nextStep(); } return;
  }
  if (s.t === 'cp') {
    if (s.foot && cheat(p, dt)) return fail('tu as volé ! Tricheur, dit Mélanie');
    const P = pt(s.pts[a.cp.i]); if (Math.hypot(p.x - P.x, p.z - P.z) < 7) { a.cp.i++; for (const o of a.tmp) scene.remove(o.m); a.tmp = [];
      if (a.cp.i >= s.pts.length) { A.timer(null); return nextStep(); }
      const Q = pt(s.pts[a.cp.i]); A.setMarker(Q.x, Q.z, 0xffc94a); spawnCpRing(Q); setObj(s.obj + ' · ' + (a.cp.i + 1) + '/' + s.pts.length); A.toast('✔ Point ' + a.cp.i + '/' + s.pts.length); }
    return;
  }
  if (s.t === 'photo') {
    const P = pt(s.pts[a.ph]);
    if (Math.hypot(p.x - P.x, p.z - P.z) < 8 && !p.car) A.prompt('<b>E</b> 📷 photographier ' + esc(P.name), () => {
      try { A.shake && A.shake(.05); const f = document.createElement('div'); f.style.cssText = 'position:fixed;inset:0;background:#fff;opacity:.85;z-index:60;pointer-events:none;transition:opacity .5s'; document.body.appendChild(f); requestAnimationFrame(() => { f.style.opacity = '0'; }); setTimeout(() => f.remove(), 600); } catch (e) {}
      a.ph++; for (const o of a.tmp) scene.remove(o.m); a.tmp = []; A.toast('📷 Photo ' + a.ph + '/' + s.pts.length);
      if (a.ph >= s.pts.length) return nextStep();
      const Q = pt(s.pts[a.ph]); A.setMarker(Q.x, Q.z, 0x9fc8ff); spawnCpRing(Q, 0x9fc8ff); setObj(s.obj + ' · ' + a.ph + '/' + s.pts.length); });
    return;
  }
  if (s.t === 'high') { const gy = a.at.y; if (dAt < s.r && p.y - gy > s.h) { A.toast('⬆ Altitude atteinte !'); nextStep(); } else if (dAt < s.r * 1.5 && !p.fly && (a.k += dt) > 6) { a.k = 0; A.hint(isOn() ? 'Appuie sur Vol (bouton doré ⚡ puis 🦸) pour monter' : 'Active le mode Super pour voler'); } return; }
  if (s.t === 'collect') {
    for (let i = a.items.length - 1; i >= 0; i--) { const it = a.items[i]; it.inner.rotation.y += dt * 2; const d = Math.hypot(p.x - it.x, p.z - it.z);
      const take = () => { scene.remove(it.m); a.items.splice(a.items.indexOf(it), 1); A.toast('✦ ' + s.item + ' (' + (s.n - a.items.length) + '/' + s.n + ')'); updObj(); if (!a.items.length) { A.timer(null); nextStep(); } };
      if (s.press) { if (d < 2.6 && !p.car) { A.prompt('<b>E</b> ' + (s.verb || 'ramasser'), take); break; } }
      else if (d < 1.9) { take(); break; } }
    if (a.items.length) { let best = null, bd = 1e9; for (const it of a.items) { const d = Math.hypot(p.x - it.x, p.z - it.z); if (d < bd) { bd = d; best = it; } } if (best) A.setMarker(best.x, best.z, 0xffd36a); }
    return;
  }
  if (s.t === 'fight') {
    if (!a.fightOn && dAt < 45) { a.fightOn = true; spawnFoes(a.at, s.n, s); A.toast('⚔ ' + s.n + ' adversaires !'); }
    if (a.fightOn) { const al = a.foes.filter(h => !h.dead); setObj(s.obj + ' · ' + al.length + ' restant' + (al.length > 1 ? 's' : '')); if (!al.length) return nextStep(); if (dAt > 140) return fail('tu as fui le combat'); }
    return;
  }
  if (s.t === 'defend') {
    if (!a.started) { if (dAt < 22) { a.started = true; spawnFoes(a.at, s.n, s); A.toast('🛡 Tiens ' + s.dur + ' secondes !'); } return; }
    a.d -= dt; a.sp -= dt; A.timer(a.d);
    if (a.sp <= 0) { a.sp = s.every; if (a.foes.filter(h => !h.dead).length < 6) spawnFoes(a.at, s.n, s); }
    if (dAt > 30) { a.away += dt; if (a.away > 8) return fail('tu as abandonné la place'); A.hint('Reviens sur la place !'); } else a.away = 0;
    setObj(s.obj + ' · encore ' + Math.max(0, Math.ceil(a.d)) + ' s');
    if (a.d <= 0) { A.timer(null); A.toast('🛡 Tenu jusqu’au bout !'); return nextStep(); }
    return;
  }
  if (s.t === 'chase') return chaseTick(dt);
  if (s.t === 'escort') return escortTick(dt);
}
function chaseTick(dt) {
  const a = act, r = a.run, p = A.pl; if (!r) return;
  a.t -= dt; A.timer(a.t); if (a.t <= 0) return fail(a.s.who + ' s’est volatilisé');
  const d = Math.hypot(p.x - r.x, p.z - r.z);
  if (!r.caught) {
    if (d < 20) r.go = true;
    if (r.go) {
      r.slow = Math.max(0, r.slow - dt); r.trip -= dt; if (r.trip <= 0) { r.trip = rand(5, 8); r.slow = 1.1; } // il trébuche de temps en temps
      const v = r.slow > 0 ? 1.5 : (d > 40 ? 4.2 : 5.5);
      r.t += r.dir * v * dt;
      if (r.t > r.e.len || r.t < 0) { const G = W.walkGraph, nd = G.nodes[r.t > r.e.len ? r.e.b : r.e.a], opts = nd.e.filter(i => i !== r.e.i);
        let ne = G.edges[opts.length ? opts[(Math.random() * opts.length) | 0] : r.e.i];
        // il préfère les chemins qui l'éloignent du joueur
        if (opts.length > 1) { let bs = -1e9; for (const i of opts) { const E = G.edges[i], o = E.a === nd.i ? edgePoint(E, Math.min(E.len, 6)) : edgePoint(E, Math.max(0, E.len - 6)), sc = Math.hypot(o.x - p.x, o.z - p.z) + rand(0, 6); if (sc > bs) { bs = sc; ne = E; } } }
        r.dir = ne.a === nd.i ? 1 : -1; r.t = r.dir > 0 ? 0 : ne.len; r.e = ne; }
      const q = edgePoint(r.e, Math.max(0, Math.min(r.e.len, r.t))); r.x = q.x; r.z = q.z; r.y = groundAt(q.x, q.z, q.y + .5);
      r.hm.g.position.set(r.x, r.y, r.z); r.hm.g.rotation.y = q.h + (r.dir < 0 ? Math.PI : 0); animate(r.hm, r.slow > 0 ? 'walk' : 'run', dt);
    } else { r.hm.g.rotation.y = Math.atan2(p.x - r.x, p.z - r.z); animate(r.hm, 'phone', dt); }
    A.setMarker(r.x, r.z, 0xff5a5a);
    if (d < 2.3 && (!p.car || Math.abs(p.car.speed || 0) < 3)) { r.caught = true; A.timer(null); A.toast('✋ Attrapé !'); }
    if (d > 160) { r.lost += dt; if (r.lost > 6) return fail(a.s.who + ' t’a semé'); } else r.lost = 0;
  } else { r.hm.g.rotation.y = Math.atan2(p.x - r.x, p.z - r.z); animate(r.hm, 'hand_over', dt); return nextStep(); }
}
function escortTick(dt) {
  const a = act, e = a.esc, n = a.n, p = A.pl, d = Math.hypot(p.x - n.x, p.z - n.z);
  if (d > 2.4) { const sp = d > 8 ? 4.6 : 2.8, k = Math.min(1, sp * dt / d); n.x += (p.x - n.x) * k; n.z += (p.z - n.z) * k; n.y = groundAt(n.x, n.z, n.y + 1); n.hm.g.rotation.y = Math.atan2(p.x - n.x, p.z - n.z); animate(n.hm, d > 8 ? 'run' : 'walk', dt); }
  else animate(n.hm, 'idle', dt);
  n.hm.g.position.set(n.x, n.y, n.z);
  if (p.car) { if ((e.warn += dt) > 3) { e.warn = 0; A.hint('Kenji préfère marcher : sors de la voiture'); } }
  if (p.fly && d > 20) A.hint('Kenji ne vole pas ! Redescends près de lui');
  if (d > 45) { e.far = (e.far || 0) + dt; if (e.far > 6) { n.x = n.home.x; n.z = n.home.z; n.y = n.home.y; n.hm.g.position.set(n.x, n.y, n.z); return fail('Kenji s’est perdu… il retourne à Saint-François'); } } else e.far = 0;
  if (Math.hypot(n.x - e.to.x, n.z - e.to.z) < 9) {
    nextStep();
    // il reste un moment devant la Cathédrale puis rentre chez lui
    setTimeout(() => { n.x = n.home.x; n.z = n.home.z; n.y = n.home.y; n.hm.g.position.set(n.x, n.y, n.z); }, 40000);
  }
}

// ------------------------------------------------------------------ mini-carte et journal
export function annexesIcons(){return ready?NPCS.filter(n=>n.mk.visible).map(n=>({x:n.x,z:n.z,name:n.g.name,t:'❗',col:'#a66b1b'})):[];}
export function annexesMini(dot) {
  if (!ready || !A || !inLausanne()) return;
  for (const n of NPCS) if (n.mk.visible) { dot(n.x, n.z, '#1a1200', 6.5); dot(n.x, n.z, '#ffd36a', 5); }
  if (act && act.run && !act.run.caught) dot(act.run.x, act.run.z, '#ff5a5a', 5);
  if (act) for (const it of act.items) dot(it.x, it.z, '#ffd36a', 3);
}
function journalHTML() {
  const s = st(); let tot = 0, ok = 0;
  const rows = GENS.map(g => {
    const qs = g.quests.map(q => { tot++; const d = s.done.includes(q.id); if (d) ok++; const cur = act && act.q === q, nx = !d && avail(g) === q;
      return '<li class="' + (d ? 'ok' : cur ? 'cur' : nx ? 'nx' : 'lk') + '">' + (d ? '✔' : cur ? '▶' : nx ? '?' : '🔒') + ' ' + esc(q.title) + '</li>'; }).join('');
    const n = NPCS.find(n => n.g === g), nx = avail(g);
    return '<div class="an-c"><div class="an-h"><b style="color:' + g.col + '">' + esc(g.name) + '</b><small>' + esc(SP[g.at][0]) + '</small></div><ul>' + qs + '</ul>' +
      (nx && !act ? '<button type="button" class="an-go" data-g="' + g.id + '">📍 GPS</button>' : '') + (n ? '' : '') + '</div>';
  }).join('');
  return '<div class="an-top"><b>❓ Rencontres de Lausanne</b><span>' + ok + '/' + tot + ' quêtes</span><button type="button" class="an-x">✕</button></div>' +
    '<p class="an-p">Les habitants avec un <b class="an-q">?</b> bleu au-dessus de la tête ont besoin de toi. Approche-toi et appuie sur <b>E</b> (ou le bouton d’action).</p>' +
    (act ? '<div class="an-act">En cours : <b>' + esc(act.q.title) + '</b> <button type="button" class="an-ab">Abandonner</button></div>' : '') +
    '<div class="an-grid">' + rows + '</div>';
}
function css() {
  if (document.getElementById('an-css')) return;
  const e = document.createElement('style'); e.id = 'an-css';
  e.textContent = '#an-j{position:fixed;inset:0;z-index:70;background:rgba(6,8,14,.98);color:#f4efe2;overflow:auto;padding:calc(12px + env(safe-area-inset-top,0px)) calc(14px + env(safe-area-inset-right,0px)) 14px calc(14px + env(safe-area-inset-left,0px));font:14px system-ui,sans-serif;-webkit-overflow-scrolling:touch}' +
    '#an-j .an-top{display:flex;align-items:center;gap:10px;position:sticky;top:-12px;background:rgba(6,8,14,.96);padding:6px 0;z-index:1}#an-j .an-top b{font-size:18px;color:#ffd36a}#an-j .an-top span{opacity:.7;flex:1}' +
    '#an-j button{font:inherit;border-radius:10px;border:1px solid #ffd36a88;background:#1a1610;color:#ffd36a;padding:6px 12px;cursor:pointer}#an-j .an-x{font-size:18px;padding:4px 12px}' +
    '#an-j .an-p{margin:4px 0 10px;opacity:.85}#an-j .an-q{display:inline-block;width:20px;height:20px;border-radius:50%;background:#2f8bff;color:#ffffff;text-align:center;line-height:20px}' +
    '#an-j .an-act{margin:0 0 10px;padding:8px 10px;border-radius:10px;background:#2a2010}#an-j .an-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(230px,1fr));gap:10px}' +
    '#an-j .an-c{background:#11141c;border:1px solid #ffffff1a;border-radius:12px;padding:10px}#an-j .an-h{display:flex;flex-direction:column}#an-j .an-h small{opacity:.6}' +
    '#an-j ul{list-style:none;margin:6px 0;padding:0}#an-j li{padding:2px 0}#an-j li.ok{color:#7ad86a}#an-j li.cur{color:#ffd36a}#an-j li.nx{color:#fff}#an-j li.lk{opacity:.45}' +
    '@media (max-height:500px){#an-j{font-size:12.5px}#an-j .an-grid{grid-template-columns:repeat(auto-fill,minmax(200px,1fr));gap:7px}#an-j .an-c{padding:7px}}';
  document.head.appendChild(e);
}
export function openJournal() {
  css(); if (ov) ov.remove();
  ov = document.createElement('div'); ov.id = 'an-j'; ov.innerHTML = journalHTML(); document.body.appendChild(ov);
  ['pointerdown', 'touchstart', 'keydown'].forEach(ev => ov.addEventListener(ev, e => e.stopPropagation()));
  ov.querySelector('.an-x').onclick = () => { ov.remove(); ov = null; };
  const ab = ov.querySelector('.an-ab'); if (ab) ab.onclick = () => { abandonAnnexe(); openJournal(); };
  ov.querySelectorAll('.an-go').forEach(b => b.onclick = () => { const n = NPCS.find(n => n.g.id === b.dataset.g); ov.remove(); ov = null; if (n) goTo(n); });
}
function goTo(n) {
  if (S.state === 'play' && inLausanne()) { A.setMarker(n.x, n.z, 0xffd36a); A.toast('📍 GPS : ' + n.g.name); return; }
  pend = { n, t: 0 }; startGame();
}
// depuis le menu principal : lance (ou reprend) la partie puis pose le GPS
function startGame() {
  const H = window.__HUB; try { H && H.close && H.close(); } catch (e) {}
  if (S.state === 'play' || S.state === 'cine') return;
  const ti = document.getElementById('title'); if (ti) ti.classList.add('hidden');
  const c = document.getElementById('btn-continue');
  if (c && c.offsetParent !== null && !c.disabled) { c.click(); return; }
  const nb = document.getElementById('btn-new'), go = document.getElementById('btn-edgo'); if (nb) nb.click(); if (go) go.click();
  try { const sp = supState(); sp.introSeen = sp.intro28 = true; } catch (e) {}
}
function pendTick() {
  if (!pend) return; if (S.state !== 'play' || A.dialogOpen() || document.body.classList.contains('prologue')) { if ((pend.t += 1 / 60) > 60) pend = null; return; }
  const n = pend.n; pend = null;
  if (!inLausanne()) { A.toast('Les rencontres sont dans Lausanne : reviens en ville pour suivre le GPS', true); return; }
  A.setMarker(n.x, n.z, 0xffd36a); A.toast('📍 GPS : ' + n.g.name);
}
function addHubCard() {
  const H = window.__HUB; if (!H || !H.MODES) return setTimeout(addHubCard, 1000);
  const row = H.MODES.libre || H.MODES[Object.keys(H.MODES)[0]]; if (!row || row.some(m => m.annexes)) return;
  row.splice(1, 0, { annexes: true, ico: '❓', name: 'Rencontres de Lausanne', d: 'Des habitants avec un « ? » ont besoin de toi : ' + GENS.length + ' personnages, ' + Object.keys(QBY).length + ' quêtes annexes.', run: () => { try { H.close(); } catch (e) {} openJournal(); } });
}
