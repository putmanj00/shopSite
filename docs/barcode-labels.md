# Print barcode labels

The generator reads local files only. It never edits `catalog/products.csv` or contacts Shopify. Loading codes into Shopify is a separate step requiring James's approval.

Use Node 22.5+ for wildcard matching. From the repo root with dependencies installed, run the tests once while online to cache `tsx` for npm. The label command runs `npx` in offline mode.

```sh
npm run test:barcodes
npm run labels:barcodes
npm run labels:barcodes -- --only tie-dye-tee-adult-small-01,crystal-bracelet-amethyst --start-position 4
npm run labels:barcodes -- --sheet 8163 --only sunstone-pendant-oval --copies 2 --out /tmp/tags
```

Each run replaces `barcode-labels.pdf` and `proposed-skus.csv` in the ignored `tmp/barcode-labels/` directory or the chosen `--out` directory. The CSV contains one row per selected handle, even for multiple copies. Its columns are `handle,title,price,inventory,edition,category,proposed_sku,proposed_barcode`. Keep codes as text to preserve leading zeros.

## Save assignments before printing

`catalog/barcode-registry.csv` lives beside the catalog so the team can version the assignments independently of disposable print batches. It stores handle, SKU and barcode for every assigned product. Keep retired rows permanently. A returning handle gets its original codes even after a category change.

1. Run a full preview. Check the proposal CSV, including any `GEN` fallback categories. New assignments remain provisional until saved.
2. Run `npm run labels:barcodes -- --write-registry` against the same inputs. Review the registry diff and keep the file under version control. Print from this run. Only this flag saves assignments, always for the **full catalog plus retired handles**, even when filtering the PDF and proposal CSV.
3. For subsequent batches, use the filter options below. Repeat the save step for new products. Never replace the registry with a batch CSV.

New handles are sorted and numbered from one above the highest reserved SKU in each category, up to `9999`. The first tee gets `WF-TEE-0001`. Manual codes are reserved first. Code 128 encodes the SKU unless a separate barcode is supplied, in which case both appear on the label. Duplicate codes across products, surrounding spaces and conflicts with saved assignments stop the run.

Use `--existing-map <csv>` to also read a prior full mapping, including older files with `barcode_value`. This file stays unchanged. Use `--registry <path>` to work with a separate registry, for example with a test catalog. A new path starts with no assignments.

## Print options

- `--sheet 5160` (default) or `8160` gives 30 labels, 2⅝ × 1 inch. `5163` or `8163` gives 10 labels, 4 × 2 inches. `--preset avery-5160` also works.
- `--start-position 4` starts at grid number 4 on page one, equivalent to `--start 3`. Count left to right, then down. [Avery advises against feeding a sheet twice](https://www.avery.com/help/article/printing-on-label-sheet-more-than-once). Only reuse stock if its manufacturer allows it.
- `--only` accepts comma-separated handles, collection names or quoted wildcards like `'tie-dye-tee-*'`. `--handles` takes exact handles. Matches combine in catalog order. Unknown terms fail.
- `--copies` defaults to one per handle. `--copies inventory` skips zero quantities and uses the CSV count, which can differ from live stock. Check multi-variant products separately.
- `--input`, `--out-pdf` and `--out-csv` override individual paths. Use separate paths for all inputs and outputs.

## Epson WorkForce WF-3640

1. Check black ink and run a nozzle check. Use white inkjet stock such as [8160](https://www.avery.com/help/article/are-avery-5160-and-8160-the-same) or [8163](https://www.avery.com/products/labels/8163).
2. Test `--debug-grid` on plain US Letter paper. Print portrait, single-sided, **Actual size / 100%**, with fit-to-page and borderless expansion off. Hold against the label sheet to check alignment. Each axis accepts −10 to +10 mm. For example, `--offset-x-mm=0.5 --offset-y-mm=-0.5` moves right and up half a millimeter. Positive values move right and down. Large shifts can clip the edges. Check all four corners and remove the grid for labels.
3. In [Paper Source](https://files.support.epson.com/docid/cpd3/cpd39368.pdf#page=92), select **Rear Paper Feed Slot**. Use **Standard** or **High** quality. Avoid Draft and Fast.
4. Start with **Plain Paper / Bright White Paper**. For coated matte stock follow the maker's guidance. [Epson's media table](https://files.support.epson.com/docid/cpd3/cpd39368.pdf#page=74) lists Presentation Paper Matte under Plain Paper and Premium Presentation Paper Matte under Prem. Matte. Avoid Glossy or Photo settings to reduce ink spread. If the LCD reports a mismatch, match paper size and type to the driver before continuing.
5. [Send the job first](https://files.support.epson.com/docid/cpd3/cpd39368.pdf#page=66), then load one sheet printable side up when prompted. Let ink dry. If bars look jagged or scans fail, [turn off High Speed](https://files.support.epson.com/docid/cpd3/cpd39368.pdf#page=306) (bidirectional printing) and retry.

## Test in Shopify POS

After James approves and a test variant has the matching barcode, let POS sync. From an empty cart, [tap the barcode icon in global search](https://help.shopify.com/en/manual/sell-in-person/shopify-pos/inventory-management/searching-for-products) and scan the printed label. Confirm the product, size and price. Remove the item without checking out. Test several positions before printing a batch.
