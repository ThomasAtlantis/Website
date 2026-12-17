import bpy as b, json, sys
import numpy as np
from pathlib import Path
R = Path(__file__).resolve().parents[1]
D = R.parents[1] / 'tmp' / 'homepage' / 'render'
D.mkdir(parents=True, exist_ok=True)

def open_scene():
    b.ops.wm.open_mainfile(filepath=str(R/'清川.blend'))
    scene = b.context.scene
    scene.frame_set(1)
    scene.cycles.device = 'CPU'
    if 'optix' in sys.argv:
        prefs = b.context.preferences.addons['cycles'].preferences
        prefs.compute_device_type = 'OPTIX'
        prefs.refresh_devices()
        for device in prefs.devices:
            device.use = device.type == 'OPTIX'
        if any(device.use for device in prefs.devices):
            scene.cycles.device = 'GPU'
    return scene

s = open_scene()
if 'draft' in sys.argv:
 s.cycles.samples=7;s.render.filepath=str(D/'draft.png');b.ops.render.render(write_still=True);raise SystemExit(0)
b.context.view_layer.update();dg=b.context.evaluated_depsgraph_get();cam=s.camera;view=cam.matrix_world.inverted();proj=cam.calc_matrix_camera(dg,x=1920,y=1080)@view
A=np.array(proj);mat=np.vstack((960*(A[0]+A[3]),540*(A[3]-A[1]),A[3]));(D/'camera.json').write_text(json.dumps(mat.tolist()))
tri=[];water=[]
for o in s.objects:
 if o.hide_render or o.type not in ['MESH','CURVE','FONT']:continue
 ev=o.evaluated_get(dg);me=ev.to_mesh();me.calc_loop_triangles();verts=np.array([v.co[:] for v in me.vertices]);idx=np.array([f.vertices[:] for f in me.loop_triangles]);
 if idx.size:
  pt=np.column_stack((verts,np.ones(len(verts))))@(mat@np.array(ev.matrix_world)).T;pt[:,:2]/=pt[:,2:];tri.append(pt[idx]);water.extend([int(o.name.split('.')[0] in ['River','Ripple','Gold reflection'])]*len(idx))
 ev.to_mesh_clear()
np.savez(D/'mesh.npz',tri=np.concatenate(tri),water=water)
for i,n in enumerate(['empty','literature','project','technology','art','activity','about'],1):
 s.frame_set(i);s.render.filepath=str(D/(n+'.png'));b.ops.render.render(write_still=True)
s.frame_set(1)
for i in (59,68,100,244):
 o=b.data.objects[f'Glazing.{i:03d}'];o.material_slots[0].link='OBJECT';o.material_slots[0].material=b.data.materials['lit'];q=mat@np.array([*o.location,1]);print('Window',i,q[:2]/q[2],flush=True)
s.render.filepath=str(D/'windows.png');b.ops.render.render(write_still=True)
s.render.image_settings.color_mode='RGBA';s.render.film_transparent=True;s.cycles.samples=8
for o in s.objects:
 if o.type!='LIGHT':o.hide_render=o.hide_render or not(o.type=='MESH' and o.location.y<-17.91 and o.dimensions.x<20)
s.render.filepath=str(D/'front.png');b.ops.render.render(write_still=True)

# Reload to discard temporary lights and foreground visibility changes.
s = open_scene()
from mathutils import Vector
from bpy_extras.object_utils import world_to_camera_view
def render(n):
 s.render.filepath=str(D/(n+'.png'));b.ops.render.render(write_still=True)
def screen(x,y,z):
 v=world_to_camera_view(s,s.camera,Vector((x,y,z)));return [round(1920*v.x,3),round(1080*(1-v.y),3),round(v.z,3)]
C=list(b.data.collections['Public space'].objects);start=[j for j,o in enumerate(C) if o.name.startswith('Vehicle')];assert len(start)==5
cars=[C[i:j] for i,j in zip(start,start[1:])];assert all(g[-1].type=='LIGHT' for g in cars)
for g in cars:
 for o in g:o.hide_render=True
meta={};s.render.image_settings.color_mode='RGBA';s.render.film_transparent=True;s.cycles.samples=12
for o in s.objects:
 if o.type!='LIGHT':o.hide_render=True
for key,g in [('bus',cars[0]),('car',cars[2])]:
 x0,y,_=g[0].location;meta[key]={'lane':[screen(x,y,-.193) for x in range(-50,51)],'stop':-8.8}
 for o in g:o.hide_render=False
 orig=[o.location.copy() for o in g]
 for x in ([-18,-8.6,-5,8,16] if key=='bus' else [-18,-8,2,11]):
  for a,o in zip(orig,g):o.location.x=a.x+x-x0
  render(key+str(x))
 for o in g:o.hide_render=True
(D/'coords.json').write_text(json.dumps(meta))
