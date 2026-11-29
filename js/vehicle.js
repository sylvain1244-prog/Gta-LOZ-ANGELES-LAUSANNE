// VehiclePhysics : accélération, freinage, marche arrière, frein à main (adhérence variable), pentes,
// suspensions simplifiées, phares, feux stop, dommages visuels, son moteur
import { THREE, scene, clamp, lerp, Q } from './core.js';
import { MAT, carPaint, WORLD } from './materials.js';
import { groundAt, resolve, terrainH } from './world.js';

export const MODELS = {
  valmont: { name: 'Valmont S', len: 4.7, wid: 1.86, maxV: 58, acc: 9.5, brake: 16, grip: 7.5, mass: 1600 },
  taxi: { name: 'Taxi Léman', len: 4.6, wid: 1.82, maxV: 44, acc: 7, brake: 14, grip: 7, mass: 1500 },
  citadine: { name: 'Citadine Rive', len: 3.9, wid: 1.72, maxV: 40, acc: 7.5, brake: 14, grip: 7, mass: 1100 },
};
export const CARS = [];

// carrosserie : profil latéral extrudé (silhouette berline originale)
function body(len, wid, shape) {
  const s = new THREE.Shape(), L = len / 2;
  const P = shape === 'citadine'
    ? [[-L, .35], [-L, .9], [-L + .4, 1.0], [-L + .7, 1.5], [L - 1.4, 1.52], [L - .7, 1.0], [L, .9], [L, .35]]
    : [[-L, .35], [-L - .02, .88], [-L + .35, 1.0], [-L + 1.05, 1.42], [L - 1.75, 1.44], [L - 1.0, 1.0], [L - .1, .92], [L, .62], [L, .35]];
  s.moveTo(P[0][0], P[0][1]); for (const p of P.slice(1)) s.lineTo(p[0], p[1]);
  const g = new THREE.ExtrudeGeometry(s, { depth: wid, bevelEnabled: true, bevelSize: .06, bevelThickness: .06, bevelSegments: 2, steps: 1 });
  g.translate(0, 0, -wid / 2); g.rotateY(-Math.PI / 2); // avant vers +z
  return g;
}
export function makeCar(kind = 'valmont', color = 0x0d0f12) {
  const M = MODELS[kind], g = new THREE.Group(), chassis = new THREE.Group(); g.add(chassis);
  const paint = carPaint(color);
  const bodyGeo = body(M.len, M.wid, kind);
  const shell = new THREE.Mesh(bodyGeo, paint); shell.castShadow = true; chassis.add(shell);
  bodyGeo.userData.orig = bodyGeo.attributes.position.array.slice();
  // vitres
  const glass = new THREE.Mesh(new THREE.BoxGeometry(M.wid - .12, .38, M.len * .44), MAT.glass); glass.position.set(0, 1.22, -0.25); chassis.add(glass);
  // calandre, phares, feux
  const grille = new THREE.Mesh(new THREE.BoxGeometry(M.wid * .6, .18, .05), MAT.chrome); grille.position.set(0, .62, M.len / 2 + .04); chassis.add(grille);
  const headM = new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xfff4e0, emissiveIntensity: 0 });
  const tailM = new THREE.MeshStandardMaterial({ color: 0x400000, emissive: 0xff1a1a, emissiveIntensity: .3 });
  for (const s of [-1, 1]) {
    const hl = new THREE.Mesh(new THREE.BoxGeometry(.38, .12, .05), headM); hl.position.set(s * (M.wid / 2 - .28), .75, M.len / 2 + .03); chassis.add(hl);
    const tl = new THREE.Mesh(new THREE.BoxGeometry(.42, .12, .05), tailM); tl.position.set(s * (M.wid / 2 - .28), .82, -M.len / 2 - .03); chassis.add(tl);
    const mir = new THREE.Mesh(new THREE.BoxGeometry(.18, .1, .12), paint); mir.position.set(s * (M.wid / 2 + .08), 1.05, M.len * .14); chassis.add(mir);
  }
  if (kind === 'taxi') { const sign = new THREE.Mesh(new THREE.BoxGeometry(.6, .18, .25), new THREE.MeshStandardMaterial({ color: 0xffe08a, emissive: 0xffc040, emissiveIntensity: .8 })); sign.position.set(0, 1.62, -.3); chassis.add(sign); }
  // Détails extérieurs partagés par les trois modèles.
  const dark = new THREE.MeshStandardMaterial({color:0x16191d,roughness:.65});
  const trim = new THREE.MeshStandardMaterial({color:0x9ca4ad,metalness:.8,roughness:.3});
  const addBox=(w,h,d,m,x,y,z)=>{const mesh=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),m);mesh.position.set(x,y,z);chassis.add(mesh);return mesh;};
  addBox(M.wid*.85,.14,.12,dark,0,.43,M.len/2+.05);
  addBox(M.wid*.85,.14,.12,dark,0,.43,-M.len/2-.05);
  for(let i=0;i<5;i++)addBox(M.wid*.54,.012,.025,dark,0,.55+i*.035,M.len/2+.075);
  for(const side of [-1,1]){
    for(const z of [-M.len*.18,M.len*.12])addBox(.045,.045,.19,trim,side*(M.wid/2+.065),.93,z);
    addBox(.045,.075,M.len*.68,dark,side*(M.wid/2+.045),.43,0);
    addBox(.12,.07,.07,trim,side*M.wid*.32,.48,-M.len/2-.12);
  }
  const plateCanvas=document.createElement('canvas');plateCanvas.width=256;plateCanvas.height=64;
  const ctx=plateCanvas.getContext('2d');ctx.fillStyle='#f4f4ef';ctx.fillRect(0,0,256,64);ctx.fillStyle='#202329';ctx.font='bold 38px sans-serif';ctx.textAlign='center';ctx.fillText('LOZ  2026',128,46);
  const plateTex=new THREE.CanvasTexture(plateCanvas);plateTex.colorSpace=THREE.SRGBColorSpace;
  const plateMat=new THREE.MeshStandardMaterial({map:plateTex,roughness:.6});
  for(const side of [-1,1]){const plate=new THREE.Mesh(new THREE.PlaneGeometry(.44,.11),plateMat);plate.position.set(0,.52,side*(M.len/2+.13));plate.rotation.y=side<0?Math.PI:0;chassis.add(plate);}
  // intérieur : sièges et volant (caméra intérieure)
  for (const s of [-1, 1]) { const seat = new THREE.Mesh(new THREE.BoxGeometry(.5, .5, .5), MAT.leather); seat.position.set(s * .4, .75, -.1); chassis.add(seat); }
  const wheelS = new THREE.Mesh(new THREE.TorusGeometry(.17, .025, 6, 16), MAT.rubber); wheelS.position.set(.4, 1.05, .55); wheelS.rotation.x = -.5; chassis.add(wheelS);
  addBox(M.wid*.82,.14,.32,dark,0,1.04,.72);
  addBox(.22,.18,.55,dark,0,.82,.03);
  for(const side of [-1,1]){
    addBox(.43,.42,.12,MAT.leather,side*.4,1.01,-.34);
    addBox(.23,.15,.13,MAT.leather,side*.4,1.28,-.34);
  }
  const dashGlow=new THREE.MeshStandardMaterial({color:0x94cfff,emissive:0x3186dc,emissiveIntensity:.8});
  addBox(.27,.08,.025,dashGlow,.4,1.13,.55);
  // roues
  const wg = new THREE.CylinderGeometry(.36, .36, .26, 16).rotateZ(Math.PI / 2), wheels = [];
  for (const [x, z] of [[-1, 1], [1, 1], [-1, -1], [1, -1]]) {
    const w = new THREE.Group(); w.position.set(x * (M.wid / 2 - .1), .36, z * (M.len / 2 - .85));
    const tyre = new THREE.Mesh(wg, MAT.rubber); tyre.castShadow = true; w.add(tyre);
    const rim = new THREE.Mesh(new THREE.CylinderGeometry(.22, .22, .27, 10).rotateZ(Math.PI / 2), MAT.chrome); w.add(rim);
    // Les rayons sont enfants de la jante et suivent sa rotation.
    const spokes=new THREE.InstancedMesh(new THREE.BoxGeometry(.018,.035,.17),trim,10);
    const d=new THREE.Object3D();
    for(let j=0;j<10;j++){const a=j*Math.PI/5;d.position.set(x*.143,Math.sin(a)*.09,Math.cos(a)*.09);d.rotation.set(-a,0,0);d.updateMatrix();spokes.setMatrixAt(j,d.matrix);}
    spokes.instanceMatrix.needsUpdate=true;rim.add(spokes);
    g.add(w); wheels.push(w);
  }
  const smoke = new THREE.Mesh(new THREE.SphereGeometry(.5, 8, 6), new THREE.MeshBasicMaterial({ color: 0x333333, transparent: true, opacity: 0, depthWrite: false })); smoke.position.set(0, 1.2, M.len / 2 - .4); chassis.add(smoke);
  return { g, chassis, shell, wheels, headM, tailM, smoke, paint, M };
}

