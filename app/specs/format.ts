// Pure helpers: reading and writing spec values the way the theme does. No Shopify in this file.
export const WEIGHT_UNITS = ['grams', 'kilograms', 'ounces', 'pounds'] as const;
export type WeightUnit = (typeof WEIGHT_UNITS)[number];

const SHORT: Record<WeightUnit, string> = {
  grams: 'g',
  kilograms: 'kg',
  ounces: 'oz',
  pounds: 'lb',
};

export interface Weight {
  value: number;
  unit: WeightUnit;
}

export type SpecKey = 'weight' | 'rating' | 'materials';

export interface Specs {
  weight: Weight | null;
  rating: string | null;
  materials: string[];
}

// A weight metafield is JSON like {"value":1.6,"unit":"kilograms"}
export function parseWeight(raw: string | null | undefined): Weight | null {
  if (!raw) return null;
  try {
    const parsed: unknown = JSON.parse(raw);
    if (typeof parsed !== 'object' || parsed === null) return null;
    const { value, unit } = parsed as { value?: unknown; unit?: unknown };
    const lower = typeof unit === 'string' ? unit.toLowerCase() : '';
    const known = WEIGHT_UNITS.find((u) => u === lower);
    if (typeof value !== 'number' || !Number.isFinite(value) || !known) return null;
    return { value, unit: known };
  } catch {
    return null;
  }
}

// "1.6 kg", "420 g": never raw JSON
export function formatWeight(weight: Weight | null): string {
  if (!weight) return '';
  return `${weight.value} ${SHORT[weight.unit]}`;
}

// A list metafield is a JSON array of strings
export function parseMaterials(raw: string | null | undefined): string[] {
  if (!raw) return [];
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((m): m is string => typeof m === 'string' && m.trim() !== '');
  } catch {
    return [];
  }
}

// "Missing specs" = any of the three has no value. The theme hides a spec when its value is blank,
// so a spec the page would hide is a spec this badge calls missing.
export function missingSpecs(specs: Specs): SpecKey[] {
  const missing: SpecKey[] = [];
  if (!specs.weight) missing.push('weight');
  if (!specs.rating || specs.rating.trim() === '') missing.push('rating');
  if (specs.materials.length === 0) missing.push('materials');
  return missing;
}

// gid://shopify/Product/123 -> 123
export function numericId(gid: string): string {
  return gid.split('/').pop() ?? '';
}