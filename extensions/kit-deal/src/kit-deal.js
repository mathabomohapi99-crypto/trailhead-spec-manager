// The kit deal. Two rules, one configuration (a JSON metafield on the discount). Every number comes from the
// configuration. Pure functions: they never throw on a cart or a configuration, so they are tested with plain JSON.
export const NO_OPERATIONS = { operations: [] };

// A bad number must not give the shop away: these caps are what "silly" means
const MAX_PERCENT = 50;
const MAX_MINIMUM_SPEND = 1_000_000;
const MAX_WEIGHT_KG = 1000;
const MAX_TYPES = 20;

const GRAMS_PER_UNIT = { GRAMS: 1, KILOGRAMS: 1000, OUNCES: 28.349523125, POUNDS: 453.59237 };

const isNumber = (v) => typeof v === 'number' && Number.isFinite(v);
const normalize = (t) => (typeof t === 'string' ? t.trim().toLowerCase() : '');
const bad = (problem) => ({ config: null, problem });

// Returns { config } when the configuration is usable, or { config: null, problem } when it is not.
// Unknown fields are ignored; every known field must be present and sensible. No coercion: "ten" is not 10.
export function parseConfig(raw) {
  let value = raw;
  if (value === null || value === undefined) return bad('the configuration is missing');
  if (typeof value === 'string') {
    try {
      value = JSON.parse(value);
    } catch {
      return bad('the configuration is not JSON');
    }
  }
  if (typeof value !== 'object' || value === null || Array.isArray(value)) {
    return bad('the configuration is not an object');
  }
  const { mainTypes, twoKindsPercent, threeOrMoreKindsPercent, freeShippingMinimum, maxWeightKg } = value;

  if (!Array.isArray(mainTypes) || mainTypes.length === 0 || mainTypes.length > MAX_TYPES) {
    return bad('mainTypes must be a list of 1 to 20 product types');
  }
  const types = [];
  for (const t of mainTypes) {
    const n = normalize(t);
    if (n === '') return bad('mainTypes must only hold non-empty text');
    if (!types.includes(n)) types.push(n);
  }
  for (const [name, p] of [['twoKindsPercent', twoKindsPercent], ['threeOrMoreKindsPercent', threeOrMoreKindsPercent]]) {
    if (!isNumber(p) || p < 0 || p > MAX_PERCENT) return bad(`${name} must be a number from 0 to ${MAX_PERCENT}`);
  }
  if (threeOrMoreKindsPercent < twoKindsPercent) return bad('threeOrMoreKindsPercent must not be less than twoKindsPercent');
  if (!isNumber(freeShippingMinimum) || freeShippingMinimum <= 0 || freeShippingMinimum > MAX_MINIMUM_SPEND) {
    return bad('freeShippingMinimum must be a number above zero');
  }
  if (!isNumber(maxWeightKg) || maxWeightKg <= 0 || maxWeightKg > MAX_WEIGHT_KG) {
    return bad('maxWeightKg must be a number above zero');
  }
  return {
    config: { mainTypes: types, twoKindsPercent, threeOrMoreKindsPercent, freeShippingMinimum, maxWeightKg },
    problem: null,
  };
}

// ---------- rule 1: the kit discount (counts KINDS, not items or lines) ----------
export function kitDiscount(lines, config) {
  const included = lines.filter((l) => config.mainTypes.includes(normalize(l.productType)));
  const kinds = new Set(included.map((l) => normalize(l.productType)));
  const count = kinds.size;
  let percentage = 0;
  if (count >= 3) percentage = config.threeOrMoreKindsPercent;
  else if (count === 2) percentage = config.twoKindsPercent;
  if (percentage <= 0) return null;
  return { percentage, kinds: count, lineIds: included.map((l) => l.id) };
}

