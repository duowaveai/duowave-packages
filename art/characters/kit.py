"""The workshop for the characters' portraits: soft vinyl toys under studio light, built and rendered by Blender.

    /Applications/Blender.app/Contents/MacOS/Blender -b -P art/characters/<name>.py -- <out.png> [size] [samples]

Every portrait is a script: nothing here is somebody else's model or picture, and a picture can be made again.
"""
import math
import random
import sys

import bpy
import bmesh
from mathutils import Matrix, Vector


def args():
    rest = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
    return rest[0] if rest else "/tmp/out.png", int(rest[1]) if len(rest) > 1 else 512, int(rest[2]) if len(rest) > 2 else 64


def start():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    random.seed(7)
    scene = bpy.context.scene
    scene.render.engine = "CYCLES"
    prefs = bpy.context.preferences.addons["cycles"].preferences
    try:
        prefs.compute_device_type = "METAL"
        prefs.get_devices()
        for device in prefs.devices:
            device.use = device.type != "CPU"
        scene.cycles.device = "GPU"
    except Exception as error:
        print("no GPU:", error)
    scene.view_settings.view_transform = "AgX"
    scene.view_settings.look = "AgX - Punchy"
    world = bpy.data.worlds.new("world")
    scene.world = world
    world.use_nodes = True
    world.node_tree.nodes["Background"].inputs[0].default_value = (0.05, 0.05, 0.06, 1)
    world.node_tree.nodes["Background"].inputs[1].default_value = 1.0
    return scene


def rgb(text):
    """#RRGGBB as linear light."""
    text = text.lstrip("#")
    out = []
    for at in (0, 2, 4):
        value = int(text[at:at + 2], 16) / 255
        out.append(value / 12.92 if value <= 0.04045 else ((value + 0.055) / 1.055) ** 2.4)
    return (*out, 1.0)


def mat(name, color, rough=0.5, sss=0.0, coat=0.0, sheen=0.0, metal=0.0, glow=0.0, bump=0.0, bump_scale=60.0, glass=0.0,
        sss_color=None):
    material = bpy.data.materials.new(name)
    material.use_nodes = True
    nodes, links = material.node_tree.nodes, material.node_tree.links
    shader = nodes["Principled BSDF"]
    value = rgb(color) if isinstance(color, str) else color
    shader.inputs["Base Color"].default_value = value
    shader.inputs["Roughness"].default_value = rough
    shader.inputs["Metallic"].default_value = metal
    shader.inputs["Subsurface Weight"].default_value = sss
    if sss:
        shader.inputs["Subsurface Radius"].default_value = sss_color or (0.5, 0.22, 0.12)
        shader.inputs["Subsurface Scale"].default_value = 0.12
    shader.inputs["Coat Weight"].default_value = coat
    shader.inputs["Coat Roughness"].default_value = 0.12
    shader.inputs["Sheen Weight"].default_value = sheen
    shader.inputs["Transmission Weight"].default_value = glass
    if glow:
        shader.inputs["Emission Color"].default_value = value
        shader.inputs["Emission Strength"].default_value = glow
    if bump:
        noise = nodes.new("ShaderNodeTexNoise")
        noise.inputs["Scale"].default_value = bump_scale
        noise.inputs["Detail"].default_value = 3
        node = nodes.new("ShaderNodeBump")
        node.inputs["Strength"].default_value = bump
        node.inputs["Distance"].default_value = 0.02
        links.new(noise.outputs["Fac"], node.inputs["Height"])
        links.new(node.outputs["Normal"], shader.inputs["Normal"])
    return material


def _base(material):
    """What colours the material now: a socket to mix over, or the plain colour."""
    shader = material.node_tree.nodes["Principled BSDF"]
    taken = shader.inputs["Base Color"].links
    return shader, (taken[0].from_socket if taken else None)


def layer(material, color, factor):
    """Lays a colour over the material where the socket `factor` is 1."""
    nodes, links = material.node_tree.nodes, material.node_tree.links
    shader, under = _base(material)
    mix = nodes.new("ShaderNodeMix")
    mix.data_type = "RGBA"
    if under:
        links.new(under, mix.inputs["A"])
    else:
        mix.inputs["A"].default_value = shader.inputs["Base Color"].default_value
    mix.inputs["B"].default_value = rgb(color)
    links.new(factor, mix.inputs["Factor"])
    links.new(mix.outputs["Result"], shader.inputs["Base Color"])
    return material


