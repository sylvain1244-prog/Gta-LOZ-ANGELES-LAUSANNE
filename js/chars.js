// Personnages jouables repris de « Loz'Angeles city » : histoire, bonus de jeu et véhicule signature.
import { S } from './game.js';

export const CHARS = [
  { id: 'alanovic', name: 'Alanovic', age: 32, origin: 'Albanais', tag: 'Sorti de la guerre',
    bio: "La guerre est finie depuis peu. Lui, pas tout à fait. Il garde ses réflexes de soldat et parle peu.",
    perk: 'Vétéran : encaisse 30 % de coups en plus, tir 30 % plus fort', sig: 'p_alanovic',
    look: { skin: 2, hair: 3, hairCol: 1, beard: 1, build: 2 }, tough: 1 / 1.3, dmg: 1.3 },
  { id: 'giuseppe', name: 'Giuseppe', age: 28, origin: 'Italien', tag: 'Sans passé',
    bio: "Personne ne sait d'où il sort, et ça l'arrange. Il parle vite, sourit beaucoup et n'oublie aucun visage.",
    perk: 'Beau parleur : achats 20 % moins chers, revenus des affaires +15 %', sig: 'p_giuseppe',
    look: { skin: 1, hair: 1, hairCol: 0, beard: 0, build: 1 }, discount: .8, income: 1.15 },
  { id: 'nicolas', name: 'Nicolas', age: 30, origin: 'Suisse (Vaud)', tag: 'Sans passé',
    bio: "Un gars du coin, inscrit nulle part, connu de personne. Il connaît chaque escalier entre le Flon et la Cité.",
    perk: 'Enfant du pays : véhicules 15 % plus rapides, la Garde Lémanique le perd plus vite', sig: 'p_nicolas',
    look: { skin: 0, hair: 0, hairCol: 2, beard: 0, build: 1 }, carMul: 1.15, heat: 1 / .7 },
  { id: 'pedro', name: 'Pedro', age: 35, origin: 'Espagnol', tag: "A fui l'Amérique du Sud",
    bio: "Il a quitté l'autre côté de l'Atlantique en laissant des dettes et des ennemis. Il connaît le prix des choses.",
    perk: 'Réseau : récompenses de missions, quêtes et boulots +25 %', sig: 'p_pedro',
    look: { skin: 3, hair: 1, hairCol: 0, beard: 2, build: 1 }, reward: 1.25 },
];
export const charOf = () => CHARS.find(c => c.id === S.ch) || CHARS[0];
export const perk = (k, d = 1) => charOf()[k] ?? d;
export const cost = v => Math.round(v * perk('discount'));
export const rewardMul = () => perk('reward');
