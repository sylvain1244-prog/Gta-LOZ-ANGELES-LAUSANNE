import {furnishFamily} from './family-interior.js';
// v45 : chez toi, à Villeneuve. On entre chez ton père (tour bleue, Route d'Arvel 18) et chez ta mère
// (Route de Carroz-Derrière 13). Une porte avec une enseigne au pied de chaque immeuble ; l'appartement est une petite
// scène à part (comme la Villa Moretti). Aucune activité de gang dans ces appartements.
// L'intérieur n'est pas une copie des vrais logements : c'est un appartement simple et chaleureux.
import { THREE, scene } from './core.js';
import { S, save } from './game.js';
import { makeHuman, animate } from './human.js';
import { ENV } from './env.js';
import { registerScene, goTo, trCur, backdrop, label, TR_HOOKS } from './trains.js';
import { initAppart } from './appart.js'; // v49 : notre premier appartement près de la gare (rencontre avec Leïla)
import { initMaison } from './maison.js'; // v55 : la vie avec Leïla (façon Sims), nos 2 chats, le garage et notre voiture
import { initHub } from './hub.js'; // v50 : menu principal défilant (Mode Histoire en avant, modes de jeu)

let A = null;
const HOMES = {
  papa: { id: 'papa', key: 'arvel18', pt: [522, 303], name: 'Chez Pedro', addr: "Route d'Arvel 18 · tour bleue", Y: 5600, wall: '#eef2f4', floor: '#a88a64', who: 'Pedro', col: '#7ac8f0',
    look: { skin: 1, hair: 1, hairCol: 7, beard: 1, build: 2, outfit: 1, glasses: 0 },
    hello: ['Te voilà ! Entre, entre. Tu as vu la vue ? D’ici on voit tout le lac jusqu’à Lausanne.', 'Assieds-toi. Je fais un café.'],
    again: ['Tu repasses ? Ça me fait plaisir.', 'Tu manges quelque chose ? Le frigo est plein.', 'Fais attention à toi en ville, hein.'],
    act: 'te reposer sur le canapé', actDone: 'Tu fais une sieste devant le lac. Santé et endurance au maximum. Partie sauvegardée.' },
  maman: { id: 'maman', key: 'carroz13', pt: [585, 248], name: 'Chez Virginie', addr: 'Route de Carroz-Derrière 13', Y: 6000, wall: '#f6efe2', floor: '#b48a5e', who: 'Virginie', col: '#f0a8c8',
    look: { skin: 1, body: 1, hair: 4, hairCol: 2, build: 1, outfit: 3, glasses: 0 },
    hello: ['Mon chéri ! Enlève tes chaussures et viens à table, c’est prêt.', 'Tu as maigri, toi. Mange.'],
    again: ['Il reste du gratin, je te réchauffe une assiette ?', 'Tu as appelé ton père ?', 'Prends une veste, il fait frais au bord du lac.'],
    act: 'manger à table', actDone: 'Un bon repas fait maison. Santé et endurance au maximum. Partie sauvegardée.' },
};
const ST = (() => { try { return JSON.parse(localStorage.getItem('lzs-famille') || '{}'); } catch (e) { return {}; } })();
const keep = () => { try { localStorage.setItem('lzs-famille', JSON.stringify(ST)); } catch (e) {} };
const LK = o => Object.assign({ skin: 1, hair: 0, hairCol: 0, beard: 0, build: 1, outfit: 0, shoes: 0, watch: false, chain: false, body: 0, hat: 0, glasses: 0, face: true }, o);
const std = (c, o = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: o.r ?? .75, metalness: o.m ?? 0, ...(o.e ? { emissive: o.e, emissiveIntensity: o.ei ?? 1 } : {}) });
const inPoly = (p, x, z) => { let c = false; for (let i = 0, j = p.length - 1; i < p.length; j = i++) { const [xi, zi] = p[i], [xj, zj] = p[j]; if ((zi > z) !== (zj > z) && x < (xj - xi) * (z - zi) / (zj - zi) + xi) c = !c; } return c; };

