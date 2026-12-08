"""Build the five Tempo movement scenes. Run with Blender in background mode."""
import argparse
from math import cos, pi, sin, sqrt
from pathlib import Path
import sys

import bpy
from mathutils import Vector


MOVES = ("squat", "lunge", "calf-raise", "glute-bridge", "plank",
         "hip-abduction", "single-leg-balance", "march", "leg-swing",
         "ankle-rock", "calf-stretch", "quad-stretch", "hip-hinge")
FRAMES = 72
FPS = 24
LEG = (0.445, 0.435)


def v(x, y, z):
    return Vector((x, y, z))


def mat(name, color):
    material = bpy.data.materials.new(name)
    material.diffuse_color = (*color, 1)
    material.roughness = 0.85
    return material


def smoothmesh(obj, material):
    obj.data.materials.append(material)
    for face in obj.data.polygons:
        face.use_smooth = True
    return obj


def ball(name, material):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=24, ring_count=12)
    obj = bpy.context.object
    obj.name = name
    return smoothmesh(obj, material)


def rounded_box(name, material, scale, bevel):
    bpy.ops.mesh.primitive_cube_add(size=1)
    obj = bpy.context.object
    obj.name = name
    obj.scale = scale
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    modifier = obj.modifiers.new("Rounded edges", "BEVEL")
    modifier.width = bevel
    modifier.segments = 3
    obj.modifiers.new("Weighted normals", "WEIGHTED_NORMAL")
    return smoothmesh(obj, material)


def orient(obj, position, size, axis=None):
    obj.location = position
    obj.scale = size
    obj.rotation_mode = "QUATERNION"
    obj.rotation_quaternion = (axis.to_track_quat("Z", "Y") if axis is not None else (1, 0, 0, 0))


def limb(obj, start, end, width, depth=None, extension=0.025):
    axis = end - start
    orient(obj, (start + end) / 2, (width, depth or width, axis.length / 2 + extension), axis)


def joint(a, b, lengths, bend):
    direction = b - a
    span = direction.length
    unit = direction.normalized()
    span = min(span, sum(lengths) - 0.001)
    advance = (lengths[0] ** 2 - lengths[1] ** 2 + span ** 2) / (2 * span)
    transverse = bend - unit * bend.dot(unit)
    return a + unit * advance + transverse.normalized() * sqrt(max(0, lengths[0] ** 2 - advance ** 2))


def ease(value):
    return (1 - cos(pi * value)) / 2


def repetition(t):
    if t < 0.1 or t >= 0.92:
        return 0
    if t < 0.43:
        return ease((t - 0.1) / 0.33)
    if t < 0.57:
        return 1
    return 1 - ease((t - 0.57) / 0.35)


def heel_to_toe(pivot, tilt):
    axis = v(cos(tilt), 0, -sin(tilt))
    up = v(sin(tilt), 0, cos(tilt))
    ankle = pivot - axis * 0.15 + up * 0.075
    return ankle, pivot - axis * 0.102 + up * 0.049, axis, up


def standing(exercise, down):
    sides = (-1, 1)
    hips = v(0, 0, 0.945)
    tilt = 0
    if exercise == "squat":
        hips = v(-0.245 * down, 0, 0.945 - 0.31 * down)
        tilt = 0.49 * down
    if exercise == "lunge":
        hips = v(-0.025 + 0.04 * down, 0, 0.83 - 0.29 * down)
        tilt = 0.12 + 0.07 * down
    if exercise == "calf-raise":
        hips = v(0.055 * down, 0, 0.945 + 0.103 * down)
    if exercise == "hip-hinge":
        hips = v(-.20 * down, 0, .945 - .055 * down)
        tilt = .85 * down
    torso = v(sin(tilt), 0, cos(tilt))
    shoulder = hips + torso * 0.435
    head = shoulder + torso * 0.165 + v(0.022, 0, 0)
    arms, legs = [], []
    for side in sides:
        thigh = hips + v(0, side * 0.11, 0.006)
        foot_x = 0.153
        foot_y = side * (0.156 if exercise == "squat" else 0.117)
        foot_angle = 0.52 * down if exercise == "calf-raise" else 0
        if exercise == "lunge":
            foot_x = 0.55 if side == -1 else -0.435
            foot_angle = 0 if side == -1 else 0.95 + 0.23 * down
        ankle, shoe, fore, up = heel_to_toe(v(foot_x, foot_y, 0.009), foot_angle)
        knee = joint(thigh, ankle, LEG, v(1, side * 0.09, 0))
        legs.append((thigh, knee, ankle, shoe, fore, up))

        start = shoulder + v(0, side * 0.181, -0.012)
        if exercise == "squat":
            forearm = v(0.10 + down * 0.20, side * -0.015, -0.43 + down * 0.34)
            hand = start + forearm
            elbow = joint(start, hand, (0.245, 0.227), v(-0.4, side * 0.12, -1))
        elif exercise == "lunge":
            hand = start + v(0.16, side * -0.07, -0.35)
            elbow = joint(start, hand, (0.245, 0.227), v(-1, side * 0.3, -0.6))
        else:
            hand = start + v(0.042, side * 0.018, -0.451)
            elbow = joint(start, hand, (0.245, 0.227), v(-1, side * 0.1, 0))
        arms.append((start, elbow, hand))
    return hips, shoulder, head, torso, v(cos(tilt), 0, -sin(tilt)), arms, legs


