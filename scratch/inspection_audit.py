"""Re-score frozen visibility pairs and challenge the PNG verifier with planted errors."""
from collections import Counter, defaultdict
from hashlib import sha256
from io import BytesIO
import json
from pathlib import Path

from PIL import Image

from .pixel_audit import verify_case


ROOT = Path(__file__).resolve().parents[1]
MODEL = 'gemini-3.1-flash-lite'
OUTCOMES = {
    ('Blocked', 'Visible'): 'both_correct',
    ('Visible', 'Blocked'): 'reversed',
    ('Blocked', 'Blocked'): 'both_blocked',
    ('Visible', 'Visible'): 'both_visible',
}


def visibility_pairs(cases, run):
    pairs = defaultdict(dict)
    for case in cases:
        if case['type'] == 'visibility':
            members = pairs[case['pair']]
            if case['answer'] in members:
                raise ValueError(f'Duplicate visibility answer in pair {case["pair"]}')
            members[case['answer']] = case['id']
    rows = []
    for pair, members in sorted(pairs.items()):
        blocked, clear = members['Blocked'], members['Visible']
        predictions = (run['choices'][blocked], run['choices'][clear])
        rows.append(dict(pair=pair, blocked_case=blocked, clear_case=clear,
                         blocked_prediction=predictions[0], clear_prediction=predictions[1],
                         outcome=OUTCOMES.get(predictions, 'invalid')))
    return dict(model=MODEL, mode='vision', source_sha256=run['source_sha256'],
                counts=dict(Counter(row['outcome'] for row in rows)), pairs=rows)


def swap_regions(image, first, second):
    changed = image.copy()
    changed.paste(image.crop(second), first)
    changed.paste(image.crop(first), second)
    return changed


def plant_fault(case, image, panels):
    answer = case['answer']
    if case['type'] == 'visibility':
        wrong = next(option for option in case['options'] if option != answer)
        return 'wrong_key', {**case, 'answer': wrong}, image, answer
    if case['type'] == 'repair':
        height = image.height // 3
        first = (0, height + 44, image.width, 2 * height)
        second = (0, 2 * height + 44, image.width, 3 * height)
        other = next(option for option in case['options'] if option != answer)
        return 'swapped_repair_views', case, swap_regions(image, first, second), other

    blocks = panels[0][1]['blocks']
    other = next(label for label in sorted(blocks) if label != answer)

    def label_region(label):
        _, _, right, top = blocks[label]
        x, y = right + 4, 212 - top
        return x, y, x + 15, y + 18

    changed = swap_regions(image, label_region(answer), label_region(other))
    return 'swapped_obstacle_letters', case, changed, other


def check_fault(case, folder):
    raw = (folder / case['image']).read_bytes()
    if sha256(raw).hexdigest() != case['image_sha256']:
        raise ValueError(f'Unexpected source PNG for {case["id"]}')
    with Image.open(BytesIO(raw)) as source:
        image = source.convert('RGB')
    row = dict(case=case['id'], task=case['type'], difficulty=case['difficulty'],
               source_png_sha256=case['image_sha256'])
    try:
        panels, _ = verify_case(case, image)
    except ValueError as exc:
        return {**row, 'clean': 'rejected', 'reason': str(exc), 'result': 'untested'}
    fault, key, changed, expected = plant_fault(case, image, panels)
    row.update(clean='accepted', fault=fault, pixels_changed=image.tobytes() != changed.tobytes(),
               submitted_key=key['answer'], expected_from_pixels=expected)
    try:
        verify_case(key, changed)
    except ValueError as exc:
        semantic = f"Decoded answer {expected!r} differs from key {key['answer']!r}"
        return {**row, 'result': 'expected_mismatch' if str(exc) == semantic else 'other_rejection',
                'reason': str(exc)}
    return {**row, 'result': 'missed'}


def report(root):
    folder = root / 'datasets/v4'
    raw = (folder / 'cases.json').read_bytes()
    digest = sha256(raw).hexdigest()
    cases = json.loads(raw)['cases']
    archive = json.loads((root / 'site/model-reports.json').read_bytes())
    if archive['dataset'] != digest:
        raise ValueError('Model choices and manifest have different digests')
    model, = (entry for entry in archive['reports'] if entry['model'] == MODEL)
    groups = defaultdict(list)
    for case in cases:
        groups[case['type'], case['difficulty']].append(case)
    rows = []
    for group in sorted(groups.values(), key=lambda group: min(c['pair'] for c in group)):
        first = min(case['pair'] for case in group)
        members = sorted((case for case in group if case['pair'] == first), key=lambda c: c['id'])
        if len(members) != 2:
            raise ValueError(f'Incomplete control pair {first}')
        rows.extend(check_fault(case, folder) for case in members)
    return dict(dataset_sha256=digest, visibility=visibility_pairs(cases, model['modes']['vision']),
                fault_audit=dict(selection='Both members of the lowest numbered pair per task and difficulty.',
                                 clean_accepted=sum(row['clean'] == 'accepted' for row in rows),
                                 outcomes=dict(Counter(row['result'] for row in rows)), cases=rows))


if __name__ == '__main__':
    result = report(ROOT)
    print(json.dumps(result, indent=2))
    faults = result['fault_audit']
    if faults['outcomes'] != {'expected_mismatch': 18}:
        raise SystemExit(1)
