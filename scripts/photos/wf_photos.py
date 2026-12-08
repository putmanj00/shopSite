#!/usr/bin/env python3
"""Wildenflower product-photo pipeline.

Drive (phone uploads) -> cut out shirt -> place on wood backdrop -> close-up ->
upload edited set to Drive -> sort into catalog/images/<handle>/ + CSV rows.

    wf-photos pull    "ADULT SMALL"        # Drive folder -> ~/wildenflower-photos/raw/<folder>/
    wf-photos process "ADULT SMALL"        # -> ~/wildenflower-photos/edited/<folder>/
    wf-photos upload  "ADULT SMALL"        # -> Drive "Edited - <folder>"
    wf-photos catalog "ADULT SMALL" --size S --price 35   # -> catalog/ + products.csv + alt.csv
    wf-photos all     "ADULT SMALL" --size S --price 35

Assumes photos are shot in pairs per shirt (front, then back), in time order.
See scripts/photos/README.md.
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
SIZE_WORDS = {'XS': 'X-Small', 'S': 'Small', 'M': 'Medium', 'L': 'Large', 'XL': 'X-Large', '2XL': '2X-Large'}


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


def upload(folder):
    dest = f'gdrive:Edited - {folder}'
    subprocess.run(RCLONE + ['copy', edit_dir(folder), dest, '--transfers', '4'], check=True)
    subprocess.run(RCLONE + ['check', edit_dir(folder), dest, '--one-way'], check=True)
    print(f'uploaded -> Drive "Edited - {folder}"')


# ---------- processing ----------
_session = None


def mask_for(im):
    global _session
    from rembg import new_session, remove
    if _session is None:
        _session = new_session('u2net')
    sm = im.copy()
    sm.thumbnail((1024, 1024))
    return remove(sm, session=_session, only_mask=True).resize(im.size, Image.LANCZOS)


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


def cutout(path):
    im = ImageOps.exif_transpose(Image.open(path)).convert('RGB')
    m = mask_for(im)
    r = neck_up_rotation(m)
    if r:
        im, m = im.rotate(r, expand=True), m.rotate(r, expand=True)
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


def process(folder, per_shirt=2, order=None):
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
        shirt, smask, rot = cutout(f)
        on_wood(shirt, smask, bd).save(os.path.join(out, f'{base}.jpg'), quality=90)
        if view == 1:
            closeup(shirt).save(os.path.join(out, f'{shirt_no:02d}-{per_shirt + 1}.jpg'), quality=90)
        print(f'{os.path.basename(f)} -> shirt {shirt_no:02d} view {view} (rotated {rot})')
    print(f'edited -> {out}  ({len(fs) // per_shirt} shirts)')


# ---------- catalog ----------
def catalog(folder, size, price, weight_oz, collections, per_shirt=2):
    out = edit_dir(folder)
    shirts = sorted({f.split('-')[0] for f in os.listdir(out) if re.match(r'\d+-\d\.jpg$', f)})
    if not shirts:
        sys.exit(f'nothing in {out} (run process first)')
    prod_csv, alt_csv = os.path.join(REPO, 'catalog', 'products.csv'), os.path.join(REPO, 'catalog', 'alt.csv')
    with open(prod_csv, newline='') as fh:
        rdr = csv.DictReader(fh)
        fields, rows = rdr.fieldnames, list(rdr)
    with open(alt_csv, newline='') as fh:
        alt_rows = list(csv.DictReader(fh))
    word = SIZE_WORDS.get(size, size)
    prefix = f'tie-dye-tee-adult-{slug(word)}-'
    taken = {r['handle'] for r in rows}
    n = max([int(h[len(prefix):]) for h in taken if h.startswith(prefix) and h[len(prefix):].isdigit()] or [0])
    added = []
    for s in shirts:
        n += 1
        handle = f'{prefix}{n:02d}'
        dst = os.path.join(REPO, 'catalog', 'images', handle)
        os.makedirs(dst, exist_ok=True)
        for v in range(1, per_shirt + 2):
            shutil.copy2(os.path.join(out, f'{s}-{v}.jpg'), os.path.join(dst, f'{v:02d}.jpg'))
        title = f'Tie-Dye Tee No. {n:02d} · Adult {word}'
        rows.append({k: '' for k in fields} | {
            'handle': handle, 'title': title,
            'description': (f'One-of-a-kind hand-dyed tee, adult {word.lower()}. Every shirt is folded, tied and dyed '
                            'by hand, so no two come out alike. This is the only one.'),
            'price': str(price), 'weight_oz': str(weight_oz), 'inventory': '1', 'sizes': size,
            'tags': f'size:{size.lower()}',  # add design:/color: tags by hand (see catalog/README.md)
            'collections': collections, 'edition': 'one_of_one', 'technique': 'Hand-dyed',
        })
        alt_rows += [
            {'handle': handle, 'file': '01.jpg', 'alt': f'Front of tie-dye tee No. {n:02d} laid flat on a wood table'},
            {'handle': handle, 'file': '02.jpg', 'alt': f'Back of tie-dye tee No. {n:02d} laid flat on a wood table'},
            {'handle': handle, 'file': '03.jpg', 'alt': f'Close-up of the dye pattern on the front of tee No. {n:02d}'},
        ]
        added.append((s, handle))
    with open(prod_csv, 'w', newline='') as fh:
        w = csv.DictWriter(fh, fieldnames=fields)
        w.writeheader()
        w.writerows(rows)
    with open(alt_csv, 'w', newline='') as fh:
        w = csv.DictWriter(fh, fieldnames=['handle', 'file', 'alt'])
        w.writeheader()
        w.writerows(alt_rows)
    for s, h in added:
        print(f'shirt {s} -> {h}')
    print(f'added {len(added)} products; review catalog/products.csv + alt.csv, then npm run catalog:sync (dry run)')


def main():
    p = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    p.add_argument('step', choices=['pull', 'process', 'upload', 'catalog', 'all'])
    p.add_argument('folder', help='Drive subfolder name, e.g. "ADULT SMALL"')
    p.add_argument('--size', default='S')
    p.add_argument('--price', type=float, default=35)
    p.add_argument('--weight-oz', type=float, default=8, help='packed shipping weight')
    p.add_argument('--collections', default='tie-dye')
    p.add_argument('--per-shirt', type=int, default=2, help='photos shot per shirt (front, back)')
    p.add_argument('--order', help='photo positions (1-based, name-sorted) in front,back order when shots are out of order, e.g. 1,2,3,19,...')
    a = p.parse_args()
    price = int(a.price) if a.price == int(a.price) else a.price
    if a.step in ('pull', 'all'):
        pull(a.folder)
    if a.step in ('process', 'all'):
        process(a.folder, a.per_shirt, a.order)
    if a.step in ('upload', 'all'):
        upload(a.folder)
    if a.step in ('catalog', 'all'):
        catalog(a.folder, a.size, price, a.weight_oz, a.collections, a.per_shirt)


if __name__ == '__main__':
    main()
