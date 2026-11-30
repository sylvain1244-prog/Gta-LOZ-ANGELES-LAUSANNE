// V15 : noms, métiers, répliques et enseignes. Tout est inventé : les enseignes sont des parodies de nom
// (aucun logo, aucune charte graphique reprise), les personnes sont fictives.
import { hash } from './core.js';

const FIRST_F = ['Sandrine', 'Valérie', 'Nathalie', 'Isabelle', 'Léa', 'Chloé', 'Camille', 'Manon', 'Laetitia', 'Mélanie', 'Aurélie', 'Céline', 'Fabienne', 'Martine', 'Josiane', 'Ginette', 'Elena', 'Sofia', 'Giulia', 'Ana', 'Mirela', 'Fatou', 'Aïcha', 'Yasmina', 'Inès', 'Noémie', 'Océane', 'Lorena', 'Bérénice', 'Delphine', 'Svetlana', 'Mei', 'Priya', 'Zora'];
const FIRST_M = ['Jean-Daniel', 'Pierre-Alain', 'Jean-Marc', 'Olivier', 'Christophe', 'Stéphane', 'Yannick', 'Loïc', 'Kevin', 'Mathieu', 'Raphaël', 'Bastien', 'Gilles', 'Michel', 'Roger', 'Marcel', 'Luca', 'Marco', 'Dragan', 'Nenad', 'Bekim', 'Arben', 'Joaquim', 'Diego', 'Mamadou', 'Karim', 'Youssef', 'Samuel', 'Tiago', 'Ilir', 'Fabrice', 'Cédric', 'Hugo', 'Kenji'];
const LAST = ['Chappuis', 'Rochat', 'Favre', 'Pittet', 'Mercier', 'Jaquier', 'Cuendet', 'Bovet', 'Dutoit', 'Golay', 'Rapin', 'Bugnon', 'Cherpillod', 'Pasche', 'Monod', 'Vuilleumier', 'Ruchonnet', 'Despland', 'Mayor', 'Gavillet', 'Rossi', 'Bianchi', 'Esposito', 'Da Silva', 'Pereira', 'Krasniqi', 'Berisha', 'Petrović', 'Jovanović', 'Diallo', 'Benali', 'Haddad', 'Nguyen', 'Müller', 'Schneider', 'Bernasconi', 'Fernández', 'Ramos'];
// métiers par rôle de passant (npc.js)
const JOBS = {
  passant: ['vendeuse', 'serveur', 'infirmière', 'livreur', 'caissière', 'coiffeur', 'graphiste', 'chauffeur TLZ', 'agent d’assurance', 'pâtissier', 'aide-soignante', 'barista'],
  touriste: ['touriste japonais', 'touriste zurichoise', 'touriste anglais', 'touriste belge', 'randonneuse', 'en voyage de noces'],
  employe: ['banquier', 'comptable', 'avocate', 'juriste', 'consultant', 'fondé de pouvoir', 'notaire stagiaire', 'gestionnaire de fortune'],
  commercant: ['fleuriste', 'kiosquier', 'boucher', 'horloger', 'libraire', 'épicière', 'fromager'],
  ouvrier: ['maçon', 'électricien', 'grutier', 'peintre en bâtiment', 'carreleur', 'cantonnier'],
  etudiant: ['étudiante en droit', 'étudiant EPFL', 'apprenti cuisinier', 'gymnasienne', 'étudiante en médecine', 'doctorant'],
  senior: ['retraité', 'retraitée', 'ancien conducteur de la Brume', 'ancienne institutrice', 'joueur de pétanque'],
};
// répliques : générales, par quartier (code lausanne.js) et la nuit
const TALK = {
  any: ['Encore un camion de livraison en double file à la rue Centrale. Ils se croient tout permis.', 'Ça monte, Lausanne. On n’a pas besoin de salle de sport ici.', 'T’as vu le prix du café chez Starbubuck ? Sept francs ! Pour de l’eau chaude !',
    'Paraît que les Iron Wolves rachètent tous les garages de Malley. Moi j’dis rien, j’ai rien vu.', 'Si tu cherches le métro, c’est la grosse lettre M, tu peux pas la rater.', 'Il paraît qu’il va neiger. Ou pleuvoir. Ou les deux. C’est Lausanne.',
    'Mon beau-frère a vu une voiture des North Ghosts griller trois feux rouges. La Garde ? Nulle part.', 'Le trolleybus 9 a encore dix minutes de retard. Comme d’habitude.', 'Je ne parle pas aux inconnus. Enfin... sauf si tu as une cigarette.',
    'Tu as l’air de quelqu’un qui a des problèmes. Je ne veux pas en faire partie.', 'Ma grand-mère disait : à Lausanne, il n’y a que deux saisons, l’hiver et les travaux.', 'Il y a une bonne raclette au Flon, si t’as faim. Pas chère, en plus.'],
  1: ['Le Flon la nuit, c’est la Night Crown qui fait la loi. Le jour, c’est les poussettes.', 'Les Miroirs, là, c’est beau mais j’ai jamais su où était l’entrée.'],
  2: ['La Cathédrale, le guet crie encore les heures la nuit. Depuis six cents ans, paraît-il.', 'Les pavés de la Cité, c’est la mort des talons.'],
  3: ['Le samedi, le marché de la Riponne, c’est sacré.', 'Les marches du Palais de Rumine, c’est le salon de tout Lausanne.'],
  4: ['Rue de Bourg, une montre coûte plus cher que ma voiture.', 'Saint-François, tout le monde se croise ici. Même ceux qui ne devraient pas.'],
  8: ['De Montbenon, on voit le lac jusqu’à Évian. Le soir, c’est magnifique.'],
  10: ['À la gare, fais gaffe à ton portefeuille. Et à ton train, aussi.', 'Le Petit-Chêne, je le monte tous les matins. Mes mollets te saluent.'],
  11: ['Sous-Gare, c’est calme. Trop calme, si tu veux mon avis.'],
  12: ['À Ouchy, le dimanche, tout le monde promène son chien. Ou son yacht.', 'La Brume d’Ouchy part à l’heure. Toujours. Plus ponctuelle que le trolleybus.', 'Le Velvet Syndicate a ses tables réservées dans tous les palaces du quai.'],
  13: ['Sévelin, avant c’étaient des usines. Maintenant c’est des lofts à trois mille balles.'],
  14: ['Prélaz, c’est un village dans la ville. Tout le monde se connaît. Tout le monde parle.'],
  15: ['Malley, le soir, les entrepôts sont pleins de gens qui n’ont rien à y faire.', 'Le patinoire de Malley, c’est la seule chose qui tourne rond ici.'],
  night: ['Rentre chez toi, il est tard. Les Ghosts traînent dans le coin.', 'Il fait nuit et tu me parles ? T’es de la police ?', 'J’ai raté le dernier métro. Encore.'],
};
export function personOf(seed, role, fem) {
  const h = k => hash(seed * 13.17 + k * 7.31);
  const first = fem ? FIRST_F[(h(1) * FIRST_F.length) | 0] : FIRST_M[(h(2) * FIRST_M.length) | 0];
  const last = LAST[(h(3) * LAST.length) | 0], jobs = JOBS[role] || JOBS.passant;
  let job = jobs[(h(4) * jobs.length) | 0]; if (role === 'senior') job = fem ? (h(5) < .5 ? 'retraitée' : 'ancienne institutrice') : (h(5) < .5 ? 'retraité' : 'joueur de pétanque');
  const age = role === 'senior' ? 66 + (h(6) * 22 | 0) : role === 'etudiant' ? 17 + (h(6) * 9 | 0) : 22 + (h(6) * 40 | 0);
  return { name: first + ' ' + last, first, age, job };
}
export function talkLine(person, district, night, seed) {
  const pool = [...TALK.any, ...(TALK[district] || []), ...(TALK[district] || []), ...(night ? TALK.night : [])];
  return pool[(hash(seed * 3.7 + Date.now() / 9000 | 0) * pool.length) | 0];
}

