import {roadClearance} from './clean-district.js';
// v41 : le Flon plus réaliste. Les données 3D du jeu laissaient le fond de la vallée presque vide (le quartier des
// anciens entrepôts n'y figure pas). On reconstitue les îlots entre les vraies rues et passages (swissTLM3D) :
// entrepôts de 4 à 6 niveaux, toits plats, façades en béton, briques ou crépi, vitrines et enseignes au rez,
// quais de chargement, fresques ; une rue piétonne est-ouest (Voie du Chariot) ; la verrière de la Place de l'Europe ;
// les arches de pierre sous le Grand-Pont. Tout est fusionné par matériau et ajouté aux collisions.
import { THREE, scene, hash } from './core.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { W, terrainH, solidAt, addFoot } from './world.js';
import { ENV } from './env.js';
import { swirlTex, addInterior } from './interiors.js';
import { meuble } from './meubles.js';

const F = { g: null, blocks: [], neon: null, n: 0 };
const ZONE = { x0: -340, x1: -128, z0: 40, z1: 176 };
// v42 : le vrai tracé de la Voie du Chariot (swissTLM3D), rue piétonne d'environ 11 m entre les entrepôts
const CHARIOT = [[-327.3, 74.3], [-303.9, 82.3], [-298.7, 90.7], [-255.5, 103.7], [-233.1, 109.9], [-212.2, 115.5], [-201.8, 118.7]];
// le MAD : Rue de Genève (le vrai n° 23 est un peu plus à l'ouest, hors de la zone jouable : on le pose au bout accessible de la rue)
const MADP = { x: -268, z: 16.5, dx: .919, dz: .393, L: 25, D: 18 };
function along(P, d) { for (let i = 1; i < P.length; i++) { const [ax, az] = P[i - 1], [bx, bz] = P[i], l = Math.hypot(bx - ax, bz - az); if (d <= l || i === P.length - 1) { const t = Math.min(1, d / l); return [ax + (bx - ax) * t, az + (bz - az) * t, (bx - ax) / l, (bz - az) / l]; } d -= l; } }
const plen = P => P.reduce((a, q, i) => i ? a + Math.hypot(q[0] - P[i - 1][0], q[1] - P[i - 1][1]) : 0, 0);
function ctex(w, h, fn) { const c = document.createElement('canvas'); c.width = w; c.height = h; fn(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4; return t; }
const SIGNS = ['CAFÉ DU QUAI', 'LE CHARIOT', 'GALERIE', 'DISQUES', 'RAMEN', 'BAR 1004', 'CINÉMA', 'TATOUAGE', 'CONCEPT STORE', 'PIZZERIA', 'CLUB', 'LIBRAIRIE', 'VÉLOS', 'KEBAB', 'SKATE SHOP', 'BRASSERIE'];
// une façade d'entrepôt (8 m de large, 4 niveaux de 4 m) : 4 styles
function facadeTex(style, seed) {
  return ctex(256, 512, (g, Wd, H) => {
    const base = ['#c9c3b6', '#9c4a36', '#d8cdb4', '#6d7378'][style], frame = ['#b3ad9f', '#874030', '#c4b89c', '#5b6166'][style];
    g.fillStyle = base; g.fillRect(0, 0, Wd, H);
    if (style === 1) for (let y = 0; y < H; y += 8) for (let x = (y / 8 % 2) * 12; x < Wd; x += 24) { g.fillStyle = `rgba(0,0,0,${.06 + ((x * 7 + y) % 5) * .02})`; g.fillRect(x, y, 22, 6); } // briques
    else for (let y = 0; y < H; y += 32) { g.fillStyle = 'rgba(0,0,0,.08)'; g.fillRect(0, y, Wd, 2); } // joints de coffrage
    g.fillStyle = frame; for (let y = 0; y < H; y += 128) g.fillRect(0, y, Wd, 10); g.fillRect(0, 0, 12, H); g.fillRect(Wd - 12, 0, 12, H);
    // étages : grandes fenêtres industrielles à petits carreaux
    for (let f = 0; f < 3; f++) { const y = 18 + f * 128; g.fillStyle = '#2b333b'; g.fillRect(28, y + 14, Wd - 56, 86);
      g.strokeStyle = style === 3 ? '#8a9096' : '#e6e1d4'; g.lineWidth = 3; for (let k = 1; k < 4; k++) { g.beginPath(); g.moveTo(28 + k * (Wd - 56) / 4, y + 14); g.lineTo(28 + k * (Wd - 56) / 4, y + 100); g.stroke(); } for (let k = 1; k < 3; k++) { g.beginPath(); g.moveTo(28, y + 14 + k * 29); g.lineTo(Wd - 28, y + 14 + k * 29); g.stroke(); }
      if ((seed + f) % 3 === 0) { g.fillStyle = 'rgba(255,214,150,.28)'; g.fillRect(30, y + 16, Wd - 60, 82); } }
    // rez : vitrine, enseigne, ou porte de quai de chargement
    const y0 = 384; g.fillStyle = '#3a3f44'; g.fillRect(0, y0, Wd, H - y0);
    if (seed % 4 === 3) { g.fillStyle = '#5e646a'; g.fillRect(24, y0 + 28, Wd - 48, H - y0 - 28); g.fillStyle = 'rgba(0,0,0,.25)'; for (let y = y0 + 34; y < H; y += 10) g.fillRect(24, y, Wd - 48, 2); g.fillStyle = '#e2b400'; g.fillRect(24, y0 + 22, Wd - 48, 6); }
    else { g.fillStyle = '#20282e'; g.fillRect(16, y0 + 34, Wd - 32, H - y0 - 40); g.fillStyle = 'rgba(255,220,160,.35)'; g.fillRect(20, y0 + 70, Wd - 40, H - y0 - 80);
      const t = SIGNS[seed % SIGNS.length], cols = ['#ff4a7a', '#ffd36a', '#4ad8ff', '#7aff8a', '#ffffff']; g.fillStyle = '#15181c'; g.fillRect(14, y0 + 6, Wd - 28, 26); g.fillStyle = cols[seed % cols.length]; g.font = 'bold 20px Arial'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(t, Wd / 2, y0 + 20); }
  });
}
function nearRoad(x, z, m) { for (const r of W.roads) for (let i = 1; i < r.p.length; i++) { const [ax, az] = r.p[i - 1], [bx, bz] = r.p[i], ex = bx - ax, ez = bz - az, l2 = ex * ex + ez * ez || 1, t = Math.max(0, Math.min(1, ((x - ax) * ex + (z - az) * ez) / l2)); if (Math.hypot(x - ax - ex * t, z - az - ez * t) < r.w / 2 + (r.w < 4.5 ? m * .5 : m)) return true; } return false; }

export function buildFlon(avoid = []) {
  if (F.g) return F.n;
  F.g = new THREE.Group(); F.g.name = 'flon'; scene.add(F.g);
  // ---------------- îlots : on découpe la zone entre les passages réels et la Voie du Chariot
  const S = 2, cells = [], nx = Math.ceil((ZONE.x1 - ZONE.x0) / S), nz = Math.ceil((ZONE.z1 - ZONE.z0) / S);
  const ok = new Uint8Array(nx * nz);
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const x = ZONE.x0 + i * S + 1, z = ZONE.z0 + j * S + 1, y = terrainH(x, z);
    const R = F.why || (F.why = { ch: 0, road: 0, solid: 0, avoid: 0, ok: 0, map: [] }); let c = '.';
    if (Math.hypot(x - MADC().x, z - MADC().z) < 17) { R.ch++; c = 'M'; } else if (nearRoad(x, z, 3)) { R.road++; c = 'r'; } else if (solidAt(x, z, y + 2) || solidAt(x, z, y + 8)) { R.solid++; c = 'B'; }
    else if (avoid.some(([ax, az, r]) => Math.hypot(x - ax, z - az) < (r || 12))) { R.avoid++; c = 'a'; } else { ok[j * nx + i] = 1; R.ok++; }
    if (i % 2 === 0 && j % 2 === 0) R.map[j / 2] = (R.map[j / 2] || '') + c; }
  // rectangles maximaux gloutons (le long des rangées), puis découpe en bâtiments de 14 à 26 m
  const used = new Uint8Array(nx * nz), rects = [];
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { if (!ok[j * nx + i] || used[j * nx + i]) continue;
    let w = 0; while (i + w < nx && ok[j * nx + i + w] && !used[j * nx + i + w]) w++;
    let h = 0; outer: while (j + h < nz) { for (let k = 0; k < w; k++) if (!ok[(j + h) * nx + i + k] || used[(j + h) * nx + i + k]) break outer; h++; }
    for (let b = 0; b < h; b++) for (let k = 0; k < w; k++) used[(j + b) * nx + i + k] = 1;
    if (w * S >= 6 && h * S >= 6 && w * h * S * S >= 60) rects.push([ZONE.x0 + i * S, ZONE.z0 + j * S, w * S, h * S]); }
  const blds = [];
  for (const [x, z, w, d] of rects) { const n = Math.max(1, Math.round(w / 20)); for (let k = 0; k < n; k++) blds.push([x + k * w / n + .3, z + .3, w / n - .6, d - .6]); }
  // ---------------- géométrie : façades texturées par style, toits plats, acrotères, édicules
  const styles = [0, 1, 2, 3].map(s => [0, 1, 2, 3].map(k => new THREE.MeshStandardMaterial({ map: facadeTex(s, s * 4 + k + 1), roughness: .85 })));
  const byMat = new Map(), add = (m, geo) => { if (!byMat.has(m)) byMat.set(m, []); byMat.get(m).push(geo); };
  const roofT=ctex(128,128,(g,w,h)=>{
    g.fillStyle='#827f79';g.fillRect(0,0,w,h);
    for(let j=0;j<96;j++){g.fillStyle=j%2?'rgba(240,230,220,.11)':'rgba(40,38,38,.11)';g.fillRect((j*33)%w,(j*71)%h,2,2);}
    g.fillStyle='rgba(35,35,38,.20)';for(let j=16;j<h;j+=32)g.fillRect(0,j,w,1);
  });
  const roofM = new THREE.MeshStandardMaterial({ map:roofT,color: 0xe7e6e3, roughness: .9 }), capM = new THREE.MeshStandardMaterial({ color: 0xa8a49a, roughness: .9 }), metalM = new THREE.MeshStandardMaterial({ color: 0x3a3e44, roughness: .5, metalness: .6 });
  const foot = [];
  blds.forEach(([x, z, w, d], bi) => {
    const ys = [[x, z], [x + w, z], [x, z + d], [x + w, z + d]].map(([a, b]) => terrainH(a, b)), y0 = Math.min(...ys) - .3, top = Math.max(...ys);
    const lv = 4 + (hash(bi * 3.7 + 1) * 3 | 0), H = top - y0 + lv * 4 - 3.2, st = hash(bi * 1.9 + 2) * 4 | 0, mat = styles[st][bi % 4];
    // quatre murs en plans texturés (UV : 8 m par travée, 16 m de haut par motif)
    const wall = (ax, az, bx, bz, nxx, nzz) => { const L = Math.hypot(bx - ax, bz - az); const geo = new THREE.PlaneGeometry(L, H); const uv = geo.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * L / 8, uv.getY(i)); geo.translate(0, H / 2, 0); geo.rotateY(Math.atan2(nxx, nzz)); geo.translate((ax + bx) / 2, y0, (az + bz) / 2);
      add(mat, geo); };
    wall(x, z, x + w, z, 0, -1); wall(x + w, z + d, x, z + d, 0, 1); wall(x, z + d, x, z, -1, 0); wall(x + w, z, x + w, z + d, 1, 0);
    const rf = new THREE.BoxGeometry(w, .3, d); rf.translate(x + w / 2, y0 + H - .15, z + d / 2); add(roofM, rf);
    for (const [a, b, c, e] of [[w + .3, .9, .3, 0], [w + .3, .9, .3, 1]]) { const p = new THREE.BoxGeometry(a, b, c); p.translate(x + w / 2, y0 + H + .3, e ? z + d : z); add(capM, p); }
    for (const e of [0, 1]) { const p = new THREE.BoxGeometry(.3, .9, d); p.translate(e ? x + w : x, y0 + H + .3, z + d / 2); add(capM, p); }
    if (hash(bi * 7.1) < .6) { const vb = new THREE.BoxGeometry(2.4, 1.6, 1.6); vb.translate(x + w * hash(bi + 2), y0 + H + .8, z + d * .5); add(metalM, vb); } // ventilation
    foot.push({ b: 9000 + bi, y: y0, top: y0 + H + 1, p: [[x, z], [x + w, z], [x + w, z + d], [x, z + d]] });
    F.blocks.push([x, z, w, d]);
  });
  for (const [m, geos] of byMat) { const me = new THREE.Mesh(mergeGeometries(geos), m); me.castShadow = me.receiveShadow = true; me.matrixAutoUpdate = false; F.g.add(me); }
  addFoot(foot); F.n = blds.length;
  try { chariot(); } catch (e) { console.warn('chariot', e); }
  try { terrassesChariot(); } catch (e) { console.warn('terrasses', e); }
  try { madBuilding(); } catch (e) { console.warn('mad', e); }
  // ---------------- verrière de la Place de l'Europe (structure acier et verre au-dessus de l'entrée de la gare du Flon)
  {
    const cx=-188,cz=112,y=terrainH(cx,cz),steel=[],panes=[],w=14,L=34,step=4.25,h=y+7.68;
    const shell=new THREE.Group();shell.name='Place de l’Europe · Verrière claire';F.g.add(shell);
    for(let j=0;j<=8;j++){
      const z=cz-L/2+j*step;
      if(j%2===0)for(const s of [-1,1]){
        const x=cx+s*6.3,base=terrainH(x,z);
        if(h-base>.55){const c=new THREE.CylinderGeometry(.12,.16,h-base,8);c.translate(x,(h+base)/2,z);steel.push(c);}
      }
      const b=new THREE.BoxGeometry(w,.095,.075);b.translate(cx,h,z);steel.push(b);
      if(j<8)for(const s of [-1,1]){
        if(j===3||j===4)continue; // an open, uninterrupted view to the sky at the centre
        const pane=new THREE.PlaneGeometry(w*.5-.09,step-.09).rotateX(-Math.PI/2);
        pane.translate(cx+s*w*.25,h+.063,z+step*.5);panes.push(pane);
      }
    }
    for(const x of [cx-w*.5,cx,cx+w*.5]){
      const b=new THREE.BoxGeometry(.09,.115,L);b.translate(x,h,cz);steel.push(b);
    }
    const frame=new THREE.Mesh(mergeGeometries(steel),new THREE.MeshStandardMaterial({color:0x85979e,roughness:.62,metalness:.20}));
    frame.name='Ossature fine';shell.add(frame);
    const glass=new THREE.Mesh(mergeGeometries(panes),new THREE.MeshBasicMaterial({color:0xa3d5e6,transparent:true,opacity:.135,depthWrite:false,side:THREE.DoubleSide}));
    glass.name='Vitrage traversant';shell.add(glass);
    const sg=new THREE.Mesh(new THREE.PlaneGeometry(5.8,.77),new THREE.MeshBasicMaterial({map:ctex(384,64,(g,w,h)=>{g.fillStyle='#22333b';g.fillRect(0,0,w,h);g.fillStyle='#f3fff9';g.font='bold 34px Arial';g.textAlign='center';g.textBaseline='middle';g.fillText('Lausanne-Flon',w/2,h/2+2);}),side:THREE.DoubleSide,toneMapped:false}));
    sg.position.set(cx,h+.57,cz-L/2);shell.add(sg);
  }
  // ---------------- arches de pierre sous le Grand-Pont
  try { grandPontArches(); rampSigns42(); } catch (e) { console.warn('arches', e); }
  return F.n;
}

