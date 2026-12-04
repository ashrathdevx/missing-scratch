"""Publish recorded Simulator replies and their exact diagram inputs."""
import argparse
from hashlib import sha256
import json
from pathlib import Path
import shutil

from .evaluate import PROVIDER_KEYS
from .model_matrix import read_checkpoint


def publish(dataset, logs, output):
    raw = dataset.read_bytes()
    cases = json.loads(raw)['cases']
    digest = sha256(raw).hexdigest()
    models = []
    identities = set()
    for log in logs:
        with log.open() as source:
            meta = json.loads(source.readline())
        provider, name = meta['provider'], meta['model']
        identity = (provider, name)
        is_cli = identity == ('codex-cli', 'gpt-6-luna')
        if (provider not in PROVIDER_KEYS and not is_cli) or identity in identities:
            raise ValueError(f'Unexpected or duplicate practice model: {identity}')
        identities.add(identity)
        _, rows = read_checkpoint(log, dict(dataset=digest, provider=provider, model=name, mode='vision'), cases)
        if rows:
            settings = {'settings': meta['settings']} if 'settings' in meta else {}
            models.append(dict(name=meta['title'], model=name, provider='openai' if is_cli else provider,
                               runner='Codex CLI' if is_cli else 'API', **settings, rows=[
                dict(case=row['id'], mode='vision', predicted=row['response'],
                     at=row['at'], prompt_sha256=row['prompt_sha256'], image_sha256=row['image_sha256'])
                for row in rows
            ]))
    if not models:
        raise ValueError('No recorded practice replies to publish')
    for case in cases:
        image = Path(case['image'])
        if image.name != case['image'] or not image.name.startswith('practice-input-'):
            raise ValueError(f'Unexpected practice diagram path: {image}')
        source = dataset.parent/image
        if sha256(source.read_bytes()).hexdigest() != case['image_sha256']:
            raise ValueError(f'Changed practice diagram: {image}')
    for case in cases:
        shutil.copyfile(dataset.parent/case['image'], output/case['image'])
    published = dict(dataset=digest, cases=[{key: value for key, value in case.items() if key != 'answer'}
                                           for case in cases], models=models)
    (output/'practice-pilot.json').write_text(json.dumps(published, indent=2)+'\n')


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--dataset', type=Path, required=True)
    parser.add_argument('--out', type=Path, default=Path('site'))
    parser.add_argument('logs', nargs='+', type=Path)
    args = parser.parse_args()
    publish(args.dataset, args.logs, args.out)


if __name__ == '__main__':
    main()
