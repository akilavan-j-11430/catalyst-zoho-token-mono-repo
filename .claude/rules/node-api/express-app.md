---
paths:
  - "apps/*/src/app.ts"
  - "apps/*/src/routes/**"
---

# An Express app

The shape every Node API in this repo is built in - an AppSail, or an Advanced I/O function.
`apps/server` is the one that ships, and its `src/` is the worked example of everything
below. Creating another workspace, its bundle and its deploy entries is the `add-appsail` or
`add-aio-fn` skill.

## The plumbing

The plumbing lives in `apps/server/src/` - not in a package: with one app it has one caller.
It moves to `packages/http-server` when a second app that serves HTTP needs it, and every such
app then imports it from there and never copies it.

**`src/http-error.ts`** - `HttpError extends Error`, with `readonly status` and
`readonly code`, a private constructor, and one factory per status: `BadRequest` (400,
`BAD_REQUEST`), `Unauthorized` (401, `UNAUTHORIZED`) and `NotFound` (404, `NOT_FOUND`). A new
status is a new factory, added with the first route that throws it - `Conflict` (409,
`CONFLICT`) is the next.

**`src/response.ts`** - the builders. Their envelope types live in `@repo/types/api-response`
(`RecordResponse`, `ErrorResponse`), since the web app reads them:

```ts
toRecordResponse(data)              // { status: "success", data }
toErrorResponse(message, field?)    // { status: "error", message, field? }
```

`toPagedResponse` arrives with the first paged route, in this shape, with its
`PagedResponse` type beside the others:

```ts
toPagedResponse(data, page, perPage, count, nextPageToken?)
// { status: "success", data,
//   pageInfo: { page, perPage, count, totalPages, hasMore, nextPageToken } }
// totalPages = Math.max(Math.ceil(count / perPage), 1) - one page even when empty
// hasMore    = page * perPage < count
```

**`src/middleware.ts`** - four, with one `Logger.for("middleware")`:

- **`initExecutionContext`** - a new `ExecutionContext` with `executionId: randomUUID()` and
  empty extras, then `runWithContext(context, next)`.
- **`recordRequestTiming`** - logs `Request execution started for <METHOD> <url>`, and in a
  `res.on("finish")` listener logs how long it took; a listener, since it must not hold the
  response. An Advanced I/O function also flushes the logger there
  (`catalyst/advanced-io-function.md`).
- **`initCatalystScopes(scopes)`** - returns an async handler that awaits
  `CatalystSession.setApp(req.headers, scope)` for each scope in order, then calls `next()`.
  On a failure it logs `String(error)` - a `CatalystError` holding only the SDK's code and
  message, never the headers - and throws `HttpError.Unauthorized("Sign in to continue.")` for
  User, or the error itself for any other scope.
- **`errorHandler`** - last in the chain. An `HttpError` answers its status with
  `toErrorResponse(error.message)`; an `InvalidInputError` answers 400 with
  `toErrorResponse(error.problem, error.field)` - the field left out when it is empty - so a
  form can put the problem on that field; anything else is logged with `logger.error` and
  answered 500 `"Something went wrong."` - never with the error's own message.

Express 5 passes a rejected async handler to `errorHandler`; Express 4 does not, and the
request hangs. So `express` is `^5`.

## Layout

```
apps/<name>/
  src/index.ts                AppSail: configure the logger, listen, shut down gracefully.
                              Advanced I/O: configure the logger, `module.exports = app`
  src/app.ts                  the Express app, without a listener - middleware order below
  src/env.ts                  every environment variable this app reads (environment.md)
  src/<name>-path.ts          every path segment (general/routing.md) - for apps/server,
                              ServerPath in @repo/routing, since the web app reads it
  src/middleware.ts           initExecutionContext, recordRequestTiming, initCatalystScopes, errorHandler
  src/http-error.ts           HttpError
  src/response.ts             toRecordResponse, toErrorResponse
  src/routes/<name>-router.ts the only place a router mounts
  src/routes/<segment>.ts     one router per segment
  src/<area>/                 the work behind the routes (code-placement.md)
test/
  setup.ts                    fakes zcAuth.init for every test (testing.md)
  integration/                the app from app.ts, driven through Supertest
```

`app.ts` builds the app without listening, so the deployed entry, a dev server and the
Supertest tests share one app.

## Middleware order

The order is load-bearing:

1. `express.json()`
2. the app's prefix -> `initExecutionContext`, then `recordRequestTiming`
3. the prefix and version -> `<name>Router`, which holds every route
4. the prefix -> a JSON 404, thrown as `HttpError.NotFound`
5. `errorHandler`, last

`apps/server` also serves the web app, so it adds two steps between 4 and 5 and has no
version segment:

