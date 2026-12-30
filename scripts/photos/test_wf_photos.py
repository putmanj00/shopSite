"""Focused tests for wf_photos. Run: ~/wildenflower-photos/.venv/bin/python scripts/photos/test_wf_photos.py

rembg and onnxruntime are stubbed, so no model download or inference happens.
"""
import csv
import os
import shutil
import sys
import tempfile
import types
import unittest
from unittest import mock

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


REAL_PRODUCTS = os.path.join(wf_photos.REPO, 'catalog', 'products.csv')


def real_row(handle):
    with open(REAL_PRODUCTS, newline='') as fh:
        return next(r for r in csv.DictReader(fh) if r['handle'] == handle)


class TmpTree(unittest.TestCase):
    """Fake HOME (raw/, edited/) and REPO (catalog/) in a temp dir."""

    def setUp(self):
        self.tmp = tempfile.mkdtemp()
        self.home, self.repo = os.path.join(self.tmp, 'home'), os.path.join(self.tmp, 'repo')
        os.makedirs(os.path.join(self.repo, 'catalog', 'images'))
        with open(REAL_PRODUCTS, newline='') as fh:
            header = fh.readline()
        # Mixed line endings, like the real files.
        self.prod = os.path.join(self.repo, 'catalog', 'products.csv')
        with open(self.prod, 'w', newline='') as fh:
            fh.write(header.rstrip('\r\n') + '\r\n')
            fh.write('tie-dye-tee-adult-small-07,Old,,35,8,1,S,tie-dye,size:s,,,,Hand-dyed,one_of_one,\n')
        self.alt = os.path.join(self.repo, 'catalog', 'alt.csv')
        with open(self.alt, 'w', newline='') as fh:
            fh.write('handle,file,alt\r\ntie-dye-tee-adult-small-07,01.jpg,x\n')
        self._p = [mock.patch.object(wf_photos, 'HOME', self.home), mock.patch.object(wf_photos, 'REPO', self.repo)]
        for p in self._p:
            p.start()

    def tearDown(self):
        for p in self._p:
            p.stop()
        shutil.rmtree(self.tmp)

    def edited(self, folder, n=1, tags=None):
        out = wf_photos.edit_dir(folder)
        os.makedirs(out, exist_ok=True)
        for s in range(1, n + 1):
            for v in (1, 2, 3):
                Image.new('RGB', (8, 10)).save(os.path.join(out, f'{s:02d}-{v}.jpg'))
        if tags:
            with open(os.path.join(out, 'tags.csv'), 'w', newline='') as fh:
                w = csv.writer(fh)
                w.writerow(['item', 'tags', 'design'])
                w.writerows(tags)

    def rows(self, path):
        with open(path, newline='') as fh:
            return list(csv.DictReader(fh))


class ProfileTest(TmpTree):
    CASES = [  # garment, folder, existing real handle it must reproduce
        ('tee', 'ADULT SMALL', None),  # tee numbering continues from -07 in the fixture
        ('long-sleeve', 'ADULT LONG SLEEVE /SMALL', 'tie-dye-long-sleeve-adult-small-01'),
        ('long-sleeve-crop-top', 'LONG SLEEVE CROP TOP /MEDIUM ', 'tie-dye-long-sleeve-crop-top-medium-01'),
        ('onesie', 'ONESIE 0-3 MONTHS', 'tie-dye-onesie-0-3-months-01'),
    ]

    def test_profiles_reproduce_existing_rows(self):
        for garment, folder, handle in self.CASES[1:]:
            with self.subTest(garment):
                self.edited(folder)
                (_, h), = wf_photos.catalog(folder, garment=garment)
                self.assertEqual(h, handle)
                got, want = self.rows(self.prod)[-1], real_row(handle)
                for k in ('title', 'description', 'price', 'weight_oz', 'sizes', 'collections', 'edition', 'technique'):
                    self.assertEqual(got[k], want[k], k)
                self.assertTrue(want['tags'].startswith(got['tags']), (got['tags'], want['tags']))

    def test_tee_numbers_on_and_tags_merge(self):
        self.edited('ADULT SMALL', n=2, tags=[['1', 'design:spiral|color:blue', 'a blue spiral']])
        added = wf_photos.catalog('ADULT SMALL')
        self.assertEqual([h for _, h in added], ['tie-dye-tee-adult-small-08', 'tie-dye-tee-adult-small-09'])
        r = self.rows(self.prod)[-2]
        self.assertEqual(r['title'], 'Tie-Dye Tee No. 08 · Adult Small')
        self.assertEqual(r['tags'], 'garment:tee|size:s|design:spiral|color:blue')
        alts = [a['alt'] for a in self.rows(self.alt) if a['handle'] == 'tie-dye-tee-adult-small-08']
        self.assertEqual(alts, ['Front of tie-dye tee No. 08, a blue spiral, laid flat on a wood table',
                                'Back of tie-dye tee No. 08, laid flat on a wood table',
                                'Close-up of a blue spiral on tee No. 08'])
        self.assertIn('the dye pattern', self.rows(self.alt)[-1]['alt'])  # no tags row -> generic alt
        self.assertTrue(os.path.exists(os.path.join(self.repo, 'catalog', 'images', 'tie-dye-tee-adult-small-09', '03.jpg')))


