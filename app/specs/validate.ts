// The server's check of the edit form. Pure (no Shopify), so it is unit tested.
// The browser is not the boss: a select stops a merchant choosing a fifth rating, a request can still say one.
import { WEIGHT_UNITS, type Weight } from './format';

export const MAX_MATERIALS = 20;
export const MAX_MATERIAL_LENGTH = 60;
const MAX_WEIGHT_VALUE = 1_000_000;

export interface FormValues {
  weightValue: string;
  weightUnit: string;
  rating: string;
  materials: string;
}

export interface CleanSpecs {
  weight: Weight | null;
  rating: string | null;
  materials: string[];
}

export interface FieldErrors {
  weight?: string;
  rating?: string;
  materials?: string;
  form?: string;
}

export type ValidationResult =
  | { ok: true; specs: CleanSpecs }
  | { ok: false; errors: FieldErrors; values: FormValues };

// null means "this was not text"
function text(input: Record<string, unknown>, name: string): string | null {
  const v = input[name];
  if (v === undefined || v === null) return '';
  return typeof v === 'string' ? v : null;
}

// ratingChoices come from the definition in Shopify, never typed here
export function validateSpecs(
  input: Record<string, unknown>,
  ratingChoices: readonly string[],
): ValidationResult {
  const weightValue = text(input, 'weightValue');
  const weightUnit = text(input, 'weightUnit');
  const rating = text(input, 'rating');
  const materials = text(input, 'materials');
  const values: FormValues = {
    weightValue: weightValue ?? '',
    weightUnit: weightUnit ?? '',
    rating: rating ?? '',
    materials: materials ?? '',
  };
  const errors: FieldErrors = {};

  // weight: a positive number with a known unit; empty means "remove it"
  let weight: Weight | null = null;
  if (weightValue === null || weightUnit === null) {
    errors.weight = 'Enter the weight as a number and a unit.';
  } else if (weightValue.trim() !== '') {
    const cleaned = weightValue.trim().replace(',', '.');
    const n = /^\d+(\.\d+)?$/.test(cleaned) ? Number(cleaned) : Number.NaN;
    const unit = WEIGHT_UNITS.find((u) => u === weightUnit.trim());
    if (!(n > 0) || n > MAX_WEIGHT_VALUE) {
      errors.weight = 'Enter a weight greater than zero.';
    } else if (!unit) {
      errors.weight = 'Choose a unit: grams, kilograms, ounces or pounds.';
    } else {
      weight = { value: Number(n.toFixed(3)), unit };
    }
  }

  // rating: one of the definition's choices; empty means "remove it"
  let cleanRating: string | null = null;
  if (rating === null) {
    errors.rating = 'Choose one of the listed ratings.';
  } else if (rating.trim() !== '') {
    if (ratingChoices.includes(rating.trim())) {
      cleanRating = rating.trim();
    } else {
      errors.rating = 'Choose one of the listed ratings.';
    }
  }

  // materials: one per line, trimmed, blanks and repeats dropped, a sensible limit
  let cleanMaterials: string[] = [];
  if (materials === null) {
    errors.materials = 'Enter the materials as text, one per line.';
  } else {
    const seen = new Set<string>();
    for (const line of materials.split(/\r?\n/)) {
      const m = line.trim();
      if (m === '' || seen.has(m.toLowerCase())) continue;
      seen.add(m.toLowerCase());
      cleanMaterials.push(m);
    }
    if (cleanMaterials.some((m) => m.length > MAX_MATERIAL_LENGTH)) {
      errors.materials = `Each material must be ${MAX_MATERIAL_LENGTH} characters or fewer.`;
      cleanMaterials = [];
    } else if (cleanMaterials.length > MAX_MATERIALS) {
      errors.materials = `Add at most ${MAX_MATERIALS} materials.`;
      cleanMaterials = [];
    }
  }

  if (Object.keys(errors).length > 0) return { ok: false, errors, values };
  return { ok: true, specs: { weight, rating: cleanRating, materials: cleanMaterials } };
}