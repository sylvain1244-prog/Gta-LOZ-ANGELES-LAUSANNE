// V57: only Kaito in the campaign; legacy vehicle asset retained.
import { S } from './game.js';
export const CHARS = [{ id: 'kaito', name: 'Kaito', tag: 'Héros du Léman', bio: 'Tombé du ciel à Ouchy, recueilli par Leïla.', perk: 'Pouvoirs du Léman', sig: 'p_alanovic', look: { skin: 2, hair: 3, hairCol: 1, beard: 0, build: 2 } }];
export const charOf = () => CHARS[0];
export const perk = (k, d = 1) => charOf()[k] ?? d;
export const cost = v => Math.round(v * perk('discount'));
export const rewardMul = () => perk('reward');
