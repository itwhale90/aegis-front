"""Run in Blender with the saved V assembly open. Dimensions include rifle."""
import base64
from pathlib import Path
import bpy
from mathutils import Vector

root = Path(__file__).resolve().parents[2]
scene = bpy.context.scene
deps = bpy.context.evaluated_depsgraph_get()
points = [o.matrix_world @ v.co for obj in scene.objects if obj.type == 'MESH'
          for o in [obj.evaluated_get(deps)] for v in o.data.vertices]
lo, hi = [Vector([op(p[i] for p in points) for i in range(3)]) for op in (min, max)]
center = (lo + hi) / 2
w, d, h = hi - lo
bpy.ops.object.camera_add()
cam = scene.camera = bpy.context.object
cam.data.type = 'ORTHO'
cam.data.ortho_scale = max(hi-lo)*1.36
scene.render.engine = 'CYCLES'
scene.cycles.samples = 48
scene.cycles.max_bounces = 1
scene.cycles.use_denoising = True
scene.render.resolution_x = scene.render.resolution_y = 640
scene.render.resolution_percentage = 100
scene.render.film_transparent = True
scene.view_settings.view_transform = 'Standard'
scene.world = bpy.data.worlds.new('Studio')
scene.world.use_nodes = True
scene.world.node_tree.nodes.get('Background').inputs[0].default_value = (.62,.66,.75,1)
bpy.ops.object.light_add(type='SUN', rotation=(.48,-.6,-.36))
bpy.context.object.data.energy = 2.2
svg = [f"""<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1920 1440" width="1920" height="1440">
<defs><pattern id="grid" width="32" height="32" patternUnits="userSpaceOnUse"><path d="M32 0H0V32" fill="none" stroke="#203749"/></pattern></defs>
<path fill="#0c1724" d="M0 0H1920V1440H0z"/><path fill="url(#grid)" d="M0 96H1920V1440H0z"/>
<g fill="#d7e9f5" font-family="monospace" font-size="24">
<text x="32" y="62" font-size="38" font-weight="bold">WARDEN / V</text>
<text x="1888" y="60" text-anchor="end">HOVER + RIFLE　 /　 W {w:.2f}　 D {d:.2f}　 H {h:.2f}　 [BU]</text>"""]
views = [('FRONT',(0,-1,0)),('SIDE',(-1,0,0)),('REAR',(0,1,0)),
         ('-36 DEG',(-.72654,-1,.15)),('+36 DEG',(.72654,-1,.15)),('TOP',(0,0,1))]
for i,(label,direction) in enumerate(views):
    cam.location = center + Vector(direction).normalized()*20
    cam.rotation_euler = (center-cam.location).to_track_quat('-Z','Y').to_euler() if i!=5 else (0,0,0)
    path = root/'test-output'/f'drawing-{i}.png'
    scene.render.filepath = str(path)
    bpy.ops.render.render(write_still=True)
    data = base64.b64encode(path.read_bytes()).decode()
    svg.append(f"""<g transform="translate({640*(i%3)} {96+672*(i//3)})">
<rect width="640" height="672" stroke="#426276" fill="none"/>
<path d="M320 60V635M24 352H616" stroke="#45667b" stroke-dasharray="8 6"/>
<text x="28" y="44" fill="#80e4da">0{i+1} / {label}</text>
<image y="32" width="640" height="640" href="data:image/png;base64,{data}"/></g>""")
svg.append('</g></svg>')
(root/'tmp/initial-mechs/art/warden/v/05-ortho.svg').write_text('\n'.join(svg),encoding='utf-8')