// enseignes parodiques (nom, couleur de fond, couleur du texte, police) ; quartier préférentiel facultatif
export const BRANDS = [
  ['Starbubuck Café', '#0f5a3c', '#f5f1e6', 'cafe'], ['Café Léman Express', '#2b2017', '#e8c88a', 'cafe'], ['Caffè Lozangelo', '#7a1414', '#f6e7c8', 'cafe'], ['Brûlerie du Flon', '#1d1b19', '#d89b4a', 'cafe'],
  ['McDonuts', '#c4161c', '#ffd23f', 'food'], ['Burger Kong', '#f0e1c0', '#b5261e', 'food'], ['Kebab du Léman', '#14325c', '#ffffff', 'food'], ['Pizzeria Vesuvio Lozz', '#1f5f2a', '#ffffff', 'food'],
  ['Sushi d’Ouchy', '#111111', '#e84848', 'food'], ['Boulangerie Croustimiche', '#8a5a2b', '#fff4dc', 'food'], ['Fromagerie Gruyèreux', '#f2d36b', '#4a3210', 'food'], ['Raclette & Co', '#a31d1d', '#fff6e0', 'food'],
  ['Migrosso', '#f26b0f', '#ffffff', 'shop'], ['Coopla', '#e2001a', '#ffffff', 'shop'], ['Dinnerz Discount', '#c8102e', '#ffe14d', 'shop'], ['Manorr', '#0a0a0a', '#e5c76b', 'shop'],
  ['MediaMarkus', '#d71920', '#ffffff', 'shop'], ['Fnoc', '#f9c300', '#1a1a1a', 'shop'], ['H&Mmm', '#cc071e', '#ffffff', 'shop'], ['Zarra', '#ffffff', '#111111', 'shop'],
  ['Kioskoo', '#ffd400', '#d1001f', 'shop'], ['Swisscum', '#1e2a78', '#ffffff', 'shop'], ['Sunrize Mobile', '#ff5a1f', '#ffffff', 'shop'], ['Alldo', '#00205b', '#ffd200', 'shop'],
  ['Pharmacie Croix-Verte', '#0b8f3c', '#ffffff', 'shop'], ['Rolax Horlogerie', '#0b3d2c', '#d8b65a', 'lux'], ['Swatcho', '#ffffff', '#e30613', 'lux'], ['Chocolats Toblerune', '#f4e3b2', '#5a2d0c', 'lux'],
  ['UBZ Banque Privée', '#ffffff', '#c00000', 'bank'], ['Crédit Lémanique', '#002b5c', '#ffffff', 'bank'], ['Banque Cantonale Vaudouse', '#00843d', '#ffffff', 'bank'], ['Bijouterie Diamantine', '#1a1a2e', '#e0c27a', 'lux'],
  ['Bar Le Bourdon', '#2b0a3d', '#ff7ad9', 'bar'], ['Pub The Rusty Anchor', '#1f2a1f', '#e5b94e', 'bar'], ['Le Vaudois Bourré', '#5c0f1b', '#f3dca7', 'bar'], ['Club Nuit Blanche', '#0b0b14', '#7af0ff', 'bar'],
  ['Tabac-Presse Lémania', '#7a0b0b', '#ffffff', 'shop'], ['Opticien Bonoeil', '#ffffff', '#0d5aa7', 'shop'], ['Fleurs Pétale', '#f7d7e3', '#8a1d4f', 'shop'], ['Coiffure Tif’Annie', '#121212', '#f0a3c8', 'shop'],
  ['Librairie Payette', '#e6dcc4', '#2c2c2c', 'shop'], ['Pressing Blanc-Net', '#d6ecff', '#0b4a8a', 'shop'], ['Garage du Chariot', '#222831', '#ffb400', 'shop'], ['Laverie Moussette', '#bfe6e0', '#0d4d45', 'shop'],
];
// préférences par quartier (code lausanne.js) : catégories plus fréquentes
const PREF = { 1: ['bar', 'cafe', 'food', 'shop'], 4: ['lux', 'bank', 'shop', 'cafe'], 3: ['shop', 'cafe', 'food'], 2: ['cafe', 'food', 'shop'], 7: ['shop', 'cafe', 'lux'], 10: ['food', 'cafe', 'shop'], 12: ['cafe', 'lux', 'food', 'bar'], 15: ['shop', 'food'], 13: ['bar', 'food', 'shop'], 14: ['shop', 'food', 'cafe'] };
export function brandFor(seed, district) {
  const pref = PREF[district]; let cat = null;
  if (pref && hash(seed * 1.7) < .75) cat = pref[(hash(seed * 2.3) * pref.length) | 0];
  const list = cat ? BRANDS.map((b, i) => i).filter(i => BRANDS[i][3] === cat) : BRANDS.map((b, i) => i);
  return list[(hash(seed * 5.9) * list.length) | 0];
}
// atlas des enseignes : 4 colonnes x 12 lignes de 256 x 64 px (48 marques)
export function brandAtlas(THREE) {
  const c = document.createElement('canvas'); c.width = 1024; c.height = 768; const g = c.getContext('2d');
  BRANDS.forEach(([name, bg, fg, cat], i) => {
    const x = (i % 4) * 256, y = ((i / 4) | 0) * 64;
    g.fillStyle = bg; g.fillRect(x, y, 256, 64);
    g.strokeStyle = fg; g.globalAlpha = .55; g.lineWidth = 2; g.strokeRect(x + 4, y + 4, 248, 56); g.globalAlpha = 1;
    const font = cat === 'lux' || cat === 'bank' ? 'Georgia, serif' : cat === 'bar' ? 'Impact, sans-serif' : '"Trebuchet MS", Arial, sans-serif';
    let fs = 30; g.font = (cat === 'lux' ? 'italic ' : 'bold ') + fs + 'px ' + font; while (g.measureText(name).width > 228 && fs > 12) { fs--; g.font = (cat === 'lux' ? 'italic ' : 'bold ') + fs + 'px ' + font; }
    g.fillStyle = fg; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(name, x + 128, y + 33);
  });
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}