// ------------------------------------------------------------------ porte au pied de l'immeuble (dans la scène Villeneuve)
function findDoor(sc, pt) {
  const polys = sc.solids.filter(s => s.poly && s.bb[0] - 25 < pt[0] && s.bb[1] + 25 > pt[0] && s.bb[2] - 25 < pt[1] && s.bb[3] + 25 > pt[1]);
  if (!polys.length) return null;
  const dist = s => inPoly(s.poly, pt[0], pt[1]) ? 0 : Math.min(...s.poly.map(q => Math.hypot(q[0] - pt[0], q[1] - pt[1])));
  // l'immeuble le plus haut parmi ceux qui contiennent (ou touchent presque) le point de repère
  const cand = polys.filter(s => dist(s) < 6).sort((a, b) => (b.top - b.y0) - (a.top - a.y0));
  const b = cand[0] || polys.sort((a, c) => dist(a) - dist(c))[0];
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
function dressDoor(sc, H, d) {
  const y = sc.floor(d.x, d.z) ?? sc.Y, ang = Math.atan2(d.nx, d.nz), g = new THREE.Group(); g.name = 'porte-' + H.id;
  const fr = new THREE.Mesh(new THREE.BoxGeometry(1.6, 2.5, .16), std(0x3a3e44, { m: .5, r: .4 })); fr.position.set(d.wx, y + 1.25, d.wz); fr.rotation.y = ang; g.add(fr);
  const lf = new THREE.Mesh(new THREE.BoxGeometry(1.2, 2.25, .05), std(0x9fc3d6, { r: .1, m: .3 })); lf.position.set(d.wx + d.nx * .06, y + 1.14, d.wz + d.nz * .06); lf.rotation.y = ang; g.add(lf);
  const lamp = new THREE.Mesh(new THREE.SphereGeometry(.12, 10, 8), new THREE.MeshBasicMaterial({ color: 0xffe2a0 })); lamp.position.set(d.wx + d.nx * .2, y + 2.75, d.wz + d.nz * .2); g.add(lamp);
  const lb = label('🏠 ' + H.name, H.col, 'rgba(10,14,22,.85)', 3); lb.position.set(d.x, y + 3.4, d.z); g.add(lb);
  const ring = new THREE.Mesh(new THREE.RingGeometry(.8, 1.05, 28).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: new THREE.Color(H.col), transparent: true, opacity: .6, depthWrite: false, side: THREE.DoubleSide })); ring.position.set(d.x, y + .06, d.z); g.add(ring);
  const brick=std(H.id==='papa'?0x637e8a:0x8e8f76,{r:.9}),foliage=std(0x53714a,{r:.93}),path=std(0xb1a490,{r:.94});
  const mat=new THREE.Mesh(new THREE.PlaneGeometry(1.32,2.45).rotateX(-Math.PI/2),path);
  mat.rotation.y=ang;mat.position.set(d.x,y+.065,d.z);g.add(mat);
  for(const s of [-1,1]){
    const x=d.x-d.nz*1.45*s,z=d.z+d.nx*1.45*s,Y=sc.floor(x,z)??y;
    if(sc.solids.some(o=>o.poly&&inPoly(o.poly,x,z)))continue;
    const p=new THREE.Mesh(new THREE.BoxGeometry(.57,.51,.61),brick);p.position.set(x,Y+.26,z);g.add(p);
    const f=new THREE.Mesh(new THREE.IcosahedronGeometry(.37,1),foliage);f.position.set(x,Y+.7,z);g.add(f);
  }
  sc.g.add(g); H.door = { ...d, y, ang }; H.ring = ring;
}

