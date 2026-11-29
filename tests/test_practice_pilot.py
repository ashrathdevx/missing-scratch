from hashlib import sha256
import json
from pathlib import Path
from tempfile import TemporaryDirectory
import unittest

from scratch.evaluate import input_hashes
from scratch.practice_pilot import publish


class PracticePilotTests(unittest.TestCase):
    def test_publish_binds_replies_and_images_without_publishing_the_answer(self):
        with TemporaryDirectory() as directory:
            root = Path(directory)
            output = root/'site'
            output.mkdir()
            image = root/'practice-input-1.png'
            image.write_bytes(b'diagram bytes')
            case = dict(id='dock/easy/1', question='Is it visible?', options=['Visible', 'Hidden'],
                        signature='case geometry', image=image.name, answer='Hidden',
                        image_sha256=sha256(image.read_bytes()).hexdigest())
            dataset = root/'cases.json'
            dataset.write_text(json.dumps({'cases':[case]}))
            meta = dict(dataset=sha256(dataset.read_bytes()).hexdigest(), provider='gemini',
                        title='Example', model='example', mode='vision')
            row = dict(id=case['id'], response='B', at='2026-11-29T00:00:00Z', **input_hashes(case, 'vision'))
            log = root/'gemini.jsonl'
            log.write_text('\n'.join(map(json.dumps, [meta, row])) + '\n')

            publish(dataset, [log], output)
            result = json.loads((output/'practice-pilot.json').read_text())
            self.assertNotIn('answer', result['cases'][0])
            self.assertEqual(result['models'][0]['rows'][0]['predicted'], 'B')
            self.assertEqual((output/image.name).read_bytes(), image.read_bytes())

            image.write_bytes(b'changed bytes')
            with self.assertRaisesRegex(ValueError, 'Changed practice diagram'):
                publish(dataset, [log], output)
