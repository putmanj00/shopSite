#!/usr/bin/env python3
"""Wildenflower product-photo pipeline.

Drive (phone uploads) -> cut out shirt -> place on wood backdrop -> close-up ->
upload edited set to Drive -> sort into catalog/images/<handle>/ + CSV rows.

One garment type at a time. --garment is read from the Drive type folder (TYPE_FOLDERS: ADULT T-SHIRTS
-> tee, YOUTH T-SHIRTS -> youth-tee, TODDLER T-SHIRTS -> toddler-tee, RAYON DRESSES -> dress,
TAPESTRIES -> tapestry, HOODIES -> hoodie, ...) or given; profiles: see PROFILES.

    wf-photos batch "ADULT LONG SLEEVE " --garment long-sleeve --stage raw      # pull + raw sheets per size
    wf-photos batch "ADULT LONG SLEEVE " --garment long-sleeve --stage edit     # process + edited sheets
    wf-photos batch "ADULT LONG SLEEVE " --garment long-sleeve --stage catalog  # catalog/ + CSV rows

Single folder steps still work:

    wf-photos pull    "ADULT SMALL"        # Drive folder -> ~/wildenflower-photos/raw/<folder>/
    wf-photos sheet   "ADULT SMALL" [--edited]   # numbered contact sheet -> ~/wildenflower-photos/review/
    wf-photos process "ADULT SMALL"        # -> ~/wildenflower-photos/edited/<folder>/
    wf-photos upload  "ADULT SMALL"        # after catalog -> Drive Listed/Tie-Dye/<handle>/
    wf-photos catalog "ADULT SMALL"        # size from folder name; price/weight from the profile

Sidecars (optional): raw/<folder>/overrides.csv (file,rotate,trim) and
edited/<folder>/tags.csv (item,tags,design). Photos are shot in pairs per shirt
(front, then back), in time order. See scripts/photos/README.md.
"""
import argparse
import csv
import glob
import os
import re
import shutil
import subprocess
import sys

import numpy as np
from PIL import Image, ImageEnhance, ImageFilter, ImageOps

HOME = os.path.expanduser('~/wildenflower-photos')
REPO = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
DRIVE_FOLDER_ID = '1CbUNv8g8jILRNoGpZTx9CsxHhNZMdHAy'  # business "Wildenflower" photo folder
RCLONE = ['rclone', '--drive-root-folder-id', DRIVE_FOLDER_ID]
BACKDROP = os.path.join(HOME, 'assets', 'wood_backdrop.jpg')
TW, TH = 2000, 2500  # 4:5, matches product cards
SHIRT_FILL = 0.86
SIZE_WORDS = {'XS': 'X-Small', 'S': 'Small', 'M': 'Medium', 'L': 'Large', 'XL': 'X-Large', '1X': '1X',
              '2XL': '2X-Large', '3XL': '3X-Large'}
SIZE_NAMES = {'X-SMALL': 'XS', 'XS': 'XS', 'SMALL': 'S', 'S': 'S', 'MEDIUM': 'M', 'M': 'M', 'LARGE': 'L', 'L': 'L',
              'X-LARGE': 'XL', 'XL': 'XL', '2XL': '2XL', 'XXL': '2XL', '2X-LARGE': '2XL', '3XL': '3XL', 'XXXL': '3XL', '3X-LARGE': '3XL', '1X': '1X'}
# Kids' sizes the site filter knows (lib/category-filters.ts, lib/filter-ui.ts). A size outside these
# would make a tag no filter option matches, so the tool refuses it instead.
YOUTH_CODES = ('S', 'M', 'L', 'XL')
YOUTH_AGE_CODES = ('4', '6', '8', '10', '12')  # girls' dresses are sized by age (supplier: "Age 4" ... "Age 12")
TODDLER_CODES = ('2T', '3T', '4T', '5T')

# Size codes (the products.csv `sizes` column; tag = size:<code lower>):
#   adult   S, M, L, XL, 1X, 2XL, 3XL  tag size:s ...       (unchanged since launch; 1X = dresses)
#   youth   YOUTH-S ... YOUTH-XL       tag size:youth-s ...  (kept apart from adult size:s)
#           YOUTH-4 ... YOUTH-12       tag size:youth-4 ...  (by age: girls' dresses; option "Age 4")
#   toddler 2T, 3T, 4T, 5T             tag size:2t ...       (unambiguous already)
#   baby    0-3M ... 24M               tag size:0-3m ...

