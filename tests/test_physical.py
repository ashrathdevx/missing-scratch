from contextlib import redirect_stdout
import csv
from io import StringIO
import json
from pathlib import Path
from tempfile import TemporaryDirectory
import unittest
from unittest.mock import patch

from PIL import Image

from scratch.physical import main


class OpeningPairTests(unittest.TestCase):
    def test_opening_pair_requires_distinct_images_and_preserves_predictions(self):
        plan = Path('evidence/opening-pair-captures.csv')
        with plan.open(newline='') as source:
            reader = csv.DictReader(source)
            fields = reader.fieldnames
            rows = list(reader)
        with TemporaryDirectory() as directory:
            root = Path(directory)
            for index, row in enumerate(rows):
                row.update(capture_date='2026-11-30', observed_visibility=row['expected_visibility'],
                           operator_prediction='blocked', prediction_recorded_at='2026-11-30T10:00:00+05:30')
                for offset, key in enumerate(('setup_photo', 'camera_frame')):
                    Image.new('RGB', (8, 8), (index * 50 + offset * 25, 0, 0)).save(root / row[key])
            observations = root / 'opening-pair-observations.csv'
            with observations.open('w', newline='') as target:
                writer = csv.DictWriter(target, fieldnames=fields)
                writer.writeheader()
                writer.writerows(rows)
            args = ['physical', str(observations), '--plan', str(plan), '--opening-pair']
            with patch('sys.argv', args), redirect_stdout(StringIO()) as output:
                main()
            report = json.loads(output.getvalue())
            self.assertEqual(report['matches'], 2)
            self.assertEqual(report['cases'][1]['operator_prediction'], 'blocked')
            (root / rows[1]['camera_frame']).write_bytes((root / rows[0]['camera_frame']).read_bytes())
            with patch('sys.argv', args), patch('sys.stderr', StringIO()) as errors:
                with self.assertRaises(SystemExit):
                    main()
            self.assertIn('four distinct original images', errors.getvalue())
