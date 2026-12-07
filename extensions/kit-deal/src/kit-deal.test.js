import { beforeEach, describe, expect, it, vi } from 'vitest';
import { kitRun, parseConfig, shippingRun } from './kit-deal.js';

const good = {
  mainTypes: ['Jacket', 'Tent', 'Boots', 'Pack'],
  twoKindsPercent: 5,
  threeOrMoreKindsPercent: 10,
  freeShippingMinimum: 2500,
  maxWeightKg: 10,
};
const NONE = { operations: [] };

beforeEach(() => vi.spyOn(console, 'log').mockImplementation(() => {}));

// ----- kit discount -----
const item = (id, productType) => ({ id, quantity: 1, merchandise: { __typename: 'ProductVariant', product: { productType } } });
const kit = (lines, jsonValue = good, classes = ['PRODUCT', 'SHIPPING']) => ({
  cart: { lines },
  discount: { discountClasses: classes, metafield: jsonValue === null ? null : { jsonValue } },
});
const candidate = (result) => result.operations[0].productDiscountsAdd.candidates[0];

describe('kit discount', () => {
  it('one kind gets nothing, however many items or lines', () => {
    expect(kitRun(kit([item('a', 'Jacket')]))).toEqual(NONE);
    expect(kitRun(kit([item('a', 'Jacket'), item('b', 'Jacket'), item('c', 'Jacket')]))).toEqual(NONE);
  });

  it('two kinds get 5% on those lines', () => {
    const c = candidate(kitRun(kit([item('a', 'Jacket'), item('b', 'Tent')])));
    expect(c.value).toEqual({ percentage: { value: 5 } });
    expect(c.targets).toEqual([{ cartLine: { id: 'a' } }, { cartLine: { id: 'b' } }]);
    expect(c.message).toContain('5%');
  });

  it('two jackets and a tent are two kinds, and both jacket lines are discounted', () => {
    const c = candidate(kitRun(kit([item('a', 'Jacket'), item('b', 'Jacket'), item('c', 'Tent')])));
    expect(c.value).toEqual({ percentage: { value: 5 } });
    expect(c.targets).toHaveLength(3);
  });

  it('three kinds get 10% and the accessory stays at full price', () => {
    const c = candidate(kitRun(kit([item('a', 'Jacket'), item('b', 'Tent'), item('c', 'Boots'), item('d', 'Accessory')])));
    expect(c.value).toEqual({ percentage: { value: 10 } });
    expect(c.targets.map((t) => t.cartLine.id)).toEqual(['a', 'b', 'c']);
    expect(c.message).toContain('10%');
  });

  it('four kinds are still 10%, not more', () => {
    const c = candidate(kitRun(kit([item('a', 'Jacket'), item('b', 'Tent'), item('c', 'Boots'), item('d', 'Pack')])));
    expect(c.value).toEqual({ percentage: { value: 10 } });
  });

  it('an accessory never counts as a kind', () => {
    expect(kitRun(kit([item('a', 'Jacket'), item('b', 'Accessory')]))).toEqual(NONE);
    expect(kitRun(kit([item('a', 'Accessory'), item('b', 'Accessory')]))).toEqual(NONE);
  });

  it('a type is matched without caring about case or spaces', () => {
    const c = candidate(kitRun(kit([item('a', ' jacket '), item('b', 'TENT')])));
    expect(c.value).toEqual({ percentage: { value: 5 } });
  });

  it('lines that are not variants are ignored', () => {
    const custom = { id: 'x', quantity: 1, merchandise: { __typename: 'CustomProduct' } };
    expect(kitRun(kit([item('a', 'Jacket'), custom]))).toEqual(NONE);
  });

  it('an empty cart gets nothing and does not throw', () => {
    expect(kitRun(kit([]))).toEqual(NONE);
  });

  it('does nothing when the discount does not have the PRODUCT class', () => {
    expect(kitRun(kit([item('a', 'Jacket'), item('b', 'Tent')], good, ['SHIPPING']))).toEqual(NONE);
  });
});

