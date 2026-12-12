// v38 « MODE HISTOIRE » : écran d'entrée de la saga (intro, début de l'intrigue), choix de la ville
// (Lausanne, Montreux, Villeneuve), choix du personnage mafieux pour chaque ville, fiches des villes et journal des missions.
import { $ } from './core.js';
import { S, load, FACTIONS } from './game.js';
import { supState } from './powers.js';
import { rivQ, rivSt, RIV_HOOKS, KAITO, heroName } from './riviera.js';
import { goTo, trCur, leave, TRAINS_DBG } from './trains.js';
import { initMiniJeux } from './minijeux.js'; // v54 : mini-jeux dans les missions

let A = null, ov = null, pending = null, slide = 0, city = null;

// ------------------------------------------------------------------ l'intrigue
const SLIDES = [
  { k: 'Prologue', t: 'Le Léman, la nuit', ico: '🌙', g: '#0a1a2e,#1c3a5a', img: 'prologue',
    p: "De Lausanne à Villeneuve, le lac brille comme une vitrine de bijoutier. Mais sous les quais, les gares et les vignes, chaque rue a un propriétaire. Et depuis vingt ans, un seul homme encaisse sur tout ce qui traverse l'eau : <b>le Comte Noir</b>, patron du <b>Cartel du Léman</b>." },
  { k: 'Chapitre Lausanne', t: 'L’éclair d’Ouchy', ico: '🏙️', g: '#1a1008,#5a3a14', img: 'lausanne',
    p: "Une nuit d’orage, un éclair bleu et or te dépose sur le quai d’Ouchy. Leïla te trouve là, encore crépitant. Kaito : un homme sans passé que <b>six familles</b> veulent recruter. Le Black Leman des Varenne tient la Cité, la Night Crown règne sur les nuits du Flon, le Velvet Syndicate de Madame Orsini sur Ouchy. Et derrière tous les contrats, une signature : <b>Le Notaire</b>." },
  { k: 'Chapitre Montreux', t: 'Le filleul du Don', ico: '🎷', g: '#1a0a24,#4a1a5a', img: 'montreux',
    p: "À Montreux, <b>Kaito</b> descend du train de Lausanne. Sa famille a tout perdu le jour où son père a disparu dans le lac. Le vieux Don <b>Luciano Bianchi</b> l'attend à la gare. Trois gangs se partagent la ville : la <b>Triade du Lotus</b> de Luna Chen au marché couvert, les <b>Contrebandiers du Lac</b> d'Anna Vogel au port et le <b>Syndicat de la Riviera</b> de Cédric Dumont dans les vignes." },
  { k: 'Chapitre Villeneuve', t: 'Le Loup du Chablais', ico: '⚓', g: '#081a24,#14485a', img: 'villeneuve',
    p: "Au bout du lac, Villeneuve étouffe sous la coupe de <b>Dario Ferraz, « le Loup »</b>, et de ses <b>Loups du Chablais</b>. Sa nièce Nina rackette la Grand-Rue, le <b>Vigneron</b> tient les vignes sous les falaises et le <b>Capitaine</b> fait passer ses armes par le port. Avec Tiago Da Silva, Bujar Krasniqi et une poignée de fidèles, tu fondes ton propre gang : le <b>Clan du Bout-du-Lac</b>." },
  { k: 'Chapitre Vevey', t: 'La Grand-Place et le Chapelier', ico: '🍇', g: '#1a1408,#5a4a14', img: 'vevey',
    p: "À Vevey, la Grand-Place accueille le plus beau marché du Léman, sous le Château de l'Aile. Margaux et la <b>Confrérie du Raisin d'Or</b> y vendent leur vin depuis deux siècles. Mais le <b>Boucher</b> et son Clan rackettent les étals, le <b>Roi des Rats</b> vole les caves de Saint-Martin, et les <b>Chapeliers du Quai</b> n'hésitent plus à enlever des enfants pour faire plier la ville." },
  { k: 'La Bataille du Léman', t: 'Tes choix écrivent la fin', ico: '⚔️', g: '#200808,#5a1414', img: 'bataille',
    p: "Quand Montreux et Villeneuve seront tombées (et Vevey, si tu veux en finir avec le Chapelier), le Comte Noir réunira tous les gangs en une <b>Coalition</b>. La guerre finira à bord du vapeur <b>« L'Étoile du Léman »</b>, entre Montreux et Ouchy. Ceux que tu auras épargnés (Luna, Cédric, Anna) se battront peut-être à tes côtés. <b>Trois fins</b> t'attendent : la Paix du Léman, le Nouveau Don ou le Règne de fer." },
];

