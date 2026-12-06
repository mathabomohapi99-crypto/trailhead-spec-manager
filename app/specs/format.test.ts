import { describe, expect, it } from 'vitest';
import { formatWeight, missingSpecs, numericId, parseMaterials, parseWeight } from './format';

describe('format', () => {
  it('writes a weight the way a shopper reads it', () => {
    expect(formatWeight(parseWeight('{"value":1.6,"unit":"kilograms"}'))).toBe('1.6 kg');
    expect(formatWeight(parseWeight('{"value":420,"unit":"grams"}'))).toBe('420 g');
    expect(formatWeight(parseWeight('{"value":2,"unit":"KILOGRAMS"}'))).toBe('2 kg');
  });

  it('reads nothing from a bad weight', () => {
    for (const raw of [null, undefined, '', 'nope', '{}', '{"value":"1","unit":"grams"}', '{"value":1,"unit":"stone"}']) {
      expect(parseWeight(raw)).toBeNull();
    }
  });

  it('reads a materials list', () => {
    expect(parseMaterials('["Nylon"," ","Down"]')).toEqual(['Nylon', 'Down']);
    expect(parseMaterials('not json')).toEqual([]);
    expect(parseMaterials(null)).toEqual([]);
  });

  it('calls a product missing specs when any of the three has no value (the theme hides an empty spec)', () => {
    const full = { weight: { value: 1, unit: 'kilograms' as const }, rating: 'Water-resistant', materials: ['Nylon'] };
    expect(missingSpecs(full)).toEqual([]);
    expect(missingSpecs({ ...full, weight: null })).toEqual(['weight']);
    expect(missingSpecs({ ...full, rating: '  ' })).toEqual(['rating']);
    expect(missingSpecs({ ...full, materials: [] })).toEqual(['materials']);
    expect(missingSpecs({ weight: null, rating: null, materials: [] })).toEqual(['weight', 'rating', 'materials']);
  });

  it('turns a global id into the number for the address', () => {
    expect(numericId('gid://shopify/Product/123')).toBe('123');
  });
});