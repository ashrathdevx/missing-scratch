import json
import unittest
from collections import Counter

from scratch.inspection_audit import ROOT, report, visibility_pairs


class InspectionAuditTests(unittest.TestCase):
    def test_reproduces_published_evidence(self):
        result = report(ROOT)
        archived = json.loads((ROOT / 'site/v4-inspection-audit.json').read_text())
        self.assertEqual(result, archived)
        counts = result['visibility']['counts']
        self.assertEqual(counts, dict(both_correct=7, reversed=7, both_blocked=13, both_visible=7))
        faults = result['fault_audit']
        self.assertEqual(faults['clean_accepted'], 18)
        self.assertEqual(faults['outcomes'], {'expected_mismatch': 18})
        self.assertEqual(Counter(row['fault'] for row in faults['cases']),
                         dict(wrong_key=6, swapped_obstacle_letters=6, swapped_repair_views=6))
        for row in faults['cases']:
            self.assertEqual(row['pixels_changed'], row['fault'] != 'wrong_key')

    def test_pairs_align_by_reference_answer_and_retain_invalid_choices(self):
        cases = [dict(id='x-0', type='visibility', pair=1, answer='Visible'),
                 dict(id='x-1', type='visibility', pair=1, answer='Blocked')]
        run = dict(choices={'x-0': 'Visible', 'x-1': None}, source_sha256='example')
        row, = visibility_pairs(cases, run)['pairs']
        self.assertEqual((row['blocked_case'], row['clear_case'], row['outcome']),
                         ('x-1', 'x-0', 'invalid'))
