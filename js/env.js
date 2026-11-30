// WeatherManager + cycle jour/nuit : ciel, soleil/lune, HDRI Poly Haven, pluie, brouillard
import { THREE, scene, renderer, camera, Q, clamp, lerp } from './core.js';
import { RGBELoader } from 'three/addons/loaders/RGBELoader.js';
import { WORLD, ENVTEX } from './materials.js';
import { W, b64buf } from './world.js';

export const ENV = { hour: 21.5, speed: 1 / 60, weather: 'clair', weatherT: 420, names: { clair: 'Dégagé', brouillard: 'Brouillard', pluie: 'Pluie', orage: 'Orage', neige: 'Neige' } };
let sun, hemi, sky, skyU, rain, snow, stars, flashT = 0;

export function buildEnv() {
  hemi = new THREE.HemisphereLight(0x9fb8d8, 0x2a2620, 0.5); scene.add(hemi);
  sun = new THREE.DirectionalLight(0xffffff, 1);
  sun.castShadow = Q().shadows;
  if (sun.castShadow) {
    sun.shadow.mapSize.set(Q().shadowMap, Q().shadowMap);
    const s = sun.shadow.camera; s.left = s.bottom = -90; s.right = s.top = 90; s.near = 10; s.far = 600;
    sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.4;
  }
  scene.add(sun, sun.target);
  // ciel : dégradé selon l'heure, étoiles la nuit
  skyU = { top: { value: new THREE.Color() }, bot: { value: new THREE.Color() }, sunDir: { value: new THREE.Vector3() }, sunCol: { value: new THREE.Color() } };
  sky = new THREE.Mesh(new THREE.SphereGeometry(8000, 32, 16), new THREE.ShaderMaterial({
    uniforms: skyU, side: THREE.BackSide, depthWrite: false, fog: false,
    vertexShader: 'varying vec3 vD;void main(){vD=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: `uniform vec3 top,bot,sunDir,sunCol;varying vec3 vD;
      void main(){float h=clamp(vD.y*1.6+.1,0.,1.);vec3 c=mix(bot,top,pow(h,.7));
      float s=max(dot(vD,sunDir),0.);c+=sunCol*(pow(s,600.)*4.+pow(s,8.)*.35);gl_FragColor=vec4(c,1.);}`,
  }));
  sky.renderOrder = -10; scene.add(sky);
  const sg = new THREE.BufferGeometry(), sp = [];
  for (let i = 0; i < 1400; i++) { const a = Math.random() * 6.283, b = Math.random() * 1.4 + 0.05, r = 7000; sp.push(Math.cos(a) * Math.cos(b) * r, Math.sin(b) * r, Math.sin(a) * Math.cos(b) * r); }
  sg.setAttribute('position', new THREE.Float32BufferAttribute(sp, 3));
  stars = new THREE.Points(sg, new THREE.PointsMaterial({ color: 0xffffff, size: 2, sizeAttenuation: false, transparent: true, fog: false, depthWrite: false }));
  scene.add(stars);
  // pluie : traits en particules autour de la caméra
  const rg = new THREE.BufferGeometry(), rp = new Float32Array(3000 * 6);
  for (let i = 0; i < 3000; i++) { const x = (Math.random() - .5) * 80, y = Math.random() * 40, z = (Math.random() - .5) * 80; rp.set([x, y, z, x + .1, y - .7, z], i * 6); }
  rg.setAttribute('position', new THREE.BufferAttribute(rp, 3));
  rain = new THREE.LineSegments(rg, new THREE.LineBasicMaterial({ color: 0x9fb4c8, transparent: true, opacity: .35 })); rain.visible = false; rain.frustumCulled = false; scene.add(rain);
  // V19 : neige : flocons en points autour de la caméra, chute lente et dérive
  { const g = new THREE.BufferGeometry(), n = 2600, p = new Float32Array(n * 3); for (let i = 0; i < n; i++) p.set([(Math.random() - .5) * 70, Math.random() * 36, (Math.random() - .5) * 70], i * 3);
    g.setAttribute('position', new THREE.BufferAttribute(p, 3));
    snow = new THREE.Points(g, new THREE.PointsMaterial({ color: 0xffffff, size: .13, transparent: true, opacity: .9, depthWrite: false })); snow.visible = false; snow.frustumCulled = false; scene.add(snow); }
  // HDRI de nuit au bord du Léman (Poly Haven, CC0) pour les reflets ; repli silencieux si absent
  fetch('assets/hdri/clarens_night_02_1k.hdr.b64.txt').then(r => r.text()).then(t64 => URL.createObjectURL(new Blob([b64buf(t64)]))).then(u => new RGBELoader().load(u, t => {
    const pm = new THREE.PMREMGenerator(renderer); ENVTEX.tex = pm.fromEquirectangular(t).texture; t.dispose(); pm.dispose();
    // reflets uniquement sur les surfaces brillantes (vitres, chromes, carrosseries, lac)
    scene.traverse(o => { const m = o.material; if (m && m.userData && m.userData.reflect) { m.envMap = ENVTEX.tex; m.envMapIntensity = m.userData.reflect; m.needsUpdate = true; } });
  }, undefined, () => {})).catch(() => {});
}

const C = (h) => new THREE.Color(h);
const KEYS = [ // heure, haut du ciel, horizon, couleur du soleil, intensité, nuit
  [0, C(0x03060c), C(0x0b1422), C(0x8aa4d0), .12, 1], [5, C(0x050a14), C(0x1a2030), C(0x8aa4d0), .12, 1],
  [6.5, C(0x1c2a4a), C(0xe08a5a), C(0xffa060), .6, .6], [8, C(0x3f74b4), C(0xb8d0e6), C(0xfff0d8), 1.6, 0],
  [13, C(0x2f6cb8), C(0xc4dbee), C(0xffffff), 2.2, 0], [18, C(0x3a6aa8), C(0xd8c8b0), C(0xffe0b8), 1.5, 0],
  [19.8, C(0x283860), C(0xe0784a), C(0xff8a50), .7, .5], [21, C(0x0c1428), C(0x2a2640), C(0x8aa4d0), .18, 1], [24, C(0x03060c), C(0x0b1422), C(0x8aa4d0), .12, 1]];
function sample(h) {
  for (let i = 0; i < KEYS.length - 1; i++) if (h >= KEYS[i][0] && h <= KEYS[i + 1][0]) {
    const a = KEYS[i], b = KEYS[i + 1], t = (h - a[0]) / (b[0] - a[0]);
    return [a[1].clone().lerp(b[1], t), a[2].clone().lerp(b[2], t), a[3].clone().lerp(b[3], t), lerp(a[4], b[4], t), lerp(a[5], b[5], t)];
  }
  return [KEYS[0][1], KEYS[0][2], KEYS[0][3], KEYS[0][4], 1];
}

export function setWeather(w) { ENV.weather = w; ENV.weatherT = 240 + Math.random() * 300; }
export function updateEnv(dt, focus) {
  ENV.hour = (ENV.hour + dt * ENV.speed) % 24;
  ENV.weatherT -= dt;
  if (ENV.weatherT <= 0) setWeather(['clair', 'clair', 'clair', 'brouillard', 'pluie', 'orage', 'neige'][Math.random() * 7 | 0]);
  const [top, bot, sc, si, night] = sample(ENV.hour);
  const wet = ENV.weather === 'pluie' || ENV.weather === 'orage', fogW = ENV.weather === 'brouillard', snowW = ENV.weather === 'neige';
  const dim = wet ? .55 : fogW ? .7 : snowW ? .8 : 1;
  skyU.top.value.copy(top).multiplyScalar(dim); skyU.bot.value.copy(bot).multiplyScalar(dim);
  // course du soleil (au sud, au-dessus du Léman) ; la nuit la lune prend le relais
  const a = (ENV.hour - 6) / 12 * Math.PI, up = Math.sin(a);
  const dir = up > -0.05 ? new THREE.Vector3(-Math.cos(a), Math.max(.08, up * .7), .6).normalize() : new THREE.Vector3(.4, .7, .5).normalize();
  skyU.sunDir.value.copy(dir); skyU.sunCol.value.copy(sc).multiplyScalar(up > -0.05 ? dim : .15);
  sun.color.copy(sc); sun.intensity = si * dim;
  sun.position.copy(focus).addScaledVector(dir, 300); sun.target.position.copy(focus);
  hemi.intensity = lerp(1.35, .62, night) * dim; hemi.color.copy(top).lerp(C(0xffffff), .5);
  WORLD.night.value = night; WORLD.time.value += dt;
  WORLD.wet.value = clamp(WORLD.wet.value + (wet ? dt / 20 : -dt / 90), 0, 1);
  WORLD.snow.value = clamp(WORLD.snow.value + (snowW ? dt / 60 : -dt / 120), 0, 1); // la neige tient puis fond
  stars.material.opacity = night * (wet || fogW ? .1 : .9);
  scene.fog.color.copy(bot).multiplyScalar(fogW ? 1.3 : .9);
  scene.fog.density = fogW ? .009 : wet ? .0038 : snowW ? .0045 : .0014;
  renderer.toneMappingExposure = lerp(1.0, 1.1, night);
  if (W.farWin) { W.farWin.visible = night > .3; W.farWin.material.opacity = night * .8; }
  if (W.lampMeshes) { W.lampMeshes[1].visible = night > .3; W.lampMeshes[0].material.emissiveIntensity = night > .3 ? 2.2 : .1; }
  if (W.alps) W.alps.material.color.setScalar(lerp(1, .18, night) * dim);
  sky.position.copy(camera.position); stars.position.copy(camera.position);
  rain.visible = wet && !W.inside; if (rain.visible) { rain.position.set(camera.position.x, camera.position.y - 20, camera.position.z); rain.position.y -= (WORLD.time.value * 30) % 0.7; }
  snow.visible = snowW && !W.inside; if (snow.visible) { const t = WORLD.time.value; snow.position.set(camera.position.x + Math.sin(t * .4) * 1.5, camera.position.y - 12 - (t * 1.6) % 12, camera.position.z + Math.cos(t * .3) * 1.5); }
  // orage : éclairs
  if (ENV.weather === 'orage') { flashT -= dt; if (flashT < 0) { flashT = 4 + Math.random() * 9; hemi.intensity = 4; } }
}
export function clockText() { const h = Math.floor(ENV.hour), m = Math.floor((ENV.hour % 1) * 60); return String(h).padStart(2, '0') + ':' + String(m).padStart(2, '0'); }
