"""Check a teammate's V4 rebuild record against the documented reference."""
import argparse
from datetime import datetime
import json
from pathlib import Path


def verify_record(candidate, reference):
    if candidate == reference or candidate.get('recorded_at') == reference.get('recorded_at'):
        raise ValueError('Provide a new rebuild record')
    expected = {name: reference[name] for name in (
        'revision', 'platform', 'manifest_sha256', 'images_byte_identical', 'build_cache'
    )}
    expected.update(status='pass', reference_manifest_sha256=reference['manifest_sha256'])
    for field, value in expected.items():
        if candidate.get(field) != value:
            raise ValueError(f'Rebuild record does not match the reference field {field}')
    stamp = datetime.fromisoformat(candidate.get('recorded_at', ''))
    if stamp.utcoffset() is None:
        raise ValueError('Rebuild timestamp requires a timezone')
    tools = candidate.get('tools', {})
    required = ('python', 'git', 'docker_client', 'docker_server', 'buildx')
    if any(not isinstance(tools.get(name), str) or not tools[name].strip() for name in required):
        raise ValueError('Rebuild record is missing tool versions')
    command = candidate.get('command', '')
    if not {'scratch.reproduce', '--revision', '--platform'} <= set(command.split()):
        raise ValueError('Rebuild record is missing the pinned reproduction command')


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('record', type=Path)
    parser.add_argument('--reference', type=Path, default=Path('site/reproduction-operator.json'))
    args = parser.parse_args()
    try:
        verify_record(json.loads(args.record.read_text()), json.loads(args.reference.read_text()))
    except (OSError, ValueError) as error:
        parser.error(str(error))
    print('Record matches V4. Confirm operator attribution separately before publishing.')


if __name__ == '__main__':
    main()
