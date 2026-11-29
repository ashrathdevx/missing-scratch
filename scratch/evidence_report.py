"""Compute frozen V4 controls and coverage failure rates for complete modes."""
import argparse
from collections import Counter, defaultdict
from fractions import Fraction
from hashlib import sha256
import json
from pathlib import Path

from .evaluate import selected_option
from .model_matrix import read_checkpoint


def baseline(cases):
    groups = defaultdict(list)
    for case in cases:
        groups['overall'].append(case)
        groups[case['type']].append(case)
    result = {}
    for task, members in groups.items():
        pairs = defaultdict(lambda: Fraction(1))
        for case in members:
            pairs[case['pair']] *= Fraction(1, len(case['options']))
        result[task] = dict(scenes=len(members), pairs=len(pairs),
                            scene_accuracy=float(sum(Fraction(1,len(c['options'])) for c in members)/len(members)),
                            strict_pair_accuracy=float(sum(pairs.values())/len(pairs)))
    return result


def reply_counts(cases, rows):
    groups = defaultdict(Counter)
    for case,row in zip(cases, rows, strict=True):
        response = row['response'].strip()
        option = selected_option(case, row)
        if option is not None:
            label = 'correct' if option == case['answer'] else 'wrong_valid'
        elif not response:
            label = 'blank'
        elif ('provide the image' in response.lower() or 'provide an image' in response.lower()):
            label = 'image_requested'
        else:
            label = 'invalid_other'
        groups['overall'][label] += 1
        groups[case['type']][label] += 1
        groups[f"{case['type']}/{case['difficulty']}"][label] += 1
    return {group: dict(counts) for group,counts in groups.items()}


def visibility_summary(cases, rows):
    blocked = false_visible = 0
    pairs = defaultdict(list)
    for case,row in zip(cases,rows,strict=True):
        if case['type'] != 'visibility':
            continue
        choice = selected_option(case,row)
        pairs[case['pair']].append(choice)
        if case['answer'] == 'Blocked':
            blocked += 1
            false_visible += choice == 'Visible'
    complete = [choices for choices in pairs.values() if len(choices) == 2]
    return dict(blocked=blocked, false_visible=false_visible, pairs=len(complete),
                repeated=sum(a is not None and a == b for a,b in complete))


def audit(dataset, paths):
    raw = dataset.read_bytes()
    digest = sha256(raw).hexdigest()
    cases = json.loads(raw)['cases']
    records = []
    example = []
    for path in paths:
        meta = json.loads(path.read_text().splitlines()[0])
        identity = {key:meta[key] for key in ('provider','model','mode')}
        _, rows = read_checkpoint(path, dict(dataset=digest, **identity), cases)
        if len(rows) != len(cases):
            continue
        records.append(dict(**identity, replies=reply_counts(cases,rows),
                            visibility=visibility_summary(cases,rows)))
        if identity['model'] == 'gemini-3.1-flash-lite' and identity['mode'] == 'vision':
            example = [dict(case=case['id'], answer=case['answer'], reply=row['response'],
                            choice=selected_option(case,row), image_sha256=case['image_sha256'])
                       for case,row in zip(cases,rows,strict=True) if case['id'] in {'0001-0','0001-1'}]
    return dict(dataset=digest, random_choice=baseline(cases), runs=records, showcase=example)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--dataset', type=Path, default=Path('datasets/v4/cases.json'))
    parser.add_argument('logs', nargs='+', type=Path)
    args = parser.parse_args()
    print(json.dumps(audit(args.dataset,args.logs), indent=2))


if __name__ == '__main__':
    main()