export function kitRun(input) {
  const discount = input?.discount;
  const classes = Array.isArray(discount?.discountClasses) ? discount.discountClasses : [];
  if (!classes.includes('PRODUCT')) return NO_OPERATIONS;
  const { config, problem } = parseConfig(discount?.metafield?.jsonValue);
  if (!config) {
    console.log(`kit-deal: no kit discount, ${problem}`);
    return NO_OPERATIONS;
  }
  const lines = [];
  for (const line of input?.cart?.lines ?? []) {
    const merchandise = line?.merchandise;
    // lines that are not variants are ignored
    if (merchandise?.__typename === 'ProductVariant') {
      lines.push({ id: line.id, productType: merchandise.product?.productType });
    }
  }
  const result = kitDiscount(lines, config);
  console.log(JSON.stringify({ rule: 'kit', config, kinds: result ? result.kinds : 0 }));
  if (!result) return NO_OPERATIONS;
  return {
    operations: [
      {
        productDiscountsAdd: {
          candidates: [
            {
              message: `Kit deal: ${result.percentage}% off for ${result.kinds} kinds of gear`,
              targets: result.lineIds.map((id) => ({ cartLine: { id } })),
              value: { percentage: { value: result.percentage } },
            },
          ],
          selectionStrategy: 'FIRST',
        },
      },
    ],
  };
}

// ---------- rule 2: free shipping, up to a weight limit ----------
// A weight in grams. A weight we cannot read (negative, or a unit we do not know) is Infinity: we cannot prove
// the order is light, so the customer pays shipping. No weight at all counts as 0.
export function toGrams(weight, unit) {
  if (weight === null || weight === undefined || weight === 0) return 0;
  const factor = GRAMS_PER_UNIT[unit];
  if (!isNumber(weight) || weight < 0 || factor === undefined) return Infinity;
  return weight * factor;
}

export function shippingRun(input) {
  const discount = input?.discount;
  const classes = Array.isArray(discount?.discountClasses) ? discount.discountClasses : [];
  if (!classes.includes('SHIPPING')) return NO_OPERATIONS;
  const { config, problem } = parseConfig(discount?.metafield?.jsonValue);
  if (!config) {
    console.log(`kit-deal: no free shipping, ${problem}`);
    return NO_OPERATIONS;
  }

  // amounts arrive as strings: compare them as numbers
  const subtotal = Number(input?.cart?.cost?.subtotalAmount?.amount);

  let grams = 0;
  for (const line of input?.cart?.lines ?? []) {
    const m = line?.merchandise;
    // a gift card or a digital map does not ship: it weighs nothing
    if (m?.__typename !== 'ProductVariant' || m.requiresShipping === false) continue;
    const quantity = Number(line.quantity);
    if (quantity === 0) continue;
    grams += toGrams(m.weight, m.weightUnit) * (Number.isFinite(quantity) && quantity > 0 ? quantity : Infinity);
  }

  // before the kit discount (the cart subtotal), and exactly the minimum qualifies
  const meetsMinimum = subtotal >= config.freeShippingMinimum;
  // exactly the limit still qualifies: "more than" the limit does not
  const underLimit = grams <= config.maxWeightKg * 1000;
  console.log(JSON.stringify({ rule: 'shipping', config, subtotal, grams }));
  if (!meetsMinimum || !underLimit) return NO_OPERATIONS;

  // only shipped delivery groups: pick-up is left alone
  const groups = (input?.cart?.deliveryGroups ?? []).filter((g) =>
    (g?.deliveryOptions ?? []).some((o) => o?.deliveryMethodType === 'SHIPPING'),
  );
  if (groups.length === 0) return NO_OPERATIONS;
  return {
    operations: [
      {
        deliveryDiscountsAdd: {
          candidates: [
            {
              message: `Free shipping on orders of R${config.freeShippingMinimum} or more, up to ${config.maxWeightKg} kg`,
              targets: groups.map((g) => ({ deliveryGroup: { id: g.id } })),
              value: { percentage: { value: 100 } },
            },
          ],
          selectionStrategy: 'ALL',
        },
      },
    ],
  };
}