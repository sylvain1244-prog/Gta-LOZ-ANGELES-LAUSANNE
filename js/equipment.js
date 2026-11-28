// EquipmentSystem : tenues, montres, bijoux, accessoires et équipements utilitaires.
// Chaque objet change l'apparence et donne des effets de jeu : prestige (récompenses, réactions), discrétion (recherche), protection, endurance.
import { THREE, scene } from './core.js';
import { MAT } from './materials.js';
import { S } from './game.js';

export const SLOTS = { tenue: 'Tenue', montre: 'Montre', bijou: 'Bijou', accessoire: 'Accessoire', utilitaire: 'Utilitaire' };
// fx : prestige, discretion, protection (0-1, part des dégâts évités), endurance (part d'endurance économisée)
export const ITEMS = {
  t_noir:   { slot: 'tenue', name: 'Costume noir', price: 0, outfit: 0, fx: { prestige: 3, discretion: 1 } },
  t_gris:   { slot: 'tenue', name: 'Costume gris', price: 1800, outfit: 1, fx: { prestige: 2 } },
  t_cuir:   { slot: 'tenue', name: 'Blouson cuir', price: 1200, outfit: 2, fx: { discretion: 1, protection: .05 } },
  t_creme:  { slot: 'tenue', name: 'Veste crème', price: 2600, outfit: 3, fx: { prestige: 4 } },
  t_sport:  { slot: 'tenue', name: 'Tenue sport', price: 600, outfit: 4, fx: { endurance: .3 } },
  m_acier:  { slot: 'montre', name: 'Montre acier', price: 800, watch: 0xcfd3d8, fx: { prestige: 1 } },
  m_or:     { slot: 'montre', name: 'Chronographe or champagne', price: 6500, watch: 0xd9b46a, fx: { prestige: 4 } },
  b_chaine: { slot: 'bijou', name: 'Chaîne fine', price: 2200, chain: true, fx: { prestige: 2 } },
  b_cheval: { slot: 'bijou', name: 'Chevalière gravée', price: 3500, ring: true, fx: { prestige: 3 } },
  a_lunettes:{ slot: 'accessoire', name: 'Lunettes fumées', price: 400, glasses: true, fx: { discretion: 1 } },
  a_feutre: { slot: 'accessoire', name: 'Chapeau feutre', price: 900, hat: true, fx: { prestige: 2, discretion: 1 } },
  u_lampe:  { slot: 'utilitaire', name: 'Lampe torche', price: 150, torch: true, fx: {} },
  u_gilet:  { slot: 'utilitaire', name: 'Gilet léger (protection de jeu)', price: 2800, vest: true, fx: { protection: .4 } },
  u_brouil: { slot: 'utilitaire', name: 'Brouilleur radio arcade', price: 4500, jammer: true, fx: { discretion: 2 } },
};

export function eqState() {
  if (!S.eq) S.eq = { owned: ['t_noir'], slots: { tenue: 't_noir', montre: null, bijou: null, accessoire: null, utilitaire: null }, torch: false };
  return S.eq;
}
export function equipped() { const e = eqState(); return Object.values(e.slots).filter(Boolean).map(k => ITEMS[k]).filter(Boolean); }
export function stat(k) { return equipped().reduce((a, it) => a + (it.fx[k] || 0), 0); }
export const prestige = () => stat('prestige');
export const discretion = () => stat('discretion');
export const protection = () => Math.min(.6, stat('protection'));
export const enduranceSave = () => Math.min(.5, stat('endurance'));
export const rewardBonus = () => Math.min(.15, prestige() * .01); // +1 % par point de prestige, plafonné à 15 %
export const hasJammer = () => equipped().some(i => i.jammer);
export const hasTorch = () => equipped().some(i => i.torch);

// apparence : le look du personnage suit la tenue, la montre et la chaîne équipées
export function applyToLook(look) {
  const e = eqState(), t = ITEMS[e.slots.tenue], m = ITEMS[e.slots.montre], b = ITEMS[e.slots.bijou];
  return { ...look, outfit: t ? t.outfit : look.outfit, watch: !!m, chain: !!(b && b.chain) };
}
export function dressHuman(hm) {
  const e = eqState();
  const m = ITEMS[e.slots.montre], b = ITEMS[e.slots.bijou], a = ITEMS[e.slots.accessoire], u = ITEMS[e.slots.utilitaire];
  if (m) hm.torso.traverse(o => { if (o.isMesh && o.geometry.type === 'CylinderGeometry' && o.geometry.parameters.height === 0.03) o.material = new THREE.MeshStandardMaterial({ color: m.watch, metalness: 1, roughness: .2 }); });
  if (b && b.ring) { const r = new THREE.Mesh(new THREE.TorusGeometry(.018, .006, 6, 12), new THREE.MeshStandardMaterial({ color: 0xd9b46a, metalness: 1, roughness: .25 })); r.position.set(0, -.31, .02); hm.R.el.children[0]?.add(r); }
  if (a && a.glasses) { const gl = new THREE.Mesh(new THREE.BoxGeometry(.13, .03, .02), new THREE.MeshStandardMaterial({ color: 0x050505, roughness: .1, metalness: .5 })); gl.position.set(0, .145, .11); hm.head.add(gl); }
  if (a && a.hat) {
    const hm2 = new THREE.MeshStandardMaterial({ color: 0x1b1b1f, roughness: .8 });
    const brim = new THREE.Mesh(new THREE.CylinderGeometry(.2, .2, .015, 18), hm2); brim.position.y = .22; hm.head.add(brim);
    const crown = new THREE.Mesh(new THREE.CylinderGeometry(.105, .12, .12, 16), hm2); crown.position.y = .29; hm.head.add(crown);
    const band = new THREE.Mesh(new THREE.CylinderGeometry(.122, .122, .025, 16), new THREE.MeshStandardMaterial({ color: 0x8e1b24 })); band.position.y = .245; hm.head.add(band);
  }
  if (u && u.vest) { const v = new THREE.Mesh(new THREE.CylinderGeometry(.215, .18, .42, 10).scale(1, 1, .66), new THREE.MeshStandardMaterial({ color: 0x23272b, roughness: .7 })); v.position.y = .33; hm.torso.add(v); }
  if (u && u.torch) { const t = new THREE.Mesh(new THREE.CylinderGeometry(.02, .025, .14, 8), MAT.darkMetal); t.position.set(-.18, .2, .1); hm.torso.add(t); }
  if (u && u.jammer) { const j = new THREE.Mesh(new THREE.BoxGeometry(.07, .1, .03), MAT.darkMetal); j.position.set(.16, -.02, -.12); hm.hips.add(j); const ant = new THREE.Mesh(new THREE.CylinderGeometry(.004, .004, .12, 4), MAT.chrome); ant.position.set(.18, .08, -.12); hm.hips.add(ant); }
}

// lampe torche : projecteur attaché au joueur (G)
let torch = null;
export function updateTorch(pl, yaw) {
  const e = eqState(), on = e.torch && hasTorch() && !pl.car;
  if (!torch && on) { torch = new THREE.SpotLight(0xfff4e0, 0, 38, .42, .55, 1.4); scene.add(torch, torch.target); }
  if (!torch) return;
  torch.intensity = on ? 25 : 0; if (!on) return;
  const fx = -Math.sin(yaw), fz = -Math.cos(yaw);
  torch.position.set(pl.x + fx * .3, pl.y + 1.35, pl.z + fz * .3); torch.target.position.set(pl.x + fx * 12, pl.y, pl.z + fz * 12);
}
