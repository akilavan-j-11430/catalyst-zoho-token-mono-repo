---
paths:
  - "apps/*/src/*-path.ts"
  - "apps/*/src/app.ts"
  - "apps/*/src/routes/**"
  - "apps/*/src/dev-server.ts"
  - "apps/proxy/**"
  - "apps/web/src/router.tsx"
  - "packages/routing/**"
---

# Routing

Every app that serves HTTP - `apps/server`, another AppSail, an Advanced I/O function, a
function's dev server - and the web app's own pages name their paths the same way: each
segment is a constant, declared once, and a path is never a string literal.

## The path file

Each app's segments live in a file named after the app, exporting a constant named after it:

```ts
// apps/billing/src/billing-path.ts
export const BillingPath = {
  Billing: "/billing",
  V1: "/v1",
  Invoices: "/invoices",
  InvoiceId: "/:invoiceId",
} as const;

export type BillingPath = (typeof BillingPath)[keyof typeof BillingPath];
```

- **A full path is its segments added together** - `BillingPath.Billing + BillingPath.V1`.
  Moving a route is then one edit, and a typo is a compile error.
- **The first segment is the app's prefix**, its own name - `/billing`. The local proxy routes
  by prefix, so two apps never share one.
- **A frozen object, not an `enum`.** An enum emits runtime code that Node's strip-only type
  support rejects.

## `apps/server`

`apps/server`'s paths are read by the web app too, so they live in `packages/routing`
(`@repo/routing/server-path`) from the start - "When the paths move" below:

```ts
export const ServerPath = {
  Api: "/api",
  Root: "/",
  Session: "/session",
  Me: "/me",
  Users: "/users",
} as const;
```

- **`Api` is its prefix.** The proxy sends `/api` to it locally, and deployed it serves the
  web app's files beside it, so every other path is a page.
- **No version segment.** Its only caller is the web app, which ships in the same bundle, so
  the two can never be out of step. A caller outside the web app gets its own API app, with
  a version.
- **`Root` is a router's own segment** - the route a router serves at the path it is mounted
  on: `meRouter.get(ServerPath.Root, ...)` answers `/api/me`.

## The web app

`apps/web` names its pages the same way, in `WebPath`. `apps/server` reads it too - it builds
the Zoho redirect uri from `WebPath.ZohoTokenCallback` - so it lives in `packages/routing`
(`@repo/routing/web-path`) beside `ServerPath`:

```ts
export const WebPath = {
  Home: "/",
  SignIn: "/sign-in",
  SignUp: "/sign-up",
  ZohoTokenCallback: "/zoho-token/callback",
} as const;
```

- **Every path the app writes is a constant** - a `<Navigate>`, a `<Link>`, the sign-out
  target, the sign-in redirect: `<Navigate to={WebPath.SignIn} replace />`, never
  `to="/sign-in"`.
- **`src/router.tsx` decides what a path serves.** It is the one list of routes, each under
  the layout that decides who may see it, so a new page is a `WebPath` entry and a route
  there, in one change.
- **One entry per page,** added with the page. A call to `apps/server` names a `ServerPath`
  instead, and only in `src/api/server-api.ts`.

## Mounting

- `app.ts` mounts one router, `<name>Router`, under the prefix and version:
  `app.use(BillingPath.Billing + BillingPath.V1, billingRouter)` - for `apps/server`, the
  prefix alone: `app.use(ServerPath.Api, serverRouter)`.
- `src/routes/<name>-router.ts` is the only place a router mounts, each under its own
  segment: `billingRouter.use(BillingPath.Invoices, invoiceRouter)`.
- A router names only what follows its segment - `invoiceRouter.get(BillingPath.InvoiceId,
  ...)`. A router-level `use` then covers that router's routes and nothing else.
- Every router is exported with an explicit `: Router` annotation; the declaration emit
  cannot infer the type across the package boundary without it.

## Locally, through the proxy

`apps/proxy` gives local development one origin and Catalyst's sign-in paths, and
`catalyst serve` adds the Catalyst headers on the way in. `/api` goes to `apps/server` on
:8000 (`serverProxy`), and every other path to the Vite dev server on :4000 (`webProxy`).
Each other app that serves HTTP gets a route there for its prefix, pointing at its dev port
(8001 and up for an AppSail, 8100 and up for a function):

```ts
// apps/proxy/src/index.ts
const billingProxy = createProxyMiddleware({
  target: "http://localhost:8001",
  changeOrigin: true,
  pathFilter: "/billing",
});
app.use(billingProxy);   // before serverProxy and webProxy, which takes every other path
```

## When the paths move

They stay in the app while only the app reads them. When a second workspace needs them -
`apps/server` calling another API app through `HttpClient`, a test in another package - the
file moves to `packages/routing/src/<name>-path.ts` (`@repo/routing/<name>-path`), the
framework-free package `ServerPath` already lives in. Both then import it, so the caller and
the app can never disagree about a path.
