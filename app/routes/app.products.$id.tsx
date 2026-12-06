import { useEffect, type FormEvent } from 'react';
import type { ActionFunctionArgs, HeadersFunction, LoaderFunctionArgs } from 'react-router';
import { data, useFetcher, useLoaderData, useRouteError } from 'react-router';
import { useAppBridge } from '@shopify/app-bridge-react';
import { boundary } from '@shopify/shopify-app-react-router/server';
import { authenticate } from '../shopify.server';
import { ensureDefinitions, getRatingChoices } from '../specs/definitions.server';
import { parseMaterials, parseWeight, WEIGHT_UNITS, type SpecKey } from '../specs/format';
import { validateSpecs, type FieldErrors, type FormValues } from '../specs/validate';

const PRODUCT_QUERY = `
  query SpecProduct($id: ID!) {
    product(id: $id) {
      id
      title
      specWeight: metafield(namespace: "custom", key: "weight") { value }
      specRating: metafield(namespace: "custom", key: "waterproof_rating") { value }
      specMaterials: metafield(namespace: "custom", key: "materials") { value }
    }
  }
`;

const SET_MUTATION = `
  mutation SaveSpecs($metafields: [MetafieldsSetInput!]!) {
    metafieldsSet(metafields: $metafields) {
      metafields { key namespace }
      userErrors { field message code elementIndex }
    }
  }
`;

const DELETE_MUTATION = `
  mutation RemoveSpecs($metafields: [MetafieldIdentifierInput!]!) {
    metafieldsDelete(metafields: $metafields) {
      deletedMetafields { key namespace ownerId }
      userErrors { field message }
    }
  }
`;

const FIELD_FOR_KEY: Record<SpecKey, keyof FieldErrors> = {
  weight: 'weight',
  rating: 'rating',
  materials: 'materials',
};

// the id in the address must be digits only
function productGid(id: string | undefined): string {
  if (!id || !/^\d+$/.test(id)) throw new Response('Not found', { status: 404 });
  return `gid://shopify/Product/${id}`;
}

export const loader = async ({ request, params }: LoaderFunctionArgs) => {
  const { admin, session } = await authenticate.admin(request);
  const gid = productGid(params.id);
  await ensureDefinitions(admin, session.shop);
  const choices = await getRatingChoices(admin);

  const json = await (await admin.graphql(PRODUCT_QUERY, { variables: { id: gid } })).json();
  const product = json.data?.product;
  if (!product) throw new Response('Not found', { status: 404 });

  const weight = parseWeight(product.specWeight?.value);
  const initial: FormValues = {
    weightValue: weight ? String(weight.value) : '',
    weightUnit: weight ? weight.unit : 'grams',
    rating: product.specRating?.value ?? '',
    materials: parseMaterials(product.specMaterials?.value).join('\n'),
  };
  return { title: product.title as string, choices, initial };
};