// ------------------------------------------------------------------ les villes
const CITIES = {
  lausanne: { name: 'Lausanne', tag: 'Le retour · la ville des six familles', ico: '🏙️', g: '#2a1a08,#7a5418',
    desc: "Le centre-ville réel, du Flon à la Cathédrale : la Riponne et son palais, la Place Saint-François, les escaliers du Marché, le Grand-Pont au-dessus de la vallée du Flon. Le m2 descend à Ouchy, les trains partent de la gare pour la Riviera. La nuit, six familles se disputent chaque quartier et des héros costumés sortent de l'ombre.",
    gangs: Object.values(FACTIONS).map(f => [f.name, f.col, f.turf]),
    play: 'Arriver à Lausanne' },
  montreux: { name: 'Montreux', tag: '1820 · le royaume perdu des Moretti', ico: '🎷', g: '#2a0a34,#7a2a8a',
    desc: "La gare au-dessus de la ville, la Grand-Rue et ses boutiques, le quai fleuri bordé de palmiers, le marché couvert au bord du lac, le débarcadère des vapeurs et les vignes en terrasses au-dessus des toits. La Villa Moretti, le QG de la famille, t'attend derrière la porte dorée près du marché.",
    gangs: [['Triade du Lotus', '#c07af0', 'Marché couvert · Luna Chen'], ['Contrebandiers du Lac', '#4a9aef', 'Port · Anna Vogel'], ['Syndicat de la Riviera', '#f05050', 'Vignes · Cédric Dumont']],
    play: 'Prendre le train pour Montreux' },
  villeneuve: { name: 'Villeneuve', tag: '1844 · le port au bout du lac', ico: '⚓', g: '#08242e,#1a6a7a',
    desc: "La petite gare, le cimetière juste à côté, l'école et le collège, l'épicerie Da Silva sur la Grand-Rue, l'Hôtel de Ville, les deux tours bleues de la Route d'Arvel, les vignes sous les falaises et le port où accoste « L'Étoile du Léman ». Le quartier de Carroz-Derrière et les tours bleues de la Route d'Arvel restent calmes : aucun gang n'y met les pieds.",
    gangs: [['Loups du Chablais', '#e05a4a', 'Gare et route du Chablais · Dario Ferraz « le Loup »'], ['Contrebandiers du Port', '#4a9aef', 'Port · le Capitaine'], ['Cartel de la Grand-Rue', '#c07af0', 'Grand-Rue · Nina Ferraz « la Comptable »'], ['Syndicat des Collines', '#f0a04a', 'Vignes sous les falaises · le Vigneron'], ['Clan du Bout-du-Lac (ton gang)', '#ffd36a', 'Arrière-boutique Da Silva · Tiago, Samir, Léa, Kosta, Bujar']],
    play: 'Prendre le train pour Villeneuve' },
  vevey: { name: 'Vevey', tag: '1800 · la Grand-Place et le Chapelier', ico: '🍇', g: '#2a2008,#8a6a18',
    desc: "La gare au-dessus de la ville, la Grand-Place (l'immense place du marché, parking en semaine), le Château de l'Aile et le débarcadère Vevey-Marché, le quai et sa grande fourchette plantée dans le lac, la Rue du Lac, le Temple Saint-Martin perché au-dessus des vignes et l'embouchure de la Veveyse à l'ouest.",
    gangs: [['Clan de la Grande-Place', '#f07a4a', 'Grand-Place et marché · le Boucher'], ['Rats de la Veveyse', '#8ac04a', 'Embouchure de la Veveyse · le Roi des Rats'], ['Chapeliers du Quai', '#5a8aef', 'Quai et Château de l’Aile · le Chapelier']],
    play: 'Prendre le train pour Vevey' },
};