export function spawnCar(kind, x, z, h, opts = {}) {
  const m = makeCar(kind, opts.color);
  scene.add(m.g);
  const c = Object.assign(m, { kind, x, z, h, y: groundAt(x, z), vx: 0, vz: 0, speed: 0, yawRate: 0, pitch: 0, roll: 0, susp: 0, damage: 0, lights: false, brake: false, ai: opts.ai || null, owner: opts.owner || null, id: opts.id || null });
  CARS.push(c); placeCar(c, 0); return c;
}

function dent(c, lx, lz, amount) {
  const g = c.shell.geometry, p = g.attributes.position, o = g.userData.orig;
  for (let i = 0; i < p.count; i++) {
    const dx = o[i * 3] - lx, dz = o[i * 3 + 2] - lz, d = Math.hypot(dx, dz);
    if (d < 1.2) { const k = (1 - d / 1.2) * amount; p.setXYZ(i, p.getX(i) - Math.sign(lx) * k * .3 * (Math.abs(lx) > .5 ? 1 : 0), p.getY(i) - k * .08, p.getZ(i) - Math.sign(lz) * k * .35); }
  }
  p.needsUpdate = true; g.computeVertexNormals();
}

// pilotage : input = { thr, steer, hand }
export function driveCar(c, inp, dt) {
  const M = c.M, fx = Math.sin(c.h), fz = Math.cos(c.h);
  // vitesse longitudinale et latérale
  let vf = c.vx * fx + c.vz * fz, vl = c.vx * fz - c.vz * fx;
  // pente : gravité le long du véhicule
  const yF = groundAt(c.x + fx * 1.6, c.z + fz * 1.6, c.y), yB = groundAt(c.x - fx * 1.6, c.z - fz * 1.6, c.y);
  const slope = Math.atan2(yF - yB, 3.2);
  vf -= 9.81 * Math.sin(slope) * dt * 0.9;
  c.brake = false;
  if (inp.thr > 0.05) { if (vf < -0.5) { vf += M.brake * inp.thr * dt; c.brake = true; } else vf += M.acc * inp.thr * (1 - Math.max(0, vf) / M.maxV) * dt * (1 - c.damage / 250); }
  else if (inp.thr < -0.05) { if (vf > 0.5) { vf -= M.brake * -inp.thr * dt; c.brake = true; } else vf = Math.max(-11, vf + M.acc * .6 * inp.thr * dt); }
  else vf *= 1 - 0.25 * dt;
  vf *= 1 - 0.006 * Math.abs(vf) * dt; // traînée
  // adhérence : variable selon frein à main et chaussée mouillée
  const grip = M.grip * (inp.hand ? 0.18 : 1) * (1 - WORLD.wet.value * 0.35);
  vl *= Math.max(0, 1 - grip * dt);
  if (inp.hand) { vf *= 1 - 1.2 * dt; c.brake = true; }
  // direction : rayon dépendant de la vitesse
  const sp = Math.abs(vf), steerMax = lerp(0.9, 0.28, clamp(sp / 45, 0, 1));
  const yawT = inp.steer * steerMax * Math.sign(vf || 1) * clamp(sp / 3, 0, 1) * (sp > 1 ? Math.min(1, 12 / (sp + 6)) * 2.2 : 0);
  c.yawRate = lerp(c.yawRate, yawT * (inp.hand ? 1.6 : 1), Math.min(1, dt * 6));
  c.h -= c.yawRate * dt;
  vl += vf * c.yawRate * dt * (inp.hand ? .95 : .32);
  vl = clamp(vl, -12, 12);
  const nfx = Math.sin(c.h), nfz = Math.cos(c.h);
  c.vx = nfx * vf + nfz * vl; c.vz = nfz * vf - nfx * vl;
  c.speed = vf; c.slide = Math.abs(vl);
  // déplacement en sous-pas (pas de traversée de murs à grande vitesse)
  const n = Math.max(1, Math.ceil(Math.hypot(c.vx, c.vz) * dt / 1.0));
  for (let i = 0; i < n; i++) {
    const p = { x: c.x + c.vx * dt / n, z: c.z + c.vz * dt / n };
    if (resolve(p, 1.6, c.y + 0.8)) {
      const imp = Math.hypot(c.vx, c.vz);
      if (imp > 6) { c.damage = Math.min(100, c.damage + imp * 0.6); dent(c, (Math.random() - .5) * M.wid, Math.sign(vf || 1) * M.len / 2 * .9, Math.min(1, imp / 30)); c.onCrash && c.onCrash(imp); }
      c.vx *= -0.25; c.vz *= -0.25;
    }
    for (const o of CARS) { if (o === c) continue; const dx = p.x - o.x, dz = p.z - o.z, d = Math.hypot(dx, dz); if (d < 3.4 && d > .01) { p.x += dx / d * (3.4 - d) * .5; p.z += dz / d * (3.4 - d) * .5; const imp = Math.hypot(c.vx - o.vx, c.vz - o.vz); if (imp > 7) { c.damage = Math.min(100, c.damage + imp * .4); dent(c, 0, Math.sign(vf || 1) * M.len / 2 * .9, Math.min(1, imp / 30)); } c.vx *= .6; c.vz *= .6; o.vx += c.vx * .3; o.vz += c.vz * .3; } }
    c.x = p.x; c.z = p.z;
  }
  c.speed = c.vx * nfx + c.vz * nfz;
  // suspensions : tangage à l'accélération / freinage, roulis en virage
  const acc = (vf - (c._pv ?? vf)) / Math.max(dt, 1e-3); c._pv = vf;
  c.pitch = lerp(c.pitch, clamp(-acc * 0.006, -.07, .07), Math.min(1, dt * 5));
  c.roll = lerp(c.roll, clamp(c.yawRate * sp * 0.006, -.08, .08), Math.min(1, dt * 5));
  placeCar(c, dt, slope);
}
export function placeCar(c, dt, slope) {
  const y = groundAt(c.x, c.z, c.y);
  c.y = dt ? lerp(c.y, y, Math.min(1, dt * 14)) : y;
  if (slope === undefined) { const fx = Math.sin(c.h), fz = Math.cos(c.h); slope = Math.atan2(groundAt(c.x + fx * 1.6, c.z + fz * 1.6, c.y) - groundAt(c.x - fx * 1.6, c.z - fz * 1.6, c.y), 3.2); }
  c.g.position.set(c.x, c.y, c.z); c.g.rotation.set(0, c.h, 0); c.g.rotateX(-slope);
  c.chassis.rotation.set(c.pitch || 0, 0, c.roll || 0);
  const spin = (c.speed || 0) * (dt || 0) / .36;
  c.wheels.forEach((w, i) => { w.children[0].rotation.x += spin; w.children[1].rotation.x += spin; if (i < 2) w.rotation.y = clamp(-(c.yawRate || 0) * .6, -.5, .5); });
  c.tailM.emissiveIntensity = c.brake ? 2.5 : (c.lights ? .8 : .2);
  c.headM.emissiveIntensity = c.lights ? 3 : 0;
  c.smoke.material.opacity = c.damage > 65 ? .35 + Math.sin(performance.now() * .01) * .1 : 0;
  c.smoke.scale.setScalar(1 + (c.damage - 65) / 30);
}

