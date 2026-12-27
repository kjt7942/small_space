"""Unity 자료의 개별 포기를 원점으로 모으고 UV를 유지한다."""
import bpy
from pathlib import Path
root = Path(__file__).resolve().parents[1]
source = Path('D:/claude/smallSpace/Assets/Resources')
bpy.ops.wm.read_factory_settings(use_empty=True)
for name in ['Fern','Celandine']:
    bpy.ops.import_scene.fbx(filepath=str(source/(name+'Scan.fbx')))
    for o in bpy.context.selected_objects:
        if o.type == 'MESH':
            o.location = (0,0,0)
            bpy.context.view_layer.objects.active = o
            bpy.ops.object.transform_apply(location=False, rotation=True, scale=True)
            print(o.name, min(v.co.z for v in o.data.vertices),max(v.co.z for v in o.data.vertices))
bpy.ops.export_scene.gltf(filepath=str(root/'public/mdl/moss_scans.glb'),export_materials='NONE')
for name in ['fern_02','celandine_01']:
    for suffix in ['Leaf','nor_gl']:
        img = bpy.data.images.load(str(source/(name+'_'+suffix+'.png')))
        print(img.size[:])
        img.file_format='WEBP'
        img.filepath_raw=str(root/'public/tex'/('veg_'+name+'_'+suffix+'.webp'))
        img.save()

