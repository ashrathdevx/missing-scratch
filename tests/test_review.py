from contextlib import redirect_stdout
from io import StringIO
import json
from pathlib import Path
from tempfile import TemporaryDirectory
import unittest
from unittest.mock import patch

from scratch.review import main


class ReviewTests(unittest.TestCase):
    def test_reports_disagreement_missing_and_invalid_before_adjudication(self):
        with TemporaryDirectory() as directory:
            root = Path(directory)
            dataset = root / 'cases.json'
            dataset.write_text(json.dumps({'cases': [
                dict(id=str(index), type='visibility', options=['Blocked', 'Visible'], answer='Blocked')
                for index in range(3)
            ]}))
            files = [root / name for name in ('a.csv', 'b.csv')]
            header = 'case_id,reviewer answer letter,ambiguity notes\n'
            files[0].write_text(header + '0,A,\n1,B,unclear mirror\n2,A,\n')
            files[1].write_text(header + '0,A,\n1,A,\n2,Z,\n')
            args = ['review', '--dataset', str(dataset), *map(str, files)]
            with patch('sys.argv', args), redirect_stdout(StringIO()) as output:
                main()
            data = json.loads(output.getvalue())
            self.assertEqual(data['reviewer_a_matches'], 2)
            self.assertEqual(data['reviewer_b_invalid'], 1)
            self.assertEqual(data['agreement_rate'], .5)
            self.assertEqual(data['disagreements'], 1)
            self.assertEqual(data['by_task']['visibility']['ambiguous'], 1)
            files[1].write_text(header + '0,A,\n1,A,\n')
            with patch('sys.argv', args), redirect_stdout(StringIO()) as output:
                main()
            self.assertEqual(json.loads(output.getvalue())['reviewer_b_missing'], 1)
            files[0].write_text(header.strip() + ',ambiguous (yes/no)\n0,A,,yes\n1,A,note,no\n2,A,,\n')
            with patch('sys.argv', args), redirect_stdout(StringIO()) as output:
                main()
            data = json.loads(output.getvalue())
            self.assertEqual(data['ambiguous'], 1)
            self.assertEqual(data['issues'][0]['ambiguous'], [True, False])
            with patch('sys.argv', [*args, '--summary-only']), redirect_stdout(StringIO()) as output:
                main()
            summary = json.loads(output.getvalue())
            self.assertEqual(summary['reviewer_b_accuracy_over_all_cases'], 2 / 3)
            self.assertEqual(summary['agreement_over_all_cases'], 2 / 3)
            self.assertEqual(summary['by_task']['visibility']['reviewer_b_missing'], 1)
            self.assertNotIn('issues', summary)
            self.assertEqual(summary['issue_count'], len(data['issues']))
            self.assertNotIn('"notes"', output.getvalue())
