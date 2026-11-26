"""Render precise, answer-gated diagrams for generated live inspection tasks."""

from io import BytesIO
from math import cos, sin, sqrt
from PIL import Image, ImageDraw, ImageFont

from backend.core.factory import Task, Trial

# Draw at 1.5x the solver coordinate grid so diagrams stay crisp on mobile and
# retina displays. All geometry still uses the unmodified solver coordinates.
SCALE = 1.5
WIDTH, HEIGHT = 700, 440
INK, BLUE, RAY = "#ffbd69", "#62d6ef", "#ffbd69"


def px(x: float, y: float) -> tuple[float, float]:
    return x * SCALE, y * SCALE


def panel(trial: Trial, title: str, reveal: bool) -> Image.Image:
    scene = trial.scene
    canvas = Image.new("RGB", (round(WIDTH*SCALE), round(HEIGHT*SCALE)), "#0a1420")
    draw = ImageDraw.Draw(canvas)
    title_font = ImageFont.load_default(size=27)
    body_font = ImageFont.load_default(size=19)
    micro_font = ImageFont.load_default(size=18)

    # Quiet instrument-panel frame and field grid establish a clear plan view.
    draw.rounded_rectangle((px(14, 8), px(686, 432)), radius=18,
                           fill="#101e2b", outline="#31475b", width=2)
    draw.text(px(31, 22), "SIGHTLINE TEST", font=title_font, fill="#f0f6fb")
    draw.text(px(669, 29), title.upper(), font=micro_font, fill="#a9bdcf", anchor="ra")
    draw.rounded_rectangle((px(30, 58), px(670, 393)), radius=9,
                           fill="#132331", outline="#30485b", width=2)
    for x in range(50, 661, 40):
        draw.line((*px(x, 60), *px(x, 391)), fill="#213747", width=1)
    for y in range(76, 391, 40):
        draw.line((*px(31, y), *px(669, y)), fill="#213747", width=1)
    for x in range(50, 661, 80):
        for y in range(76, 391, 80):
            sx, sy = px(x, y)
            draw.ellipse((sx-1, sy-1, sx+1, sy+1), fill="#496174")

    cx, cy = scene.camera.x, scene.camera.y
    # The field of view is shown without exposing the selected reflected path.
    cone = Image.new("RGBA", canvas.size, (0, 0, 0, 0))
    cone_draw = ImageDraw.Draw(cone)
    fov_points = [px(cx, cy)]
    for boundary in (-0.5, 0.5):
        angle = scene.camera_heading + boundary * scene.camera_fov
        fov_points.append(px(cx + 188*cos(angle), cy + 188*sin(angle)))
    cone_draw.polygon(fov_points, fill=(60, 180, 150, 18))
    canvas = Image.alpha_composite(canvas.convert("RGBA"), cone)
    draw = ImageDraw.Draw(canvas)
    for boundary in (-0.5, 0.5):
        angle = scene.camera_heading + boundary * scene.camera_fov
        draw.line((*px(cx, cy), *px(cx + 188*cos(angle), cy + 188*sin(angle))),
                  fill="#4fae91", width=2)

    # Mirror backing and reflective face share the solver's exact endpoints.
    start, end = scene.mirror_start, scene.mirror_end
    nx, ny = scene.reflective_normal.x, scene.reflective_normal.y
    draw.line((*px(start.x-4*nx, start.y-4*ny), *px(end.x-4*nx, end.y-4*ny)),
              fill="#718494", width=12)
    draw.line((*px(start.x, start.y), *px(end.x, end.y)), fill=BLUE, width=6)
    for point in (start, end):
        x, y = px(point.x, point.y)
        draw.ellipse((x-4, y-4, x+4, y+4), fill="#dcfaff", outline="#438497", width=1)
    midx, midy = px((start.x+end.x)/2, (start.y+end.y)/2)
    draw.text((midx, midy-14), "MIRROR", font=micro_font, fill="#baf5ff", anchor="ms",
              stroke_width=3, stroke_fill="#132331")

    check = trial.checks[0]
    tx, ty = scene.target.x, scene.target.y
    if reveal and check.hit and check.reason in {"clear", "blocked"}:
        points = [(cx, cy), (check.hit.x, check.hit.y), (tx, ty)]
        for (x, y), (end_x, end_y) in zip(points, points[1:]):
            dx, dy = end_x-x, end_y-y
            length_sq = dx*dx + dy*dy
            limit = 1.0
            for disk in scene.blockers:
                wx, wy = x-disk.center.x, y-disk.center.y
                b = wx*dx + wy*dy
                discriminant = b*b - length_sq*(wx*wx + wy*wy - disk.radius**2)
                if discriminant >= 0 and length_sq:
                    entry = (-b-sqrt(discriminant))/length_sq
                    if 0 <= entry < limit:
                        limit = entry
            draw.line((*px(x, y), *px(x+limit*dx, y+limit*dy)), fill=RAY, width=5)
            if limit < 1:
                break

    # Camera housing is aligned with the measured camera heading.
    heading = scene.camera_heading
    fx, fy = cos(heading), sin(heading)
    side_x, side_y = -fy, fx
    def camera_offset(forward: float, side: float):
        return px(cx + forward*fx + side*side_x, cy + forward*fy + side*side_y)
    camera_shape = [camera_offset(-11, -8), camera_offset(7, -8),
                    camera_offset(7, 8), camera_offset(-11, 8)]
    draw.polygon(camera_shape, fill="#8bc9ff", outline="#d5edff")
    lens_x, lens_y = camera_offset(9, 0)
    draw.ellipse((lens_x-4, lens_y-4, lens_x+4, lens_y+4), fill="#07111b", outline="#e3f5ff", width=2)
    draw.text(px(cx, cy+17), "CAMERA", font=micro_font, fill="#d8eafa", anchor="mt",
              stroke_width=3, stroke_fill="#132331")

    # X is the inspection point; its identity stays visible in both states.
    sx, sy = px(tx, ty)
    draw.ellipse((sx-12, sy-12, sx+12, sy+12), fill="#fbca62", outline="#fff2c5", width=2)
    draw.line((sx-5, sy-5, sx+5, sy+5), fill="#392c12", width=3)
    draw.line((sx-5, sy+5, sx+5, sy-5), fill="#392c12", width=3)
    draw.text((sx+15, sy-15), "X · TARGET", font=micro_font, fill="#fff0bd",
              stroke_width=3, stroke_fill="#132331")

    # Circular blockers retain their exact modelled footprint and IDs.
    for disk in scene.blockers:
        x, y, r = disk.center.x, disk.center.y, disk.radius
        left, top = px(x-r, y-r)
        right, bottom = px(x+r, y+r)
        draw.ellipse((left-3, top+4, right+3, bottom+6), fill="#09131d")
        draw.ellipse((left, top, right, bottom), fill="#cf8751", outline="#ffd0a6", width=2)
        draw.arc((left+3, top+3, right-3, bottom-3), 205, 330, fill="#f5c094", width=2)
        draw.text(px(x, y), disk.blocker_id, font=body_font, fill="#172332", anchor="mm")

    if reveal:
        reason = (f"BLOCKED BY {check.blocker_id}" if check.reason == "blocked"
                  else "CLEAR VIEW" if check.reason == "clear"
                  else check.reason.replace("_", " ").upper())
        draw.rounded_rectangle((px(31, 60), px(270, 88)), radius=8,
                               fill="#30281f", outline="#c88d49", width=1)
        draw.text(px(42, 67), reason, font=micro_font, fill="#ffd5a7")

    # Compact legend contains no result information before prediction lock.
    draw.ellipse((px(33, 407), px(41, 415)), fill="#8bc9ff")
    draw.text(px(47, 407), "Camera", font=micro_font, fill="#b7c9d8")
    draw.line((*px(125, 411), *px(145, 411)), fill=BLUE, width=5)
    draw.text(px(151, 407), "Mirror", font=micro_font, fill="#b7c9d8")
    draw.line((*px(226, 411), *px(246, 411)), fill="#4fae91", width=2)
    draw.text(px(252, 407), "Field of view", font=micro_font, fill="#b7c9d8")
    draw.ellipse((*px(376, 407), *px(384, 415)), fill="#cf8751")
    draw.text(px(391, 407), "Obstruction", font=micro_font, fill="#b7c9d8")
    draw.text(px(669, 407), "PLAN VIEW · SYNTHETIC GEOMETRY", font=micro_font,
              fill="#8499ac", anchor="ra")
    return canvas.convert("RGB")


def render_task(task: Task, reveal: bool = False) -> bytes:
    if task.kind == "repair":
        panels = [("Current setup", task.base)]
        panels.extend((f"Setting {label}", trial) for label, trial in task.alternatives.items())
        gutter = 8
        panel_image = panel(panels[0][1], panels[0][0], reveal)
        width, height = panel_image.size
        canvas = Image.new("RGB", (2*width+gutter, 2*height+gutter), "#09131d")
        for i, (title, scene) in enumerate(panels):
            canvas.paste(panel(scene, title, reveal),
                         ((i%2)*(width+gutter), (i//2)*(height+gutter)))
    else:
        canvas = panel(task.base, "Top view", reveal)
    buffer = BytesIO()
    canvas.save(buffer, format="PNG", optimize=True)
    return buffer.getvalue()