// ------------------------------------------------------------------ fiches des missions
const BRIEF = {
  // Villeneuve
  v1: "Les hommes de Nina Ferraz rackettent l'épicerie Da Silva. Repousse deux vagues de racketteurs, puis fonde ton gang avec Tiago : le Clan du Bout-du-Lac.",
  v2: "Trouve les 3 pages du carnet entre les tombes en 90 secondes, survis à l'embuscade des Loups, puis rattrape le guetteur qui s'enfuit.",
  v3: "Avec ton clan, reprends les vignes au Syndicat des Collines et fais tomber le Vigneron. Exil ou police : à toi de décider.",
  v4: "Prends la caisse du Syndicat dans les vignes, fonce à la gare en 80 secondes et repousse les Loups qui t'y attendent. 🎮 Mini-jeu : crocheter le cadenas.",
  v5: "Fais sauter le bateau-entrepôt du Capitaine, bats ses Contrebandiers, puis affronte Dario Ferraz « le Loup » sur le ponton. 🎮 Mini-jeu : la barque dans la nuit.",
  vs1: "Des dealers attendent les enfants à la sortie des cours. Tiens la sortie de l'école 35 secondes.",
  vs2: "Course contre la montre : les cageots de l'épicerie doivent arriver à l'Hôtel de Ville en 60 secondes.",
  g1: "Les gangs de Montreux et ce qui reste des Loups attaquent le port. Avec le Clan du Bout-du-Lac et tes alliés, repousse trois vagues.",
  vn1: "Noël : les Contrebandiers ont volé les guirlandes du sapin. Retrouve-les entre la Grand-Rue et le port.",
  vf1: "Festival : le Syndicat veut racketter les musiciens du bal du port. Protège la scène.",
  // Montreux
  m1: "Le Don Luciano accueille Kaito à la gare. Rejoins Jürg au marché et survis à l'embuscade de la Triade.",
  m2: "Tiens le marché couvert 35 secondes contre les lames de la Triade, puis affronte Luna Chen. La laisser partir ou la livrer ?",
  m3: "Ramasse les caisses au débarcadère, repousse deux vagues de Contrebandiers, puis rattrape celui qui file avec la dernière.",
  m4: "Fais sauter le dépôt d'armes du Syndicat dans les vignes, puis bats Cédric Dumont. Le recruter ou l'exiler ? 🎮 Mini-jeu : vendanges éclair.",
  m5: "Nettoie le port, poursuis Anna Vogel jusqu'à son hors-bord et fais-la tomber. Puis accepte ses bateaux ou coule sa flotte.",
  ms1: "Les croissants doivent arriver chauds au débarcadère pour le premier bateau : 60 secondes.",
  ms2: "Des pickpockets volent les touristes entre les palmiers du quai. Attrape-les.",
  ms3: "Max « The Bear », deux mètres et une mâchoire d'acier, loue ses poings sur le port. Mets-le au tapis.",
  g2: "Le Comte Noir a mis le feu au marché couvert. Tiens 40 secondes avec tes alliés, puis fais tomber son Bras droit.",
  g3: "Le Comte s'enfuit sur le vapeur de 21 h. Monte à bord au débarcadère : la bataille finale commence.",
  mn1: "Noël : huit cadeaux sont tombés du traîneau du Père Noël. Retrouve-les avant la Triade.",
  mf1: "Festival du Lac : le Syndicat veut saboter le concert. Protège la scène, puis monte jouer un morceau.",
  ve1: "Le Boucher et le Clan de la Grande-Place rackettent le marché. Repousse deux vagues et fais tomber le Boucher.",
  ve2: "Trouve les 3 caisses de vin volé dans les vignes en 100 secondes, repousse les Rats, puis rattrape le dernier.",
  ve3: "Fais sauter le hangar à barques des Rats, puis bats le Roi des Rats. Indic ou police ?",
  ve4: "Vole le registre au Château de l'Aile, cours à l'Hôtel de Ville en 80 secondes et protège-le 35 secondes. 🎮 Mini-jeu : le coffre du château.",
  ve5: "Trois vagues de Chapeliers sur le quai, puis le Chapelier lui-même. Prison ou exil : Vevey est à toi.",
  vs3: "Un voleur a semé des couverts d'argent le long du quai, près de la fourchette. Ramasse-les en 110 secondes.",
  vs4: "Le chocolat chaud du chocolatier doit arriver au collège en 70 secondes.",
  vs5: "Des pickpockets du Clan travaillent la foule de la Grand-Place. Attrape-les.",
  ven1: "Noël : le Clan a volé les boules du sapin de la Grand-Place. Retrouve-les toutes.",
  vef1: "Fête des vendanges : protège la scène et les musiciens contre les Chapeliers.",
  v2b: "Bujar t'amène Samir et Léa. Tenez la gare 45 secondes contre les Loups du Chablais, puis choisis la règle de ton clan.",
  v4b: "Nina Ferraz incendie la Grand-Rue. Défends les commerçants, poursuis-la, bats ses gardes, puis fais-en ta taupe… ou livre-la.",
  vs6: "Récupère les 6 enveloppes des commerçants de la Grand-Rue en 120 secondes, puis repousse les Loups qui veulent les voler.",
  vs9: "Le collecteur des Chapeliers file sur le quai avec la recette des kiosques. Rattrape-le.",
  vs7: "Glisse une charge sous la berline blindée du Loup devant la gare, éloigne-toi, puis règle son compte à la garde.",
  vs8: "Un mouchard vend les horaires du clan au Capitaine. Rattrape-le sur le port.",
  m3b: "Force la partie de cartes clandestine du Syndicat derrière le Métropollle, prends la mallette et ramène-la au marché en 75 secondes. 🎮 Mini-jeu : la dernière main de cartes.",
  ms4: "Un croupier doit vingt mille francs à la Famille et s'enfuit sur la Grand-Rue. Rattrape-le.",
  ms5: "Fais sauter le hors-bord de la Triade au port, puis tiens tête à leur vengeance.",
  ve3b: "Les Chapeliers ont enlevé Lucien, le fils de Margaux. Force la Rue du Lac, rattrape le ravisseur et libère Lucien. 🎮 Mini-jeu : l'interrogatoire.",
  w3: "À bord de « L'Étoile du Léman » : la proue, le pont, puis le Comte Noir à la poupe. Ton dernier choix décide de la fin.",
};
const PLACE = { epicerie: 'Épicerie Da Silva', cimetiere: 'Cimetière', arvel18: "Route d'Arvel 18", grand_rue: 'Grand-Rue', port: 'Port', college: 'Collège', gare: 'Gare', marche: 'Marché couvert', debarcadere: 'Débarcadère', vignes: 'Vignes', eglise_st_vincent: 'Église Saint-Vincent', scene: 'Scène du festival', quai: 'Quai', st_martin: 'Temple Saint-Martin', veveyse: 'Embouchure de la Veveyse', chateau_aile: "Château de l'Aile", rue_du_lac: 'Rue du Lac', hotel_de_ville: 'Hôtel de Ville', metropole: 'Le Métropollle', fourchette: 'La fourchette du quai', tours_bleues: 'Tours bleues d’Arvel' };
const FETE = { noel: 'Marché de Noël (décembre)', festival: "Festival du Lac (l'été)" };

