import bpy as b, bmesh,json,sys
from mathutils import Vector,Matrix
b.ops.wm.read_factory_settings(use_empty=True)
s=b.context.scene
D=b.data
mats={}
for a in json.load(open('model.json')):
 m=D.meshes.new('item')
 ix=a['faces'];m.from_pydata(a['verts'],[],[ix[i:i+3] for i in range(0,len(ix),3)])
 bm=bmesh.new();bm.from_mesh(m)
 bmesh.ops.remove_doubles(bm,verts=bm.verts[:],dist=0.0001)
 if a['box']:bmesh.ops.dissolve_limit(bm,angle_limit=.005,verts=bm.verts[:],edges=bm.edges[:])
 bm.to_mesh(m);bm.free();m.update()
 x=D.objects.new('part',m);s.collection.objects.link(x)
 x.matrix_world=Matrix(((1,0,0,0),(0,0,-1,0),(0,1,0,0),(0,0,0,1))) @ Matrix([a['matrix'][i:i+4] for i in range(0,16,4)]).transposed()
 c=tuple(a['color'])
 if c not in mats:
  mat=D.materials.new('surface');mat.use_nodes=True
  p=mat.node_tree.nodes.get("Principled BSDF");p.inputs['Base Color'].default_value=(*c,1);p.inputs['Roughness'].default_value=.66
  if c[2]>.81 and c[0]<.65:p.inputs['Emission Color'].default_value=(.7,.89,1,1);p.inputs['Emission Strength'].default_value=1.1
  mats[c]=mat
 x.data.materials.append(mats[c])
 if a['box']:
  be=x.modifiers.new('edge','BEVEL');be.width=min(.028,min(x.dimensions)*.18);be.segments=3; be.harden_normals=True
 else:
  for f in m.polygons:f.use_smooth=True
def aim(o,target):
 o.rotation_euler=(Vector(target)-o.location).to_track_quat('-Z','Y').to_euler()
def area(pos,power,size,color):
 b.ops.object.light_add(type='AREA',location=pos);o=b.context.object;o.data.energy=power;o.data.shape='DISK';o.data.size=size;o.data.color=color;aim(o,(0,0,.2))
area((3,-4,6),480,5,(1,.89,.80));area((-2.02,.9,2),56,1.5,(.82,.93,1));area((-2,-.5,7.9),650,3.6,(1,.95,.87))
b.ops.object.camera_add(location=(6.7,-9.6,7.6));o=b.context.object;aim(o,(0,0,1.08));o.data.type='ORTHO';o.data.ortho_scale=6.36;s.camera=o
w=D.worlds.new('world');s.world=w;w.use_nodes=True;w.node_tree.nodes.get('Background').inputs[0].default_value=(.66,.72,.8,1);w.node_tree.nodes.get('Background').inputs[1].default_value=.52
s.render.engine='CYCLES';s.cycles.samples=24;s.cycles.use_denoising=False;s.cycles.max_bounces=4
s.render.film_transparent=True;s.render.resolution_x=1392;s.render.resolution_y=1160
s.view_settings.view_transform='AgX';s.view_settings.look='AgX - Medium High Contrast'
s.render.image_settings.file_format='PNG';s.render.filepath='hero.png';b.ops.render.render(write_still=True)
