// v49 : notre premier appartement, Rue du Petit-Chêne, juste au-dessus de la gare de Lausanne.
// Au début de l'histoire, le héros rencontre Leïla (sa future femme) près du Flon : elle l'invite à dormir chez elle,
// et il se réveille le lendemain matin dans l'appartement, qui devient « chez nous ».
// L'appartement est une petite scène à part (comme chez papa / chez maman de famille.js) : lit, table à manger avec
// un bac à fruits (une banane et une pomme), télé avec cinq chaînes, console de jeux, radio, café, frigo, douche,
// armoire (tenues du héros), plantes, interrupteur, et la demande en mariage. Aucun gang ici.
// Accès : porte au pied de l'immeuble dans le quartier de la gare (scène 'cff'), ou bouton « Maison » du menu.
import { THREE, scene, TOUCH } from './core.js';
import { meuble, remplace } from './meubles.js';
import { homeGLB } from './grab3d-home.js';
import { openJeux } from './jeux.js'; // v52 : Mes jeux (Foudre FC, Profesia…) sur la télé et la console
import { S, save, dialogOpen, addMoney } from './game.js';
import { makeHuman, animate } from './human.js';
import { ENV } from './env.js';
import { W, groundAt } from './world.js';
import { registerScene, goTo, backdrop, label, trCur, toLausanne, TRAINS_DBG } from './trains.js';
import { HERO_STYLES, setHeroStyle } from './heros.js';
import { WANTED } from './wanted.js';
import { HOME_ARRANGEMENTS } from './home-arrangements.js';
import { decorateVisitHome } from './home-decor.js';
import { HOME_PALETTES, tintHomeFurniture } from './home-palettes.js';
import { MONDES_DBG, mondesActive } from './mondes.js';

let A = null, SC = null, R = null; // R : objets de la pièce (télé, fruits, Leïla…)
const Y = 6400, WX = 8, DZ = 5, HH = 2.8;
const DOOR_PT = [-197, 420]; // immeuble d'habitation de la Rue du Petit-Chêne, à 80 m de la Place de la Gare
const INES = { who: 'Leïla', col: '#ff9ac8', look: { skin: 1, body: 1, hair: 4, hairCol: 1, build: 0, outfit: 7, shoes: 1, glasses: 0, face: true, beard: 0, hat: 0, watch: false, chain: true } };
const st = () => { if (!S.sup) S.sup = {}; if (!S.sup.appart) S.sup.appart = { met: false, day: 0, fruit: { pomme: true, banane: true }, talks: 0, married: false, plants: 0, last: 0 }; return S.sup.appart; };
const hero = () => 'Kaito';
const std = (c, o = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: o.r ?? .75, metalness: o.m ?? 0, ...(o.e !== undefined ? { emissive: o.e, emissiveIntensity: o.ei ?? 1 } : {}), ...(o.t ? { transparent: true, opacity: o.t, depthWrite: false } : {}) });
const inPoly = (p, x, z) => { let c = false; for (let i = 0, j = p.length - 1; i < p.length; j = i++) { const [xi, zi] = p[i], [xj, zj] = p[j]; if ((zi > z) !== (zj > z) && x < (xj - xi) * (z - zi) / (zj - zi) + xi) c = !c; } return c; };
function fade(on) { const f = document.getElementById('fade'); if (f) { f.style.transition = 'opacity .45s'; f.style.opacity = on ? 1 : 0; } }
const wait = ms => new Promise(r => setTimeout(r, ms));

// ------------------------------------------------------------------ textures dessinées
function canvasTex(w, h, draw) { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; }
const parquet = (floor = '#b38a5c') => {
  const t=canvasTex(512,512,(x,w,h)=>{
    x.fillStyle=floor;x.fillRect(0,0,w,h);
    const noise=n=>{const v=Math.sin(n*127.1+311.7)*43758.5453;return v-Math.floor(v);};
    for(let i=0;i<w;i+=32)for(let j=-128;j<h;j+=128){
      const z=j+(i/32%2)*64, k=i*17+j;
      x.fillStyle=`rgba(70,36,16,${.025+noise(k)*.12})`;x.fillRect(i,z,32,128);
      for(let n=0;n<15;n++){const u=i+noise(k+n*13)*31;x.strokeStyle=`rgba(68,38,20,${.025+noise(k+n)*.065})`;x.lineWidth=.55;x.beginPath();x.moveTo(u,z);x.bezierCurveTo(u+2,z+40,u-2,z+90,u,z+128);x.stroke();}
      x.fillStyle='rgba(44,25,13,.28)';x.fillRect(i,z,1,128);x.fillRect(i,z,32,1);
      x.fillStyle='rgba(255,235,195,.11)';x.fillRect(i+1,z+1,1,126);
    }
  });t.wrapS=t.wrapT=THREE.RepeatWrapping;t.repeat.set(5,3);t.anisotropy=4;return t;
};
function frameTex(i, married) {
  return canvasTex(128, 96, (x) => {
    x.fillStyle = ['#cfe0ea', '#f0d8b8', '#f6e0ea', '#d8e8c8'][i % 4]; x.fillRect(0, 0, 128, 96);
    if (married && i === 0) { x.fillStyle = '#fff'; x.fillRect(0, 0, 128, 96); x.fillStyle = '#ff6a9a'; x.font = 'bold 22px sans-serif'; x.fillText('♥', 56, 26); }
    x.fillStyle = 'rgba(60,50,40,.55)'; for (let k = 0; k < 2; k++) { x.beginPath(); x.arc(46 + k * 34, 40, 11, 0, 7); x.fill(); x.fillRect(35 + k * 34, 52, 22, 44); }
    if (i === 1) { x.fillStyle = '#3a78a8'; x.fillRect(0, 78, 128, 18); }
  });
}

