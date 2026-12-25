"""What the apps' icons share: our Deevi as a toy, a paper plane, a ribbon, a cloud and a tile's sky. Built on the portraits' kit."""
import math
import os
import sys

sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "characters"))
from kit import *  # noqa: F401,F403
from kit import ball, bpy, mat, put, rgb, Vector, Matrix

LIME, INK = "#B6F36A", "#0B0F0A"


def open_scene():
    """Colours stay as they are named: the brand's lime is the brand's lime."""
    from kit import start
    scene = start()
    for look in ("Khronos PBR Neutral", "Standard"):
        try:
            scene.view_settings.view_transform = look
            break
        except TypeError:
            continue
    scene.view_settings.look = "None"
    return scene


def under(name):
    """An empty that holds the parts of one thing, so they turn and move together."""
    obj = bpy.data.objects.new(name, None)
    bpy.context.collection.objects.link(obj)
    return obj


def hold(parent, *parts):
    for part in parts:
        part.parent = parent
    return parent


def swept(size, straight, material, seg=96):
    """A ball pulled apart along x and z: the mark's body and its eyes are both of this shape."""
    obj = ball((0, 0, 0), 1, material, seg=seg)
    for point in obj.data.vertices:
        x, y, z = point.co
        side = [0 if abs(v) < 1e-5 else math.copysign(1, v) for v in (x, z)]
        point.co = (straight[0] * side[0] + size[0] * x, size[1] * y, straight[1] * side[1] + size[2] * z)
    return obj


def deevi(at=(0, 0, 0), scale=1.0, turn=(0, 0, 0), look=(0, 0), wink=False, body=None):
    """The logo mark as a toy (160 × 176, corners of 68, in units of 80), its eyes two dark capsules."""
    holder = under("deevi")
    skin = body or mat("lime", "#C2F57E", 0.28, sss=0.3, coat=0.8, sss_color=(0.42, 0.5, 0.2))
    ink = mat("ink", INK, 0.12, coat=1.0)
    parts = [swept((0.85, 0.85, 0.85), (0.15, 0.25), skin)]
    for side in (-1, 1):
        x, z = side * 0.375 + look[0], 0.05 + look[1]
        lean = math.asin(max(-1, min(1, (abs(x) - 0.15) / 0.85))) * (1 if x > 0 else -1)
        tall = 0.02 if wink and side > 0 else 0.175
        eye = swept((0.205, 0.075, 0.205 if tall > 0.1 else 0.075), (0.0, tall), ink, seg=48)
        eye.location = (x, -0.85 * math.cos(lean) * math.cos(max(0, abs(z) - 0.25)) + 0.01, z)
        eye.rotation_euler = (0, 0, lean)
        spark = ball((x - 0.07, eye.location.y - 0.075, z + 0.2), 0.035, mat("spark", "#FFFFFF", 0.1, glow=2.0), seg=24)
        parts += [eye] + ([spark] if tall > 0.1 else [])
    hold(holder, *parts)
    holder.location, holder.rotation_euler, holder.scale = at, turn, (scale,) * 3
    return holder


def sheet(points, material, thick=0.05, soft=0.02):
    """A folded piece of paper: a flat polygon with thickness and rounded edges."""
    mesh = bpy.data.meshes.new("sheet")
    mesh.from_pydata(points, [], [list(range(len(points)))])
    obj = bpy.data.objects.new("sheet", mesh)
    bpy.context.collection.objects.link(obj)
    body = obj.modifiers.new("thick", "SOLIDIFY")
    body.thickness, body.offset = thick, 0
    cut = obj.modifiers.new("soft", "BEVEL")
    cut.width, cut.segments, cut.limit_method = soft, 4, "ANGLE"
    mesh.materials.append(material)
    return obj


def plane(near, far, keel, at=(0, 0, 0), scale=1.0, turn=(0, 0, 0), thick=0.05):
    """A paper plane, nose along +x: the near wing, the far one, the fold under them."""
    holder = under("plane")
    nose, tail = (1.75, 0, 0.0), -1.15
    hold(holder,
         sheet([nose, (tail, -1.3, 0.3), (tail + 0.3, -0.16, 0.02)], near, thick),
         sheet([nose, (tail + 0.3, 0.16, 0.02), (tail, 1.3, 0.3)], far, thick),
         sheet([nose, (tail + 0.3, -0.16, 0.02), (tail + 0.12, 0, -0.72)], keel, thick),
         sheet([nose, (tail + 0.12, 0, -0.72), (tail + 0.3, 0.16, 0.02)], keel, thick))
    holder.location, holder.rotation_euler, holder.scale = at, turn, (scale,) * 3
    return holder


