"""솔이끼, 깃털이끼, 방석이끼. 단계를 바꿔도 같은 줄기와 끝잎을 유지한다."""
import bpy
from pathlib import Path
from math import sin, cos, pi
from mathutils import Vector as V

bpy.ops.wm.read_factory_settings(use_empty=True)
root = Path(__file__).resolve().parents[1]
up = V((0, 0, 1))

def radial(a):
    return V((cos(a), sin(a), 0))

def tuft(kind, lod):
    verts, faces, colors = [], [], []
    def point(v, tint):
        verts.append(v)
        colors.append((*tint, 1))
        return len(verts)-1

    for s in range((6, 7, 9)[kind]):
        a = s*2.4 + kind
        base = radial(a)*(.202 if s else 0)
        lean = radial(a+.6)*(.12 + .08*sin(s*8))
        h = .77+.12*cos(s*7.9)
        def axis(t):
            return base + lean*t*t + up*(h*t)
        count = (32, 36, 24)[kind]
        stem = (.56, .27, .067)
        for k in range(2 if lod < 2 else 1):
            side = radial(a+k*pi/2)*(.009+lod*.004)
            j = point(base-side, stem)
            point(base+side, stem)
            point(axis(1)+side*.45, stem)
            point(axis(1)-side*.45, stem)
            faces.extend([(j,j+1,j+2),(j,j+2,j+3)])
        for i in range(count-1, -1, -1):
            n = count-1-i
            if lod == 1 and n > 6 and n%2: continue
            if lod == 2 and n > 4 and n%4: continue
            t = (i+4)/(count+4)
            b = a + (i*pi + t*1.8 + .18*sin(i*2) if kind == 1 else i*2.4)
            d, side = radial(b), radial(b+pi/2)
            length = (.214,.172,.142)[kind]*(1.08+.16*sin(i*73+s))*(1-.24*t**10)
            width = (.018,.021,.024)[kind]*(1+.38*lod)
            origin = axis(t)
            rise = .18 + .51*t**3 + .17*cos(i*39)
            tip = origin + length*(d*(1-.36*rise)+up*rise) + side*.016*sin(i)
            mid = origin.lerp(tip,.42)+up*length*.15
            shade = (.35+.65*t**2)*(.88+.12*sin(i*30+s))
            def color(k):
                return (k*shade*(1.24-.24*t), k*shade, k*shade*.82)
            if lod == 2:
                j = point(origin-side*width, color(.48))
                point(origin+side*width, color(.48))
                point(tip, color(1.18))
                faces.append((j,j+2,j+1))
            else:
                j = point(origin, color(.32))
                point(mid-side*width, color(.78))
                point(mid+side*width, color(.78))
                point(tip, color(1.45) if (i+s)%17 else (.95,.48,.19))
                if lod == 1:
                    faces.extend([(j,j+1,j+2),(j+1,j+3,j+2)])
                else:
                    point(mid-up*.011, color(1.22))
                    point(mid.lerp(tip,.63)-side*width*.49+up*.009, color(1.04))
                    point(mid.lerp(tip,.63)+side*width*.49+up*.009, color(1.04))
                    for tri in [(0,1,4),(0,4,2),(1,5,4),(4,5,6),(4,6,2),(5,3,6)]:
                        faces.append(tuple(j+x for x in tri))
    mesh = bpy.data.meshes.new('moss')
    mesh.from_pydata(verts, [], faces)
    attr = mesh.color_attributes.new(name='Color', type='FLOAT_COLOR', domain='POINT')
    for c, rgba in zip(attr.data, colors):
        c.color = rgba
    for f in mesh.polygons:
        f.use_smooth = True
    obj = bpy.data.objects.new(f'moss{kind}{lod}', mesh)
    bpy.context.collection.objects.link(obj)
    print(obj.name, len(faces))

for kind in range(3):
    for lod in range(3):
        tuft(kind,lod)
bpy.ops.export_scene.gltf(filepath=str(root/'public/mdl/moss.glb'), export_materials='NONE',
                          export_vertex_color='ACTIVE', export_all_vertex_colors=True)

