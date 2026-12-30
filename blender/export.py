# blender --background blender/<label>.blend --python blender/export.py
import math
import sys
from pathlib import Path

import bpy
from mathutils import Vector

ROOT = Path(__file__).resolve().parent.parent
LABEL = Path(bpy.data.filepath).stem
PREVIEW = ROOT / "blender" / "previews" / f"{LABEL}.png"
MODEL = ROOT / "public" / "models" / f"{LABEL}.glb"

scene = bpy.context.scene


def meshes():
    return [item for item in scene.objects if item.type == "MESH"]


def bounds():
    corners = [
        item.matrix_world @ Vector(corner)
        for item in meshes()
        for corner in item.bound_box
    ]
    return (
        Vector(map(min, zip(*corners))),
        Vector(map(max, zip(*corners))),
    )


def join_by_material():
    for item in scene.objects:
        item.select_set(item.type == "MESH")
    bpy.context.view_layer.objects.active = meshes()[0]
    bpy.ops.object.convert(target="MESH")
    bpy.ops.object.parent_clear(type="CLEAR_KEEP_TRANSFORM")
    bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)

    groups = {}
    for item in meshes():
        groups.setdefault(item.active_material.name, []).append(item)

    for name, items in groups.items():
        bpy.ops.object.select_all(action="DESELECT")
        for item in items:
            item.select_set(True)
        bpy.context.view_layer.objects.active = items[0]
        if len(items) > 1:
            bpy.ops.object.join()
        items[0].name = name


def export_model():
    bpy.ops.object.select_all(action="DESELECT")
    for item in meshes():
        item.select_set(True)
    bpy.ops.export_scene.gltf(
        filepath=str(MODEL), export_format="GLB", use_selection=True
    )


def area_light(name, location, target, size, energy):
    light = bpy.data.lights.new(name, "AREA")
    light.size = size
    light.energy = energy
    item = bpy.data.objects.new(name, light)
    item.location = location
    item.rotation_euler = (target - location).to_track_quat("-Z", "Y").to_euler()
    scene.collection.objects.link(item)


def render_preview(low, high):
    centre = (low + high) / 2
    radius = (high - low).length / 2

    bpy.ops.mesh.primitive_plane_add(size=radius * 200, location=(centre.x, centre.y, 0))
    floor = bpy.data.materials.new("PreviewFloor")
    floor.use_nodes = True
    floor.node_tree.nodes["Principled BSDF"].inputs["Base Color"].default_value = (
        0.4,
        0.4,
        0.4,
        1,
    )
    bpy.context.object.data.materials.append(floor)

    for name, offset, size, energy in (
        ("PreviewKey", (-2.2, -2.6, 2.6), 2.4, 95),
        ("PreviewFill", (2.8, -2, 1.4), 2, 35),
        ("PreviewTop", (0, 0.6, 3.4), 2.6, 45),
    ):
        area_light(
            name,
            centre + Vector(offset) * radius,
            centre,
            size * radius,
            energy * radius**2,
        )

    world = bpy.data.worlds.new("PreviewWorld")
    world.use_nodes = True
    world.node_tree.nodes["Background"].inputs["Color"].default_value = (0.8, 0.82, 0.85, 1)
    world.node_tree.nodes["Background"].inputs["Strength"].default_value = 0.5
    scene.world = world

    camera = bpy.data.objects.new("PreviewCamera", bpy.data.cameras.new("PreviewCamera"))
    camera.data.lens = 60
    direction = Vector((0.55, -1, 0.42)).normalized()
    distance = radius / math.tan(camera.data.angle / 2) * 1.05
    camera.location = centre + direction * distance
    camera.rotation_euler = (-direction).to_track_quat("-Z", "Y").to_euler()
    scene.collection.objects.link(camera)
    scene.camera = camera

    scene.render.engine = "CYCLES"
    scene.cycles.samples = 48
    scene.cycles.use_denoising = True
    scene.view_settings.view_transform = "Standard"
    scene.render.resolution_x = 800
    scene.render.resolution_y = 800
    scene.render.image_settings.color_mode = "RGB"
    scene.render.image_settings.compression = 100
    scene.render.filepath = str(PREVIEW)
    bpy.ops.render.render(write_still=True)


low, high = bounds()
size = high - low
print(f"{LABEL}: {size.x:.3f} x {size.y:.3f} x {size.z:.3f} m, bottom {low.z:.3f}")

if abs(low.z) > 0.002:
    sys.exit("The bottom of the model must sit at z = 0")

join_by_material()
export_model()
render_preview(low, high)
