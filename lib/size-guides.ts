import {
  TEE_BLANK,
  TEE_MEASUREMENTS,
  TEE_TOLERANCE_IN,
  teeSizeFromTags,
  type TeeMeasurement,
} from './shirt-measurements';

export type AgeGroup = 'adult' | 'youth' | 'toddler' | 'baby';

export type GarmentKind =
  | 'tee'
  | 'long-sleeve'
  | 'hoodie'
  | 'dress'
  | 'onesie'
  | 'tapestry'
  | 'ring'
  | 'bracelet'
  | 'jewelry'
  | 'other';

export interface MeasureStep {
  label: string;
  detail: string;
}

export interface RingSizeRow {
  usSize: string;
  diameterMm: string;
  circumferenceMm: string;
}

export interface GarmentMeasurementRow {
  label: string;
  chestWidth?: number;
  bodyLength?: number;
  sleeveLength?: number;
}

export const FINAL_SALE_FIT_LINE = 'Compare with a piece you own · Final sale for fit';

// TODO(owner): measured values for youth, toddler and baby garments (laid flat, in inches).
export const KIDS_MEASUREMENTS: Record<string, Record<string, GarmentMeasurementRow>> = {};

// TODO(owner): measured values for adult long-sleeve tees / crop tops (laid flat, in inches).
export const LONG_SLEEVE_MEASUREMENTS: Record<string, GarmentMeasurementRow> = {};

// TODO(owner): measured values for adult hoodies and sweatshirts (laid flat, in inches).
export const HOODIE_MEASUREMENTS: Record<string, GarmentMeasurementRow> = {};

// TODO(owner): measured values for adult dresses (laid flat, in inches).
export const DRESS_MEASUREMENTS: Record<string, GarmentMeasurementRow> = {};

// TODO(owner): measured values for sized bracelets (wrist circumference / length, in inches).
export const BRACELET_MEASUREMENTS: Record<string, GarmentMeasurementRow> = {};

/** Standard US ring inner diameter and circumference conversions (factual US sizing standard). */
export const US_RING_SIZES: readonly RingSizeRow[] = [
  { usSize: '5', diameterMm: '15.7', circumferenceMm: '49.3' },
  { usSize: '6', diameterMm: '16.5', circumferenceMm: '51.9' },
  { usSize: '7', diameterMm: '17.3', circumferenceMm: '54.4' },
  { usSize: '8', diameterMm: '18.1', circumferenceMm: '56.9' },
  { usSize: '9', diameterMm: '19.0', circumferenceMm: '59.5' },
  { usSize: '10', diameterMm: '19.8', circumferenceMm: '62.1' },
];

export type SizeGuideSelection =
  | {
      kind: 'adult-tee';
      ageGroup: 'adult';
      garment: 'tee';
      title: string;
      activeSizeKey: string | null;
      measurements: Record<string, TeeMeasurement>;
      blank: string;
      toleranceIn: number;
      fitLine: string;
      measureSteps: MeasureStep[];
    }
  | {
      kind: 'garment-measure';
      ageGroup: AgeGroup;
      garment: Exclude<GarmentKind, 'tapestry' | 'ring' | 'jewelry'>;
      title: string;
      measurements: Record<string, GarmentMeasurementRow>;
      fitLine: string;
      measureSteps: MeasureStep[];
    }
  | {
      kind: 'ring';
      ageGroup: AgeGroup;
      garment: 'ring';
      title: string;
      ringSizes: readonly RingSizeRow[];
      fitLine: string;
      measureSteps: MeasureStep[];
    }
  | {
      kind: 'jewelry';
      ageGroup: AgeGroup;
      garment: 'jewelry';
      title: string;
      ringSizes: readonly RingSizeRow[];
      braceletMeasurements: Record<string, GarmentMeasurementRow>;
      fitLine: string;
      measureSteps: MeasureStep[];
    };

export interface SizeGuideInput {
  tags?: string[];
  productType?: string;
  title?: string;
}

const AGE_PREFIX: Record<AgeGroup, string> = {
  adult: 'Adult',
  youth: 'Youth',
  toddler: 'Toddler',
  baby: 'Baby',
};

