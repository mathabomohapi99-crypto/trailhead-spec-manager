import type { HeadersFunction, LoaderFunctionArgs } from 'react-router';
import { useLoaderData, useNavigate, useRouteError } from 'react-router';
import { useAppBridge } from '@shopify/app-bridge-react';
import { boundary } from '@shopify/shopify-app-react-router/server';
import { authenticate } from '../shopify.server';
import { ensureDefinitions } from '../specs/definitions.server';
import {
  formatWeight,
  missingSpecs,
  numericId,
  parseMaterials,
  parseWeight,
} from '../specs/format';

const PAGE_SIZE = 10;

const PRODUCTS_QUERY = `
  query SpecProducts($first: Int, $after: String, $last: Int, $before: String) {
    products(first: $first, after: $after, last: $last, before: $before, sortKey: TITLE) {
      nodes {
        id
        title
        specWeight: metafield(namespace: "custom", key: "weight") { value }
        specRating: metafield(namespace: "custom", key: "waterproof_rating") { value }
        specMaterials: metafield(namespace: "custom", key: "materials") { value }
      }
      pageInfo { hasNextPage hasPreviousPage startCursor endCursor }
    }
  }
`;

interface ProductNode {
  id: string;
  title: string;
  specWeight: { value: string } | null;
  specRating: { value: string } | null;
  specMaterials: { value: string } | null;
}

export const loader = async ({ request }: LoaderFunctionArgs) => {
  const { admin, session } = await authenticate.admin(request);
  // The app sets itself up on a store that has no definitions yet
  const setup = await ensureDefinitions(admin, session.shop);

  const url = new URL(request.url);
  const after = url.searchParams.get('after');
  const before = url.searchParams.get('before');
  const variables = before
    ? { last: PAGE_SIZE, before, first: null, after: null }
    : { first: PAGE_SIZE, after, last: null, before: null };

  const response = await admin.graphql(PRODUCTS_QUERY, { variables });
  const json = await response.json();
  // what a page costs: requested and actual (read it in the terminal while the app runs)
  console.log('SpecProducts cost', JSON.stringify(json.extensions?.cost));
  const connection = json.data.products;

  const rows = (connection.nodes as ProductNode[]).map((node) => {
    const weight = parseWeight(node.specWeight?.value);
    const rating = node.specRating?.value ?? null;
    const materials = parseMaterials(node.specMaterials?.value);
    return {
      id: node.id,
      title: node.title,
      weight: formatWeight(weight),
      rating: rating ?? '',
      materials: materials.join(', '),
      missing: missingSpecs({ weight, rating, materials }),
    };
  });

  return { rows, pageInfo: connection.pageInfo, setupErrors: setup.errors };
};

export default function Index() {
  const { rows, pageInfo, setupErrors } = useLoaderData<typeof loader>();
  const navigate = useNavigate();
  const shopify = useAppBridge();

  // Cancelling the picker answers undefined: nothing happens
  const pickProduct = async () => {
    const selected = await shopify.resourcePicker({ type: 'product', multiple: false });
    if (!selected || selected.length === 0) return;
    void navigate(`/app/products/${numericId(selected[0].id)}`);
  };

  return (
    <s-page heading="Trailhead specs">
      <s-button slot="primary-action" onClick={pickProduct}>
        Edit a product
      </s-button>

      {setupErrors.length > 0 && (
        <s-banner tone="critical" heading="The spec definitions could not be set up">
          {setupErrors.map((message) => (
            <s-paragraph key={message}>{message}</s-paragraph>
          ))}
        </s-banner>
      )}

      <s-section padding="none">
        <s-table
          paginate
          hasNextPage={pageInfo.hasNextPage}
          hasPreviousPage={pageInfo.hasPreviousPage}
          onNextPage={() => void navigate(`?after=${encodeURIComponent(pageInfo.endCursor)}`)}
          onPreviousPage={() => void navigate(`?before=${encodeURIComponent(pageInfo.startCursor)}`)}
        >
          <s-table-header-row>
            <s-table-header listSlot="primary">Product</s-table-header>
            <s-table-header>Weight</s-table-header>
            <s-table-header>Waterproof rating</s-table-header>
            <s-table-header>Materials</s-table-header>
            <s-table-header>Specs</s-table-header>
          </s-table-header-row>
          <s-table-body>
            {rows.map((row) => (
              <s-table-row key={row.id}>
                <s-table-cell>
                  <s-link href={`/app/products/${numericId(row.id)}`}>{row.title}</s-link>
                </s-table-cell>
                <s-table-cell>{row.weight}</s-table-cell>
                <s-table-cell>{row.rating}</s-table-cell>
                <s-table-cell>{row.materials}</s-table-cell>
                <s-table-cell>
                  {row.missing.length > 0 ? (
                    <s-badge tone="warning">Missing specs</s-badge>
                  ) : (
                    <s-badge tone="success">Complete</s-badge>
                  )}
                </s-table-cell>
              </s-table-row>
            ))}
          </s-table-body>
        </s-table>
      </s-section>
    </s-page>
  );
}

export function ErrorBoundary() {
  return boundary.error(useRouteError());
}

export const headers: HeadersFunction = (headersArgs) => boundary.headers(headersArgs);