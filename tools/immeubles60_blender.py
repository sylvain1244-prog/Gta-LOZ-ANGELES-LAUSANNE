import bpy,sys,os,math
which,out=sys.argv[sys.argv.index('--')+1:]
U='/tmp/up/'
def img(path,size=512):
  im=bpy.data.images.load(path); 
  if max(im.size)>size: im.scale(size,size)
  return im
def pmat(name,color=(1,1,1,1),image=None,rough=.85,metal=0,normal=None,alpha=None):
  m=bpy.data.materials.new(name); m.use_nodes=True; nt=m.node_tree; b=nt.nodes['Principled BSDF']
  b.inputs['Base Color'].default_value=color; b.inputs['Roughness'].default_value=rough; b.inputs['Metallic'].default_value=metal
  if image:
    t=nt.nodes.new('ShaderNodeTexImage'); t.image=image; nt.links.new(t.outputs['Color'],b.inputs['Base Color'])
    if alpha: nt.links.new(t.outputs['Alpha'],b.inputs['Alpha']); m.blend_method='CLIP' if hasattr(m,'blend_method') else None
  return m
def clean_keep(names):
  for o in list(bpy.context.scene.objects):
    if o.name not in names: bpy.data.objects.remove(o,do_unlink=True)
if which=='res':
  bpy.ops.wm.open_mainfile(filepath=U+'c1302b27-80-blender/blender/01 Residential Buildings Set.blend')
  keep=['Residential Buildings 00%d'%i for i in range(1,8)]
  clean_keep(keep)
  wall=pmat('res_wall',image=img('/tmp/glb/res_wall_ao.jpg',1024),rough=.9)
  glass=pmat('res_glass',color=(.05,.08,.11,1),rough=.12,metal=.5)
  for o in bpy.context.scene.objects:
    for s in o.material_slots: s.material = glass if s.material and s.material.name.startswith('glass') else wall
    o.location=(0,0,0)
elif which=='b2':
  src=U+'ab82481e-br0e6h1jamf4-building2/building2/'
  bpy.ops.wm.open_mainfile(filepath=src+'building.blend'); clean_keep(['Cube','Cube.001'])
  T=src+'texteur/'; files={f.rsplit('.',1)[0].lower():T+f for f in os.listdir(T)}
  for o in bpy.context.scene.objects:
    for s in o.material_slots:
      if not s.material: continue
      n=s.material.name.lower(); f=files.get(n)
      s.material=pmat('b2_'+n,image=img(f) if f else None,rough=.85, alpha=n.startswith('w') and n!='wf')
elif which=='bauhaus':
  bpy.ops.wm.open_mainfile(filepath=U+'7ce813fd-69-bauhaus.blend/Bauhaus.blend')
  white=pmat('bh_white',color=(.92,.9,.86,1)); metal=pmat('bh_metal',color=(.15,.15,.16,1),rough=.4,metal=.8); glass=pmat('bh_glass',color=(.08,.12,.16,1),rough=.1,metal=.5)
  for o in list(bpy.context.scene.objects):
    if o.type!='MESH': bpy.data.objects.remove(o,do_unlink=True); continue
    if o.name.startswith('Antenna'): bpy.data.objects.remove(o,do_unlink=True); continue
    for s in o.material_slots:
      n=s.material.name if s.material else ''
      s.material = glass if n=='Glass' else metal if n in('MetalBars',) or n.startswith('wire') else white
    if not o.material_slots: o.data.materials.append(white)
elif which=='cyber':
  bpy.ops.wm.open_mainfile(filepath=U+'b2dd7c61-15-cyber/CYBER.blend')
  for o in list(bpy.context.scene.objects):
    if o.type!='MESH' or o.name in ('Plane',): bpy.data.objects.remove(o,do_unlink=True)
  for m in bpy.data.materials:
    if m.use_nodes:
      for n in m.node_tree.nodes:
        if n.type=='TEX_IMAGE' and n.image and max(n.image.size)>512: n.image.scale(512,512)
import mathutils
SC={'res':1.0,'b2':2.2,'bauhaus':7.0,'cyber':1.6}[which]
def bounds(objs):
  mn=mathutils.Vector((1e9,)*3); mx=-mn
  for o in objs:
    for c in o.bound_box:
      w=o.matrix_world@mathutils.Vector(c); mn=mathutils.Vector(map(min,mn,w)); mx=mathutils.Vector(map(max,mx,w))
  return mn,mx
bpy.context.view_layer.update()
meshes=[o for o in bpy.context.view_layer.objects if o is not None and o.type=='MESH' and o.visible_get()]
for o in list(bpy.context.scene.objects):
  if o not in meshes: bpy.data.objects.remove(o,do_unlink=True)
bpy.ops.object.select_all(action='DESELECT')
groups=[[o] for o in meshes] if which=='res' else [meshes]
for gi,g in enumerate(groups):
  # appliquer les transformations, joindre, poser l'origine au centre bas, échelle en mètres
  for o in g: o.select_set(True)
  bpy.context.view_layer.objects.active=g[0]
  bpy.ops.object.transform_apply(location=True,rotation=True,scale=True)
  if len(g)>1: bpy.ops.object.join()
  o=bpy.context.view_layer.objects.active
  mn,mx=bounds([o]); c=mathutils.Vector(((mn.x+mx.x)/2,(mn.y+mx.y)/2,mn.z))
  o.data.transform(mathutils.Matrix.Translation(-c)); o.location=(0,0,0)
  o.data.transform(mathutils.Matrix.Scale(SC,4))
  if which!='res': o.name=which
  bpy.ops.object.select_all(action='DESELECT')
bpy.ops.export_scene.gltf(filepath=out, export_format='GLB', export_apply=True, export_yup=True, export_image_format='JPEG', export_jpeg_quality=80)
print('OK',out,os.path.getsize(out))