def paint(material, color, spots, soft=0.25, strength=1.0):
    """Paints soft spots — (centre, radii[, turn]) in the object's own space — on a body of clay."""
    nodes, links = material.node_tree.nodes, material.node_tree.links
    where = nodes.new("ShaderNodeTexCoord").outputs["Object"]
    total = None
    for spot in spots:
        turn = Matrix.Identity(3) if len(spot) < 3 else (Matrix.Rotation(spot[2][2], 3, "Z") @ Matrix.Rotation(spot[2][1], 3, "Y") @ Matrix.Rotation(spot[2][0], 3, "X"))
        shift = nodes.new("ShaderNodeVectorMath")
        shift.operation = "SUBTRACT"
        shift.inputs[1].default_value = spot[0]
        links.new(where, shift.inputs[0])
        parts = []
        for axis in range(3):
            along = nodes.new("ShaderNodeVectorMath")
            along.operation = "DOT_PRODUCT"
            along.inputs[1].default_value = turn.col[axis] / spot[1][axis]
            links.new(shift.outputs[0], along.inputs[0])
            parts.append(along.outputs["Value"])
        join = nodes.new("ShaderNodeCombineXYZ")
        for axis in range(3):
            links.new(parts[axis], join.inputs[axis])
        far = nodes.new("ShaderNodeVectorMath")
        far.operation = "LENGTH"
        links.new(join.outputs[0], far.inputs[0])
        edge = nodes.new("ShaderNodeMapRange")
        edge.interpolation_type = "SMOOTHSTEP"
        edge.inputs["From Min"].default_value, edge.inputs["From Max"].default_value = 1 - soft, 1.0
        edge.inputs["To Min"].default_value, edge.inputs["To Max"].default_value = strength, 0
        links.new(far.outputs["Value"], edge.inputs["Value"])
        if total is None:
            total = edge.outputs["Result"]
        else:
            top = nodes.new("ShaderNodeMath")
            top.operation = "MAXIMUM"
            links.new(total, top.inputs[0])
            links.new(edge.outputs["Result"], top.inputs[1])
            total = top.outputs[0]
    return layer(material, color, total)


def fade(material, color, axis, start_at, end_at):
    """Another colour coming in along an axis, from `start_at` (none) to `end_at` (all of it)."""
    nodes, links = material.node_tree.nodes, material.node_tree.links
    split = nodes.new("ShaderNodeSeparateXYZ")
    links.new(nodes.new("ShaderNodeTexCoord").outputs["Object"], split.inputs[0])
    span = nodes.new("ShaderNodeMapRange")
    span.interpolation_type = "SMOOTHSTEP"
    span.inputs["From Min"].default_value, span.inputs["From Max"].default_value = start_at, end_at
    links.new(split.outputs[axis], span.inputs["Value"])
    return layer(material, color, span.outputs["Result"])


def put(obj, material, smooth=True):
    obj.data.materials.clear()
    obj.data.materials.append(material)
    if smooth and hasattr(obj.data, "polygons"):
        obj.data.polygons.foreach_set("use_smooth", [True] * len(obj.data.polygons))
    return obj


def ball(at, size, material, turn=(0, 0, 0), seg=64):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=seg, ring_count=seg // 2, location=at, rotation=turn)
    obj = bpy.context.object
    obj.scale = (size,) * 3 if isinstance(size, (int, float)) else size
    return put(obj, material)


def box(at, size, material, turn=(0, 0, 0), bevel=0.05, steps=5):
    bpy.ops.mesh.primitive_cube_add(size=1, location=at, rotation=turn)
    obj = bpy.context.object
    obj.scale = size
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    cut = obj.modifiers.new("bevel", "BEVEL")
    cut.width, cut.segments = bevel, steps
    return put(obj, material)


def ring(at, big, small, material, turn=(0, 0, 0), scale=(1, 1, 1)):
    bpy.ops.mesh.primitive_torus_add(location=at, rotation=turn, major_radius=big, minor_radius=small, major_segments=96, minor_segments=32)
    obj = bpy.context.object
    obj.scale = scale
    return put(obj, material)


