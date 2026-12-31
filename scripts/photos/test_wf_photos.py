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

    def test_adult_tee_prices_and_cli_overrides(self):
        for size, expected in [('SMALL', '35'), ('MEDIUM', '35'), ('LARGE', '35'), ('XL', '35'),
                               ('2XL', '35'), ('3XL', '40')]:
            with self.subTest(size):
                folder = f'ADULT {size}'
                self.edited(folder)
                wf_photos.catalog(folder)
                self.assertEqual(self.rows(self.prod)[-1]['price'], expected)
        for size in ('SMALL', '3XL'):
            folder = f'ADULT T-SHIRTS/ADULT {size}'
            self.edited(folder)
            with mock.patch.object(sys, 'argv', ['wf-photos', 'catalog', folder, '--price', '37']):
                wf_photos.main()
            self.assertEqual(self.rows(self.prod)[-1]['price'], '37')

    def test_batch_prices_each_size_separately(self):
        for size in ('2XL', '3XL'):
            os.makedirs(wf_photos.raw_dir(f'ADULT T-SHIRTS/{size}'))
            self.edited(f'ADULT T-SHIRTS/{size}')
        wf_photos.batch('ADULT T-SHIRTS', None, 'catalog')
        self.assertEqual([(r['sizes'], r['price']) for r in self.rows(self.prod)[1:]], [('2XL', '35'), ('3XL', '40')])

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