function rivJournal(id) {
  const s = rivSt(), f = RIV_HOOKS.fete ? RIV_HOOKS.fete() : 'aucune', all = rivQ;
  const title = q => (Object.values(all).flat().find(x => x.id === q) || {}).title || q;
  let list = [...(all[id] || [])]; if (id === 'montreux') list = list.concat(all.vapeur || []);
  return list.map(q => {
    const need = [].concat(q.need || []), miss = need.filter(n => !s.done.includes(n)), done = s.done.includes(q.id);
    let state = done ? 'done' : miss.length ? 'lock' : q.fete && q.fete !== f ? 'fete' : 'open';
    if (q.id === 'w3' && !done) state = s.done.includes('g2') ? 'open' : 'lock';
    const why = state === 'lock' ? 'Après : ' + (q.id === 'w3' ? title('g3') : miss.map(title).join(' + ')) : state === 'fete' ? 'Seulement pendant : ' + FETE[q.fete] : '';
    const where = q.giver ? 'Départ : ' + (PLACE[q.giver] || q.giver) + (q.who ? ' · ' + q.who : '') : 'Départ : à bord du vapeur';
    return { id: q.id, title: q.title, kind: q.war ? 'Guerre' : q.story ? 'Histoire' : q.fete ? 'Fête' : 'Annexe', brief: BRIEF[q.id] || '', where, state, why };
  });
}
function lauJournal() {
  const sv = load(), sup = sv && sv.sup || {}, story = sup.story || { act: 0 }, chron = sup.chron || { done: [] }, side = sv && sv.side || { done: [] }, m = sv && sv.mission || { done: [] };
  const L = [];
  L.push({ title: 'Chapitre 1 · Le retour', kind: 'Histoire', brief: "Aurelio Varenne t'attend à la Riponne. Conduis sa Valmont jusqu'à Madame Orsini, Place Saint-François, puis livre son enveloppe au Notaire, Place de la Cathédrale, en 150 secondes. 🎮 Mini-jeu : le sceau du Notaire.", where: 'Départ : Lausanne-Flon', state: (m.done || []).includes('c1m1') ? 'done' : 'open' });
  const acts = [
    ['Acte I · Le Réveil au Flon', 'Neutralise 3 menaces sous les ponts du Flon et trouve le premier Jeton du Léman.', 'Flon'],
    ['Acte II · Tension à Saint-François', 'Les familles se battent pour les livraisons de nuit : 7 menaces et 2 Jetons autour de Saint-François.', 'Saint-François'],
    ['Acte III · L’Arrivée des Autres Héros', "Trouve l'Aiguille d'Or et Borée du Léman, les autres héros costumés de la ville.", 'Riponne'],
    ['Acte IV · L’Éclipse sur le Léman', 'Le ciel de la Cité s’embrase : 12 menaces, 4 Jetons, et ton verdict sur Lausanne.', 'Cathédrale'],
  ];
  acts.forEach(([t, b, w], i) => L.push({ title: t, kind: 'Saga', brief: b, where: 'Lieu : ' + w, state: story.done || i < story.act ? 'done' : i === story.act ? 'open' : 'lock', why: i > story.act ? 'Après l’acte précédent' : '' }));
  const ch = [['violon', 'Chronique I · Le Violon du Grand-Pont', 'Une mélodie hante le Grand-Pont la nuit. Qui joue, et pour qui ? 🎮 Mini-jeu : la mélodie.'], ['taupe', 'Chronique II · La Taupe de la Garde', 'Quelqu’un renseigne les familles depuis la Garde Lémanique. Démasque la taupe. 🎮 Mini-jeu : le chiffre du Comptable.'], ['foot', 'Chronique III · Les Enfants du Foudre FC', 'Le club de quartier est menacé. Protège les gamins et leur terrain. 🎮 Mini-jeu : les tirs au but.'], ['carnet', 'Chronique IV · Le Carnet de l’Architecte', 'Un carnet mène à l’Architecte de l’Éclipse, puis à l’Acte V « La Dernière Nuit ». 🎮 Mini-jeu : le relais.']];
  ch.forEach(([id, t, b], i) => { const d = (chron.done || []).includes(id); L.push({ title: t, kind: 'Chronique', brief: b, where: 'Départ : un « ! » violet en ville', state: d ? 'done' : (chron.done || []).length >= i ? 'open' : 'lock', why: (chron.done || []).length < i ? 'Après la chronique précédente' : '' }); });
  L.push({ title: 'La Descente des Dossiers', kind: 'Annexe', brief: 'Des dossiers compromettants dévalent du Pont Bessières au Flon. Récupère-les avant les familles.', where: 'Départ : Pont Bessières', state: (side.done || []).includes('SQ_01_DESCENTE_DOSSIERS') ? 'done' : 'open' });
  return L;
}