def preparation(exercise, down, t):
    hips, shoulders, head, head_up, face, arms, legs = standing("neutral", 0)
    if exercise in ("ankle-rock", "calf-stretch"):
        amount = down if exercise == "ankle-rock" else 0.65 * down
        shift = v(0.10 * amount, 0, -0.055 - 0.02 * amount)
        hips += shift
        shoulders += shift
        head += shift
        legs = []
        for side in (-1, 1):
            thigh = hips + v(0, side * 0.11, 0.006)
            ankle, shoe, fore, up = heel_to_toe(v(0.38 if side == -1 else -0.10, side * .117, .009), 0)
            knee = joint(thigh, ankle, LEG, v(1, 0, 0))
            legs.append((thigh, knee, ankle, shoe, fore, up))
        arms = [(a + shift, b + shift, c + shift) for a, b, c in arms]
    else:
        for index, side in enumerate((-1, 1)):
            thigh, knee, ankle, shoe, fore, up = legs[index]
            if exercise == "march":
                lift = max(0, sin(t * 2 * pi + index * pi))
                ankle += v(.12 * lift, 0, .20 * lift)
                knee = joint(thigh, ankle, LEG, v(1, 0, 0))
            elif index == 0:
                if exercise == "hip-abduction":
                    angle = .32 * down
                    ankle = thigh + v(0, -sin(angle) * .87, -cos(angle) * .87)
                elif exercise == "leg-swing":
                    angle = .32 * sin(t * 2 * pi)
                    ankle = thigh + v(sin(angle) * .86, 0, -cos(angle) * .86)
                elif exercise == "single-leg-balance":
                    ankle += v(.05 * down, 0, .17 * down)
                elif exercise == "quad-stretch":
                    knee = thigh + v(0, 0, -.445)
                    angle = 2.7 * down
                    ankle = knee + v(-sin(angle) * .435, 0, -cos(angle) * .435)
                    start = arms[index][0]
                    hand = arms[index][2].lerp(ankle + v(0, -.025, .07), down)
                    reach = hand - start
                    if reach.length > .46:
                        hand = start + reach.normalized() * .46
                    elbow = joint(start, hand, (.245, .227), v(-1, -1, 0))
                    arms[index] = (start, elbow, hand)
                if exercise != "quad-stretch":
                    knee = joint(thigh, ankle, LEG, v(1, 0, 0))
            shoe += ankle - legs[index][2]
            legs[index] = (thigh, knee, ankle, shoe, fore, up)
    return hips, shoulders, head, head_up, face, arms, legs


def mat_work(exercise, down, t):
    arms, legs = [], []
    if exercise == "glute-bridge":
        shoulder = v(-0.528, 0, 0.137)
        dz = -0.003 + 0.198 * down
        hips = shoulder + v(sqrt(0.466 ** 2 - dz ** 2), 0, dz)
        head = v(-0.731, 0, 0.098)
        face = v(0.05, 0, 1)
        head_up = v(-1, 0, 0.06)
    else:
        breath = sin(t * 2 * pi)
        shoulder = v(-0.517, 0, 0.38 + breath * 0.006)
        hips = v(-0.018, 0, 0.337 + breath * 0.006)
        head = v(-0.706, 0, 0.395 + breath * 0.006)
        face = v(-0.18, 0, -1)
        head_up = v(-1, 0, 0.18)

    for side in (-1, 1):
        start = shoulder + v(0, side * 0.156, 0)
        thigh = hips + v(0, side * 0.105, 0.0)
        if exercise == "glute-bridge":
            elbow = v(-0.291, side * 0.192, 0.061)
            hand = v(-0.049, side * 0.197, 0.038)
            ankle, shoe, fore, up = heel_to_toe(v(0.453, side * 0.142, 0.009), 0)
            knee = joint(thigh, ankle, LEG, v(0, side * 0.11, 1))
        else:
            elbow = v(-0.512, side * 0.157, 0.06)
            hand = v(-0.75, side * 0.157, 0.045)
            # Toes are the rear contact in the plank, and the ankles stack over them.
            fore, up = v(0.0, 0, -1), v(1, 0, 0)
            ankle = v(0.838, side * 0.11, 0.162)
            shoe = v(0.829, side * 0.11, 0.112)
            knee = joint(thigh, ankle, LEG, v(0, 0, -1))
        arms.append((start, elbow, hand))
        legs.append((thigh, knee, ankle, shoe, fore, up))
    return hips, shoulder, head, head_up, face, arms, legs


