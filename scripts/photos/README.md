# Product photos → store

Phone → Drive → Brain → wood-backdrop photos → `catalog/` → Shopify.

## Shooting (send this to whoever is taking photos)

- Same table, overhead, shirt flat and smoothed. Outlet/feet in frame are fine — the tool removes them —
  but keep feet and the charging cable from **touching** the shirt.
- **Two photos per shirt, in order: front, then back.** No extra shots in between (pairing is by order).
- Upload to the shared Drive folder, by type then size: `ADULT T-SHIRTS/ADULT SMALL`, `ONESIES/0-3 MONTHS`, …
  (pass that path to `pull`, e.g. `wf-photos pull "ADULT T-SHIRTS/ADULT LARGE"`).

## Running it (on Brain)

One garment type per run: `--garment tee|long-sleeve|long-sleeve-crop-top|onesie` (default `tee`). The profile table
`PROFILES` in `wf_photos.py` sets handle, title/description wording, `garment:` tag, price, weight, auto-rotate/trim.
Add a garment there, not in a driver script.

```sh
T="ADULT LONG SLEEVE "   # Drive type folder; size subfolders (SMALL, 2XL, 0-3 MONTHS, ...) give the size
wf-photos batch "$T" --garment long-sleeve --stage raw      # pull + numbered raw sheets -> ~/wildenflower-photos/review/
#   look at the raw sheets; fix bad shots in raw/<type>/<size>/overrides.csv (below)
wf-photos batch "$T" --garment long-sleeve --stage edit     # process + edited sheets
#   look at the edited sheets; write edited/<type>/<size>/tags.csv (below)
wf-photos batch "$T" --garment long-sleeve --stage catalog  # catalog/images/<handle>/ + appended CSV rows
#   catalog:sync (below), then:
wf-photos batch "$T" --garment long-sleeve --stage upload   # copy to Drive Listed/Tie-Dye/<handle>/
```

The whole listing flow, Drive folder layout and the Sold sync: `docs/listing-runbook.md`.

A type folder with no subfolders (e.g. `ONESIE 0-3 MONTHS`) is treated as one size. Single-folder steps still work:
`pull`, `sheet [--edited]`, `process`, `upload`, `catalog` (size from the folder name, or `--size`; price/weight from
the profile, or `--price`/`--weight-oz`).

Sidecar files (plain CSV, both optional):

- `raw/<folder>/overrides.csv` — `file,rotate,trim`. `rotate` = degrees counter-clockwise (90, -90, 180, 0 = leave
  as shot) and replaces auto-rotate. `trim` = cut below the first row narrower than that fraction of the sleeve span
  (0.45 cuts feet joined to the hem). Unknown file names stop the run.
- `edited/<folder>/tags.csv` — `item,tags,design`. `item` = edited shirt number (`01`); `tags` = extra `|`-joined
  `design:`/`color:` tags; `design` = words for the alt text ("a purple and blue spiral"). Missing rows get generic
  alt text and a warning.

`catalog` appends rows (never rewrites the CSVs, which mix CRLF/LF), numbers on from the highest existing handle for
that garment + size, and writes `edited/<folder>/cataloged.csv`. A second run on the same folder refuses; to redo,
remove that file, the appended rows and the images.

Then, from `~/shopSite`:

```sh
set -a; . ~/.config/wildenflower-admin.env; set +a
npm run catalog:sync                                                     # dry run
npm run catalog:sync -- --apply --confirm-store bgh9hd-rq.myshopify.com  # creates DRAFTs
```

- Shots out of order (e.g. a back taken later, or on a second phone — `PXL_…` names sort after `2026…`)? Pass
  `--order` to `process` with the 1-based positions in front,back order: `--order 1,2,3,19,4,20,5,6,…`.
  Check a contact sheet of `raw/<folder>` first.
- Defaults: weight/price from the profile (packed weights unverified), `--collections tie-dye`, one of one, inventory 1.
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
