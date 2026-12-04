"""Diagnose frozen V4 replies while preserving the original scoring rule."""
import argparse
from collections import Counter
from hashlib import sha256
import json
from pathlib import Path
import re

from .evaluate import metrics, selected_option
from .model_matrix import read_checkpoint

VISUAL_REQUEST = re.compile(
    r'\b(?:upload|share|attach|send|provide|describe|show|paste|include|give)\b.{0,120}'
    r'\b(?:images?|diagrams?|scenes?|pictures?|layouts?|setups?|photos?|visuals?|arrangements?|'
    r'positions?|coordinates?|dimensions?|geometry|configurations?|illustrations?|drawings?)\b',
    re.IGNORECASE | re.DOTALL,
)


def category(case, row):
    choice = selected_option(case, row)
    if choice is not None:
        return 'correct' if choice == case['answer'] else 'wrong_valid'
    response = row['response'].strip()
    if not response:
        return 'blank'
    if VISUAL_REQUEST.search(response):
        return 'visual_context_request'
    return 'invalid_format'


def audit(dataset, logs, events=()):
    raw = dataset.read_bytes()
    cases = json.loads(raw)['cases']
    digest = sha256(raw).hexdigest()
    runs = []
    for path in logs:
        source = path.read_bytes()
        header = json.loads(source.splitlines()[0])
        identity = {key: header[key] for key in ('provider', 'model', 'mode')}
        _, rows = read_checkpoint(path, dict(dataset=digest, **identity), cases)
        if len(rows) != len(cases):
            raise ValueError(f'{path}: incomplete frozen run')
        scores = metrics(cases, rows)
        classified = [(case['id'], category(case, row)) for case, row in zip(cases, rows, strict=True)]
        runs.append(dict(**identity, source_sha256=sha256(source).hexdigest(),
                         categories=dict(Counter(label for _, label in classified)),
                         visual_context_requests=[case_id for case_id, label in classified
                                                  if label == 'visual_context_request'],
                         scenes=scores['overall'], pairs=scores['both_pair_members']))
    identities = {(run['provider'], run['model'], run['mode']) for run in runs}
    transport = Counter()
    case_ids = {case['id'] for case in cases}
    for path in events:
        for line in path.read_text().splitlines():
            row = json.loads(line)
            identity = (row['provider'], row['model'], row['mode'])
            if row['dataset'] != digest or identity not in identities or row['id'] not in case_ids:
                raise ValueError(f'{path}: event does not match a published benchmark run')
            transport[(*identity, 'retry' if 'reason' in row else 'stopped')] += 1
    events = [dict(provider=provider, model=model, mode=mode, kind=kind, count=count)
              for (provider, model, mode, kind), count in sorted(transport.items())]
    return dict(dataset=digest, runs=runs, recorded_transport_events=events)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--dataset', type=Path, default=Path('datasets/v4/cases.json'))
    parser.add_argument('logs', type=Path, nargs='+')
    parser.add_argument('--events', type=Path, action='append', default=[])
    args = parser.parse_args()
    print(json.dumps(audit(args.dataset, args.logs, args.events), indent=2))


if __name__ == '__main__':
    main()