const MEASURE_STEPS: Record<string, MeasureStep[]> = {
  tee: [
    {
      label: 'Laid-flat width',
      detail: 'Lay a shirt you own flat and measure straight across the chest, about 1 in below the underarms.',
    },
    {
      label: 'Body length',
      detail: 'Measure from the top of the shoulder next to the collar straight down to the bottom hem.',
    },
  ],
  onesie: [
    {
      label: 'Laid-flat width',
      detail: 'Lay a bodysuit flat and measure straight across the chest, about 1 in below the underarms.',
    },
    {
      label: 'Shoulder-to-snap length',
      detail: 'Measure from the highest point of the shoulder straight down to the bottom snap closure.',
    },
  ],
  'long-sleeve': [
    {
      label: 'Laid-flat width',
      detail: 'Lay a similar top flat and measure straight across the chest, about 1 in below the underarms.',
    },
    {
      label: 'Body length',
      detail: 'Measure from the highest point of the shoulder straight down to the bottom hem.',
    },
    {
      label: 'Sleeve length',
      detail: 'Measure from the shoulder seam along the outside edge down to the end of the cuff.',
    },
  ],
  hoodie: [
    {
      label: 'Laid-flat width',
      detail: 'Lay a hoodie or sweatshirt flat and measure straight across the chest, about 1 in below the underarms.',
    },
    {
      label: 'Body length',
      detail: 'Measure from the highest point of the shoulder straight down to the bottom of the waistband.',
    },
    {
      label: 'Sleeve length',
      detail: 'Measure from the shoulder seam along the outside edge down to the end of the cuff.',
    },
  ],
  dress: [
    {
      label: 'Laid-flat width',
      detail: 'Lay a dress flat and measure straight across the chest just below the underarms.',
    },
    {
      label: 'Length',
      detail: 'Measure from the highest point of the shoulder straight down to the bottom hem.',
    },
  ],
  bracelet: [
    {
      label: 'Wrist circumference',
      detail: 'Wrap a flexible tape or strip of paper snugly around your wrist bone, then measure against a flat ruler.',
    },
    {
      label: 'Cord style',
      detail: 'Check the product description for stretch-cord or adjustable slip-knot sizing notes.',
    },
  ],
  ring: [
    {
      label: 'Inner diameter',
      detail: 'Measure straight across the inside of a ring that fits the finger you plan to wear it on (in mm).',
    },
    {
      label: 'Finger circumference',
      detail: 'Wrap a thin strip of paper snugly around the base of the finger, mark the overlap, and measure in mm.',
    },
  ],
  other: [
    {
      label: 'Laid-flat width',
      detail: 'Lay a similar piece flat and measure straight across the chest below the underarms.',
    },
    {
      label: 'Length',
      detail: 'Measure from the highest point of the shoulder straight down to the bottom hem.',
    },
  ],
};

/** Detect age group from tags first, falling back to title/type keywords. */
export function detectAgeGroup(tags: string[] = [], title = ''): AgeGroup {
  const lowerTags = tags.map((t) => t.toLowerCase().trim());

  const sizeTag = lowerTags.find((t) => t.startsWith('size:'))?.slice(5);
  if (sizeTag) {
    if (/^\d+(-\d+)?m$/.test(sizeTag)) return 'baby';
    if (/^\d+t$/.test(sizeTag)) return 'toddler';
    if (/^youth-[a-z0-9]+$/.test(sizeTag)) return 'youth';
    return 'adult';
  }

  if (lowerTags.includes('garment:onesie')) return 'baby';

  const text = title.toLowerCase();
  if (/\b(onesie|bodysuit|baby|infant|0-3\s*m|3-6\s*m|6-9\s*m|12\s*m|18\s*m|24\s*m)\b/.test(text)) {
    return 'baby';
  }
  if (/\b(toddler|[2-5]t)\b/.test(text)) return 'toddler';
  if (/\byouth\b/.test(text)) return 'youth';

  return 'adult';
}