// ------------------------------------------------------------------ interface
const CSS = `
#story{position:fixed;inset:0;z-index:40;background:#05070a;color:var(--white);display:flex;flex-direction:column;font-family:system-ui,sans-serif;padding:calc(8px + env(safe-area-inset-top)) calc(12px + env(safe-area-inset-right)) calc(8px + env(safe-area-inset-bottom)) calc(12px + env(safe-area-inset-left))}
#story.hidden{display:none}
#story .sm-h{display:flex;align-items:center;gap:10px;flex:none;min-height:34px}
#story .sm-h b{font-family:var(--serif);color:var(--gold);letter-spacing:.14em;font-size:15px;flex:1}
#story .sm-h button,#story .sm-f button{font:inherit;font-weight:700;font-size:13px;color:var(--white);background:#14181fcc;border:1px solid var(--line);border-radius:10px;padding:8px 12px;cursor:pointer;min-height:36px}
#story .sm-f button.go{background:linear-gradient(180deg,#e7c47a,#b98d3c);color:#1a1206;border-color:#f1d9a0}
#story .sm-b{flex:1;min-height:0;overflow:hidden;display:flex}
#story .sm-f{display:flex;gap:8px;justify-content:flex-end;align-items:center;flex:none;padding-top:6px}
#story .sm-f .dots{flex:1;display:flex;gap:5px}#story .sm-f .dots i{width:8px;height:8px;border-radius:50%;background:#ffffff33}#story .sm-f .dots i.on{background:var(--gold)}
.sm-slide{flex:1;display:flex;gap:18px;align-items:center;border-radius:14px;padding:14px 22px;background:linear-gradient(135deg,var(--g));overflow:auto;animation:smIn .45s ease both}
.sm-slide .ic{font-size:64px;flex:none;filter:drop-shadow(0 6px 18px #000)}
.sm-slide.pic{background:linear-gradient(90deg,#05070af2 0%,#05070acc 42%,#05070a33 75%,transparent),var(--img) center/cover no-repeat,linear-gradient(135deg,var(--g));align-items:flex-end}.sm-slide.pic .ic{display:none}.sm-slide.pic .tx{max-width:62%;text-shadow:0 2px 8px #000}.sm-slide .cap{position:absolute;right:16px;bottom:10px;font-size:10px;font-style:normal;color:#ffffffaa;letter-spacing:.1em;text-transform:uppercase}.sm-slide{position:relative}
@media (max-height:420px){.sm-slide.pic p{font-size:12.5px;line-height:1.36}.sm-slide.pic h2{font-size:20px;margin:2px 0 4px}.sm-slide.pic .tx{max-width:70%}}
.sm-slide small{display:block;color:var(--gold2);letter-spacing:.22em;text-transform:uppercase;font-size:11px;font-weight:700}
.sm-slide h2{font-family:var(--serif);color:var(--gold);margin:4px 0 8px;font-size:clamp(20px,3.6vw,34px);letter-spacing:.04em}
.sm-slide p{margin:0;font-size:clamp(13px,1.9vw,17px);line-height:1.45;color:#f4f1eaee;max-width:820px}.sm-slide p b{color:var(--gold2)}
@keyframes smIn{from{opacity:0;transform:translateX(24px)}to{opacity:1;transform:none}}
.sm-cities{flex:1;display:grid;grid-template-columns:repeat(4,1fr);gap:10px;overflow:auto}
.sm-city{text-align:left;font:inherit;color:inherit;border:1px solid var(--line);border-radius:14px;padding:10px 12px;background:linear-gradient(180deg,#05070a55,#05070af0 62%),var(--img) center/cover no-repeat,linear-gradient(160deg,var(--g));cursor:pointer;display:flex;flex-direction:column;gap:4px;min-height:0}
.sm-city .ci{font-size:30px;line-height:1}.sm-city b{font-family:var(--serif);font-size:20px;color:var(--gold);letter-spacing:.06em}
.sm-city em{font-style:normal;font-size:11px;color:var(--gold2);letter-spacing:.06em}.sm-city span{font-size:11.5px;line-height:1.35;color:#f4f1eacc;display:-webkit-box;-webkit-line-clamp:4;-webkit-box-orient:vertical;overflow:hidden}
.sm-bar{height:6px;border-radius:3px;background:#ffffff22;overflow:hidden;margin-top:auto}.sm-bar i{display:block;height:100%;background:linear-gradient(90deg,var(--gold),var(--gold2))}
.sm-city small{font-size:11px;color:var(--muted)}
.sm-city:active{transform:scale(.98)}
.sm-two{flex:1;display:grid;grid-template-columns:1.05fr 1fr;gap:12px;min-height:0}
.sm-col{overflow-y:auto;min-height:0;padding-right:4px}
.sm-col h3{font-family:var(--serif);color:var(--gold);font-size:13px;letter-spacing:.14em;margin:8px 0 5px;text-transform:uppercase}
.sm-col p.d{margin:0 0 6px;font-size:12.5px;line-height:1.4;color:#f4f1eadd}
.sm-gang{display:flex;flex-wrap:wrap;gap:5px}.sm-gang span{font-size:11px;border:1px solid;border-radius:8px;padding:2px 7px;background:#0008}
.sm-ros{display:flex;gap:7px;overflow-x:auto;padding-bottom:4px}
.sm-ch{flex:none;width:132px;text-align:left;font:inherit;color:inherit;background:#12161ccc;border:1px solid var(--line);border-radius:11px;padding:7px 8px;cursor:pointer}
.sm-ch.on{border-color:var(--gold);background:#3a2c12;box-shadow:0 0 0 2px #d9b46a55}
.sm-ch b{display:block;font-size:13px;color:var(--gold2)}.sm-ch i{display:block;font-style:normal;font-size:10.5px;color:var(--muted)}
.sm-ch span{display:-webkit-box;-webkit-line-clamp:3;-webkit-box-orient:vertical;overflow:hidden;font-size:10.5px;line-height:1.3;margin-top:3px;color:#f4f1eabb}
.sm-pk{font-size:11.5px;color:var(--gold2);margin-top:5px;line-height:1.35}
.sm-q{border-left:3px solid #ffffff33;padding:5px 8px;margin-bottom:6px;background:#0f1318;border-radius:0 8px 8px 0}
.sm-q.done{border-color:#7fd08a}.sm-q.open{border-color:var(--gold)}.sm-q.lock,.sm-q.fete{opacity:.62}
.sm-q b{font-size:12.5px}.sm-q em{font-style:normal;font-size:10px;letter-spacing:.08em;text-transform:uppercase;color:var(--muted);margin-left:6px}
.sm-q p{margin:2px 0 0;font-size:11.5px;line-height:1.35;color:#f4f1eacc}.sm-q small{display:block;font-size:10.5px;color:var(--muted);margin-top:2px}
.sm-q .st{float:right;font-size:11px;font-weight:700}.sm-q.done .st{color:#7fd08a}.sm-q.open .st{color:var(--gold)}
#btn-story{background:linear-gradient(180deg,#e7c47a,#b98d3c);color:#1a1206;border-color:#f1d9a0;letter-spacing:.14em;font-weight:800}
@media (max-height:420px){.sm-slide .ic{font-size:44px}.sm-slide{padding:10px 16px}.sm-city span{-webkit-line-clamp:3}.sm-city b{font-size:17px}}
@media (max-width:560px){.sm-cities{grid-template-columns:1fr}.sm-two{grid-template-columns:1fr;overflow:auto}.sm-col{overflow:visible}.sm-slide .ic{display:none}}
`;