// ------------------------------------------------------------------ la télé : 5 chaînes dessinées en direct
const CH = ['Léman TV · Le Journal', 'Météo du Léman', 'Dessins animés', 'Léman Hits', 'Hockey · Coupe du Lac'];
function news() {
  const L = ['Trafic fluide au Grand-Pont ce matin', 'Le m2 circule normalement entre Ouchy et Croisettes', 'Marché de la Riponne : les fraises sont arrivées', 'Fête au bord du lac samedi à Ouchy'];
  if (WANTED.level) L.unshift('URGENT : la Garde Lémanique recherche un individu (niveau ' + WANTED.level + ')');
  if (S.sup && S.sup.on) L.unshift('Un mystérieux héros aperçu dans le ciel de Lausanne');
  if (st().married) L.push('Félicitations à Leïla et ' + hero() + ', jeunes mariés du Petit-Chêne !');
  return L;
}
function drawTV(x, w, h, t, room = R) {
  const ch = room.tv.ch;
  if (ch < 0) { x.fillStyle = '#05070a'; x.fillRect(0, 0, w, h); const g = x.createLinearGradient(0, 0, w, h); g.addColorStop(0, 'rgba(255,255,255,.07)'); g.addColorStop(.5, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, w, h); return; }
  if (R.tv.zap > 0) { for (let i = 0; i < 900; i++) { const v = Math.random() * 255 | 0; x.fillStyle = `rgb(${v},${v},${v})`; x.fillRect(Math.random() * w, Math.random() * h, 6, 4); } return; }
  if (ch === 0) { // journal
    x.fillStyle = '#123a6a'; x.fillRect(0, 0, w, h); x.fillStyle = '#1d5596'; x.fillRect(0, 0, w, 52);
    x.fillStyle = '#fff'; x.font = 'bold 30px sans-serif'; x.fillText('LÉMAN TV', 20, 37); x.font = '22px sans-serif'; x.fillText(String(Math.floor(ENV.hour)).padStart(2, '0') + ':' + String(Math.floor(ENV.hour % 1 * 60)).padStart(2, '0'), w - 90, 35);
    x.fillStyle = '#d8b48a'; x.beginPath(); x.arc(w / 2, 140, 40, 0, 7); x.fill(); x.fillStyle = '#2a2f3a'; x.fillRect(w / 2 - 70, 180, 140, 110); x.fillStyle = '#e8e4dc'; x.fillRect(w / 2 - 12, 180, 24, 50);
    x.fillStyle = '#3a2618'; x.beginPath(); x.arc(w / 2, 128, 42, Math.PI, 0); x.fill();
    x.fillStyle = '#0a1420'; x.fillRect(0, 186 + 52, w, 50); x.fillStyle = '#c8102e'; x.fillRect(0, 238, 120, 50); x.fillStyle = '#fff'; x.font = 'bold 22px sans-serif'; x.fillText('INFO', 28, 271);
    const L = news(), s = L.join('   •   ') + '   •   ', tw = x.measureText(s).width; x.font = '22px sans-serif'; x.save(); x.beginPath(); x.rect(124, 238, w, 50); x.clip(); const o = (t * 90) % tw; x.fillText(s, 130 - o, 271); x.fillText(s, 130 - o + tw, 271); x.restore();
  } else if (ch === 1) { // météo
    const g = x.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#5aa8e8'); g.addColorStop(1, '#bfe2ff'); x.fillStyle = g; x.fillRect(0, 0, w, h);
    x.fillStyle = '#8ab86a'; x.fillRect(0, 150, w, 138); x.fillStyle = '#2b6d9a'; x.beginPath(); x.ellipse(w / 2, 205, 220, 42, -.08, 0, 7); x.fill();
    x.fillStyle = '#fff'; x.font = 'bold 26px sans-serif'; x.fillText('MÉTÉO DU LÉMAN', 20, 36);
    const T = Math.round(8 + 10 * Math.sin((ENV.hour - 8) / 24 * Math.PI * 2) + 4);
    for (const [n, px, py, d] of [['Lausanne', 170, 165, 0], ['Vevey', 330, 168, 1], ['Montreux', 410, 190, 2], ['Genève', 50, 245, -1]]) {
      x.fillStyle = '#ffd23a'; x.beginPath(); x.arc(px, py - 40, 14, 0, 7); x.fill(); if ((d + Math.floor(t / 3)) % 3 === 0) { x.fillStyle = '#fff'; x.beginPath(); x.arc(px + 8, py - 34, 12, 0, 7); x.arc(px - 6, py - 32, 9, 0, 7); x.fill(); }
      x.fillStyle = '#fff'; x.font = 'bold 18px sans-serif'; x.fillText(n + '  ' + (T + d) + '°', px - 40, py - 6); }
  } else if (ch === 2) { // dessin animé : un petit renard qui court
    x.fillStyle = '#9ad8ff'; x.fillRect(0, 0, w, h); x.fillStyle = '#6ac85a'; x.fillRect(0, 210, w, 78);
    for (let i = 0; i < 4; i++) { const cx = ((i * 170 - t * 40) % (w + 160) + w + 160) % (w + 160) - 80; x.fillStyle = '#fff'; x.beginPath(); x.arc(cx, 60 + i % 2 * 30, 22, 0, 7); x.arc(cx + 24, 60 + i % 2 * 30, 16, 0, 7); x.fill(); }
    const fx = (t * 120) % (w + 120) - 60, fy = 190 - Math.abs(Math.sin(t * 6)) * 40;
    x.fillStyle = '#f08a2a'; x.beginPath(); x.ellipse(fx, fy, 34, 20, 0, 0, 7); x.fill(); x.beginPath(); x.arc(fx + 34, fy - 14, 16, 0, 7); x.fill();
    x.beginPath(); x.moveTo(fx + 28, fy - 26); x.lineTo(fx + 32, fy - 44); x.lineTo(fx + 40, fy - 28); x.fill(); x.beginPath(); x.ellipse(fx - 42, fy - 6, 20, 9, -.5, 0, 7); x.fill();
    x.fillStyle = '#fff'; x.beginPath(); x.arc(fx - 58, fy - 14, 6, 0, 7); x.fill(); x.fillStyle = '#111'; x.beginPath(); x.arc(fx + 40, fy - 17, 3, 0, 7); x.fill();
    x.fillStyle = '#fff'; x.font = 'bold 22px sans-serif'; x.fillText('Les aventures de Renardo', 16, 30);
  } else if (ch === 3) { // clips
    x.fillStyle = '#14081e'; x.fillRect(0, 0, w, h);
    for (let i = 0; i < 24; i++) { const v = (Math.sin(t * 5 + i * .7) * .5 + .5) * (Math.sin(t * 2.3 + i) * .3 + .7); x.fillStyle = `hsl(${(i * 15 + t * 40) % 360},90%,60%)`; x.fillRect(16 + i * 20, h - 30 - v * 190, 14, v * 190); }
    x.fillStyle = '#fff'; x.font = 'bold 30px sans-serif'; x.fillText('LÉMAN HITS', 20, 42); x.font = '18px sans-serif'; x.fillText('♪ « Les lumières d’Ouchy »', 20, 70);
  } else { // hockey
    x.fillStyle = '#eef6fb'; x.fillRect(0, 0, w, h); x.strokeStyle = '#c8102e'; x.lineWidth = 4; x.beginPath(); x.moveTo(w / 2, 40); x.lineTo(w / 2, h); x.stroke();
    x.strokeStyle = '#1d64c8'; x.beginPath(); x.moveTo(w * .3, 40); x.lineTo(w * .3, h); x.moveTo(w * .7, 40); x.lineTo(w * .7, h); x.stroke(); x.beginPath(); x.arc(w / 2, 165, 40, 0, 7); x.stroke();
    const px = w / 2 + Math.sin(t * 1.3) * 200, py = 165 + Math.sin(t * 2.1) * 90; x.fillStyle = '#111'; x.beginPath(); x.arc(px, py, 7, 0, 7); x.fill();
    for (let i = 0; i < 6; i++) { const a = t * .8 + i; x.fillStyle = i < 3 ? '#c8102e' : '#1d64c8'; x.beginPath(); x.arc(px + Math.cos(a) * (60 + i * 12), py + Math.sin(a * 1.3) * 50, 12, 0, 7); x.fill(); }
    x.fillStyle = '#0a1420'; x.fillRect(0, 0, w, 40); x.fillStyle = '#fff'; x.font = 'bold 22px sans-serif'; x.fillText('LES LIONS ' + R.tv.score[0] + ' - ' + R.tv.score[1] + ' LES AIGLES', 20, 28);
    if (Math.random() < .002) R.tv.score[Math.random() < .5 ? 0 : 1]++;
  }
}

// ------------------------------------------------------------------ la radio (petite boucle douce en WebAudio)
let AC = null, radio = null;
function radioToggle() {
  if (radio) { try { radio.g.gain.setTargetAtTime(0, AC.currentTime, .2); clearInterval(radio.iv); } catch (e) {} radio = null; return false; }
  try { AC = AC || new (window.AudioContext || window.webkitAudioContext)(); AC.resume && AC.resume(); } catch (e) { return false; }
  const g = AC.createGain(); g.gain.value = .08; g.connect(AC.destination);
  const chords = [[220, 277.2, 329.6], [196, 246.9, 293.7], [174.6, 220, 261.6], [196, 246.9, 329.6]]; let i = 0;
  const play = () => { const t = AC.currentTime; chords[i++ % 4].forEach((f, k) => { const o = AC.createOscillator(), e = AC.createGain(); o.type = k ? 'triangle' : 'sine'; o.frequency.value = f; e.gain.setValueAtTime(0, t); e.gain.linearRampToValueAtTime(.5, t + .08); e.gain.exponentialRampToValueAtTime(.01, t + 1.8); o.connect(e); e.connect(g); o.start(t); o.stop(t + 1.9); });
    const b = AC.createOscillator(), be = AC.createGain(); b.frequency.value = chords[(i - 1) % 4][0] / 2; be.gain.setValueAtTime(.6, t); be.gain.exponentialRampToValueAtTime(.01, t + .5); b.connect(be); be.connect(g); b.start(t); b.stop(t + .55); };
  play(); radio = { g, iv: setInterval(play, 1000) }; return true;
}

// ------------------------------------------------------------------ porte au pied de l'immeuble (quartier de la gare)
function findDoor(sc, pt) {
  const polys = (sc.solids || []).filter(s => s.poly && s.bb[0] - 25 < pt[0] && s.bb[1] + 25 > pt[0] && s.bb[2] - 25 < pt[1] && s.bb[3] + 25 > pt[1]);
  if (!polys.length) return null;
  const dist = s => inPoly(s.poly, pt[0], pt[1]) ? 0 : Math.min(...s.poly.map(q => Math.hypot(q[0] - pt[0], q[1] - pt[1])));
  const b = polys.filter(s => dist(s) < 6).sort((a, c) => (c.top - c.y0) - (a.top - a.y0))[0] || polys.sort((a, c) => dist(a) - dist(c))[0];
  const blocked = (x, z) => sc.solids.some(s => s.poly && x > s.bb[0] && x < s.bb[1] && z > s.bb[2] && z < s.bb[3] && inPoly(s.poly, x, z));
  const roads = (sc.roadsD || []).filter(r => r.p && r.p.length > 1);
  const roadD = (x, z) => { let d = 1e9; for (const r of roads) for (let i = 1; i < r.p.length; i++) { const [ax, az] = r.p[i - 1], [bx, bz] = r.p[i], ex = bx - ax, ez = bz - az, l2 = ex * ex + ez * ez || 1, t = Math.max(0, Math.min(1, ((x - ax) * ex + (z - az) * ez) / l2)); d = Math.min(d, Math.hypot(x - ax - ex * t, z - az - ez * t)); } return d; };
  const P = b.poly; let best = null, bs = 1e9;
  for (let i = 0, j = P.length - 1; i < P.length; j = i++) {
    const [ax, az] = P[j], [cx, cz] = P[i], ex = cx - ax, ez = cz - az, l = Math.hypot(ex, ez); if (l < 3) continue;
    const mx = (ax + cx) / 2, mz = (az + cz) / 2; let nx = ez / l, nz = -ex / l; if (inPoly(P, mx + nx * .5, mz + nz * .5)) { nx = -nx; nz = -nz; }
    const ox = mx + nx * 1.1, oz = mz + nz * 1.1; if (blocked(ox, oz) || blocked(mx + nx * 2.5, mz + nz * 2.5)) continue;
    const h = sc.hAt ? sc.hAt(ox, oz) : 1; if (h === null || h < .25) continue;
    const s = roadD(ox, oz) - l * .05; if (s < bs) { bs = s; best = { x: ox, z: oz, wx: mx + nx * .04, wz: mz + nz * .04, nx, nz }; }
  }
  return best;
}
let door = undefined, doorRing = null;
function setupDoor(sc) {
  if (door !== undefined) return door; door = null;
  try {
    // façade est de l'immeuble, côté Rue du Petit-Chêne (calculée sur les données) si la recherche automatique échoue
    const n = [.98, .198], fb = { x: -170.2 + n[0] * 1.1, z: 426 + n[1] * 1.1, wx: -170.2 + n[0] * .04, wz: 426 + n[1] * .04, nx: n[0], nz: n[1] };
    const d = findDoor(sc, DOOR_PT) || fb;
    const y = sc.floor(d.x, d.z) ?? sc.Y, ang = Math.atan2(d.nx, d.nz), g = new THREE.Group(); g.name = 'porte-appart';
    const fr = new THREE.Mesh(new THREE.BoxGeometry(1.7, 2.6, .16), std(0x2a2e34, { m: .5, r: .4 })); fr.position.set(d.wx, y + 1.3, d.wz); fr.rotation.y = ang; g.add(fr);
    const lf = new THREE.Mesh(new THREE.BoxGeometry(1.25, 2.3, .05), std(0x7a4a2a, { r: .45 })); lf.position.set(d.wx + d.nx * .06, y + 1.16, d.wz + d.nz * .06); lf.rotation.y = ang; g.add(lf);
    const lamp = new THREE.Mesh(new THREE.SphereGeometry(.13, 10, 8), new THREE.MeshBasicMaterial({ color: 0xffe2a0 })); lamp.position.set(d.wx + d.nx * .2, y + 2.85, d.wz + d.nz * .2); g.add(lamp);
    const lb = label('🏠 Chez nous · Petit-Chêne', '#ff9ac8', 'rgba(10,14,22,.85)', 3.4); lb.position.set(d.x, y + 3.5, d.z); g.add(lb);
    doorRing = new THREE.Mesh(new THREE.RingGeometry(.8, 1.05, 28).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xff9ac8, transparent: true, opacity: .6, depthWrite: false, side: THREE.DoubleSide })); doorRing.position.set(d.x, y + .06, d.z); g.add(doorRing);
    sc.g.add(g); door = { ...d, y };
  } catch (e) { console.warn('appart porte', e); }
  return door;
}
function cffTick(sc) { // appelé par trainsTick avant la logique de la gare (cur.onTick)
  const d = setupDoor(sc); if (!d) return false; const p = A.pl;
  if (doorRing) doorRing.material.opacity = .35 + Math.abs(Math.sin(performance.now() / 600)) * .4;
  if (A.busyUI() || p.car || p.fly) return false;
  if (Math.hypot(p.x - d.x, p.z - d.z) < 1.6) { A.prompt('<b>E</b> entrer · Chez nous (Rue du Petit-Chêne)', () => goHome()); return true; }
  return false;
}

