"""Evaluate a fixed candidate difficulty rule on held-out V4 layout groups."""
import argparse
from bisect import bisect_left, bisect_right
from collections import defaultdict
from hashlib import sha256
import json
from pathlib import Path

from .evaluate import metrics
from .model_matrix import read_checkpoint
from .publish_reports import tier_comparison


def features(case, measure):
    mirror = -abs(measure['mirror_margin'])
    if case['type'] == 'visibility':
        clearance = measure['clear_path_clearance'] if measure['visible'] else measure['longest_blocker_chord']
        return ('visibility', measure['visible']), (mirror, negative_margin(clearance))
    if case['type'] == 'blocker':
        return ('blocker',), (measure['offered_obstacles'],
                              measure['incoming_contacts'] + measure['outgoing_contacts'],
                              negative_margin(measure['first_two_blocker_gap']))
    margins = [abs(option['mirror_margin']) for option in measure['repair_options'].values()]
    return ('repair',), (negative_margin(measure['valid_repair_clearance']),
                         negative_margin(measure['invalid_repair_chord']), -min(margins))


def negative_margin(margin):
    return -margin if margin is not None else float('-inf')


def held_out(group):
    digest = sha256(f'missing-scratch-v4-difficulty-v1:{group}'.encode()).digest()
    return int.from_bytes(digest[:4], 'big') % 3 == 0


def assign(cases, measurements):
    samples = defaultdict(list)
    pairs = defaultdict(list)
    case_features = {}
    for case in cases:
        key, values = features(case, measurements[case['id']])
        case_features[case['id']] = key, values
        pairs[case['pair']].append(case)
        if not held_out(case['layout_group']):
            samples[key].append(values)
    distributions = {key: [sorted(column) for column in zip(*rows)] for key, rows in samples.items()}

    def rank(case):
        key, values = case_features[case['id']]
        ranks = [(bisect_left(reference, value) + bisect_right(reference, value)) / (2 * len(reference))
                 for reference, value in zip(distributions[key], values, strict=True)]
        return sum(ranks) / len(ranks)

    ranks = {}
    development = defaultdict(list)
    for pair, members in pairs.items():
        if len(members) != 2 or len({case['layout_group'] for case in members}) != 1:
            raise ValueError(f'Pair {pair} does not belong to one layout group')
        ranks[pair] = sum(map(rank, members)) / 2
        if not held_out(members[0]['layout_group']):
            development[members[0]['type']].append(ranks[pair])
    cuts = {}
    for task, values in development.items():
        values.sort()
        cuts[task] = [values[len(values) // 3], values[2 * len(values) // 3]]
    assignments = [dict(case, difficulty=('easy', 'medium', 'hard')[
        bisect_right(cuts[case['type']], ranks[case['pair']])]) for case in cases]
    return assignments, cuts


def report(dataset, geometry, vision, text):
    raw = dataset.read_bytes()
    digest = sha256(raw).hexdigest()
    cases = json.loads(raw)['cases']
    if geometry['dataset'] != digest:
        raise ValueError('Difficulty measurements belong to a different manifest')
    candidate, cuts = assign(cases, geometry['cases'])
    indices = [index for index, case in enumerate(cases) if held_out(case['layout_group'])]
    logs = {}
    for mode, path in [('vision', vision), ('question-only', text)]:
        _, rows = read_checkpoint(path, dict(dataset=digest, provider='gemini',
                                  model='gemini-3.1-flash-lite', mode=mode), cases)
        if len(rows) != len(cases):
            raise ValueError(f'Expected a complete checkpoint for {mode}')
        logs[mode] = [rows[index] for index in indices]
    results = {}
    for label, source in [('frozen', cases), ('candidate', candidate)]:
        scenes = [source[index] for index in indices]
        group_counts = {
            f'{task}/{tier}': len({case['layout_group'] for case in scenes
                                   if case['type'] == task and case['difficulty'] == tier})
            for task in ('visibility', 'blocker', 'repair') for tier in ('easy', 'medium', 'hard')
        }
        contrasts = tier_comparison(scenes, logs['vision'], logs['question-only'])
        for task, entry in contrasts.items():
            entry['contrasts'] = {
                name: values for name, values in entry['contrasts'].items()
                if all(group_counts[f'{task}/{tier}'] >= 2
                       for tier in name.split('/')[0].split('-minus-'))
            }
        results[label] = dict(group_counts=group_counts, contrasts=contrasts,
                              scores={mode: metrics(scenes, rows) for mode, rows in logs.items()})
    return dict(dataset=digest, design='V4-DIFFICULTY-DESIGN.md', model='gemini-3.1-flash-lite',
                held_out_scenes=[cases[index]['id'] for index in indices],
                tiers={candidate[index]['id']: candidate[index]['difficulty'] for index in indices},
                development_cut_points=cuts, results=results)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--dataset', type=Path, default=Path('datasets/v4/cases.json'))
    parser.add_argument('--geometry', type=Path, default=Path('site/difficulty-v4.json'))
    parser.add_argument('--checkpoints', type=Path, default=Path('runs/official-v4'))
    args = parser.parse_args()
    result = report(args.dataset, json.loads(args.geometry.read_text()),
                    args.checkpoints/'gemini-vision.jsonl', args.checkpoints/'gemini-question-only.jsonl')
    print(json.dumps(result, indent=2))


if __name__ == '__main__':
    main()
