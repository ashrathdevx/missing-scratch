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
        with patch.object(model_matrix,'request_model',side_effect=[busy,'A']) as request, \
                patch.object(model_matrix,'sleep') as delay:
            self.assertEqual(model_matrix.send('gemini','test',{},Path('.'),'vision'),'A')
        self.assertEqual(request.call_count,2)
        delay.assert_called_once_with(25)

    def test_resumes_from_verified_prefix(self):
        cases = [{'id':'first'},{'id':'second'}]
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
