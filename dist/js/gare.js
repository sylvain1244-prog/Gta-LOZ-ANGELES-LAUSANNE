// v41 : la vraie gare de Lausanne dans le quartier CFF. Avant : deux blocs géants des données (39 m et 23 m de haut)
// posés sur les voies. Maintenant : bâtiment des voyageurs (1916) en pierre claire, ailes à arcades,
// grand hall central à trois baies cintrées, pavillons d'angle, toits en mansarde d'ardoise ; quais
// en béton avec ligne de sécurité, marquises sur colonnes, horloges, panneaux de voie ; deux trains à quai.
// Repère : axe des voies (d), décalage vers le sud (n), centre c — mesurés sur les voies swissTLM3D.
import { THREE } from './core.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const C = [-202.08, 592.86], D = [0.97459, 0.22398], N = [-D[1], D[0]], ROT = Math.atan2(-D[1], D[0]);
export const GARE_AXIS = { C, D, N };
const P = (a, o) => [C[0] + D[0] * a + N[0] * o, C[1] + D[1] * a + N[1] * o];
const toAO = (x, z) => { const dx = x - C[0], dz = z - C[1]; return [dx * D[0] + dz * D[1], dx * N[0] + dz * N[1]]; };
// voies mesurées (décalages en m) et quais entre elles
const TRACKS = [-22.5, -18.5, -14.5, -3, 1, 12.5, 16.5, 26.5];
const PLATS = [{ o: -29.5, w: 9, n: '1' }, { o: -8.75, w: 8, n: '3 · 4' }, { o: 6.75, w: 8, n: '5 · 6' }, { o: 21.5, w: 6.5, n: '7 · 8' }];
const BV = { a0: -150, a1: 50, o0: -58, o1: -35 }, HALL = { a: -34, w: 44 };
const PA0 = -175, PA1 = 85;
export function gareHasRailBed(x,z){const [a,o]=toAO(x,z);return a>=PA0-30&&a<=PA1+30&&o>=-24.4&&o<=28.4;}

