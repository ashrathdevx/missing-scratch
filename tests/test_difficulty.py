from collections import defaultdict
import json
from pathlib import Path
import unittest

from scratch.difficulty import summarize_scene
from scratch.difficulty_holdout import assign, held_out


class GeometryMeasurements(unittest.TestCase):
    def test_clearance_chord_and_first_two_blocker_gap(self):
        scene = dict(camera=(0, 10), target=(20, 10), mirror=(5, 15),
                     blocks={'A': (0, 4, 3, 6)})
        clear = summarize_scene(scene)
        self.assertTrue(clear['visible'])
        self.assertAlmostEqual(clear['clear_path_clearance'], 2 ** -.5)
        self.assertEqual(clear['mirror_margin'], 5)
        scene['blocks'] = {'A': (4, 4, 6, 6), 'B': (14, 4, 16, 6)}
        blocked = summarize_scene(scene)
        self.assertFalse(blocked['visible'])
        self.assertIsNone(blocked['clear_path_clearance'])
        self.assertAlmostEqual(blocked['longest_blocker_chord'], 2 * 2 ** .5)
        self.assertAlmostEqual(blocked['first_two_blocker_gap'], 10 * 2 ** .5)
        self.assertEqual((blocked['incoming_contacts'], blocked['outgoing_contacts']), (1, 1))

    def test_difficulty_candidate_keeps_whole_pairs_and_fits_only_development_geometry(self):
        cases = json.loads(Path('datasets/v4/cases.json').read_text())['cases']
        measures = json.loads(Path('site/difficulty-v4.json').read_text())['cases']
        assigned, cuts = assign(cases, measures)
        tiers = defaultdict(set)
        for case in assigned:
            tiers[case['pair']].add(case['difficulty'])
        self.assertEqual(len(tiers), 100)
        self.assertTrue(all(len(values) == 1 for values in tiers.values()))
        holdout = [case for case in cases if held_out(case['layout_group'])]
        self.assertEqual(len(holdout), 70)
        for case in holdout:
            measures[case['id']]['mirror_margin'] = 1
        _, modified_cuts = assign(cases, measures)
        self.assertEqual(modified_cuts, cuts)