// ------------------------------------------------------------------ l'appartement
export const VISIT_HOME_SIZE={hw:WX,hd:DZ,H:HH};
export function buildVisitResidence(interior,city){
  const palette=HOME_PALETTES[city];
  if(!palette)return;
  if(interior.g.userData.visitBuilt)return;
  const d=build({}, {parent:interior.g,palette,arrangement:HOME_ARRANGEMENTS[city]});
  for(const s of d.solids){
    const hw=s.hw??s.r, hd=s.hd??s.r;
    interior.solids.push([s.x-hw,s.x+hw,s.z-hd,s.z+hd]);
  }
  decorateVisitHome(interior,city,palette);
  interior.g.userData.visitBuilt=true;
}
function build(sc, visit = null) {
  const yBase=visit?0:Y;
  const palette=visit?.palette, arrangement=visit?.arrangement;
  const tone=c=>!palette?c:c===0x1f5244?palette.wall:c===0xc8a24a?palette.metal:c===0xefe6d2?palette.neutral:c===0xd8c8a8?palette.cream:c;
  const g = new THREE.Group(); g.name = visit?'visite-chez-nous':'appart-nous'; (visit?.parent??scene).add(g); const solids = [];
  const room = { g, tv: { ch: -1, zap: 0, score: [1, 2], t: 0 }, items: [], lights: true };
  if (!visit) { R=room; backdrop(g, yBase - 26, true, 11); }
  const box = (w, h, d, c, x, y, z, o = {}, solid = false) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), c && c.isMaterial ? c : std(tone(c), o)); m.position.set(x, yBase + y + h / 2, z); if (o.ry) m.rotation.y = o.ry; g.add(m); if (solid) solids.push({ x, z, hw: (o.ry ? d : w) / 2 + .15, hd: (o.ry ? w : d) / 2 + .15, fixed: true }); return m; };
  const cyl = (rt, rb, h, c, x, y, z, o = {}) => { const m = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, o.seg || 16), c && c.isMaterial ? c : std(tone(c), o)); m.position.set(x, yBase + y + h / 2, z); g.add(m); return m; };
  const sph = (r, c, x, y, z, o = {}) => { const m = new THREE.Mesh(new THREE.SphereGeometry(r, 14, 10), std(tone(c), o)); m.position.set(x, yBase + y, z); g.add(m); return m; };
  // sol, murs, plafond, grande baie vitrée au sud (vue sur la gare et le lac)
  const fl = new THREE.Mesh(new THREE.PlaneGeometry(WX * 2, DZ * 2).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ map: parquet(palette?.floor), roughness: .55 })); fl.position.y = yBase; g.add(fl);
  const wm = std(tone(0xefe6d2), { r: .92 }), wb = std(tone(0xefe6d2), { r: .92 }), we = std(tone(0x1f5244), { r: .9 });
  for (const [w, x, z, ry, m] of [[WX * 2, 0, -DZ, 0, we], [DZ * 2, -WX, 0, Math.PI / 2, wm], [DZ * 2, WX, 0, -Math.PI / 2, wb]]) { const p = new THREE.Mesh(new THREE.PlaneGeometry(w, HH), m); p.position.set(x, yBase + HH / 2, z); p.rotation.y = ry; g.add(p); }
  const ce = new THREE.Mesh(new THREE.PlaneGeometry(WX * 2, DZ * 2).rotateX(Math.PI / 2), std(0xfbfaf6, { r: .95 })); ce.position.y = yBase + HH; g.add(ce);
  if(visit){
    // Les logements utilisent la sortie centrale du jeu. La baie est divisée en deux
    // et reste éclairée : aucun trou vers le monde quand on est sous la carte.
    const view=canvasTex(512,128,(x,w,h)=>{
      const sky=x.createLinearGradient(0,0,0,h);sky.addColorStop(0,palette.horizon);sky.addColorStop(1,'#e8dccd');x.fillStyle=sky;x.fillRect(0,0,w,h);
      x.fillStyle='#657a8d';x.beginPath();x.moveTo(0,84);x.lineTo(87,46);x.lineTo(170,68);x.lineTo(242,36);x.lineTo(330,68);x.lineTo(418,48);x.lineTo(w,77);x.lineTo(w,128);x.lineTo(0,128);x.fill();
      x.fillStyle='rgba(136,185,207,.72)';x.fillRect(0,90,w,38);
    });
    const glass=new THREE.MeshBasicMaterial({map:view,color:0xffffff});
    for(const side of [-1,1]){
      const x=side*(WX+.95)/2;
      box(WX-.95,.57,.22,palette.neutral,x,0,DZ-.08);
      box(WX-.95,1.99,.12,glass,x,.57,DZ-.08);
      box(WX-.95,.26,.22,palette.neutral,x,2.54,DZ-.08);
      for(let i=0;i<4;i++)box(.08,2.0,.16,0x3e424a,side*(1.0+i*2.31),.57,DZ-.18);
      box(.58,2.05,.1,palette.cream,side*(WX-.35),.53,DZ-.23);
    }
    box(1.9,HH,.22,palette.neutral,0,0,DZ-.08);
    box(1.09,2.16,.08,palette.wood,0,0,DZ-.23);
    box(.14,.046,.055,palette.metal,.30,1,DZ-.30);
    box(1.24,.04,.045,palette.metal,0,2.23,DZ-.22);
    const sign=label('Sortie', '#fff0d7', 'rgba(20,25,33,.86)', 1.15);
    sign.position.set(0,2.45,DZ-.35);g.add(sign);
  }else{
  for(const [w,x] of [[8.0,-4],[6.0,5]]) box(w,.55,.22,0xeeeae2,x,0,DZ); box(WX * 2, .18, .22, 0xeeeae2, 0, HH - .18, DZ); for (let x = -WX; x <= WX + .01; x += 2.66) if(x<=0||x>=2) box(.1, HH - .7, .16, 0x3a3d42, x, .55, DZ);
  const gl = new THREE.Mesh(new THREE.PlaneGeometry(8, HH - .73), std(0xcfe8ff, { t: .1, r: .05 })); gl.position.set(-4, yBase + .55 + (HH - .73) / 2, DZ - .02); gl.rotation.y = Math.PI; g.add(gl); const eastGlass=gl.clone();eastGlass.geometry=new THREE.PlaneGeometry(6,HH-.73);eastGlass.position.x=5;g.add(eastGlass);
  for (const s of [-1, 1]) box(.9, HH - .7, .1, 0xd8c8a8, s * (WX - .5), .6, DZ - .2); // rideaux
  solids.push({ x: 0, z: -DZ - .2, hw: WX, hd: .35, fixed: true }, { x: -4, z: DZ + .2, hw: 4, hd: .35, fixed: true }, { x: 5, z: DZ + .2, hw: 3, hd: .35, fixed: true }, { x: -WX - .2, z: 0, hw: .35, hd: DZ, fixed: true }, { x: WX + .2, z: 0, hw: .35, hd: DZ, fixed: true });
  }
  for (const y of [.1, 2.45]) box(WX * 2, .03, .02, 0xc8a24a, 0, y, -DZ + .012, { m: .5, r: .35 });
  const finish=palette?(m,id)=>tintHomeFurniture(m,palette,id):null;
  const M = (id, x, y, z, ry = 0, s = 1) => meuble(g, id, x, yBase + y, z, ry, { s, glow: .12, finish });
  const Rp = (fn, id, x, y, z, ry = 0, s = 1) => remplace(g, fn, id, x, yBase + y, z, ry, { s, glow: .12, finish });
  M('hotel_desserte', -WX + .3, 0, -1.6, Math.PI / 2); solids.push({ x: -WX + .3, z: -1.6, hw: .35, hd: .55, fixed: true });
  // entrée (mur ouest) : porte, paillasson, porte-manteau, interrupteur
  box(.1, 2.2, 1.1, 0x7a4a2a, -WX + .06, 0, 3.2); box(.04, .06, .2, 0xc8a860, -WX + .14, 1.05, 2.8, { m: .8, r: .3 });
  box(1.1, .02, .7, 0x5a4a3a, -WX + .8, 0, 3.2, { r: 1 });
  cyl(.03, .03, 1.8, 0x2a2a2a, -WX + .35, 0, 1.6); for (const [c, dy] of [[0x7a1a1e, 1.45], [0x2a3a5a, 1.55]]) box(.35, .7, .12, c, -WX + .45, dy - .55, 1.6);
  if(!visit){ const sw = box(.08, .12, .02, 0xf8f8f8, -WX + .02, 1.25, 2.35); sw.rotation.y = Math.PI / 2;
  const ex = label('Sortie · Rue du Petit-Chêne → gare', '#ffd36a', 'rgba(20,10,20,.85)', 3); ex.position.set(-WX + .4, yBase + 2.5, 3.2); g.add(ex); }
  // cuisine (mur nord, côté ouest) : frigo, plan de travail, évier, plaques, machine à café, placards
  box(.85, 1.95, .72, 0xe8ecef, -7.45, 0, -4.55, { m: .4, r: .3 }, true); box(.03, .6, .04, 0x9a9ea4, -7.1, 1.1, -4.18, { m: .9, r: .2 });
  solids.push({ x: -5.3, z: -4.62, hw: 1.85, hd: .5, fixed: true });
  const nk = g.children.length;
  box(3.4, .9, .65, 0x1f5244, -5.3, 0, -4.62); box(3.45, .05, .7, 0xefe6d2, -5.3, .9, -4.6);
  const oldK = g.children.slice(nk);
  meuble(g, 'hotel_commode', -6.45, yBase, -4.7, 0, { glow: .12, old: oldK, finish }); M('hotel_cuisiniere', -5.45, 0, -4.65); M('hotel_hotte', -5.45, 0, -4.78); M('hotel_evier', -4.5, 0, -4.65);
  M('hotel_garde_manger', -3.55, 0, -4.76); solids.push({ x: -3.55, z: -4.76, hw: .45, hd: .35, fixed: true });
  box(.26, .36, .3, 0x1a1a1a, -6.85, .88, -4.7, { m: .5, r: .3 }); cyl(.05, .05, .08, 0xf4f1ea, -6.85, .93, -4.52);
  const steam = []; for (let i = 0; i < 6; i++) { const s = new THREE.Mesh(new THREE.SphereGeometry(.05, 8, 6), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0, depthWrite: false })); s.position.set(-6.85, yBase + 1.1, -4.52); g.add(s); steam.push(s); }
  room.steam = steam;
  // table à manger, chaises et le bac à fruits (une banane et une pomme)
  const tx = -5.1, tz = -1.3;
  if(arrangement?.style!=='nacre'){
  Rp(() => { box(.82, .06, .82, 0x1a1a1a, tx, .68, tz); }, 'hotel_table_repas', tx, 0, tz);
  solids.push({ x: tx, z: tz, hw: 1.1, hd: .7, fixed: true });
  for (const [dx, dz] of [[0, -.72], [0, .72], [-.72, 0], [.72, 0]]) M('hotel_tabouret', tx + dx, 0, tz + dz);
  }
  const bac = new THREE.Group(); bac.position.set(tx + .15, yBase + .77, tz); g.add(bac); const wood = std(0xb08050, { r: .7 });
  const slat = (w, h, d, x, y, z) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), wood); m.position.set(x, y, z); bac.add(m); };
  slat(.46, .02, .32, 0, .01, 0); for (const s of [-1, 1]) { slat(.46, .12, .02, 0, .07, s * .15); slat(.02, .12, .32, s * .22, .07, 0); }
  const banane = new THREE.Group(); const bm = new THREE.Mesh(new THREE.TorusGeometry(.12, .026, 8, 18, 2.1), std(0xf2d43a, { r: .55 })); bm.scale.z = 1.2; banane.add(bm);
  const tip = new THREE.Mesh(new THREE.SphereGeometry(.014, 6, 5), std(0x3a2a12)); tip.position.set(.12 * Math.cos(2.1), .12 * Math.sin(2.1), 0); banane.add(tip);
  const stem = new THREE.Mesh(new THREE.CylinderGeometry(.01, .013, .04, 6), std(0x6a7a2a)); stem.position.set(.12, -.015, 0); banane.add(stem);
  banane.rotation.set(-Math.PI / 2 + .25, 0, .3); banane.position.set(-.08, .07, -.02); bac.add(banane);
  const pomme = new THREE.Group(); const pm = new THREE.Mesh(new THREE.SphereGeometry(.05, 14, 10), std(0xc8202a, { r: .35 })); pm.scale.y = .9; pomme.add(pm);
  const pst = new THREE.Mesh(new THREE.CylinderGeometry(.004, .005, .03, 5), std(0x4a3018)); pst.position.y = .05; pomme.add(pst);
  const leaf = new THREE.Mesh(new THREE.SphereGeometry(.015, 6, 4), std(0x3a8a2a)); leaf.scale.set(1.4, .3, .7); leaf.position.set(.015, .06, 0); pomme.add(leaf);
  pomme.position.set(.12, .06, .04); bac.add(pomme);
  for (const [c, x, z, r] of [[0xe8401a, .1, -.08, .032], [0xe8401a, .16, -.04, .03]]) { const m = new THREE.Mesh(new THREE.SphereGeometry(r, 10, 8), std(c, { r: .3 })); m.position.set(x, .045, z); bac.add(m); } // tomates cerises
  const car = new THREE.Mesh(new THREE.ConeGeometry(.018, .16, 8), std(0xf07a1a)); car.rotation.z = Math.PI / 2; car.position.set(-.02, .05, .09); bac.add(car);
  room.fruit = { pomme, banane, x: tx, z: tz };
  // salon : télé murale + meuble, console, canapé, table basse, tapis, bibliothèque, radio, lampadaire, plante
  function plante(x, z) { const p = new THREE.Group(); p.position.set(x, yBase, z); g.add(p); meuble(p, 'retro70_plant', 0, 0, 0, 0, { glow: .12 }); return p; }
  box(2.62, .04, .47, 0xc8a24a, .6, .08, -4.72, { m: .5, r: .35 });
  box(2.6, .5, .45, 0x2a2a2c, .6, 0, -4.72, {}, true);
  const tvc = document.createElement('canvas'); tvc.width = 512; tvc.height = 288; const tvx = tvc.getContext('2d'); const tvt = new THREE.CanvasTexture(tvc); tvt.colorSpace = THREE.SRGBColorSpace;
  box(1.9, 1.1, .06, 0x0a0a0a, .6, .95, -4.95, { m: .4, r: .3 });
  const scr = new THREE.Mesh(new THREE.PlaneGeometry(1.8, 1.0), new THREE.MeshBasicMaterial({ map: tvt, toneMapped: false })); scr.position.set(.6, yBase + 1.5, -4.91); g.add(scr);
  room.tv.cv = tvc; room.tv.x = tvx; room.tv.tex = tvt; drawTV(tvx, 512, 288, 0, room); tvt.needsUpdate = true;
  const tvL = new THREE.PointLight(0x8ab8ff, 0, 5, 2); tvL.position.set(.6, yBase + 1.4, -4.2); g.add(tvL); room.tv.light = tvL;
  const grabConsoleStart=g.children.length;
  box(.36, .06, .26, 0xf4f4f4, -.2, .5, -4.7, { r: .3 }); box(.3, .02, .02, 0x2a8ad8, -.2, .53, -4.56, { e: 0x2a8ad8, ei: 1.2 }); // console de jeux
  box(.14, .04, .09, 0x1a1a1a, .15, .5, -4.6); box(.14, .04, .09, 0x1a1a1a, .38, .5, -4.6);
  if(!visit){
    const old=g.children.slice(grabConsoleStart);
    homeGLB(g,'electronique/game-console.glb',-.2,yBase+.5,-4.70,.36,.16,.26,old.slice(0,2));
    homeGLB(g,'electronique/game-controller.glb',.15,yBase+.5,-4.60,.14,.09,.10,old.slice(2,3));
    homeGLB(g,'electronique/game-controller.glb',.38,yBase+.5,-4.60,.14,.09,.10,old.slice(3,4));
  }
  if(!arrangement){
  Rp(() => { box(2.2, .44, .95, 0x1f5244, .6, 0, -1.05); }, 'hotel_meridienne', .6, 0, -1.05, Math.PI, 1.15);
  solids.push({ x: .6, z: -1.05, hw: 1.3, hd: .65, fixed: true });
  Rp(() => { box(1.1, .04, .6, 0x1a1a1a, .6, .38, -2.7); }, 'hotel_table_basse', .6, 0, -2.7); solids.push({ x: .6, z: -2.7, hw: .8, hd: .5, fixed: true });
  cyl(.05, .04, .1, 0xf4f1ea, .3, .44, -2.6); box(.18, .02, .12, 0x2a2a2a, .9, .44, -2.8); // tasse, télécommande
  M('hotel_tapis', .6, .004, -2.2, 0, 1.8);
  }
  Rp(() => { box(.9, 1.82, .36, 0x1a1a1a, -2.5, 0, -4.8); }, 'hotel_bibliotheque', -2.5, 0, -4.78); solids.push({ x: -2.5, z: -4.8, hw: .6, hd: .35, fixed: true });
  box(.34, .2, .16, 0x3a2a1e, -2.2, 1.43, -4.64); const rd = cyl(.05, .05, .02, 0x9a9a9a, -2.27, 1.48, -4.55, { m: .7 }); rd.rotation.x = Math.PI / 2; room.radioLed = box(.03, .03, .01, 0x2a2a2a, -2.1, 1.55, -4.55, { e: 0x000000 });
  cyl(.04, .04, 1.7, 0x2a2a2a, 2.35, 0, -.35); const lsh = cyl(.18, .26, .32, 0xfff2d8, 2.35, 1.6, -.35, { e: 0xffd08a, ei: .7 });
  room.plants = [plante(-1.4, -4.6)];
  // chambre (côté est) : meuble-bibliothèque bas comme séparation, lit double, tables de nuit, lampes, armoire, tapis
  for (const z of [-4.35, -3.15, -1.95]) { M('hotel_commode', 3.3, 0, z, -Math.PI / 2); M('hotel_lampe', 3.3, .88, z); }
  solids.push({ x: 3.3, z: -3.15, hw: .38, hd: 1.8, fixed: true });
  const bx = 6.95, bz = -2.3;
  Rp(() => { box(2.1, .45, 1.75, 0x1f5244, bx, 0, bz); }, 'hotel_lit', bx, 0, bz, -Math.PI / 2); solids.push({ x: bx, z: bz, hw: 1.2, hd: 1.05, fixed: true });
  room.bed = { x: bx - .4, z: bz };
  for (const s of [-1, 1]) { M('hotel_chevet', WX - .3, 0, bz + s * 1.18, -Math.PI / 2); M('hotel_lampe', WX - .3, .62, bz + s * 1.18); }
  M('hotel_tapis', bx - .9, .004, bz, Math.PI / 2, 1.5);
  for (const x of [4.4, 5.2]) M('hotel_garde_manger', x, 0, -4.76); solids.push({ x: 4.8, z: -4.7, hw: .85, hd: .4, fixed: true });
  // coin douche (sud-est) : cabine en verre dépoli, lavabo et miroir
  M('douche_emeraude', 7.45, 0, 3.8, -Math.PI / 2, 1.1);
  solids.push({ x: 7.3, z: 3.6, hw: .75, hd: .75, fixed: true }); 
  const drops = []; for (let i = 0; i < 14; i++) { const s = new THREE.Mesh(new THREE.BoxGeometry(.01, .12, .01), new THREE.MeshBasicMaterial({ color: 0x9ad8ff, transparent: true, opacity: 0 })); s.position.set(7.6, yBase + 2, 3.6); g.add(s); drops.push(s); } room.drops = drops;
  M('vasque_emeraude', WX - .29, 0, 1.5, -Math.PI / 2); M('miroir_emeraude', WX - .03, 0, 1.5, -Math.PI / 2); solids.push({ x: WX - .29, z: 1.5, hw: .35, hd: .55, fixed: true });
  M('wc_emeraude', 5.6, 0, DZ - .5, Math.PI); solids.push({ x: 5.6, z: DZ - .5, hw: .3, hd: .4, fixed: true });
  // bureau devant la baie (côté ouest) et plantes à arroser
  const grabDeskStart=g.children.length;
  box(1.3, .05, .6, 0xe8e0d2, -2.6, .74, 3.9); for (const s of [-1, 1]) box(.05, .74, .55, 0xe8e0d2, -2.6 + s * .6, 0, 3.9); solids.push({ x: -2.6, z: 3.9, hw: .8, hd: .45, fixed: true });
  box(.36, .02, .24, 0x2a2a2a, -2.6, .77, 3.85, { m: .5 }); const lap = box(.36, .24, .01, 0x2a2a2a, -2.6, .78, 3.97, { e: 0x1d3a5a, ei: .6 });
  if(!visit){
    // Preserve laptop interaction; leave existing desktop as a working surface.
    homeGLB(g,'electronique/computer-mouse.glb',-2.25,yBase+.79,3.85,.07,.04,.12);
    homeGLB(g,'electronique/smartphone.glb',-2.98,yBase+.79,3.85,.08,.025,.16);
    const old=g.children.slice(grabDeskStart+1,grabDeskStart+3);
    homeGLB(g,'bureau/captains-desk.glb',-2.6,yBase,3.9,1.3,.735,.6,old);
  }
  M('hotel_tabouret', -2.6, 0, 3.3);
  for (const [x, z] of [[-5.6, 4.4], [2.2, 4.4]]) { room.plants.push(plante(x, z)); solids.push({ x, z, r: .45, y0: yBase, top: yBase + 1.2 }); }
  for (const p of room.plants) p.userData.s0 = 1;
  M('tableau_emeraude', -.9, .15, -DZ + .03); M('hotel_tableau', 2.35, 0, -DZ + .04); M('tableau_emeraude', 6.95 - 4.45, .15, -DZ + .03);
  // cadres (silhouettes, aucun vrai visage) et horloge
  room.frames = []; for (let i = 0; i < 3; i++) { const m = new THREE.Mesh(new THREE.PlaneGeometry(.55, .42), new THREE.MeshBasicMaterial({ map: frameTex(i, !visit && st().married) })); m.position.set(-WX + .03, yBase + 1.55, -2.4 + i * .8 - (i === 2 ? 0 : 0)); m.rotation.y = Math.PI / 2; g.add(m); room.frames.push(m); }
  const clk = canvasTex(128, 128, (x) => { x.fillStyle = '#fff'; x.beginPath(); x.arc(64, 64, 60, 0, 7); x.fill(); x.strokeStyle = '#222'; x.lineWidth = 5; x.stroke(); for (let i = 0; i < 12; i++) { const a = i / 12 * 7; x.fillStyle = '#222'; x.fillRect(64 + Math.cos(a) * 48 - 2, 64 + Math.sin(a) * 48 - 2, 4, 4); } });
  const cm = new THREE.Mesh(new THREE.CircleGeometry(.22, 24), new THREE.MeshBasicMaterial({ map: clk })); cm.position.set(-7.45, yBase + 2.3, -4.98); g.add(cm);
  room.hands = [0, 1].map(i => { const h = new THREE.Mesh(new THREE.BoxGeometry(.014, i ? .18 : .12, .01), new THREE.MeshBasicMaterial({ color: 0x111111 })); h.geometry.translate(0, (i ? .18 : .12) / 2, 0); h.position.set(-7.45, yBase + 2.3, -4.96); g.add(h); return h; });
  // lumières : plafonniers (éteignables) + lumière du jour par la baie
  room.ceil = []; for (const [x, z] of [[-5, -1.3], [.6, -2.2], [6, -2.2], [-2.5, 2.5]]) { const l = new THREE.PointLight(0xffe8c8, 1.8, 11, 1.4); l.position.set(x, yBase + HH - .25, z); g.add(l); room.ceil.push(l); const s = cyl(.25, .3, .08, 0xffffff, x, HH - .1, z, { e: 0xfff2d8, ei: 1 }); room.ceil.push(s); }
  const sun = new THREE.DirectionalLight(0xfff2dc, 1.1); sun.position.set(3, yBase + 8, 14); sun.target.position.set(0, yBase, 0); g.add(sun); g.add(sun.target); room.sun = sun;
  room.hemi = new THREE.HemisphereLight(0xfff6e8, 0x6a5a48, .85); g.add(room.hemi);
  if(!visit){
    // Terrasse privative : accès central, sol continu, garde-corps et mobilier hors passage.
    box(8,.18,4,0xb7b2a5,0,-.18,7,{r:.92});
    for(let x=-3.5;x<=3.5;x+=1)box(.018,.008,3.96,0x77736a,x,.001,7);
    for(let z=5.5;z<9;z+=.5)box(7.98,.008,.018,0x77736a,0,.001,z);
    box(8,.12,.12,0x41474b,0,1.03,8.94);box(8,.10,.10,0x41474b,0,.08,8.94);
    for(const x of [-3.94,3.94]){box(.12,.12,4,0x41474b,x,1.03,7);for(let z=5.2;z<9;z+=.36)box(.045,1.03,.045,0x51575a,x,0,z);}
    for(let x=-3.8;x<4;x+=.32)box(.045,1.03,.045,0x51575a,x,0,8.94);
    const patioOld=g.children.length;
    box(1.6,.08,.85,0x8e7154,-2.35,.72,7.2);for(const x of [-2.98,-1.72])for(const z of [6.9,7.5])box(.06,.72,.06,0x55595a,x,0,z);
    solids.push({x:-2.35,z:7.2,hw:1.1,hd:.85,fixed:true});
    homeGLB(g,'exterieur/patio-set.glb',-2.35,yBase,7.2,2.1,1.2,1.6,g.children.slice(patioOld));
    const grillOld=g.children.length;box(1.2,.9,.65,0x3b4245,2.75,0,8.1);box(1.24,.18,.69,0x757b7c,2.75,.9,8.1);
    solids.push({x:2.75,z:8.1,hw:.75,hd:.5,fixed:true});
    homeGLB(g,'exterieur/gas-grill.glb',2.75,yBase,8.1,1.25,1.25,.72,g.children.slice(grillOld));
    // Détails fixes, hors cheminement et sans modification des interactions.
    for(const side of [-1,1]){
      box(.035,.12,8.5,0xe2d6c3,side*(WX-.025),0,-.35);
    }
    box(15.8,.12,.035,0xd8c7ac,0,0,-DZ+.025);
    for(let xx=-6.65;xx<7.5;xx+=2.66){
      if(xx>-1.3&&xx<3.3)continue;
      box(2.48,.045,.26,0xd7cfc0,xx,.54,DZ-.10,{r:.68});
      box(.045,HH-.74,.12,0x686a6a,xx,.56,DZ-.09,{m:.25,r:.45});
    }
    box(1.38,.028,.64,0x9b7754,-2.6,.735,3.9,{r:.5});
    // Le portable et son interaction restent intacts : le plateau est sous son écran.
    // Éclairage d'accent discret, couplé à l'interrupteur existant.
    const accent=new THREE.PointLight(0xffddb2,.65,3.6,2);
    accent.position.set(-2.6,yBase+2.35,3.65);g.add(accent);room.ceil.push(accent);
  }
  if(visit)return {g,solids}; // Pas de PNJ, de récompenses ni d’état privé copiés.
  // Leïla
  const hm = makeHuman({ ...INES.look }); g.add(hm.g); room.ines = { hm, x: -4.2, z: -3.4, spot: 'cuisine' }; hm.g.position.set(-4.2, yBase, -3.4);
  room.inesSolid = { x: -4.2, z: -3.4, r: .45, y0: yBase, top: yBase + 2 }; solids.push(room.inesSolid);
  const inRoom = (x,z) => (Math.abs(x)<WX-.25 && z>-DZ+.25 && z<DZ-.25) || (x>.30 && x<1.70 && z>=DZ-.25 && z<=DZ+.5) || (x>-3.7 && x<3.7 && z>DZ+.15 && z<8.65);
  g.visible = false;
  // interactions (position, rayon, texte, action)
  room.items = [
    { x: -WX + .8, z: 3.2, r: 1.2, t: () => 'sortir · Rue du Petit-Chêne (gare en bas)', f: leaveHome },
    { x: -WX + .4, z: 2.35, r: .9, t: () => room.lights ? 'éteindre la lumière' : 'allumer la lumière', f: toggleLights },
    { x: room.bed.x - 1.3, z: bz, r: 1.5, t: () => (ENV.hour >= 20 || ENV.hour < 6) ? 'dormir jusqu’au matin' : 'faire une sieste', f: sleep },
    { x: tx, z: tz + 1.3, r: 1.1, t: fruitText, f: eatFruit }, { x: tx, z: tz - 1.1, r: 1.1, t: fruitText, f: eatFruit },
    { x: .6, z: -3.6, r: 1.1, t: () => room.tv.ch < 0 ? 'allumer la télé' : room.tv.ch === CH.length - 1 ? 'éteindre la télé' : 'chaîne suivante (' + CH[room.tv.ch + 1] + ')', f: tvNext },
    { x: .6, z: -1.9, r: .7, t: () => room.tv.ch < 0 ? 'allumer la télé (télécommande)' : 'zapper (' + CH[(room.tv.ch + 1) % CH.length] + ')', f: tvNext },
    { x: -.2, z: -3.9, r: .8, t: () => 'jouer à la console · Mes jeux (Foudre FC, Profesia…)', f: playConsole },
    { x: -2.2, z: -3.95, r: .9, t: () => radio ? 'couper la radio' : 'allumer la radio', f: () => { const on = radioToggle(); room.radioLed.material.emissive.setHex(on ? 0x3aff6a : 0); A.toast(on ? '📻 Radio Léman · musique douce' : 'Radio coupée'); } },
    { x: -7.45, z: -3.75, r: 1, t: () => 'ouvrir le frigo', f: fridge },
    { x: -6.85, z: -3.85, r: .8, t: () => 'faire un café', f: coffee },
    { x: 4.8, z: -3.9, r: 1, t: () => 'ouvrir l’armoire (tenues)', f: wardrobe },
    { x: 6.3, z: 2.4, r: 1, t: () => 'prendre une douche', f: shower },
    { x: WX - .9, z: 1.5, r: .8, t: () => 'se regarder dans le miroir', f: () => A.toast('Pas mal du tout. Leïla a bon goût.') },
    { x: -2.6, z: 3.2, r: .9, t: () => 'regarder l’ordinateur', f: laptop },
    { x: -5.6, z: 3.8, r: 1, t: () => 'arroser les plantes', f: water }, { x: 2.2, z: 3.8, r: 1, t: () => 'arroser les plantes', f: water }, { x: -1.4, z: -3.8, r: 1, t: () => 'arroser les plantes', f: water },
  ];
  Object.assign(sc, { g, solids, spawn: { x: -WX + 1.2, z: 3.2 }, door: { x: -WX + 1.2, z: 3.2 }, bed: { x: room.bed.x - 1.4, z: bz + .2 }, floor: (x, z) => inRoom(x, z) ? yBase : null, hAt: (x, z) => inRoom(x, z) ? 1 : null, piers: [] });
  sc.onTick = dt => tick(dt); sc.onEnter = () => enter(); sc.onLeave = () => onLeave();
  applyDay(); placeIness();
  return sc;
}

