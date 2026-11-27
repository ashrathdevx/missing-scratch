"""Measure frozen V4 difficulty settings without using model answers."""
import argparse
from collections import Counter, defaultdict
import hashlib
import json
from math import dist, hypot
from pathlib import Path
from statistics import median
from tempfile import TemporaryDirectory

from PIL import Image, ImageDraw

from .build import generate, panel
from .geometry import checked, clip_interval


def point_to_segment(point, start, end):
    direction = [b - a for a, b in zip(start, end)]
    length_squared = sum(step ** 2 for step in direction)
    if not length_squared:
        return dist(point, start)
    position = sum((p - a) * step for p, a, step in zip(point, start, direction)) / length_squared
    position = min(1, max(0, position))
    return dist(point, [a + position * step for a, step in zip(start, direction)])


def segment_clearance(a, b, box):
    x, y, u, v = box
    corner_distances = [point_to_segment(c, a, b) for c in ((x, y), (u, y), (x, v), (u, v))]
    endpoint_distances = [hypot(max(x-p, 0, p-u), max(y-q, 0, q-v)) for p, q in (a, b)]
    return min(*corner_distances, *endpoint_distances)


def summarize_scene(scene):
    visible, _, bounce = checked(scene)
    mirror_margin = min(bounce - scene['mirror'][0], scene['mirror'][1] - bounce)
    prefix = 0.0
    contacts, clearances = [], []
    legs = Counter()
    segments = ((scene['camera'], (bounce, 0)), ((bounce, 0), scene['target']))
    for leg, (start, end) in enumerate(segments):
        length = dist(start, end)
        for name, box in scene['blocks'].items():
            span = clip_interval(start, end, box)
            if span is None:
                clearances.append(segment_clearance(start, end, box))
                continue
            entry, exit = span
            contacts.append((prefix + entry * length, (exit - entry) * length, name))
            legs[leg] += 1
        prefix += length
    contacts.sort()
    distinct_entries = {}
    for entry, _, name in contacts:
        distinct_entries.setdefault(name, entry)
    entries = list(distinct_entries.values())
    return dict(visible=visible, mirror_margin=float(mirror_margin),
                clear_path_clearance=min(clearances, default=None) if visible else None,
                longest_blocker_chord=max((chord for _, chord, _ in contacts), default=None),
                incoming_contacts=legs[0], outgoing_contacts=legs[1],
                first_two_blocker_gap=entries[1] - entries[0] if len(entries) >= 2 else None)


class PanelAudit:
    """Use the renderer's own label placement and Pillow font bounds."""
    def __init__(self):
        self.draw = ImageDraw.Draw(Image.new('RGB', (680, 248)))
        self.labels = []
        self.obstacles = []

    def text(self, xy, label, *, font_size, **kwargs):
        self.labels.append((label, self.draw.textbbox(xy, label, font_size=font_size)))

    def rectangle(self, corners, **kwargs):
        self.obstacles.append((*corners[0], *corners[1]))

    def line(self, *args, **kwargs):
        pass

    rounded_rectangle = ellipse = line


def overlap(left, right):
    return all(max(left[i], right[i]) < min(left[i+2], right[i+2]) for i in range(2))


def inspect_panel(scene, title):
    audit = PanelAudit()
    panel(audit, scene, 0, title)
    labels = audit.labels
    return dict(outside_panel=[label for label, (x, y, u, v) in labels
                               if x < 12 or u > 667 or y < 6 or v > 237],
                label_overlap=[[left, right] for i, (left, box) in enumerate(labels)
                               for right, other in labels[i+1:] if overlap(box, other)],
                footprint_overlap=[label for label, box in labels
                                   if any(overlap(box, obstacle) for obstacle in audit.obstacles)])


def audit(manifest):
    data = json.loads(manifest)
    cases = data['cases']
    geometry = {}
    with TemporaryDirectory() as directory:
        generated = generate(data['seed'], len({case['pair'] for case in cases}),
                             Path(directory), geometry=geometry)
    by_tier = defaultdict(list)
    per_case = {}
    for case, rebuilt in zip(cases, generated, strict=True):
        verified_fields = ('id', 'pair', 'type', 'difficulty', 'question', 'options', 'answer', 'layout_group')
        if any(case[key] != rebuilt[key] for key in verified_fields) or case['trace'] != json.loads(json.dumps(rebuilt['trace'])):
            raise ValueError(f"Geometry and frozen manifest differ at {case['id']}")
        scene, variants = geometry[case['id']]
        summary = summarize_scene(scene)
        if case['type'] == 'blocker':
            summary['offered_obstacles'] = len(case['options'])
        if variants:
            options = {name: summarize_scene(layout) for name, layout in variants}
            if [name for name, candidate in options.items() if candidate['visible']] != [case['answer']]:
                raise ValueError(f"Repair is ambiguous at {case['id']}")
            summary['repair_options'] = options
            summary['valid_repair_clearance'] = options[case['answer']]['clear_path_clearance']
            summary['invalid_repair_chord'] = next(result['longest_blocker_chord'] for result in options.values()
                                                   if not result['visible'])
        panels = [inspect_panel(scene, 'Base scene'), *(inspect_panel(layout, name) for name, layout in variants)]
        by_tier[case['type'], case['difficulty']].append(case)
        per_case[case['id']] = dict(**summary, repair_panel_order=[name for name, _ in variants],
                                   readability=panels)
    inventory = {}
    for (task, tier), rows in sorted(by_tier.items()):
        samples = defaultdict(list)
        for case in rows:
            for key, value in per_case[case['id']].items():
                if type(value) in (float, int):
                    samples[key].append(value)
        pair_sizes = Counter(case['pair'] for case in rows)
        inventory[f'{task}/{tier}'] = dict(
            scenes=len(rows), pairs=sum(size == 2 for size in pair_sizes.values()),
            layout_groups=dict(sorted(Counter(case['layout_group'] for case in rows).items())),
            answers=dict(Counter(case['answer'] for case in rows)),
            answer_positions=dict(Counter(case['options'].index(case['answer']) + 1 for case in rows)),
            metrics={key: dict(n=len(values), min=round(min(values), 4),
                               median=round(median(values), 4), max=round(max(values), 4))
                     for key, values in samples.items()})
    return dict(dataset=hashlib.sha256(manifest).hexdigest(), units='generator scene units',
                calibration='generator settings; behavioral calibration pending',
                inventory=inventory, cases=per_case)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--dataset', type=Path, default=Path('datasets/v4/cases.json'))
    args = parser.parse_args()
    print(json.dumps(audit(args.dataset.read_bytes()), indent=2))


if __name__ == '__main__':
    main()