class Athlete:
    def __init__(self):
        self.skin = mat("Warm tan", (0.56, 0.316, 0.197))
        self.shirt = mat("Coral training shirt", (0.91, 0.187, 0.106))
        self.shorts = mat("Charcoal shorts", (0.046, 0.079, 0.118))
        self.hair_material = mat("Dark hair", (0.035, 0.027, 0.031))
        self.shoe_material = mat("Training shoes", (0.055, 0.122, 0.166))
        self.sole_material = mat("Rubber sole", (0.84, 0.82, 0.73))
        self.torso = ball("Torso", self.shirt)
        self.waist = ball("Waistband", self.shorts)
        self.head = ball("Head", self.skin)
        self.hair = ball("Hair", self.hair_material)
        self.nose = ball("Nose", self.skin)
        self.neck = ball("Neck", self.skin)
        self.parts = []
        for side in ("Right", "Left"):
            parts = {
                name: ball(side + " " + name, material)
                for name, material in (
                    ("Ear", self.skin), ("Upper arm", self.skin), ("Sleeve", self.shirt),
                    ("Forearm", self.skin), ("Hand", self.skin), ("Upper leg", self.skin),
                    ("Short leg", self.shorts), ("Knee", self.skin), ("Calf", self.skin), ("Ankle", self.skin),
                )
            }
            parts["Shoe"] = rounded_box(side + " shoe", self.shoe_material, (0.234, 0.106, 0.066), 0.028)
            parts["Sole"] = rounded_box(side + " sole", self.sole_material, (0.244, 0.112, 0.022), 0.01)
            self.parts.append(parts)

    def pose(self, points):
        hips, shoulders, head, head_up, face, arms, legs = points
        axis = (shoulders - hips).normalized()
        limb(self.torso, hips + axis * 0.035, shoulders, 0.123, 0.172, 0.082)
        orient(self.waist, hips - axis * 0.002, (0.120, 0.156, 0.115), axis)
        orient(self.head, head, (0.079, 0.084, 0.107), head_up)
        orient(self.hair, head + head_up * 0.038 - face * 0.019, (0.082, 0.086, 0.075), head_up)
        orient(self.nose, head + face.normalized() * 0.075 - head_up * 0.008, (0.024, 0.022, 0.027), head_up)
        limb(self.neck, shoulders, head - head_up * 0.055, 0.049, extension=0.02)

        for side, parts, arm, leg in zip((-1, 1), self.parts, arms, legs, strict=True):
            start, elbow, hand = arm
            thigh, knee, ankle, shoe, fore, up = leg
            orient(parts["Ear"], head + v(0, side * 0.079, 0), (0.023, 0.02, 0.033), head_up)
            limb(parts["Sleeve"], start, start.lerp(elbow, 0.34), 0.066, extension=0.027)
            limb(parts["Upper arm"], start.lerp(elbow, 0.32), elbow, 0.047, extension=0.026)
            limb(parts["Forearm"], elbow, hand, 0.039, extension=0.016)
            orient(parts["Hand"], hand, (0.037, 0.047, 0.055), (hand - elbow))
            limb(parts["Short leg"], thigh, thigh.lerp(knee, 0.52), 0.098, extension=0.059)
            limb(parts["Upper leg"], thigh.lerp(knee, 0.44), knee, 0.067, extension=0.035)
            orient(parts["Knee"], knee, (0.051, 0.052, 0.055))
            limb(parts["Calf"], knee, ankle, 0.051, extension=0.036)
            orient(parts["Ankle"], ankle, (0.042, 0.044, 0.051))
            angle = fore.rotation_difference(v(1, 0, 0)).inverted()
            for part, center in (("Shoe", shoe), ("Sole", shoe - up * 0.033)):
                obj = parts[part]
                orient(obj, center, (1, 1, 1))
                obj.rotation_quaternion = angle

    def keyframe(self, frame):
        body = [self.torso, self.waist, self.head, self.hair, self.nose, self.neck]
        for obj in body + [part for group in self.parts for part in group.values()]:
            obj.keyframe_insert("location", frame=frame)
            obj.keyframe_insert("rotation_quaternion", frame=frame)
            obj.keyframe_insert("scale", frame=frame)


