"""Publish aggregate scores for complete runs on exactly the served manifest."""
import argparse
from collections import defaultdict
from random import Random
import hashlib
import json
from pathlib import Path

from .evaluate import PROVIDER_KEYS, input_hashes_match, metrics, selected_option


FAILURES = {
    'False coverage': 'An inspector could assume a hidden target was checked.',
    'Missed coverage': 'An inspector could repeat a check that the camera can already perform.',
    'Wrong obstruction': 'An inspector could move the wrong obstacle.',
    'Wrong repair': 'A proposed adjustment could leave the target hidden.',
    'Invalid option': 'The response cannot be mapped to a benchmark choice.',
}


def failure_breakdown(cases, rows):
    counts = defaultdict(lambda: {'count': 0, 'examples': []})
    for case, row in zip(cases, rows, strict=True):
        prediction = selected_option(case, row)
        if prediction == case['answer']:
            continue
        if prediction is None:
            label = 'Invalid option'
        elif case['type'] == 'visibility':
            label = 'False coverage' if prediction == 'Visible' else 'Missed coverage'
        else:
            label = 'Wrong obstruction' if case['type'] == 'blocker' else 'Wrong repair'
        group = counts[label]
        group['count'] += 1
        if len(group['examples']) < 3:
            group['examples'].append(dict(case=case['id'], expected=case['answer'], predicted=prediction))
    return [dict(label=label, consequence=FAILURES[label], **counts[label])
            for label in FAILURES if label in counts]


def paired_findings(cases, rows):
    groups = defaultdict(list)
    for case, row in zip(cases, rows, strict=True):
        groups[case['pair']].append(dict(case=case['id'], task=case['type'],
                                        expected=case['answer'], predicted=selected_option(case, row),
                                        reply=row['response']))
    total = exactly_one_correct = repeated_answer = 0
    example = None
    best_rank = 0
    for pair_id, members in groups.items():
        if len(members) != 2 or members[0]['expected'] == members[1]['expected']:
            continue
        total += 1
        exactly_one_correct += sum(member['expected'] == member['predicted'] for member in members) == 1
        if members[0]['predicted'] is None or members[0]['predicted'] != members[1]['predicted']:
            continue
        repeated_answer += 1
        task = members[0]['task']
        failure = {
            'visibility': 'False coverage' if members[0]['predicted'] == 'Visible' else 'Missed coverage',
            'blocker': 'Wrong obstruction',
            'repair': 'Wrong repair',
        }[task]
        rank = 2 if failure == 'False coverage' else 1
        if rank > best_rank:
            example = dict(pair=pair_id, cases=members, failure=failure, consequence=FAILURES[failure])
            best_rank = rank
    return dict(answer_flips=total, exactly_one_correct=exactly_one_correct,
                repeated_answer=repeated_answer, example=example)


def matched_uncertainty(cases, vision, baseline):
    """Bootstrap whole layout groups. Report image minus text, using paired inputs."""
    groups = defaultdict(list)
    for case, image, text in zip(cases, vision, baseline, strict=True):
        groups[case.get('layout_group', case['pair'])].append((
            case['pair'], selected_option(case,image) == case['answer'],
            selected_option(case,text) == case['answer']))
    units = []
    for rows in groups.values():
        pairs = defaultdict(list)
        for pair, image, text in rows:
            pairs[pair].append((image,text))
        complete = [members for members in pairs.values() if len(members) == 2]
        units.append((sum(image - text for _, image, text in rows), len(rows),
                      sum(all(image for image, _ in members) - all(text for _, text in members)
                          for members in complete), len(complete)))

    def difference(sample):
        scenes, scene_count, pairs, pair_count = map(sum, zip(*sample))
        return scenes / scene_count, pairs / pair_count

    observed = difference(units)
    rng = Random(42)
    draws = [difference(rng.choices(units,k=len(units))) for _ in range(2000)]
    def interval(index):
        ordered = sorted(draw[index] for draw in draws)
        return dict(difference=observed[index], low=ordered[49], high=ordered[1949])
    return dict(unit='layout group', groups=len(units), samples=len(draws),
                scenes=interval(0), strict_pairs=interval(1))