function ctex(w, h, fn, rx = 1, ry = 1) { const c = document.createElement('canvas'); c.width = w; c.height = h; fn(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rx, ry); t.anisotropy = 4; return t; }
const stone = (g,W,H)=>{
  g.fillStyle='#cec4b0';g.fillRect(0,0,W,H);
  for(let y=0;y<H;y+=14)for(let x=(y/14%2)*17-34;x<W;x+=34){
    const shade=(Math.abs(x*13+y*17)%16)/100;
    g.fillStyle='rgba(103,86,59,'+shade+')';g.fillRect(x+1,y+1,33,13);
    g.fillStyle='rgba(255,248,231,.20)';g.fillRect(x+1,y+1,31,1);
    g.fillStyle='rgba(81,73,62,.20)';g.fillRect(x,y+13,34,1);
  }
  for(let i=0;i<1500;i++){g.fillStyle=i%3?'rgba(87,76,61,.11)':'rgba(248,238,213,.22)';g.fillRect((i*53)%W,(i*79+i%19)%H,1+(i%2),1);}
};
// une travée d'aile (6 m) : arcade au rez, deux étages de fenêtres, corniche
function bayTex(len) {
  return ctex(128, 320, (g, W, H) => {
    stone(g, W, H);
    g.fillStyle = '#c9bc9e'; g.fillRect(0, 0, W, 18); g.fillRect(0, 108, W, 8); g.fillRect(0, 206, W, 6); // corniche et cordons
    const win = (x, y, w, h, arch) => { g.fillStyle = '#b8a888'; g.fillRect(x - 4, y - 4, w + 8, h + 8); g.fillStyle = '#28323c'; if (arch) { g.beginPath(); g.moveTo(x, y + h); g.lineTo(x, y + w / 2); g.arc(x + w / 2, y + w / 2, w / 2, Math.PI, 0); g.lineTo(x + w, y + h); g.fill(); } else g.fillRect(x, y, w, h);
      g.fillStyle = 'rgba(190,210,225,.35)'; g.fillRect(x + 3, y + (arch ? w / 2 : 3), w / 2 - 4, h * .5); g.strokeStyle = '#e8e0cc'; g.lineWidth = 2; g.beginPath(); g.moveTo(x + w / 2, y + (arch ? 2 : 0)); g.lineTo(x + w / 2, y + h); g.moveTo(x, y + h * .45); g.lineTo(x + w, y + h * .45); g.stroke(); };
    win(40, 36, 48, 60, false); win(40, 126, 48, 66, false);
    g.fillStyle = '#c4b698'; g.fillRect(0, 220, W, H - 220); for (let y = 228; y < H; y += 14) { g.fillStyle = 'rgba(80,60,30,.18)'; g.fillRect(0, y, W, 2); } // soubassement en bossage
    win(26, 232, 76, 88, true);
  }, len / 6, 1);
}
// le grand hall : trois baies cintrées, horloge, inscription
function hallTex() {
  return ctex(512, 512, (g, W, H) => {
    stone(g, W, H);
    g.fillStyle = '#c9bc9e'; g.fillRect(0, 0, W, 26); g.fillRect(0, 470, W, 42);
    for (let i = 0; i < 3; i++) { const x = 40 + i * 152, w = 128, y = 150, h = 320;
      g.fillStyle = '#b8a888'; g.beginPath(); g.moveTo(x - 8, y + h); g.lineTo(x - 8, y + w / 2); g.arc(x + w / 2, y + w / 2, w / 2 + 8, Math.PI, 0); g.lineTo(x + w + 8, y + h); g.fill();
      g.fillStyle = '#2a3440'; g.beginPath(); g.moveTo(x, y + h); g.lineTo(x, y + w / 2); g.arc(x + w / 2, y + w / 2, w / 2, Math.PI, 0); g.lineTo(x + w, y + h); g.fill();
      g.strokeStyle = '#d8d2c0'; g.lineWidth = 3; for (let k = 1; k < 4; k++) { g.beginPath(); g.moveTo(x + k * w / 4, y + 10); g.lineTo(x + k * w / 4, y + h); g.stroke(); } for (let yy = y + 90; yy < y + h; yy += 46) { g.beginPath(); g.moveTo(x, yy); g.lineTo(x + w, yy); g.stroke(); }
      g.fillStyle = 'rgba(255,220,150,.18)'; g.fillRect(x + 4, y + h - 80, w - 8, 76); }
    g.fillStyle = '#403c35'; g.font = '700 55px Arial, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
    const letters = [...'LAUSANNE'], adv = letters.map(ch => g.measureText(ch).width), spacing = 7, total = adv.reduce((a,b)=>a+b,0) + (letters.length-1)*spacing;
    // Drawing is mirrored geometrically only by the face orientation, never by the texture.
    if(total < W-30){let x=(W-total)*.5;letters.forEach((ch,i)=>{g.fillText(ch,x+adv[i]*.5,57);x+=adv[i]+spacing;});}
    else g.fillText('LAUSANNE', W*.5,57,W-55);
    g.fillStyle = '#f4f2ec'; g.beginPath(); g.arc(W / 2, 112, 26, 0, 7); g.fill(); g.strokeStyle = '#333'; g.lineWidth = 4; g.stroke();
    for(let i=0;i<12;i++){ const a=i*Math.PI/6;g.beginPath();g.moveTo(W/2+Math.sin(a)*18,112-Math.cos(a)*18);g.lineTo(W/2+Math.sin(a)*22,112-Math.cos(a)*22);g.stroke(); }
  });
}
function trainTex(kind) { // côté d'une voiture : IC à deux niveaux (blanc, bandeau rouge) ou RE (rouge)
  return ctex(512, 128, (g, W, H) => {
    const red = '#c8102e';
    g.fillStyle = kind === 're' ? red : '#f2f2f0'; g.fillRect(0, 0, W, H);
    g.fillStyle = kind === 're' ? '#f2f2f0' : red; g.fillRect(0, kind === 're' ? 96 : 104, W, 10);
    g.fillStyle = '#1e2832'; const rows = kind === 're' ? [34] : [22, 66];
    for (const y of rows) for (let x = 30; x < W - 40; x += 46) if (x < 210 || x > 290) g.fillRect(x, y, 38, 26);
    g.fillStyle = kind === 're' ? '#f2f2f0' : red; g.fillRect(222, 30, 56, 80); g.fillStyle = '#1e2832'; g.fillRect(228, 36, 20, 46); g.fillRect(252, 36, 20, 46);
    g.fillStyle = '#5a5e64'; g.fillRect(0, 118, W, 10);
  });
}
const std = (c, o = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: o.r ?? .7, metalness: o.m ?? 0, ...o.x });

