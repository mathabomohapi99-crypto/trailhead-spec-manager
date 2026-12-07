# Shopify App Template - React Router

This is a template for building a [Shopify app](https://shopify.dev/docs/apps/getting-started) using [React Router](https://reactrouter.com/). It was forked from the [Shopify Remix app template](https://github.com/Shopify/shopify-app-template-remix) and converted to React Router.

Rather than cloning this repo, follow the [Quick Start steps](https://github.com/Shopify/shopify-app-template-react-router#quick-start).

Visit the [`shopify.dev` documentation](https://shopify.dev/docs/api/shopify-app-react-router) for more details on the React Router app package.

## Upgrading from Remix

If you have an existing Remix app that you want to upgrade to React Router, please follow the [upgrade guide](https://github.com/Shopify/shopify-app-template-react-router/wiki/Upgrading-from-Remix). Otherwise, please follow the quick start guide below.

## Quick start

### Prerequisites

Before you begin, you'll need to [download and install the Shopify CLI](https://shopify.dev/docs/apps/tools/cli/getting-started) if you haven't already.

### Setup

```shell
shopify app init --template=https://github.com/Shopify/shopify-app-template-react-router
```

### Local Development

```shell
shopify app dev
```

Press P to open the URL to your app. Once you click install, you can start development.

Local development is powered by [the Shopify CLI](https://shopify.dev/docs/apps/tools/cli). It logs into your account, connects to an app, provides environment variables, updates remote config, creates a tunnel and provides commands to generate extensions.

### Authenticating and querying data

To authenticate and query data you can use the `shopify` const that is exported from `/app/shopify.server.js`:

```js
export async function loader({ request }) {
  const { admin } = await shopify.authenticate.admin(request);

  const response = await admin.graphql(`
    {
      products(first: 25) {
        nodes {
          title
          description
        }
      }
    }`);

  const {
    data: {
      products: { nodes },
    },
  } = await response.json();

  return nodes;
}
```

This template comes pre-configured with examples of:

1. Setting up your Shopify app in [/app/shopify.server.ts](https://github.com/Shopify/shopify-app-template-react-router/blob/main/app/shopify.server.ts)
2. Querying data using Graphql. Please see: [/app/routes/app.\_index.tsx](https://github.com/Shopify/shopify-app-template-react-router/blob/main/app/routes/app._index.tsx).
3. Responding to webhooks. Please see [/app/routes/webhooks.tsx](https://github.com/Shopify/shopify-app-template-react-router/blob/main/app/routes/webhooks.app.uninstalled.tsx).

Please read the [documentation for @shopify/shopify-app-react-router](https://shopify.dev/docs/api/shopify-app-react-router) to see what other API's are available.

## Shopify Dev MCP

This template is configured with the Shopify Dev MCP. This instructs [Cursor](https://cursor.com/), [GitHub Copilot](https://github.com/features/copilot) and [Claude Code](https://claude.com/product/claude-code) and [Google Gemini CLI](https://github.com/google-gemini/gemini-cli) to use the Shopify Dev MCP.

For more information on the Shopify Dev MCP please read [the documentation](https://shopify.dev/docs/apps/build/devmcp).

## Deployment

### Application Storage

This template uses [Prisma](https://www.prisma.io/) to store session data, by default using an [SQLite](https://www.sqlite.org/index.html) database.
The database is defined as a Prisma schema in `prisma/schema.prisma`.

This use of SQLite works in production if your app runs as a single instance.
The database that works best for you depends on the data your app needs and how it is queried.
Here’s a short list of databases providers that provide a free tier to get started:

| Database   | Type             | Hosters                                                                                                                                                                                                                                    |
| ---------- | ---------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| MySQL      | SQL              | [Digital Ocean](https://www.digitalocean.com/products/managed-databases-mysql), [Planet Scale](https://planetscale.com/), [Amazon Aurora](https://aws.amazon.com/rds/aurora/), [Google Cloud SQL](https://cloud.google.com/sql/docs/mysql) |
| PostgreSQL | SQL              | [Digital Ocean](https://www.digitalocean.com/products/managed-databases-postgresql), [Amazon Aurora](https://aws.amazon.com/rds/aurora/), [Google Cloud SQL](https://cloud.google.com/sql/docs/postgres)                                   |
| Redis      | Key-value        | [Digital Ocean](https://www.digitalocean.com/products/managed-databases-redis), [Amazon MemoryDB](https://aws.amazon.com/memorydb/)                                                                                                        |
| MongoDB    | NoSQL / Document | [Digital Ocean](https://www.digitalocean.com/products/managed-databases-mongodb), [MongoDB Atlas](https://www.mongodb.com/atlas/database)                                                                                                  |

To use one of these, you can use a different [datasource provider](https://www.prisma.io/docs/reference/api-reference/prisma-schema-reference#datasource) in your `schema.prisma` file, or a different [SessionStorage adapter package](https://github.com/Shopify/shopify-api-js/blob/main/packages/shopify-api/docs/guides/session-storage.md).

### Build

Build the app by running the command below with the package manager of your choice:

Using yarn:

```shell
yarn build
```

Using npm:

```shell
npm run build
```

Using pnpm:

```shell
pnpm run build
```

## Hosting

When you're ready to set up your app in production, you can follow [our deployment documentation](https://shopify.dev/docs/apps/launch/deployment) to host it externally. From there, you have a few options:

- [Google Cloud Run](https://shopify.dev/docs/apps/launch/deployment/deploy-to-google-cloud-run): This tutorial is written specifically for this example repo, and is compatible with the extended steps included in the subsequent [**Build your app**](tutorial) in the **Getting started** docs. It is the most detailed tutorial for taking a React Router-based Shopify app and deploying it to production. It includes configuring permissions and secrets, setting up a production database, and even hosting your apps behind a load balancer across multiple regions.
- [Fly.io](https://fly.io/docs/js/shopify/): Leverages the Fly.io CLI to quickly launch Shopify apps to a single machine.
- [Render](https://render.com/docs/deploy-shopify-app): This tutorial guides you through using Docker to deploy and install apps on a Dev store.
- [Manual deployment guide](https://shopify.dev/docs/apps/launch/deployment/deploy-to-hosting-service): This resource provides general guidance on the requirements of deployment including environment variables, secrets, and persistent data.

When you reach the step for [setting up environment variables](https://shopify.dev/docs/apps/deployment/web#set-env-vars), you also need to set the variable `NODE_ENV=production`.

## Gotchas / Troubleshooting

### Database tables don't exist

If you get an error like:

```
The table `main.Session` does not exist in the current database.
```

Create the database for Prisma. Run the `setup` script in `package.json` using `npm`, `yarn` or `pnpm`.

### Navigating/redirecting breaks an embedded app

Embedded apps must maintain the user session, which can be tricky inside an iFrame. To avoid issues:

1. Use `Link` from `react-router` or `@shopify/polaris`. Do not use `<a>`.
2. Use `redirect` returned from `authenticate.admin`. Do not use `redirect` from `react-router`
3. Use `useSubmit` from `react-router`.

This only applies if your app is embedded, which it will be by default.

### Webhooks: shop-specific webhook subscriptions aren't updated

If you are registering webhooks in the `afterAuth` hook, using `shopify.registerWebhooks`, you may find that your subscriptions aren't being updated.

Instead of using the `afterAuth` hook declare app-specific webhooks in the `shopify.app.toml` file. This approach is easier since Shopify will automatically sync changes every time you run `deploy` (e.g: `npm run deploy`). Please read these guides to understand more:

1. [app-specific vs shop-specific webhooks](https://shopify.dev/docs/apps/build/webhooks/subscribe#app-specific-subscriptions)
2. [Create a subscription tutorial](https://shopify.dev/docs/apps/build/webhooks/subscribe/get-started?deliveryMethod=https)

If you do need shop-specific webhooks, keep in mind that the package calls `afterAuth` in 2 scenarios:

- After installing the app
- When an access token expires

During normal development, the app won't need to re-authenticate most of the time, so shop-specific subscriptions aren't updated. To force your app to update the subscriptions, uninstall and reinstall the app. Revisiting the app will call the `afterAuth` hook.

### Webhooks: Admin created webhook failing HMAC validation

Webhooks subscriptions created in the [Shopify admin](https://help.shopify.com/en/manual/orders/notifications/webhooks) will fail HMAC validation. This is because the webhook payload is not signed with your app's secret key.

The recommended solution is to use [app-specific webhooks](https://shopify.dev/docs/apps/build/webhooks/subscribe#app-specific-subscriptions) defined in your toml file instead. Test your webhooks by triggering events manually in the Shopify admin(e.g. Updating the product title to trigger a `PRODUCTS_UPDATE`).

### Webhooks: Admin object undefined on webhook events triggered by the CLI

When you trigger a webhook event using the Shopify CLI, the `admin` object will be `undefined`. This is because the CLI triggers an event with a valid, but non-existent, shop. The `admin` object is only available when the webhook is triggered by a shop that has installed the app. This is expected.

Webhooks triggered by the CLI are intended for initial experimentation testing of your webhook configuration. For more information on how to test your webhooks, see the [Shopify CLI documentation](https://shopify.dev/docs/apps/tools/cli/commands#webhook-trigger).

### Incorrect GraphQL Hints

By default the [graphql.vscode-graphql](https://marketplace.visualstudio.com/items?itemName=GraphQL.vscode-graphql) extension for will assume that GraphQL queries or mutations are for the [Shopify Admin API](https://shopify.dev/docs/api/admin). This is a sensible default, but it may not be true if:

1. You use another Shopify API such as the storefront API.
2. You use a third party GraphQL API.

If so, please update [.graphqlrc.ts](https://github.com/Shopify/shopify-app-template-react-router/blob/main/.graphqlrc.ts).

### Using Defer & await for streaming responses

By default the CLI uses a cloudflare tunnel. Unfortunately cloudflare tunnels wait for the Response stream to finish, then sends one chunk. This will not affect production.

To test [streaming using await](https://reactrouter.com/api/components/Await#await) during local development we recommend [localhost based development](https://shopify.dev/docs/apps/build/cli-for-apps/networking-options#localhost-based-development).

### "nbf" claim timestamp check failed

This is because a JWT token is expired. If you are consistently getting this error, it could be that the clock on your machine is not in sync with the server. To fix this ensure you have enabled "Set time and date automatically" in the "Date and Time" settings on your computer.

### Using MongoDB and Prisma

If you choose to use MongoDB with Prisma, there are some gotchas in Prisma's MongoDB support to be aware of. Please see the [Prisma SessionStorage README](https://www.npmjs.com/package/@shopify/shopify-app-session-storage-prisma#mongodb).

### Unable to require(`C:\...\query_engine-windows.dll.node`).

Unable to require(`C:\...\query_engine-windows.dll.node`).
The Prisma engines do not seem to be compatible with your system.

query_engine-windows.dll.node is not a valid Win32 application.

**Fix:** Set the environment variable:

```shell
PRISMA_CLIENT_ENGINE_TYPE=binary
```

This forces Prisma to use the binary engine mode, which runs the query engine as a separate process and can work via emulation on Windows ARM64.

## Resources

React Router:

- [React Router docs](https://reactrouter.com/home)

Shopify:

- [Intro to Shopify apps](https://shopify.dev/docs/apps/getting-started)
- [Shopify App React Router docs](https://shopify.dev/docs/api/shopify-app-react-router)
- [Shopify CLI](https://shopify.dev/docs/apps/tools/cli)
- [Shopify App Bridge](https://shopify.dev/docs/api/app-bridge-library).
- [Polaris Web Components](https://shopify.dev/docs/api/app-home/polaris-web-components).
- [App extensions](https://shopify.dev/docs/apps/app-extensions/list)
- [Shopify Functions](https://shopify.dev/docs/api/functions)

Internationalization:

- [Internationalizing your app](https://shopify.dev/docs/apps/best-practices/internationalization/getting-started)


## Run it
1. Node 22.12 or newer and Shopify CLI 5.0.1 (`npm install -g @shopify/cli@5.0.1`).
2. Install with nothing newer than two weeks old: `npm install --before=YYYY-MM-DD` (use the date two weeks ago). `package-lock.json` is committed, so the versions stay pinned.
3. `shopify app dev`, pick your dev store, open the app from the preview link and install it.
4. The product data comes from the store itself: every product's `custom.weight`, `custom.waterproof_rating` and `custom.materials` metafields. If the store has no definitions yet, the app creates them. No secret, token or `.env` is in this repo.
5. Checks: `npm run typecheck`, `npm run lint`, `npm test`.

## App decisions
1. **Routes.** `/app` (loader: sets up the definitions, reads ten products with their specs). `/app/products/:id` (loader: the product, the rating choices; action: validates and writes). From the template: `/auth/*` and `/auth/login` (loaders), `/webhooks/app/uninstalled` and `/webhooks/app/scopes_update` (actions), `/` (loader). Every loader and action starts with `authenticate.admin(request)`, so the token never leaves the server.
2. **Scopes.** Only `write_products`: `products` and `product` (read), `metafieldsSet`, `metafieldsDelete`, `metafieldDefinitions` and `metafieldDefinitionCreate` (write). I could leave `read_products` out because write includes read.
3. **"Missing specs".** A product is missing specs when its weight, waterproof rating or materials has no value (`missingSpecs` in `app/specs/format.ts`). The theme from 13.3 hides a spec when its value is blank, so a spec the page would hide is a spec this badge calls missing. Any product with all three shows "Complete".
4. **The form.**

| Field | What the server accepts | Where the rule comes from |
|---|---|---|
| `weightValue` | a number above zero, up to 3 decimals (a comma is read as a point); empty removes the weight | `validateSpecs` (`app/specs/validate.ts`); Shopify's own min and max on the definition refuse the rest |
| `weightUnit` | grams, kilograms, ounces or pounds | `WEIGHT_UNITS` in `app/specs/format.ts` |
| `rating` | exactly one of the definition's choices; empty removes it | the choices are READ from the definition in Shopify |
| `materials` | one per line, trimmed, blanks and repeats dropped, at most 20 lines of at most 60 characters; empty removes the list | `validateSpecs` |

The rating's choices live in the definition in Shopify, so there is ONE copy at run time. The only other copy is the seed list in `app/specs/definitions.server.ts`, used just to create the definition on a store that has none; it is never read for the form or for validation.
5. **A store with no definitions.** On the home page and the edit page the app asks Shopify which definitions exist (`metafieldDefinitions`) and creates the missing ones with `metafieldDefinitionCreate`, with the same type, validations and storefront access as the 13.3 definitions. A definition that exists is left alone. If two runs race, the second gets `TAKEN` and that counts as done. If creation is refused (a missing scope, for example) the home page shows Shopify's own words in a banner. The app never creates a spec value.
6. **Paging.** Ten products a page, sorted by title, `first`/`after` forwards and `last`/`before` backwards with the connection's `endCursor` and `startCursor`, through the table's own next and previous events. A page costs about 1 for the connection, 10 for the products and 30 for the three metafields each, about 41 requested; the exact requested and actual numbers are logged in the terminal as `SpecProducts cost`: TODO (copy them here).
7. **Where the data lives.** Specs are the merchant's metafields (`custom` namespace), because the theme shows them and the merchant owns them. The app stores no spec. The only database is the template's session store (Prisma and SQLite), which holds the access token and is git-ignored. No app-owned metafields.
8. **What my checks cannot tell me.** `npm run typecheck`, lint and the unit tests cannot see the parts that only run inside the admin: the resource picker and its cancel, the save bar, the toast, the real GraphQL schema (a misspelt field in a query only fails when the page loads), the permissions a store grants, or another store's data. I check by running the app in the admin, by cancelling the picker, by sending a request with no session with curl, and by the reviewer installing it on a fresh dev store.

## Run it
1. Node 22.12 or newer and Shopify CLI 5.0.1 with auto-upgrade off (`shopify config autoupgrade off`).
2. The extension is `extensions/kit-deal` (generated with `shopify app generate extension --template discount --name kit-deal --flavor vanilla-js`). Install with nothing newer than two weeks old: `cd extensions/kit-deal`, then `npm install --before=YYYY-MM-DD`.
3. Test: `npm test` inside `extensions/kit-deal`.
4. Link and fetch the schema (needs a login): `shopify app dev` once, then `shopify app function schema --path extensions/kit-deal`, then `npm run typegen` in the extension. If deploy refuses the template's `api_version`, use the newest supported one and run those two again.
5. Deploy: `shopify app deploy`. Approve the new `write_discounts` scope in the admin.
6. Create the discount in the GraphiQL that `shopify app dev` opens: `.\tools\gql.ps1 -Operation CreateKitDeal` and `-Variables kit-deal-create`. Change a number later with `ChangeKitDealConfig` and `kit-deal-set-15`. No secret is in this repo.

## Discount decisions
1. **Classes and targets.** One discount with two classes. `PRODUCT` runs on `cart.lines.discounts.generate.run` (the kit discount, on cart lines). `SHIPPING` runs on `cart.delivery-options.discounts.generate.run` (free shipping, on delivery groups). One discount because the owner thinks of it as one deal with one configuration, and one place to switch it off.
2. **Input queries.** Kit: each line's `id`, the merchandise `__typename` (lines that are not variants are ignored) and the product's `productType`; plus the discount's `discountClasses` and its configuration metafield. Shipping: the cart's `subtotalAmount.amount`, each line's `quantity` and, for variants, `requiresShipping`, `weight` and `weightUnit`, the `deliveryGroups` with each option's `handle` and `deliveryMethodType`; plus the same two discount fields. Asking for "everything about the product" would put titles, tags, images and prices into an input that has a 3 000 byte limit and an instruction cost, for data the rules never read.
3. **Gaps and what I decided (each pinned by a test).**
   - The R2 500 is the cart subtotal BEFORE the kit discount, so a kit deal never takes a customer under the free-shipping line. Exactly R2 500 qualifies.
   - "More than 10 kg": exactly 10 kg still gets free shipping.
   - A gift card or a digital map (a variant that does not require shipping) weighs nothing. A variant with no weight counts as 0 g. A weight with a unit we do not know, or a negative weight, makes the order "not provably light": the customer pays shipping.
   - Weights are added with their own units (grams, kilograms, ounces, pounds) and multiplied by the quantity.
   - Only the main-gear types count as a kind, and an accessory never does. Types are compared ignoring case and spaces. Four kinds is still 10%. One percentage applies to every main-gear line.
   - Only delivery groups with a shipping option are discounted; pick-up groups are left alone.
   - A subtotal that is not a number, or an empty cart, gets nothing.
4. **Test carts.**

| Cart | Rule | Returns |
|---|---|---|
| 3 jacket lines | kit | nothing (one kind) |
| jacket + tent | kit | 5% on both lines |
| 2 jackets + tent | kit | 5% on all three lines |
| jacket + tent + boots + accessory | kit | 10% on the three, not the accessory |
| jacket + tent + boots + pack | kit | 10% |
| jacket + accessory, accessories only | kit | nothing |
| a non-variant line, an empty cart, class missing | kit | nothing |
| R2 500.00, 9 kg | shipping | free on the shipped group |
| R2 499.99 | shipping | nothing |
| R300, R999 (text would beat R2 500) | shipping | nothing |
| Family Cabin Tent + boots (10.8 kg), R9 000 | shipping | nothing |
| exactly 10 000 g / 10 001 g | shipping | free / nothing |
| kilograms, pounds, ounces, quantities | shipping | by real weight |
| no weight, gift card, unreadable weight | shipping | 0 g, 0 g, nothing |
| pick-up only | shipping | nothing |
| missing, not JSON, 150%, negative weight, empty type list, text limit, unknown field | configuration | no discount and no free shipping (unknown field ignored) |

5. **Where the numbers live.** A JSON metafield on the discount itself (owner type DISCOUNT), namespace `$app:kit-deal`, key `config`, type `json`: `{ "mainTypes": [...], "twoKindsPercent": 5, "threeOrMoreKindsPercent": 10, "freeShippingMinimum": 2500, "maxWeightKg": 10 }`. The namespace is the app's reserved one, so only this app can write it, through `ChangeKitDealConfig` (or a settings page later). The function's code holds only the rules' shape, and the caps that decide what "silly" means.
6. **A missing, malformed or silly configuration.** The function returns an empty list of operations, always: no kit discount and no free shipping, and a line in the log saying why. It never throws. Why: a function that throws is logged as a failed run in every checkout, and a wrong guess (a 150% discount, free shipping on everything) loses money. No discount is the safe answer: the customer still checks out and the shop loses nothing but the deal until someone fixes the number. Silly means a percentage over 50, a minimum spend of zero, a limit of zero or less, or three kinds worth less than two.
7. **Next to other discounts.** `combinesWith` has all three set to false: this discount does not combine with order, product or shipping discounts from other sources (its own two rules always apply together). A customer who enters a code that cannot combine sees that the code cannot be used together with the automatic discount.