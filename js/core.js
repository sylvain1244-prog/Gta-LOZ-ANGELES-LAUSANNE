// LOZ'ANGELES · Black Leman Engine 1.0 — noyau : rendu, scène, qualité (PerformanceManager)
import * as THREE from 'three';
export { THREE };

export const TOUCH = matchMedia('(pointer:coarse)').matches || 'ontouchstart' in window;
if (TOUCH) document.body.classList.add('touch');
export const $ = id => document.getElementById(id);
export const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
export const lerp = (a, b, t) => a + (b - a) * t;
export const rand = (a, b) => a + Math.random() * (b - a);
export const pick = a => a[Math.floor(Math.random() * a.length)];
let seed = 1337;
export const srand = () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };
export const hash = n => { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };

// ---------------------------------------------------------------- PerformanceManager
export const QUALITIES = {
  low:    { label: 'LOW',    pr: 0.75, shadows: false, shadowMap: 0,    far: 900,  aniso: 1, npc: 26, traffic: 7,  bloom: false },
  medium: { label: 'MEDIUM', pr: 1.0,  shadows: true,  shadowMap: 1024, far: 1400, aniso: 2, npc: 40, traffic: 10,  bloom: false },
  high:   { label: 'HIGH',   pr: 1.5,  shadows: true,  shadowMap: 2048, far: 2600, aniso: 8, npc: 58, traffic: 14,  bloom: true },
  ultra:  { label: 'ULTRA',  pr: 2.0,  shadows: true,  shadowMap: 4096, far: 4000, aniso: 16, npc: 76, traffic: 18, bloom: true },
};
function defaultQuality() {
  try { const q = localStorage.getItem('loza-q'); if (q && QUALITIES[q]) return q; } catch (e) {}
  const g = gpuName();
  if (/swiftshader|llvmpipe|software/i.test(g)) return 'low';
  if (TOUCH) {
    // téléphones récents : Adreno 6xx/7xx, Mali-G7x/G7xx, Immortalis, Xclipse (Samsung), puces Apple
    if (/adreno.*\b(6[4-9]\d|7\d\d|8\d\d)\b|immortalis|xclipse|mali-g7\d|mali-g(6[1-9]|7\d)\d|apple/i.test(g)) return /adreno.*\b(7[3-9]\d|8\d\d)\b|immortalis|xclipse 9|apple/i.test(g) ? 'high' : 'medium';
    return Math.min(screen.width, screen.height) < 360 ? 'low' : 'medium';
  }
  return 'high';
}
// nom de la puce graphique (si le navigateur le donne)
export function gpuName() {
  try { const c = document.createElement('canvas'), gl = c.getContext('webgl2') || c.getContext('webgl'); if (!gl) return '';
    const e = gl.getExtension('WEBGL_debug_renderer_info'); const n = e ? gl.getParameter(e.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER);
    gl.getExtension('WEBGL_lose_context')?.loseContext(); return String(n || ''); } catch (e) { return ''; }
}
export let QKEY = defaultQuality();
export const Q = () => QUALITIES[QKEY];
export function setQuality(k) { QKEY = k; try { localStorage.setItem('loza-q', k); } catch (e) {} }

export const renderer = new THREE.WebGLRenderer({ canvas: $('c'), antialias: QKEY !== 'low', powerPreference: 'high-performance' });
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.0;
renderer.shadowMap.enabled = Q().shadows;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
export let pixelRatio = Math.min(devicePixelRatio, Q().pr);
renderer.setPixelRatio(pixelRatio);
renderer.setSize(innerWidth, innerHeight);

export const scene = new THREE.Scene();
export const camera = new THREE.PerspectiveCamera(62, innerWidth / innerHeight, 0.25, 16000);
scene.fog = new THREE.FogExp2(0x0c1420, 0.0016);

addEventListener('resize', () => {
  renderer.setSize(innerWidth, innerHeight);
  camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix();
});

// résolution dynamique : vise 30 i/s sur mobile, 55 sur PC
const fpsTarget = TOUCH ? 30 : 55;
let acc = 0, frames = 0, dynScale = 1;
export const perf = { fps: 60, scale: 1, drawCalls: 0, tris: 0 };
export function perfTick(dt) {
  acc += dt; frames++;
  if (acc >= 1) {
    perf.fps = frames / acc; acc = 0; frames = 0;
    if (perf.fps < fpsTarget - 4 && dynScale > 0.55) dynScale -= 0.1;
    else if (perf.fps > fpsTarget + 8 && dynScale < 1) dynScale = Math.min(1, dynScale + 0.05);
    const pr = Math.max(0.5, Math.min(devicePixelRatio, Q().pr) * dynScale);
    if (Math.abs(pr - pixelRatio) > 0.04) { pixelRatio = pr; renderer.setPixelRatio(pr); renderer.setSize(innerWidth, innerHeight); }
    perf.scale = dynScale; perf.drawCalls = renderer.info.render.calls; perf.tris = renderer.info.render.triangles;
  }
}
