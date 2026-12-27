"""원본의 FBX, 미리보기 저장 단계는 제외하고 달팽이만 내보낸다."""
from pathlib import Path
source = Path('D:/claude/smallSpace/Tools/SnailModel.py')
model = source.read_text(encoding='utf-8-sig').split('# ---------- stats')[0]
exec(compile(model, str(source), 'exec'))
out = Path(__file__).resolve().parents[1]/'public/mdl/snail.glb'
bpy.ops.export_scene.gltf(filepath=str(out), export_format='GLB', export_animations=False, export_image_format='NONE')