// ------------------------------------------------------------------ actions
function fruitText() { const f = st().fruit; return f.pomme ? 'manger la pomme 🍎' : f.banane ? 'manger la banane 🍌' : 'le bac est vide (Leïla en rachète demain)'; }
function eatFruit() {
  const f = st().fruit;
  if (f.pomme) { f.pomme = false; S.hp = Math.min(100, S.hp + 15); A.toast('🍎 Croquante ! +15 santé'); }
  else if (f.banane) { f.banane = false; S.hp = Math.min(100, S.hp + 15); S.stamina = 100; A.toast('🍌 La banane, parfait avant de sortir. +15 santé, endurance au max'); }
  else A.toast('Plus de fruits. Leïla en rachète demain matin.');
  applyDay(); keep();
}
function tvNext() { const t = R.tv; t.ch = t.ch >= CH.length - 1 ? -1 : t.ch + 1; t.zap = t.ch >= 0 ? .25 : 0; t.light.intensity = t.ch >= 0 ? 1.2 : 0; if (t.ch >= 0) A.toast('📺 ' + CH[t.ch]); drawTV(t.x, 512, 288, t.t); t.tex.needsUpdate = true; placeIness(); }
function toggleLights() { R.lights = !R.lights; for (const o of R.ceil) { if (o.isLight) o.intensity = R.lights ? 1.8 : 0; else o.material.emissiveIntensity = R.lights ? 1 : 0; } }
function fridge() {
  const L = ['un yaourt aux fraises', 'un morceau de gruyère', 'un reste de papet vaudois', 'une part de tarte aux pommes', 'un jus d’orange'];
  const n = L[Math.floor(Math.random() * L.length)]; S.hp = Math.min(100, S.hp + 20); A.toast('🧊 Tu prends ' + n + '. +20 santé');
}
let coffeeT = 0, showerT = 0;
function coffee() { coffeeT = 3.2; S.stamina = 100; A.toast('☕ Un ristretto bien serré. Endurance au maximum'); }
function shower() { showerT = 3.5; const f = document.getElementById('fade'); A.toast('🚿 Douche chaude… tu te sens comme neuf. +25 santé'); S.hp = Math.min(100, S.hp + 25); }
function wardrobe() {
  const h = A.pl.hm;
  if (h && h.angel && HERO_STYLES && HERO_STYLES.length) { const i = ((h.angel.style ?? 0) + 1) % HERO_STYLES.length; setHeroStyle(h, i); A.toast('👔 Tenue : ' + HERO_STYLES[i].name); return; }
  const o = [5, 0, 3, 2, 6]; const cur = o.indexOf(S.look.outfit); S.look.outfit = o[(cur + 1) % o.length]; A.rebuildPlayer && A.rebuildPlayer(); A.toast('👔 Nouvelle tenue');
}
function water() { const s = st(); s.plants = Math.min(6, (s.plants || 0) + 1); for (const p of R.plants) { const k = 1 + s.plants * .06; p.scale.setScalar(k); } A.toast(s.plants >= 6 ? '🌿 Les plantes sont magnifiques !' : '💧 Les plantes boivent. Elles poussent un peu'); keep(); }
function laptop() {
  const s = st(); const day = Math.floor(Date.now() / 864e5);
  if (s.mail !== day) { s.mail = day; addMoney(40, 'Petite annonce vendue'); A.toast('💻 Tu as vendu un vieux vélo sur une petite annonce : +40 CHF'); keep(); return; }
  A.toast('💻 Aucun nouveau message. Les nouvelles de Lausanne passent sur Léman TV.');
}
function playConsole() {
  const ov = document.createElement('div'); ov.id = 'appart-console';
  ov.style.cssText = 'position:fixed;inset:0;z-index:60;display:flex;align-items:center;justify-content:center;background:rgba(5,8,14,.72)';
  ov.innerHTML = '<div style="background:#14161c;border:1px solid #2a8ad8;border-radius:14px;padding:14px 16px;max-width:92vw;width:420px;color:#fff;font-family:Barlow Condensed,sans-serif"><b style="font-size:20px;letter-spacing:.04em">🎮 CONSOLE · CHOISIS UN JEU</b><button type="button" class="ac-mj" style="display:block;width:100%;margin-top:12px;padding:14px 10px;border-radius:10px;border:1px solid #f6e2b0;background:linear-gradient(180deg,#f1d08a,#c59a46);color:#1a1206;font:inherit;font-size:18px;font-weight:700;text-align:left">📺 Mes jeux<br><small style="font-weight:600;font-size:13px">Foudre FC Match 3D, Profesia, Monde parallèle, Légendes, Ordres</small></button><div class="ac-l" style="display:grid;grid-template-columns:1fr 1fr;gap:8px;margin:12px 0"></div><button type="button" class="ac-x" style="width:100%;padding:8px;border-radius:8px;border:0;background:#333;color:#fff;font:inherit">Fermer</button></div>';
  const G = [['vol', '🦸 Vol au-dessus du Léman'], ['garde', '⛪ Garde de la Cathédrale'], ['memo', '🃏 Mémoire des Jetons'], ['quiz', '❓ Quiz de Lausanne']];
  const l = ov.querySelector('.ac-l'); for (const [id, n] of G) { const b = document.createElement('button'); b.type = 'button'; b.textContent = n; b.style.cssText = 'padding:12px 8px;border-radius:9px;border:1px solid #2a8ad8;background:#1d2a3a;color:#fff;font:inherit;font-size:16px'; b.onclick = () => { ov.remove(); try { MONDES_DBG.startGame(id); consoleWatch = 1; } catch (e) { A.toast('La console ne démarre pas', true); } }; l.appendChild(b); }
  ov.querySelector('.ac-x').onclick = () => ov.remove();
  ov.querySelector('.ac-mj').onclick = () => { ov.remove(); openJeux(); };
  ['pointerdown', 'touchstart', 'click', 'keydown'].forEach(ev => ov.addEventListener(ev, e => e.stopPropagation()));
  document.body.appendChild(ov);
}
let consoleWatch = 0;
async function sleep() {
  const s = st(), night = ENV.hour >= 20 || ENV.hour < 6;
  fade(true); await wait(600);
  ENV.hour = night ? 7.5 : (ENV.hour + 3) % 24; S.hp = 100; S.stamina = 100;
  if (night) { s.fruit = { pomme: true, banane: true }; s.day = (s.day || 0) + 1; }
  applyDay(); placeIness(); const p = A.pl; p.x = R.bed.x - 1.4; p.z = R.bed.z + .3; p.y = Y + .3; p.vy = 0;
  keep(); await wait(700); fade(false);
  A.toast(night ? '☀️ Bonjour ! Nouvelle journée. Santé et endurance au maximum. Partie sauvegardée.' : '😴 Petite sieste. Santé et endurance au maximum. Partie sauvegardée.');
  if (night) setTimeout(() => A.say([{ who: INES.who, col: INES.col, txt: s.married ? 'Bonjour mon mari ! J’ai remis une banane et une pomme dans le bac. Bonne journée, mon héros.' : 'Bonjour toi ! J’ai racheté une banane et une pomme, elles sont dans le bac sur la table.' }]), 900);
}
function applyDay() { if (!R) return; const f = st().fruit; R.fruit.pomme.visible = !!f.pomme; R.fruit.banane.visible = !!f.banane; }
function placeIness() {
  if (!R) return; const I = R.ines, night = ENV.hour >= 22 || ENV.hour < 6.5;
  const sp = R.tv.ch >= 0 ? { x: 1.4, z: -1.15, spot: 'canape', ry: Math.PI } : night ? { x: 5.4, z: -.4, spot: 'chambre', ry: -Math.PI / 2 } : { x: -4.2, z: -3.4, spot: 'cuisine', ry: Math.PI / 2 };
  I.x = sp.x; I.z = sp.z; I.spot = sp.spot; I.hm.g.position.set(sp.x, Y, sp.z); I.hm.g.rotation.y = sp.ry; R.inesSolid.x = sp.x; R.inesSolid.z = sp.z;
}
function inesTalk() {
  const s = st(); s.talks = (s.talks || 0) + 1; keep();
  const L = s.married ? ['Mon mari ! Tu rentres tôt aujourd’hui ?', 'On regarde un film ce soir ? J’ai acheté du popcorn.', 'Fais attention à toi là-dehors. Je veux que tu rentres entier.', 'Je suis fière de toi. Même si tu voles au-dessus de la cathédrale en pleine nuit.']
    : ['Tu te plais ici ? C’est petit, mais la vue sur le lac est belle.', 'La gare est juste en bas : en cinq minutes tu es dans le train pour Vevey.', 'Il y a du café dans la machine. Et prends un fruit, hein !', 'Tu sais… je suis contente de t’avoir rencontré sous le Grand-Pont.', 'Si tu ramènes des sous, on pourra s’acheter un plus grand canapé.'];
  A.say([{ who: INES.who, col: INES.col, txt: L[s.talks % L.length] }]);
}
function propose() {
  const s = st(); if (S.money < 2000) { A.toast('Il te faut 2 000 CHF pour la bague', true); return; }
  addMoney(-2000, 'Bague de fiançailles');
  A.say([{ who: hero(), col: '#ffd36a', txt: 'Leïla… depuis que tu m’as trouvé sous le Grand-Pont, tout a changé. Tu veux m’épouser ?' }, { who: INES.who, col: INES.col, txt: 'Oh… OUI ! Oui, mille fois oui !' }, { who: INES.who, col: INES.col, txt: 'On fera la fête au bord du lac, à Ouchy. Et ici, ce sera pour toujours chez nous.' }], () => {
    s.married = true; keep(); R.frames[0].material.map = frameTex(0, true); R.frames[0].material.needsUpdate = true;
    A.toast('💍 Leïla est ta femme ! Une photo de mariage est accrochée au mur.'); A.shake && A.shake(.2);
  });
}