# One entry per garment type. Handles: <stem>-<size word slug>-NN (no size: <stem>-NN).
# Titles: "<noun> No. NN · <size_label>". size_label/desc take {w} = size word ("Small", "Youth Small",
# "2T", "0-3 Months"; lower-cased in desc) and {W} = the same word as written. short = noun in alt text.
# tag = the garment:<tag> value (default: the profile key), so youth and toddler tees stay garment:tee.
# sizes = size kinds the garment comes in; () = no size (one piece, no Size option, no size: tag).
# Catalog requires --price or --weight-oz for any value still None after applying defaults.
# price_by_size: exact size override (e.g. 3XL), used first unless --price is given.
# price_by_kind: price per size kind (adult/youth/...), used next, before the base price.
# auto_rotate: sleeve-width heuristic (works for tees only). trim: default trim_tails on every photo.
# Per-photo rotate/trim go in raw/<folder>/overrides.csv instead (see README).
_EVERY = 'Every {piece} is folded, tied and dyed by hand, so no two come out alike.'
PROFILES = {
    'tee': dict(stem='tie-dye-tee-adult', noun='Tie-Dye Tee', short='tee', size_label='Adult {w}',
                desc='One-of-a-kind hand-dyed tee, adult {w}. ' + _EVERY.format(piece='shirt'),
                price=35, price_by_size={'3XL': 40}, weight_oz=8, auto_rotate=True, trim=True, sizes=('adult',)),
    'youth-tee': dict(stem='tie-dye-tee', noun='Tie-Dye Tee', short='youth tee', size_label='{W}', tag='tee',
                      desc='One-of-a-kind hand-dyed tee, {w}. ' + _EVERY.format(piece='shirt'),
                      price=25, weight_oz=None, auto_rotate=True, trim=True, sizes=('youth',)),
    'toddler-tee': dict(stem='tie-dye-tee-toddler', noun='Tie-Dye Tee', short='toddler tee', size_label='Toddler {W}',
                        tag='tee', desc='One-of-a-kind hand-dyed toddler tee, size {W}. ' + _EVERY.format(piece='shirt'),
                        price=22, weight_oz=None, auto_rotate=True, trim=True, sizes=('toddler',)),
    'long-sleeve': dict(stem='tie-dye-long-sleeve-adult', noun='Tie-Dye Long Sleeve', short='long sleeve',
                        size_label='Adult {w}',
                        desc='One-of-a-kind hand-dyed long-sleeve tee, adult {w}. ' + _EVERY.format(piece='piece'),
                        price=45, weight_oz=10, auto_rotate=False, trim=False, sizes=('adult',)),
    'long-sleeve-crop-top': dict(stem='tie-dye-long-sleeve-crop-top', noun='Tie-Dye Long Sleeve Crop Top',
                                 short='crop top', size_label='{w}',
                                 desc='One-of-a-kind hand-dyed long-sleeve crop top, size {w}. ' + _EVERY.format(piece='piece'),
                                 price=45, weight_oz=8, auto_rotate=False, trim=False, sizes=('adult',)),
    'onesie': dict(stem='tie-dye-onesie', noun='Tie-Dye Onesie', short='onesie', size_label='{w}',
                   desc='One-of-a-kind hand-dyed baby onesie, short sleeves, size {w}. ' + _EVERY.format(piece='piece'),
                   price=20, weight_oz=4, auto_rotate=False, trim=False, sizes=('baby',)),
    # Drive folder RAYON DRESSES holds every dress (James, Dec 30: "put the rayon under dresses"). Not every
    # blank is rayon, so the copy says dress. Sized like kids' tees: adult S-1X, girls' by age (YOUTH-4 ...).
    'dress': dict(stem='tie-dye-dress', noun='Tie-Dye Dress', short='dress', size_label='{W}',
                  desc='One-of-a-kind hand-dyed dress, size {W}. ' + _EVERY.format(piece='dress'),
                  # James approved Dec 31: adult $50, kids $35, rayon $65.
                  # simple: One dress profile cannot identify rayon. Pass --price 65 for rayon.
                  # Split out a profile or folder if rayon batches become frequent.
                  price=None, price_by_kind={'adult': 50, 'youth': 35}, weight_oz=None, auto_rotate=False, trim=False, sizes=('adult', 'youth')),
    'tapestry': dict(stem='tie-dye-tapestry', noun='Tie-Dye Tapestry', short='tapestry', size_label=None,
                     desc='One-of-a-kind hand-dyed tapestry. ' + _EVERY.format(piece='tapestry'),
                     # Small (60" x 34") --price 65, medium (72" x 40") --price 85, large (82" x 44") --price 120.
                     # simple: Pass --price per size. Add size folders and tags if James wants size filtering.
                     price=None, weight_oz=None, auto_rotate=False, trim=False, sizes=()),
    'hoodie': dict(stem='tie-dye-hoodie-adult', noun='Tie-Dye Hoodie', short='hoodie', size_label='Adult {w}',
                   desc='One-of-a-kind hand-dyed hoodie, adult {w}. ' + _EVERY.format(piece='piece'),
                   price=None, weight_oz=None, auto_rotate=False, trim=False, sizes=('adult',)),
    'youth-hoodie': dict(stem='tie-dye-hoodie', noun='Tie-Dye Hoodie', short='youth hoodie', size_label='{W}',
                         tag='hoodie', desc='One-of-a-kind hand-dyed hoodie, {w}. ' + _EVERY.format(piece='piece'),
                         price=None, weight_oz=None, auto_rotate=False, trim=False, sizes=('youth',)),
}