// arcades : une rangée d'arches en plein cintre entre le sol de la vallée et le tablier
function grandPontArches() {
  const br = (W.bridges || []).find(b => b.name === 'Grand-Pont'); if (!br) return;
  const { A, dx, dz, L, w } = br, geos = [], span = 12, pier = 3;
  const n = Math.floor(L / (span + pier));
  for (let k = 0; k < n; k++) {
    const s0 = (L - n * (span + pier)) / 2 + k * (span + pier), sc = s0 + (span + pier) / 2, x = A[0] + dx * sc, z = A[1] + dz * sc;
    const deck = br.deckAt(x, z); if (deck == null) continue; const gnd = terrainH(x, z); if (deck - gnd < 7) continue;
    const H = deck - gnd - 1.3;
    // The arch is a single open-bottom contour, not a polygon with a
    // self-touching hole. The drops remain straight instead of triangulating across the opening.
    const hw=(span+pier)*.5-.018, r=Math.min(span/2,Math.max(1.9,H-2.5)), rise=Math.max(1.7,H-r-.65);
    const sh=new THREE.Shape();
    sh.moveTo(-hw,-8);sh.lineTo(-r,-8);sh.lineTo(-r,rise);
    sh.absarc(0,rise,r,Math.PI,0,true);
    sh.lineTo(r,-8);sh.lineTo(hw,-8);sh.lineTo(hw,H);sh.lineTo(-hw,H);sh.closePath();
    const geo = new THREE.ExtrudeGeometry(sh, { depth: w - 1.2, bevelEnabled: false, curveSegments: 10 }); geo.translate(0, 0, -(w - 1.2) / 2);
    geo.rotateY(Math.atan2(dx, dz) - Math.PI / 2); geo.translate(x, gnd, z); geos.push(geo);
  }
  if (!geos.length) return;
  const stone=ctex(256,256,(g,w,h)=>{
    g.fillStyle='#ccc1aa';g.fillRect(0,0,w,h);
    for(let j=0;j<7;j++)for(let i=-1;i<5;i++){
      const x=i*68+j%2*34,y=j*40;
      g.fillStyle=['#c5bba7','#d2c7b0','#c9bea8','#c7baa4'][(i+j*5+9)%4];g.fillRect(x+1,y+1,66,38);
    }
  });stone.repeat.set(.23,.23);
  const m=new THREE.MeshStandardMaterial({map:stone,roughness:.93});const me=new THREE.Mesh(mergeGeometries(geos),m);
  me.name='Flon · arcades en pierre';me.castShadow=me.receiveShadow=true;F.g.add(me);
}
function rampSigns42(){
  const pts=W.flonFinish42?.ramp;if(!pts?.length)return;
  const tex=ctex(512,128,(c,w,h)=>{
    c.fillStyle='#284b53';c.fillRect(0,0,w,h);c.strokeStyle='#e1e5d9';c.lineWidth=4;c.strokeRect(5,5,w-10,h-10);
    c.textAlign='center';c.fillStyle='#eef0e3';c.font='700 38px Arial';c.fillText('MONTÉE DU GRAND-PONT',w*.5,54,w-29);
    c.font='25px Arial';c.fillText('Route Hélène-Monastier · À pied',w*.5,97,w-30);
  });
  const sm=new THREE.MeshBasicMaterial({map:tex,side:THREE.DoubleSide});
  const poles=[],metal=new THREE.MeshStandardMaterial({color:0x525b5c,roughness:.82});
  for(const i of [1,pts.length-2]){
    const [a,b]=pts[i],[c,d]=pts[i+1],len=Math.hypot(c-a,d-b);
    if(len<.5)continue;
    const nx=-(d-b)/len,nz=(c-a)/len;
    const side=[1,-1].find(k=>!solidAt(a+k*nx*2.8,b+k*nz*2.8,terrainH(a+k*nx*2.8,b+k*nz*2.8)+1.4));
    if(!side)continue;
    const x=a+side*nx*2.8,z=b+side*nz*2.8,y=terrainH(x,z);
    poles.push(new THREE.CylinderGeometry(.049,.062,1.72,7).translate(x,y+.85,z));
    const sign=new THREE.Mesh(new THREE.PlaneGeometry(2.5,.625),sm);
    sign.name='Flon · montée piétonne'; sign.position.set(x,y+1.75,z);
    sign.rotation.y=Math.atan2(c-a,d-b)+(i===1?Math.PI:0);F.g.add(sign);
  }
  if(poles.length)F.g.add(new THREE.Mesh(mergeGeometries(poles),metal));
}
const MADC = () => { const nx = -MADP.dz, nz = MADP.dx, o = 5 + 1.5 + MADP.D / 2; return { x: MADP.x + nx * o, z: MADP.z + nz * o, nx, nz }; };
function madMur(seed) {
  return ctex(512,512,(g,w,h)=>{
    g.fillStyle='#444446';g.fillRect(0,0,w,h);
    for(let j=0;j<4;j++)for(let c=0;c<5;c++){
      const x=9+c*101,y=13+j*124,gap=c%3===1?5:0;
      const paint=['#a34135','#7b3732','#596065','#9f663e','#813d3c'][(j*3+c+seed)%5];
      g.fillStyle=paint;g.fillRect(x,y,94,105);
      const tone=g.createLinearGradient(0,y,0,y+105);tone.addColorStop(0,'rgba(25,21,24,.35)');tone.addColorStop(.45,'rgba(24,20,22,0)');tone.addColorStop(1,'rgba(240,216,187,.15)');
      g.fillStyle=tone;g.fillRect(x,y,94,105);
      for(let k=1;k<4;k++){g.fillStyle='rgba(30,29,28,.28)';g.fillRect(x+k*23,y,1,105);}
      g.fillStyle='#1d252d';g.fillRect(x+12+gap,y+22,68-gap*2,55);
      g.fillStyle='#4e616a';g.fillRect(x+15+gap,y+25,62-gap*2,21);
      g.fillStyle='#8c9695';g.fillRect(x+44,y+25,2,48);
      g.fillStyle='#94908a';g.fillRect(x+8,y+77,77,4);
      for(let k=0;k<28;k++){g.fillStyle=k%3?'rgba(16,16,18,.10)':'rgba(243,237,208,.10)';g.fillRect(x+hash(k*17+c)*90,y+hash(k*11+j)*102,.8+(k%3),1);}
    }
    g.fillStyle='#69645b';
    for(let x=0;x<512;x+=101)g.fillRect(x,0,3,h);
    for(let y=2;y<512;y+=124)g.fillRect(0,y,w,5);
  });
}
function madNom() { return ctex(1024, 340, (g, w, h) => { g.clearRect(0, 0, w, h); g.font = 'italic 900 270px Arial Black, Arial'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineWidth = 18; g.strokeStyle = '#ffffff'; g.strokeText('MAD', w / 2, h / 2); g.fillStyle = '#e01830'; g.fillText('MAD', w / 2, h / 2); }); }
// ---------------- le MAD : entrepôt aux murs couverts de tourbillons de couleur, lettres géantes « MAD »
function madBuilding() {
  const C = MADC(), { dx, dz, L, D } = MADP, nx = C.nx, nz = C.nz, hl = L / 2, hd = D / 2;
  const cor = [[-hl, -hd], [hl, -hd], [hl, hd], [-hl, hd]].map(([a, b]) => [C.x + dx * a + nx * b, C.z + dz * a + nz * b]);
  const y0 = Math.min(...cor.map(([a, b]) => terrainH(a, b))) - .3, H = Math.max(...cor.map(([a, b]) => terrainH(a, b))) - y0 + 17;
  const ang = Math.atan2(dx, dz);
  const body = new THREE.Mesh(new THREE.BoxGeometry(D, H, L), [0, 1, 2, 3, 4, 5].map(i => i === 2 ? new THREE.MeshStandardMaterial({ color: 0x2a2630, roughness: .9 }) : new THREE.MeshStandardMaterial({ map: madMur(i), roughness: .8, emissive: 0xffffff, emissiveIntensity: 0, emissiveMap: null })));
  body.rotation.y = ang; body.position.set(C.x, y0 + H / 2, C.z); body.castShadow = body.receiveShadow = true; F.g.add(body);
  // Roof accessories are strictly inside the existing outline; no new player floor.
  const trim=[],vents=[];
  const put=(a,b,h,w,t,d)=>new THREE.BoxGeometry(d,t,w).rotateY(ang).translate(C.x+dx*a+nx*b,y0+H+h,C.z+dz*a+nz*b);
  for(const a of [-hl+.18,hl-.18])trim.push(put(a,0,.23,.32,.46,D));
  for(const b of [-hd+.16,hd-.16])trim.push(put(0,b,.23,L,.46,.31));
  for(const a of [-6,-1,4.5]){
    trim.push(put(a,1.9,.29,2.45,.52,1.5));
    vents.push(put(a,1.9,.605,2.5,.09,1.55));
    for(let i=0;i<8;i++)vents.push(put(a-.91+i*.26,1.9,.66,.055,.025,1.09));
    trim.push(put(a,3.31,.50,.73,.24,1.40));
  }
  const armor=new THREE.Mesh(mergeGeometries(trim),new THREE.MeshStandardMaterial({color:0x545a5d,roughness:.78,metalness:.16}));
  const steel=new THREE.Mesh(mergeGeometries(vents),new THREE.MeshStandardMaterial({color:0x8b8f8f,roughness:.59,metalness:.50}));
  armor.name='MAD · acrotères et machinerie';armor.receiveShadow=true;steel.receiveShadow=true;F.g.add(armor,steel);
  for(const geo of [...trim,...vents])geo.dispose();
  // façade sur la rue : lettres géantes « MAD » et marquise lumineuse
  const fx = C.x - nx * (hd + .06), fz = C.z - nz * (hd + .06), gy = terrainH(fx, fz);
  const big = new THREE.Mesh(new THREE.PlaneGeometry(L - 6, 6.5), new THREE.MeshBasicMaterial({ map: madNom(), transparent: true, toneMapped: false })); big.position.set(fx - nx * .05, gy + 8.5, fz - nz * .05); big.rotation.y = Math.atan2(-nx, -nz); F.g.add(big); F.madSign = big;
  const mq = new THREE.Mesh(new THREE.BoxGeometry(L - 4, .25, 2), new THREE.MeshStandardMaterial({ color: 0x111111, emissive: 0xff2a6a, emissiveIntensity: .6 })); mq.position.set(fx - nx * 1, gy + 3.6, fz - nz * 1); mq.rotation.y = Math.atan2(-dz, dx); F.g.add(mq); F.madMq = mq;
  addFoot([{ b: 9800, y: y0, top: y0 + H, p: cor }]);
  F.madDoor = { x: fx - nx * 1.1, z: fz - nz * 1.1, y: terrainH(fx - nx * 1.1, fz - nz * 1.1), wx: fx, wz: fz, nx: -nx, nz: -nz };
  F.blocks.push([Math.min(...cor.map(c => c[0])), Math.min(...cor.map(c => c[1])), L * .8, D * .8]);
}
// Terrasses avec les meubles « Home Sweet Home ». LOD : au-delà de 90 m, elles ne sont plus dessinées.
function coin(x, z, parasol) {
  const y = terrainH(x, z), lod = new THREE.LOD(), g = new THREE.Group(); lod.position.set(x, y, z); lod.addLevel(g, 0); lod.addLevel(new THREE.Object3D(), 90); F.g.add(lod);
  meuble(g, 'table_jardin', 0, 0, 0, 0, { s: .9, glow: .03 });
  for (let k = 0; k < 3; k++) { const a = k * 2.1 + x; meuble(g, 'tabouret_jardin', Math.sin(a) * .72, 0, Math.cos(a) * .72, 0, { glow: .03 }); }
  if (parasol != null) {
    g.add(new THREE.Mesh(new THREE.CylinderGeometry(.03, .03, 1.7, 6).translate(0, 1.55, 0), new THREE.MeshStandardMaterial({ color: 0x222222, metalness: .6, roughness: .4 })));
    g.add(new THREE.Mesh(new THREE.ConeGeometry(1.35, .45, 8, 1, true).translate(0, 2.5, 0), new THREE.MeshStandardMaterial({ color: parasol, roughness: .9, side: THREE.DoubleSide })));
  }
}
function pot(x, z) { const lod = new THREE.LOD(), g = new THREE.Group(); lod.position.set(x, terrainH(x, z), z); lod.addLevel(g, 0); lod.addLevel(new THREE.Object3D(), 90); F.g.add(lod); meuble(g, 'retro70_plant', 0, 0, 0, 0, { s: 1.25, glow: .03 }); }
const libre = (x, z) => !solidAt(x, z, terrainH(x, z) + 1);
// Les Chalets du MadHouse : sur le toit, au-dessus du MAD Café ; on y monte par une porte de la rue
function chaletToit(x, y, z, ang, hw, hd) {
  const g = new THREE.Group(); g.position.set(x, y, z); g.rotation.y = ang; F.g.add(g);
  const wood = new THREE.MeshStandardMaterial({ color: 0x9a5a34, roughness: .8 }), glass = new THREE.MeshStandardMaterial({ color: 0xffc0a0, emissive: 0xff5a28, emissiveIntensity: .35, transparent: true, opacity: .38, depthWrite: false, side: THREE.DoubleSide });
  const add = (geo, m) => g.add(new THREE.Mesh(geo, m)), a = Math.atan2(1.3, hw), L = Math.hypot(hw, 1.3);
  for (let z = -hd; z <= hd; z += 1.75) for (const s of [-1, 1]) { add(new THREE.BoxGeometry(.14, 2.4, .14).translate(s * hw, 1.2, z), wood); add(new THREE.BoxGeometry(L, .14, .14).rotateZ(-s * a).translate(s * hw / 2, 3.05, z), wood); }
  for (const s of [-1, 1]) { add(new THREE.BoxGeometry(.05, 2.4, hd * 2).translate(s * hw, 1.2, 0), glass); add(new THREE.BoxGeometry(L, .04, hd * 2).rotateZ(-s * a).translate(s * hw / 2, 3.07, 0), glass); add(new THREE.BoxGeometry(.12, .1, hd * 2).translate(s * hw, 1, 0), wood); }
  for (const z of [-hd, hd]) add(new THREE.BoxGeometry(hw * 2, 2.4, .05).translate(0, 1.2, z), glass);
  const pts = []; for (let k = 0; k <= 24; k++) { const x = -hw + k * hw / 12; pts.push(x, 3.7 - Math.abs(x) / hw * 1.3, hd + .1); } for (let z = -hd; z <= hd; z += .35) pts.push(-hw - .08, 2.4, z, hw + .08, 2.4, z);
  g.add(new THREE.Points(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(pts, 3)), new THREE.PointsMaterial({ color: 0xffe6b0, size: .14, toneMapped: false })));
}
function chaletDehors(door) {
  const tx = door.nz, tz = -door.nx, ang = Math.atan2(door.nx, door.nz), gy = door.y;
  // point (u le long de la façade, d vers l'intérieur du bâtiment)
  const at = (u, d) => [door.wx + tx * u - door.nx * d, door.wz + tz * u - door.nz * d];
  const toit = (u, d) => { const [x, z] = at(u, d); let top = null; for (let y = gy + 1; y < gy + 45; y += .25) if (solidAt(x, z, y)) top = y; return top; };
  const base = toit(0, 2); if (base == null) { console.warn('chalets : pas de toit au-dessus du café'); return; }
  const y = base - (F.blocks.some(([bx, bz, w, h]) => { const [x, z] = at(0, 2); return x > bx && x < bx + w && z > bz && z < bz + h; }) ? .9 : 0); // acrotère des toits plats
  // terrasse devant les chalets si le toit est assez profond
  const recul = toit(0, 9.2) != null ? 2 : 0;
  // deux chalets côte à côte, sinon un seul, plus petit s'il le faut ; toujours entièrement posés sur le toit
  const porte = (u, hw, hd) => [-hw, 0, hw].every(a => [.4, hd, hd * 2].every(d => { const t = toit(u + a, d + .2 + recul); return t != null && Math.abs(t - base) < 1.5; }));
  let posés = 0;
  for (const [hw, hd] of [[3, 3.5], [2.2, 2.6], [1.6, 2]]) {
    for (const u of [-hw - .4, hw + .4, 0]) { if (posés === 2 || (u === 0 && posés)) break; if (!porte(u, hw, hd)) continue; const [x, z] = at(u, hd + .3 + recul); chaletToit(x, y, z, ang, hw, hd); posés++; }
    if (posés) break;
  }
  if (!posés) { const [x, z] = at(0, 2.9); chaletToit(x, y, z, ang, 1.6, 2); }
  // balustrade blanche et vitrée, champignons rouges géants (d'après la photo de la terrasse)
  const blanc = new THREE.MeshStandardMaterial({ color: 0xf2eee8, roughness: .6 }), rouge = new THREE.MeshStandardMaterial({ color: 0xd8141c, roughness: .25, emissive: 0x5a0408 });
  const verre = new THREE.MeshStandardMaterial({ color: 0xcfe8f0, roughness: .05, transparent: true, opacity: .22, depthWrite: false });
  const pose = (geo, m, u, d, h) => { const [x, z] = at(u, d), me = new THREE.Mesh(geo, m); me.position.set(x, y + h, z); me.rotation.y = ang; F.g.add(me); };
  for (let u = -7; u <= 7; u += 1) { if (toit(u, .4) == null) continue; pose(new THREE.BoxGeometry(.07, 1.05, .07), blanc, u, .15, .52); pose(new THREE.BoxGeometry(1, .07, .07), blanc, u, .15, 1.05); pose(new THREE.BoxGeometry(.95, .85, .02), verre, u, .15, .52); }
  const pied = new THREE.LatheGeometry([[.28, 0], [.2, .25], [.34, .55], [.16, .75], [.13, 1.5]].map(([r, h]) => new THREE.Vector2(r, h)), 12), chapeau = new THREE.SphereGeometry(.85, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, .85, 1), cone = new THREE.ConeGeometry(.5, 1.2, 16);
  for (const [u, s] of [[-5.2, 1.2], [.2, .8], [5.4, 1]]) { if (toit(u, 1.2) == null) continue; const n = F.g.children.length;
    pose(pied, rouge, u, 1, 0); pose(chapeau, rouge, u, 1, 1.45); pose(cone, rouge, u + 1.2, .9, .6);
    for (const m of F.g.children.slice(n)) { m.scale.setScalar(s); m.position.y = y + (m.position.y - y) * s; } }
  // enseigne au bord du toit
  const sg = new THREE.Mesh(new THREE.PlaneGeometry(5, .8), new THREE.MeshBasicMaterial({ map: ctex(512, 80, (c, w, h) => { c.fillStyle = '#2a0d0a'; c.fillRect(0, 0, w, h); c.fillStyle = '#ffe6b0'; c.font = 'bold 44px Arial'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('LES CHALETS · MADHOUSE', w / 2, h / 2 + 2, w - 20); }), toneMapped: false }));
  const [sx, sz] = at(0, -.15); sg.position.set(sx, y - .5, sz); sg.rotation.y = ang; F.g.add(sg);
  // entrée dans la rue, à côté de la porte du café
  for (const u of [4.5, -4.5, 3.2, -3.2]) { const [wx, wz] = at(u, 0), px = wx + door.nx, pz = wz + door.nz;
    if (!libre(px, pz) || libre(wx - door.nx * .8, wz - door.nz * .8)) continue;
    addInterior('chalet', { x: px, z: pz, y: terrainH(px, pz), wx, wz, nx: door.nx, nz: door.nz }); return; }
  addInterior('chalet', null, { x: door.x, z: door.z }, 30);
}
// terrasse du MAD Café : deux grandes rangées de part et d'autre de la porte
export function madCafeTerrace(door) {
  if (!door) return; try { chaletDehors(door); } catch (e) { console.warn('chalet', e); } const ang = Math.atan2(door.nx, door.nz), tx = Math.cos(ang), tz = -Math.sin(ang);
  const at = (u, v) => [door.x + door.nx * v + tx * u, door.z + door.nz * v + tz * u];
  for (const u of [-5.8, -3.2, 3.2, 5.8]) for (const v of [1.4, 4]) { const [x, z] = at(u, v); if (libre(x, z)) coin(x, z, 0xffd23a); }
  for (const u of [-7.4, -1.7, 1.7, 7.4]) { const [x, z] = at(u, .2); if (libre(x, z)) pot(x, z); }
}
// petites terrasses de la Voie du Chariot, entre la fontaine, les bacs et la pergola
function terrassesChariot() {
  [[22, 0xb03a2e], [39, 0x1f5244], [66, 0xe8e0d0]].forEach(([d0, c]) => {
    for (const d of [d0 - 1.2, d0 + 1.2]) { const [x, z, ux, uz] = along(CHARIOT, d), px = x - uz * 3.7, pz = z + ux * 3.7; if (libre(px, pz)) coin(px, pz, c); }
  });
}
// ---------------- Voie du Chariot : dallage clair, guirlandes, fontaine du Flon, galets, cubes de verre, pergola, arbre et ses racines
function chariot() {
  const P = CHARIOT, L = plen(P), HW = 5.2;
  // Le dallage est peint sur le terrain unique ; pas de deuxième ruban devant les façades.
  const G = { stone: [], steel: [], glass: [], green: [], wood: [], water: [], bark: [], glow: [] }, bulbs = [], foot = [];
  const at = (d, off) => { const [x, z, ux, uz] = along(P, d); return [x - uz * off, z + ux * off, Math.atan2(ux, uz)]; };
  // guirlandes lumineuses tendues d'une façade à l'autre
  for (let d = 6; d < L - 4; d += 9) { const [x, z, ux, uz] = along(P, d), y = terrainH(x, z); for (let k = 0; k <= 10; k++) { const t = k / 10, o = (t - .5) * 2 * (HW + .4); bulbs.push(x - uz * o, y + 6.4 - Math.sin(t * Math.PI) * 1, z + ux * o); } }
  F.neon = new THREE.Points(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(bulbs, 3)), new THREE.PointsMaterial({ color: 0xffd9a0, size: .4, transparent: true, opacity: .5 })); F.g.add(F.neon);
  // Fontaine du Flon : long bassin bas en granit, nappe d'eau et rangée de jets
  const noCar=roadClearance(W.roads);
  const basin=[...[52,47,57,62,40].flatMap(d=>[3.6,-3.6,5.2,-5.2].map(o=>at(d,o)))].find(([x,z,a])=>
    [-4.5,-3,0,3,4.5].every(t=>{const X=x+Math.sin(a)*t,Z=z+Math.cos(a)*t;return noCar(X,Z,1.8)&&libre(X,Z)&&Math.abs(terrainH(X,Z)-terrainH(x,z))<.70;}));
  F.fountain=null;
  if (basin) { const [x,z,a]=basin, y=terrainH(x,z), Lb=9, Wb=2.2;
    G.stone.push(new THREE.BoxGeometry(Wb, .45, Lb).rotateY(a).translate(x, y + .22, z)); G.water.push(new THREE.BoxGeometry(Wb - .4, .05, Lb - .4).rotateY(a).translate(x, y + .47, z));
    const jets = []; for (let k = 0; k < 7; k++) { const o = (k - 3) * 1.2; jets.push([x + Math.sin(a) * o, y + .5, z + Math.cos(a) * o]); } F.jets = jets;
    const n = jets.length * 14; F.jetPts = new THREE.Points(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(n * 3), 3)), new THREE.PointsMaterial({ color: 0xdff4ff, size: .16, transparent: true, opacity: .8, depthWrite: false })); F.jetPts.frustumCulled = false; F.g.add(F.jetPts);
    const c = [[-Wb / 2, -Lb / 2], [Wb / 2, -Lb / 2], [Wb / 2, Lb / 2], [-Wb / 2, Lb / 2]].map(([u, v]) => [x + Math.cos(a) * u + Math.sin(a) * v, z - Math.sin(a) * u + Math.cos(a) * v]); foot.push({ b: 9901, y: y - .5, top: y + .5, p: c }); F.fountain = [x, z]; }
  // Galets du Flon : grosses pierres lisses où l'on s'assoit
  for (let k = 0; k < 7; k++) { const [x, z] = at(70 + k * 2.3, -3.8 + (k % 2) * .9), y = terrainH(x, z), r = .55 + (k % 3) * .15; const sp = new THREE.SphereGeometry(r, 12, 8); sp.scale(1.3, .5, 1); sp.rotateY(k); sp.translate(x, y + r * .35, z); G.stone.push(sp); }
  // Les Praticables : cinq cubes de verre posés le long de la voie
  for (let k = 0; k < 5; k++) { const [x, z, a] = at(8 + k * 7, -4.2), y = terrainH(x, z), s = 2.3;
    G.glass.push(new THREE.BoxGeometry(s, s, s).rotateY(a).translate(x, y + s / 2, z));
    for (const [u, v] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) G.steel.push(new THREE.BoxGeometry(.07, s, .07).translate(u * s / 2, 0, v * s / 2).rotateY(a).translate(x, y + s / 2, z));
    G.steel.push(new THREE.BoxGeometry(s + .07, .07, s + .07).rotateY(a).translate(x, y + s, z));
    if (k % 2 === 0) G.glow.push(new THREE.BoxGeometry(s * .7, .9, .05).rotateY(a).translate(x, y + 1.1, z));
    const c = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([u, v]) => [x + Math.cos(a) * u * s / 2 + Math.sin(a) * v * s / 2, z - Math.sin(a) * u * s / 2 + Math.cos(a) * v * s / 2]); foot.push({ b: 9910 + k, y: y - .5, top: y + s, p: c }); }
  // La Pergola : ombrière en acier couverte de feuillage
  { const [x, z, a] = at(L - 16, 3.9), y = terrainH(x, z), Lp = 12;
    for (let o = -Lp / 2; o <= Lp / 2; o += 3) { G.steel.push(new THREE.BoxGeometry(.12, 3.6, .12).translate(0, 1.8, o).rotateY(a).translate(x, y, z)); }
    G.steel.push(new THREE.BoxGeometry(1.8, .12, Lp + .3).rotateY(a).translate(x, y + 3.6, z));
    for (let o = -Lp / 2 + .8; o < Lp / 2; o += 1.6) G.green.push(new THREE.SphereGeometry(.85, 8, 6).scale(1.2, .5, 1).translate(0, 3.85, o).rotateY(a).translate(x, y, z));
    for (const k of [-3, 0, 3]) G.wood.push(new THREE.BoxGeometry(.45, .45, 1.8).translate(0, .22, k).rotateY(a).translate(x, y, z)); }
  // L'Arbre et ses racines : un arbre dont les racines lumineuses forment des bancs
  { const [x, z] = at(L * .55, -3.6), y = terrainH(x, z);
    G.bark.push(new THREE.CylinderGeometry(.22, .34, 4.2, 8).translate(x, y + 2.1, z));
    for (let k = 0; k < 5; k++) G.green.push(new THREE.SphereGeometry(1.4 - k * .1, 9, 7).translate(x + Math.cos(k * 1.3) * 1.1, y + 4.6 + (k % 2) * .6, z + Math.sin(k * 1.3) * 1.1));
    for (let k = 0; k < 4; k++) { const a = k * Math.PI / 2 + .4, bx = x + Math.cos(a) * 1.6, bz = z + Math.sin(a) * 1.6;
      G.wood.push(new THREE.BoxGeometry(1.8, .12, .5).rotateY(-a).translate(bx, y + .48, bz)); G.glow.push(new THREE.BoxGeometry(1.8, .06, .06).rotateY(-a).translate(bx, y + .3, bz)); }
    foot.push({ b: 9920, y: y - .5, top: y + 4, p: [[x - .4, z - .4], [x + .4, z - .4], [x + .4, z + .4], [x - .4, z + .4]] }); }
  // bacs plantés, bancs, arceaux à vélos, potelets aux entrées
  for (let d = 14; d < L - 6; d += 17) { const [x, z, a] = at(d, 4.3), y = terrainH(x, z); if (F.fountain&&Math.hypot(x-F.fountain[0],z-F.fountain[1])<7) continue;
    G.wood.push(new THREE.BoxGeometry(1.1, .6, 2.2).rotateY(a).translate(x, y + .3, z)); G.green.push(new THREE.SphereGeometry(.7, 8, 6).scale(1, .7, 1.6).rotateY(a).translate(x, y + .85, z)); }
  for (let d = 22; d < L - 6; d += 21) { const [x, z, a] = at(d, -4.4), y = terrainH(x, z); G.wood.push(new THREE.BoxGeometry(.5, .08, 1.8).rotateY(a).translate(x, y + .45, z)); G.steel.push(new THREE.BoxGeometry(.4, .45, .06).translate(0, .22, -.7).rotateY(a).translate(x, y, z), new THREE.BoxGeometry(.4, .45, .06).translate(0, .22, .7).rotateY(a).translate(x, y, z)); }
  for (let d = 30; d < L - 6; d += 26) for (let k = 0; k < 4; k++) { const [x, z, a] = at(d + k * .8, 4.6), y = terrainH(x, z); const t = new THREE.TorusGeometry(.38, .03, 5, 10, Math.PI); t.rotateY(a + Math.PI / 2); t.translate(x, y + .1, z); G.steel.push(t); }
  for (const d of [1, L - 1]) for (let o = -2; o <= 2; o += 1.3) { const [x, z] = at(d, o), y = terrainH(x, z); G.steel.push(new THREE.CylinderGeometry(.09, .09, .9, 8).translate(x, y + .45, z)); }
  const M = { stone: new THREE.MeshStandardMaterial({ color: 0x9a9890, roughness: .7 }), steel: new THREE.MeshStandardMaterial({ color: 0x2e3238, metalness: .7, roughness: .35 }),
    glass: new THREE.MeshStandardMaterial({ color: 0xcfe8f0, roughness: .05, metalness: .2, transparent: true, opacity: .28, depthWrite: false }), green: new THREE.MeshStandardMaterial({ color: 0x4a7a3a, roughness: .9 }),
    wood: new THREE.MeshStandardMaterial({ color: 0x7a5a3a, roughness: .8 }), water: new THREE.MeshStandardMaterial({ color: 0x5a8aa8, roughness: .05, metalness: .4, transparent: true, opacity: .85 }),
    bark: new THREE.MeshStandardMaterial({ color: 0x4a3a2a, roughness: .9 }), glow: new THREE.MeshStandardMaterial({ color: 0xfff0d0, emissive: 0xffc870, emissiveIntensity: .2 }) };
  for (const k in G) if (G[k].length) { const me = new THREE.Mesh(mergeGeometries(G[k]), M[k]); me.castShadow = k !== 'glass' && k !== 'water' && k !== 'glow'; me.receiveShadow = true; me.matrixAutoUpdate = false; F.g.add(me); if (k === 'glow') F.glowM = M.glow; }
  addFoot(foot);
}
let last = -1;
let jt = 0;
export function flonTick(dt = .016) {
  if (F.jetPts && F.jets) { jt += dt; const A = F.jetPts.geometry.attributes.position, a = A.array; let i = 0;
    for (let j = 0; j < F.jets.length; j++) { const [x, y, z] = F.jets[j], h = 1.1 + Math.sin(jt * 1.7 + j * .9) * .5; for (let k = 0; k < 14; k++) { const t = ((jt * 1.4 + k / 14) % 1), yy = y + 4 * h * t * (1 - t); a[i++] = x + Math.sin(k * 2.4) * .05 * t; a[i++] = yy; a[i++] = z + Math.cos(k * 2.4) * .05 * t; } }
    A.needsUpdate = true; }
  if (F.madMq) F.madMq.material.emissiveIntensity = .4 + Math.abs(Math.sin(jt * 2.2)) * 1.4;
  if (!F.neon) return; const night = Math.max(0, Math.min(1, (Math.abs(ENV.hour - 12) - 5) / 3)), v = Math.round(night * 10) / 10; if (v === last) return; last = v; F.neon.material.opacity = .25 + v * .75; F.neon.material.size = .35 + v * .25; if (F.glowM) F.glowM.emissiveIntensity = .2 + v * 2.4; }
export const FLON_DBG = F;
