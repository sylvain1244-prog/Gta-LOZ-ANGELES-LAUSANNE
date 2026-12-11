// Contenu narratif fourni par Toledo : quêtes annexes (format questId / dialogues / rewards) et répliques d'ambiance (barks).
// Les clés de faction et de compétence du format JSON sont traduites vers celles du moteur par FACTION_KEY / SKILL_KEY.
export const FACTION_KEY = { BLACK_LEMAN: 'bl', NIGHT_CROWN: 'nc', IRON_WOLVES: 'iw', VELVET_SYNDICATE: 'vs', NORTH_GHOSTS: 'ng', HELVETIC_SHADOW: 'hs' };
export const SKILL_KEY = { NEGOTIATION: 'negociation', DRIVING: 'conduite', CHARISMA: 'charisme', STAMINA: 'endurance' };
// animations du format JSON -> poses du moteur
export const ANIM_KEY = { TALK_CAUTIOUS: 'talk_cautious', POINT_DOWNHILL: 'point_down', HAND_OVER_ITEM: 'hand_over' };

export const QUESTS = {
  SQ_01_DESCENTE_DOSSIERS: {
    questId: 'SQ_01_DESCENTE_DOSSIERS',
    title: 'La Descente des Dossiers',
    district: 'BESSIERES_BRIDGE',
    giver: { id: 'NPC_MAITRE_VAUCHER', name: 'Maître Vaucher', faction: 'BLACK_LEMAN' },
    prereq: { minRank: 1 }, // Associé ou supérieur
    dialogues: {
      intro: [
        { speaker: 'Maître Vaucher', text: "Ah, te voilà. Ne reste pas sous le lampadaire, le vent porte les voix jusqu'en bas.", animation: 'TALK_CAUTIOUS' },
        { speaker: 'Maître Vaucher', text: "Un coursier des North Ghosts vient de me doubler avec une mallette contenant les actes de propriété des entrepôts du port.", animation: 'TALK_CAUTIOUS' },
        { speaker: 'Maître Vaucher', text: "Il descend vers le Flon à scooter pour éviter les bouchons. Intercepte-le avant qu'il n'atteigne leur planque, et je m'assurerai que les portes du Black Leman s'ouvrent pour toi.", animation: 'POINT_DOWNHILL' },
      ],
      playerChoices: [
        { id: 'CHOICE_ACCEPT', label: "Considérez que c'est fait.", action: 'START_QUEST' },
        { id: 'CHOICE_NEGOTIATE', label: 'Ce genre de course coûte plus cher sous la pluie.', skillCheck: { skill: 'NEGOTIATION', minLevel: 2 }, bonusReward: 1000, action: 'START_QUEST' },
      ],
      outro: [
        { speaker: 'Maître Vaucher', text: "Impeccable. Pas une éraflure sur le cuir. Tiens, voilà ta part en francs suisses.", animation: 'HAND_OVER_ITEM' },
        { speaker: 'Maître Vaucher', text: "On dirait que tu sais gérer les pentes de Lausanne.", animation: 'TALK_CAUTIOUS' },
      ],
    },
    objectives: {
      car: 'Monte dans un véhicule rapide près du Pont Bessières',
      chase: 'Intercepte le coursier des North Ghosts avant sa planque du Flon',
      grab: 'Récupère la mallette',
      lose: 'Sème la recherche de niveau 2 (reste loin des patrouilles)',
      deliver: 'Livre la mallette au café privé du Flon',
    },
    chaseTime: 150, // 02:30
    rewards: { currency: 3500, reputation: { BLACK_LEMAN: 15, NORTH_GHOSTS: -10 }, skillXp: { DRIVING: 100 } },
  },
  // quêtes 02 et 03 : données conservées, jouables quand leurs quartiers et systèmes existeront
  SQ_02_BROUILLARD_LEMAN: {
    questId: 'SQ_02_BROUILLARD_LEMAN', title: 'Brouillard sur le Léman', district: 'OUCHY_BAY',
    giver: { id: 'NPC_CAPITAINE_MOREAU', name: 'Capitaine Moreau', faction: 'VELVET_SYNDICATE' },
    locked: 'Demande le quartier d’Ouchy, les bateaux et le radar du smartphone (pas encore construits).',
    rewards: { choiceA: { currency: 6000, reputation: { VELVET_SYNDICATE: 20 } }, choiceB: { currency: 10000, reputation: { VELVET_SYNDICATE: -15 } } },
  },
  SQ_03_OMBRES_SAUVABELIN: {
    questId: 'SQ_03_OMBRES_SAUVABELIN', title: 'Les Ombres de Sauvabelin', district: 'SAUVABELIN_FOREST',
    giver: { id: 'NPC_HORLOGER', name: 'L’Horloger', faction: 'HELVETIC_SHADOW' }, prereq: { minRank: 4 },
    locked: 'Demande la forêt de Sauvabelin, le smartphone (SMS, lampe) et la discrétion/combat (pas encore construits).',
    rewards: { currency: 8500, reputation: { HELVETIC_SHADOW: 25 }, unlock: 'Costume Nocturne' },
  },
};

