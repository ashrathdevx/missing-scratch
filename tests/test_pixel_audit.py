import json
from pathlib import Path
from tempfile import TemporaryDirectory
import unittest

from PIL import Image

from scratch.build import render
from scratch.pixel_audit import decode, verify_case


class PixelAuditTests(unittest.TestCase):
    def setUp(self):
        self.cases = {row['id']: row for row in json.loads(Path('datasets/v4/cases.json').read_text())['cases']}

    def check_mutation(self, case_id, change):
        case = self.cases[case_id]
        with Image.open(Path('datasets/v4')/case['image']) as image:
            _, pixels = decode(image)[0]
        scene = dict(camera=[(pixels['camera'][0]-40)//6,pixels['camera'][1]//6],
                     target=[(pixels['target'][0]-40)//6,pixels['target'][1]//6],
                     mirror=[(x-40)//6 for x in pixels['mirror']],
                     blocks={key:((x-40)//6,y//6,(u-40)//6,v//6)
                             for key,(x,y,u,v) in pixels['blocks'].items()})
        with TemporaryDirectory() as root:
            path = Path(root)/'changed.png'
            render(change(scene), [], path)
            with Image.open(path) as changed:
                with self.assertRaisesRegex(ValueError, 'differs from key'):
                    verify_case(case, changed)

    def test_moved_obstacle_flips_decoded_visibility(self):
        self.check_mutation('0000-0', lambda scene: {**scene, 'blocks':{**scene['blocks'], 'A':(44,9,50,13)}})

    def test_shorter_mirror_flips_decoded_visibility(self):
        self.check_mutation('0000-1', lambda scene: {**scene, 'mirror':(54,63)})

    def test_swapped_obstacle_labels_flip_decoded_answer(self):
        self.check_mutation('0003-0', lambda scene: {**scene, 'blocks':{
            'A':scene['blocks']['B'], 'B':scene['blocks']['A']}})

    def test_changed_answer_key_for_frozen_png(self):
        case = self.cases['0001-0']
        with Image.open(Path('datasets/v4')/case['image']) as image:
            with self.assertRaisesRegex(ValueError, 'differs from key'):
                verify_case({**case, 'answer':'Visible'}, image)
