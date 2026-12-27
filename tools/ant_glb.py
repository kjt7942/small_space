"""기존 Blender 조형 단계만 실행하고 FBX 대신 관절별 GLB로 저장."""
from pathlib import Path
source = Path("D:/claude/smallSpace/Tools/AntModel.py")
model = source.read_text(encoding="utf-8-sig").split("if '--studio'")[0]
exec(compile(model, str(source), 'exec'))
for side in ('L','R'):
    for k in LEGS:
        pad = bpy.data.objects[f'Pad{k}_{side}']
        p = pad.matrix_world.translation
        for sign in (-1,1):
            segment('Claw', p, p+Vector((sign*.005,.014 if k=='1' else -.014,-.005)), .0025,.0006,pad,JAW,8)
out = Path(__file__).resolve().parents[1]/'public/mdl/ant.glb'
bpy.ops.export_scene.gltf(filepath=str(out),export_format='GLB',export_animations=False,export_image_format='NONE')

# 동료는 같은 관절을 유지하되 화면에 작게 보이는 잔털과 세부 면을 줄인다.
for obj in bpy.context.scene.objects:
    if obj.type != 'MESH' or len(obj.data.polygons) < 40:
        continue
    dec = obj.modifiers.new('LOD','DECIMATE')
    dec.ratio = .015 if obj.name.startswith('Setae') else .12
bpy.ops.export_scene.gltf(filepath=str(out.with_name('ant_small.glb')), export_apply=True,
    export_format='GLB', export_animations=False, export_image_format='NONE')