// ----- free shipping -----
const parcel = (weight, weightUnit, quantity = 1, extra = {}) => ({
  quantity,
  merchandise: { __typename: 'ProductVariant', requiresShipping: true, weight, weightUnit, ...extra },
});
const shipping = ({ amount = '3000.00', lines = [parcel(1, 'KILOGRAMS')], config = good, classes = ['PRODUCT', 'SHIPPING'], groups } = {}) => ({
  cart: {
    cost: { subtotalAmount: { amount } },
    lines,
    deliveryGroups: groups ?? [{ id: 'g1', deliveryOptions: [{ handle: 'h1', deliveryMethodType: 'SHIPPING' }] }],
  },
  discount: { discountClasses: classes, metafield: config === null ? null : { jsonValue: config } },
});
const free = (result) => result.operations[0].deliveryDiscountsAdd.candidates[0];

describe('free shipping', () => {
  it('R2 500 exactly and under 10 kg gets free shipping on the shipped group', () => {
    const c = free(shippingRun(shipping({ amount: '2500.00', lines: [parcel(9, 'KILOGRAMS')] })));
    expect(c.value).toEqual({ percentage: { value: 100 } });
    expect(c.targets).toEqual([{ deliveryGroup: { id: 'g1' } }]);
  });

  it('R2 499.99 gets nothing', () => {
    expect(shippingRun(shipping({ amount: '2499.99' }))).toEqual(NONE);
  });

  it('compares the subtotal as a number: R300 does not beat R2 500, R999 does not beat R2 500', () => {
    expect(shippingRun(shipping({ amount: '300.00' }))).toEqual(NONE);
    expect(shippingRun(shipping({ amount: '999.00' }))).toEqual(NONE);
    expect(shippingRun(shipping({ amount: '10000.00' }))).not.toEqual(NONE);
  });

  it('a Family Cabin Tent and boots (10.8 kg) pay shipping whatever they spent', () => {
    const lines = [parcel(9.5, 'KILOGRAMS'), parcel(1.3, 'KILOGRAMS')];
    expect(shippingRun(shipping({ amount: '9000.00', lines }))).toEqual(NONE);
  });

  it('exactly 10 kg still gets free shipping; more than 10 kg does not', () => {
    expect(shippingRun(shipping({ lines: [parcel(10000, 'GRAMS')] }))).not.toEqual(NONE);
    expect(shippingRun(shipping({ lines: [parcel(10001, 'GRAMS')] }))).toEqual(NONE);
  });

  it('adds weights up with their units: kilograms, pounds, ounces and grams', () => {
    expect(shippingRun(shipping({ lines: [parcel(9.5, 'KILOGRAMS'), parcel(1300, 'GRAMS')] }))).toEqual(NONE);
    expect(shippingRun(shipping({ lines: [parcel(22, 'POUNDS')] }))).not.toEqual(NONE);
    expect(shippingRun(shipping({ lines: [parcel(23, 'POUNDS')] }))).toEqual(NONE);
    expect(shippingRun(shipping({ lines: [parcel(350, 'OUNCES')] }))).toEqual(NONE);
  });

  it('multiplies by the quantity', () => {
    expect(shippingRun(shipping({ lines: [parcel(3, 'KILOGRAMS', 4)] }))).toEqual(NONE);
    expect(shippingRun(shipping({ lines: [parcel(3, 'KILOGRAMS', 3)] }))).not.toEqual(NONE);
  });

  it('a variant with no weight counts as 0, and a line that does not ship weighs nothing', () => {
    expect(shippingRun(shipping({ lines: [parcel(null, 'GRAMS')] }))).not.toEqual(NONE);
    const giftCard = parcel(50, 'KILOGRAMS', 1, { requiresShipping: false });
    expect(shippingRun(shipping({ lines: [parcel(9, 'KILOGRAMS'), giftCard] }))).not.toEqual(NONE);
  });

  it('a weight we cannot read means the customer pays shipping', () => {
    expect(shippingRun(shipping({ lines: [parcel(1, 'STONES')] }))).toEqual(NONE);
    expect(shippingRun(shipping({ lines: [parcel(-5, 'GRAMS')] }))).toEqual(NONE);
  });

  it('leaves pick-up alone', () => {
    const groups = [
      { id: 'pickup', deliveryOptions: [{ handle: 'p', deliveryMethodType: 'PICK_UP' }] },
      { id: 'ship', deliveryOptions: [{ handle: 's', deliveryMethodType: 'SHIPPING' }] },
    ];
    expect(free(shippingRun(shipping({ groups }))).targets).toEqual([{ deliveryGroup: { id: 'ship' } }]);
    const onlyPickup = [groups[0]];
    expect(shippingRun(shipping({ groups: onlyPickup }))).toEqual(NONE);
  });

  it('a subtotal that is not a number gets nothing', () => {
    expect(shippingRun(shipping({ amount: 'abc' }))).toEqual(NONE);
  });

  it('does nothing without the SHIPPING class', () => {
    expect(shippingRun(shipping({ classes: ['PRODUCT'] }))).toEqual(NONE);
  });
});

