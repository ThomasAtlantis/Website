import bpy as b
from pathlib import Path
R = Path(__file__).resolve().parents[1]
D = R.parents[1] / 'tmp' / 'homepage' / 'render'
D.mkdir(parents=True, exist_ok=True)
b.ops.wm.open_mainfile(filepath=str(R/'assets/street-base.blend'))
s=b.context.scene
s.frame_set(1)
import random,math
from mathutils import Vector
rng=random.Random(372)
O=b.data.objects
Curb=b.data.collections.new('Street · Kerbs');s.collection.children.link(Curb)
def block(n,x,y,z,w,d,h,k):
 b.ops.mesh.primitive_cube_add(location=(x,y,z+h/2));o=b.context.object;o.name=n;o.scale=w/2,d/2,h/2;o.data.materials.append(b.data.materials[k]);Curb.objects.link(o);b.context.collection.objects.unlink(o);return o
# Clear the whole avenue from y=-18 to -10. Preserve the side streets at the junction.
for i in range(6):
 for o in b.data.collections['Edge'+(f'.{i:03}' if i else '')].objects:o.location.y+=3.45
for sign,name in [(-1,'West'),(1,'East')]:
 o=O[name];o.location.x=sign*38.05;o.location.y=0;o.dimensions.x=25.9;o.dimensions.y=20
 block('Side kerb',sign*25.17,0,-.215,.14,20,.235,'cap');block('Corner kerb',sign*38.05,-9.94,-.215,25.9,.12,.23,'cap')
block('Far kerb',0,-18.075,-.21,118,.15,.225,'cap');block('Square kerb',0,-9.94,-.21,42,.12,.225,'cap')
for x in [-23.05,23.05]:
 for j in range(5):block('Junction stripe',x+(j-2)*.812,-8.56,-.192,.38,1.9,.013,'cap')
# Separate trees from luminaires, alternating every second gap.
def lamps(i,x,y):
 suffix=f'.{i:03}' if i else '';lamp=O['Lamp column'+suffix];delta=Vector((x-lamp.location.x,y-lamp.location.y,0))
 for part in ['Lamp column','Lantern','Hat','Pool']:O[part+suffix].location+=delta
for i,xy in enumerate([(4.56,-2.78),(-5.86,-2.78),(-19.35,-9.35),(7.05,-9.35),(20.25,-9.35),(-12.99,-9.35),(.45,-9.35),(13.65,-9.35)]):lamps(i,*xy)
for i in range(8,16):lamps(i,-40+10*(i-8),-18.64)
for part in ['Lamp column','Lantern','Hat','Pool']:
 o=O[part+'.006'].copy();o.location.x-=6.35;Curb.objects.link(o)
# Move the left row on the plaza side into the same kerb axis.
for i in range(27,30):lamps(i,-20.55,-4.75+6.6*(i-27))
# Shared restrained green palette with metre-scale mottling.
leaves=[]
for i,rgb in enumerate([(.055,.127,.118),(.072,.153,.128),(.074,.157,.158),(.064,.135,.147),(.092,.168,.132)]):
 mat=b.data.materials['leaf'].copy();mat.name='Foliage '+str(i);tree=mat.node_tree;nodes=tree.nodes;links=tree.links;bs=nodes.get('Principled BSDF');noise=nodes.new('ShaderNodeTexNoise');noise.inputs['Scale'].default_value=3.7;noise.inputs['Detail'].default_value=2.3;coord=nodes.new('ShaderNodeTexCoord');links.new(coord.outputs['Position'] if 'Position' in coord.outputs else coord.outputs['Object'],noise.inputs['Vector']);ramp=nodes.new('ShaderNodeValToRGB');links.new(noise.outputs['Fac'],ramp.inputs['Fac']);links.new(ramp.outputs[0],bs.inputs['Base Color']);
 for el,mul,t in zip(ramp.color_ramp.elements,[.85,1.18],[.26,.73]):el.position=t;el.color=tuple(c*mul for c in rgb)+(1,)
 leaves.append(mat)
front=[];alltrees=[]
for col in [b.data.collections['Park'],b.data.collections['北岸 · 滨河公园']]:
 parts=list(col.objects);west=0
 for i,trunk in enumerate(parts):
  if not trunk.name.startswith('Trunk'):continue
  crowns=parts[i+1:i+4];assert all(o.name.startswith('Crown') for o in crowns)
  origin=trunk.location.copy();x,y,z=origin
  if x==-26:
   if west>=4:
    for o in [trunk]+crowns:o.hide_render=True
    continue
   x=-26.18;y=-8+west*5;west+=1
  if y==-19:x+=2.5;y=-19.63
  if abs(x+19.55)<.01:x=-19.18
  if x==-18 and y==-8:x=-17.5
  if x==19 and y<-8:x=18.42
  trunk.location=(x,y,z);alltrees.append((x,y));f=trunk.dimensions.z/3
  height=rng.uniform(.94,1.1);width=rng.uniform(.87,1.07);a=rng.uniform(-.47,.47);tone=rng.randrange(5);trunk.scale.z*=height
  for j,o in enumerate(crowns):
   v=o.location-origin;dx=v.x*width+rng.uniform(-.13,.13)*f;dy=v.y+rng.uniform(-.1,.1)*f
   o.location=(x+dx*math.cos(a)-dy*math.sin(a),y+dx*math.sin(a)+dy*math.cos(a),v.z*height+rng.uniform(-.12,.12)*f);o.rotation_euler.z=a+rng.uniform(-.15,.15);o.scale.x*=width*rng.uniform(.94,1.07);o.scale.y*=rng.uniform(.91,1.06);o.scale.z*=height*rng.uniform(.93,1.08);o.material_slots[0].link='OBJECT';o.material_slots[0].material=leaves[tone if j!=2 else (tone+1)%5]
  if rng.random()<.46 and f>.72:
   o=crowns[1].copy();col.objects.link(o);o.scale*=.62;o.location=Vector((x-.13*f,y-.68*f,3.08*f*height));o.rotation_euler.z+=.38
  if y<-18 or x==-26.18:block('Tree pit',x,y,.001,.84,.84,.017,'ground')
b.context.view_layer.update()
for lamp in [o for o in s.objects if o.name.startswith('Lamp column')]:
 dis=min(math.hypot(lamp.location.x-x,lamp.location.y-y) for x,y in alltrees)
 if dis<2.06:print('Check lamp',lamp.name,tuple(lamp.location),dis,flush=True)
b.context.preferences.filepaths.save_version=0;s.frame_set(1);b.ops.wm.save_as_mainfile(filepath=str(D.parent/'street.blend'))
