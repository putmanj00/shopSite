# Product photos → store

Phone → Drive → Brain → wood-backdrop photos → `catalog/` → Shopify.

## Shooting (send this to whoever is taking photos)

- Same table, overhead, shirt flat and smoothed. Outlet/feet in frame are fine — the tool removes them —
  but keep feet and the charging cable from **touching** the shirt.
- **Two photos per shirt, in order: front, then back.** No extra shots in between (pairing is by order).
- Upload to the shared Drive folder, by type then size: `ADULT T-SHIRTS/ADULT SMALL`, `ONESIES/0-3 MONTHS`, …
  (pass that path to `pull`, e.g. `wf-photos pull "ADULT T-SHIRTS/ADULT LARGE"`).

## Running it (on Brain)

```sh
wf-photos pull    "ADULT SMALL"     # Drive → ~/wildenflower-photos/raw/ADULT SMALL/
wf-photos process "ADULT SMALL"     # cutout + upright + wood backdrop + close-up → ~/wildenflower-photos/edited/ADULT SMALL/
wf-photos upload  "ADULT SMALL"     # → Drive "Edited - ADULT SMALL" for review
wf-photos catalog "ADULT SMALL" --size S --price 35   # → catalog/images/<handle>/01-03.jpg + CSV rows
```

Then, from `~/shopSite`:

```sh
set -a; . ~/.config/wildenflower-admin.env; set +a
npm run catalog:sync                                                     # dry run
npm run catalog:sync -- --apply --confirm-store bgh9hd-rq.myshopify.com  # creates DRAFTs
```

- Shots out of order (e.g. a back taken later, or on a second phone — `PXL_…` names sort after `2026…`)? Pass
  `--order` to `process` with the 1-based positions in front,back order: `--order 1,2,3,19,4,20,5,6,…`.
  Check a contact sheet of `raw/<folder>` first.
- `catalog` numbers on from the highest existing handle for that size
  (`tie-dye-tee-adult-small-14`, …), so run it **once per batch** — running it
  twice adds the shirts twice. Alt text it writes is generic; edit `catalog/alt.csv`
  to describe each design.
- Defaults: `--weight-oz 8` (packed tee, unverified), `--collections tie-dye`, one of one, inventory 1.
- Photo 1 = front on wood, 2 = back on wood, 3 = close-up of the front design.

## Pieces

- `wf_photos.py` — the tool. Runs in `~/wildenflower-photos/.venv` (numpy, pillow, scipy, rembg; models in `~/.rembg/`).
  Mask model: BiRefNet (`WF_MASK_MODEL`, default `birefnet-general-lite`), ~15–20 s/photo on Brain, peak ~7 GB RAM
  (onnxruntime CPU arena off, so memory no longer climbs per photo; still never run two image jobs at once);
  masks cached in `edited/<folder>/.masks/` so re-runs are fast. Cleanup keeps only the shirt
  (largest blob, thin links cut) and trims shoes/outlets touching the hem/collar.
- Backdrop: `~/wildenflower-photos/assets/wood_backdrop.jpg` (built from her table; a photo of the empty table would be a cleaner swap-in — same 4:5 crop).
- Drive: rclone remote `gdrive:` (scope `drive`), root = business photo folder ID in `wf_photos.py`.
- `test_wf_photos.py` — focused tests (stubs rembg/onnxruntime): `~/wildenflower-photos/.venv/bin/python scripts/photos/test_wf_photos.py`.
- `check_rotation.py` — regression check for auto-upright on the first batch (needs that batch pulled).

# simple: rotation guesses collar end from sleeve width; upgrade to a pose/keypoint model if a non-tee item (hoodie spread, folded) comes out wrong
