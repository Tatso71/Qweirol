"""Bake the validated, image-derived primitive plan into a neutral Blender scene."""
import json
import math
import sys
from pathlib import Path

import bpy
from mathutils import Vector


def volume(part, sides):
    start, end = Vector(part["start"]), Vector(part["end"])
    axis = (end - start).normalized()
    # Keep width in the front-view plane and depth perpendicular to it.
    if abs(axis.y) > 0.85:
        # Feet, snouts and other forward-facing parts keep their lateral width.
        lateral = Vector((1, 0, 0))
        right = lateral - axis * axis.dot(lateral)
    else:
        right = Vector((0, 1, 0)).cross(axis)
    right.normalize()
    deep = axis.cross(right).normalized()
    w, d = part["width"] / 2, part["depth"] / 2
    shape = part["shape"]
    ratio = part["tipRatio"]
    if shape == "box":
        contour = [(-1,-1),(1,-1),(1,1),(-1,1)]
        rings = [(0,1), (1,ratio)]
    else:
        contour = [(math.cos(math.tau*i/sides), math.sin(math.tau*i/sides)) for i in range(sides)]
        if shape == "ellipsoid":
            rings = [(0.5-0.5*math.cos(math.pi*i/10), max(0.02,math.sin(math.pi*i/10))) for i in range(11)]
        elif shape == "capsule":
            rings = [(0,.04),(.04,.58),(.12,.92),(.2,1),(.8,ratio),(.88,.92*ratio),(.96,.58*ratio),(1,.04)]
        else:
            rings = [(0,.87),(.04,1),(.96,ratio),(1,.87*ratio)]
    center = (start+end)/2
    vertices = [start.lerp(end,t)-center+right*(x*w*r)+deep*(y*d*r)
                for t,r in rings for x,y in contour]
    n = len(contour)
    faces = [tuple(reversed(range(n)))]
    for row in range(len(rings)-1):
        for i in range(n):
            a,b = row*n+i,row*n+(i+1)%n
            faces.append((a,b,b+n,a+n))
    faces.append(tuple(range(len(vertices)-n,len(vertices))))
    mesh = bpy.data.meshes.new(part["name"])
    mesh.from_pydata(vertices,[],faces)
    mesh.update()
    obj = bpy.data.objects.new(part["name"],mesh)
    obj.location = center
    bpy.context.collection.objects.link(obj)
    return obj


directory = Path(sys.argv[sys.argv.index("--")+1])
plan = json.loads((directory/"plan.json").read_text(encoding="utf-8"))
bpy.ops.wm.read_factory_settings(use_empty=True)
sides = {"PS1":8,"PS2":12,"PS3":20}.get(plan["profile"],12)
objects = [volume(part,sides) for part in plan["parts"]]
bpy.context.view_layer.update()
points = [obj.location + Vector(p) for obj in objects for p in obj.bound_box]
low = [min(p[i] for p in points) for i in range(3)]
high = [max(p[i] for p in points) for i in range(3)]
base = Vector(((low[0]+high[0])/2,(low[1]+high[1])/2,low[2]))
scale = 3.25/(high[2]-low[2])
for obj in objects:
    obj.location = (obj.location-base)*scale
    for vertex in obj.data.vertices:
        vertex.co *= scale
bpy.ops.wm.save_as_mainfile(filepath=str(directory/"blockout.blend"))
bpy.ops.export_scene.gltf(filepath=str(directory/"blockout.glb"),export_format="GLB",export_materials="NONE")
