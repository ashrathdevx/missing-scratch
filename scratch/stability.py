"""Predeclare a matched-pair sample, run repeats, and compare complete trials."""
import argparse
from collections import defaultdict
from datetime import datetime, timezone
from hashlib import sha256
import json
from pathlib import Path
from random import Random
from time import sleep

from .evidence_report import visibility_summary
from .evaluate import PROVIDER_KEYS, input_hashes, metrics, selected_option
from .model_matrix import read_checkpoint, send


def plan(data):
    groups = defaultdict(dict)
    for case in json.loads(data)['cases']:
        groups[case['type'], case['difficulty']].setdefault(case['pair'], []).append(case['id'])
    selected = []
    for stratum, pairs in sorted(groups.items()):
        complete = [pair for pair, members in pairs.items() if len(members) == 2]
        pair = min(complete, key=lambda value: sha256(f'v4-stability-2026:{value}'.encode()).digest())
        selected.append(dict(task=stratum[0], difficulty=stratum[1], ids=pairs[pair]))
    return dict(dataset=sha256(data).hexdigest(), trials=3, sampling='provider defaults',
                design='One complete pair per task and tier, selected by a fixed hash of pair ID',
                strata=selected)


def run(dataset, design, directory, provider, model, interval):
    raw = dataset.read_bytes()
    digest = sha256(raw).hexdigest()
    if design != plan(raw):
        raise ValueError('Stability plan differs from the frozen V4 design')
    wanted = {case_id for group in design['strata'] for case_id in group['ids']}
    cases = [case for case in json.loads(raw)['cases'] if case['id'] in wanted]
    for attempt in range(1, design['trials'] + 1):
        for mode in ('vision', 'question-only'):
            path = directory/f'{provider}-{mode}-{attempt}.jsonl'
            identity = dict(dataset=digest, provider=provider, model=model, mode=mode, attempt=attempt,
                            sampling=design['sampling'])
            meta, rows = read_checkpoint(path, identity, cases)
            with path.open('a' if meta else 'x') as log:
                if not meta:
                    print(json.dumps(identity), file=log, flush=True)
                for index, case in enumerate(cases[len(rows):], start=len(rows)):
                    if index or attempt > 1 or mode == 'question-only':
                        sleep(interval)
                    try:
                        response = send(provider, model, case, dataset.parent, mode)
                    except RuntimeError as error:
                        with (directory/'errors.jsonl').open('a') as errors:
                            print(json.dumps(dict(identity, case=case['id'], error=str(error))), file=errors)
                        print(provider, mode, attempt, index, str(error), flush=True)
                        return
                    print(json.dumps(dict(id=case['id'], response=response,
                                          at=datetime.now(timezone.utc).isoformat(), **input_hashes(case, mode))),
                          file=log, flush=True)
            print(provider, mode, attempt, f'{len(cases)}/{len(cases)}', flush=True)


def summarize(dataset, design, directory):
    raw = dataset.read_bytes()
    digest = sha256(raw).hexdigest()
    if design != plan(raw):
        raise ValueError('Stability plan differs from the frozen V4 design')
    wanted = {case_id for group in design['strata'] for case_id in group['ids']}
    cases = [case for case in json.loads(raw)['cases'] if case['id'] in wanted]
    groups = defaultdict(list)
    checkpoints = []
    seen = set()
    for path in sorted(directory.glob('*.jsonl')):
        if path.name == 'errors.jsonl':
            continue
        meta = json.loads(path.read_text().splitlines()[0])
        identity = tuple(meta[key] for key in ('provider', 'model', 'mode', 'attempt'))
        provider, model, mode, attempt = identity
        if (provider not in PROVIDER_KEYS or not isinstance(model, str) or not model
                or mode not in {'vision', 'question-only'} or type(attempt) is not int
                or not 1 <= attempt <= design['trials'] or identity in seen):
            raise ValueError(f'{path}: invalid or duplicate stability-run identity')
        seen.add(identity)
        _, rows = read_checkpoint(path, {**meta, 'dataset': digest, 'sampling': design['sampling']}, cases)
        checkpoints.append(dict(**meta, received=len(rows), planned=len(cases)))
        if len(rows) == len(cases):
            groups[meta['provider'], meta['model'], meta['mode']].append((meta['attempt'], rows))
    reports = []
    for (provider, model, mode), trials in sorted(groups.items()):
        correctness = [[selected_option(case,row) == case['answer'] for case,row in zip(cases,rows)]
                       for _, rows in trials]
        answers = [[selected_option(case,row) for case,row in zip(cases,rows)] for _,rows in trials]
        observations = defaultdict(list)
        for case, choices, hits in zip(cases, zip(*answers), zip(*correctness)):
            observations[case['layout_group']].append((
                len(set(choices)) == 1 and None not in choices, len(set(hits)) > 1))
        units = list(observations.values())
        rng = Random(42)
        draws = []
        if len(trials) > 1:
            for _ in range(2000):
                sample = [row for group in rng.choices(units, k=len(units)) for row in group]
                draws.append(sum(agree for agree, _ in sample)/len(sample))
        blocked = [index for index, case in enumerate(cases)
                   if case['type'] == 'visibility' and case['answer'] == 'Blocked']
        false_visible = [[row[index] == 'Visible' for row in answers] for index in blocked]
        reports.append(dict(provider=provider, model=model, mode=mode,
                            trials=[dict(attempt=attempt, scores=metrics(cases, rows),
                                         visibility=visibility_summary(cases, rows),
                                         choices={case['id']: choice for case, choice in zip(cases, normalized, strict=True)})
                                    for (attempt, rows), normalized in zip(trials, answers, strict=True)],
                            agreement=sum(agree for rows in units for agree,_ in rows) if draws else None,
                            correctness_flips=sum(flip for rows in units for _,flip in rows) if draws else None,
                            blocked_visibility=dict(cases=len(blocked),
                                                    ever_false_visible=sum(map(any, false_visible)),
                                                    always_false_visible=sum(map(all, false_visible)),
                                                    always_false_visible_cases=[cases[index]['id']
                                                        for index, outcomes in zip(blocked, false_visible, strict=True)
                                                        if all(outcomes)]),
                            agreement_ci95=[sorted(draws)[index] for index in (49,1949)] if draws else None,
                            layout_groups=len(units)))
    return dict(dataset=digest, plan=design, unique_scenes=len(cases), checkpoints=checkpoints, reports=reports)


def main():
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument('action', choices=('plan', 'run', 'report'))
    p.add_argument('--dataset', type=Path, default=Path('datasets/v4/cases.json'))
    p.add_argument('--plan', type=Path, default=Path('evidence/V4-STABILITY-PLAN.json'))
    p.add_argument('--out', type=Path, default=Path('runs/v4-stability'))
    p.add_argument('--provider', default='gemini')
    p.add_argument('--model', default='gemini-3.1-flash-lite')
    p.add_argument('--interval', type=float, default=7)
    args = p.parse_args()
    if args.action == 'plan':
        print(json.dumps(plan(args.dataset.read_bytes()), indent=2))
    elif args.action == 'run':
        args.out.mkdir(parents=True, exist_ok=True)
        run(args.dataset, json.loads(args.plan.read_text()), args.out, args.provider, args.model, args.interval)
    else:
        print(json.dumps(summarize(args.dataset, json.loads(args.plan.read_text()), args.out), indent=2))


if __name__ == '__main__':
    main()