def tube(points, radius, material, radii=None, closed=False, steps=16):
    """A smooth rod through the points; `radii` makes it thinner or thicker at each."""
    curve = bpy.data.curves.new("tube", "CURVE")
    curve.dimensions = "3D"
    curve.bevel_depth = radius
    curve.bevel_resolution = 8
    curve.resolution_u = steps
    curve.use_fill_caps = True
    line = curve.splines.new("NURBS")
    line.points.add(len(points) - 1)
    for index, point in enumerate(points):
        line.points[index].co = (*point, 1)
        line.points[index].radius = radii[index] if radii else 1
    line.order_u = min(4, len(points))
    line.use_endpoint_u = True
    line.use_cyclic_u = closed
    obj = bpy.data.objects.new("tube", curve)
    bpy.context.collection.objects.link(obj)
    curve.materials.append(material)
    return obj


def clay(parts, material, voxel=0.035, smooth=12):
    """Balls — (at, size[, turn]) — melted into one body, as clay is."""
    made = []
    for part in parts:
        at, size = part[0], part[1]
        turn = part[2] if len(part) > 2 else (0, 0, 0)
        made.append(ball(at, size, material, turn, seg=48))
    bpy.ops.object.select_all(action="DESELECT")
    for obj in made:
        obj.select_set(True)
    bpy.context.view_layer.objects.active = made[0]
    bpy.ops.object.join()
    obj = bpy.context.object
    bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
    remesh = obj.modifiers.new("melt", "REMESH")
    remesh.mode, remesh.voxel_size = "VOXEL", voxel
    remesh.use_smooth_shade = True
    soft = obj.modifiers.new("soft", "SMOOTH")
    soft.factor, soft.iterations = 0.5, smooth
    return obj


def horn(at, high, wide, deep, material, lean=0.0, back=0.0, voxel=0.03, smooth=10, tip=0.12):
    """A rounded cone — an ear, a tuft: balls growing smaller along its height."""
    parts = []
    for step in range(9):
        k = step / 8
        width = wide * ((1 - k) ** 0.8 * (1 - tip) + tip)
        parts.append(((0, 0, high * k), (width, deep * (0.45 + 0.55 * (1 - k)), high * 0.2)))
    obj = clay(parts, material, voxel, smooth)
    obj.location, obj.rotation_euler = at, (back, lean, 0)
    return obj


def slab(outline, depth, material, at=(0, 0, 0), turn=(0, 0, 0), bevel=0.03):
    """A flat shape — points (x, z) — with thickness, its edges rounded; it faces the camera."""
    mesh = bpy.data.meshes.new("slab")
    form = bmesh.new()
    front = [form.verts.new((x, 0, z)) for x, z in outline]
    face = form.faces.new(front)
    out = bmesh.ops.extrude_face_region(form, geom=[face])
    bmesh.ops.translate(form, verts=[v for v in out["geom"] if isinstance(v, bmesh.types.BMVert)], vec=(0, depth, 0))
    bmesh.ops.recalc_face_normals(form, faces=form.faces)
    form.to_mesh(mesh)
    form.free()
    obj = bpy.data.objects.new("slab", mesh)
    bpy.context.collection.objects.link(obj)
    obj.location, obj.rotation_euler = at, turn
    cut = obj.modifiers.new("bevel", "BEVEL")
    cut.width, cut.segments, cut.limit_method = bevel, 4, "ANGLE"
    mesh.materials.append(material)
    return obj


def lamp(at, size, power, color="#FFFFFF", target=(0, 0, 0)):
    light = bpy.data.lights.new("lamp", "AREA")
    light.shape, light.size, light.energy = "DISK", size, power
    light.color = rgb(color)[:3]
    obj = bpy.data.objects.new("lamp", light)
    obj.location = at
    obj.rotation_euler = (Vector(target) - Vector(at)).to_track_quat("-Z", "Y").to_euler()
    bpy.context.collection.objects.link(obj)
    return obj


def studio(key="#FFF1DE", rim="#BFD8FF", key_power=900, rim_power=900, fill_power=220, target=(0, 0, 0.2)):
    lamp((-4.5, -5.5, 5.0), 3.2, key_power, key, target)
    lamp((5.5, -5.0, 1.5), 4.0, fill_power, "#FFFFFF", target)
    lamp((4.2, 3.4, 4.2), 2.0, rim_power, rim, target)
    lamp((-4.6, 3.0, 2.6), 1.6, rim_power * 0.6, rim, target)