// répliques d'ambiance : when = conditions évaluées par barks.js
export const BARKS = [
  { id: 'm2', who: ['passant', 'employe'], when: { hours: [6, 10] }, text: "Si je rate encore le M2 à la Gare, mon chef va me faire pointer jusqu'à minuit." },
  { id: 'pente', who: ['passant', 'employe', 'touriste'], when: { near: 'bessieres' }, text: "Ceux qui ont dessiné cette ville détestaient nos mollets, c'est pas possible autrement." },
  { id: 'pluie', who: ['passant', 'employe', 'commercant'], when: { weather: ['pluie', 'brouillard', 'orage'] }, text: "Super, le brouillard qui remonte du lac... Encore une journée à sécher mes chaussures sur le radiateur." },
  { id: 'rang_bas', who: ['passant', 'employe', 'touriste'], when: { rankMax: 1 }, text: 'Pardon, laissez passer, j’ai un rendez-vous.' },
  { id: 'rang_haut', who: ['passant', 'employe', 'touriste', 'commercant'], when: { rankMin: 8 }, text: 'Oh... pardonnez-moi, Monsieur. Passez, je vous en prie.', prio: 3 },
  { id: 'alpes', who: ['touriste'], when: {}, text: "Regarde les Alpes de l'autre côté de l'eau... On dirait une carte postale, mais en plus cher." },
  { id: 'clubs', who: ['touriste', 'passant'], when: { night: true, near: 'flon' }, text: 'Paraît que les clubs du Flon ne ferment jamais vraiment pour ceux qui ont la bonne carte de membre.' },
  { id: 'chassis', who: ['touriste', 'passant', 'employe'], when: { luxuryCar: true }, text: "Regarde-moi ce châssis... C'est un modèle importé, tu ne vois pas ça à Zurich.", prio: 2 },
  { id: 'barman', who: ['commercant'], when: { night: true, near: 'flon' }, text: 'Tu veux un verre ou tu cherches quelqu’un ? Parce que ce soir, les deux coûtent cher.', prio: 2 },
  { id: 'bl', who: ['f_bl'], when: {}, text: "Tout s'achète dans cette ville, même le silence du Conseil. Surveille tes fréquentations." },
  { id: 'nc', who: ['f_nc'], when: {}, text: "Le Flon nous appartient dès que le soleil passe derrière le Jura. Dégage si t'es pas invité." },
  // mode Super : réactions des Lausannois face à un type en cape
  { id: 'sup_permis', who: ['passant', 'employe', 'commercant'], when: { sup: true }, prio: 2, text: "Eh, le monsieur en cape ! Vous avez un permis de vol de la Municipalité, au moins ?" },
  { id: 'sup_m2', who: ['passant', 'employe', 'touriste'], when: { sup: true }, prio: 2, text: "Encore un qui se croit à Metropolis. Ici c'est Lausanne : on vole pas, on prend le M2." },
  { id: 'sup_bise', who: ['passant', 'touriste', 'commercant'], when: { sup: true }, prio: 2, text: "Avec cette cape, il va attraper la crève. La bise est mauvaise ce soir." },
  { id: 'sup_vitrine', who: ['commercant'], when: { sup: true }, prio: 2, text: "Si vous cassez une vitrine au Flon, c'est vous qui payez, hein. Pouvoirs ou pas." },
  { id: 'sup_heros', who: ['passant', 'employe', 'touriste'], when: { align: 'hero' }, prio: 2, text: "Merci pour hier soir, m'sieur le héros. Mais évitez d'atterrir sur mes géraniums." },
  { id: 'sup_selfie', who: ['touriste'], when: { align: 'hero' }, prio: 2, text: "Un selfie devant la Cathédrale ? Ma cousine de Zurich ne va jamais me croire !" },
  { id: 'sup_vilain', who: ['passant', 'employe', 'touriste', 'commercant'], when: { align: 'villain' }, prio: 2, text: "C'est lui ! Celui qui a gelé le bus 8 à la Riponne... Ne le regardez pas dans les yeux." },
  { id: 'sup_vilain2', who: ['f_bl', 'f_nc'], when: { align: 'villain' }, prio: 2, text: "Le patron dit qu'un gars avec des yeux laser, ça se respecte. Ou ça s'achète." },
  { id: 'sup_heros2', who: ['f_bl', 'f_nc'], when: { align: 'hero' }, prio: 2, text: "Le justicier volant... Si tu touches à nos affaires, on saura où t'atterris." },
  // gardées pour leurs quartiers (hors zone pilote) : Ouchy, Blécherette, Chailly
  { id: 'concierge', who: ['concierge'], when: { district: 'OUCHY_BAY' }, text: 'Ici, la discrétion est facturée en francs suisses, et personne ne demande de reçu.' },
  { id: 'iw', who: ['f_iw'], when: { district: 'BLECHERETTE' }, text: "Ici on fait tourner les moteurs, pas les langues. T'as rien à faire près des hangars." },
  { id: 'vs', who: ['f_vs'], when: { district: 'CHAILLY' }, text: 'La vulgarité est la seule faute impardonnable. Rentre chez toi avant de tacher le marbre.' },
];
