import unittest

from scratch.publish_reports import matched_uncertainty, paired_findings


class PairedFindingsTests(unittest.TestCase):
    def test_counts_repeated_answers_and_prioritizes_false_coverage(self):
        options = ['Visible', 'Blocked']
        cases = [
            dict(id=str(index), pair=index // 2, type='visibility', options=options, answer=answer)
            for index, answer in enumerate(options * 4)
        ]
        rows = [dict(response=response) for response in ['B', 'B', 'A', 'A', 'A', 'B', 'unclear', 'B']]
        result = paired_findings(cases, rows)

        self.assertEqual(result['answer_flips'], 4)
        self.assertEqual(result['exactly_one_correct'], 3)
        self.assertEqual(result['repeated_answer'], 2)
        self.assertEqual(result['example']['pair'], 1)
        self.assertEqual(result['example']['failure'], 'False coverage')
        self.assertEqual(result['example']['cases'][1]['expected'], 'Blocked')
        self.assertEqual(result['example']['cases'][1]['predicted'], 'Visible')

    def test_uncertainty_uses_groups_and_strict_pair_differences(self):
        cases = [
            dict(id=str(index), pair=index // 2, layout_group='shared', options=['A','B'], answer=answer)
            for index, answer in enumerate(['A','B','A','B'])
        ]
        image = [dict(response=value) for value in ['A','B','A','B']]
        text = [dict(response=value) for value in ['A','A','A','A']]
        result = matched_uncertainty(cases,image,text)
        self.assertEqual(result['groups'],1)
        self.assertEqual(result['scenes'],dict(difference=.5, low=.5, high=.5))
        self.assertEqual(result['strict_pairs'],dict(difference=1, low=1, high=1))
