import json
from collections import Counter, defaultdict
from hashlib import sha256
from pathlib import Path
from tempfile import TemporaryDirectory
import unittest

from PIL import Image

from scratch.evaluate import input_hashes
from scratch.geometry import checked
from scratch.pixel_audit import verify_case
from scratch.triplets import ROOT, compare, layouts


class TripletDiagnostic(unittest.TestCase):
    def setUp(self):
        self.file = ROOT / 'cases.json'
        self.cases = json.loads(self.file.read_text())['cases']
        self.digest = sha256(self.file.read_bytes()).hexdigest()
        self.assertEqual(self.digest, 'b1a5cf83fd67693d6fd7e559e2636d79d2d4ceb2fcc93a4b33ed8ca95321fc89')

    def test_frozen_interventions(self):
        groups = defaultdict(dict)
        self.assertEqual(len({c['id'] for c in self.cases}), 36)
        for case in self.cases:
            groups[case['layout']][case['role']] = case
            path = ROOT / case['image']
            self.assertEqual(sha256(path.read_bytes()).hexdigest(), case['image_sha256'])
            with Image.open(path) as img:
                _, sensitive = verify_case(case, img)
            self.assertFalse(sensitive)
        balance = Counter()
        generated = list(layouts())
        self.assertEqual(len(groups), len(generated))
        for number, g in groups.items():
            base, flip, keep = [g[k] for k in ('original', 'flip', 'preserve')]
            coords = []
            for case, scene in zip((base, flip, keep), generated[number-1]):
                self.assertEqual(case['scene'], json.loads(json.dumps(scene)))
                self.assertEqual(case['options'], base['options'])
                self.assertEqual(checked(scene)[0], case['answer']=='Visible')
                coords.append(scene['blocks']['A'])
            a, b, c = coords
            dx = b[0]-a[0]
            self.assertNotEqual(dx, 0)
            self.assertEqual(b, (a[0]+dx, a[1], a[2]+dx, a[3]))
            self.assertEqual(c, (a[0]-dx, a[1], a[2]-dx, a[3]))
            self.assertNotEqual(base['answer'], flip['answer'])
            self.assertEqual(base['answer'], keep['answer'])
            balance[base['answer'], dx > 0] += 1
        self.assertEqual(sorted(balance.values()), [3]*4)

    def test_matched_modes_and_incomplete_checkpoint(self):
        with TemporaryDirectory() as tmp:
            paths = []
            for mode in ('vision', 'question-only'):
                path = Path(tmp)/mode
                rows = [dict(dataset=self.digest, provider='test', model='fixture', mode=mode)]
                for c in self.cases:
                    answer = c['answer'] if mode == 'vision' else 'Visible'
                    rows.append(dict(id=c['id'], response='AB'[c['options'].index(answer)],
                                     **input_hashes(c, mode)))
                path.write_text('\n'.join(map(json.dumps, rows)))
                paths.append(path)
            result = compare(self.file, paths)['modes']
            self.assertEqual(result['vision']['strict_triplets'], dict(correct=12, scored=12))
            self.assertEqual(result['question-only']['strict_triplets'], dict(correct=0, scored=12))
            paths[1].write_text('\n'.join(map(json.dumps, rows[:-1])))
            with self.assertRaises(ValueError):
                compare(self.file, paths)