// ------------------------------------------------------------------ entrer, sortir, tick de la scène
function enter() {
  const s = st(); s.inside = true; s.visits = (s.visits || 0) + 1;
  A.pl.saveAt = nearGare(); keep();
  try { const o = A.objective && A.objective(); if (o && !/^Chez nous/.test(o)) prevObj = o; } catch (e) {}
  A.setObjective && A.setObjective('Chez nous · Rue du Petit-Chêne, au-dessus de la gare', 'À la maison');
  if (A.setYaw) A.setYaw(-Math.PI / 2);
  placeIness(); applyDay();
  if (!pendingWake && s.visits > 1) setTimeout(() => { if (!dialogOpen()) A.say([{ who: INES.who, col: INES.col, txt: s.married ? 'Te voilà, mon mari ! Viens, je t’ai gardé une place sur le canapé.' : ['Coucou ! Tu rentres déjà ?', 'Ah, te voilà ! Tu as faim ? Il y a des fruits sur la table.', 'Salut toi. Allume la télé si tu veux, la télécommande est sur la table basse.'][s.visits % 3] }]); }, 600);
}
let prevObj = null;
function onLeave() { const s = st(); s.inside = false; if (A.setObjective) A.setObjective(prevObj || 'Explore Lausanne', 'Objectif'); if (A.pl.saveAt && A.pl.saveAt.appart) A.pl.saveAt = null; if (radio) { radioToggle(); R.radioLed.material.emissive.setHex(0); } keep(); }
function nearGare() { return { x: -200, z: W.play + 8, appart: true }; }
function keep() { try { save(A.pl); } catch (e) {} }
async function leaveHome() {
  fade(true); await wait(450);
  let ok = false;
  try { const sc = await TRAINS_DBG.ensure('cff'); if (sc) { const d = setupDoor(sc); TRAINS_DBG.place(sc, d ? { x: d.x + d.nx * .9, z: d.z + d.nz * .9 } : sc.m2); if (d && A.setYaw) A.setYaw(Math.atan2(-d.nx, -d.nz)); ok = true; A.toast('🚉 Rue du Petit-Chêne · la gare est juste en bas, les trains partent des quais'); } } catch (e) { console.warn('appart sortie', e); }
  if (!ok) toLausanne(-200, W.play + 12, 'Lausanne · près de la gare');
  setTimeout(() => fade(false), 250);
}
export async function goHome(first) {
  fade(true); await wait(450);
  const sc = await goTo('appart', first ? SC.bed : null);
  setTimeout(() => fade(false), 300);
  return sc;
}
function tick(dt) {
  if (!R) return false; const p = A.pl, I = R.ines, d = Math.hypot(p.x - I.x, p.z - I.z), t = R.tv;
  // télé, horloge, café, douche
  t.t += dt; if (t.ch >= 0 || t.zap > 0) { t.zap = Math.max(0, t.zap - dt); t.acc = (t.acc || 0) + dt; if (t.acc > .08) { t.acc = 0; drawTV(t.x, 512, 288, t.t); t.tex.needsUpdate = true; t.light.intensity = 1 + Math.sin(t.t * 7) * .2; } }
  const h = ENV.hour; R.hands[0].rotation.z = -(h % 12) / 12 * Math.PI * 2; R.hands[1].rotation.z = -(h % 1) * Math.PI * 2;
  R.sun.intensity = h > 6 && h < 20 ? 1.1 * Math.sin((h - 6) / 14 * Math.PI) + .15 : .05; R.hemi.intensity = h > 6 && h < 20 ? .85 : .35;
  coffeeT = Math.max(0, coffeeT - dt); R.steam.forEach((s, i) => { const k = ((t.t * .6 + i / 6) % 1); s.position.y = Y + 1.1 + k * .5; s.position.x = -6.85 + Math.sin(k * 6 + i) * .03; s.material.opacity = coffeeT > 0 ? (1 - k) * .5 : 0; });
  showerT = Math.max(0, showerT - dt); R.drops.forEach((s, i) => { const k = ((t.t * 2 + i / 14) % 1); s.position.set(7.6 + Math.sin(i * 7) * .25, Y + 2 - k * 1.9, 3.6 + Math.cos(i * 5) * .25); s.material.opacity = showerT > 0 ? .7 : 0; });
  if (consoleWatch && MONDES_DBG && !MONDES_DBG.game) { consoleWatch = 0; const m = document.getElementById('mondes'); if (m) m.classList.add('hidden'); }
  // Leïla
  if (I.spot !== 'canape' && d < 5) I.hm.g.rotation.y += (Math.atan2(p.x - I.x, p.z - I.z) - I.hm.g.rotation.y) * .1;
  animate(I.hm, I.spot === 'canape' ? 'sit' : d < 3 && dialogOpen() ? 'talk' : 'idle', dt);
  if (A.busyUI() || document.getElementById('appart-console')) return true;
  if (d < 1.8) { const s = st();
    if (!s.married && (s.talks || 0) >= 3 && S.money >= 2000) { A.prompt('<b>E</b> 💍 demander Leïla en mariage (bague 2 000 CHF)', propose); return true; }
    A.prompt('<b>E</b> parler à Leïla' + (!s.married && (s.talks || 0) >= 3 ? ' · 💍 bague : 2 000 CHF' : ''), inesTalk); return true; }
  let best = null, bd = 1e9; for (const it of R.items) { const dd = Math.hypot(p.x - it.x, p.z - it.z); if (dd < it.r && dd < bd) { bd = dd; best = it; } }
  if (best) { A.prompt('<b>E</b> ' + best.t(), best.f); return true; }
  return true;
}