class KidsAndNewGarmentsTest(TmpTree):
    """Youth/toddler tees, rayon dresses, tapestries and hoodies: tags the site filters know, titles, handles."""

    # Every size: tag value the site must have as a tie-dye size option (scripts/category-filters.test.ts
    # checks catalog tags against lib/category-filters.ts, so a size missing there fails CI).
    CASES = [  # folder, garment (None = inferred), handle, title, Size option, tags
        ('New/Tie-Dye/YOUTH T-SHIRTS/YOUTH SMALL', None, 'tie-dye-tee-youth-small-01',
         'Tie-Dye Tee No. 01 · Youth Small', 'Youth S', 'garment:tee|size:youth-s'),
        ('New/Tie-Dye/YOUTH T-SHIRTS/YOUTH MEDIUM', None, 'tie-dye-tee-youth-medium-01',
         'Tie-Dye Tee No. 01 · Youth Medium', 'Youth M', 'garment:tee|size:youth-m'),
        ('New/Tie-Dye/YOUTH T-SHIRTS/YOUTH LARGE', None, 'tie-dye-tee-youth-large-01',
         'Tie-Dye Tee No. 01 · Youth Large', 'Youth L', 'garment:tee|size:youth-l'),
        ('New/Tie-Dye/YOUTH T-SHIRTS/YOUTH XL', None, 'tie-dye-tee-youth-x-large-01',
         'Tie-Dye Tee No. 01 · Youth X-Large', 'Youth XL', 'garment:tee|size:youth-xl'),
        ('New/Tie-Dye/TODDLER T-SHIRTS/TODDLER 2T', None, 'tie-dye-tee-toddler-2t-01',
         'Tie-Dye Tee No. 01 · Toddler 2T', '2T', 'garment:tee|size:2t'),
        ('New/Tie-Dye/TODDLER T-SHIRTS/TODDLER 3T', None, 'tie-dye-tee-toddler-3t-01',
         'Tie-Dye Tee No. 01 · Toddler 3T', '3T', 'garment:tee|size:3t'),
        ('New/Tie-Dye/TODDLER T-SHIRTS/TODDLER 4T', None, 'tie-dye-tee-toddler-4t-01',
         'Tie-Dye Tee No. 01 · Toddler 4T', '4T', 'garment:tee|size:4t'),
        ('New/Tie-Dye/TODDLER T-SHIRTS/TODDLER 5T', None, 'tie-dye-tee-toddler-5t-01',
         'Tie-Dye Tee No. 01 · Toddler 5T', '5T', 'garment:tee|size:5t'),
        ('New/Tie-Dye/RAYON DRESSES/MEDIUM', None, 'tie-dye-dress-medium-01',
         'Tie-Dye Dress No. 01 · Medium', 'M', 'garment:dress|size:m'),
        ('New/Tie-Dye/RAYON DRESSES/1X', None, 'tie-dye-dress-1x-01',
         'Tie-Dye Dress No. 01 · 1X', '1X', 'garment:dress|size:1x'),
        ('New/Tie-Dye/RAYON DRESSES/AGE 4', None, 'tie-dye-dress-age-4-01',
         'Tie-Dye Dress No. 01 · Age 4', 'Age 4', 'garment:dress|size:youth-4'),
        ('New/Tie-Dye/RAYON DRESSES/GIRLS 12', None, 'tie-dye-dress-age-12-01',
         'Tie-Dye Dress No. 01 · Age 12', 'Age 12', 'garment:dress|size:youth-12'),
        ('New/Tie-Dye/RAYON DRESSES/YOUTH LARGE', None, 'tie-dye-dress-youth-large-01',
         'Tie-Dye Dress No. 01 · Youth Large', 'Youth L', 'garment:dress|size:youth-l'),
        ('New/Tie-Dye/TAPESTRIES', None, 'tie-dye-tapestry-01', 'Tie-Dye Tapestry No. 01', '', 'garment:tapestry'),
        ('New/Tie-Dye/HOODIES/ADULT XL', None, 'tie-dye-hoodie-adult-x-large-01',
         'Tie-Dye Hoodie No. 01 · Adult X-Large', 'XL', 'garment:hoodie|size:xl'),
        ('New/Tie-Dye/YOUTH HOODIES/YOUTH SMALL', None, 'tie-dye-hoodie-youth-small-01',
         'Tie-Dye Hoodie No. 01 · Youth Small', 'Youth S', 'garment:hoodie|size:youth-s'),
    ]

    def test_rows_for_each_new_folder(self):
        for folder, garment, handle, title, option, tags in self.CASES:
            with self.subTest(folder):
                self.edited(folder)
                g = wf_photos.garment_for(folder, garment)
                (_, h), = wf_photos.catalog(folder, price=30, weight_oz=6, garment=g)
                r = self.rows(self.prod)[-1]
                self.assertEqual((h, r['title'], r['sizes'], r['tags']), (handle, title, option, tags))
                self.assertNotIn('{', r['description'])
                self.assertTrue(r['description'].startswith('One-of-a-kind hand-dyed '), r['description'])

    def test_kids_descriptions(self):
        self.edited('YOUTH T-SHIRTS/YOUTH SMALL')
        self.edited('TODDLER T-SHIRTS/TODDLER 4T')
        wf_photos.catalog('YOUTH T-SHIRTS/YOUTH SMALL', price=30, weight_oz=6, garment='youth-tee')
        wf_photos.catalog('TODDLER T-SHIRTS/TODDLER 4T', price=30, weight_oz=6, garment='toddler-tee')
        youth, toddler = self.rows(self.prod)[-2:]
        self.assertTrue(youth['description'].startswith('One-of-a-kind hand-dyed tee, youth small. '))
        self.assertTrue(toddler['description'].startswith('One-of-a-kind hand-dyed toddler tee, size 4T. '))
        alts = [a['alt'] for a in self.rows(self.alt) if a['handle'] == 'tie-dye-tee-toddler-4t-01']
        self.assertEqual(alts[1], 'Back of tie-dye toddler tee No. 01, laid flat on a wood table')

    def test_numbers_per_size_never_mix_with_adult(self):
        # fixture has tie-dye-tee-adult-small-07; youth small must start its own count at 01
        self.edited('YOUTH T-SHIRTS/YOUTH SMALL', n=2)
        added = wf_photos.catalog('YOUTH T-SHIRTS/YOUTH SMALL', price=30, weight_oz=6, garment='youth-tee')
        self.assertEqual([h for _, h in added], ['tie-dye-tee-youth-small-01', 'tie-dye-tee-youth-small-02'])

    def test_wrong_size_kind_refused(self):
        for folder, garment in [('YOUTH T-SHIRTS/YOUTH SMALL', 'tee'), ('ADULT T-SHIRTS/ADULT SMALL', 'youth-tee'),
                                ('TODDLER T-SHIRTS/TODDLER 2T', 'youth-tee'), ('ONESIES/0-3 MONTHS', 'toddler-tee'),
                                ('YOUTH SMALL', None)]:  # no type folder -> tee, and tee refuses a youth size
            with self.subTest(folder):
                self.edited(folder)
                with self.assertRaises(SystemExit):
                    wf_photos.catalog(folder, price=30, weight_oz=6, garment=wf_photos.garment_for(folder, garment))

    def test_kids_tee_defaults_with_packed_weight(self):
        for folder, expected in [('YOUTH T-SHIRTS/YOUTH SMALL', '25'), ('TODDLER T-SHIRTS/2T', '22')]:
            self.edited(folder)
            wf_photos.catalog(folder, garment=wf_photos.garment_for(folder), weight_oz=6)
            self.assertEqual(self.rows(self.prod)[-1]['price'], expected)

    def test_missing_price_or_weight_refused_before_writes(self):
        for folder in ('YOUTH T-SHIRTS/YOUTH SMALL', 'TODDLER T-SHIRTS/2T', 'RAYON DRESSES/MEDIUM',
                       'TAPESTRIES', 'HOODIES/ADULT LARGE', 'YOUTH HOODIES/YOUTH SMALL'):
            self.edited(folder)
            garment = wf_photos.garment_for(folder)
            cases = [({}, '--weight-oz')]
            if garment in ('tapestry', 'hoodie', 'youth-hoodie'):
                cases = [({}, '--price and --weight-oz'), ({'weight_oz': 6}, '--price'), ({'price': 65}, '--weight-oz')]
            for args, missing in cases:
                with self.subTest(folder=folder, args=args):
                    with self.assertRaisesRegex(SystemExit, missing + '$'):
                        wf_photos.catalog(folder, garment=garment, **args)
                    with mock.patch.object(wf_photos, 'catalog') as catalog:
                        with self.assertRaisesRegex(SystemExit, missing + '$'):
                            wf_photos.batch(folder, None, 'catalog', **args)
                        catalog.assert_not_called()
                    self.assertFalse(os.path.exists(os.path.join(wf_photos.edit_dir(folder), 'cataloged.csv')))
        self.assertEqual((len(self.rows(self.prod)), len(self.rows(self.alt))), (1, 1))
        self.assertEqual(os.listdir(os.path.join(self.repo, 'catalog', 'images')), [])

    def test_batch_infers_toddler_tee_price(self):
        for size in ('TODDLER 2T', 'TODDLER 4T'):
            os.makedirs(os.path.join(wf_photos.raw_dir('TODDLER T-SHIRTS'), size))
            self.edited(f'TODDLER T-SHIRTS/{size}')
        with self.assertRaisesRegex(SystemExit, '--weight-oz'):
            wf_photos.batch('TODDLER T-SHIRTS', None, 'catalog')
        wf_photos.batch('TODDLER T-SHIRTS', None, 'catalog', weight_oz=5)
        got = [(r['handle'], r['price'], r['tags']) for r in self.rows(self.prod)[1:]]
        self.assertEqual(got, [('tie-dye-tee-toddler-2t-01', '22', 'garment:tee|size:2t'),
                               ('tie-dye-tee-toddler-4t-01', '22', 'garment:tee|size:4t')])

    def test_batch_tapestries_without_size_folders(self):
        self.edited('TAPESTRIES', n=2)
        wf_photos.batch('TAPESTRIES', None, 'catalog', price=65, weight_oz=12)
        self.assertEqual([r['handle'] for r in self.rows(self.prod)[1:]], ['tie-dye-tapestry-01', 'tie-dye-tapestry-02'])
        self.assertEqual([r['price'] for r in self.rows(self.prod)[1:]], ['65', '65'])

    def test_tapestry_prices_without_size_option_or_tag(self):
        for price in ('65', '85', '120'):
            folder = f'{price}/TAPESTRIES'
            self.edited(folder)
            argv = ['wf-photos', 'catalog', folder, '--price', price, '--weight-oz', '12']
            with mock.patch.object(sys, 'argv', argv):
                wf_photos.main()
            r = self.rows(self.prod)[-1]
            self.assertEqual((r['price'], r['sizes'], r['tags']), (price, '', 'garment:tapestry'))

    def test_dress_prices_by_size_kind(self):
        self.edited('RAYON DRESSES/MEDIUM')
        self.edited('RAYON DRESSES/AGE 6')
        wf_photos.catalog('RAYON DRESSES/MEDIUM', weight_oz=10, garment='dress')
        wf_photos.catalog('RAYON DRESSES/AGE 6', weight_oz=8, garment='dress')
        adult, kids = self.rows(self.prod)[-2:]
        self.assertEqual((adult['handle'], adult['price']), ('tie-dye-dress-medium-01', '50'))
        self.assertEqual((kids['handle'], kids['price']), ('tie-dye-dress-age-6-01', '35'))
        self.edited('RAYON DRESSES/LARGE')
        wf_photos.catalog('RAYON DRESSES/LARGE', price=65, weight_oz=10, garment='dress')
        self.assertEqual(self.rows(self.prod)[-1]['price'], '65', '--price still wins')
        self.edited('RAYON DRESSES/SMALL')
        with self.assertRaises(SystemExit):  # weight still unset
            wf_photos.catalog('RAYON DRESSES/SMALL', garment='dress')

    def test_type_folders_map_to_profiles(self):
        for folder, want in [('New/Tie-Dye/ADULT T-SHIRTS/ADULT LARGE', 'tee'),
                             ('New/Tie-Dye/YOUTH T-SHIRTS', 'youth-tee'), ('TODDLER T-SHIRTS/TODDLER 5T', 'toddler-tee'),
                             ('RAYON DRESSES', 'dress'), ('DRESSES/AGE 8', 'dress'), ('New/Tie-Dye/TAPESTRIES', 'tapestry'),
                             ('ADULT LONG SLEEVE /SMALL', 'long-sleeve'), ('LONG SLEEVE CROP TOP /MEDIUM ', 'long-sleeve-crop-top'),
                             ('ONESIES/12 MONTHS ', 'onesie'), ('HOODIES/ADULT XL', 'hoodie'), ('ADULT SMALL', 'tee')]:
            self.assertEqual(wf_photos.garment_for(folder), want, folder)
        self.assertEqual(wf_photos.garment_for('YOUTH T-SHIRTS', 'tee'), 'tee', '--garment wins')
        self.assertTrue(set(wf_photos.TYPE_FOLDERS.values()) <= set(wf_photos.PROFILES))


