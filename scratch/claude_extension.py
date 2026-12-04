"""Publish one matched Haiku evaluation and its independent image repeat."""
import argparse
import json
from pathlib import Path

from .evaluate import selected_option
from .evidence_report import visibility_summary
from .model_matrix import read_checkpoint
from .publish_reports import matched_uncertainty
from .question_only import export
from .verify_public_evidence import verify_claude_extension


def build(dataset, image, text, repeat):
    # The two image checkpoints are distinct trials of one model.
    sources = ((image, 'vision'), (text, 'question-only'), (repeat, 'vision'))
    archives = [export(dataset, [path], mode) for path, mode in sources]
    cases = json.loads(dataset.read_bytes())['cases']
    runs = [archive['runs'][0] for archive in archives]
    for (path, mode), run in zip(sources, runs, strict=True):
        metadata, records = read_checkpoint(path, dict(dataset=archives[0]['dataset'], provider=run['provider'],
                                                model=run['model'], mode=mode), cases)
        run['settings'] = metadata['settings']
        for reply, record in zip(run['replies'], records, strict=True):
            reply.update(prompt_sha256=record['prompt_sha256'], image_sha256=record['image_sha256'])
    vision, question, replay = [run['replies'] for run in runs]
    comparison = matched_uncertainty(cases, vision, question)
    agreement = sum((choice := selected_option(case, first)) is not None
                    and choice == selected_option(case, second)
                    for case, first, second in zip(cases, vision, replay, strict=True))
    payload = dict(dataset=archives[0]['dataset'], runs=runs,
                   matched_comparison=comparison, image_valid_agreement=agreement,
                   image_visibility=visibility_summary(cases, vision))
    verify_claude_extension(cases, payload)
    return payload


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--dataset', type=Path, default=Path('datasets/v4/cases.json'))
    for name in ('image', 'text', 'repeat'):
        parser.add_argument(name, type=Path)
    args = parser.parse_args()
    print(json.dumps(build(args.dataset, args.image, args.text, args.repeat), indent=2))


if __name__ == '__main__':
    main()
