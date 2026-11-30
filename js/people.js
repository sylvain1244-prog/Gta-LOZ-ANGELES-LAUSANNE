// V15 : passants nommés. Chaque passant a un prénom, un nom, un âge et un métier (names.js) ;
// à pied, E pour lui parler : il s'arrête, se tourne vers toi et répond selon le quartier et l'heure.
import { PEDS } from './npc.js';
import { talkLine } from './names.js';
import { districtAt } from './lausanne.js';
import { WORLD } from './materials.js';
import { say } from './game.js';
import { WANTED } from './wanted.js';

let A = null;
export function initPeople(api) { A = api; }
export function peopleTick(dt, pl) {
  if (!A || pl.car || A.dialogOpen() || A.hasPrompt()) return;
  let best = null, bd = 2.6;
  for (const p of PEDS) { if (!p.person || !p.hm.g.visible || p.dead) continue; const d = Math.hypot(p.x - pl.x, p.z - pl.z); if (d < bd) { bd = d; best = p; } }
  if (!best) return;
  const P = best.person;
  A.prompt('<b>E</b> parler à ' + P.name + ' · ' + P.age + ' ans, ' + P.job, () => {
    best.talkT = 7; best.faceX = pl.x; best.faceZ = pl.z;
    const d = districtAt(best.x, best.z).code, night = WORLD.night.value > .5;
    const txt = WANTED.level > 0 ? 'Laisse-moi tranquille ! J’appelle la Garde Lémanique si tu t’approches encore !' : talkLine(P, d, night, best.x * .37 + best.z * .11);
    say([{ who: P.name + ' · ' + P.job, txt }]);
  });
}
