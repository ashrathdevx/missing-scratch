"""Publish progress and score only complete modes from an explicit matrix plan."""
import argparse
from datetime import datetime, timezone
from hashlib import sha256
import json
import re
from pathlib import Path
from tempfile import NamedTemporaryFile

from .evaluate import PROVIDER_KEYS
from .model_matrix import read_checkpoint
from .publish_reports import report


def snapshot(dataset, checkpoints, plan):
    raw = dataset.read_bytes()
    cases = json.loads(raw)['cases']
    digest = sha256(raw).hexdigest()
    if plan['dataset'] != digest:
        raise ValueError('Matrix plan belongs to another dataset')
    expected = {(run['provider'], run['model'], run['mode']) for run in plan['runs']}
    models = {(run['provider'], run['model']) for run in plan['runs']}
    if (not cases or len(models) != 3 or len(plan['runs']) != 6
            or not all(provider in PROVIDER_KEYS and model for provider, model in models)
            or expected != {
                (provider, model, mode) for provider, model in models for mode in ('vision', 'question-only')
            }):
        raise ValueError('Expected both modes for each of three distinct models')
    progress, complete = [], []
    for run in plan['runs']:
        identity = {key: run[key] for key in ('provider', 'model', 'mode')}
        folder = run.get('checkpoint_folder')
        if folder is not None and not re.fullmatch(r'[A-Za-z0-9][A-Za-z0-9_.-]*', folder):
            raise ValueError('Checkpoint folder must be a single directory name')
        path = checkpoints / (folder or '') / f"{run['provider']}-{run['mode']}.jsonl"
        _, rows = read_checkpoint(path, dict(dataset=digest, **identity), cases)
        progress.append(dict(**identity, **({'checkpoint_folder': folder} if folder else {}), received=len(rows), target=len(cases),
                             with_input_hashes=sum('prompt_sha256' in row and 'image_sha256' in row
                                                   for row in rows)))
        if len(rows) == len(cases):
            complete.append(path)
    return (dict(dataset=digest, recorded_at=datetime.now(timezone.utc).isoformat(), runs=progress),
            report(dataset, complete))


def write_json(path, data):
    with NamedTemporaryFile(mode='w', dir=path.parent, delete=False) as output:
        temporary = Path(output.name)
        json.dump(data, output, indent=2)
        output.write('\n')
    temporary.replace(path)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--dataset', type=Path, default=Path('datasets/v4/cases.json'))
    parser.add_argument('--checkpoints', type=Path, default=Path('runs/official-v4'))
    parser.add_argument('--site', type=Path, default=Path('site'))
    args = parser.parse_args()
    progress_path = args.site / 'model-progress.json'
    progress, results = snapshot(args.dataset, args.checkpoints, json.loads(progress_path.read_bytes()))
    write_json(args.site / 'model-reports.json', results)
    write_json(progress_path, progress)
    total = sum(run['received'] for run in progress['runs'])
    modes = sum(len(system['modes']) for system in results['reports'])
    print(f'{total} replies; {modes}/6 complete modes')


if __name__ == '__main__':
    main()
