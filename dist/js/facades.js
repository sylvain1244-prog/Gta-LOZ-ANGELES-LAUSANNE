// Détails de façade en relief, calés exactement sur la grille de fenêtres du shader des bâtiments :
// stores de toile au-dessus des vitrines qui donnent sur une rue, balcons à garde-corps en fer forgé.
// Inspiration : ensembles XVIIe–XVIIIe de la rue de Bourg, vieille ville en molasse, arcades et vitrines du centre.
import { THREE, scene, Q, QKEY, hash } from './core.js';

export const FAC = { CW: 2.7, FH: 3.1 }; // largeur d'une travée, hauteur d'un étage (identiques au shader)
const AWN = [0x7a1f2b, 0x1f4a3a, 0x1d2b4a, 0xb08a3a, 0xe8e0cc, 0x3a3a3a, 0x8a3a1a, 0x2a5a6a];

function railTexture() {
  const c = document.createElement('canvas'); c.width = 256; c.height = 128; const x = c.getContext('2d');
  x.clearRect(0, 0, 256, 128); x.strokeStyle = '#fff'; x.lineCap = 'round';
  x.lineWidth = 7; x.beginPath(); x.moveTo(0, 6); x.lineTo(256, 6); x.moveTo(0, 122); x.lineTo(256, 122); x.stroke();
  x.lineWidth = 4; for (let i = 8; i < 256; i += 16) { x.beginPath(); x.moveTo(i, 6); x.lineTo(i, 122); x.stroke(); }
  x.lineWidth = 3; for (let i = 0; i < 256; i += 64) { x.beginPath(); x.ellipse(i + 32, 64, 22, 34, 0, 0, Math.PI * 2); x.stroke(); x.beginPath(); x.arc(i + 32, 64, 8, 0, Math.PI * 2); x.stroke(); }
  const t = new THREE.CanvasTexture(c); t.anisotropy = 4; return t;
}
// v54 : garde-corps moderne (main courante, lisse basse, barreaux fins), pour les balcons filants
function barTexture() {
  const c = document.createElement('canvas'); c.width = 256; c.height = 64; const x = c.getContext('2d');
  x.clearRect(0, 0, 256, 64); x.fillStyle = '#fff';
  x.fillRect(0, 0, 256, 7); x.fillRect(0, 54, 256, 5);
  for (let i = 4; i < 256; i += 10) x.fillRect(i, 0, 3, 64);
  const t = new THREE.CanvasTexture(c); t.wrapS = THREE.RepeatWrapping; t.anisotropy = 4; return t;
}
// grille grossière des routes pour savoir si une vitrine donne sur la rue
function roadGrid(roads) {
  const S = new Set(), C = 3;
  for (const r of roads) for (let i = 1; i < r.p.length; i++) {
    const [ax, az] = r.p[i - 1], [bx, bz] = r.p[i], L = Math.hypot(bx - ax, bz - az), n = Math.ceil(L / 1.5), rad = r.w / 2 + 1;
    for (let k = 0; k <= n; k++) { const x = ax + (bx - ax) * k / n, z = az + (bz - az) * k / n;
      for (let dx = -rad; dx <= rad; dx += C) for (let dz = -rad; dz <= rad; dz += C) S.add(Math.floor((x + dx) / C) + ',' + Math.floor((z + dz) / C)); }
  }
  return (x, z) => S.has(Math.floor(x / C) + ',' + Math.floor(z / C));
}