class ParseSizeTest(unittest.TestCase):
    def test_folder_names(self):
        for name, want in [('ADULT SMALL', ('S', 'Small')), ('ADULT LONG SLEEVE /MEDIUM ', ('M', 'Medium')),
                           ('X/XL', ('XL', 'X-Large')), ('ADULT 2XL', ('2XL', '2X-Large')),
                           ('ONESIE 0-3 MONTHS', ('0-3M', '0-3 Months')), ('ONESIES/12 MONTHS', ('12M', '12 Months'))]:
            self.assertEqual(wf_photos.parse_size(name), want, name)

    def test_unknown_exits(self):
        with self.assertRaises(SystemExit):
            wf_photos.parse_size('BRACELETS')

    def test_size_word(self):
        self.assertEqual(wf_photos.size_word('M'), 'Medium')
        self.assertEqual(wf_photos.size_word('6-9M'), '6-9 Months')


class AppendTest(TmpTree):
    def test_append_keeps_existing_bytes_and_refuses_rerun(self):
        before = {p: open(p, 'rb').read() for p in (self.prod, self.alt)}
        self.edited('ADULT SMALL')
        wf_photos.catalog('ADULT SMALL')
        after = {p: open(p, 'rb').read() for p in (self.prod, self.alt)}
        for p in before:
            self.assertTrue(after[p].startswith(before[p]), p)
            self.assertGreater(len(after[p]), len(before[p]))
        with self.assertRaises(SystemExit):
            wf_photos.catalog('ADULT SMALL')
        self.assertEqual({p: open(p, 'rb').read() for p in after}, after)

    def test_missing_trailing_newline_gets_one(self):
        with open(self.prod, 'ab') as fh:
            fh.write(b'tie-dye-tee-adult-small-08,x,,35,8,1,S,tie-dye,size:s,,,,Hand-dyed,one_of_one,')
        self.edited('ADULT SMALL')
        wf_photos.catalog('ADULT SMALL')
        self.assertEqual([r['handle'] for r in self.rows(self.prod)][-2:],
                         ['tie-dye-tee-adult-small-08', 'tie-dye-tee-adult-small-09'])


class OverridesTest(TmpTree):
    def raw(self, folder, names, overrides):
        d = wf_photos.raw_dir(folder)
        os.makedirs(d)
        for n in names:
            Image.new('RGB', (40, 20), 'red').save(os.path.join(d, n))
        with open(os.path.join(d, 'overrides.csv'), 'w', newline='') as fh:
            fh.write('file,rotate,trim\n' + ''.join(f'{r}\n' for r in overrides))

    def test_load_and_validate(self):
        self.raw('X', ['a.jpg', 'b.jpg'], ['a.jpg,180,', 'b.jpg,,0.45'])
        self.assertEqual(wf_photos.load_overrides('X'), {'a.jpg': (180, None), 'b.jpg': (None, 0.45)})
        with open(os.path.join(wf_photos.raw_dir('X'), 'overrides.csv'), 'a') as fh:
            fh.write('typo.jpg,90,\n')
        with self.assertRaises(SystemExit):
            wf_photos.load_overrides('X')

    def test_cutout_uses_overrides(self):
        path = os.path.join(self.tmp, 'p.jpg')
        Image.new('RGB', (40, 20), 'red').save(path)
        trims = []
        with mock.patch.object(wf_photos, 'mask_for', lambda im, cache=None: Image.new('L', im.size, 255)), \
             mock.patch.object(wf_photos, 'neck_up_rotation', side_effect=AssertionError('auto-rotate ran')), \
             mock.patch.object(wf_photos, 'trim_tails', lambda m, **kw: trims.append(kw) or m):
            shirt, _, r = wf_photos.cutout(path, rotate=90, trim=0.45)
            self.assertEqual(r, 90)
            self.assertGreater(shirt.height, shirt.width)  # landscape photo came out portrait
            self.assertEqual(trims, [{'below': 0.45, 'above': 0.0}])
            trims.clear()
            _, _, r = wf_photos.cutout(path, auto_rotate=False, auto_trim=False)  # non-tee profile default
            self.assertEqual((r, trims), (0, []))