// ----- the configuration (the second twist: a bad number cannot break checkout) -----
describe('configuration', () => {
  it('accepts a good configuration, and ignores a field it does not know', () => {
    const { config } = parseConfig({ ...good, surprise: 'yes' });
    expect(config).toEqual({
      mainTypes: ['jacket', 'tent', 'boots', 'pack'],
      twoKindsPercent: 5,
      threeOrMoreKindsPercent: 10,
      freeShippingMinimum: 2500,
      maxWeightKg: 10,
    });
  });

  it('reads a configuration that arrived as JSON text', () => {
    expect(parseConfig(JSON.stringify(good)).config).not.toBeNull();
  });

  const refused = [
    ['missing', undefined],
    ['null', null],
    ['not JSON', '{not json'],
    ['a number', 42],
    ['a list', [1, 2]],
    ['a percentage of 150', { ...good, threeOrMoreKindsPercent: 150 }],
    ['a negative percentage', { ...good, twoKindsPercent: -5 }],
    ['three kinds worth less than two', { ...good, twoKindsPercent: 20, threeOrMoreKindsPercent: 10 }],
    ['a negative weight limit', { ...good, maxWeightKg: -10 }],
    ['a weight limit of zero', { ...good, maxWeightKg: 0 }],
    ['a weight limit written as text', { ...good, maxWeightKg: 'ten' }],
    ['a minimum spend of zero (free shipping on everything)', { ...good, freeShippingMinimum: 0 }],
    ['an empty type list', { ...good, mainTypes: [] }],
    ['a type list with a blank', { ...good, mainTypes: ['Jacket', '  '] }],
    ['a missing field', { mainTypes: ['Jacket'] }],
  ];
  it.each(refused)('refuses %s', (_name, value) => {
    const r = parseConfig(value);
    expect(r.config).toBeNull();
    expect(typeof r.problem).toBe('string');
  });

  it('a bad configuration gives NO discount and NO free shipping, and never throws', () => {
    for (const [, value] of refused) {
      expect(kitRun(kit([item('a', 'Jacket'), item('b', 'Tent')], value))).toEqual(NONE);
      expect(shippingRun(shipping({ config: value }))).toEqual(NONE);
    }
    expect(kitRun(kit([item('a', 'Jacket'), item('b', 'Tent')], null))).toEqual(NONE);
    expect(shippingRun(shipping({ config: null }))).toEqual(NONE);
  });

  it('never throws on carts of any shape', () => {
    const odd = [undefined, null, {}, { cart: null }, { cart: { lines: null } }, { cart: { lines: [null, {}, { merchandise: null }] } }];
    for (const input of odd) {
      expect(kitRun(input)).toEqual(NONE);
      expect(shippingRun(input)).toEqual(NONE);
    }
    const withConfig = { discount: { discountClasses: ['PRODUCT', 'SHIPPING'], metafield: { jsonValue: good } }, cart: { lines: [null, {}, { merchandise: null }] } };
    expect(kitRun(withConfig)).toEqual(NONE);
    expect(shippingRun(withConfig)).toEqual(NONE);
  });
});