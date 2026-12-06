import { describe, expect, it } from 'vitest';
import { MAX_MATERIALS, validateSpecs } from './validate';

const choices = ['Not waterproof', 'Water-resistant', 'Waterproof 10 000 mm', 'Waterproof 20 000 mm'];
const good = { weightValue: '1.6', weightUnit: 'kilograms', rating: 'Waterproof 10 000 mm', materials: 'Nylon\nDown' };

describe('validateSpecs', () => {
  it('accepts good values', () => {
    const r = validateSpecs(good, choices);
    expect(r).toEqual({
      ok: true,
      specs: { weight: { value: 1.6, unit: 'kilograms' }, rating: 'Waterproof 10 000 mm', materials: ['Nylon', 'Down'] },
    });
  });

  it('accepts a comma as the decimal sign', () => {
    const r = validateSpecs({ ...good, weightValue: '1,6' }, choices);
    expect(r.ok && r.specs.weight).toEqual({ value: 1.6, unit: 'kilograms' });
  });

  it('refuses a weight of minus 60 g', () => {
    const r = validateSpecs({ ...good, weightValue: '-60', weightUnit: 'grams' }, choices);
    expect(r.ok).toBe(false);
    expect(!r.ok && r.errors.weight).toBeTruthy();
    expect(!r.ok && r.values.weightValue).toBe('-60');
  });

  it('refuses zero, text and an unknown unit', () => {
    for (const weightValue of ['0', 'abc', '1e3', '1.2.3']) {
      expect(validateSpecs({ ...good, weightValue }, choices).ok).toBe(false);
    }
    expect(validateSpecs({ ...good, weightUnit: 'stone' }, choices).ok).toBe(false);
  });

  it('refuses a rating that is not one of the definition choices', () => {
    const r = validateSpecs({ ...good, rating: 'Very waterproof' }, choices);
    expect(r.ok).toBe(false);
    expect(!r.ok && r.errors.rating).toBeTruthy();
  });

  it('follows the choices it is given (change one in the admin and nothing in the code changes)', () => {
    expect(validateSpecs({ ...good, rating: 'Waterproof 30 000 mm' }, choices).ok).toBe(false);
    expect(validateSpecs({ ...good, rating: 'Waterproof 30 000 mm' }, [...choices, 'Waterproof 30 000 mm']).ok).toBe(true);
    expect(validateSpecs({ ...good, rating: 'Water-resistant' }, []).ok).toBe(false);
  });

  it('removes an emptied field instead of saving a blank', () => {
    const r = validateSpecs({ weightValue: '', weightUnit: 'grams', rating: '', materials: '  \n ' }, choices);
    expect(r).toEqual({ ok: true, specs: { weight: null, rating: null, materials: [] } });
  });

  it('trims materials, drops blanks and repeats, and limits the list', () => {
    const r = validateSpecs({ ...good, materials: ' Nylon \n\nnylon\nDown\n' }, choices);
    expect(r.ok && r.specs.materials).toEqual(['Nylon', 'Down']);
    const tooMany = Array.from({ length: MAX_MATERIALS + 1 }, (_, i) => `m${i}`).join('\n');
    expect(validateSpecs({ ...good, materials: tooMany }, choices).ok).toBe(false);
    expect(validateSpecs({ ...good, materials: 'x'.repeat(61) }, choices).ok).toBe(false);
  });

  it('ignores fields it should not read and refuses values that are not text', () => {
    const r = validateSpecs({ ...good, isAdmin: 'true', ownerId: 'gid://shopify/Product/1' }, choices);
    expect(r.ok && Object.keys(r.specs).sort()).toEqual(['materials', 'rating', 'weight']);
    expect(validateSpecs({ ...good, rating: { x: 1 } }, choices).ok).toBe(false);
  });
});