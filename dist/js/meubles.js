// Meubles et décoration de la bibliothèque « Home Sweet Home » (créations originales, utilisées avec l'accord de leur autrice).
// Mètres, façade vers +Z, pivot au centre du sol. Chargés à la demande, servis en .glb.b64.txt.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

const loader = new GLTFLoader(), cache = new Map();
function load(id, glow) {
  const key = id + '|' + glow;
  if (!cache.has(key)) cache.set(key, (async () => {
    const r = await fetch('assets/meubles/' + id + '.glb.b64.txt'); if (!r.ok) throw new Error(r.status);
    const s = atob((await r.text()).trim()), b = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) b[i] = s.charCodeAt(i);
    const root = (await loader.parseAsync(b.buffer, '')).scene;
    // les intérieurs sont peu éclairés : léger auto-éclairage ; métaux adoucis (pas de reflets d'environnement)
    root.traverse(o => { if (!o.isMesh) return; const m = o.material; m.metalness = Math.min(m.metalness, .45);
      if (!m.vertexColors && m.emissive.getHex() === 0) { m.emissive.copy(m.color); m.emissiveMap = m.map; m.emissiveIntensity = glow; } });
    return root;
  })());
  return cache.get(key);
}
// pose un meuble ; old = formes simples qu'il remplace (elles restent si le chargement échoue)
export function meuble(parent, id, x, y, z, ry = 0, { s = 1, old = [], glow = .22, finish = null } = {}) {
  load(id, glow).then(root => { const m = root.clone(); if (finish) finish(m, id); m.position.set(x, y, z); m.rotation.y = ry; m.scale.setScalar(s); parent.add(m); for (const o of old) o.visible = false; })
    .catch(e => console.warn('meuble', id, e));
}
// dessine les formes simples avec fn(), puis les remplace par le meuble
export function remplace(parent, fn, id, x, y, z, ry, o = {}) { const n = parent.children.length; fn(); meuble(parent, id, x, y, z, ry, { ...o, old: parent.children.slice(n) }); }
