from contextlib import redirect_stdout
from io import StringIO
import json
from pathlib import Path
from tempfile import TemporaryDirectory
import unittest
from unittest.mock import patch

from scratch.review import main


class ReviewTests(unittest.TestCase):
    def test_single_reader_accepts_option_text_and_tracks_flag_format(self):
        with TemporaryDirectory() as directory:
            root = Path(directory)
            dataset = root / 'cases.json'
            dataset.write_text(json.dumps({'cases': [
                dict(id='0', type='visibility', options=['Blocked', 'Visible'], answer='Blocked'),
                dict(id='1', type='repair', options=['Move A', 'Move B'], answer='Move B'),
                dict(id='2', type='blocker', options=['A', 'B'], answer='B'),
            ]}))
            review = root / 'review.csv'
            review.write_text('case_id,reviewer answer letter,ambiguity notes,ambiguous (yes/no)\n'
                              '0,A,,no\n1,Move B,unclear alternative,yes\n2,B,,yess\n')
            args = ['review', '--dataset', str(dataset), str(review), '--summary-only']
            with patch('sys.argv', args), redirect_stdout(StringIO()) as output:
                main()
            data = json.loads(output.getvalue())
            self.assertEqual(data['reviewers'], 1)
            self.assertEqual(data['reviewer_a_matches'], 3)
            self.assertEqual(data['reviewer_a_letter'], 2)
            self.assertEqual(data['reviewer_a_exact_option_text'], 1)
            self.assertEqual(data['reviewer_a_ambiguity_yes'], 1)
            self.assertEqual(data['reviewer_a_ambiguity_nonstandard'], 1)
            self.assertEqual(data['ambiguous'], 1)
            self.assertIsNone(data['reviewer_b_accuracy'])
            self.assertIsNone(data['agreement_rate'])

    def test_reports_disagreement_missing_and_invalid_before_adjudication(self):
        with TemporaryDirectory() as directory:
            root = Path(directory)
            dataset = root / 'cases.json'
            dataset.write_text(json.dumps({'cases': [
                dict(id=str(index), type='visibility', options=['Blocked', 'Visible'], answer='Blocked')
                for index in range(3)
            ]}))
            files = [root / name for name in ('a.csv', 'b.csv')]
            header = 'case_id,reviewer answer letter,ambiguity notes,ambiguous (yes/no)\n'
            files[0].write_text(header + '0,A,,no\n1,B,unclear mirror,yes\n2,A,,no\n')
            files[1].write_text(header + '0,A,,no\n1,A,,no\n2,Z,,\n')
            args = ['review', '--dataset', str(dataset), *map(str, files)]
            with patch('sys.argv', args), redirect_stdout(StringIO()) as output:
                main()
            data = json.loads(output.getvalue())
            self.assertEqual(data['reviewer_a_matches'], 2)
            self.assertEqual(data['reviewer_b_invalid'], 1)
            self.assertEqual(data['agreement_rate'], .5)
            self.assertEqual(data['disagreements'], 1)
            self.assertEqual(data['by_task']['visibility']['ambiguous'], 1)
            files[1].write_text(header + '0,A,,no\n1,A,,no\n')
            with patch('sys.argv', args), redirect_stdout(StringIO()) as output:
                main()
            self.assertEqual(json.loads(output.getvalue())['reviewer_b_missing'], 1)
            files[0].write_text(header + '0,A,,yes\n1,A,note,no\n2,A,,\n')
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