# Drive type folder (New/Tie-Dye/<TYPE>/, or the older root folders) -> profile, so batch needs no --garment.
TYPE_FOLDERS = {
    'ADULT T-SHIRTS': 'tee', 'YOUTH T-SHIRTS': 'youth-tee', 'TODDLER T-SHIRTS': 'toddler-tee',
    'ADULT LONG SLEEVE': 'long-sleeve', 'LONG SLEEVE CROP TOP': 'long-sleeve-crop-top', 'ONESIES': 'onesie',
    'RAYON DRESSES': 'dress', 'DRESSES': 'dress', 'TAPESTRIES': 'tapestry',
    'HOODIES': 'hoodie', 'ADULT HOODIES': 'hoodie', 'YOUTH HOODIES': 'youth-hoodie',
}


def garment_for(folder, garment=None):
    """--garment if given, else the profile of the first known type folder in the path
    ('New/Tie-Dye/YOUTH T-SHIRTS/YOUTH SMALL' -> 'youth-tee'), else 'tee' (the old default;
    the size check in resolve_size still refuses a youth or toddler folder for it)."""
    if garment:
        return garment
    for part in folder.split('/'):
        g = TYPE_FOLDERS.get(part.strip().upper())
        if g:
            return g
    return 'tee'


def parse_size(folder):
    """Size code + word from a size folder name: 'ADULT LONG SLEEVE /MEDIUM ' -> ('M', 'Medium'),
    'ONESIE 0-3 MONTHS' -> ('0-3M', '0-3 Months'), 'YOUTH SMALL' -> ('YOUTH-S', 'Youth Small'),
    'TODDLER 2T' -> ('2T', '2T'). Unknown -> exit (pass --size)."""
    name = folder.rstrip('/').split('/')[-1].strip().upper()
    m = re.search(r'(\d+(?:-\d+)?)\s*MONTHS?$', name)
    if m:
        return f'{m.group(1)}M', f'{m.group(1)} Months'
    m = re.search(r"(?:^|\s)(?:AGE|YOUTH|GIRLS?|GIRL'S)(?:\s+AGE)?\s+(\d+)$", name)
    if m:
        if m.group(1) not in YOUTH_AGE_CODES:
            sys.exit(f'age size {m.group(1)} in {folder!r} is not one the site knows ({", ".join(YOUTH_AGE_CODES)})')
        return f'YOUTH-{m.group(1)}', f'Age {m.group(1)}'
    m = re.search(r'(?:^|\s)(\d+T)$', name)
    if m:
        if m.group(1) not in TODDLER_CODES:
            sys.exit(f'toddler size {m.group(1)} in {folder!r} is not one the site knows ({", ".join(TODDLER_CODES)})')
        return m.group(1), m.group(1)
    words = name.split()
    code = SIZE_NAMES.get(words[-1] if words else '')
    if not code:
        sys.exit(f'cannot tell the size from folder {folder!r}; pass --size')
    if 'YOUTH' in words[:-1]:
        if code not in YOUTH_CODES:
            sys.exit(f'youth size {code} in {folder!r} is not one the site knows ({", ".join(YOUTH_CODES)})')
        return f'YOUTH-{code}', f'Youth {SIZE_WORDS[code]}'
    return code, SIZE_WORDS[code]


def size_kind(code):
    if re.fullmatch(r'\d+(?:-\d+)?M', code):
        return 'baby'
    if re.fullmatch(r'\d+T', code):
        return 'toddler'
    if code.startswith('YOUTH-'):
        return 'youth'
    return 'adult'


def size_word(code):
    m = re.fullmatch(r'(\d+(?:-\d+)?)M', code)
    if m:
        return f'{m.group(1)} Months'
    if code.startswith('YOUTH-'):
        return f'Age {code[6:]}' if code[6:].isdigit() else f'Youth {SIZE_WORDS.get(code[6:], code[6:])}'
    return SIZE_WORDS.get(code, code)


def size_option(code):
    """Shopify Size option value a shopper sees: 'S', '1X', '2T', '0-3M', 'Youth S', 'Age 4'."""
    if code.startswith('YOUTH-'):
        return f'Age {code[6:]}' if code[6:].isdigit() else f'Youth {code[6:]}'
    return code


def resolve_size(folder, garment, size=None):
    """(code, word) for folder under garment's profile, or (None, None) for a garment with no size.
    Refuses a size kind the garment does not come in (an adult folder under youth-tee, a youth one under tee)."""
    prof = PROFILES[garment]
    if not prof['sizes']:
        if size:
            sys.exit(f'{garment} has no size; drop --size')
        return None, None
    code, word = (size.upper(), size_word(size.upper())) if size else parse_size(folder)
    kind = size_kind(code)
    if kind not in prof['sizes']:
        sys.exit(f'{folder!r} is a {kind} size ({code}) but {garment} comes in {"/".join(prof["sizes"])} sizes; '
                 f'pass the right --garment')
    return code, word


