from hashlib import sha256
import json
from pathlib import Path
from tempfile import TemporaryDirectory
import unittest

from scratch.evaluate import input_hashes
from scratch.matched_prefix import compare


class MatchedPrefixTests(unittest.TestCase):
    def test_comparison_excludes_split_pair_and_preserves_invalid_replies(self):
        dataset = Path('datasets/v4/cases.json')
        raw = dataset.read_bytes()
        digest = sha256(raw).hexdigest()
        cases = json.loads(raw)['cases']
        with TemporaryDirectory() as directory:
            paths = []
            for provider in ('gemini', 'groq'):
                for mode in ('vision', 'question-only'):
                    path = Path(directory) / f'{provider}-{mode}.jsonl'
                    paths.append(path)
                    records = [dict(dataset=digest, provider=provider, model=provider, mode=mode)]
                    count = 5 if (provider, mode) == ('groq', 'vision') else 6
                    for case in cases[:count]:
                        response = 'ABCD'[case['options'].index(case['answer'])]
                        if case is cases[0] and mode == 'question-only':
                            response = 'Please provide the image.'
                        records.append(dict(id=case['id'], response=response, **input_hashes(case, mode)))
                    path.write_text('\n'.join(map(json.dumps, records)) + '\n')
            comparison = compare(dataset, paths)

        self.assertEqual(comparison['case_ids'], [case['id'] for case in cases[:4]])
        self.assertEqual(comparison['excluded_unpaired'], [cases[4]['id']])
        self.assertEqual(comparison['random_choice']['overall']['pairs'], 2)
        for model in comparison['reports']:
            self.assertEqual(model['transitions'], {'vision_only_correct': 1, 'both_correct': 3})
            text = model['modes']['question-only']
            self.assertEqual(text['scores']['both_pair_members']['correct'], 1)
            self.assertEqual(text['categories']['overall'], {'image_requested': 1, 'correct': 3})
