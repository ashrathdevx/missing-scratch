"""Recover V4 optics and labels from the published PNGs, without generator metadata."""
import argparse
from collections import Counter
from fractions import Fraction
from functools import lru_cache
from hashlib import sha256
import json
from pathlib import Path

from PIL import Image, ImageDraw

from .geometry import checked, clip_interval


COLORS = {
    (117, 208, 255): 'camera', (221, 245, 139): 'target', (113, 234, 236): 'mirror',
    (246, 168, 96): 'block', (255, 207, 170): 'label', (255, 255, 255): 'heading',
}


def bounds(points):
    if not points:
        raise ValueError('Required colored feature is missing')
    x, y = zip(*points)
    return min(x), min(y), max(x), max(y)


def components(points):
    remaining = set(points)
    while remaining:
        pending = [remaining.pop()]
        island = []
        while pending:
            x, y = pending.pop()
            island.append((x, y))
            for neighbor in ((x-1, y), (x+1, y), (x, y-1), (x, y+1)):
                if neighbor in remaining:
                    remaining.remove(neighbor)
                    pending.append(neighbor)
        yield island


def normalized(points):
    x, y, _, _ = bounds(points)
    return {(u-x, v-y) for u, v in points}


@lru_cache
def glyph(text, size):
    image = Image.new('L', (220, 32))
    ImageDraw.Draw(image).text((0, 0), text, fill=255, font_size=size)
    return normalized([(i%image.width, i//image.width) for i, value in
                       enumerate(image.get_flattened_data()) if value >= 127])


def read_glyph(points, vocabulary, size):
    shape = normalized(points)
    scores = sorted((len(shape ^ glyph(label, size)), label) for label in vocabulary)
    if scores[0][0] > 6 or scores[0][0] == scores[1][0]:
        raise ValueError(f'Could not uniquely read label from {vocabulary}')
    return scores[0][1]


def decode_panel(image):
    pixels = {name: set() for name in COLORS.values()}
    for index, rgb in enumerate(image.get_flattened_data()):
        name = COLORS.get(rgb)
        if name is None:
            red, green, blue = rgb
            if red >= 135 and red > green > blue:
                name = 'label'
            elif min(rgb) >= 135 and max(rgb)-min(rgb) < 22:
                name = 'heading'
        if name is not None:
            x, y = index % image.width, index // image.width
            pixels[name].add((x, y))

    def center(name):
        markers = [bounds(component) for component in components(pixels[name]) if len(component) >= 100]
        if len(markers) != 1:
            raise ValueError(f'Could not isolate the {name} marker')
        left, top, right, bottom = markers[0]
        if (right-left, bottom-top) != (12, 12):
            raise ValueError(f'Unexpected {name} marker')
        return (left+right)//2, 212-(top+bottom)//2

    left, top, right, bottom = bounds(max(components(pixels['mirror']), key=len, default=[]))
    if (top, bottom) != (210, 215):
        raise ValueError('Unexpected horizontal mirror stroke')
    blocks = {}
    for component in components(pixels['block']):
        x, y, u, v = bounds(component)
        if len(component) != (u-x+1)*(v-y+1):
            raise ValueError('Obstacle is not a filled rectangle')
        label = read_glyph({(a,b) for a,b in pixels['label']
                            if u+4 <= a < u+19 and y <= b < y+18}, 'ABCD', 15)
        if label in blocks:
            raise ValueError('Duplicate obstacle label')
        blocks[label] = (x, 212-v, u, 212-y)
    heading = read_glyph({point for point in pixels['heading'] if point[1] < 44},
                         ('Base scene', 'Move obstacle A', 'Move obstacle B'), 20)
    return heading, dict(camera=center('camera'), target=center('target'), mirror=(left,right), blocks=blocks)


def decode(image):
    if image.width != 680 or image.height not in (248, 744):
        raise ValueError('Unsupported V4 panel dimensions')
    panels = [decode_panel(image.crop((0,y,680,y+248)).convert('RGB')) for y in range(0,image.height,248)]
    if panels[0][0] != 'Base scene' or len(dict(panels)) != len(panels):
        raise ValueError('Unexpected base panel or repeated option')
    return panels


def solve_answer(task, panels):
    visible, _, x = checked(panels[0][1])
    base = panels[0][1]
    if task == 'visibility':
        return 'Visible' if visible else 'Blocked'
    if task == 'repair':
        repairs = [label for label, scene in panels[1:] if checked(scene)[0]]
        if len(repairs) != 1 or visible:
            raise ValueError('Expected a blocked base and one visible repair')
        return repairs[0]
    if not base['mirror'][0] <= x <= base['mirror'][1]:
        raise ValueError('Obstruction question missed mirror')
    bounce = (x, 0)
    for a,b in ((base['camera'],bounce),(bounce,base['target'])):
        entries = sorted((span[0], label) for label, box in base['blocks'].items()
                         if (span := clip_interval(a,b,box)) is not None)
        if entries:
            if len(entries) > 1 and entries[0][0] == entries[1][0]:
                raise ValueError('First contact is tied')
            return entries[0][1]
    raise ValueError('Obstruction question has no hit')


def perturb(panels, delta):
    return [(name, {**scene, 'mirror':(scene['mirror'][0]-delta, scene['mirror'][1]+delta),
                    'blocks':{label:(x-delta,y-delta,u+delta,v+delta)
                              for label,(x,y,u,v) in scene['blocks'].items()}})
            for name,scene in panels]


def verify_case(case, image):
    panels = decode(image)
    expected_panels = set(case['options']) if case['type'] == 'repair' else set()
    if set(dict(panels[1:])) != expected_panels:
        raise ValueError('Visible option panels differ from published choices')
    if case['type'] == 'blocker' and set(panels[0][1]['blocks']) != set(case['options']):
        raise ValueError('Visible obstacles differ from published choices')
    answer = solve_answer(case['type'], panels)
    if answer != case['answer']:
        raise ValueError(f'Decoded answer {answer!r} differs from key {case["answer"]!r}')
    sensitive = False
    for delta in (-3, 3):
        try:
            sensitive |= solve_answer(case['type'], perturb(panels,delta)) != answer
        except ValueError:
            sensitive = True
    return panels, sensitive


def showcase_layout(scene):
    return dict(camera=[(scene['camera'][0]-40)/6, scene['camera'][1]/6],
                target=[(scene['target'][0]-40)/6, scene['target'][1]/6],
                mirror=[(x-40)/6 for x in scene['mirror']],
                blocks={label:[(x-40)/6,y/6,(u-40)/6,v/6] for label,(x,y,u,v) in scene['blocks'].items()})


def audit(root):
    raw = (root/'cases.json').read_bytes()
    cases = json.loads(raw)['cases']
    matches = Counter()
    sensitive = []
    failures = {}
    showcase = {}
    for case in cases:
        payload = (root/case['image']).read_bytes()
        if sha256(payload).hexdigest() != case['image_sha256']:
            raise ValueError(f'Frozen image hash differs for {case["id"]}')
        try:
            with Image.open(root/case['image']) as image:
                panels, borderline = verify_case(case, image)
        except ValueError as error:
            failures[case['id']] = str(error)
            continue
        matches[case['type']] += 1
        if borderline:
            sensitive.append(case['id'])
        if case['id'].split('-')[0] in {'0001', '0037', '0063', '0083', '0090'}:
            showcase[case['id']] = showcase_layout(panels[0][1])
    return dict(dataset=sha256(raw).hexdigest(), cases=len(cases), decoded_and_matched=sum(matches.values()),
                matches_by_task=dict(matches), sensitivity='Answer or uniqueness changed at ±3 px obstacle and mirror margins',
                sensitive=sensitive, failures=failures, showcase=showcase)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('dataset', type=Path, nargs='?', default=Path('datasets/v4'))
    args = parser.parse_args()
    print(json.dumps(audit(args.dataset), indent=2))


if __name__ == '__main__':
    main()