def read_rows(path):
    if not os.path.exists(path):
        return []
    with open(path, newline='') as fh:
        return list(csv.DictReader(fh))


def load_overrides(folder):
    """raw/<folder>/overrides.csv: file,rotate,trim. rotate (PIL degrees CCW) replaces auto-rotate;
    trim = trim_tails 'below' fraction (e.g. 0.45) for a shoe/knee joined to the hem."""
    path = os.path.join(raw_dir(folder), 'overrides.csv')
    names = {os.path.basename(f) for f in photos(folder)}
    out = {}
    for r in read_rows(path):
        f = (r.get('file') or '').strip()
        if f not in names:
            sys.exit(f'{path}: no photo named {f!r} in {raw_dir(folder)}')
        rot, trim = (r.get('rotate') or '').strip(), (r.get('trim') or '').strip()
        if rot and int(rot) not in (0, 90, -90, 180, 270):
            sys.exit(f'{path}: rotate for {f} must be 0, 90, -90 or 180')
        out[f] = (int(rot) if rot else None, float(trim) if trim else None)
    return out


def load_tags(folder):
    """edited/<folder>/tags.csv: item,tags,design. item = edited shirt number (01, 02, ...);
    tags = extra '|'-joined tags (design:, color:); design = words for the alt text."""
    return {f"{int(r['item']):02d}": ((r.get('tags') or '').strip(), (r.get('design') or '').strip())
            for r in read_rows(os.path.join(edit_dir(folder), 'tags.csv')) if (r.get('item') or '').strip()}


def raw_dir(folder): return os.path.join(HOME, 'raw', folder)
def edit_dir(folder): return os.path.join(HOME, 'edited', folder)
def slug(s): return re.sub(r'[^a-z0-9]+', '-', s.lower()).strip('-')


def photos(folder):
    return sorted(glob.glob(os.path.join(raw_dir(folder), '*.jpg')) + glob.glob(os.path.join(raw_dir(folder), '*.jpeg')))


# ---------- pull / upload ----------
def pull(folder):
    os.makedirs(raw_dir(folder), exist_ok=True)
    subprocess.run(RCLONE + ['copy', f'gdrive:{folder}', raw_dir(folder), '--transfers', '4'], check=True)
    print(f'pulled {len(photos(folder))} photos -> {raw_dir(folder)}')


# Drive folder per site collection (runbook: Listed/<Category>/<handle>/, Sold/<Category>/<handle>/).
# Keep in step with CATEGORY_FOLDERS in lib/drive-sold-sync.ts.
CATEGORY_FOLDERS = {'tie-dye': 'Tie-Dye', 'leather': 'Leather', 'jewelry': 'Jewelry',
                    'crystals': 'Crystals', 'artwork': 'Artwork'}


def upload(folder, collections='tie-dye'):
    """Copy each cataloged item's photos (catalog/images/<handle>/) to Drive Listed/<Category>/<handle>/.
    Needs edited/<folder>/cataloged.csv, so run catalog first. Copy only: nothing on Drive is removed."""
    marker = os.path.join(edit_dir(folder), 'cataloged.csv')
    if not os.path.exists(marker):
        sys.exit(f'{marker} not found: run catalog first (upload sends the photos under their handles)')
    category = CATEGORY_FOLDERS.get(collections.split('|')[0].strip())
    if not category:
        sys.exit(f'no Drive category for collection {collections!r}; known: {", ".join(CATEGORY_FOLDERS)}')
    with open(marker, newline='') as fh:
        handles = [r['handle'] for r in csv.DictReader(fh)]
    for h in handles:
        src, dest = os.path.join(REPO, 'catalog', 'images', h), f'gdrive:Listed/{category}/{h}'
        subprocess.run(RCLONE + ['copy', src, dest, '--transfers', '4'], check=True)
        subprocess.run(RCLONE + ['check', src, dest, '--one-way'], check=True)
        print(f'uploaded {h} -> Drive "Listed/{category}/{h}"')
    return handles


# ---------- processing ----------
# BiRefNet traces light/white fabric far better than u2net (which lost half a white
# tee and grabbed a shoe on the XL batch, 2026-12-08) but is ~10x slower on Brain's
# CPU and picks up stray bits (cable, shoe, outlet tip) — clean_mask removes those.
MASK_MODEL = os.environ.get('WF_MASK_MODEL', 'birefnet-general-lite')
_session = None


def clean_mask(m):
    """Keep only the shirt: largest blob, thin spikes (outlet tip, cable) trimmed, holes filled."""
    from scipy import ndimage
    a = np.array(m)
    b = a > 128
    k = max(3, int(min(b.shape) * 0.02))
    disk = np.hypot(*np.ogrid[-k:k + 1, -k:k + 1]) <= k
    # Opening cuts thin links (cable, outlet tip) so feet/shoes become separate blobs;
    # keep the biggest (the shirt), then grow back to the real edge without the rest.
    core = ndimage.binary_opening(b, structure=disk)
    lab, n = ndimage.label(core)
    if n > 1:
        sizes = ndimage.sum(core, lab, range(1, n + 1))
        core = lab == (int(np.argmax(sizes)) + 1)
    b = b & ndimage.binary_dilation(core, structure=disk)
    b = ndimage.binary_fill_holes(b)
    return Image.fromarray(np.where(b, np.maximum(a, 1), 0).astype('uint8'))


