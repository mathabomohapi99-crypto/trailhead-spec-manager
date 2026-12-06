// The app sets itself up. It creates a definition when it does not exist, never touches one that does,
// and never invents a value. The ONLY copy of the rating choices at run time is the definition in Shopify.
import type { AdminApiContext } from '@shopify/shopify-app-react-router/server';

export type Admin = Pick<AdminApiContext, 'graphql'>;

// Same type, validations and storefront access as the 13.3 definitions. The rating list below is used ONLY
// to create the definition on a store that has none; it is never read for validation or for the form.
const SPEC_DEFINITIONS = [
  {
    key: 'weight',
    name: 'Weight',
    type: 'weight',
    description: 'What the product weighs, as a shopper reads it.',
    validations: [
      { name: 'min', value: '{"value":1,"unit":"grams"}' },
      { name: 'max', value: '{"value":50,"unit":"kilograms"}' },
    ],
  },
  {
    key: 'waterproof_rating',
    name: 'Waterproof rating',
    type: 'single_line_text_field',
    description: 'How well the product keeps the rain out. One of the preset choices.',
    validations: [
      {
        name: 'choices',
        value: JSON.stringify([
          'Not waterproof',
          'Water-resistant',
          'Waterproof 10 000 mm',
          'Waterproof 20 000 mm',
        ]),
      },
    ],
  },
  {
    key: 'materials',
    name: 'Materials',
    type: 'list.single_line_text_field',
    description: 'What the product is made of, one material per entry.',
    validations: [],
  },
] as const;

const EXISTING_QUERY = `
  query SpecDefinitions {
    metafieldDefinitions(ownerType: PRODUCT, namespace: "custom", first: 50) {
      nodes { key }
    }
  }
`;

const CREATE_MUTATION = `
  mutation CreateSpecDefinition($definition: MetafieldDefinitionInput!) {
    metafieldDefinitionCreate(definition: $definition) {
      createdDefinition { id key }
      userErrors { field message code }
    }
  }
`;

const CHOICES_QUERY = `
  query RatingChoices {
    metafieldDefinitions(ownerType: PRODUCT, namespace: "custom", key: "waterproof_rating", first: 1) {
      nodes { validations { name value } }
    }
  }
`;

// Remembered per shop while the server runs, so a page load does not check again
const checked = new Set<string>();

export async function ensureDefinitions(admin: Admin, shop: string): Promise<{ errors: string[] }> {
  if (checked.has(shop)) return { errors: [] };
  const errors: string[] = [];

  const existingJson = await (await admin.graphql(EXISTING_QUERY)).json();
  if (existingJson.errors) {
    return { errors: ['Could not read the definitions: ' + JSON.stringify(existingJson.errors)] };
  }
  const existing = new Set<string>(
    (existingJson.data?.metafieldDefinitions?.nodes ?? []).map((n: { key: string }) => n.key),
  );

  for (const def of SPEC_DEFINITIONS) {
    if (existing.has(def.key)) continue;
    const res = await admin.graphql(CREATE_MUTATION, {
      variables: {
        definition: {
          name: def.name,
          namespace: 'custom',
          key: def.key,
          ownerType: 'PRODUCT',
          type: def.type,
          description: def.description,
          validations: def.validations,
          access: { storefront: 'PUBLIC_READ' },
        },
      },
    });
    const json = await res.json();
    if (json.errors) {
      errors.push(`${def.name}: ${JSON.stringify(json.errors)}`);
      continue;
    }
    const userErrors: { message: string; code?: string }[] =
      json.data?.metafieldDefinitionCreate?.userErrors ?? [];
    // TAKEN means someone else (another run, another person) made it a moment ago: that is fine
    const real = userErrors.filter((e) => e.code !== 'TAKEN');
    if (real.length > 0) errors.push(`${def.name}: ${real.map((e) => e.message).join(' ')}`);
  }

  if (errors.length === 0) checked.add(shop);
  return { errors };
}

// The rating's choices, read from Shopify (a JSON array in a string)
export async function getRatingChoices(admin: Admin): Promise<string[]> {
  const json = await (await admin.graphql(CHOICES_QUERY)).json();
  const validations: { name: string; value: string }[] =
    json.data?.metafieldDefinitions?.nodes?.[0]?.validations ?? [];
  const choices = validations.find((v) => v.name === 'choices');
  if (!choices) return [];
  try {
    const parsed: unknown = JSON.parse(choices.value);
    return Array.isArray(parsed) ? parsed.filter((c): c is string => typeof c === 'string') : [];
  } catch {
    return [];
  }
}