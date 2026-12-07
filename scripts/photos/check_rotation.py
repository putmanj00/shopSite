#!/usr/bin/env python3
"""Regression check for wf_photos.neck_up_rotation on the first real batch.

Expected values were verified by eye on 2026-12-07: landscape shots are
sideways shirts with the collar on the right (rotate 90), except 170118
(collar on the left, -90); portrait shots are already upright (0).
Needs ~/wildenflower-photos/raw/ADULT SMALL/ (run `wf-photos pull "ADULT SMALL"`).
"""
import os
import sys

from PIL import Image, ImageOps

sys.path.insert(0, os.path.dirname(__file__))
import wf_photos as w  # noqa: E402

bad = 0
fs = w.photos('ADULT SMALL')
for f in fs:
    im = ImageOps.exif_transpose(Image.open(f)).convert('RGB')
    n = os.path.basename(f)
    want = -90 if n == '20261207_170118.jpg' else (90 if im.width > im.height else 0)
    got = w.neck_up_rotation(w.mask_for(im))
    if got != want:
        bad += 1
        print(f'{n}: got {got}, want {want}')
print(f'checked {len(fs)}, wrong {bad}')
sys.exit(1 if bad or not fs else 0)