def mask_cache_path(out, path):
    """Cache file for path's raw mask. Keyed by model + the photo's content hash, so a
    re-shot or edited photo under the same name gets a fresh mask, never a stale one."""
    import hashlib
    with open(path, 'rb') as fh:
        digest = hashlib.sha1(fh.read()).hexdigest()[:12]
    stem = os.path.basename(path).rsplit('.', 1)[0]
    return os.path.join(out, '.masks', MASK_MODEL, f'{stem}-{digest}.png')


def mask_for(im, cache=None):
    """Shirt mask at im's size. cache: optional PNG path reused across runs."""
    global _session
    if cache and os.path.exists(cache):  # cache holds the model's mask; cleaning is cheap, redo it
        return clean_mask(Image.open(cache).convert('L')).resize(im.size, Image.LANCZOS)
    from rembg import new_session, remove
    if _session is None:
        import onnxruntime as ort
        # Arena off: with onnxruntime's default CPU arena, RSS ratchets up per photo
        # (7.6 GB after 1, 12.4 GB after 2 on Brain) and earlyoom kills the job. Off, it
        # drops back to ~0.9 GB between photos; peak ~7 GB during one inference, same speed.
        opts = ort.SessionOptions()
        opts.enable_cpu_mem_arena = False
        _session = new_session(MASK_MODEL, sess_opts=opts)
    sm = im.copy()
    sm.thumbnail((1024, 1024))
    raw = remove(sm, session=_session, only_mask=True)
    if cache:
        os.makedirs(os.path.dirname(cache), exist_ok=True)
        raw.save(cache)
    return clean_mask(raw).resize(im.size, Image.LANCZOS)


