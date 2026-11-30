// V19 : ambiance sonore. Autoradio à cinq stations entièrement synthétisées (WebAudio, aucune musique existante),
// animateurs et publicités parodiques en sous-titres, pluie, vent de neige, tonnerre et rumeur de la ville.
import { $ } from './core.js';
import { audioCtx } from './vehicle.js';

let ac = null, master = null, radioBus = null, ambBus = null;
function ctx() {
  if (ac) return ac;
  try { ac = audioCtx() || window.__lzac || new (window.AudioContext || window.webkitAudioContext)(); window.__lzac = ac; } catch (e) { return null; }
  master = ac.createGain(); master.gain.value = .9; master.connect(ac.destination);
  radioBus = ac.createGain(); radioBus.gain.value = 0; radioBus.connect(master);
  ambBus = ac.createGain(); ambBus.gain.value = .7; ambBus.connect(master);
  return ac;
}
const mtof = m => 440 * Math.pow(2, (m - 69) / 12);
let noiseBuf = null;
function noise() { if (noiseBuf) return noiseBuf; const n = ac.sampleRate * 2; noiseBuf = ac.createBuffer(1, n, ac.sampleRate); const d = noiseBuf.getChannelData(0); for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1; return noiseBuf; }

// ------------------------------------------------------------------ instruments
function tone(t, f, dur, { type = 'sine', vol = .2, a = .005, r = .12, cut = 0, detune = 0, out = radioBus } = {}) {
  const o = ac.createOscillator(), g = ac.createGain(); o.type = type; o.frequency.value = f; o.detune.value = detune;
  g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + a); g.gain.setValueAtTime(vol, t + Math.max(a, dur - r)); g.gain.exponentialRampToValueAtTime(.0005, t + dur + r);
  let n = o; if (cut) { const fl = ac.createBiquadFilter(); fl.type = 'lowpass'; fl.frequency.value = cut; o.connect(fl); n = fl; }
  n.connect(g); g.connect(out); o.start(t); o.stop(t + dur + r + .05);
}
function kick(t, vol = .9) { const o = ac.createOscillator(), g = ac.createGain(); o.frequency.setValueAtTime(140, t); o.frequency.exponentialRampToValueAtTime(42, t + .14); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.001, t + .32); o.connect(g); g.connect(radioBus); o.start(t); o.stop(t + .35); }
function hiss(t, dur, vol, f, type = 'highpass', out = radioBus) { const s = ac.createBufferSource(), fl = ac.createBiquadFilter(), g = ac.createGain(); s.buffer = noise(); fl.type = type; fl.frequency.value = f; g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.001, t + dur); s.connect(fl); fl.connect(g); g.connect(out); s.start(t, Math.random()); s.stop(t + dur + .02); }
const snare = (t, v = .35) => { hiss(t, .18, v, 1800, 'bandpass'); tone(t, 190, .05, { type: 'triangle', vol: v * .5, r: .06 }); };
const hat = (t, v = .12, open) => hiss(t, open ? .2 : .045, v, 7500);
const chord = (t, root, q, dur, o) => q.forEach((iv, i) => tone(t + i * .004, mtof(root + iv), dur, o));