/** Detect garment or jewelry kind from canonical tags, then productType/title. */
export function detectGarmentKind(
  tags: string[] = [],
  productType = '',
  title = ''
): GarmentKind {
  const lowerTags = tags.map((t) => t.toLowerCase().trim());

  const garmentTag = lowerTags.find((t) => t.startsWith('garment:'))?.slice(8);
  if (garmentTag) {
    if (garmentTag === 'tapestry' || garmentTag === 'handkerchief') return 'tapestry';
    if (garmentTag === 'onesie' || garmentTag === 'bodysuit') return 'onesie';
    if (garmentTag === 'tee') return 'tee';
    if (garmentTag === 'long-sleeve' || garmentTag === 'long-sleeve-crop-top') return 'long-sleeve';
    if (garmentTag === 'hoodie' || garmentTag === 'sweatshirt') return 'hoodie';
    if (garmentTag === 'dress') return 'dress';
    return 'other';
  }

  const jewelryTag = lowerTags.find((t) => t.startsWith('jewelry-type:'))?.slice(13);
  if (jewelryTag) {
    if (jewelryTag === 'ring') return 'ring';
    if (jewelryTag === 'bracelet' || jewelryTag === 'anklet') return 'bracelet';
    // Pendants, earrings, necklaces without sizing don't need a ring/bracelet chart.
    return 'other';
  }

  const combined = `${productType} ${title}`.toLowerCase();
  if (/\b(tapestry|wall hanging|handkerchief)\b/.test(combined)) return 'tapestry';
  if (/\b(onesie|bodysuit)\b/.test(combined)) return 'onesie';
  if (/\b(long[\s-]?sleeve)\b/.test(combined)) return 'long-sleeve';
  if (/\b(hoodie|sweatshirt)\b/.test(combined)) return 'hoodie';
  if (/\bdress(es)?\b/.test(combined)) return 'dress';
  if (/\b(tee|t-shirt|shirt)\b/.test(combined)) return 'tee';
  if (/\bbracelet(s)?\b/.test(combined)) return 'bracelet';
  if (/\bring(s)?\b/.test(combined)) return 'ring';
  if (/\b(pendant|earring|necklace)\b/.test(combined)) return 'other';
  if (/\bjewelry\b/.test(combined)) return 'jewelry';

  return 'other';
}

function isApparelProductType(productType: string): boolean {
  const type = productType.toLowerCase();
  return (
    type.includes('apparel') ||
    type.includes('clothing') ||
    type.includes('tie-dye') ||
    type.includes('shirt') ||
    type.includes('hoodie') ||
    type.includes('dress') ||
    type.includes('onesie')
  );
}

/**
 * Choose the right size guide for a product based on garment kind and age group.
 * - Tapestries (and unsized pieces like pendants/crystals/art) return null.
 * - Adult tees use the verified Gildan G640 measurements from lib/shirt-measurements.ts.
 * - Baby, toddler, and youth pieces NEVER receive an adult chart.
 * - Unmeasured garments/ages show clear measuring steps and the final-sale fit line.
 */