// ------------------------------------------------------------------ la rencontre avec Leïla (début de l'histoire)
let meet = null, pendingWake = false, idle = 0, last = 0, resumed = false;
function canStart() {
  const p = A.pl; if (S.state !== 'play' || !S.sup || !S.sup.intro28) return false;
  if (window.__HUB_BUSY || window.__APPART_HOLD || (window.__JEUX && window.__JEUX.isOpen()) || (window.__HUB && window.__HUB.hubOpen())) return false; // __APPART_HOLD : un autre module retient la rencontre
  if (dialogOpen() || A.busyUI() || A.inside() || trCur() || p.car || p.fly || WANTED.level > 0) return false;
  try { if (mondesActive && mondesActive()) return false; } catch (e) {}
  if (document.body.classList.contains('prologue') || document.querySelector('#title:not(.hidden)') || document.querySelector('#editor:not(.hidden)')) return false;
  return true;
}
function startMeet() {
  const p = A.pl, yaw = A.yaw ? A.yaw() : 0, fx = -Math.sin(yaw), fz = -Math.cos(yaw);
  let q = { x: p.x + fx * 2.2, z: p.z + fz * 2.2 }; try { q = A.snapToWalk(q.x, q.z); if (Math.hypot(q.x - p.x, q.z - p.z) > 6) q = { x: p.x + fx * 2.2, z: p.z + fz * 2.2 }; } catch (e) {}
  const hm = makeHuman({ ...INES.look }); const y = groundAt(q.x, q.z, p.y + 1); hm.g.position.set(q.x, y, q.z); hm.g.rotation.y = Math.atan2(p.x - q.x, p.z - q.z); scene.add(hm.g);
  meet = { hm, t: 0 }; if (A.setYaw) A.setYaw(Math.atan2(-(q.x - p.x), -(q.z - p.z)));
  const H = hero(), I = { who: INES.who, col: INES.col }, M = { who: H, col: '#ffd36a' };
  const hour0 = ENV.hour; ENV.hour = 21.5;
  A.say([
    { ...I, txt: 'Hé… ça va ? Tu es tout pâle. Je t’ai vu sortir de nulle part, sous le Grand-Pont.' },
    { ...M, txt: 'Je… je ne sais plus trop où je suis. C’est Lausanne, ici ?' },
    { ...I, txt: 'Oui, Lausanne. Moi c’est Leïla. Et toi, tu n’as nulle part où dormir, hein ?' },
    { ...M, txt: 'Nulle part. Pas d’appart, pas d’amis. Juste… ces drôles de pouvoirs.' },
    { ...I, txt: 'Écoute. J’habite à la Rue du Petit-Chêne, juste au-dessus de la gare. Il y a de la place. Viens dormir chez moi ce soir.' },
    { ...M, txt: 'Tu ferais ça pour un inconnu ? Merci, Leïla.' },
    { ...I, txt: 'Allez, viens. Et ne me fais pas regretter ma gentillesse, hein !' },
  ], () => sleepAtInes());
}
// v50 : la nuit chez Leïla puis le réveil à l'appartement ; appelable seul par un autre module (ex. une autre rencontre)
async function sleepAtInes() {
  const I = { who: INES.who, col: INES.col };
  {
    fade(true); await wait(700);
    if (meet) { scene.remove(meet.hm.g); meet = null; }
    const s = st(); if (s.met && pendingWake) return; s.met = true; pendingWake = true;
    const card = document.createElement('div'); card.style.cssText = 'position:fixed;inset:0;z-index:70;display:flex;align-items:center;justify-content:center;flex-direction:column;color:#fff;font-family:Barlow Condensed,sans-serif;text-align:center;pointer-events:none;opacity:0;transition:opacity .6s';
    card.innerHTML = '<small style="letter-spacing:.3em;color:#ff9ac8">LA NUIT SUIVANTE</small><b style="font-size:clamp(26px,6vw,46px);margin:6px 0">Rue du Petit-Chêne</b><span style="opacity:.8">Juste au-dessus de la gare de Lausanne</span>';
    document.body.appendChild(card); requestAnimationFrame(() => card.style.opacity = 1);
    await wait(2300); ENV.hour = 7.6; s.fruit = { pomme: true, banane: true };
    try { const sc = await goTo('appart', SC.bed || null); if (sc && SC.bed) { const p = A.pl; p.x = SC.bed.x; p.z = SC.bed.z; if (A.setYaw) A.setYaw(-Math.PI / 2); }
    placeIness(); } catch (e) { console.warn('appart réveil', e); }
    card.style.opacity = 0; setTimeout(() => card.remove(), 700); fade(false);
    setTimeout(() => { pendingWake = false;
      A.say([
        { ...I, txt: 'Bonjour toi ! Bien dormi ? Le lit est confortable, hein ?' },
        { ...I, txt: 'J’ai mis des fruits dans le bac sur la table : une banane et une pomme. Sers-toi.' },
        { ...I, txt: 'Tu sais quoi ? Reste ici. C’est chez nous maintenant. Ton premier appartement à Lausanne !' },
        { ...I, txt: 'Il y a la télé, la console, la radio, du café… Fais comme chez toi. La gare est juste en bas.' },
      ], () => { A.toast('🏠 Ton premier appartement ! Lit, télé, console, radio, café, frigo, douche, armoire… Le bouton Maison du menu te ramène ici.'); keep(); });
    }, 900);
  }
}
function loop(now) {
  requestAnimationFrame(loop);
  const dt = Math.min(.1, (now - (last || now)) / 1000); last = now;
  if (!A) return;
  if (S.state !== 'play') { idle = 0; resumed = false; return; }
  if (meet) { const p = A.pl; meet.hm.g.rotation.y = Math.atan2(p.x - meet.hm.g.position.x, p.z - meet.hm.g.position.z); animate(meet.hm, dialogOpen() ? 'talk' : 'idle', dt); return; }
  if (S.sup && !S.sup.intro28 && S.sup.appart && S.sup.appart.met) S.sup.appart = undefined; // nouvelle partie : on recommence l'histoire
  const s = st();
  // une partie sauvegardée à la maison reprend à la maison
  if (!resumed) { resumed = true; if (s.met && s.inside && !trCur() && !A.inside()) { idle = -99; goHome().then(() => { idle = 0; }); return; } }
  if (!s.met) { if (canStart()) idle += dt; else idle = 0; if (idle > 2.2) { idle = 0; startMeet(); } }
}