// ------------------------------------------------------------------ stations (motifs pas à pas, 16 pas par mesure)
const MIN7 = [0, 3, 7, 10], MAJ7 = [0, 4, 7, 11], DOM7 = [0, 4, 7, 10], MIN = [0, 3, 7], MAJ = [0, 4, 7];
export const STATIONS = [
  { id: 'lounge', name: 'Léman Lounge 94.2', bpm: 84, prog: [[50, MIN7], [55, DOM7], [48, MAJ7], [45, MIN7]],
    step(t, s, bar, sd) { const [r, q] = this.prog[bar % 4];
      if (s === 0) chord(t, r + 12, q, sd * 14, { type: 'triangle', vol: .05, a: .02, r: .4, cut: 1800 });
      if (s % 4 === 0) tone(t, mtof(r - 12 + [0, 7, 12, 10][s / 4]), sd * 3.5, { type: 'sine', vol: .22, r: .08 });
      if (s % 2 === 0) hiss(t, .06, s % 4 === 2 ? .05 : .03, 6000);
      if (s === 4 || s === 12) hiss(t, .14, .07, 2500, 'bandpass');
      if (Math.random() < .18 && s % 2 === 0) tone(t, mtof(r + 24 + q[(Math.random() * q.length) | 0]), sd * 1.8, { type: 'sine', vol: .06, r: .3 }); } },
  { id: 'flon', name: 'Flon FM 101.7', bpm: 124, prog: [[45, MIN], [45, MIN], [41, MAJ], [43, MAJ]],
    step(t, s, bar, sd) { const [r, q] = this.prog[bar % 4];
      if (s % 4 === 0) kick(t, .8); if (s % 4 === 2) hat(t, .1, true); if (s % 2 === 1) hat(t, .05);
      if (s === 4 || s === 12) hiss(t, .12, .12, 1200, 'bandpass');
      if (s % 4 === 2) tone(t, mtof(r - 12), sd * 1.2, { type: 'sawtooth', vol: .1, cut: 500, r: .04 });
      if ([0, 3, 6, 10].includes(s)) chord(t, r + 12, q, sd * .9, { type: 'square', vol: .03, cut: 1400 + Math.sin(bar) * 600, r: .05 }); } },
  { id: 'rap', name: 'Rap du Lac 89.0', bpm: 88, prog: [[44, MIN], [44, MIN], [41, MIN], [43, MAJ]],
    step(t, s, bar, sd) { const [r, q] = this.prog[bar % 4];
      if (s === 0 || s === 7 || s === 10) kick(t, .9); if (s === 4 || s === 12) snare(t, .4); if (s % 2 === 0) hat(t, .06);
      if (s === 0 || s === 10) tone(t, mtof(r - 12), sd * 4, { type: 'sine', vol: .3, r: .1 });
      if (s % 4 === 0) tone(t, mtof(r + 12 + q[(s / 4) % q.length] + (s === 12 ? 12 : 0)), sd * 2, { type: 'triangle', vol: .07, r: .25, cut: 2400 }); } },
  { id: 'folk', name: 'Radio Accordéon Vaudois 97.5', bpm: 116, prog: [[48, MAJ], [55, MAJ], [55, DOM7], [48, MAJ]],
    step(t, s, bar, sd) { const [r, q] = this.prog[bar % 4];
      if (s % 4 === 0) tone(t, mtof(r - 12 + (s % 8 === 0 ? 0 : 7)), sd * 1.5, { type: 'triangle', vol: .2, r: .05 });
      if (s % 4 === 2) chord(t, r + 12, q, sd * 1.2, { type: 'square', vol: .025, cut: 2200, r: .04 });
      if (s % 2 === 0) { const mel = [0, 4, 7, 12, 7, 4, 2, 4][((s / 2) + bar * 3) % 8]; tone(t, mtof(r + 24 + mel), sd * 1.7, { type: 'sawtooth', vol: .035, cut: 2600, detune: 8, r: .05 }); tone(t, mtof(r + 24 + mel), sd * 1.7, { type: 'sawtooth', vol: .03, cut: 2600, detune: -8, r: .05 }); } } },
  { id: 'classic', name: 'Ouchy Classique 88.4', bpm: 70, prog: [[45, MIN], [41, MAJ], [48, MAJ], [43, MAJ]],
    step(t, s, bar, sd) { const [r, q] = this.prog[bar % 4];
      if (s === 0) chord(t, r, [...q, 12], sd * 15, { type: 'sawtooth', vol: .025, a: .35, r: .8, cut: 900 });
      const arp = [0, 1, 2, 1, 2, 3, 2, 1][s % 8], n = [...q, 12][arp % 4]; if (s % 2 === 0) tone(t, mtof(r + 24 + n), sd * 1.6, { type: 'triangle', vol: .07, r: .4 }); } },
];
// animateurs, météo et publicités (marques parodiques de la V15)
const TALK = {
  lounge: ['Vous écoutez Léman Lounge. Il est l’heure de baisser les vitres et de longer le lac.', 'Un message du Starbubuck Café : notre nouveau latte au chasselas. Oui, vraiment.', 'Crédit Lémanique : votre argent dort mieux que vous.'],
  flon: ['Flon FM, la nuit ne fait que commencer ! Les portes du Club Nuit Blanche ouvrent à 23 heures.', 'Petit rappel de la Garde Lémanique : rouler à 140 sur l’avenue de la Gare, c’est non.', 'McDonuts, ouvert toute la nuit : le seul endroit où l’on vous juge moins que chez vous.'],
  rap: ['Rap du Lac, quatre-vingt-neuf zéro. Big up à Malley, à Prélaz et à tous les escaliers de la ville.', 'Swisscum : le réseau qui capte même au fond du métro. Parfois.', 'Dédicace à celui qui a encore raté le dernier trolleybus 9. On pense à toi, frérot.'],
  folk: ['Radio Accordéon Vaudois, avec la fanfare de Prélaz. Et le papet vaudois de chez Coopla, en promotion cette semaine !', 'Les nouvelles du canton : une vache s’est échappée vers Sévelin. Elle se porte bien.', 'Migrosso : la raclette, c’est aussi un mode de vie.'],
  classic: ['Ouchy Classique. Fermez les yeux… sauf si vous conduisez.', 'Rolax Horlogerie, rue de Bourg : le temps n’attend personne, nos montres non plus.', 'La Brume d’Ouchy vous invite à une croisière au coucher du soleil. Champagne non compris.'],
};
export const RADIO = { on: false, st: 0, name: '' };
let schedT = 0, step = 0, bar = 0, talkT = 12, subT = 0;
export function radioToggle(on) {
  if (!ctx()) return; if (ac.state === 'suspended') ac.resume();
  RADIO.on = on ?? !RADIO.on; radioBus.gain.setTargetAtTime(RADIO.on ? .55 : 0, ac.currentTime, .15);
  if (RADIO.on) { schedT = ac.currentTime + .1; announce(); } else sub(null);
  try { localStorage.setItem('loza-radio', RADIO.on ? String(RADIO.st) : 'off'); } catch (e) {}
}
export function radioNext() {
  if (!ctx()) return;
  if (!RADIO.on) { radioToggle(true); return; }
  RADIO.st = (RADIO.st + 1) % (STATIONS.length + 1);
  if (RADIO.st === STATIONS.length) { RADIO.st = 0; radioToggle(false); sub('Radio éteinte'); subT = 1.5; return; }
  hiss(ac.currentTime, .25, .15, 1500, 'bandpass'); step = 0; bar = 0; schedT = ac.currentTime + .25; announce();
  try { localStorage.setItem('loza-radio', String(RADIO.st)); } catch (e) {}
}
function announce() { const S = STATIONS[RADIO.st]; RADIO.name = S.name; sub('📻 ' + S.name); subT = 2.5; talkT = 10 + Math.random() * 10; }
function sub(t) { let e = $('radiosub'); if (!e) { e = document.createElement('div'); e.id = 'radiosub'; document.body.appendChild(e); } e.textContent = t || ''; e.classList.toggle('on', !!t); }
export function radioTick(dt, inCar) {
  if (!ac) return;
  if (!inCar && RADIO.on) { radioBus.gain.setTargetAtTime(0, ac.currentTime, .1); RADIO.on = false; RADIO.wasOn = true; sub(null); }
  if (!RADIO.on) return;
  const S = STATIONS[RADIO.st], sd = 60 / S.bpm / 4;
  // programmation 0,25 s à l'avance (horloge audio, pas d'à-coups si l'image ralentit)
  if (schedT < ac.currentTime) schedT = ac.currentTime + .05;
  while (schedT < ac.currentTime + .25) { const sw = S.id === 'rap' && step % 2 ? sd * .12 : 0; S.step(schedT + sw, step, bar, sd); step++; if (step === 16) { step = 0; bar++; } schedT += sd; }
  subT -= dt; if (subT <= 0) sub(null);
  talkT -= dt; if (talkT <= 0) { talkT = 25 + Math.random() * 25; const L = TALK[S.id]; sub(L[(Math.random() * L.length) | 0]); subT = 6; radioBus.gain.setTargetAtTime(.3, ac.currentTime, .2); setTimeout(() => { if (RADIO.on) radioBus.gain.setTargetAtTime(.55, ac.currentTime, .4); }, 6000); }
}
// à la montée en voiture : la radio reprend sur la dernière station
export function radioEnterCar() {
  let last = null; try { last = localStorage.getItem('loza-radio'); } catch (e) {}
  if (last === 'off') return; RADIO.st = Math.min(STATIONS.length - 1, +last || 0); radioToggle(true);
}