export function selectSizeGuide({
  tags = [],
  productType = '',
  title = '',
}: SizeGuideInput): SizeGuideSelection | null {
  const garment = detectGarmentKind(tags, productType, title);
  const ageGroup = detectAgeGroup(tags, title);

  if (garment === 'tapestry') return null;

  if (garment === 'ring') {
    return {
      kind: 'ring',
      ageGroup,
      garment: 'ring',
      title: 'Ring Size Guide',
      ringSizes: US_RING_SIZES,
      fitLine: FINAL_SALE_FIT_LINE,
      measureSteps: MEASURE_STEPS.ring,
    };
  }

  if (garment === 'bracelet') {
    return {
      kind: 'garment-measure',
      ageGroup,
      garment: 'bracelet',
      title: 'Bracelet Size Guide',
      measurements: BRACELET_MEASUREMENTS,
      fitLine: FINAL_SALE_FIT_LINE,
      measureSteps: MEASURE_STEPS.bracelet,
    };
  }

  if (garment === 'jewelry') {
    return {
      kind: 'jewelry',
      ageGroup,
      garment: 'jewelry',
      title: 'Jewelry Size Guide',
      ringSizes: US_RING_SIZES,
      braceletMeasurements: BRACELET_MEASUREMENTS,
      fitLine: FINAL_SALE_FIT_LINE,
      measureSteps: [...MEASURE_STEPS.ring, ...MEASURE_STEPS.bracelet],
    };
  }

  if (garment === 'onesie') {
    return {
      kind: 'garment-measure',
      ageGroup: 'baby',
      garment: 'onesie',
      title: 'Baby Onesie / Bodysuit Size Guide',
      measurements: KIDS_MEASUREMENTS.onesie ?? {},
      fitLine: FINAL_SALE_FIT_LINE,
      measureSteps: MEASURE_STEPS.onesie,
    };
  }

  if (garment === 'tee') {
    if (ageGroup === 'adult') {
      return {
        kind: 'adult-tee',
        ageGroup: 'adult',
        garment: 'tee',
        title: 'Adult Tee Size Guide',
        activeSizeKey: teeSizeFromTags(tags),
        measurements: TEE_MEASUREMENTS,
        blank: TEE_BLANK,
        toleranceIn: TEE_TOLERANCE_IN,
        fitLine: FINAL_SALE_FIT_LINE,
        measureSteps: MEASURE_STEPS.tee,
      };
    }

    return {
      kind: 'garment-measure',
      ageGroup,
      garment: 'tee',
      title: `${AGE_PREFIX[ageGroup]} Tee Size Guide`,
      measurements: KIDS_MEASUREMENTS[`${ageGroup}-tee`] ?? {},
      fitLine: FINAL_SALE_FIT_LINE,
      measureSteps: MEASURE_STEPS.tee,
    };
  }

  if (garment === 'long-sleeve') {
    const isKids = ageGroup !== 'adult';
    return {
      kind: 'garment-measure',
      ageGroup,
      garment: 'long-sleeve',
      title: isKids ? `${AGE_PREFIX[ageGroup]} Long Sleeve Size Guide` : 'Long Sleeve Size Guide',
      measurements: isKids ? (KIDS_MEASUREMENTS[`${ageGroup}-long-sleeve`] ?? {}) : LONG_SLEEVE_MEASUREMENTS,
      fitLine: FINAL_SALE_FIT_LINE,
      measureSteps: MEASURE_STEPS['long-sleeve'],
    };
  }

  if (garment === 'hoodie') {
    const isKids = ageGroup !== 'adult';
    return {
      kind: 'garment-measure',
      ageGroup,
      garment: 'hoodie',
      title: isKids ? `${AGE_PREFIX[ageGroup]} Hoodie Size Guide` : 'Hoodie & Sweatshirt Size Guide',
      measurements: isKids ? (KIDS_MEASUREMENTS[`${ageGroup}-hoodie`] ?? {}) : HOODIE_MEASUREMENTS,
      fitLine: FINAL_SALE_FIT_LINE,
      measureSteps: MEASURE_STEPS.hoodie,
    };
  }

  if (garment === 'dress') {
    const isKids = ageGroup !== 'adult';
    return {
      kind: 'garment-measure',
      ageGroup,
      garment: 'dress',
      title: isKids ? `${AGE_PREFIX[ageGroup]} Dress Size Guide` : 'Dress Size Guide',
      measurements: isKids ? (KIDS_MEASUREMENTS[`${ageGroup}-dress`] ?? {}) : DRESS_MEASUREMENTS,
      fitLine: FINAL_SALE_FIT_LINE,
      measureSteps: MEASURE_STEPS.dress,
    };
  }

  // Fallback for apparel products without a specific garment:* tag (e.g. generic Tie-Dye).
  if (isApparelProductType(productType)) {
    const isKids = ageGroup !== 'adult';
    return {
      kind: 'garment-measure',
      ageGroup,
      garment: 'other',
      title: isKids ? `${AGE_PREFIX[ageGroup]} Size Guide` : 'Apparel Size Guide',
      measurements: isKids ? (KIDS_MEASUREMENTS[ageGroup] ?? {}) : {},
      fitLine: FINAL_SALE_FIT_LINE,
      measureSteps: MEASURE_STEPS.other,
    };
  }

  return null;
}