// ------------------------------------------------------------------ bouton « Maison » (menu du haut)
function homeButton() {
  const tb = document.getElementById('topbtns'); if (!tb || document.getElementById('btn-home')) return;
  const b = document.createElement('button'); b.className = 'tb'; b.id = 'btn-home'; b.type = 'button'; b.textContent = 'Maison';
  b.onclick = e => { e.stopPropagation(); goHomeBtn(); }; tb.appendChild(b);
}
function goHomeBtn() {
  if (S.state !== 'play') return; const s = st();
  if (!s.met) { A.toast('Tu n’as pas encore de chez-toi… continue l’histoire.', true); return; }
  if (trCur() && trCur().id === 'appart') { A.toast('Tu es déjà à la maison 🏠'); return; }
  if (WANTED.level > 0) { A.toast('La Garde Lémanique te suit : sème-la avant de rentrer à la maison', true); return; }
  if (A.inside() || dialogOpen() || A.pl.fly) { A.toast('Termine d’abord ce que tu fais, puis rentre à la maison', true); return; }
  try { if (mondesActive && mondesActive()) { A.toast('Reviens d’abord à notre époque', true); return; } } catch (e) {}
  goHome().then(() => A.toast('🏠 Retour à la maison, Rue du Petit-Chêne'));
}

export function initAppart(api) {
  A = api;
  SC = registerScene('appart', { name: 'Chez nous', Y, build: sc => build(sc) });
  try { const c = TRAINS_DBG.SC.cff; if (c) { const prev = c.onTick; c.onTick = dt => cffTick(c) || (prev ? prev(dt) : false); } } catch (e) { console.warn('appart', e); }
  homeButton();
  requestAnimationFrame(loop);
}
export const APPART_DBG = { get TRD() { return TRAINS_DBG; }, findDoor, DOOR_PT, get meet() { return meet; }, st, goHome, leaveHome, startMeet, sleepAtInes, get R() { return R; }, get door() { return door; }, tvNext, sleep, eatFruit, propose, toggleLights, playConsole, get SC() { return SC; } };
window.__APPART = APPART_DBG;
