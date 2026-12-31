# Product photos → store

Phone → Drive → Brain → wood-backdrop photos → `catalog/` → Shopify.

## Shooting (send this to whoever is taking photos)

- Same table, overhead, shirt flat and smoothed. Outlet/feet in frame are fine — the tool removes them —
  but keep feet and the charging cable from **touching** the shirt.
- **Two photos per shirt, in order: front, then back.** No extra shots in between (pairing is by order).
- Upload to the shared Drive folder, by type then size: `New/Tie-Dye/ADULT T-SHIRTS/ADULT SMALL`,
  `New/Tie-Dye/YOUTH T-SHIRTS/YOUTH SMALL`, `New/Tie-Dye/TODDLER T-SHIRTS/TODDLER 2T`, `New/Tie-Dye/ONESIES/0-3 MONTHS`,
  … Tapestries go straight into `New/Tie-Dye/TAPESTRIES` (no size folder).
  (pass that path to `pull`, e.g. `wf-photos pull "New/Tie-Dye/ADULT T-SHIRTS/ADULT LARGE"`).

## Running it (on Brain)

One garment type per run. The garment comes from the Drive type folder name (`TYPE_FOLDERS` in `wf_photos.py`), or
pass `--garment`:

| Drive type folder (`New/Tie-Dye/…`) | `--garment` | Size subfolders | Tags | Title / handle |
| --- | --- | --- | --- | --- |
| `ADULT T-SHIRTS` | `tee` | `ADULT SMALL` … `ADULT 3XL` | `garment:tee`, `size:s` … `size:3xl` | Tie-Dye Tee No. 09 · Adult Large, `tie-dye-tee-adult-large-09` |
| `YOUTH T-SHIRTS` | `youth-tee` | `YOUTH SMALL`, `YOUTH MEDIUM`, `YOUTH LARGE`, `YOUTH XL` | `garment:tee`, `size:youth-s` … `size:youth-xl` | Tie-Dye Tee No. 01 · Youth Small, `tie-dye-tee-youth-small-01` |
| `TODDLER T-SHIRTS` | `toddler-tee` | `TODDLER 2T` … `TODDLER 5T` | `garment:tee`, `size:2t` … `size:5t` | Tie-Dye Tee No. 01 · Toddler 2T, `tie-dye-tee-toddler-2t-01` |
| `ADULT LONG SLEEVE` | `long-sleeve` | `SMALL` … `3XL` | `garment:long-sleeve`, `size:s` … | Tie-Dye Long Sleeve No. 05 · Adult Large |
| `LONG SLEEVE CROP TOP` | `long-sleeve-crop-top` | `SMALL` … | `garment:long-sleeve-crop-top`, `size:s` … | Tie-Dye Long Sleeve Crop Top No. 01 · Large |
| `ONESIES` | `onesie` | `0-3 MONTHS` … `24 MONTHS` | `garment:onesie`, `size:0-3m` … | Tie-Dye Onesie No. 13 · 12 Months |
| `RAYON DRESSES` / `DRESSES` | `dress` | adult `SMALL` … `XL`, `1X`; girls' `AGE 4` … `AGE 12` | `garment:dress`, `size:m`, `size:1x` / `size:youth-4` … | Tie-Dye Dress No. 01 · Medium, `tie-dye-dress-medium-01`; Tie-Dye Dress No. 01 · Age 4, `tie-dye-dress-age-4-01` |
| `TAPESTRIES` | `tapestry` | none (photos straight in the folder) | `garment:tapestry` (no size tag) | Tie-Dye Tapestry No. 01, `tie-dye-tapestry-01` |
| `HOODIES` / `ADULT HOODIES` | `hoodie` | `ADULT SMALL` … | `garment:hoodie`, `size:s` … | Tie-Dye Hoodie No. 01 · Adult Large |
| `YOUTH HOODIES` | `youth-hoodie` | `YOUTH SMALL` … | `garment:hoodie`, `size:youth-s` … | Tie-Dye Hoodie No. 01 · Youth Small |

Youth and toddler tees stay `garment:tee`: the size tag says whose tee it is, and kids' size tags never equal an adult
one (`size:youth-s` is not `size:s`). Only youth S/M/L/XL, ages 4/6/8/10/12 and toddler 2T–5T are accepted; another kids' size stops the
run, because the site has no filter for it (add it to `lib/category-filters.ts` and `lib/filter-ui.ts` first). A size
folder that does not fit the garment (an adult folder under `youth-tee`, a youth one under `tee`) also stops the run.

Adult tees default to $35 for S–2XL and $40 for 3XL. Youth tees default to $25 and toddler tees to $22.
Dresses default to $50 for adults and $35 for kids. The shared dress folder cannot identify fabric, so pass
`--price 65` for rayon dresses. For tapestries use `--price 65` for small (60" × 34"), `--price 85` for medium
(72" × 40") or `--price 120` for large (82" × 44"). Add dimensions to the description by hand.
An explicit price applies to the entire run. Keep each tapestry size and rayon dresses in separate runs.

Ask James for the packed `--weight-oz` for youth and toddler tees, dresses, tapestries and hoodies.
Adult and youth hoodies also require `--price` from James. Cataloging stops before writing if any required
value is missing. Check the edited sheets closely for the first dress and tapestry batches.

The profile table `PROFILES` in `wf_photos.py` sets handle, title/description wording, `garment:` tag, size kinds,
price, weight, auto-rotate/trim. Add a garment there (and to `TYPE_FOLDERS`), not in a driver script; its `garment:`
value must be a Type option in `lib/category-filters.ts` (`npm run test:category-filters` checks).

```sh
T="New/Tie-Dye/YOUTH T-SHIRTS"   # Drive type folder; size subfolders (YOUTH SMALL, 2XL, 0-3 MONTHS, ...) give the size
wf-photos batch "$T" --stage raw      # pull + numbered raw sheets -> ~/wildenflower-photos/review/ (garment from the folder)
#   look at the raw sheets; fix bad shots in raw/<type>/<size>/overrides.csv (below)
wf-photos batch "$T" --stage edit     # process + edited sheets
#   look at the edited sheets; write edited/<type>/<size>/tags.csv (below)
# Set PACKED_OZ to the packed weight James provides. Youth tees default to $25.
wf-photos batch "$T" --stage catalog --weight-oz "${PACKED_OZ:?Set packed weight in ounces}"
#   catalog:sync (below), then:
wf-photos batch "$T" --stage upload   # copy to Drive Listed/Tie-Dye/<handle>/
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