// cands : un élément par fenêtre trouvée { x, y, z, nx, nz, tx, tz, fl, shop, bh, top, wt }
export function buildFacadeDetails(cands, roads) {
  if (!cands.length) return null;
  const onRoad = roadGrid(roads), low = QKEY === 'low';
  const maxAwn = low ? 900 : 2600, maxBal = low ? 500 : QKEY === 'medium' ? 2400 : 5200;
  const awn = [], bal = [], run = new Map(), seen = new Set();
  const inFlon = c => c.x > -330 && c.x < -95 && c.z > 40 && c.z < 235;
  // v54 : les fenêtres les plus proches du centre d'abord (les quotas ne partent plus dans les faubourgs)
  const ord = cands.slice().sort((a, b) => (a.x * a.x + a.z * a.z) - (b.x * b.x + b.z * b.z));
  for (const c of ord) {
    // v54 : une seule fenêtre par travée et par étage (deux triangles d'un même mur la trouvaient parfois deux fois : balcons doublés qui scintillent)
    const key = Math.round(c.x * 2) + ',' + Math.round(c.y * 2) + ',' + Math.round(c.z * 2);
    if (seen.has(key)) continue; seen.add(key);
    // v54 : balcons filants (béton + barreaudage) sur quelques immeubles modernes qui n'ont pas de balcons isolés
    if (!c.shop && !inFlon(c) && (c.bh * 3.7 % 1) >= .5 && hash(c.bh * 5.9 + .3) < .45 && c.fl >= 1 && c.fl <= 7 && c.wt - c.top > 1.2 && (hash(c.bh * 2.3) < .5 || c.fl % 2 === 1)) {
      const rk = c.bh + '|' + c.fl + '|' + Math.round(c.nx * 50) + '|' + Math.round(c.nz * 50) + '|' + Math.round((c.x * c.nx + c.z * c.nz) * 2);
      let r = run.get(rk); if (!r) run.set(rk, r = []); r.push(c); continue;
    }
    if (c.shop) {
      if (awn.length < maxAwn && onRoad(c.x + c.nx * 3.5, c.z + c.nz * 3.5) && hash(c.bh * 91 + c.k * 1.7) > .3) awn.push(c);
    } else if (bal.length < maxBal && !inFlon(c) && c.fl >= 1 && c.fl <= 5 && (c.bh * 3.7 % 1) < .5 && c.wt - c.top > .9 && (c.fl === 1 || (c.bh * 11.3 % 1) < .5)) bal.push(c);
  }
  const g = new THREE.Group(), m4 = new THREE.Matrix4(), X = new THREE.Vector3(), Y = new THREE.Vector3(0, 1, 0), Z = new THREE.Vector3(), q = new THREE.Quaternion(), s = new THREE.Vector3(), p = new THREE.Vector3();
  const place = (mesh, i, c, off, up, scl, tilt = 0) => {
    X.set(c.tx, 0, c.tz); Z.set(c.nx, 0, c.nz); m4.makeBasis(X, Y, Z); q.setFromRotationMatrix(m4);
    if (tilt) q.multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), tilt));
    p.set(c.x + c.nx * off, c.y + up, c.z + c.nz * off); s.set(...scl); mesh.setMatrixAt(i, m4.compose(p, q, s));
  };
  // stores (toile légèrement inclinée) au-dessus des vitrines
  if (awn.length) {
    const geo = new THREE.BoxGeometry(1, 1, 1); geo.translate(0, 0, .5);
    const mesh = new THREE.InstancedMesh(geo, new THREE.MeshStandardMaterial({ roughness: .85, metalness: 0 }), awn.length);
    const col = new THREE.Color();
    awn.forEach((c, i) => { place(mesh, i, c, .02, 1.25, [FAC.CW * .82, .06, 1.25], .38); mesh.setColorAt(i, col.setHex(AWN[(hash(c.bh * 17 + c.k) * AWN.length) | 0])); });
    mesh.castShadow = !low; mesh.receiveShadow = true; g.add(mesh);
  }
  // balcons : dalle en pierre + garde-corps en fer forgé
  if (bal.length) {
    const slab = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshStandardMaterial({ color: 0xcfc8b4, roughness: .9 }), bal.length);
    const railMat = new THREE.MeshStandardMaterial({ color: 0x1c1d20, metalness: .6, roughness: .5, alphaMap: railTexture(), alphaTest: .5, side: THREE.DoubleSide });
    const rail = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), railMat, bal.length);
    // v54 : retours latéraux du garde-corps (le balcon n'est plus ouvert sur les côtés)
    const side = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1).rotateY(Math.PI / 2), railMat, bal.length * 2);
    bal.forEach((c, i) => {
      const base = -FAC.FH * .25 - .06; // pied de la fenêtre
      place(slab, i, c, .42, base, [FAC.CW * .86, .14, .84]);
      place(rail, i, c, .82, base + .55, [FAC.CW * .84, .95, 1]);
      for (const sd of [-1, 1]) { const cc = { ...c, x: c.x + c.tx * sd * FAC.CW * .42, z: c.z + c.tz * sd * FAC.CW * .42 }; place(side, i * 2 + (sd > 0 ? 1 : 0), cc, .43, base + .55, [1, .95, .78]); }
    });
    // Main courante en relief, instanciée; aucun changement des collisions.
    const cap=new THREE.InstancedMesh(new THREE.BoxGeometry(1,1,1),new THREE.MeshStandardMaterial({color:0x303238,roughness:.42,metalness:.55}),bal.length);
    bal.forEach((c,i)=>place(cap,i,c,.82,-FAC.FH*.25-.06+1.025,[FAC.CW*.86,.045,.055]));
    g.add(cap);
    slab.castShadow = rail.castShadow = !low; slab.receiveShadow = true; g.add(slab, rail, side);
  }
  // v54 : balcons filants : on regroupe les travées voisines d'un même étage en une seule dalle continue
  const strips = [];
  for (const r of run.values()) {
    if (r.length < 3) continue;
    r.sort((a, b) => a.k - b.k);
    let s0 = 0;
    for (let i = 1; i <= r.length; i++) {
      if (i < r.length && r[i].k === r[i - 1].k + 1) continue;
      if (i - s0 >= 3) strips.push(r.slice(s0, i));
      s0 = i;
    }
  }
  const maxStrip = low ? 120 : QKEY === 'medium' ? 500 : 1100;
  if (strips.length > maxStrip) strips.length = maxStrip;
  if (strips.length) {
    const slabS = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshStandardMaterial({ color: 0xd6d3cb, roughness: .85 }), strips.length);
    const tex = barTexture();
    const barMat = new THREE.MeshStandardMaterial({ color: 0x2a2c30, metalness: .55, roughness: .45, alphaMap: tex, alphaTest: .5, side: THREE.DoubleSide });
    const geoF = new THREE.PlaneGeometry(1, 1), uvA = geoF.attributes.uv;
    const front = new THREE.InstancedMesh(geoF, barMat, strips.length);
    const ends = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1).rotateY(Math.PI / 2), barMat, strips.length * 2);
    // vitrage dépoli derrière les barreaux sur la moitié des immeubles
    const glassM = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshStandardMaterial({ color: 0x9fb4bf, roughness: .2, metalness: .1, transparent: true, opacity: .32, depthWrite: false, side: THREE.DoubleSide }), strips.length);
    let ng = 0;
    // barreaux à pas constant quelle que soit la longueur du balcon
    barMat.onBeforeCompile = sh => { sh.vertexShader = sh.vertexShader.replace('#include <uv_vertex>', '#include <uv_vertex>\n#ifdef USE_INSTANCING\nvAlphaMapUv.x*=max(length(instanceMatrix[0].xyz),length(instanceMatrix[2].xyz))/2.6;\n#endif'); };
    barMat.customProgramCacheKey = () => 'bar54';
    strips.forEach((st, i) => {
      const a = st[0], b = st[st.length - 1], n = st.length, w = n * FAC.CW + .3;
      const c = { ...a, x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, z: (a.z + b.z) / 2 };
      const base = -FAC.FH * .25 - .06, dep = 1.15;
      place(slabS, i, c, dep / 2, base, [w, .16, dep]);
      place(front, i, c, dep - .03, base + .55, [w - .04, .95, 1]);
      for (const sd of [-1, 1]) { const e = { ...c, x: c.x + c.tx * sd * (w / 2 - .03), z: c.z + c.tz * sd * (w / 2 - .03) }; place(ends, i * 2 + (sd > 0 ? 1 : 0), e, dep / 2 + .02, base + .55, [1, .95, dep - .06]); }
      if (hash(a.bh * 4.1) < .5) place(glassM, ng++, c, dep - .06, base + .5, [w - .06, .85, 1]);
    });
    glassM.count = ng;
    slabS.castShadow = front.castShadow = !low; slabS.receiveShadow = true; glassM.renderOrder = 2;
    g.add(slabS, front, ends, glassM);
  }
  scene.add(g);
  return { awnings: awn.length, balconies: bal.length, strips: strips.length, stripList: strips, group: g, awn, bal, cands };
}
