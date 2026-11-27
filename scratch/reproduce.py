"""Build a committed snapshot and verify its dataset against a frozen release."""
import argparse
from datetime import datetime, timezone
import hashlib
import io
import json
import platform
import shlex
import sys
from pathlib import Path
import subprocess
import tarfile
from tempfile import TemporaryDirectory
from uuid import uuid4


def verify_dataset(reference, reproduced):
    manifest = (reference / 'cases.json').read_bytes()
    if manifest != (reproduced / 'cases.json').read_bytes():
        raise ValueError('Rebuilt manifest differs from the frozen release')
    cases = json.loads(manifest)['cases']
    for case in cases:
        image = case['image']
        rebuilt = (reproduced / image).read_bytes()
        if (hashlib.sha256(rebuilt).hexdigest() != case['image_sha256']
                or rebuilt != (reference / image).read_bytes()):
            raise ValueError(f'Image differs from the frozen release: {image}')
    return dict(manifest_sha256=hashlib.sha256(manifest).hexdigest(),
                images_byte_identical=len({case['image'] for case in cases}))


def reproduce(args, revision):
    archive = subprocess.check_output(['git', 'archive', revision])
    with TemporaryDirectory(prefix='missing-scratch-reproduction-') as directory:
        root = Path(directory)
        source = root / 'source'
        with tarfile.open(fileobj=io.BytesIO(archive)) as snapshot:
            snapshot.extractall(source, filter='data')
        image_tag = 'missing-scratch:reproduction-' + uuid4().hex
        # The runtime image overlays frozen inputs. Verify the generator stage itself.
        subprocess.run(['docker', 'build', '--no-cache', '--target', 'generator',
                        '--platform', args.platform,
                        '-t', image_tag, str(source)], check=True, stdout=sys.stderr)
        try:
            container = subprocess.check_output(['docker', 'create', image_tag], text=True).strip()
            try:
                reproduced = root / 'rebuilt'
                subprocess.run(['docker', 'cp', f'{container}:/app/dist', str(reproduced)],
                               check=True, stdout=sys.stderr)
                return verify_dataset(args.reference, reproduced)
            finally:
                subprocess.run(['docker', 'rm', container], check=True, capture_output=True)
        finally:
            subprocess.run(['docker', 'image', 'rm', image_tag], check=True, capture_output=True)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('reference', type=Path, help='Directory containing frozen cases.json and images')
    parser.add_argument('--revision', default='HEAD')
    parser.add_argument('--platform', default='linux/arm64')
    parser.add_argument('--record', type=Path, help='Write the JSON result here')
    args = parser.parse_args()
    record = dict(recorded_at=datetime.now(timezone.utc).isoformat(), platform=args.platform,
                  host=dict(system=platform.system(), release=platform.release(), machine=platform.machine()),
                  build_cache=False, command=shlex.join([Path(sys.executable).name, '-m', 'scratch.reproduce', *sys.argv[1:]]),
                  tools=dict(python=platform.python_version()))
    try:
        revision = subprocess.check_output(['git', 'rev-parse', '--verify', args.revision + '^{commit}'],
                                           text=True).strip()
        record['revision'] = revision
        record['reference_manifest_sha256'] = hashlib.sha256((args.reference / 'cases.json').read_bytes()).hexdigest()
        record['tools']['git'] = subprocess.check_output(['git', '--version'], text=True).strip()
        docker = subprocess.run(['docker', 'version', '--format', '{{json .}}'], capture_output=True, text=True)
        version = json.loads(docker.stdout) if docker.stdout else {}
        for component in ('Client', 'Server'):
            record['tools']['docker_' + component.lower()] = (version.get(component) or {}).get('Version')
        if docker.returncode:
            raise ValueError(docker.stderr.strip() or 'Docker daemon is unavailable')
        record['tools']['buildx'] = subprocess.check_output(['docker', 'buildx', 'version'], text=True).strip()
        record.update(reproduce(args, revision), status='pass')
    except (OSError, ValueError, subprocess.CalledProcessError) as error:
        record.update(status='fail', error=str(error))
    payload = json.dumps(record, indent=2) + '\n'
    if args.record:
        args.record.write_text(payload)
    print(payload, end='')
    if record['status'] == 'fail':
        raise SystemExit(1)


if __name__ == '__main__':
    main()