class ParseSizeTest(unittest.TestCase):
    def test_folder_names(self):
        for name, want in [('ADULT SMALL', ('S', 'Small')), ('ADULT LONG SLEEVE /MEDIUM ', ('M', 'Medium')),
                           ('X/XL', ('XL', 'X-Large')), ('ADULT 2XL', ('2XL', '2X-Large')),
                           ('ONESIE 0-3 MONTHS', ('0-3M', '0-3 Months')), ('ONESIES/12 MONTHS', ('12M', '12 Months')),
                           ('YOUTH SMALL', ('YOUTH-S', 'Youth Small')), ('YOUTH T-SHIRTS/YOUTH XL', ('YOUTH-XL', 'Youth X-Large')),
                           ('AGE 6', ('YOUTH-6', 'Age 6')), ("GIRL'S AGE 10", ('YOUTH-10', 'Age 10')),
                           ('DRESSES/1X', ('1X', '1X')),
                           ('TODDLER 2T', ('2T', '2T')), ('TODDLER T-SHIRTS/TODDLER 5T', ('5T', '5T')), ('4T', ('4T', '4T'))]:
            self.assertEqual(wf_photos.parse_size(name), want, name)

    def test_unknown_exits(self):
        for name in ('BRACELETS', 'YOUTH 2XL', 'TODDLER 6T', 'TAPESTRIES', 'AGE 5', 'AGE 14'):
            with self.subTest(name), self.assertRaises(SystemExit):
                wf_photos.parse_size(name)

    def test_size_word(self):
        self.assertEqual(wf_photos.size_word('M'), 'Medium')
        self.assertEqual(wf_photos.size_word('6-9M'), '6-9 Months')
        self.assertEqual(wf_photos.size_word('YOUTH-M'), 'Youth Medium')
        self.assertEqual(wf_photos.size_word('3T'), '3T')
        self.assertEqual(wf_photos.size_word('YOUTH-8'), 'Age 8')
        self.assertEqual(wf_photos.size_option('YOUTH-8'), 'Age 8')
        self.assertEqual(wf_photos.size_option('YOUTH-S'), 'Youth S')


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
