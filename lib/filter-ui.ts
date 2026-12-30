import type { CategoryFilterConfig, FilterOption } from '@/lib/category-filters';

export interface ApparelSizeOption extends FilterOption {
  /** Compact label for the size grid tile (e.g. "S", "0–3m"). */
  shortLabel: string;
}

export interface ApparelSizeGroup {
  id: 'adult' | 'youth' | 'toddler' | 'baby';
  label: string;
  columns: 3 | 4;
  options: ApparelSizeOption[];
}

const ADULT_SIZES: Record<string, string> = {
  xs: 'XS',
  s: 'S',
  m: 'M',
  l: 'L',
  xl: 'XL',
  '1x': '1X',
  '2xl': '2XL',
  '3xl': '3XL',
};

const YOUTH_SIZES: Record<string, string> = {
  'youth-4': 'Age 4',
  'youth-6': 'Age 6',
  'youth-8': 'Age 8',
  'youth-10': 'Age 10',
  'youth-12': 'Age 12',
  'youth-s': 'S',
  'youth-m': 'M',
  'youth-l': 'L',
  'youth-xl': 'XL',
};

const TODDLER_SIZES: Record<string, string> = {
  '2t': '2T',
  '3t': '3T',
  '4t': '4T',
  '5t': '5T',
};

const BABY_SIZES: Record<string, string> = {
  '0-3m': '0–3m',
  '3-6m': '3–6m',
  '6-9m': '6–9m',
  '12m': '12m',
  '18m': '18m',
  '24m': '24m',
};

/**
 * Bucket apparel size options into Adult, Youth, Toddler and Baby grids, each in
 * the option order given (lib/category-filters.ts APPAREL_SIZE_ORDER).
 * Returns null if any option is not a recognized apparel size (e.g. Artwork's
 * dimension-based "small"/"medium"/"large"), so non-apparel collections fall
 * back to standard checkboxes.
 */
export function groupApparelSizes(options: FilterOption[]): ApparelSizeGroup[] | null {
  if (options.length === 0) return null;

  const adult: ApparelSizeOption[] = [];
  const youth: ApparelSizeOption[] = [];
  const toddler: ApparelSizeOption[] = [];
  const baby: ApparelSizeOption[] = [];

  for (const option of options) {
    const key = option.value.toLowerCase();
    if (key in ADULT_SIZES) {
      adult.push({ ...option, shortLabel: ADULT_SIZES[key] });
    } else if (key in YOUTH_SIZES) {
      youth.push({ ...option, shortLabel: YOUTH_SIZES[key] });
    } else if (key in TODDLER_SIZES) {
      toddler.push({ ...option, shortLabel: TODDLER_SIZES[key] });
    } else if (key in BABY_SIZES) {
      baby.push({ ...option, shortLabel: BABY_SIZES[key] });
    } else {
      return null;
    }
  }

  const groups: ApparelSizeGroup[] = [];
  if (adult.length > 0) {
    groups.push({ id: 'adult', label: 'Adult', columns: 4, options: adult });
  }
  if (youth.length > 0) {
    groups.push({ id: 'youth', label: 'Youth', columns: 4, options: youth });
  }
  if (toddler.length > 0) {
    groups.push({ id: 'toddler', label: 'Toddler', columns: 4, options: toddler });
  }
  if (baby.length > 0) {
    groups.push({ id: 'baby', label: 'Baby', columns: 3, options: baby });
  }
  return groups.length > 0 ? groups : null;
}

export type ActiveFilterChip =
  | { kind: 'category'; filterId: string; value: string; groupLabel: string; label: string }
  | { kind: 'type'; value: string; groupLabel: string; label: string }
  | { kind: 'tag'; value: string; groupLabel: string; label: string }
  | { kind: 'price'; groupLabel: string; label: string }
  | { kind: 'search'; value: string; groupLabel: string; label: string };

export interface BuildActiveFilterChipsInput {
  categoryConfig?: CategoryFilterConfig;
  categoryFilters: Record<string, string[]>;
  selectedType?: string;
  selectedTags: string[];
  minPrice?: string;
  maxPrice?: string;
  searchQuery?: string;
}

function formatPriceRangeLabel(min?: string, max?: string): string {
  const hasMin = Boolean(min?.trim());
  const hasMax = Boolean(max?.trim());
  if (hasMin && hasMax) return `$${min!.trim()}–$${max!.trim()}`;
  if (hasMin) return `$${min!.trim()}+`;
  return `Up to $${max!.trim()}`;
}

/**
 * Build human-readable removable filter chips for the product grid header.
 * Never exposes raw `group:value` catalog codes.
 */
export function buildActiveFilterChips({
  categoryConfig,
  categoryFilters,
  selectedType,
  selectedTags,
  minPrice,
  maxPrice,
  searchQuery,
}: BuildActiveFilterChipsInput): ActiveFilterChip[] {
  const chips: ActiveFilterChip[] = [];

  if (categoryConfig) {
    for (const section of categoryConfig.filters) {
      const selected = categoryFilters[section.id] || [];
      for (const value of selected) {
        const matched = section.options?.find((o) => o.value === value);
        chips.push({
          kind: 'category',
          filterId: section.id,
          value,
          groupLabel: section.label,
          label: matched?.label ?? value,
        });
      }
    }
  }

  if (selectedType) {
    chips.push({
      kind: 'type',
      value: selectedType,
      groupLabel: 'Product Type',
      label: selectedType,
    });
  }

  for (const tag of selectedTags) {
    if (tag.includes(':')) continue;
    chips.push({
      kind: 'tag',
      value: tag,
      groupLabel: 'Tag',
      label: tag,
    });
  }

  if (minPrice?.trim() || maxPrice?.trim()) {
    chips.push({
      kind: 'price',
      groupLabel: 'Price',
      label: formatPriceRangeLabel(minPrice, maxPrice),
    });
  }

  const trimmedSearch = searchQuery?.trim();
  if (trimmedSearch) {
    chips.push({
      kind: 'search',
      value: trimmedSearch,
      groupLabel: 'Search',
      label: `"${trimmedSearch}"`,
    });
  }

  return chips;
}
