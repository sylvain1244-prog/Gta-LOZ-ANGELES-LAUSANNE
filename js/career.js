// Carrière, défis et découverte des lieux (idées reprises de la V3 Android, posées sur les vrais lieux de la zone pilote).
import { W, inPlay } from './world.js';
import { S, addMoney } from './game.js';
import { PL } from './mission.js';

// lieux à découvrir : places de la mission, rues et escaliers réels (swissTLM3D), ponts
const ROADS = [
  ['Place de la Palud', 'Hôtel de Ville et fontaine de la Justice'],
  ['Escaliers du Marché', 'Escaliers couverts en bois qui montent vers la Cathédrale'],
  ['Rue du Rôtillon', 'Vieux quartier au fond de la vallée du Flon'],
  ['Rue de Bourg', 'Rue commerçante de la vieille ville'],
  ['Place Pépinet', 'Petite place au-dessus du Flon'],
  ['Place de l\'Europe', 'Cœur du Flon, gare du métro'],
  ['Place Bel-Air', 'Au pied de la tour Bel-Air'],
  ['Esplanade Montbenon', 'Terrasse panoramique sur le Léman, Palais de justice et Casino'],
  ['Place Chauderon', 'Grand carrefour à l’entrée ouest du centre'],
  ['Voie du Chariot', 'Rue du Flon au pied du Pont Chauderon'],
  // V14 : Gare, Sous-Gare, Ouchy, Sévelin, Malley
  ['Place de la Gare', 'Gare CFF de 1916, marquises vertes et départ du M2'],
  ['Boulevard de Grancy', 'Boulevard bourgeois de Sous-Gare, cafés et platanes'],
  ['Chemin des Délices', 'Pente raide entre la Gare et le lac'],
  ['Place de la Navigation', 'Port d’Ouchy, bateaux à aubes et palaces Belle Époque'],
  ["Quai d'Ouchy", 'Promenade au bord du Léman, face aux Alpes'],
  ['Quai de Belgique', 'Quai fleuri vers la tour d’Ouchy'],
  ['Avenue de Rhodanie', 'Grand axe le long du lac, vers Vidy'],
  ['Rue de Sébeillon', 'Halles et dépôts ferroviaires de Sébeillon'],
  ['Avenue de Sévelin', 'Anciennes usines devenues ateliers et salles'],
  ['Avenue de Morges', 'Grand axe vers l’ouest, garages et kebabs'],
  ['Avenue de Malley', 'Friches industrielles et nouveaux quartiers de Malley'],
];
export const SITES = [];
export const MILESTONES = [
  { id: 'explorer', key: 'dist', goal: 1000, reward: 150, name: 'Marcheur : 1 km à pied ou en voiture' },
  { id: 'driver', key: 'driven', goal: 2000, reward: 250, name: 'Pilote : 2 km au volant' },
  { id: 'veteran', key: 'dist', goal: 5000, reward: 500, name: 'Enfant de la ville : 5 km parcourus' },
  { id: 'guide', key: 'found', goal: 0, reward: 1000, name: 'Guide : découvre tous les lieux' },
];
let A = null, lx = null, lz = null;
export function careerState() {
  if (!S.career) S.career = { dist: 0, driven: 0, found: [], ms: [], repairs: 0 };
  return S.career;
}
export function initCareer(api) {
  A = api;
  for (const k in PL) SITES.push({ id: k, name: PL[k].name, desc: '', x: PL[k].x, z: PL[k].z });
  SITES.find(s => s.id === 'cath') && (SITES.find(s => s.id === 'cath').desc = 'Cathédrale gothique sur la colline de la Cité');
  SITES.find(s => s.id === 'riponne') && (SITES.find(s => s.id === 'riponne').desc = 'Grande place devant le Palais de Rumine');
  SITES.find(s => s.id === 'stf') && (SITES.find(s => s.id === 'stf').desc = 'Église Saint-François et quartier des banques');
  SITES.find(s => s.id === 'flon') && (SITES.find(s => s.id === 'flon').desc = 'Ancienne vallée comblée devenue quartier des sorties');
  for (const [n, desc] of ROADS) {
    const P = []; for (const r of W.roads) if (r.n === n) for (const p of r.p) if (inPlay(p[0], p[1])) P.push(p);
    if (P.length) { const m = P[P.length >> 1]; SITES.push({ id: n, name: n, desc, x: m[0], z: m[1] }); }
  }
  for (const b of W.bridges) { const x = (b.A[0] + b.B[0]) / 2, z = (b.A[1] + b.B[1]) / 2; if (inPlay(x, z)) SITES.push({ id: b.name, name: b.name, desc: 'Pont au-dessus de la vallée du Flon', x, z }); }
  setGuideGoal();
}
function setGuideGoal() { const g = MILESTONES.find(m => m.id === 'guide'); g.goal = SITES.length; }
export function careerTick(dt) {
  if (!A) return; const C = careerState(), pl = A.pl;
  if (lx !== null) { const d = Math.hypot(pl.x - lx, pl.z - lz); if (d < 5) { C.dist += d; if (pl.car) C.driven += d; } }
  lx = pl.x; lz = pl.z;
  for (const s of SITES) if (!C.found.includes(s.id) && Math.hypot(pl.x - s.x, pl.z - s.z) < 18) {
    C.found.push(s.id); addMoney(100, 'Découverte : ' + s.name); A.toast('Lieu découvert : ' + s.name + ' · +100 CHF');
  }
  for (const m of MILESTONES) if (!C.ms.includes(m.id) && (m.key === 'found' ? C.found.length : C[m.key]) >= m.goal) {
    C.ms.push(m.id); addMoney(m.reward, 'Défi : ' + m.name); A.toast('Défi accompli : ' + m.name.split(' :')[0] + ' · +' + m.reward + ' CHF');
  }
}
export const repairCost = c => Math.ceil((c?.damage || 0) * 5);