export const action = async ({ request, params }: ActionFunctionArgs) => {
  // Without a session the package answers and nothing below this line runs
  const { admin } = await authenticate.admin(request);
  const ownerId = productGid(params.id);

  // Everything the form sends arrives as text; only the fields we know are read
  const form = await request.formData();
  const raw: Record<string, unknown> = {};
  for (const name of ['weightValue', 'weightUnit', 'rating', 'materials']) raw[name] = form.get(name);

  const choices = await getRatingChoices(admin);
  const result = validateSpecs(raw, choices);
  // A bad value never reaches Shopify: it comes back under its field, like Shopify's own refusals
  if (!result.ok) return data({ ok: false as const, errors: result.errors, values: result.values }, { status: 422 });

  const { specs } = result;
  const toSet: { key: SpecKey; type: string; value: string }[] = [];
  const toRemove: SpecKey[] = [];
  if (specs.weight) toSet.push({ key: 'weight', type: 'weight', value: JSON.stringify(specs.weight) });
  else toRemove.push('weight');
  if (specs.rating) toSet.push({ key: 'rating', type: 'single_line_text_field', value: specs.rating });
  else toRemove.push('rating');
  if (specs.materials.length > 0) {
    toSet.push({ key: 'materials', type: 'list.single_line_text_field', value: JSON.stringify(specs.materials) });
  } else {
    toRemove.push('materials');
  }

  const errors: FieldErrors = {};
  const values: FormValues = {
    weightValue: String(raw.weightValue ?? ''),
    weightUnit: String(raw.weightUnit ?? ''),
    rating: String(raw.rating ?? ''),
    materials: String(raw.materials ?? ''),
  };
  const shopifyKey = (key: SpecKey) => (key === 'rating' ? 'waterproof_rating' : key);

  try {
    if (toSet.length > 0) {
      const res = await admin.graphql(SET_MUTATION, {
        variables: {
          metafields: toSet.map((s) => ({
            ownerId,
            namespace: 'custom',
            key: shopifyKey(s.key),
            type: s.type,
            value: s.value,
          })),
        },
      });
      const json = await res.json();
      const userErrors: { message: string; elementIndex?: number | null }[] =
        json.data?.metafieldsSet?.userErrors ?? [];
      for (const e of userErrors) {
        const key = e.elementIndex == null ? undefined : toSet[e.elementIndex]?.key;
        const field = key ? FIELD_FOR_KEY[key] : 'form';
        errors[field] = [errors[field], e.message].filter(Boolean).join(' ');
      }
    }
    // An emptied field is REMOVED, never saved as blank
    if (toRemove.length > 0 && Object.keys(errors).length === 0) {
      const res = await admin.graphql(DELETE_MUTATION, {
        variables: {
          metafields: toRemove.map((key) => ({ ownerId, namespace: 'custom', key: shopifyKey(key) })),
        },
      });
      const json = await res.json();
      const userErrors: { message: string }[] = json.data?.metafieldsDelete?.userErrors ?? [];
      if (userErrors.length > 0) errors.form = userErrors.map((e) => e.message).join(' ');
    }
  } catch {
    errors.form = 'We could not save the specs. Please try again.';
  }

  if (Object.keys(errors).length > 0) return data({ ok: false as const, errors, values }, { status: 422 });
  return { ok: true as const };
};

export default function EditProduct() {
  const { title, choices, initial } = useLoaderData<typeof loader>();
  const fetcher = useFetcher<typeof action>();
  const shopify = useAppBridge();
  const saving = fetcher.state !== 'idle';
  const result = fetcher.data;
  const failed = result && 'errors' in result ? result : null;
  const errors: FieldErrors = failed ? failed.errors : {};
  const values: FormValues = failed ? failed.values : initial;

  // a toast only on success
  useEffect(() => {
    if (result && 'ok' in result && result.ok) shopify.toast.show('Specs saved');
  }, [result, shopify]);

  const onSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (saving) return; // the button cannot make a second save
    fetcher.submit(new FormData(event.currentTarget), { method: 'POST' });
  };

  return (
    <s-page heading={title}>
      <s-link slot="breadcrumb-actions" href="/app">
        Specs
      </s-link>

      {choices.length === 0 && (
        <s-banner tone="warning" heading="No rating choices found">
          <s-paragraph>The waterproof rating definition has no choices, so no rating can be saved.</s-paragraph>
        </s-banner>
      )}
      {errors.form && (
        <s-banner tone="critical" heading="The specs were not saved">
          <s-paragraph>{errors.form}</s-paragraph>
        </s-banner>
      )}

      <form data-save-bar onSubmit={onSubmit} key={failed ? JSON.stringify(failed.errors) : 'form'}>
        <s-section heading="Specs">
          <s-stack gap="base">
            <s-stack direction="inline" gap="base">
              <s-number-field
                label="Weight"
                name="weightValue"
                defaultValue={values.weightValue}
                error={errors.weight}
              />
              <s-select label="Unit" name="weightUnit" value={values.weightUnit}>
                {WEIGHT_UNITS.map((unit) => (
                  <s-option key={unit} value={unit}>
                    {unit}
                  </s-option>
                ))}
              </s-select>
            </s-stack>
            <s-select label="Waterproof rating" name="rating" value={values.rating} error={errors.rating}>
              <s-option value="">Not set</s-option>
              {choices.map((choice) => (
                <s-option key={choice} value={choice}>
                  {choice}
                </s-option>
              ))}
            </s-select>
            <s-text-area
              label="Materials"
              name="materials"
              details="One material per line. Add a line to add one, delete a line to remove one."
              rows={5}
              defaultValue={values.materials}
              error={errors.materials}
            />
            <s-button type="submit" variant="primary" loading={saving} disabled={saving}>
              Save
            </s-button>
          </s-stack>
        </s-section>
      </form>
    </s-page>
  );
}

export function ErrorBoundary() {
  return boundary.error(useRouteError());
}

export const headers: HeadersFunction = (headersArgs) => boundary.headers(headersArgs);