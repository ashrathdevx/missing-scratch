"""Export original frozen model replies without private run metadata."""
import argparse
from hashlib import sha256
import json
from pathlib import Path

from .evaluate import metrics, selected_option
from .evidence_report import reply_counts
from .model_matrix import read_checkpoint


def summarize(cases, rows):
    return dict(scores=metrics(cases, rows), categories=reply_counts(cases, rows),
                choices={case['id']: selected_option(case, row)
                         for case, row in zip(cases, rows, strict=True)})


def export(dataset, checkpoints, mode="question-only"):
    raw = dataset.read_bytes()
    cases = json.loads(raw)['cases']
    digest = sha256(raw).hexdigest()
    runs = []
    for path in checkpoints:
        source = path.read_bytes()
        header = json.loads(source.splitlines()[0])
        identity = dict(provider=header['provider'], model=header['model'], mode=mode)
        header, rows = read_checkpoint(path, dict(dataset=digest, **identity), cases)
        if len(rows) != len(cases) or path.read_bytes() != source:
            raise ValueError(f'{path}: expected an unchanged complete checkpoint in the selected mode')
        method = {key: header[key] for key in ('cli_version', 'tool_policy') if key in header}
        runs.append(dict(**identity, **method, source_sha256=sha256(source).hexdigest(),
                         **summarize(cases, rows),
                         replies=[dict(id=row['id'], response=row['response']) for row in rows]))
    if len({(run['provider'], run['model']) for run in runs}) != len(runs):
        raise ValueError('Duplicate model and provider')
    return dict(dataset=digest, runs=runs)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--dataset', default=Path('datasets/v4/cases.json'), type=Path)
    parser.add_argument('--mode', choices=('question-only', 'vision'), default='question-only')
    parser.add_argument('checkpoints', nargs='+', type=Path)
    args = parser.parse_args()
    print(json.dumps(export(args.dataset, args.checkpoints, args.mode), indent=2))


if __name__ == '__main__':
    main()
