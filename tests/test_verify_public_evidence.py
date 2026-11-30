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
            'v4-matched-prefix.json', 'v4-stability.json',
        )
        with TemporaryDirectory() as directory:
            site = Path(directory)
            for name in artifacts:
                shutil.copyfile(Path('site') / name, site / name)
            report = verify(dataset, site)
            self.assertEqual(report['shared_pairs'] * 2, report['shared_scenes'])
            path = site / 'model-reports.json'
            payload = json.loads(path.read_text())
            scores = payload['reports'][0]['modes']['vision']['scores']
            scores['both_pair_members']['correct'] += 1
            path.write_text(json.dumps(payload))
            with self.assertRaisesRegex(ValueError, 'strict-pair score'):
                verify(dataset, site)