export function buildGare(sc, Dd, { g, Y, hz, solids }) {
  const grp = new THREE.Group(); grp.name = 'gare-lausanne'; g.add(grp);
  const gy = (a, o) => { const [x, z] = P(a, o); return Y + hz(x, z); };
  const put = (geo, a, o, y) => { const [x, z] = P(a, o); geo.rotateY(ROT); geo.translate(x, y, z); return geo; };
  const mesh = (geos, m, sh = true) => { if (!geos.length) return null; const me = new THREE.Mesh(mergeGeometries(geos), m); me.castShadow = sh; me.receiveShadow = true; grp.add(me); return me; };
  const rect = (a0, a1, o0, o1, y0, top) => { const poly = [P(a0, o0), P(a1, o0), P(a1, o1), P(a0, o1)], xs = poly.map(p => p[0]), zs = poly.map(p => p[1]); solids.push({ poly, bb: [Math.min(...xs), Math.max(...xs), Math.min(...zs), Math.max(...zs)], y0, top }); };
  // ---------------- bâtiment des voyageurs
  const base = Math.min(gy(BV.a0, BV.o0), gy(BV.a1, BV.o0), gy(BV.a0, BV.o1), gy(BV.a1, BV.o1), gy(HALL.a, -46)) - .3;
  const dep = BV.o1 - BV.o0, om = (BV.o0 + BV.o1) / 2, WH = 16, slate = std(0x4a5058, { r: .6, m: .2 }), cap = std(0xc9bc9e, { r: .85 });
  const pieces = [[BV.a0, HALL.a - HALL.w / 2 - 14], [HALL.a + HALL.w / 2 + 14, BV.a1]];
  const mansard = (a0, a1, o0, o1, y, h, inset) => { // toit en mansarde : prisme trapézoïdal le long de l'axe
    const L = a1 - a0, w = o1 - o0, s = new THREE.Shape([new THREE.Vector2(-w / 2, 0), new THREE.Vector2(w / 2, 0), new THREE.Vector2(w / 2 - inset, h), new THREE.Vector2(-w / 2 + inset, h)]);
    const geo = new THREE.ExtrudeGeometry(s, { depth: L, bevelEnabled: false }); geo.rotateY(Math.PI / 2); geo.translate(-L / 2, 0, 0); // extrusion le long de X local
    return put(geo, (a0 + a1) / 2, (o0 + o1) / 2, y); };
  const roofs = [], caps = [];
  for (const [a0, a1] of pieces) {
    const L = a1 - a0; const m = new THREE.Mesh(new THREE.BoxGeometry(L, WH, dep), [std(0xd9cdb2), std(0xd9cdb2), cap, cap, new THREE.MeshStandardMaterial({ map: bayTex(L), roughness: .85 }), new THREE.MeshStandardMaterial({ map: bayTex(L), roughness: .85 })]);
    const [x, z] = P((a0 + a1) / 2, om); m.position.set(x, base + WH / 2, z); m.rotation.y = ROT; m.castShadow = m.receiveShadow = true; grp.add(m);
    caps.push(put(new THREE.BoxGeometry(L + .6, .5, dep + .8), (a0 + a1) / 2, om, base + WH + .25));
    roofs.push(mansard(a0, a1, BV.o0, BV.o1, base + WH + .5, 5, 4));
    rect(a0, a1, BV.o0, BV.o1, base - 1, base + WH + 6);
  }
  // pavillons d'angle (plus hauts) entre les ailes et le hall
  for (const s of [-1, 1]) { const a = HALL.a + s * (HALL.w / 2 + 7), L = 14, H = 19;
    const m = new THREE.Mesh(new THREE.BoxGeometry(L, H, dep + 2), [cap, cap, cap, cap, new THREE.MeshStandardMaterial({ map: bayTex(L), roughness: .85 }), new THREE.MeshStandardMaterial({ map: bayTex(L), roughness: .85 })]);
    const [x, z] = P(a, om); m.position.set(x, base + H / 2, z); m.rotation.y = ROT; m.castShadow = true; grp.add(m);
    caps.push(put(new THREE.BoxGeometry(L + .8, .6, dep + 3), a, om, base + H + .3)); roofs.push(mansard(a - L / 2, a + L / 2, BV.o0 - 1, BV.o1 + 1, base + H + .6, 6, 5));
    rect(a - L / 2, a + L / 2, BV.o0 - 1, BV.o1 + 1, base - 1, base + H + 7); }
  // grand hall central (24 m), ouvert vers la place et les quais par ses baies
  { const L = HALL.w, H = 24, ht = hallTex();
    const m = new THREE.Mesh(new THREE.BoxGeometry(L, H, dep + 4), [cap, cap, cap, cap, new THREE.MeshStandardMaterial({ map: ht, roughness: .8 }), new THREE.MeshStandardMaterial({ map: ht, roughness: .8 })]);
    const [x, z] = P(HALL.a, om); m.position.set(x, base + H / 2, z); m.rotation.y = ROT; m.castShadow = true; grp.add(m);
    caps.push(put(new THREE.BoxGeometry(L + 1, .7, dep + 5), HALL.a, om, base + H + .35)); roofs.push(mansard(HALL.a - L / 2, HALL.a + L / 2, BV.o0 - 2, BV.o1 + 2, base + H + .7, 7, 7));
    rect(HALL.a - L / 2, HALL.a + L / 2, BV.o0 - 2, BV.o1 + 2, base - 1, base + H + 8);
    // aiguilles de l'horloge (façade nord, côté place)
    for (const [len, th] of [[.75, .14], [1.05, .09]]) { const h = new THREE.Mesh(new THREE.BoxGeometry(th, len, .05).translate(0, len / 2, 0), std(0x1a1a1a)); const [cx, cz] = P(HALL.a, BV.o0 - 2 - .06); h.position.set(cx, base + H * (1-112/512), cz); h.rotation.y = ROT + Math.PI; grp.add(h); (sc.gareHands = sc.gareHands || []).push(h); } }
  mesh(roofs, slate); mesh(caps, cap, false);
  // ---------------- quais, lignes de sécurité, marquises, horloges, panneaux
  const pl = [], line = [], col = [], roof = [], skylights = [], under = [], clocks = [];
  const panelTex = ctex(512,104,(g,W,H)=>{
    g.fillStyle='#173564';g.fillRect(0,0,W,H);g.fillStyle='#f5f7fb';g.font='700 65px Arial,sans-serif';
    g.textBaseline='middle';g.fillText('Lausanne',27,H/2+1);g.fillStyle='#fff';g.fillRect(W-96,0,2,H);
    g.font='700 34px Arial,sans-serif';g.textAlign='center';g.fillText('CFF',W-48,H/2+1);
  });
  const railSign = new THREE.MeshBasicMaterial({map:panelTex});
  // The curved profile recalls the historical steel-and-glass hall, but remains within the original roof spans.
  const slope=(k,half)=>1.33*Math.max(0,1-Math.pow(k/half,2));
  const tile=(a,len,off,k1,k2,h,half)=>{
    const [p1,p2,p3,p4]=[P(a,off+k1),P(a+len,off+k1),P(a,off+k2),P(a+len,off+k2)];
    const y1=h+slope(k1,half),y2=h+slope(k2,half),pos=[p1[0],y1,p1[1],p3[0],y2,p3[1],p2[0],y1,p2[1],p2[0],y1,p2[1],p3[0],y2,p3[1],p4[0],y2,p4[1]];
    const geo=new THREE.BufferGeometry();geo.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));
    geo.setAttribute('uv',new THREE.Float32BufferAttribute([0,0,0,1,1,0,1,0,0,1,1,1],2));geo.computeVertexNormals();return geo;
  };
  sc.plats = [];
  for (const q of PLATS) {
    const L = PA1 - PA0, top = gy(-40, q.o) + .55;
    pl.push(put(new THREE.BoxGeometry(L, .9, q.w), (PA0 + PA1) / 2, q.o, top - .45));
    for (const s of [-1, 1]) line.push(put(new THREE.BoxGeometry(L, .02, .12), (PA0 + PA1) / 2, q.o + s * (q.w / 2 - .8), top + .01));
    sc.plats.push({ o0: q.o - q.w / 2, o1: q.o + q.w / 2, top });
    const rw = q.w + 2.4, ry = top + 4.6;
    for (let a = PA0 + 8; a < PA1 - 4; a += 12) { col.push(put(new THREE.CylinderGeometry(.16, .2, 4.6, 8), a, q.o, top + 2.3)); col.push(put(new THREE.BoxGeometry(.2, .25, rw - 1), a, q.o, ry - .15)); solids.push({ x: P(a, q.o)[0], z: P(a, q.o)[1], r: .3, y0: top - 1, top: ry }); }
    const half=rw*.5,a0=PA0+7,len=L-10;
    for(let i=0;i<10;i++){
      const u=(i/5-1)*half,v=((i+1)/5-1)*half;
      (i===3||i===6?skylights:roof).push(tile(a0,len,q.o,u,v,ry+.13,half));
      const k=(u+v)/2;
      col.push(put(new THREE.BoxGeometry(len,.074,.068),a0+len*.5,q.o+k,ry+.16+slope(k,half)));
    }
    for(const k of [-half,half])under.push(put(new THREE.BoxGeometry(len,.18,.12),a0+len*.5,q.o+k,ry));
    for(let a=a0;a<=a0+len;a+=5){
      // Arched braces create a readable silhouette from the platform and from flight.
      for(let i=0;i<10;i++){
        const u=(i/5-1)*half,v=((i+1)/5-1)*half,dy=slope(v,half)-slope(u,half);
        const b=new THREE.BoxGeometry(.11,.115,Math.hypot(v-u,dy)+.026).rotateX(-Math.atan2(dy,v-u));
        col.push(put(b,a,q.o+(u+v)*.5,ry+.12+(slope(u,half)+slope(v,half))*.5));
      }
    }
    for(const a of [-109,28])for(const s of [-1,1]){
      const p=new THREE.Mesh(new THREE.PlaneGeometry(3.6,.73),railSign),[x,z]=P(a,q.o+s*.13);
      p.position.set(x,ry-1.2,z);p.rotation.y=ROT+(s>0?0:Math.PI);p.name='Lausanne · panneau de quai';grp.add(p);
      if(s===1)col.push(put(new THREE.BoxGeometry(3.68,.79,.20),a,q.o,ry-1.2));
    }
    for (const a of [-110, -34, 40]) { const ck = new THREE.CylinderGeometry(.45, .45, .1, 20); ck.rotateX(Math.PI / 2); clocks.push(put(ck, a, q.o, ry - 1)); col.push(put(new THREE.BoxGeometry(.05, .6, .05), a, q.o, ry - .4)); }
    // panneau « Voie » (fond bleu, lettres blanches) sous la marquise
    const sg = new THREE.Mesh(new THREE.PlaneGeometry(2.4, .7), new THREE.MeshBasicMaterial({ map: ctex(256, 76, (g2, W, H) => { g2.fillStyle = '#1d3c78'; g2.fillRect(0, 0, W, H); g2.fillStyle = '#fff'; g2.font = 'bold 44px Arial'; g2.textAlign = 'center'; g2.textBaseline = 'middle'; g2.fillText('Voie ' + q.n, W / 2, H / 2 + 2); }), side: THREE.DoubleSide }));
    for (const a of [-80, 10]) { const s2 = sg.clone(); const [x, z] = P(a, q.o); s2.position.set(x, ry - 1.2, z); s2.rotation.y = ROT + Math.PI / 2; grp.add(s2); }
  }
  mesh(pl, std(0xb8b4ac, { r: .9 }), false); mesh(line, new THREE.MeshBasicMaterial({ color: 0xf2f2ec }), false);
  mesh(col, std(0x5d636b, { m: .6, r: .4 })); const rib=ctex(512,64,(g,w,h)=>{
    g.fillStyle='#8e979d';g.fillRect(0,0,w,h);
    for(let j=0;j<h;j+=7){g.fillStyle='#738089';g.fillRect(0,j,w,2);g.fillStyle='#aab1b4';g.fillRect(0,j+2,w,1);}
    for(let i=8;i<w;i+=32){g.fillStyle='rgba(26,30,35,.19)';g.fillRect(i,0,1,h);}
  });
  const canopy=mesh(roof,std(0xffffff,{m:.19,r:.61,x:{side:THREE.DoubleSide,map:rib}}),false);canopy.name='Lausanne · marquises cintrées';
  const glass=mesh(skylights,std(0xa9c7d5,{m:.16,r:.24,x:{transparent:true,opacity:.53,depthWrite:false,side:THREE.DoubleSide}}),false);glass.name='Lausanne · bandes vitrées';glass.renderOrder=1;
  mesh(under, std(0xdfe2e4, { r: .6 }), false);
  mesh(clocks, std(0xf4f4f0, { r: .4 }), false);
  // ---------------- voies : ballast et rails sur la zone de la gare
  const bal = [], rails = [], sleepers=[];
  for (const o of TRACKS) { bal.push(put(new THREE.BoxGeometry(PA1 - PA0 + 60, .2, 3.2), (PA0 + PA1) / 2, o, gy(-40, o) + .05));
    for(let a=PA0-24;a<PA1+24;a+=.72)sleepers.push([a,o,gy(-40,o)+.171]);
    for (const s of [-.72, .72]) rails.push(put(new THREE.BoxGeometry(PA1 - PA0 + 60, .16, .08), (PA0 + PA1) / 2, o + s, gy(-40, o) + .23)); }
  const ballastMap=ctex(256,256,(g,w,h)=>{
    g.fillStyle='#686058';g.fillRect(0,0,w,h);
    const tones=['#9a8f81','#7b756e','#514d47','#a89985','#68605b','#aba194'];
    for(let i=0;i<2880;i++){
      const x=(i*71+i%29)%w,y=(i*47+i%79)%h,k=1+(i*13%5);
      g.fillStyle=tones[(i*41)%tones.length];g.fillRect(x,y,k,1+(i*3%4));
    }
  },64,2);
  const ballast=mesh(bal,new THREE.MeshStandardMaterial({map:ballastMap,roughness:1}),false);ballast.name='Lausanne · ballast granulaire';
  const sl=new THREE.InstancedMesh(new THREE.BoxGeometry(.22,.11,2.48),std(0x817970,{r:.92}),sleepers.length),obj=new THREE.Object3D(),tc=new THREE.Color();
  sleepers.forEach(([a,o,y],i)=>{const [x,z]=P(a,o);obj.position.set(x,y,z);obj.rotation.y=ROT;obj.updateMatrix();sl.setMatrixAt(i,obj.matrix);sl.setColorAt(i,tc.setScalar(.72+(i%13)*.02));});sl.computeBoundingSphere();sl.receiveShadow=true;sl.name='Lausanne · traverses';grp.add(sl);
  mesh(rails, std(0x9aa0a8, { m: .9, r: .3 }), false);
  // ---------------- deux trains à quai
  const train = (o, a0, cars, kind) => { const side = new THREE.MeshStandardMaterial({ map: trainTex(kind), roughness: .45 }), body = std(kind === 're' ? 0xc8102e : 0xf2f2f0, { r: .45 }), top = std(0x8a9098, { r: .5, m: .3 });
    const H = kind === 're' ? 3.9 : 4.35, len = kind === 're' ? 18 : 26.8, y = gy(-40, o) + .3;
    for (let i = 0; i < cars; i++) { const a = a0 + i * (len + .6) + len / 2; const m = new THREE.Mesh(new THREE.BoxGeometry(len, H, 2.85), [body, body, top, top, side, side]); const [x, z] = P(a, o); m.position.set(x, y + H / 2 + .2, z); m.rotation.y = ROT; m.castShadow = true; grp.add(m);
      rect(a - len / 2, a + len / 2, o - 1.45, o + 1.45, y - 1, y + H + .3); } };
  train(-3, -150, 6, 'ic'); train(12.5, -120, 4, 're');
  // sols surélevés des quais
  sc.extraFloor = (x, z) => { const [a, o] = toAO(x, z); if (a < PA0 || a > PA1) return null; for (const q of sc.plats) if (o > q.o0 && o < q.o1) return q.top; return null; };
  return { plats: PLATS.length, tracks: TRACKS.length };
}
// la gare du jeu remplace les blocs des données qui couvraient les voies (polygone « Gare de Lausanne » et marquises en hangar)
export function gareFilter(D) {
  D.buildings = (D.buildings || []).filter(b => {
    if (!b.p) return true; if (b.name === 'Gare de Lausanne') return false;
    let inside = 0; for (const [x, z] of b.p) { const [a, o] = toAO(x, z); if (a > PA0 - 20 && a < PA1 + 20 && o > -60 && o < 32) inside++; }
    return inside < b.p.length * .5;
  });
}
export function gareTick(sc) {
  if (!sc.gareHands) return; const h = (window.__LZ?.ENV?.hour) ?? 12;
  sc.gareHands[0].rotation.z = -(h % 12) / 12 * Math.PI * 2; sc.gareHands[1].rotation.z = -((h % 1) * 60) / 60 * Math.PI * 2;
}
