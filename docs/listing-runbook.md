# Wildenflower listing runbook

Written Dec 30, 2026 for any agent (Claude Code, Antigravity/Gemini, Codex) working on Wildenflower with no other context. Copied from the Google Doc "Wildenflower listing runbook" in Duet-Inbox; this file is the repo copy and now also documents the Sold sync as built (sections 2, 5 and 6 changed) and, since the kids-sizes PR, the garments and sizes table (section 3a). Keep the two in step.

Wildenflower is Ashley's handmade shop. The site wildenflower.com is the custom Next.js app in this repo (putmanj00/shopSite); Shopify is the backend. James runs the work. Brain is James's Linux server (`/home/james`), where the photo tools, the repo clone (`~/shopSite`) and the Shopify Admin credentials live.

## 0. Rules that always apply

- Every new product is created as a **DRAFT**. Publishing (status ACTIVE) waits for James's yes, every time.
- Never delete products, photos or folders. Drive and Shopify changes are add or move only.
- Anything that could break production (site code, webhooks) goes on a branch with tests and a Vercel preview, in a pull request. No merge without James's OK. Tests must catch broken images and links before production (`e2e/assets.spec.ts`).
- Read `AGENTS.md` before touching the repo. Copy is plain and factual: no "boho", "festival", "trippy", no metaphysical claims for crystals, no invented facts.
- Privacy: no bank details, no dollar totals in notes.

## 1. Where things live