```ts
app.use(express.json());
app.use(ServerPath.Api, initExecutionContext, recordRequestTiming);
app.use(ServerPath.Api, serverRouter);
app.use(ServerPath.Api, (req) => { throw HttpError.NotFound(...); });
app.use(express.static(WEB_APP_DIR));                 // public/, beside the bundle
app.get("/{*page}", (_req, res) => res.sendFile(...)); // index.html - the browser routes
app.use(errorHandler);
```

The 404 sits ahead of the static files so a mistyped API path answers JSON, never the web
app's `index.html`. `app.ts` mounts one router and `<name>-router.ts` composes the rest, so a
new route cannot land below the 404 and quietly answer it.

## The execution context and the scopes

- **`initExecutionContext`** gives every request an execution id and empty extras, and runs
  the rest of the chain inside `runWithContext`. It builds no Catalyst app.
- **`initCatalystScopes([...])`**, mounted ahead of a handler, calls
  `CatalystSession.setApp(req.headers, scope)` for each scope it lists. A route that names no
  scope never pays for an init; `router.use` it when every route on a router needs the same.
- **A listed scope that fails fails the request.** User with no signed-in caller answers 401
  before the handler runs; a failed Admin is a 500. A scope the route did not list is never
  built, and a wrapper that asks for it throws `SCOPE_UNAVAILABLE`.
- **`setApp` is awaited.** Unawaited, its promise reaches the SDK and fails later as
  `app.credential.getToken is not a function`.
- **Admin proves nothing about the caller.** The gateway grants it to anonymous requests too,
  so a route that needs a signed-in caller lists User.
- **Locally, every request goes through `catalyst serve`** and the proxy. Only the CLI adds
  the project headers `zcAuth.init` reads; called directly, every init fails with
  `app/invalid_project_details`.

A handler never initializes Catalyst and never reaches for the app. It calls a repository or
a handle, which reads the app from the execution context (`catalyst-sdk.md`).

## Input, errors and responses

- **Input** is checked with a zod schema through `InputValidation.parse` - `req.body`,
  `req.query`, `req.params` alike. It throws `InvalidInputError` naming the field, which
  `errorHandler` answers with a 400, so each message says what is wrong: `"is required."`.
- **Errors** are thrown as `HttpError.BadRequest | Unauthorized | NotFound`, never set by
  hand. `errorHandler` maps them, logs anything else and answers it with a generic 500.
  A `CatalystError` or an `HttpRequestError` is caught only to map a specific case onto an
  `HttpError`.
- **Responses** are built with `toRecordResponse(data)` or `toErrorResponse(message)`, so
  every payload shares one envelope. In another API app the envelope types live beside the
  builders until a caller in another workspace reads them, then in `@repo/types`, where
  `apps/server`'s already are.
- **Never set a CORS header** in an Advanced I/O function: Catalyst adds one, and a second
  copy makes the browser reject both.

Logging is `logging.md`; a call to an outside service is `outbound-http.md`.

## Build and bundle

- The workspace is CommonJS (`"type": "commonjs"`); its Vitest config is `vitest.config.mts`.
- **Dependencies:** `express` (`^5`), `zod`, `pino` (the logger's, installed rather than
  inlined), the `@zcatalyst/*` packages its wrappers need, and each `@repo/*` package it
  imports as `"workspace:*"`. **Dev dependencies:** `@repo/eslint-config`,
  `@repo/typescript-config`, `@repo/testing`, `@types/express`, `@types/node` (`^24`),
  `esbuild`, `eslint`, `tsx`, `vitest`, `supertest` and `@types/supertest`.
- **Scripts:** no `build` - nothing imports an app, so `typecheck` checks it and `bundle` is
  what produces the deployed code; `dev` is `tsx watch --env-file-if-exists=.env` on its
  entry; `bundle` is `node scripts/bundle.mjs`; plus `typecheck`, `lint` and
  `test:integration`, as every workspace has them. Its `turbo.json` makes `bundle` depend on
  `^build`, so the `@repo/*` packages it inlines are built first.
- **`scripts/bundle.mjs`** starts as a copy of `apps/proxy/scripts/bundle.mjs`, with three
  changes: `outDir` is the app's own staging folder; the deployed manifest's dependencies are
  the app's `package.json` dependencies minus every `@repo/*`, and the same list is esbuild's
  `external` in place of `packages: "external"`, so the `@repo/*` packages are inlined; and
  it runs `npm install --omit=dev`. esbuild bundles `src/index.ts` with `format: "cjs"`, so a
  package that reaches for something outside the bundle at runtime - a file on disk, a native
  module - works under `tsx watch` and fails when deployed.
- **`apps/server`'s bundle also ships the web app.** It copies `apps/web/dist` to
  `public/` beside `index.js`, where `app.ts` serves it, and stops if there is no
  `dist/index.html`. Its `bundle` task depends on `web#build` as well, so `pnpm bundle`
  always ships the current build.