def tier_comparison(cases, vision, baseline):
    """Compare tiers within a task using common cluster draws for both modes."""
    tasks = defaultdict(lambda: defaultdict(list))
    for case, image, text in zip(cases, vision, baseline, strict=True):
        tasks[case['type']][case['layout_group']].append((case, image, text))
    result = {}
    levels = ('easy', 'medium', 'hard')
    for task, groups in tasks.items():
        units = []
        for rows in groups.values():
            unit = []
            for tier in levels:
                selected = [(c, i, t) for c, i, t in rows if c['difficulty'] == tier]
                tier_cases = [c for c, _, _ in selected]
                mode_counts = []
                for index in (1, 2):
                    scores = metrics(tier_cases, [row[index] for row in selected])
                    mode_counts.append((scores.get('overall', {}).get('correct', 0), scores['both_pair_members']['correct']))
                unit.extend((len(selected), scores['both_pair_members']['total'], *mode_counts[0], *mode_counts[1]))
            units.append(unit)

        def contrasts(sample):
            totals = list(map(sum, zip(*sample)))
            rates = {}
            for index, tier in enumerate(levels):
                n, p, iv, ip, tv, tp = totals[index*6:index*6+6]
                if n and p:
                    rates[tier] = (iv/n, ip/p, tv/n, tp/p)
            output = {}
            for tier, (iv, ip, tv, tp) in rates.items():
                output[f'{tier}/image-minus-text'] = (iv-tv, ip-tp)
            for low, high in zip(levels, levels[1:]):
                if low in rates and high in rates:
                    differences = [a-b for a, b in zip(rates[high], rates[low])]
                    output[f'{high}-minus-{low}/vision'] = differences[:2]
                    output[f'{high}-minus-{low}/question-only'] = differences[2:]
            if 'easy' in rates and 'hard' in rates:
                iv, ip, tv, tp = [a-b for a, b in zip(rates['hard'], rates['easy'])]
                output['hard-minus-easy/image-advantage'] = (iv-tv, ip-tp)
            return output

        rng = Random(42)
        observed = contrasts(units)
        draws = defaultdict(list)
        for _ in range(2000):
            for name, value in contrasts(rng.choices(units, k=len(units))).items():
                draws[name].append(value)

        def interval(name, index):
            values = sorted(draw[index] for draw in draws[name])
            return dict(difference=observed[name][index], low=values[int(len(values)*.025)],
                        high=values[int(len(values)*.975)])

        result[task] = dict(groups=len(units), contrasts={
            name: dict(draws=len(draws[name]), scenes=interval(name, 0), strict_pairs=interval(name, 1))
            for name in observed if len(units) >= 2 and len(draws[name]) >= 1900
        })
    return result


def task_examples(cases, rows):
    examples = defaultdict(dict)
    for case, row in zip(cases, rows, strict=True):
        predicted = selected_option(case, row)
        outcome = 'correct' if predicted == case['answer'] else 'incorrect'
        examples[case['type']].setdefault(outcome, dict(case=case['id'], image=case['image'],
            difficulty=case['difficulty'], expected=case['answer'], predicted=predicted, reply=row['response']))
    return dict(examples)


def report(dataset, logs):
    data = dataset.read_bytes()
    digest = hashlib.sha256(data).hexdigest()
    cases = json.loads(data)['cases']
    expected = [case['id'] for case in cases]
    models = defaultdict(dict)
    replies = defaultdict(dict)
    for path in logs:
        source = path.read_bytes()
        meta, *rows = map(json.loads, source.splitlines())
        provider, name, mode = (meta.get(key) for key in ('provider', 'model', 'mode'))
        if (meta.get('dataset') != digest or provider not in PROVIDER_KEYS
                or not isinstance(name, str) or not name or mode not in {'vision', 'question-only'}
                or [row.get('id') for row in rows] != expected
                or any('error' in row or not isinstance(row.get('response'), str)
                       or not input_hashes_match(case, mode, row)
                       for case, row in zip(cases, rows))):
            raise ValueError(f'{path}: expected a complete, error-free model log for this dataset')
        key = (provider, name)
        if mode in models[key]:
            raise ValueError(f'{path}: duplicate mode for {name}')
        replies[key][mode] = rows
        models[key][mode] = dict(scores=metrics(cases, rows), failures=failure_breakdown(cases, rows),
                                 pairs=paired_findings(cases, rows), examples=task_examples(cases, rows),
                                 choices={case['id']: selected_option(case, row)
                                          for case, row in zip(cases, rows, strict=True)},
                                 source_sha256=hashlib.sha256(source).hexdigest(),
                                 recorded_at=meta.get('recorded_at'))
    reports = []
    for key, modes in sorted(models.items()):
        provider, model = key
        item = dict(provider=provider, model=model, modes=modes)
        if {'vision','question-only'} <= modes.keys():
            item['matched_comparison'] = matched_uncertainty(
                cases, replies[key]['vision'], replies[key]['question-only'])
            item['tier_comparison'] = tier_comparison(
                cases, replies[key]['vision'], replies[key]['question-only'])
        reports.append(item)
    return dict(dataset=digest, reports=reports)


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('--dataset', type=Path, default=Path('dist/cases.json'))
    parser.add_argument('--out', type=Path, required=True)
    parser.add_argument('logs', nargs='+', type=Path)
    args = parser.parse_args()
    payload = report(args.dataset, args.logs)
    temporary = args.out.with_suffix('.tmp')
    temporary.write_text(json.dumps(payload, indent=2) + '\n')
    temporary.replace(args.out)


if __name__ == '__main__':
    main()