function build() {
  const st = document.createElement('style'); st.textContent = CSS; document.head.appendChild(st);
  ov = document.createElement('div'); ov.id = 'story'; ov.className = 'hidden'; document.body.appendChild(ov);
  const menu = document.querySelector('#title .menu');
  if (menu && !$('btn-story')) { const b = document.createElement('button'); b.className = 'btn'; b.id = 'btn-story'; b.type = 'button'; b.textContent = 'MODE HISTOIRE'; menu.prepend(b); b.onclick = () => open(); }
}
function seenIntro() { try { return localStorage.getItem('lzs-story-intro') === '1'; } catch (e) { return false; } }
export function open(page) {
  if (!page && window.__HUB) { window.__HUB.open(); return; } // v50 : le menu principal défilant remplace « Choisis ta ville »
  if (!ov) return; ov.classList.remove('hidden');
  if (page === 'cities' || (!page && seenIntro())) showCities(); else { slide = 0; showSlide(); }
}
function close() { ov.classList.add('hidden'); }
function toHub() { if (window.__HUB) { close(); window.__HUB.open(); } else showCities(); }
function head(title, back) {
  return `<div class="sm-h">${back ? `<button type="button" data-a="${back}">‹ Retour</button>` : ''}<b>${title}</b><button type="button" data-a="x">✕</button></div>`;
}
function wire() {
  ov.querySelectorAll('[data-a]').forEach(b => b.onclick = () => {
    const a = b.dataset.a;
    if (a === 'x') { close(); if (S.state === 'title' && window.__HUB) window.__HUB.open(); return; }
    if (a === 'hub') return toHub();
    if (a === 'intro') { slide = 0; return showSlide(); }
    if (a === 'cities') return showCities();
    if (a === 'next') { if (slide < SLIDES.length - 1) { slide++; return showSlide(); } try { localStorage.setItem('lzs-story-intro', '1'); } catch (e) {} return toHub(); }
    if (a === 'prev') { slide = Math.max(0, slide - 1); return showSlide(); }
    if (a === 'skip') { try { localStorage.setItem('lzs-story-intro', '1'); } catch (e) {} return toHub(); }
    if (a === 'play') return play(city, false);
    if (a === 'restart') return play(city, true);
  });
}
function showSlide() {
  const s = SLIDES[slide];
  ov.innerHTML = head('MODE HISTOIRE · L’intrigue') + `<div class="sm-b"><div class="sm-slide${s.img ? ' pic' : ''}" style="--g:${s.g}${s.img ? `;--img:url(img/intro-${s.img}.jpg)` : ''}"><div class="ic">${s.ico}</div><div class="tx"><small>${s.k}</small><h2>${s.t}</h2><p>${s.p}</p>${s.img ? '<em class="cap">Vue du jeu</em>' : ''}</div></div></div>
  <div class="sm-f"><div class="dots">${SLIDES.map((_, i) => `<i class="${i === slide ? 'on' : ''}"></i>`).join('')}</div><button type="button" data-a="skip">Passer l’intro</button>${slide ? '<button type="button" data-a="prev">‹</button>' : ''}<button type="button" class="go" data-a="next">${slide < SLIDES.length - 1 ? 'Suite ›' : (window.__HUB ? 'Commencer ›' : 'Choisir ma ville ›')}</button></div>`;
  wire();
}
function progress(id) {
  const J = id === 'lausanne' ? lauJournal() : rivJournal(id).filter(q => q.state !== 'fete' || q.state === 'done');
  return [J.filter(q => q.state === 'done').length, J.length];
}
function showCities() {
  city = null;
  const cards = ['montreux', 'villeneuve', 'vevey', 'lausanne'].map(id => [id, CITIES[id]]).map(([id, c]) => { const [d, n] = progress(id); return `<button type="button" class="sm-city" data-c="${id}" style="--g:${c.g};--img:url(img/intro-${id}.jpg)"><span class="ci">${c.ico}</span><b>${c.name}</b><em>${c.tag}</em><span>${c.desc}</span><div class="sm-bar"><i style="width:${n ? Math.round(d / n * 100) : 0}%"></i></div><small>${d} / ${n} missions · ${KAITO.name}</small></button>`; }).join('');
  ov.innerHTML = head('MODE HISTOIRE · Chapitres', window.__HUB ? 'hub' : '') + `<div class="sm-b"><div class="sm-cities">${cards}</div></div><div class="sm-f"><div class="dots"></div><button type="button" data-a="intro">Revoir l’intro</button></div>`;
  ov.querySelectorAll('[data-c]').forEach(b => b.onclick = () => showCity(b.dataset.c));
  wire();
}
const ST = { done: '✓ Terminée', open: '▶ Disponible', lock: '🔒 Verrouillée', fete: '🎉 Fête' };
function showCity(id) {
  city = id; const c = CITIES[id], me = KAITO;
  const J = id === 'lausanne' ? lauJournal() : rivJournal(id);
  const save = load();
  const left = `<h3 style="margin-top:2px">Ton personnage</h3><div class="sm-pk"><b>Kaito</b> · Le même héros dans toutes les villes</div>
    <h3>La ville</h3><p class="d">${c.desc}</p><h3>Les gangs</h3><div class="sm-gang">${c.gangs.map(([n, col, t]) => `<span style="border-color:${col};color:${col}">${n} · ${t}</span>`).join('')}</div>`;
  const right = `<h3>Missions</h3>${J.map(q => `<div class="sm-q ${q.state}"><span class="st">${ST[q.state]}</span><b>${heroName(q.title)}</b><em>${q.kind}</em><p>${heroName(q.brief)}</p><small>${q.why || q.where}</small></div>`).join('')}`;
  const restart = id === 'lausanne' && save ? '<button type="button" data-a="restart">Nouvelle partie</button>' : '';
  const playTxt = id === 'lausanne' ? (save ? 'Continuer avec ' + me.name : 'Créer ' + me.name + ' et arriver à Lausanne') : (save || S.state === 'play' ? 'Jouer ' + me.name + ' à ' + c.name : 'Commencer à ' + c.name + ' avec ' + me.name);
  ov.innerHTML = head(c.ico + ' ' + c.name.toUpperCase() + ' · ' + c.tag, 'cities') + `<div class="sm-b"><div class="sm-two"><div class="sm-col">${left}</div><div class="sm-col">${right}</div></div></div><div class="sm-f"><div class="dots"></div>${restart}<button type="button" class="go" data-a="play">${playTxt} ›</button></div>`;
  wire();
}

