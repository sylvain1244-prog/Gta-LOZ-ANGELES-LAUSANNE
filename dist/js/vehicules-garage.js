// v63-v64 (13 déc., demande de Toledo) : plus aucun véhicule « fait en code » générique dans la ville.
// Les anciens modèles de vehicle.js (berline, taxi, citadine, scooter, roadster…, faits de boîtes extrudées)
// deviennent des alias vers les modèles détaillés de nos garages : hypercars et Mustang de supercars.js,
// collection Auto-Toledo (toledo-vehicles.js). Leurs identifiants restent valables (sauvegardes, missions,
// circulation, parkings, police, karting) : seul le modèle 3D, la fiche et la conduite sont ceux du garage.
// Les véhicules faits d'après les recherches de Toledo ne sont PAS touchés.
import { MODELS } from './vehicle.js';
import './supercars.js';
import './toledo-vehicles.js';
import './grab3d-vehicules.js'; // v64 : fourgon, camion, taxi et police Grab3D (CC0)

// ancien id -> modèle détaillé (choisi pour garder l'esprit : utilitaire -> 4x4, citadine -> petite sportive…)
export const GARAGE_ALIAS = {
  // voitures de base et signature des 4 personnages
  valmont: 'at_lexus_lc500', taxi: 'g3_taxi', citadine: 'at_alpine_a110',
  p_alanovic: 'at_mercedes_classe_g', p_giuseppe: 'pg_zonda', p_nicolas: 'kg_agera', p_pedro: 'at_defender_90',
  // catalogue de concession
  fourgon: 'g3_van', break: 'at_mercedes_classe_g', pickup: 'at_defender_90', berline: 'at_porsche_911_992',
  suv: 'at_mercedes_classe_g', coupe: 'at_porsche_911_992', sport: 'hn_venom', limo: 'at_lexus_lc500',
  volta: 'at_alpine_a110', ruelle: 'at_suzuki_jimny', ouchy: 'at_mazda_mx5_nd', minibus: 'g3_van',
  camion: 'g3_truck', bulle: 'at_suzuki_jimny', familia: 'at_lexus_lc500', alpin: 'at_defender_90',
  classique: 'at_morgan_super_3', voltpick: 'at_countach_lpi', eclair: 'kg_jesko',
  // deux-roues
  scooter: 'at_vespa', roadster: 'yam_r7', trail: 'at_kalk_ink', sportbike: 'yam_r1', chopper: 'at_atelier_chopper',
};
// les concessions de la ville vendent désormais les modèles détaillés (Auto-Toledo garde sa liste complète)
const DEALER_OF = {
  at_suzuki_jimny: 'flon', at_mazda_mx5_nd: 'flon', at_alpine_a110: 'flon', at_morgan_super_3: 'flon', at_caterham_seven: 'flon', at_defender_90: 'flon',
  at_mercedes_classe_g: 'prestige', at_porsche_911_992: 'prestige', at_lexus_lc500: 'prestige', at_countach_lpi: 'prestige', at_ariel_atom_4: 'prestige',
};
export const OLD_IDS = [];
for (const [id, to] of Object.entries(GARAGE_ALIAS)) {
  const T = MODELS[to], old = MODELS[id];
  if (!T || !T.build || !old || old.build) continue; // modèle cible absent : on garde l'ancien plutôt que rien
  // copie de la fiche détaillée ; on garde le prix d'origine (sauvegardes, revente) et le statut « signature »
  MODELS[id] = { ...T, alias: to, dealer: null, noGarage: true, price: old.price ?? T.price, build: (_k, color) => T.build(to, color) };
  OLD_IDS.push(id);
}
for (const [id, d] of Object.entries(DEALER_OF)) if (MODELS[id]) MODELS[id].dealer = d;
for (const [id, M] of Object.entries(MODELS)) if (M.bike === 'toledo' && !M.alias) M.dealer = 'moto';
if (typeof window !== 'undefined') window.__GARAGE_ALIAS = { GARAGE_ALIAS, OLD_IDS };