// son moteur (WebAudio : deux oscillateurs filtrés, régime selon la vitesse)
let ac, osc1, osc2, gain, filt;
export function engineAudio(on, speed, thr) {
  try {
    if (!ac) {
      if (!on) return;
      ac = new (window.AudioContext || window.webkitAudioContext)();
      osc1 = ac.createOscillator(); osc2 = ac.createOscillator(); osc1.type = 'sawtooth'; osc2.type = 'square';
      filt = ac.createBiquadFilter(); filt.type = 'lowpass'; filt.frequency.value = 500;
      gain = ac.createGain(); gain.gain.value = 0;
      osc1.connect(filt); osc2.connect(filt); filt.connect(gain); gain.connect(ac.destination); osc1.start(); osc2.start();
    }
    const gear = Math.min(5, Math.floor(Math.abs(speed) / 11)), rpm = 800 + (Math.abs(speed) - gear * 11) / 11 * 4200 + thr * 600;
    const f = rpm / 60 * 2;
    osc1.frequency.setTargetAtTime(f, ac.currentTime, .05); osc2.frequency.setTargetAtTime(f * .5, ac.currentTime, .05);
    filt.frequency.setTargetAtTime(300 + rpm * .25, ac.currentTime, .05);
    gain.gain.setTargetAtTime(on ? .05 + thr * .04 : 0, ac.currentTime, .1);
  } catch (e) {}
}
export function audioCtx() { return ac; }

// phares du véhicule du joueur : un seul projecteur partagé (coût maîtrisé)
let beam;
export function attachHeadlight(c) {
  if (!beam) { beam = new THREE.SpotLight(0xfff2dc, 0, 70, .55, .5, 1.2); beam.castShadow = false; scene.add(beam, beam.target); }
  beam.userData.car = c;
}
export function updateHeadlight(c) {
  if (!beam) return;
  if (!c || !c.lights) { beam.intensity = 0; return; }
  const fx = Math.sin(c.h), fz = Math.cos(c.h);
  beam.position.set(c.x + fx * 2.4, c.y + .8, c.z + fz * 2.4);
  beam.target.position.set(c.x + fx * 20, c.y - .5, c.z + fz * 20);
  beam.intensity = 60;
}
