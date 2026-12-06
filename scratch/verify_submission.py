"""Verify the frozen dataset and re-score all published results offline."""
import argparse
import json
from pathlib import Path
import subprocess
import sys
from tempfile import TemporaryDirectory

from .verify_public_evidence import verify as verify_evidence
from .verify_release import verify as verify_release


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--dataset', type=Path, default=Path('datasets/v4'))
    parser.add_argument('--site', type=Path, default=Path('site'))
    parser.add_argument('--rebuild', action='store_true',
                        help='regenerate V4 from the pinned source with Docker before verification')
    parser.add_argument('--revision', help='source commit for --rebuild; defaults to the recorded V4 revision')
    parser.add_argument('--platform', default='linux/arm64')
    args = parser.parse_args()
    dataset = args.dataset.resolve()
    site = args.site.resolve()
    reproduction_record = site / 'reproduction.json'

    if args.rebuild:
        pinned = json.loads(reproduction_record.read_text())
        revision = args.revision or pinned['revision']
        with TemporaryDirectory(prefix='missing-scratch-verification-') as directory:
            rebuilt_record = Path(directory) / 'rebuild.json'
            subprocess.run([
                sys.executable, '-m', 'scratch.reproduce', str(dataset),
                '--revision', revision, '--platform', args.platform,
                '--record', str(rebuilt_record),
            ], check=True)
            frozen = verify_release(dataset, rebuilt_record)
            evidence = verify_evidence(dataset / 'cases.json', site)
    else:
        frozen = verify_release(dataset, reproduction_record)
        evidence = verify_evidence(dataset / 'cases.json', site)

    print(json.dumps({
        'status': 'pass',
        'dataset': frozen,
        'published_evidence': evidence,
        'rebuild_performed': args.rebuild,
        'model_api_calls': 0,
    }, indent=2))


if __name__ == '__main__':
    main()
