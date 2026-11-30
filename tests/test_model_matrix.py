import argparse
from io import BytesIO
import json
from pathlib import Path
from tempfile import TemporaryDirectory
import unittest
from unittest.mock import patch
from urllib.error import HTTPError

from scratch import model_matrix


class ModelMatrixTests(unittest.TestCase):
    def test_retries_transient_provider_error(self):
        busy = HTTPError('https://example.org',503,'Busy',{'Retry-After':'2'},BytesIO(b'{}'))
        retry = unittest.mock.Mock()
        with patch.object(model_matrix,'request_model',side_effect=[busy,'A']) as request, \
                patch.object(model_matrix,'sleep') as delay:
            self.assertEqual(model_matrix.send('gemini','test',{},Path('.'),'vision',on_retry=retry),'A')
        self.assertEqual(request.call_count,2)
        delay.assert_called_once_with(25)
        retry.assert_called_once_with(1, 'HTTP 503', 25)

    def test_retries_connection_reset_before_advancing_the_checkpoint(self):
        retry = unittest.mock.Mock()
        with patch.object(model_matrix, 'request_model', side_effect=[ConnectionResetError(), 'B']) as request, \
                patch.object(model_matrix, 'sleep') as delay:
            result = model_matrix.send('groq', 'test', {}, Path('.'), 'vision', on_retry=retry)
        self.assertEqual(result, 'B')
        self.assertEqual(request.call_count, 2)
        delay.assert_called_once_with(10)
        retry.assert_called_once_with(1, 'ConnectionResetError', 10)

    def test_resumes_from_verified_prefix(self):
        case = dict(question='Can it be seen?', options=['Visible', 'Blocked'], image_sha256='image')
        cases = [dict(case, id='first'), dict(case, id='second')]
        identity = dict(dataset='hash',provider='gemini',model='test',mode='vision')
        with TemporaryDirectory() as directory:
            args = argparse.Namespace(out=Path(directory),dataset=Path(directory)/'cases.json')
            log = args.out/'gemini-vision.jsonl'
            log.write_text(json.dumps(identity)+'\n'+json.dumps(dict(id='first',response='B'))+'\n')
            with patch.object(model_matrix,'send',return_value='A') as send, patch.object(model_matrix,'sleep'):
                self.assertEqual(model_matrix.run_provider('gemini','test',args,'hash',cases),[])
            self.assertEqual(send.call_args_list[0].args[2]['id'],'second')
            _, rows = model_matrix.read_checkpoint(log,identity,cases)
            self.assertEqual([(row['id'],row['response']) for row in rows],[('first','B'),('second','A')])

    def test_interrupt_resume_and_reject_incompatible_checkpoints(self):
        from hashlib import sha256
        from scratch.publish_reports import report

        case = dict(type='visibility', difficulty='easy', layout_group='layout', pair=0,
                    options=['Visible', 'Blocked'], question='Can it be seen?', image_sha256='image')
        cases = [dict(case, id='first', image='images/first.png', answer='Visible'),
                 dict(case, id='second', image='images/second.png', answer='Blocked')]
        with TemporaryDirectory() as directory:
            root = Path(directory)
            dataset = root/'cases.json'
            dataset.write_text(json.dumps({'cases': cases}))
            digest = sha256(dataset.read_bytes()).hexdigest()
            args = argparse.Namespace(out=root, dataset=dataset)
            log = root/'gemini-vision.jsonl'
            identity = dict(provider='gemini', model='test', dataset=digest, mode='vision')
            with patch.object(model_matrix,'send',side_effect=['A', KeyboardInterrupt]), \
                    patch.object(model_matrix,'sleep'), self.assertRaises(KeyboardInterrupt):
                model_matrix.run_provider('gemini','test',args,digest,cases)
            prefix = log.read_bytes()
            for key in ('dataset', 'model', 'mode'):
                with self.subTest(key=key), self.assertRaises(ValueError):
                    model_matrix.read_checkpoint(log,dict(identity, **{key:'wrong'}),cases)
            with self.assertRaises(ValueError):
                model_matrix.read_checkpoint(log,identity,cases[::-1])
            with patch.object(model_matrix,'send',side_effect=['B','A','A']) as send, \
                    patch.object(model_matrix,'sleep'):
                self.assertEqual(model_matrix.run_provider('gemini','test',args,digest,cases),[])
            self.assertEqual(send.call_args_list[0].args[2]['id'],'second')
            self.assertTrue(log.read_bytes().startswith(prefix))
            _, rows = model_matrix.read_checkpoint(log,identity,cases)
            self.assertEqual([row['id'] for row in rows],['first','second'])
            self.assertEqual(rows[1]['image_sha256'], 'image')
            self.assertEqual(rows[1]['prompt_sha256'], sha256(
                ('Can it be seen?\nA. Visible\nB. Blocked\nReply with only the option letter.').encode()
            ).hexdigest())
            results = report(dataset,[log,root/'gemini-question-only.jsonl'])['reports'][0]['modes']
            self.assertEqual(results['vision']['scores']['pairs/visibility/easy']['correct'],1)
            self.assertEqual(results['question-only']['scores']['overall']['correct'],1)
            self.assertEqual(results['question-only']['scores']['both_pair_members']['correct'],0)
