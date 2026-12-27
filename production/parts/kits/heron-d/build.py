"""Add one complete Heron module to a prepared SD-02 standard Blender frame."""
from pathlib import Path
import bpy,runpy
from contextlib import contextmanager

src=Path(__file__).resolve().parent
slots=('arms','torso','legs')
tools=runpy.run_path(str(src.parents[3]/'scripts/blender/humanoid-plates.py'))

@contextmanager
def group(slot):
    before=set(bpy.context.scene.objects)
    collection=bpy.data.collections.new('Heron.'+slot)
    bpy.context.scene.collection.children.link(collection)
    yield
    for obj in list(bpy.context.scene.objects):
        if obj in before or obj.type!='MESH':continue
        obj['part']=slot
        collection.objects.link(obj)
        bpy.context.scene.collection.objects.unlink(obj)

def attach(rig,slot):
    if slot not in slots: raise ValueError(slot)
    kit=runpy.run_path(str(src/(slot+'.py')))
    bones,j=rig['bones'],rig['skeleton']['joints']
    with group(slot):
        if slot=='torso':
            kit['chassis'](bones['waist'])
            kit['pelvis'](rig['root'])
            return
        for side,s in [('L',-1),('R',1)]:
            def b(key):return bones[key+side]
            def d(a,c):return tuple(y-x for x,y in zip(j[a+side],j[c+side]))
            if slot=='arms':
                tools['socket'](rig,'pauldron'+side,'waist','shoulder'+side)
                kit['shoulder'](b('pauldron'),s)
                for part in ('digits','tips','thumb'):
                    bones[part+side]=rig['pivot'](part+side,b('grip'),rig['Vector']())
                kit['arm'](b,d,s)
            else:
                kit['leg'](b,d,s)
                kit['vernier'](rig,side)
