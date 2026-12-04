import json
from pathlib import Path
import shutil
from tempfile import TemporaryDirectory
import unittest

from scratch.verify_public_evidence import verify


class PublicEvidenceTests(unittest.TestCase):
    def test_recomputes_public_results_and_rejects_an_altered_score(self):
        dataset = Path('datasets/v4/cases.json')
        artifacts = (
            'model-progress.json', 'model-reports.json', 'v4-evidence.json',
            'v4-matched-prefix.json', 'v4-stability.json', 'v4-question-only-replies.json', 'v4-codex-image-replies.json', 'v4-reply-audit.json',
        )
        with TemporaryDirectory() as directory:
            site = Path(directory)
            for name in artifacts:
                shutil.copyfile(Path('site') / name, site / name)
            claude = Path('site/v4-claude-replies.json')
            archive = site / claude.name
            shutil.copyfile(claude, archive)
            report = verify(dataset, site)
            self.assertEqual(report['claude_replies'], 600)
            self.assertEqual(report['direct_api_matched_replies'], 1600)
            self.assertEqual(report['successful_replies'], 1800)
            payload = json.loads(archive.read_text())
            payload['image_valid_agreement'] += 1
            archive.write_text(json.dumps(payload))
            with self.assertRaisesRegex(ValueError, 'Claude repeat agreement differs'):
                verify(dataset, site)
            shutil.copyfile(claude, archive)
            self.assertEqual(report['shared_pairs'] * 2, report['shared_scenes'])
            self.assertEqual(report['codex_cli_replies'], 400)
            matched = site / 'v4-matched-prefix.json'
            original_matched = matched.read_text()
            payload = json.loads(original_matched)
            haiku = next(run for run in payload['reports'] if run['provider'] == 'anthropic')
            haiku['modes']['vision']['checkpoint_sha256'] = json.loads(claude.read_text())['runs'][2]['source_sha256']
            matched.write_text(json.dumps(payload))
            with self.assertRaisesRegex(ValueError, 'differ from the original trial'):
                verify(dataset, site)
            matched.write_text(original_matched)
            text_path = site / 'v4-question-only-replies.json'
            original = text_path.read_text()
            text = json.loads(original)
            reply = text['runs'][-1]['replies'][0]
            reply['response'] = 'A' if reply['response'] != 'A' else 'B'
            text_path.write_text(json.dumps(text))
            with self.assertRaisesRegex(ValueError, 'reproduce their summary'):
                verify(dataset, site)
            text_path.write_text(original)
            path = site / 'model-reports.json'
            payload = json.loads(path.read_text())
            scores = payload['reports'][0]['modes']['vision']['scores']
            scores['both_pair_members']['correct'] += 1
            path.write_text(json.dumps(payload))
            with self.assertRaisesRegex(ValueError, 'strict-pair score'):
                verify(dataset, site)