// ------------------------------------------------------------------ l'appartement (petite scène)
const W0 = 6, D0 = 4.6, H0 = 2.7;
function room(sc, H) {
  const Y = sc.Y, g = new THREE.Group(); g.name = 'appart-' + H.id; scene.add(g); const solids = [];
  backdrop(g, Y - (H.id === 'papa' ? 38 : 12), true, H.id === 'papa' ? 7 : 3);
  const box = (w, h, d, c, x, y, z, o = {}, solid = false) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), typeof c === 'object' ? c : std(c, o)); m.position.set(x, Y + y + h / 2, z); if (o.ry) m.rotation.y = o.ry; g.add(m); if (solid) solids.push({ x, z, hw: w / 2 + .12, hd: d / 2 + .12, y0:Y+y, top:Y+y+h, fixed: true }); return m; };
  // sol en parquet, murs, plafond ; le mur sud est une grande fenêtre sur le lac
  const parq = (() => { const c = document.createElement('canvas'); c.width = c.height = 256; const x = c.getContext('2d'); x.fillStyle = H.floor; x.fillRect(0, 0, 256, 256); for (let i = 0; i < 256; i += 32) for (let j = 0; j < 256; j += 128) { x.fillStyle = `rgba(0,0,0,${.04 + ((i * 7 + j) % 5) * .02})`; x.fillRect(i, j + (i / 32 % 2) * 64, 30, 126); } const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(3, 2); return t; })();
  const fl = new THREE.Mesh(new THREE.PlaneGeometry(W0 * 2, D0 * 2).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ map: parq, roughness: .6 })); fl.position.y = Y; g.add(fl);
  const wm = std(H.wall, { r: .9 });
  for (const [w, x, z, ry] of [[W0 * 2, 0, -D0, 0], [D0 * 2, -W0, 0, Math.PI / 2], [D0 * 2, W0, 0, -Math.PI / 2]]) { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, H0), wm); m.position.set(x, Y + H0 / 2, z); m.rotation.y = ry; g.add(m); }
  const ce = new THREE.Mesh(new THREE.PlaneGeometry(W0 * 2, D0 * 2).rotateX(Math.PI / 2), std(0xf8f6f0, { r: .95 })); ce.position.y = Y + H0; g.add(ce);
  box(W0 * 2, .5, .2, 0xf2f0ea, 0, 0, D0); for (let x = -W0; x <= W0 + .01; x += 2.4) box(.1, H0 - .5, .14, 0xf2f0ea, x, .5, D0); box(W0 * 2, .15, .2, 0xf2f0ea, 0, H0 - .15, D0);
  const gl = new THREE.Mesh(new THREE.PlaneGeometry(W0 * 2, H0 - .65), new THREE.MeshStandardMaterial({ color: 0xcfe8ff, transparent: true, opacity: .12, roughness: .05, depthWrite: false })); gl.position.set(0, Y + .5 + (H0 - .65) / 2, D0 - .02); gl.rotation.y = Math.PI; g.add(gl);
  solids.push({ x: 0, z: -D0 - .2, hw: W0, hd: .35, fixed: true }, { x: 0, z: D0 + .2, hw: W0, hd: .35, fixed: true }, { x: -W0 - .2, z: 0, hw: .35, hd: D0, fixed: true }, { x: W0 + .2, z: 0, hw: .35, hd: D0, fixed: true });
  // porte d'entrée (mur ouest) et sortie
  box(.1, 2.15, 1.05, 0x6a4a30, -W0 + .06, 0, -2.6); const ex = label('Sortie · ' + H.addr, '#ffd36a', 'rgba(20,10,20,.85)', 2.6); ex.position.set(-W0 + .4, Y + 2.45, -2.6); g.add(ex);
  // salon : canapé, table basse, tapis, télé, plante, lampadaire
  const sofa = H.id === 'papa' ? 0x4a5a6a : 0x9a6a5a;
  box(3, .45, 1, sofa, 2.6, 0, -D0 + .7, {}, true); box(3, .5, .25, sofa, 2.6, .45, -D0 + .25); for (const s of [-1, 1]) box(.25, .7, 1, sofa, 2.6 + s * 1.4, 0, -D0 + .7);
  const rug = new THREE.Mesh(new THREE.PlaneGeometry(3.4, 2.2).rotateX(-Math.PI / 2), std(H.id === 'papa' ? 0x2a4a6a : 0xb04a4a, { r: 1 })); rug.position.set(2.6, Y + .01, -1.2); g.add(rug);
  box(1.4, .38, .7, 0x5a3a24, 2.6, 0, -1.4, { r: .5 }, true);
  box(2.2, .5, .45, 0x2a2a2a, 2.6, 0, 1.2, {}, true); const tv = box(1.8, 1, .06, 0x111111, 2.6, .55, 1.3); tv.material = std(0x0a0e14, { e: 0x2a4a7a, ei: .4 });
  box(.4, .4, .4, 0x8a5a3a, W0 - .6, 0, -D0 + .6); const pl = new THREE.Mesh(new THREE.SphereGeometry(.45, 10, 8), std(0x3a7a3a)); pl.position.set(W0 - .6, Y + .85, -D0 + .6); g.add(pl);
  box(.05, 1.6, .05, 0x222222, W0 - .5, 0, 3.6); const lp = new THREE.Mesh(new THREE.CylinderGeometry(.15, .25, .3, 12, 1, true), std(0xfff2d8, { e: 0xffd08a, ei: .8 })); lp.position.set(W0 - .5, Y + 1.7, 3.6); g.add(lp);
  // coin repas et cuisine
  box(1.6, .06, .9, 0x7a5a3a, -2, .74, .6, { r: .5 }); for (const [x, z] of [[-2.7, .2], [-1.3, .2], [-2.7, 1], [-1.3, 1]]) box(.06, .74, .06, 0x5a3a24, x, 0, z); solids.push({ x: -2, z: .6, hw: 1, hd: .65, fixed: true });
  for (const [x, z, r] of [[-2.5, -.15, 0], [-1.5, -.15, 0], [-2.5, 1.35, Math.PI], [-1.5, 1.35, Math.PI]]) { box(.42, .45, .42, 0x5a3a24, x, 0, z); box(.42, .5, .05, 0x5a3a24, x, .45, z + (r ? .2 : -.2)); }
  box(3.6, .9, .6, 0xe8e4dc, -3.4, 0, -D0 + .32, {}, true); box(3.7, .04, .65, 0x3a3a3a, -3.4, .9, -D0 + .32); box(3.6, .7, .35, 0xe8e4dc, -3.4, 1.5, -D0 + .18);
  if (H.id === 'maman') { const pot = new THREE.Mesh(new THREE.CylinderGeometry(.2, .18, .22, 14), std(0xb04a2a, { m: .3 })); pot.position.set(-3.6, Y + 1.04, -D0 + .35); g.add(pot);
    const dish = new THREE.Mesh(new THREE.BoxGeometry(.5, .08, .35), std(0xe8c070)); dish.position.set(-2, Y + .81, .6); g.add(dish);
    for (const [x, c] of [[4.6, 0xe85a8a], [5.1, 0xf0d040]]) { const f = new THREE.Mesh(new THREE.SphereGeometry(.16, 8, 6), std(c)); f.position.set(x, Y + .95, D0 - .3); g.add(f); box(.3, .25, .2, 0xb04a2a, x, .5, D0 - .3); } box(1.6, .5, .25, 0xf2f0ea, 4.85, 0, D0 - .3); }
  // cadres de photos de famille (silhouettes floues, aucun vrai visage)
  for (let i = 0; i < 4; i++) { const c = document.createElement('canvas'); c.width = 96; c.height = 72; const x = c.getContext('2d'); x.fillStyle = ['#cfe0ea', '#f0d8b8', '#d8e8c8', '#e8c8d8'][i]; x.fillRect(0, 0, 96, 72); x.fillStyle = 'rgba(60,50,40,.55)'; for (let k = 0; k < 2 + i % 2; k++) { x.beginPath(); x.arc(28 + k * 22, 30, 9, 0, 7); x.fill(); x.fillRect(19 + k * 22, 40, 18, 32); }
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; const m = new THREE.Mesh(new THREE.PlaneGeometry(.5, .38), new THREE.MeshBasicMaterial({ map: t })); m.position.set(-W0 + .03, Y + 1.5 + (i % 2) * .5, .6 + Math.floor(i / 2) * .7); m.rotation.y = Math.PI / 2; g.add(m); }
  H.furnished=furnishFamily(THREE,{g,Y,box},H);
  for(const [x,z,tint] of [[-3.8,2.8,0xffe0ad],[4,2.7,H.id==='papa'?0xffd393:0xffe5c1],[1.6,-1.4,0xffe9c6]]){
    const l=new THREE.PointLight(tint,1.25,7.5,1.8);l.position.set(x,Y+2.43,z);g.add(l);
    box(.42,.09,.42,0xffe5b7,x,2.53,z,{e:0xffd09b,ei:.8});
  }
  const L1 = new THREE.PointLight(0xffe8c8, 2.6, 22, 1.2); L1.position.set(0, Y + 2.4, 0); g.add(L1); g.add(new THREE.HemisphereLight(0xfff6e8, 0x6a5a48, .9));
  // le parent
  const hm = makeHuman(LK(H.look)); hm.g.position.set(-1.6, Y, -1.6); hm.g.rotation.y = Math.PI / 2; g.add(hm.g); solids.push({ x: -1.6, z: -1.6, r: .45, y0: Y, top: Y + 2 });
  H.npc = { hm, x: -1.6, z: -1.6 };
  const inRoom = (x, z) => Math.abs(x) < W0 - .25 && Math.abs(z) < D0 - .25;
  g.visible = false;
  Object.assign(sc, { g, solids, spawn: { x: -W0 + 1, z: -2.6 }, door: { x: -W0 + 1, z: -2.6 }, floor: (x, z) => inRoom(x, z) ? Y : null, hAt: (x, z) => inRoom(x, z) ? 1 : null, piers: [] });
  sc.onTick = dt => tick(H, dt); sc.onEnter = () => enter(H);
  return sc;
}
function enter(H) {
  const first = !ST[H.id]; ST[H.id] = (ST[H.id] || 0) + 1; keep();
  A.setObjective && A.setObjective(H.name + ' · ' + H.addr, 'À la maison');
  setTimeout(() => {if(trCur()?.id!==H.id||A.busyUI())return; A.say([{ who: H.who, col: H.col, txt: first ? H.hello[0] : H.again[(ST[H.id] - 2) % H.again.length] }, ...(first ? [{ who: H.who, col: H.col, txt: H.hello[1] }] : [])]);}, 500);
}
async function exit(H) {
  if(H.leaving)return;H.leaving=true;
  try{
    const sc=await goTo('villeneuve');if(!sc)return;
    prepareDoor(sc,H);
    const d=H.door;if(!d)return;
    const p=A.pl;p.x=d.x+d.nx*1.85;p.z=d.z+d.nz*1.85;p.y=(sc.floor(p.x,p.z)??sc.Y)+.3;p.vy=0;
    p.hm?.g.position.set(p.x,p.y,p.z);
    A.setYaw?.(Math.atan2(-d.nx,-d.nz));A.commitPosition?.();
  }finally{H.leaving=false;}
}
function tick(H, dt) {
  const p = A.pl, n = H.npc, sc = HOMES[H.id].sc, d = Math.hypot(p.x - n.x, p.z - n.z);
  if (d < 5) n.hm.g.rotation.y += (Math.atan2(p.x - n.x, p.z - n.z) - n.hm.g.rotation.y) * .1;
  animate(n.hm, d < 3 ? 'talk' : 'idle', dt);
  if (A.busyUI()) return true;
  if (Math.hypot(p.x - sc.spawn.x, p.z - sc.spawn.z) < 1.3) { A.prompt('<b>E</b> sortir · ' + H.addr, () => exit(H)); return true; }
  if (d < 1.8) { A.prompt('<b>E</b> parler · ' + H.who, () => A.say([{ who: H.who, col: H.col, txt: H.again[Math.floor(Math.random() * H.again.length)] }])); return true; }
  if(!p.fly)for(const a of H.furnished?.actions||[])if(Math.hypot(p.x-a.at[0],p.z-a.at[1])<1.25){
    A.prompt('<b>E</b> '+(typeof a.txt==='function'?a.txt():a.txt),()=>{const m=a.run();if(m)A.toast(m);});return true;
  }
  const act = H.furnished?.P.rest || (H.id === 'papa' ? [2.6, -2.6] : [-2, -.6]);
  if (Math.hypot(p.x - act[0], p.z - act[1]) < 1.4) { A.prompt('<b>E</b> ' + H.act, () => { S.hp = 100; S.stamina = 100; ENV.hour = (ENV.hour + 2) % 24; try { save(p); } catch (e) {} A.toast(H.actDone); }); return true; }
  return true;
}