// ------------------------------------------------------------------ lancer la partie
function play(id, fresh) {
  close();
  const inGame = S.state === 'play' || S.state === 'cine';
  if (id === 'lausanne') {
    if (inGame && !fresh) { if (trCur()) leave(); return; }
    $('title').classList.add('hidden');
    if (load() && !fresh) { $('btn-continue').click(); return; }
    $('btn-new').click(); // allure et camp de Kaito
    return;
  }
  pending = id;
  if (inGame) return;
  if (load()) { $('btn-continue').click(); return; }
  // pas encore de partie : on crée le personnage de Lausanne sans passer par l'éditeur ni le prologue de Lausanne
  $('btn-new').click(); $('btn-edgo').click();
  try { const sp = supState(); sp.introSeen = sp.intro28 = true; } catch (e) {}
}
function tick() {
  if (!pending) return;
  if (S.state !== 'play' || document.body.classList.contains('prologue') || (A.dialogOpen && A.dialogOpen())) return;
  const id = pending; pending = null;
  // v50 : on part en train (vue du trajet le long du Léman) quand c'est possible, sinon on arrive directement
  const T = TRAINS_DBG, sc0 = T && T.SC && T.SC[id];
  if (T && T.depart && sc0 && !(T.cur && T.cur.id === id) && S.money >= (sc0.price || 0)) { setTimeout(() => { T.depart(id); A.toast && A.toast('🚆 ' + CITIES[id].name + ' · ' + KAITO.name); }, 400); return; }
  setTimeout(() => goTo(id).then(sc => { if (sc && A.toast) A.toast(CITIES[id].ico + ' ' + CITIES[id].name + ' · ' + KAITO.name); }), 400);
}

export function initStoryMode(api) {
  A = api;
  build(); setInterval(tick, 300);
  try { initMiniJeux(api); } catch (e) { console.warn('mini-jeux', e); }
  // v39 : à l'ouverture de l'application, le Mode Histoire s'ouvre tout seul (intro, puis choix de la ville)
  let auto = false; try { auto = !!load() || localStorage.getItem('lzs-story-noauto') === '1'; } catch (e) {} const iv = setInterval(() => { if (auto) return clearInterval(iv); if (S.state === 'title' && !$('title').classList.contains('hidden')) { auto = true; clearInterval(iv); setTimeout(() => { if (S.state === 'title') open(); }, 900); } }, 250);
  window.STORY_DBG = { open, showCity, rivJournal, lauJournal, play, get pending() { return pending; } };
}
