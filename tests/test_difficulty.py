import unittest

from scratch.difficulty import summarize_scene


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
