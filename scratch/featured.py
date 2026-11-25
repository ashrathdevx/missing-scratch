"""Presentation previews for the three featured benchmark cases."""

from PIL import Image, ImageDraw


def render_preview(scene, site, output, staging=None):
    """Lay out the same optical geometry as the benchmark's top-down panel."""
    width, height = 720, 360
    image = Image.new('RGBA', (width, height), '#111f2c')
    draw = ImageDraw.Draw(image)
    draw.rounded_rectangle((18, 20, 702, 338), 14, fill='#475769', outline='#6c8191', width=2)
    with Image.open(site / 'dock-floor.webp') as floor:
        image.alpha_composite(floor.convert('RGBA').resize((668, 302)), (26, 28))
    image.alpha_composite(Image.new('RGBA', (645, 274), '#14232ae6'), (38, 42))

    def point(position):
        x, y = position
        return round(60 + 6*x), round(287 - 6*y)

    for x in range(0, 101, 10):
        draw.line([point((x, 0)), point((x, 34))], fill='#34454e', width=1)
    for y in range(0, 35, 5):
        draw.line([point((0, y)), point((100, y))], fill='#34454e', width=1)

    def label(text, x, y, color='#edf4fa', anchor='mb'):
        draw.text((x, y), text, fill=color, anchor=anchor, font_size=26,
                  stroke_width=3, stroke_fill='#18242c')

    def equipment(asset, rect):
        x, y, u, v = rect
        draw.rounded_rectangle((x+4, y+6, u+4, v+6), 4, fill='#111b22')
        with Image.open(site / f'dock-{asset}.webp') as texture:
            texture = texture.convert('RGBA')
            image.alpha_composite(texture.resize((u-x, v-y), Image.Resampling.LANCZOS), (x, y))

    if staging:
        x, y = point((staging[0], staging[3]))
        u, v = point((staging[2], staging[1]))
        draw.rectangle((x, y, u, v), outline='#e7c58e', width=2)
        label('Staging', (x+u)//2, v+28, '#ffe5bd')

    for name, (x, y, u, v) in scene['blocks'].items():
        left, top = point((x, v))
        right, bottom = point((u, y))
        equipment('carton', (left, top, right, bottom))
        label(name, (left+right)//2, bottom+30, '#ffe5bd')

    left, y = point((scene['mirror'][0], 0))
    right, _ = point((scene['mirror'][1], 0))
    equipment('mirror', (left, y, right, y+18))
    draw.line((left, y, right, y), fill='#b4f0f4', width=2)
    label('Mirror', (left+right)//2, 334, '#d1faff')

    x, y = point(scene['camera'])
    equipment('camera', (x-20, y-52, x+20, y+4))
    label('Camera', x, y-56)
    x, y = point(scene['target'])
    equipment('target', (x-17, y-17, x+17, y+17))
    label('Target', x, y-22)

    image.convert('RGB').save(output, 'WEBP', quality=87)