def rounded(corners):
    """A closed line through the corners — (x, z, how round) — each turned softly."""
    path, count = [], len(corners)
    for index, (x, z, soft) in enumerate(corners):
        corner = Vector((x, 0, z))
        before, after = (Vector((corners[i][0], 0, corners[i][1])) for i in (index - 1, (index + 1) % count))
        a, b = corner + (before - corner).normalized() * soft, corner + (after - corner).normalized() * soft
        path += [(1 - k) ** 2 * a + 2 * (1 - k) * k * corner + k ** 2 * b for k in (step / 16 for step in range(17))]
    return path


def ribbon(path, material, wide=0.62, thick=0.2):
    """A glossy band standing on edge along a closed line."""
    points, faces, count = [], [], len(path)
    for at, spot in enumerate(path):
        points += [(spot.x, -wide, spot.z), (spot.x, wide, spot.z)]
        after = (at + 1) % count
        faces.append((at * 2, after * 2, after * 2 + 1, at * 2 + 1))
    mesh = bpy.data.meshes.new("ribbon")
    mesh.from_pydata(points, [], faces)
    obj = bpy.data.objects.new("ribbon", mesh)
    bpy.context.collection.objects.link(obj)
    body = obj.modifiers.new("thick", "SOLIDIFY")
    body.thickness, body.offset = thick, 0
    cut = obj.modifiers.new("soft", "BEVEL")
    cut.width, cut.segments, cut.limit_method = 0.07, 5, "ANGLE"
    return put(obj, material)


def cloud(at, scale, material):
    from kit import clay
    obj = clay([((0, 0, 0), (0.75, 0.5, 0.42)), ((-0.62, 0.05, -0.1), (0.5, 0.42, 0.32)), ((0.62, 0.05, -0.08), (0.55, 0.42, 0.34)),
                ((0.2, 0, 0.28), (0.48, 0.42, 0.4)), ((-0.28, 0.02, 0.2), (0.4, 0.38, 0.34))], material, voxel=0.04, smooth=10)
    obj.location, obj.scale = at, (scale,) * 3
    return obj


def sky(low, high, at=7.0, glow=1.0, spot=None, spot_at=(0, 0), spread=6.0, lean=0.0):
    """The tile: one colour below, another above, and a light spot; evenly lit whatever the lamps do."""
    bpy.ops.mesh.primitive_plane_add(size=40, location=(0, at, 0), rotation=(math.pi / 2, 0, 0))
    obj = bpy.context.object
    material = bpy.data.materials.new("sky")
    material.use_nodes = True
    nodes, links = material.node_tree.nodes, material.node_tree.links
    nodes.clear()
    where = nodes.new("ShaderNodeTexCoord").outputs["Object"]
    turned = nodes.new("ShaderNodeMapping")
    turned.inputs["Rotation"].default_value = (0, 0, lean)
    links.new(where, turned.inputs["Vector"])
    split = nodes.new("ShaderNodeSeparateXYZ")
    links.new(turned.outputs["Vector"], split.inputs[0])
    span = nodes.new("ShaderNodeMapRange")
    span.interpolation_type = "SMOOTHSTEP"
    span.inputs["From Min"].default_value, span.inputs["From Max"].default_value = -spread / 2, spread / 2
    links.new(split.outputs[1], span.inputs["Value"])
    mix = nodes.new("ShaderNodeMix")
    mix.data_type = "RGBA"
    mix.inputs["A"].default_value, mix.inputs["B"].default_value = rgb(low), rgb(high)
    links.new(span.outputs["Result"], mix.inputs["Factor"])
    colour = mix.outputs["Result"]
    if spot:
        move = nodes.new("ShaderNodeMapping")
        move.inputs["Location"].default_value = (-spot_at[0] / 4.6, -spot_at[1] / 4.6, 0)
        move.inputs["Scale"].default_value = (1 / 4.6,) * 3
        links.new(where, move.inputs["Vector"])
        ball_of_light = nodes.new("ShaderNodeTexGradient")
        ball_of_light.gradient_type = "QUADRATIC_SPHERE"
        links.new(move.outputs["Vector"], ball_of_light.inputs["Vector"])
        over = nodes.new("ShaderNodeMix")
        over.data_type = "RGBA"
        links.new(colour, over.inputs["A"])
        over.inputs["B"].default_value = rgb(spot)
        links.new(ball_of_light.outputs["Fac"], over.inputs["Factor"])
        colour = over.outputs["Result"]
    light = nodes.new("ShaderNodeEmission")
    light.inputs["Strength"].default_value = glow
    out = nodes.new("ShaderNodeOutputMaterial")
    links.new(colour, light.inputs["Color"])
    links.new(light.outputs["Emission"], out.inputs["Surface"])
    return put(obj, material, smooth=False)
