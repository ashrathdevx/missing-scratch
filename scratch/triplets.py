"""Build and score the equal-distance carton visibility diagnostic."""
import argparse
from collections import defaultdict
from fractions import Fraction
from hashlib import sha256
import json
from pathlib import Path
import random

from PIL import Image

from .build import render
from .evaluate import input_hashes, selected_option
from .geometry import checked
from .pixel_audit import verify_case, perturb, perturb


ROOT = Path(__file__).resolve().parents[1] / 'datasets' / 'carton-triplets'
ROLES = ('original', 'flip', 'preserve')


def layouts():
    """Balance initial visibility and the direction of the answer-changing edit."""
    for i in range(12):
        camera = (12 + i % 5, 19 + i % 6)
        target = (69 + i, 22 + i % 3)
        mirror = (34 + i % 4, 62 + i % 5)
        y = 6 + i % 5
        step = (4 + i % 3) * (1 if i % 2 else -1)
        original_visible = (i // 2) % 2 == 0
        for x in range(12, 76):
            scenes = []
            for dx in (0, step, -step):
                blocks = {'A': (x+dx, y, x+dx+5, y+4), 'B': (90, 4, 94, 8)}
                scenes.append(dict(camera=camera, target=target, mirror=mirror, blocks=blocks))
            labels = [checked(scene)[0] for scene in scenes]
            if labels != [original_visible, not original_visible, original_visible]:
                continue
            if all(checked(perturb([('Base scene', scene)], delta)[0][1])[0] == label
                   for scene, label in zip(scenes, labels) for delta in (Fraction(-1, 2), Fraction(1, 2))):
                yield scenes
                break
        else:
            raise ValueError(f'No matched moves for layout {i}')


def build(out):
    out.mkdir(parents=True, exist_ok=False)
    (out/'images').mkdir()
    cases = []
    rng = random.Random(23073)
    ids = list(range(36))
    rng.shuffle(ids)
    # Hold option order fixed within a layout and balance it within each base label.
    for i, scenes in enumerate(layouts()):
        options = ['Visible', 'Blocked'] if (i % 2) ^ ((i // 2) % 2) else ['Blocked', 'Visible']
        for role, scene in zip(ROLES, scenes):
            case_id = f't{ids.pop():02d}'
            image = f'images/{case_id}.png'
            render(scene, [], out/image)
            case = dict(id=case_id, layout=i+1, role=role, scene=scene, type='visibility',
                        question='Can the camera see the marked target through the mirror?',
                        options=options, answer='Visible' if checked(scene)[0] else 'Blocked',
                        image=image, image_sha256=sha256((out/image).read_bytes()).hexdigest())
            with Image.open(out/image) as png:
                _, sensitive = verify_case(case, png)
            case['sensitive_at_3px'] = sensitive
            cases.append(case)
    cases.sort(key=lambda c: c['id'])
    (out/'cases.json').write_text(json.dumps(dict(study='carton-triplets-v1', cases=cases), indent=2)+'\n')


def metrics(cases, rows):
    grouped = defaultdict(dict)
    for case, row in zip(cases, rows):
        grouped[case['layout']][case['role']] = selected_option(case, row) == case['answer']
    def count(roles):
        eligible = [g for g in grouped.values() if all(r in g for r in roles)]
        return dict(correct=sum(all(g[r] for r in roles) for g in eligible), scored=len(eligible))
    return dict(scenes=dict(correct=sum(sum(g.values()) for g in grouped.values()), scored=len(rows)),
                original_and_flip=count(('original', 'flip')),
                original_and_preserve=count(('original', 'preserve')), strict_triplets=count(ROLES))


def compare(manifest, logs):
    raw = manifest.read_bytes()
    cases = json.loads(raw)['cases']
    results = {}
    for log in logs:
        meta, *rows = map(json.loads, log.read_text().splitlines())
        mode = meta['mode']
        if mode not in ('vision', 'question-only') or mode in results:
            raise ValueError('Provide one log for each input mode')
        identity = meta['provider'], meta['model']
        if results and identity != model:
            raise ValueError('The two runs must use the same provider and model')
        model = identity
        if meta['dataset'] != sha256(raw).hexdigest() or len(rows) != len(cases):
            raise ValueError('Expected a complete run on the frozen manifest')
        for c, row in zip(cases, rows):
            if (row['id'] != c['id'] or 'error' in row or not isinstance(row.get('response'), str)
                    or any(k not in row or row[k] != v for k,v in input_hashes(c, mode).items())):
                raise ValueError(f'Invalid checkpoint at {c["id"]}')
        results[mode] = metrics(cases, rows)
    return dict(provider=model[0], model=model[1], manifest=sha256(raw).hexdigest(), modes=results)


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    action = parser.add_mutually_exclusive_group(required=True)
    action.add_argument('--build', type=Path, metavar='NEW_DIRECTORY')
    action.add_argument('--compare', type=Path, nargs=2, metavar=('IMAGE_LOG', 'QUESTION_LOG'))
    args = parser.parse_args()
    if args.build:
        build(args.build)
    else:
        print(json.dumps(compare(ROOT/'cases.json', args.compare), indent=2))
