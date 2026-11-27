import json
from pathlib import Path
import unittest

from scratch.rebuild_record import verify_record


class RebuildRecordTests(unittest.TestCase):
    def test_requires_new_matching_record_with_tool_versions(self):
        reference = json.loads(Path('site/reproduction-operator.json').read_text())
        with self.assertRaises(ValueError):
            verify_record(reference, reference)
        new_record = dict(reference, recorded_at='2026-11-27T05:15:00+00:00')
        verify_record(new_record, reference)
        for field, value in [('revision', 'wrong'), ('platform', 'linux/amd64'),
                             ('images_byte_identical', 199), ('manifest_sha256', 'wrong'),
                             ('tools', {}), ('recorded_at', '2026-11-27T05:15:00')]:
            with self.subTest(field=field), self.assertRaises(ValueError):
                verify_record(dict(new_record, **{field: value}), reference)
