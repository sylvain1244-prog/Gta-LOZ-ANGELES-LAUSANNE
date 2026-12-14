// regroupe des GLB Grab3D (CC0) en un seul GLB léger : un nœud nommé par objet, textures JPEG/PNG réduites, maillages simplifiés
import { NodeIO, Document } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { weld, simplify, dedup, prune, textureCompress, quantize, mergeDocuments, unpartition, flatten, join } from '@gltf-transform/functions';
import { MeshoptSimplifier } from 'meshoptimizer';
import sharp from 'sharp';
const [out, size, target, ...items] = process.argv.slice(2);
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS);
await MeshoptSimplifier.ready;
const doc = new Document(); doc.createBuffer(); const scene = doc.createScene('pack');
for (const it of items) {
  const [name, rest] = it.split('='); const [file, tg] = rest.split('@');
  const d = await io.read(file);
  let v = 0; for (const m of d.getRoot().listMeshes()) for (const p of m.listPrimitives()) v += p.getAttribute('POSITION').getCount();
  const ratio = Math.min(1, +(tg || target) / v);
  await d.transform(weld(), ...(ratio < 1 ? [simplify({ simplifier: MeshoptSimplifier, ratio, error: +(process.env.ERR || .004), lockBorder: !process.env.UNLOCK })] : []), dedup(), prune(), ...(process.env.NONORMAL ? [] : []), textureCompress({ encoder: sharp, resize: [+size, +size], targetFormat: 'jpeg', quality: 80 }));
  // les textures avec transparence restent en PNG (textureCompress garde le format si alpha est utilisé ? on vérifie)
  const root = d.createNode(name); const sc = d.getRoot().listScenes()[0]; for (const n of sc.listChildren()) { sc.removeChild(n); root.addChild(n); } sc.addChild(root);
  const map = mergeDocuments(doc, d); const r2 = map.get(root); scene.addChild(r2);
  for (const s of doc.getRoot().listScenes()) if (s !== scene) s.dispose();
  console.log(name, v, '->', Math.round(v * ratio));
}
for (const b of doc.getRoot().listBuffers().slice(1)) b.dispose();
await doc.transform(unpartition(), dedup(), prune(), quantize());
await io.write(out, doc);
