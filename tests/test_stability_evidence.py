from collections import Counter
import json
from pathlib import Path
import unittest

from scratch.evidence_report import baseline, reply_counts
from scratch.stability import plan


class StabilityEvidenceTests(unittest.TestCase):
    def test_predeclared_sample_contains_whole_pairs_and_all_strata(self):
        data = Path('datasets/v4/cases.json').read_bytes()
        design = plan(data)
        self.assertEqual(design, json.loads(Path('evidence/V4-STABILITY-PLAN.json').read_text()))
        self.assertEqual(len(design['strata']), 9)
        cases = json.loads(data)['cases']
        sampled = {case_id for group in design['strata'] for case_id in group['ids']}
        self.assertEqual(len(sampled), 18)
        self.assertEqual(set(Counter(case['pair'] for case in cases if case['id'] in sampled).values()), {2})
        self.assertEqual(baseline(cases)['visibility']['strict_pair_accuracy'], .25)

    def test_reply_categories_preserve_the_invalid_result(self):
        case = dict(type='visibility', difficulty='easy', options=['Visible','Blocked'], answer='Visible')
        rows = [{'response':reply} for reply in ('A','B','', 'Please provide the image.', 'C')]
        self.assertEqual(reply_counts([case]*5, rows)['overall'], {
            'correct':1, 'wrong_valid':1, 'blank':1, 'image_requested':1, 'invalid_other':1
        })
