"""Compare recorded model modes on the same complete pairs from a V4 checkpoint."""
import argparse
from collections import Counter
from hashlib import sha256
import json
from pathlib import Path

from .evaluate import metrics, selected_option
from .evidence_report import baseline, reply_counts, visibility_summary
from .model_matrix import read_checkpoint
from .publish_reports import matched_uncertainty


def compare(dataset, paths):
    raw = dataset.read_bytes()
    digest = sha256(raw).hexdigest()
    cases = json.loads(raw)['cases']
    expected_modes = {'vision', 'question-only'}
    runs = {}
    provenance = {}
    for path in paths:
        source = path.read_bytes()
        meta = json.loads(source.splitlines()[0])
        identity = {key: meta[key] for key in ('provider', 'model', 'mode')}
        model = (identity['provider'], identity['model'])
        mode = identity['mode']
        if mode not in expected_modes or mode in runs.get(model, {}):
            raise ValueError(f'{path}: unexpected or duplicate mode')
        _, rows = read_checkpoint(path, dict(dataset=digest, **identity), cases)
        if path.read_bytes() != source:
            raise ValueError(f'{path}: checkpoint changed during export')
        runs.setdefault(model, {})[mode] = rows
        provenance[model, mode] = sha256(source).hexdigest()
    if len(runs) < 2 or any(set(modes) != expected_modes for modes in runs.values()):
        raise ValueError('Expected both modes for each of at least two models')

    shared_count = min(len(rows) for modes in runs.values() for rows in modes.values())
    prefix = cases[:shared_count]
    pair_sizes = Counter(case['pair'] for case in prefix)
    indices = [index for index, case in enumerate(prefix) if pair_sizes[case['pair']] == 2]
    if not indices:
        raise ValueError('No complete pairs shared by every mode')
    cohort = [cases[index] for index in indices]
    showcase_ids = {'0001-0', '0001-1'}
    reports = []
    for (provider, model), modes in runs.items():
        image = [modes['vision'][index] for index in indices]
        question = [modes['question-only'][index] for index in indices]
        transitions = Counter()
        for case, first, second in zip(cohort, question, image, strict=True):
            before = selected_option(case, first) == case['answer']
            after = selected_option(case, second) == case['answer']
            transitions['both_correct' if before and after else
                        'question_only_correct' if before else
                        'vision_only_correct' if after else 'neither_correct'] += 1
        conditions = {}
        for mode, rows in [('vision', image), ('question-only', question)]:
            conditions[mode] = dict(
                checkpoint_sha256=provenance[(provider, model), mode],
                received=len(modes[mode]), scores=metrics(cohort, rows),
                categories=reply_counts(cohort, rows),
                visibility=visibility_summary(cohort, rows),
                showcase={case['id']: row['response']
                          for case, row in zip(cohort, rows, strict=True)
                          if case['id'] in showcase_ids},
                choices={case['id']: selected_option(case, row)
                         for case, row in zip(cohort, rows, strict=True)},
            )
        reports.append(dict(provider=provider, model=model, modes=conditions,
                            transitions=dict(transitions),
                            matched_comparison=matched_uncertainty(cohort, image, question)))
    return dict(dataset=digest, selection='Ordered prefix shared by every mode, complete pairs only',
                candidate_scenes=shared_count, case_ids=[case['id'] for case in cohort],
                excluded_unpaired=[case['id'] for case in prefix if pair_sizes[case['pair']] != 2],
                total_dataset_scenes=len(cases), random_choice=baseline(cohort), reports=reports)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--dataset', type=Path, default=Path('datasets/v4/cases.json'))
    parser.add_argument('logs', nargs='+', type=Path)
    args = parser.parse_args()
    print(json.dumps(compare(args.dataset, args.logs), indent=2))


if __name__ == '__main__':
    main()