class SheetAndCliTest(TmpTree):
    def test_raw_sheet_numbers_match_photos(self):
        d = wf_photos.raw_dir('X')
        os.makedirs(d)
        for n in ('a.PNG', 'b.jpg', 'c.JPG', 'd.jpeg'):  # only b, d are processed by photos()
            Image.new('RGB', (8, 8)).save(os.path.join(d, n), format='PNG' if n.endswith('PNG') else 'JPEG')
        seen = []
        with mock.patch.object(wf_photos, 'sheet', lambda paths, dst: seen.extend(paths)):
            wf_photos.review_sheet('X')
        self.assertEqual(seen, wf_photos.photos('X'))
        self.assertEqual([os.path.basename(p) for p in seen], ['b.jpg', 'd.jpeg'])

    def test_batch_rejects_order(self):
        argv = ['wf_photos', 'batch', 'T', '--stage', 'edit', '--order', '2,1']
        with mock.patch.object(sys, 'argv', argv), mock.patch.object(wf_photos, 'batch') as b, \
                mock.patch('sys.stderr'), self.assertRaises(SystemExit):
            wf_photos.main()
        b.assert_not_called()


class UploadTest(unittest.TestCase):
    """upload sends each cataloged handle to Listed/<Category>/<handle> (runbook section 1), copy only."""

    def setUp(self):
        self.tmp = tempfile.mkdtemp()
        self.edit = os.path.join(self.tmp, 'edited')
        os.makedirs(self.edit)
        self._p = [mock.patch.object(wf_photos, 'edit_dir', lambda f: self.edit),
                   mock.patch.object(wf_photos, 'REPO', self.tmp)]
        for x in self._p:
            x.start()

    def tearDown(self):
        for x in self._p:
            x.stop()
        shutil.rmtree(self.tmp)

    def test_copies_each_handle_to_listed_category(self):
        with open(os.path.join(self.edit, 'cataloged.csv'), 'w', newline='') as fh:
            fh.write('item,handle\n01,tie-dye-tee-adult-large-09\n02,tie-dye-tee-adult-large-10\n')
        with mock.patch.object(wf_photos.subprocess, 'run') as run:
            self.assertEqual(wf_photos.upload('ADULT LARGE'),
                             ['tie-dye-tee-adult-large-09', 'tie-dye-tee-adult-large-10'])
        cmds = [c.args[0] for c in run.call_args_list]
        self.assertEqual([c[len(wf_photos.RCLONE)] for c in cmds], ['copy', 'check', 'copy', 'check'])
        self.assertEqual(cmds[0][len(wf_photos.RCLONE) + 2], 'gdrive:Listed/Tie-Dye/tie-dye-tee-adult-large-09')
        self.assertEqual(cmds[0][len(wf_photos.RCLONE) + 1],
                         os.path.join(self.tmp, 'catalog', 'images', 'tie-dye-tee-adult-large-09'))
        for c in cmds:  # never a destructive rclone verb
            self.assertNotIn(c[len(wf_photos.RCLONE)], ('move', 'sync', 'delete', 'purge', 'moveto'))

    def test_refuses_before_catalog(self):
        with mock.patch.object(wf_photos.subprocess, 'run') as run, self.assertRaises(SystemExit):
            wf_photos.upload('ADULT LARGE')
        run.assert_not_called()

    def test_unknown_collection_refused(self):
        with open(os.path.join(self.edit, 'cataloged.csv'), 'w', newline='') as fh:
            fh.write('item,handle\n01,x-01\n')
        with mock.patch.object(wf_photos.subprocess, 'run') as run, self.assertRaises(SystemExit):
            wf_photos.upload('ADULT LARGE', collections='ceramics')
        run.assert_not_called()


if __name__ == '__main__':
    unittest.main()