Drive root: **WILDENFLOWER STOCK PICTURES** (folder id `1CbUNv8g8jILRNoGpZTx9CsxHhNZMdHAy`, owned by the shop's Google account, shared with James). It is also the rclone root on Brain (`DRIVE_FOLDER_ID` in `scripts/photos/wf_photos.py`).

| Folder | What goes in it |
| --- | --- |
| `New/<Category>/` | Raw phone photos waiting to be listed. For tie-dye keep the type and size folders the photo tool expects (section 3a): `New/Tie-Dye/ADULT T-SHIRTS/ADULT LARGE`, `New/Tie-Dye/YOUTH T-SHIRTS/YOUTH SMALL`, `New/Tie-Dye/TODDLER T-SHIRTS/TODDLER 2T`, `New/Tie-Dye/ONESIES/0-3 MONTHS`, `New/Tie-Dye/RAYON DRESSES/<size>`, `New/Tie-Dye/TAPESTRIES` (no size folder), and so on. Two photos per piece, front then back, in time order. For other categories use one subfolder per item. |
| `Listed/<Category>/<handle>/` | The edited photos (`01.jpg` front, `02.jpg` back, `03.jpg` close-up) of an item that is on Shopify, in a folder named exactly the product handle, e.g. `Listed/Tie-Dye/tie-dye-tee-adult-large-09`. |
| `Sold/<Category>/<handle>/` | The same folder, moved here when a one-of-a-kind item sells. |

Categories (match the site's five collections): Tie-Dye (`tie-dye`), Leather (`leather`), Jewelry (`jewelry`), Crystals (`crystals`), Artwork (`artwork`). The handle in brackets is the Shopify collection handle. The map lives in `CATEGORY_FOLDERS` in both `lib/drive-sold-sync.ts` and `scripts/photos/wf_photos.py`; `npm run test:drive-sold-sync` fails if they drift apart or miss a site collection.

Why handles, not titles: the handle never changes after launch, so a folder named by handle can always be matched to its product by a script. Titles can be edited.

Older folders (ADULT T-SHIRTS, ADULT LONG SLEEVE, LONG SLEEVE CROP TOP, ONESIES, BRACELETS, Pendants and the "Edited - ..." folders) hold photos from before Dec 30, 2026. They stay as they are until James decides whether to sort them into Listed and Sold.

Catalog source of truth: `catalog/products.csv` (one row per product) and `catalog/alt.csv` (alt text per photo). Photos for the sync sit in `catalog/images/<handle>/` on Brain (gitignored). Full column rules: `catalog/README.md`. Photo tool: `scripts/photos/README.md`.

## 2. Listing new tie-dye pieces (the normal path, on Brain)

1. James or Ashley uploads phone photos to `New/Tie-Dye/<TYPE>/<SIZE>` (front, then back, per shirt).
2. Pull and make raw contact sheets: `wf-photos batch "New/Tie-Dye/ADULT T-SHIRTS" --stage raw`. The garment is read from the type folder name (section 3a); `--garment` overrides it (`tee`, `youth-tee`, `toddler-tee`, `long-sleeve`, `long-sleeve-crop-top`, `onesie`, `dress`, `tapestry`, `hoodie`, `youth-hoodie`). Look at the sheets in `~/wildenflower-photos/review/`. Fix bad shots in `raw/<folder>/overrides.csv`.
3. Edit: `--stage edit`. This cuts the shirt out, puts it on the wood backdrop at 2000x2500 and makes the close-up. Look at the edited sheets. Shirts shot sideways often come out sideways (the auto-rotate guess is wrong on some phone shots): set `rotate` per photo in `overrides.csv` and run the edit stage again (masks are cached, so it is quick).
4. Tag: write `edited/<folder>/tags.csv` with `item,tags,design`, e.g. `01,design:spiral|color:blue|color:purple,a purple and blue spiral`. Tag values the site knows are in `lib/category-filters.ts`; use only those (a new design value is a site change and needs a PR).
5. Run `--stage catalog` to continue numbering for each garment and size and append rows to `products.csv` and `alt.csv`. The tool prices tees and standard dresses automatically (section 3). Pass `--price 65` for rayon dresses. For tapestries pass `--price 65` (small), `--price 85` (medium) or `--price 120` (large). A price override applies to the whole run. Ask James for the packed `--weight-oz` for youth and toddler tees, dresses, tapestries and hoodies, plus `--price` for adult and youth hoodies. The tool stops before writing if a required value is missing.
6. Sync to Shopify as drafts: `cd ~/shopSite; set -a; . ~/.config/wildenflower-admin.env; set +a; npm run catalog:sync` (dry run, read it), then `npm run catalog:sync -- --apply --confirm-store bgh9hd-rq.myshopify.com`. New products come in as DRAFT. Add `--only <handle>` per product when working outside `~/shopSite` (a worktree has only the new items' images). A draft that already exists keeps its DRAFT status: the sync sets status only on create or with `--activate`.
7. Copy the edited photos to `Listed/Tie-Dye/<handle>/`: `--stage upload` (copies `catalog/images/<handle>/` for every handle in `edited/<folder>/cataloged.csv`; copy only).
8. Commit the CSV rows on a branch and open a PR (Conventional Commit message, e.g. `feat(catalog): add tee no. 09-10 adult large`).
9. Ask James to check each draft (photos, price, tags). Only on his yes: `npm run catalog:sync -- --apply --activate --confirm-store bgh9hd-rq.myshopify.com --only <handle>`.
10. When the item is live, the raw photos in New can be removed by James. Agents do not delete them. On Brain, the local copies in `~/wildenflower-photos/raw/` are only a working copy of Drive: `~/bin/wf-photos-prune-raw` (dry run) lists the ones whose bytes are already in Drive, and James runs it with `--apply` to free the space. It never touches local-only photos, CSV sidecars or `edited/`.

## 3. Listing conventions (from the live store, Dec 30, 2026)

| Item | Title | Handle | Price | Weight |
| --- | --- | --- | --- | --- |
| Adult tee | Tie-Dye Tee No. 09 · Adult Large | `tie-dye-tee-adult-large-09` | $35 (S–2XL), $40 (3XL) | 8 oz |
| Adult long sleeve | Tie-Dye Long Sleeve No. 05 · Adult Large | `tie-dye-long-sleeve-adult-large-05` | $45 | 10 oz |
| Long sleeve crop top | Tie-Dye Long Sleeve Crop Top No. 01 · Large | `tie-dye-long-sleeve-crop-top-large-01` | $45 | see profile |
| Onesie | Tie-Dye Onesie No. 13 · 12 Months | `tie-dye-onesie-12-months-13` | $20 | see profile |
| Youth tee (new) | Tie-Dye Tee No. 01 · Youth Small | `tie-dye-tee-youth-small-01` | $25 | James sets |
| Toddler tee (new) | Tie-Dye Tee No. 01 · Toddler 2T | `tie-dye-tee-toddler-2t-01` | $22 | James sets |
| Dress (new) | Tie-Dye Dress No. 01 · Medium / · Age 4 | `tie-dye-dress-medium-01`, `tie-dye-dress-age-4-01` | $50 adult, $35 kids, $65 rayon | James sets |
| Tapestry (new) | Tie-Dye Tapestry No. 01 | `tie-dye-tapestry-01` | $65 small (60" x 34"), $85 medium (72" x 40"), $120 large (82" x 44") | James sets |
| Hoodie (coming) | Tie-Dye Hoodie No. 01 · Adult Large | `tie-dye-hoodie-adult-large-01` | James sets | James sets |

- Numbers count up per garment and size (No. 01, 02 ...). Sold numbers are never reused.
- Description, tee: "One-of-a-kind hand-dyed tee, adult large. Every shirt is folded, tied and dyed by hand, so no two come out alike." Other garments use their profile wording in `PROFILES` in `wf_photos.py`.
- Vendor Wildenflower. Product type Tie-Dye. Collection `tie-dye`. One Size option with one value (S, M, L, XL, 1X, 2XL, 3XL, Youth S ... Youth XL, Age 4 ... Age 12, 2T ... 5T, 0-3M ... 24M). Tapestries have no Size option. Inventory 1, tracked, deny overselling, location "138 Breckenridge Drive".
- Metafields: `custom.edition` = `one_of_one` (or `small_run`), `custom.technique` = Hand-dyed. The sync adds `wildenflower_sync.media` to track uploaded photos.
- Tags: `garment:tee`, `size:l`, `design:<...>`, `color:<...>`. Lower case. Kids' sizes: see 3a.
- Photos: 3 per product, 2000x2500 on the wood backdrop. Alt text: "Front of tie-dye tee No. 09, <design words>, laid flat on a wood table", "Back of tie-dye tee No. 09, laid flat on a wood table", "Close-up of <design words> on tee No. 09".
- Leather, jewelry, crystals and artwork have no photo profile yet. Add rows to `products.csv` by hand (see `catalog/README.md`) and put photos in `catalog/images/<handle>/`. Ask James for price, materials and maker; never guess them.

## 3a. Garments, sizes and tags (added Dec 30, 2026)

Tag scheme: `garment:` says what the piece is, `size:` says who it fits. Youth and toddler tees are still `garment:tee`, so the shop's Type filter keeps one "T-Shirt" choice; their size tags carry the age band, so they can never be mistaken for an adult size. Adult tags stay bare, as on the 91 adult-size products already in Shopify (Dec 30, 2026).

| Who | Size tags (filter label) | Drive size folders |
| --- | --- | --- |
| Adult | `size:xs`, `size:s`, `size:m`, `size:l`, `size:xl`, `size:1x`, `size:2xl`, `size:3xl` | `ADULT SMALL` ... `ADULT 3XL` (tees), `SMALL` ... `3XL` (long sleeves, crop tops), `SMALL` ... `XL`, `1X` (dresses) |
| Youth | `size:youth-s`, `size:youth-m`, `size:youth-l`, `size:youth-xl` (Youth S ... Youth XL) | `YOUTH SMALL`, `YOUTH MEDIUM`, `YOUTH LARGE`, `YOUTH XL` |
| Youth by age (girls' dresses) | `size:youth-4`, `size:youth-6`, `size:youth-8`, `size:youth-10`, `size:youth-12` (Age 4 ... Age 12) | `AGE 4` ... `AGE 12` (also `GIRLS 4`, `YOUTH 4`) |
| Toddler | `size:2t`, `size:3t`, `size:4t`, `size:5t` (2T ... 5T) | `TODDLER 2T` ... `TODDLER 5T` |
| Baby | `size:0-3m`, `size:3-6m`, `size:6-9m`, `size:12m`, `size:18m`, `size:24m` | `0-3 MONTHS` ... `24 MONTHS` |

Why: `size:youth-s` next to `size:s` means a shopper who picks adult Small never sees a youth Small tee, and the remembered size (one per device) can't carry an adult choice onto kids' tees. `2t`-`5t` and the month sizes are already unambiguous, so they need no prefix; they match the `0-3m` style already in use. Keeping `garment:tee` for every tee means one Type filter value and one set of admin saved views ("Tie-dye Tee youth-s", "Tie-dye Tee 2t").

| Drive type folder (`New/Tie-Dye/`) | Photo tool garment | `garment:` tag | Sizes |
| --- | --- | --- | --- |
| `ADULT T-SHIRTS` | `tee` | `tee` | adult |
| `YOUTH T-SHIRTS` | `youth-tee` | `tee` | youth |
| `TODDLER T-SHIRTS` | `toddler-tee` | `tee` | toddler |
| `ADULT LONG SLEEVE` | `long-sleeve` | `long-sleeve` | adult |
| `LONG SLEEVE CROP TOP` | `long-sleeve-crop-top` | `long-sleeve-crop-top` | adult |
| `ONESIES` | `onesie` | `onesie` | baby |
| `RAYON DRESSES` (or `DRESSES`) | `dress` | `dress` | adult `SMALL` ... `1X`, girls' `AGE 4` ... `AGE 12` (or youth letters) |
| `TAPESTRIES` | `tapestry` | `tapestry` | none (photos straight in the folder; no size tag, no Size option) |
| `HOODIES` (or `ADULT HOODIES`) / `YOUTH HOODIES` | `hoodie` / `youth-hoodie` | `hoodie` | adult / youth |

On the site, the Tie-Dye size filter shows four grids: Adult, Youth, Toddler, Baby (only sizes some product has). The size order everywhere (filter, admin saved views) is the option order in `lib/category-filters.ts`: baby, toddler, youth, adult, smallest first. Kids' tees show no adult size chart on the product page.

Dresses (James, Dec 30: "Put the rayon under dresses, and we can treat it similar to children tees"): every dress, rayon or not, is `garment:dress` and is listed from the `RAYON DRESSES` folder with one size folder per size, like the kids' tees. Titles say "Tie-Dye Dress", not "Rayon", because not every dress blank is rayon. Sizes from the supplier sheet "Peaceful People Orders": adult Small to XL plus 1X (Willow's White Rayon Dress, Maya's Premium White Dress, White Sarong Tank Dress, White Convertible Dress/Skirt); Girl's White Tank Fairy Sarong Dress by age 4, 6, 8, 10, 12. Tapestries (Premium White Tapestries with Loops) come 60" x 34", 72" x 40" and 82" x 44"; the tool does not yet tag tapestry sizes, so add the size to the description by hand.

James approved the prices in section 3 on Dec 31. Youth and toddler tees and standard dresses use their profile prices. The shared dress folder cannot identify rayon, so pass `--price 65` for rayon dresses. Run each tapestry size separately with `--price 65`, `--price 85` or `--price 120` for small, medium or large respectively.

**Not settled yet** — Ask James for packed weights (`--weight-oz`) for youth and toddler tees, dresses, tapestries and hoodies, and prices (`--price`) for adult and youth hoodies. Tapestry size filtering remains open.

Hoodies go in `New/Tie-Dye/HOODIES` (James, Dec 30). The same supplier sheet has White Drawstring Pants (S-L), White Butterfly Poncho Top (S-XL) and a White Boho Shoulder Bag: pants have a filter option (`garment:pants`) but no photo profile; the poncho top and bag have neither.

To add a size or garment later: add the option in `lib/category-filters.ts` (and its grid in `lib/filter-ui.ts` for a size), the profile and type folder in `scripts/photos/wf_photos.py` (`PROFILES`, `TYPE_FOLDERS`, `YOUTH_CODES`/`TODDLER_CODES`), then run `npm run test:category-filters`, `npm run test:filter-sidebar` and the photo tool tests; they fail if one side is missing a value or a size sorts wrong. Admin saved views appear on the next `npm run admin:saved-views -- --apply --confirm-store bgh9hd-rq.myshopify.com` once products carry the tags; no placeholder products.

## 4. Without Brain (cloud agent with only the Shopify and Drive connectors)

- Create the draft with the Shopify Admin GraphQL mutation `productSet`, matching section 3 exactly, so a later `catalog:sync` matches it by handle and only adds photos and tags.
- Phone photos are usually over 10 MB, which the Drive connector cannot download. Leave photos to the Brain path, or have James add them in Shopify admin.
- The Drive connector can make folders and copy files but cannot move or rename files it did not create. Copy, and list the originals James may want to remove.
- Add the matching rows to `catalog/products.csv` in a PR later so the repo stays the source of truth.

## 5. When an item sells

1. Shopify drops inventory to 0. The site already hears this (webhook `/api/webhooks/catalog-update`) and shows it as Sold right away. One-of-a-kind pieces move to the /sold page; small-run pieces show "Sold out" on their own page (PR #174).
2. The Sold sync (section 6) moves `Listed/<Category>/<handle>` to `Sold/<Category>/<handle>` within 15 minutes, for `one_of_one` items only.
3. By hand, if the timer is off: `npm run drive:sold-sync` (dry run), then `npm run drive:sold-sync -- --apply`. Or one folder: `rclone moveto "gdrive:Listed/Tie-Dye/<handle>" "gdrive:Sold/Tie-Dye/<handle>" --drive-root-folder-id 1CbUNv8g8jILRNoGpZTx9CsxHhNZMdHAy`.

## 6. Automated Sold move (built Dec 30, 2026)

**Where it runs:** Brain, as a systemd user timer every 15 minutes, not in the Vercel webhook. Brain already has the Shopify Admin credentials (`~/.config/wildenflower-admin.env`) and Drive write access (rclone remote `gdrive:`), so it needs no new secret in production; it does not touch the live site; and because it compares Shopify against Drive each run, a missed webhook cannot leave a folder in the wrong place. The cost is up to 15 minutes of delay, which only affects the Drive folders, not what customers see.

**Code:**

| File | What |
| --- | --- |
| `lib/drive-sold-sync.ts` | Planner (pure) plus `listFolders` / `applyMoves`, which take an injected rclone runner. |
| `scripts/drive-sold-sync.ts` | CLI: reads Shopify (read-only query) and Drive (`rclone lsjson`), prints the plan, `--apply` moves. `npm run drive:sold-sync`. |
| `scripts/drive-sold-sync.test.ts` | Tests against a fake in-memory Drive; runs in CI. `npm run test:drive-sold-sync`. |
| `scripts/brain/wildenflower-sold-sync.{service,timer}` | systemd user units. |

**What a run does:**

1. Reads every product's handle, status, `tracksInventory`, `totalInventory`, `custom.edition` and collections from Shopify.
2. Lists folders in `Listed/<Category>/` and `Sold/<Category>/` for each category. A missing category folder counts as empty; any other rclone error stops the run (a Drive outage never looks like "nothing listed").
3. Plans. A product is sold when `custom.edition` is `one_of_one`, inventory is tracked and at or below 0, and it is not a DRAFT. A sold product whose folder is in Listed gets "move to Sold" in the same category. Never moved: `small_run` or no edition, drafts, untracked inventory. Reported, not moved: in stock but its folder is in Sold (not moved back); sold with no folder; a folder in both Listed and Sold; a folder in two Listed categories; folder names that are not handles or match no product.
4. Refuses the whole run when Shopify returns no products, or when more than 5 moves are planned (`--max-moves N` raises it once, after a person has read the plan). This stops a bad read from emptying Listed.
5. With `--apply`, for each move: checks the target does not exist yet, runs `rclone moveto` (a server-side folder move on Drive: same folder, same file ids), then checks the folder is in Sold and gone from Listed. Each result is one JSON line in `~/wildenflower-photos/sold-sync.log`. The timer's output is in `journalctl --user -u wildenflower-sold-sync`.

Exit 0 means the run finished (reported issues need a person, not a retry). Exit 1 means it was refused or a move failed; the systemd unit shows as failed.

Known noise: items sold before Dec 30, 2026 have no Listed or Sold folder, so they show as `sold-no-folder` on every run until James sorts the older folders.

**Turning on the timer (James):**

```sh
# 1. A checkout of main kept only for this job (not ~/shopSite, whose branch changes).
git -C ~/shopSite worktree add --detach ~/shopSite-sold-sync origin/main
ln -s ~/shopSite/node_modules ~/shopSite-sold-sync/node_modules
# 2. Check rclone can edit the shop folder, and read a dry run.
rclone about gdrive: && rclone --drive-root-folder-id 1CbUNv8g8jILRNoGpZTx9CsxHhNZMdHAy lsf gdrive:Listed/Tie-Dye
cd ~/shopSite-sold-sync && set -a && . ~/.config/wildenflower-admin.env && set +a && npm run drive:sold-sync
# 3. Install and start the timer.
cp ~/shopSite-sold-sync/scripts/brain/wildenflower-sold-sync.{service,timer} ~/.config/systemd/user/
systemctl --user daemon-reload
systemctl --user enable --now wildenflower-sold-sync.timer
systemctl --user list-timers wildenflower-sold-sync.timer
```

After a later merge that changes the sync: `git -C ~/shopSite-sold-sync fetch origin && git -C ~/shopSite-sold-sync checkout --detach origin/main`. To pause: `systemctl --user disable --now wildenflower-sold-sync.timer`.

## 7. Adding a new category (for example Ceramics)

1. Shopify admin: create the collection with handle `ceramics` and add it to the main menu. (Needs James.)
2. Drive: add Ceramics under New, Listed and Sold.
3. Site code, in one PR with tests and a preview: `components/homepage/category-cards.tsx`, `components/footer.tsx`, `app/local/page.tsx`, `lib/shopify-helpers.ts` (`FALLBACK_NAV_ITEMS`, `VALID_HANDLES`, raise the `items.length < 5` threshold to 6), the Categories section of `AGENTS.md`, the category list in this runbook, and `CATEGORY_FOLDERS` in `lib/drive-sold-sync.ts` and `scripts/photos/wf_photos.py` (the sold-sync test fails until both have it).
4. Run `npm run typecheck && npm run lint && npm run test:ui && npm run build` and the e2e asset check before asking James to review.

## 8. What always needs James's yes

- Publishing a product (DRAFT to ACTIVE), changing a live price, or archiving anything.
- Merging any PR.
- Deleting or trashing any photo, folder or product.
- Prices, materials or maker names that are not already in the store.
- Anything that spends money or messages a customer.
