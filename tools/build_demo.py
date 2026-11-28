"""Generate the original low-poly studio mannequin with Blender in background."""
import math
from pathlib import Path

import bpy
from mathutils import Vector

bpy.ops.wm.read_factory_settings(use_empty=True)
materials = {}


def finish(obj, name, color):
    obj.name = name
    if color not in materials:
        mat = bpy.data.materials.new(color)
        rgb = [int(color[i:i + 2], 16) / 255 for i in (0, 2, 4)]
        linear = tuple(((v + .055) / 1.055) ** 2.4 if v > .04045 else v / 12.92 for v in rgb)
        mat.diffuse_color = linear + (1,)
        mat.use_nodes = True
        mat.node_tree.nodes.get("Principled BSDF").inputs["Base Color"].default_value = mat.diffuse_color
        materials[color] = mat
    obj.data.materials.append(materials[color])
    return obj


def mass(name, center, scale, color, subdivisions=1):
    bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=subdivisions, radius=1, location=center)
    obj = bpy.context.object
    obj.scale = scale
    return finish(obj, name, color)


def tube(name, a, b, r1, r2, color, sides=8):
    a, b = Vector(a), Vector(b)
    direction = b - a
    bpy.ops.mesh.primitive_cone_add(vertices=sides, radius1=r1, radius2=r2,
                                    depth=direction.length, location=(a+b)*0.5)
    obj = bpy.context.object
    obj.rotation_euler = direction.to_track_quat('Z', 'Y').to_euler()
    return finish(obj, name, color)


def cloth(name, rings, color, sides=12, hem=0):
    vertices, faces = [], []
    for row, (cx, cy, z, rx, ry) in enumerate(rings):
        for i in range(sides):
            angle = math.tau * i / sides
            edge = hem * (math.cos(angle + .3) + .35 * math.cos(3 * angle)) if row == 0 else 0
            vertices.append((cx + rx*math.cos(angle), cy + ry*math.sin(angle), z+edge))
            if row:
                j = row*sides+i
                k = row*sides+(i+1) % sides
                faces.append((j-sides, k-sides, k, j))
    faces += [tuple(reversed(range(sides))), tuple(range(len(vertices)-sides, len(vertices)))]
    mesh = bpy.data.meshes.new(name)
    mesh.from_pydata(vertices, [], faces)
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(obj)
    return finish(obj, name, color)


leather, boot, coat, red, brass = "513425", "292922", "21514b", "b84827", "b57d3f"
for side in (-1, 1):
    x = side * .27
    mass("Stivale", (x,-.10,.18), (.245,.345,.18), boot, 2)
    tube("Gambale", (x,.02,.22),(x,.02,.85),.17,.205,leather)
    for z in (.48,.69):
        tube("Fibbia", (x,.02,z),(x,.02,z+.065),.202,.206,brass)
    tube("Gamba", (x,.02,.78),(side*.24,.02,1.55),.19,.255,"454338")
    tube("Manica", (side*.65,.01,1.61),(side*.51,0,2.36),.16,.235,coat)
    tube("Polsino", (side*.67,-.025,1.51),(side*.65,.01,1.73),.166,.182,leather)
    mass("Guanto", (side*.68,-.035,1.43),(.157,.175,.218),boot,2)
cloth("Giacca",[(0,0,1.18,.53,.34),(0,0,1.58,.44,.3),(0,0,2.18,.57,.35),(0,0,2.38,.45,.29)],coat,12,.055)
cloth("Cintura",[(0,-.012,1.52,.48,.32),(0,-.012,1.66,.47,.32)],leather)
mass("Fermaglio", (0,-.323,1.59),(.115,.04,.077),brass)
mass("Zaino", (0,.32,1.98),(.48,.33,.55),leather,2)
cloth("Mantella",[(0,-.005,1.89,.77,.44),(0,0,2.24,.68,.37),(0,0,2.48,.32,.25)],red,12,.14)
cloth("Bordo mantella",[(0,-.006,1.88,.777,.45),(0,-.006,1.94,.755,.435)],"d99046",12,.14)
mass("Cappuccio", (0,.024,2.85),(.465,.405,.49),red,2)
mass("Maschera", (0,-.256,2.86),(.363,.23,.304),"292d29",2)
for side in (-1,1):
    x = side*.166
    tube("Montatura", (x,-.425,2.91),(x,-.484,2.91),.157,.151,brass,12)
    tube("Lente", (x,-.486,2.91),(x,-.499,2.91),.116,.117,"143e42",12)
    mass("Riflesso",(x-.036,-.506,2.95),(.038,.009,.023),"b3cfc1")
cloth("Sciarpa",[(0,-.065,2.38,.34,.28),(0,-.07,2.51,.418,.357),(0,-.09,2.65,.385,.342)],"bd6134")
tube("Tracolla",(-.34,-.29,2.39),(.38,-.396,1.62),.066,.067,leather,5)
mass("Borsa",(.48,-.21,1.42),(.238,.17,.26),leather,2)
tube("Custodia mappe",(-.57,.39,1.47),(.43,.4,2.55),.11,.11,"b69b67")
dest = Path(__file__).resolve().parents[1] / "studio" / "cartografo.glb"
bpy.ops.export_scene.gltf(filepath=str(dest), export_format='GLB')