// ------------------------------------------------------------------ branchement
function prepareDoor(sc,H) {
  if(H.door!==undefined)return;
  H.door=null;
  const L=(sc.data&&sc.data.landmarks)||sc.landmarks,pt=H.pt||sc.riv?.P[H.key]||L?.[H.key];
  if(!pt)return;
  const d=findDoor(sc,pt);if(!d)return;
  dressDoor(sc,H,d);
  sc.map?.icons.push({id:'home_'+H.id,x:d.x,z:d.z,t:'🏠',name:H.name,col:'#34746b',big:true});
}
function cityHook(sc) {
  if (sc.id !== 'villeneuve') return false;
  for (const H of Object.values(HOMES)) {
    try{prepareDoor(sc,H);}catch(e){console.warn('famille',e);}
    const d = H.door; if (!d) continue; const p = A.pl;
    if (H.ring) H.ring.material.opacity = .35 + Math.abs(Math.sin(performance.now() / 600)) * .4;
    if (Math.hypot(p.x - d.x, p.z - d.z) < 1.5 && !p.car && !p.fly && Math.abs(p.y-d.y)<2.2) { A.prompt('<b>E</b> entrer · ' + H.name + ' (' + H.addr + ')', () => goTo(H.id)); return true; }
  }
  return false;
}
export function initFamille(api, landmarks) {
  A = api;
  for (const H of Object.values(HOMES)) { if (landmarks && landmarks[H.key]) H.pt = landmarks[H.key]; H.sc = registerScene(H.id, { name: H.name, Y: H.Y, build: sc => room(sc, H) }); }
  const prev = TR_HOOKS.city; TR_HOOKS.city = sc => cityHook(sc) || (prev ? prev(sc) : false);
  try { initAppart(api); } catch (e) { console.warn('appart', e); }
  try { initMaison(api); } catch (e) { console.warn('maison', e); }
  try { initHub(api); } catch (e) { console.warn('hub', e); }
}
export const FAMILLE_DBG = { HOMES, ST };