def neck_up_rotation(m):
    """Degrees to rotate so the collar/sleeve end of the shirt points up.

    The sleeve end of a flat T-shirt is wider than the hem end, so compare the
    mask's width across the first vs last third along its long axis.
    """
    # A flat tee is about as wide as tall, so the shirt's own aspect can't say
    # "sideways"; the photo's can: her landscape shots are of sideways shirts.
    a = np.array(m.resize((m.width // 8, m.height // 8))) > 128
    ys, xs = np.where(a)
    a = a[ys.min():ys.max() + 1, xs.min():xs.max() + 1]
    if m.width > m.height:  # sideways: compare left vs right thirds (column heights)
        w = a.sum(0)
        third = len(w) // 3
        return 90 if w[-third:].max() > w[:third].max() else -90  # right end wider -> neck right -> rotate CCW
    w = a.sum(1)
    third = len(w) // 3
    return 0 if w[:third].max() >= w[-third:].max() else 180


def trim_tails(m, below=0.3, above=0.12):
    """Cut off things touching the top/bottom of an upright tee (a shoe or knee at the
    hem, an outlet at the collar). From the widest row (sleeves), scan down to the first
    row narrower than below x that width (the gap under the hem) and drop all rows past
    it; likewise up, with a lower bar so sloped shoulder tips are kept."""
    a = np.array(m)
    w = (a > 128).sum(1)
    if not w.any():
        return m
    peak = int(np.argmax(w))
    down = np.where(w[peak:] < below * w[peak])[0]
    if len(down):
        a[peak + down[0]:] = 0
    up = np.where(w[:peak][::-1] < above * w[peak])[0]
    if len(up):
        a[:peak - up[0]] = 0
    return Image.fromarray(a)


def cutout(path, cache=None, rotate=None, trim=None, auto_rotate=True, auto_trim=True):
    """rotate/trim: per-photo overrides (None = profile default via auto_rotate/auto_trim)."""
    im = ImageOps.exif_transpose(Image.open(path)).convert('RGB')
    m = mask_for(im, cache)
    r = rotate if rotate is not None else (neck_up_rotation(m) if auto_rotate else 0)
    if r:
        im, m = im.rotate(r, expand=True), m.rotate(r, expand=True)
    if trim is not None:
        m = trim_tails(m, below=trim, above=0.0)
    elif auto_trim:
        m = trim_tails(m)
    im = ImageEnhance.Contrast(ImageEnhance.Color(im).enhance(1.08)).enhance(1.05)
    a = np.array(m) > 128
    ys, xs = np.where(a.any(1))[0], np.where(a.any(0))[0]
    box = (xs.min(), ys.min(), xs.max(), ys.max())
    return im.crop(box), m.crop(box).filter(ImageFilter.GaussianBlur(1.5)), r


def on_wood(shirt, smask, backdrop):
    s = min(TW * SHIRT_FILL / shirt.width, TH * SHIRT_FILL / shirt.height)
    sw, sh = int(shirt.width * s), int(shirt.height * s)
    shirt, smask = shirt.resize((sw, sh), Image.LANCZOS), smask.resize((sw, sh), Image.LANCZOS)
    can = backdrop.copy()
    px, py = (TW - sw) // 2, (TH - sh) // 2
    shadow = Image.new('L', (TW, TH), 0)
    shadow.paste(smask, (px + 12, py + 20))
    shadow = shadow.filter(ImageFilter.GaussianBlur(24)).point(lambda v: int(v * 0.45))
    can = Image.composite(Image.new('RGB', (TW, TH), (25, 22, 20)), can, shadow)
    can.paste(shirt, (px, py), smask)
    return can


def closeup(shirt):
    """Center-of-design detail crop (4:5) from the full-res front cutout."""
    w = int(shirt.width * 0.55)
    h = int(w * 1.25)
    h = min(h, int(shirt.height * 0.8))
    w = int(h * 0.8)
    cx, cy = shirt.width // 2, int(shirt.height * 0.52)
    c = shirt.crop((cx - w // 2, cy - h // 2, cx + w // 2, cy + h // 2))
    if c.width > 1600:
        c = c.resize((1600, 2000), Image.LANCZOS)
    return c


def process(folder, per_shirt=2, order=None, garment='tee'):
    prof = PROFILES[garment]
    overrides = load_overrides(folder)
    fs = photos(folder)
    if order:  # 1-based positions in name-sorted order, regrouped front,back,front,back...
        idx = [int(x) for x in order.split(',')]
        if sorted(idx) != list(range(1, len(fs) + 1)):
            sys.exit(f'--order must list each of 1..{len(fs)} exactly once')
        fs = [fs[i - 1] for i in idx]
    if not fs:
        sys.exit(f'no photos in {raw_dir(folder)} (run pull first)')
    if len(fs) % per_shirt:
        sys.exit(f'{len(fs)} photos is not a multiple of {per_shirt} per shirt; fix the folder first')
    out = edit_dir(folder)
    os.makedirs(out, exist_ok=True)
    bd = Image.open(BACKDROP).convert('RGB').resize((TW, TH), Image.LANCZOS)
    for i, f in enumerate(fs):
        shirt_no, view = i // per_shirt + 1, i % per_shirt + 1
        base = f'{shirt_no:02d}-{view}'
        cache = mask_cache_path(out, f)
        rot_o, trim_o = overrides.get(os.path.basename(f), (None, None))
        shirt, smask, rot = cutout(f, cache, rot_o, trim_o, prof['auto_rotate'], prof['trim'])
        on_wood(shirt, smask, bd).save(os.path.join(out, f'{base}.jpg'), quality=90)
        if view == 1:
            closeup(shirt).save(os.path.join(out, f'{shirt_no:02d}-{per_shirt + 1}.jpg'), quality=90)
        print(f'{os.path.basename(f)} -> shirt {shirt_no:02d} view {view} (rotated {rot})')
    print(f'edited -> {out}  ({len(fs) // per_shirt} shirts)')


# ---------- review sheets ----------
def sheet(paths, dst, cols=4, t=300):
    """Numbered contact sheet of paths, in the order given (number = 1-based position)."""
    from PIL import ImageDraw
    if not paths:
        sys.exit(f'no images for {dst}')
    rows = (len(paths) + cols - 1) // cols
    out = Image.new('RGB', (cols * t, rows * (t + 20)), 'white')
    d = ImageDraw.Draw(out)
    for i, path in enumerate(paths):
        im = ImageOps.exif_transpose(Image.open(path))
        size = im.size
        im.thumbnail((t, t))
        x, y = (i % cols) * t, (i // cols) * (t + 20)
        out.paste(im, (x, y))
        d.text((x + 2, y + t + 3), f'{i + 1} {os.path.basename(path)} {size[0]}x{size[1]}', fill='black')
    os.makedirs(os.path.dirname(dst), exist_ok=True)
    out.save(dst, quality=85)
    print(f'sheet ({len(paths)}) -> {dst}')


def review_sheet(folder, edited=False):
    """Raw sheet shows exactly photos(folder), so its numbers are the positions --order and process use."""
    if edited:
        out = edit_dir(folder)
        paths = sorted(os.path.join(out, f) for f in os.listdir(out) if re.match(r'\d+-\d\.jpg$', f)) if os.path.isdir(out) else []
    else:
        paths = photos(folder)
    sheet(paths, os.path.join(HOME, 'review', f'{slug(folder)}-{"edited" if edited else "raw"}.jpg'))


# ---------- catalog ----------
def append_rows(path, fields, rows):
    """Append only: the CSVs mix CRLF/LF rows, so a full rewrite would churn every line."""
    with open(path, 'rb') as fh:
        fh.seek(0, os.SEEK_END)
        if fh.tell():
            fh.seek(-1, os.SEEK_END)
            needs_nl = fh.read(1) != b'\n'
        else:
            needs_nl = False
    with open(path, 'a', newline='') as fh:
        if needs_nl:
            fh.write('\r\n')
        csv.DictWriter(fh, fieldnames=fields).writerows(rows)


def catalog_values(garment, size, price, weight_oz):
    """Resolve and validate a folder's price and packed weight before catalog writes."""
    prof = PROFILES[garment]
    if price is None and size is not None:
        price = prof.get('price_by_size', {}).get(size)
        if price is None:
            price = prof.get('price_by_kind', {}).get(size_kind(size))
    if price is None:
        price = prof['price']
    if weight_oz is None:
        weight_oz = prof['weight_oz']
    missing = [flag for flag, value in (('--price', price), ('--weight-oz', weight_oz)) if value is None]
    if missing:
        sys.exit(f'{garment} requires {" and ".join(missing)}')
    return price, weight_oz


def catalog(folder, size=None, price=None, weight_oz=None, collections='tie-dye', per_shirt=2, garment='tee'):
    """Copy edited/<folder> into catalog/images/<handle>/ and append products.csv + alt.csv rows.
    Numbers on from the highest existing handle for that garment+size. Writes edited/<folder>/cataloged.csv
    and refuses to run again on the same folder (delete that file, the rows and images to redo)."""
    prof = PROFILES[garment]
    out = edit_dir(folder)
    marker = os.path.join(out, 'cataloged.csv')
    if os.path.exists(marker):
        sys.exit(f'{folder!r} already cataloged (see {marker}); refusing to add it twice')
    shirts = sorted({f.split('-')[0] for f in os.listdir(out) if re.match(r'\d+-\d\.jpg$', f)}) if os.path.isdir(out) else []
    if not shirts:
        sys.exit(f'nothing in {out} (run process first)')
    size, word = resolve_size(folder, garment, size)
    price, weight_oz = catalog_values(garment, size, price, weight_oz)
    tags = load_tags(folder)
    prod_csv, alt_csv = os.path.join(REPO, 'catalog', 'products.csv'), os.path.join(REPO, 'catalog', 'alt.csv')
    with open(prod_csv, newline='') as fh:
        rdr = csv.DictReader(fh)
        fields, taken = rdr.fieldnames, {r['handle'] for r in rdr}
    prefix = f"{prof['stem']}-{slug(word)}-" if word else f"{prof['stem']}-"
    n = max([int(h[len(prefix):]) for h in taken if h.startswith(prefix) and h[len(prefix):].isdigit()] or [0])
    short = prof['short']
    label = prof['size_label'].format(w=word, W=word) if word else None
    rows, alt_rows, added = [], [], []
    for s in shirts:
        n += 1
        handle = f'{prefix}{n:02d}'
        dst = os.path.join(REPO, 'catalog', 'images', handle)
        if os.path.exists(dst) and os.listdir(dst):
            sys.exit(f'{dst} already has images but no products.csv row; clean it up first')
        extra, design = tags.get(s, ('', ''))
        if not extra:
            print(f'warning: no tags.csv row for item {s}; add design:/color: tags by hand')
        rows.append({k: '' for k in fields} | {
            'handle': handle, 'title': f"{prof['noun']} No. {n:02d}" + (f' · {label}' if label else ''),
            'description': prof['desc'].format(w=(word or '').lower(), W=word or ''),
            'price': str(price), 'weight_oz': str(weight_oz), 'inventory': '1',
            'sizes': size_option(size) if size else '',
            'tags': '|'.join(t for t in (f"garment:{prof.get('tag', garment)}",
                                         f'size:{size.lower()}' if size else '', extra) if t),
            'collections': collections, 'edition': 'one_of_one', 'technique': 'Hand-dyed',
        })
        no = f'{short} No. {n:02d}'
        alt_rows += [
            {'handle': handle, 'file': '01.jpg',
             'alt': f'Front of tie-dye {no}, {design}, laid flat on a wood table' if design
             else f'Front of tie-dye {no} laid flat on a wood table'},
            {'handle': handle, 'file': '02.jpg', 'alt': f'Back of tie-dye {no}, laid flat on a wood table'},
            {'handle': handle, 'file': '03.jpg',
             'alt': f'Close-up of {design} on {no}' if design else f'Close-up of the dye pattern on the front of {no}'},
        ]
        added.append((s, handle))
    for s, handle in added:
        dst = os.path.join(REPO, 'catalog', 'images', handle)
        os.makedirs(dst, exist_ok=True)
        for v in range(1, per_shirt + 2):
            shutil.copy2(os.path.join(out, f'{s}-{v}.jpg'), os.path.join(dst, f'{v:02d}.jpg'))
    append_rows(prod_csv, fields, rows)
    append_rows(alt_csv, ['handle', 'file', 'alt'], alt_rows)
    with open(marker, 'w', newline='') as fh:
        w = csv.writer(fh)
        w.writerow(['item', 'handle'])
        w.writerows(added)
    for s, h in added:
        print(f'{folder} {s} -> {h}')
    print(f'added {len(added)} products; review catalog/products.csv + alt.csv, then npm run catalog:sync (dry run)')
    return added


# ---------- batch over a type folder ----------
def size_folders(type_folder, remote):
    """Size subfolders of type_folder ('ADULT LONG SLEEVE ' -> ['ADULT LONG SLEEVE /SMALL', ...]);
    [type_folder] itself when it has none (a one-size folder like 'ONESIE 0-3 MONTHS')."""
    if remote:
        r = subprocess.run(RCLONE + ['lsf', '--dirs-only', f'gdrive:{type_folder}'], check=True,
                           capture_output=True, text=True)
        subs = [l.rstrip('/') for l in r.stdout.splitlines() if l.strip()]
    else:
        base = raw_dir(type_folder)
        subs = [d for d in os.listdir(base) if os.path.isdir(os.path.join(base, d))] if os.path.isdir(base) else []
    subs = [d for d in subs if not d.startswith('.')]
    if not subs:
        return [type_folder]
    return sorted(f'{type_folder.rstrip("/")}/{d}' for d in subs)


def batch(type_folder, garment, stage, collections='tie-dye', per_shirt=2, price=None, weight_oz=None):
    """Stages stop where a person reviews: raw (pull + raw sheets; then fill overrides.csv),
    edit (process + edited sheets; then fill tags.csv), catalog (catalog every size).
    garment None = from the type folder name (TYPE_FOLDERS)."""
    garment = garment_for(type_folder, garment)
    folders = size_folders(type_folder, remote=(stage == 'raw'))
    if not PROFILES[garment]['sizes']:
        folders = [type_folder]  # one-piece garments (tapestries): every photo in the type folder
    for f in folders:
        size, _ = resolve_size(f, garment)
        if stage == 'catalog':
            catalog_values(garment, size, price, weight_oz)  # check every folder before writing the first
    for f in folders:
        if stage == 'raw':
            pull(f)
            review_sheet(f)
        elif stage == 'edit':
            process(f, per_shirt, garment=garment)
            review_sheet(f, edited=True)
        elif stage == 'catalog':
            catalog(f, price=price, weight_oz=weight_oz, collections=collections, per_shirt=per_shirt,
                    garment=garment)
        elif stage == 'upload':
            upload(f, collections)
    nxt = {'raw': 'look at the raw sheets, write raw/<size folder>/overrides.csv if needed, then --stage edit',
           'edit': 'look at the edited sheets, write edited/<size folder>/tags.csv, then --stage catalog',
           'catalog': 'npm run catalog:sync (dry run), then --stage upload',
           'upload': 'ask James to check the drafts'}[stage]
    print(f'{len(folders)} folder(s) done. Next: {nxt}')


def main():
    p = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    p.add_argument('step', choices=['pull', 'process', 'upload', 'catalog', 'all', 'sheet', 'batch'])
    p.add_argument('folder', help='Drive subfolder name, e.g. "ADULT SMALL" (batch: the type folder)')
    p.add_argument('--garment', choices=sorted(PROFILES),
                   help='default: from the type folder name (YOUTH T-SHIRTS -> youth-tee, ...), else tee')
    p.add_argument('--stage', choices=['raw', 'edit', 'catalog', 'upload'], help='batch only')
    p.add_argument('--edited', action='store_true', help='sheet: edited/ instead of raw/')
    p.add_argument('--size', help='default: read from the folder name (SMALL -> S, YOUTH SMALL -> YOUTH-S, '
                                  'TODDLER 2T -> 2T, 0-3 MONTHS -> 0-3M)')
    p.add_argument('--price', type=float, help='default: from the garment profile')
    p.add_argument('--weight-oz', type=float, help='packed shipping weight; default: from the garment profile')
    p.add_argument('--collections', default='tie-dye')
    p.add_argument('--per-shirt', type=int, default=2, help='photos shot per shirt (front, back)')
    p.add_argument('--order', help='photo positions (1-based, name-sorted) in front,back order when shots are out of order, e.g. 1,2,3,19,...')
    a = p.parse_args()
    price = a.price if a.price is None or a.price != int(a.price) else int(a.price)
    if a.step == 'batch':
        if not a.stage:
            p.error('batch needs --stage raw|edit|catalog')
        if a.order:  # positions are per folder; run process "<type>/<size>" --order ... for that folder
            p.error('--order is per folder; use: process "<type folder>/<size>" --order ..., then batch the rest')
        return batch(a.folder, a.garment, a.stage, a.collections, a.per_shirt, price, a.weight_oz)
    if a.step == 'sheet':
        return review_sheet(a.folder, a.edited)
    if a.step in ('pull', 'all'):
        pull(a.folder)
    garment = garment_for(a.folder, a.garment)
    if a.step in ('process', 'all'):
        process(a.folder, a.per_shirt, a.order, garment)
    if a.step in ('catalog', 'all'):
        catalog(a.folder, a.size, price, a.weight_oz, a.collections, a.per_shirt, garment)
    if a.step in ('upload', 'all'):
        upload(a.folder, a.collections)


if __name__ == '__main__':
    main()
