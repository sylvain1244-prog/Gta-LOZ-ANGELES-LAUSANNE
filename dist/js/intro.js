// Prologue cinématique de Mafia Hero Lausanne : 6 plans de caméra fluides au-dessus de la ville.
// v28 « Le Réincarné » : une autre vie, une mort à l'étranger, la réincarnation en héros ange-démon à Lausanne,
// la mafia et les cartels, et la naissance de LOZ'ANGELES (Lausanne × Los Angeles),
// puis la carte-titre. Joué une fois au début d'une nouvelle partie (passable à tout moment).
import { THREE } from './core.js';
import { groundAt } from './world.js';
import { S } from './game.js';
import { PL } from './mission.js';
import { ENV } from './env.js';

let A = null, ov = null, run = null;
const ease = t => t * t * (3 - 2 * t);
const V = (x, y, z) => new THREE.Vector3(x, y, z);
function gy(p) { return groundAt(p.x, p.z, 600); }
function shots(pl) {
  const f = PL.flon, r = PL.riponne, s = PL.stf, c = PL.cath, P = { x: pl.x, z: pl.z };
  const at = (p, dx, dy, dz) => V(p.x + dx, gy(p) + dy, p.z + dz);
  return [
    { d: 8.5, from: at(s, 40, 160, 330), to: at(s, -60, 120, 220), la: at(c, 0, 20, 0), lb: at(f, 0, 10, 0),
      txt: 'Dans une autre vie, il portait un autre nom. Un autre pays, une famille, des dettes, et une rue trop sombre.', flash: 2.2 },
    { d: 8.5, from: at(c, 60, 40, 60), to: at(c, 22, 70, 18), la: at(c, 0, 30, 0), lb: at(c, 0, 55, 0),
      txt: 'Une nuit, là-bas, une balle perdue. Le monde s’est éteint. Puis une lumière : une aile blanche et une aile de sang se sont disputé son âme.', flash: .8 },
    { d: 8.5, from: at(f, -50, 25, 40), to: at(f, -14, 8, 14), la: at(f, 0, 6, 0), lb: at(f, 0, 2, 0),
      txt: 'Il rouvre les yeux à Lausanne, sous le Grand-Pont. Réincarné : un œil bleu, un œil rouge, deux auréoles et des pouvoirs qu’il ne comprend pas encore.' },
    { d: 8.5, from: at(r, 70, 50, -30), to: at(r, 20, 30, -60), la: at(r, 0, 4, 0), lb: at(r, -10, 4, 10),
      txt: 'Ici, six familles de la mafia et les cartels venus d’outre-Atlantique se partagent les rues, du Flon à Ouchy. Ils voudront l’acheter, ou l’abattre.' },
    { d: 8.5, from: at(s, -40, 18, -50), to: at(s, 30, 26, -40), la: at(s, 0, 6, 0), lb: at(s, 0, 10, 0),
      txt: 'Le soir de sa renaissance, l’éclair a semé six Jetons du Léman dans la ville. Et dans l’ombre, le Roi de Cendre lève déjà son armée.' },
    { d: 9.5, from: at(P, 30, 30, 30), to: at(P, 3.5, 2.6, 4.5), la: at(P, 0, 1.6, 0), lb: at(P, 0, 1.4, 0), title: true,
      txt: 'Une ville, deux mondes. Lausanne le jour, Los Angeles la nuit : bienvenue à LOZ’ANGELES. Ange ou démon, héros ou parrain : à toi d’écrire la suite.' },
  ];
}
export function initIntro(api) {
  A = api;
  ov = document.createElement('div'); ov.id = 'prologue'; ov.className = 'hidden';
  ov.innerHTML = '<div class="pg-bar t"></div><div class="pg-bar b"></div><div class="pg-flash"></div><div class="pg-title"><small>MAFIA HERO</small><b>LOZ’ANGELES</b><span>Le Réincarné · Lausanne × Los Angeles</span></div><p class="pg-txt"></p><button type="button" class="pg-skip">Passer ›</button><div class="pg-black"></div>';
  document.body.appendChild(ov);
}
const seen = () => S.sup && S.sup.intro28; // v28 : la nouvelle intro se joue une fois, même pour les anciennes parties
// appelée par la boucle de la cinématique de main.js ; renvoie true tant que le prologue tourne
export function prologueCam(dt, camera, pl, done) {
  if (!run) {
    if (seen() || !S.sup) return false;
    run = { i: 0, t: 0, list: shots(pl), done, hour: ENV.hour, fade: 0, end: false };
    ENV.hour = 23.2;
    ov.classList.remove('hidden'); document.body.classList.add('prologue'); document.getElementById('cine')?.classList.add('hidden');
    const skip = ov.querySelector('.pg-skip');
    skip.onclick = skip.onpointerdown = e => { e.preventDefault(); e.stopPropagation(); finish(); };
    addEventListener('keydown', keySkip, true);
    setText(run.list[0].txt);
  }
  const r = run; if (r.end) { r.fade += dt; ov.querySelector('.pg-black').style.opacity = Math.min(1, r.fade / .7); if (r.fade > .8) close(); return true; }
  r.t += dt; let sh = r.list[r.i];
  if (r.t > sh.d) { r.t -= sh.d; r.i++; if (r.i >= r.list.length) { finish(); return true; } sh = r.list[r.i]; setText(sh.txt); if (sh.title) ov.classList.add('titled'); }
  const k = ease(Math.min(1, r.t / sh.d));
  camera.position.lerpVectors(sh.from, sh.to, k);
  camera.lookAt(new THREE.Vector3().lerpVectors(sh.la, sh.lb, k));
  // fondu entre deux plans
  const edge = Math.min(r.t, sh.d - r.t); ov.querySelector('.pg-black').style.opacity = Math.max(0, 1 - edge / .45) * (r.i === 0 && r.t < .45 ? 1 : .85);
  // l'éclair violet
  const fl = ov.querySelector('.pg-flash'); fl.style.opacity = sh.flash !== undefined && Math.abs(r.t - sh.flash) < .35 ? (1 - Math.abs(r.t - sh.flash) / .35) : 0;
  if (sh.flash !== undefined && Math.abs(r.t - sh.flash) < .05) A.shake && A.shake(.4);
  return true;
}
function keySkip(e) { if (!run) return; if (e.code === 'Escape' || e.code === 'Enter' || e.code === 'Space') { e.preventDefault(); e.stopPropagation(); finish(); } }
function setText(t) { const p = ov.querySelector('.pg-txt'); p.classList.remove('on'); void p.offsetWidth; p.textContent = t; p.classList.add('on'); }
function finish() { if (run && !run.end) { run.end = true; run.fade = 0; } }
function close() {
  const r = run; run = null; ov.classList.add('hidden'); document.body.classList.remove('prologue'); ov.classList.remove('titled'); removeEventListener('keydown', keySkip, true);
  if (S.sup) S.sup.introSeen = S.sup.intro28 = true; ENV.hour = r.hour;
  // retour en douceur : l'écran noir se dissout sur le jeu
  const b = ov.querySelector('.pg-black'); b.style.opacity = 0;
  const veil = document.createElement('div'); veil.className = 'pg-veil'; document.body.appendChild(veil); setTimeout(() => veil.remove(), 1300);
  r.done && r.done();
}
export const prologueOn = () => !!run;
export function prologueAbort() { if (!run) return; const r = run; run = null; ov.classList.add('hidden'); document.body.classList.remove('prologue'); ov.classList.remove('titled'); removeEventListener('keydown', keySkip, true); if (S.sup) S.sup.introSeen = S.sup.intro28 = true; ENV.hour = r.hour; }
export const PRO_DBG = { jump(i) { if (run) { run.i = i; run.t = 0; setText(run.list[i].txt); if (run.list[i].title) ov.classList.add('titled'); } } };