// ------------------------------------------------------------------ ambiance météo
let rainN = null, windN = null, cityN = null;
function loop(f, type, q = 1) { const s = ac.createBufferSource(), fl = ac.createBiquadFilter(), g = ac.createGain(); s.buffer = noise(); s.loop = true; fl.type = type; fl.frequency.value = f; fl.Q.value = q; g.gain.value = 0; s.connect(fl); fl.connect(g); g.connect(ambBus); s.start(); return { g, fl }; }
let thunderCD = 0;
export function ambienceTick(dt, weather, inside, night, speed) {
  if (!ctx() || ac.state !== 'running') return;
  if (!rainN) { rainN = loop(2600, 'highpass', .5); windN = loop(380, 'bandpass', .7); cityN = loop(220, 'lowpass', .5); }
  const wet = weather === 'pluie' || weather === 'orage', snow = weather === 'neige', T = ac.currentTime;
  rainN.g.gain.setTargetAtTime(inside ? 0 : wet ? (weather === 'orage' ? .22 : .14) : 0, T, .8);
  windN.g.gain.setTargetAtTime(inside ? 0 : snow ? .1 : weather === 'orage' ? .06 : .015, T, 1.2); windN.fl.frequency.setTargetAtTime(300 + Math.sin(T * .3) * 120, T, .5);
  cityN.g.gain.setTargetAtTime(inside ? .01 : (1 - night) * .035 + .012, T, 2);
  if (weather === 'orage' && !inside) { thunderCD -= dt; if (thunderCD <= 0) { thunderCD = 7 + Math.random() * 12; const t = T + .3 + Math.random(); hiss(t, 2.6, .5, 160, 'lowpass', ambBus); hiss(t + .1, 1.2, .25, 90, 'lowpass', ambBus); } }
}