def scene_for(exercise, first, threads):
    scene = bpy.context.scene if first else bpy.data.scenes.new(exercise)
    bpy.context.window.scene = scene
    scene.name = exercise
    scene.world = bpy.data.worlds.new(exercise + " studio")
    scene.world.color = (0.82, 0.75, 0.68)
    if first:
        bpy.ops.object.select_all(action="SELECT")
        bpy.ops.object.delete(use_global=False)
    scene.render.engine = "BLENDER_WORKBENCH"
    scene.render.resolution_x = 560
    scene.render.resolution_y = 420
    scene.render.resolution_percentage = 100
    scene.render.fps = FPS
    scene.render.threads_mode = "FIXED"
    scene.render.threads = threads
    scene.render.image_settings.file_format = "PNG"
    scene.render.image_settings.color_mode = "RGB"
    scene.view_settings.view_transform = "Standard"
    scene.view_settings.exposure = 0.55
    scene.display.render_aa = "8"
    settings = scene.display.shading
    settings.light = "STUDIO"
    settings.studiolight_rotate_z = 0.32
    settings.color_type = "MATERIAL"
    settings.background_type = "WORLD"
    settings.show_shadows = True
    settings.shadow_intensity = 0.42
    settings.show_cavity = True
    settings.cavity_type = "WORLD"
    settings.cavity_ridge_factor = 0.4
    settings.cavity_valley_factor = 0.65
    settings.show_specular_highlight = True
    settings.show_object_outline = False

    bpy.ops.mesh.primitive_plane_add(size=200, location=(0, 0, 0))
    floor = bpy.context.object
    floor.name = "Studio floor"
    floor.data.materials.append(mat("Warm studio floor", (0.90, 0.79, 0.69)))

    bpy.ops.object.camera_add()
    scene.camera = bpy.context.object
    horizontal = exercise in ("glute-bridge", "plank")
    look = v(0.0 if not horizontal else 0.025, 0, 0.85 if not horizontal else 0.265)
    scene.camera.location = look + v(1.85, -8.0, 2.35 if not horizontal else 2.75)
    scene.camera.rotation_euler = (look - scene.camera.location).to_track_quat("-Z", "Y").to_euler()
    scene.camera.data.type = "ORTHO"
    scene.camera.data.ortho_scale = 2.60 if not horizontal else 2.15

    athlete = Athlete()
    scene.frame_end = FRAMES
    for frame in range(1, FRAMES + 1):
        t = (frame - 1) / FRAMES
        down = repetition(t)
        if horizontal:
            points = mat_work(exercise, down, t)
        elif exercise in MOVES[5:] and exercise != "hip-hinge":
            points = preparation(exercise, down, t)
        else:
            points = standing(exercise, down)
        athlete.pose(points)
        athlete.keyframe(frame)
    scene.frame_set(36)
    return scene


def main():
    args = argparse.ArgumentParser()
    args.add_argument("--blend", type=Path, required=True)
    args.add_argument("--still", type=Path)
    args.add_argument("--models", type=Path)
    args.add_argument("--threads", type=int, default=3)
    options = args.parse_args(sys.argv[sys.argv.index("--") + 1:])
    scenes = [scene_for(move, index == 0, options.threads) for index, move in enumerate(MOVES)]
    bpy.context.window.scene = scenes[0]
    options.blend.parent.mkdir(parents=True, exist_ok=True)
    bpy.ops.wm.save_as_mainfile(filepath=str(options.blend.resolve()), compress=True)
    if options.models:
        options.models.mkdir(parents=True, exist_ok=True)
        for scene in scenes:
            bpy.context.window.scene = scene
            bpy.ops.object.select_all(action="DESELECT")
            for obj in scene.objects:
                if obj.type == "MESH" and not obj.name.startswith("Studio floor"):
                    obj.select_set(True)
            bpy.ops.export_scene.gltf(
                filepath=str((options.models / (scene.name + ".glb")).resolve()),
                export_format="GLB", use_selection=True, use_active_scene=True,
                export_apply=True, export_animation_mode="SCENE",
                export_anim_scene_split_object=False, export_force_sampling=True,
                export_frame_range=True, export_materials="EXPORT",
                export_cameras=False, export_lights=False,
            )
    if options.still:
        options.still.mkdir(parents=True, exist_ok=True)
        for scene in scenes:
            bpy.context.window.scene = scene
            scene.render.filepath = str((options.still / (scene.name + ".png")).resolve())
            bpy.ops.render.render(write_still=True)


if __name__ == "__main__":
    main()
