"""Focused tests for wf_photos. Run: ~/wildenflower-photos/.venv/bin/python scripts/photos/test_wf_photos.py

rembg and onnxruntime are stubbed, so no model download or inference happens.
"""
import os
import sys
import types
import unittest

from PIL import Image

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import wf_photos  # noqa: E402


class FakeSessionOptions:
    def __init__(self):
        self.enable_cpu_mem_arena = True  # onnxruntime's default


class MaskSessionTest(unittest.TestCase):
    def setUp(self):
        self.created = []

        def new_session(model, sess_opts=None):
            self.created.append((model, sess_opts))
            return object()

        def remove(im, session=None, only_mask=False):
            return Image.new('L', im.size, 255)

        self._saved = {k: sys.modules.get(k) for k in ('rembg', 'onnxruntime')}
        sys.modules['rembg'] = types.SimpleNamespace(new_session=new_session, remove=remove)
        sys.modules['onnxruntime'] = types.SimpleNamespace(SessionOptions=FakeSessionOptions)
        wf_photos._session = None

    def tearDown(self):
        for k, v in self._saved.items():
            if v is None:
                sys.modules.pop(k, None)
            else:
                sys.modules[k] = v
        wf_photos._session = None

    def test_session_has_cpu_arena_off(self):
        # With the arena on, RSS ratchets per photo and earlyoom kills batch runs.
        wf_photos.mask_for(Image.new('RGB', (64, 48)))
        self.assertEqual(len(self.created), 1)
        model, opts = self.created[0]
        self.assertEqual(model, wf_photos.MASK_MODEL)
        self.assertIsNotNone(opts, 'sess_opts must be passed to new_session')
        self.assertFalse(opts.enable_cpu_mem_arena)

    def test_session_reused_across_photos(self):
        for _ in range(3):
            wf_photos.mask_for(Image.new('RGB', (64, 48)))
        self.assertEqual(len(self.created), 1)


if __name__ == '__main__':
    unittest.main()