def wall(color, glow_color, at=6.0, glow=1.0, spread=5.2, center=(0, 0.6)):
    """The backdrop: a flat colour with a light spot behind the head, evenly lit whatever the lamps do."""
    bpy.ops.mesh.primitive_plane_add(size=40, location=(0, at, 0), rotation=(math.pi / 2, 0, 0))
    obj = bpy.context.object
    material = bpy.data.materials.new("wall")
    material.use_nodes = True
    nodes, links = material.node_tree.nodes, material.node_tree.links
    nodes.clear()
    where = nodes.new("ShaderNodeTexCoord")
    move = nodes.new("ShaderNodeMapping")
    move.inputs["Location"].default_value = (-center[0] / spread, -center[1] / spread, 0)
    move.inputs["Scale"].default_value = (1 / spread,) * 3
    spot = nodes.new("ShaderNodeTexGradient")
    spot.gradient_type = "SPHERICAL"
    ramp = nodes.new("ShaderNodeValToRGB")
    ramp.color_ramp.interpolation = "EASE"
    ramp.color_ramp.elements[0].color = rgb(color)
    ramp.color_ramp.elements[1].color = rgb(glow_color)
    light = nodes.new("ShaderNodeEmission")
    light.inputs["Strength"].default_value = glow
    out = nodes.new("ShaderNodeOutputMaterial")
    links.new(where.outputs["Object"], move.inputs["Vector"])
    links.new(move.outputs["Vector"], spot.inputs["Vector"])
    links.new(spot.outputs["Fac"], ramp.inputs["Fac"])
    links.new(ramp.outputs["Color"], light.inputs["Color"])
    links.new(light.outputs["Emission"], out.inputs["Surface"])
    return put(obj, material, smooth=False)


def camera(at=(0, -11, 0.55), look=(0, 0, 0.15), lens=85, focus=None, stop=1.2):
    data = bpy.data.cameras.new("camera")
    data.lens = lens
    obj = bpy.data.objects.new("camera", data)
    obj.location = at
    obj.rotation_euler = (Vector(look) - Vector(at)).to_track_quat("-Z", "Y").to_euler()
    bpy.context.collection.objects.link(obj)
    bpy.context.scene.camera = obj
    if focus is not None:
        data.dof.use_dof = True
        data.dof.focus_distance = focus
        data.dof.aperture_fstop = stop
    return obj


def shoot(out, size, samples):
    scene = bpy.context.scene
    scene.render.resolution_x = scene.render.resolution_y = size
    scene.cycles.samples = samples
    scene.cycles.use_denoising = True
    scene.render.filepath = out
    scene.render.image_settings.file_format = "PNG"
    bpy.ops.render.render(write_still=True)
    print("done", out)


def eye(at, size, iris, lid, lid_open=0.6, look=(0, 0), white="#FBF7EF", pupil=0.5, slit=False, lower=0.0, tilt=0.0):
    """An eyeball with an iris, a pupil, a catch light and a heavy lid that comes down over it."""
    at = Vector(at)
    ball(at, size, mat("white", white, 0.12, coat=1.0))
    aim = Matrix.Rotation(look[0], 3, "Z") @ Matrix.Rotation(look[1], 3, "X")
    face = aim @ Vector((0, -1, 0))
    turn = face.to_track_quat("-Y", "Z").to_euler()
    ball(at + face * size * 0.52, (size * 0.66, size * 0.54, size * 0.66), mat("iris", iris, 0.12, coat=1.0), turn)
    wide = (size * (0.16 if slit else 0.4) * pupil * 2, size * 0.5, size * 0.42 * pupil * 2)
    ball(at + face * size * 0.62, wide, mat("pupil", "#0A0A0C", 0.05, coat=1.0), turn)
    ball(at + face * size * 1.02 + Vector((-size * 0.26, 0, size * 0.3)), size * 0.13, mat("spark", "#FFFFFF", 0.1, glow=2.5), seg=24)
    for part, up in ((lid_open, True), (lower, False)):
        if part <= 0 and not up:
            continue
        # A lid is a half shell a little larger than the eye, turned down (or up) over it: 0 shuts, 0.5 is half, 1 opens.
        bpy.ops.mesh.primitive_uv_sphere_add(segments=64, ring_count=48, location=at)
        shell = bpy.context.object
        form = bmesh.new()
        form.from_mesh(shell.data)
        bmesh.ops.delete(form, geom=[v for v in form.verts if (v.co.z < -0.001 if up else v.co.z > 0.001)], context="VERTS")
        form.to_mesh(shell.data)
        form.free()
        shell.scale = (size * 1.09,) * 3
        shell.rotation_euler = (math.radians(65 - 130 * part) if up else math.radians(65 - 130 * part), tilt, 0)
        thick = shell.modifiers.new("thick", "SOLIDIFY")
        thick.thickness, thick.offset = 0.1, 1
        put(shell, lid)
