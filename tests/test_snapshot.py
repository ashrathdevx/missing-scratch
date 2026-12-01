from hashlib import sha256
import json
from pathlib import Path
from tempfile import TemporaryDirectory
import unittest

from scratch.snapshot import snapshot


class SnapshotTests(unittest.TestCase):
    def test_marks_progress_and_only_scores_complete_modes(self):
        with TemporaryDirectory() as directory:
            root = Path(directory)
            dataset = root / 'cases.json'
            pair = dict(pair=0, type='visibility', difficulty='easy', options=['Visible', 'Blocked'])
            cases = [dict(pair, id=str(i), answer=label, image=f'images/{i}.png')
                     for i, label in enumerate(pair['options'])]
            dataset.write_text(json.dumps(dict(cases=cases)))
            digest = sha256(dataset.read_bytes()).hexdigest()
            plan = dict(dataset=digest, runs=[
                dict(provider=provider, mode=mode, model='test')
                for provider in ('gemini', 'groq', 'openai')
                for mode in ('vision', 'question-only')
            ])
            for run, letters in zip(plan['runs'], ['AB', 'A']):
                path = root / f"{run['provider']}-{run['mode']}.jsonl"
                rows = [dict(dataset=digest, **run), *(dict(id=str(i), response=letter)
                                                      for i, letter in enumerate(letters))]
                path.write_text(''.join(json.dumps(row) + '\n' for row in rows))
            progress, results = snapshot(dataset, root, plan)
            self.assertEqual([row['received'] for row in progress['runs']], [2, 1, 0, 0, 0, 0])
            self.assertEqual(len(results['reports']), 1)
            scores = results['reports'][0]['modes']['vision']['scores']
            self.assertEqual(scores['both_pair_members']['correct'], 1)
            self.assertNotIn('question-only', results['reports'][0]['modes'])
            with self.assertRaises(ValueError):
                snapshot(dataset, root, dict(plan, dataset='different'))
            replacement = [dict(run, provider='gemini', model='replacement', checkpoint_folder='replacement')
                           if run['provider'] == 'openai' else run for run in plan['runs']]
            folder = root / 'replacement'
            folder.mkdir()
            run = replacement[-2]
            (folder / 'gemini-vision.jsonl').write_text(
                json.dumps(dict(dataset=digest, provider='gemini', model='replacement', mode='vision')) + '\n'
                + json.dumps(dict(id='0', response='A')) + '\n'
            )
            progress, _ = snapshot(dataset, root, dict(plan, runs=replacement))
            self.assertEqual([row['received'] for row in progress['runs']], [2, 1, 0, 0, 1, 0])
            self.assertEqual(progress['runs'][-2]['model'], run['model'])
            self.assertEqual(progress['runs'][-2]['checkpoint_folder'], 'replacement')
