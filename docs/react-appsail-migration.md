# Spec: React (Vite) app served by an Express AppSail

The web app used to be Next.js on Slate, with its pages and Server Actions calling Catalyst
from Next's server. That rested on Slate passing the `x-zc-*` headers to Next's server, and
parts of it did not work. This spec replaces it: a static React app, and one Express AppSail
that serves the app's API under `/api` and the app's built files beside it. Slate is not
used at all.

## Decisions

| Question | Decision |
|---|---|
| Workspaces | `apps/web` - the React app. `apps/server` - Express 5, deployed as the AppSail `server` |
| React stack | Vite 8, React 19, React Router 7 (`createBrowserRouter`), TanStack Query 5. react-hook-form, shadcn, Tailwind 4 and sonner stay |
| Fonts | `@fontsource-variable/geist` and `geist-mono`, imported once in `main.tsx` |
| Who may see a page | the web app's layouts, from `GET /api/session`; data stays protected by the scopes each server route names |
| Slate | removed - no Slate app, staging folder, config or `add-slate` skill |
| What deploys | `pnpm run deploy` = `turbo run bundle && catalyst deploy --only appsail:server`. The proxy stays local only |

## Architecture

Local development:

```
browser -> catalyst serve (:3000 up) -> :4600 proxy (local only, catalyst_auth: true)
                                          |-- /api/* -> :8000  server  Express 5 (tsx watch)
                                          `-- /*     -> :4000  web     Vite dev server (HMR over ws)
```

Deployed:

```
browser -> AppSail "server" (catalyst_auth: true, login_redirect "/")
             |-- /api/*    -> Express routes
             |-- static    -> public/ (apps/web's vite build, copied in by the bundle)
             `-- other GET -> public/index.html (React Router routes in the browser)
```

The browser talks only to its own origin, so there is no CORS, no base-URL key and no token.
Catalyst's session rides on the browser's cookies and reaches each route as `x-zc-*` headers.

## The API (`apps/server`)

Paths are `ServerPath` in `@repo/routing/server-path`, because the server's routers and the
web app's `ServerApi` both read them:

```ts
export const ServerPath = { Api: "/api", Root: "/", Session: "/session", Me: "/me", Users: "/users" } as const;
```

The app's own API has no version segment: the server and the web app ship in one bundle, so
they cannot be out of step.

| Route | Scopes | Does | Answers |
|---|---|---|---|
| `GET /api/session` | none | `RequestSession.isSignedIn(req.headers)` (`@repo/catalyst-node/request-session`) - `x-zc-user-type === "project-user"`. No Catalyst call | 200 `{ status: "success", data: { isSignedIn } }` |
| `GET /api/me` | User | `UserManagement.currentUser()` | 200 the `CurrentUser`; 401 `"Sign in to continue."` when signed out |
| `POST /api/users` | Admin | validates `NewUser` with zod, then `UserManagement.register({ user, redirectUrl })`; `redirectUrl` is `/` on the request's `Origin` | 201 the `RegisteredUser`; 400 `{ status: "error", message, field }`; 400 without `Origin` |

- **`app.ts` order:** `express.json()`, `/api` -> `initExecutionContext` and
  `recordRequestTiming`, `/api` -> `serverRouter`, `/api` -> a JSON 404, `express.static(public)`,
  `GET /{*page}` -> `public/index.html`, `errorHandler`.
- **Plumbing** per `.claude/rules/node-api/express-app.md`: `HttpError` (`BadRequest`,
  `Unauthorized`, `NotFound`), `toRecordResponse`, `toErrorResponse(message, field?)`, and the
  four middleware. `errorHandler` answers an `InvalidInputError` 400 with its `problem` and
  `field`, and anything unexpected 500 `"Something went wrong."` after logging it.
- **Envelope types** - `RecordResponse`, `ErrorResponse` - are in `@repo/types/api-response`,
  and `Session` in `@repo/types/session`, since the browser reads them.
- **`app-config.json`:** `node index.js`, `node24`, memory 256, `catalyst_auth: true`,
  `login_redirect: "/"` - what the proxy runs with locally, which passes Catalyst's sign-in
  paths through. No `env_variables`.
- **Environment:** `src/env.ts` declares `TZ` only; `.env.example` and `turbo.json`
  `passThroughEnv` list it. Deployed values go in Console -> AppSail -> server.
- **Bundle:** `scripts/bundle.mjs` inlines every `@repo/*` package with esbuild, installs the
  rest with `npm install --omit=dev`, copies `app-config.json`, and copies `apps/web/dist` to
  `appsails/server/public` - failing if it is missing. Turbo's `bundle` there depends on
  `^build` and `web#build`.
- **Tests:** `test/setup.ts` fakes `zcAuth`; `test/integration/app.test.ts` drives `app.ts`
  through Supertest - session true and false, me 200 and 401, users 201, 400 and 500, and the
  `/api` 404 - asserting full bodies and the scope each route asked for.

## The web app (`apps/web`)

- **Build:** `vite.config.ts` (`@` -> `/src`, Tailwind via `@tailwindcss/vite`, port 4000,
  `strictPort`); `build` is `tsc --noEmit && vite build` into `dist/`. No server code, no
  environment variables.
- **The seam:** `src/api/server-api.ts` - `ServerApi`, the one `HttpClient`
  (`baseUrl` = `window.location.origin` + `ServerPath.Api`, `logger: console`), with
  `session()`, `currentUser()` and `registerUser(user)`. It unwraps the envelope and turns a
  400 into `{ ok: false, field, problem }`. ESLint bans `fetch` everywhere else.
- **Routes:** `src/router.tsx` - a root `Suspense`, `errorElement: <PageError />`, then
  `AppLayout` (signed in: `WebPath.Home`) and `AuthLayout` (signed out: `WebPath.SignIn`,
  `WebPath.SignUp`). Each layout reads `useSession()` (`src/api/use-session.ts`,
  `staleTime: Infinity`) and `<Navigate>`s the wrong visitor away.
- **Reads and writes:** pages read with `useSuspenseQuery` (`HomePage` over `currentUser`);
  `SignUpForm` writes with `useMutation` over `registerUser`, putting a rejected field on that
  field with `setError` and toasting anything else. The `QueryClient` sets `retry: false`, so a
  failed read shows `PageError` at once; its "Try again" reloads the page.
- **Sign-in and sign-out:** `src/catalyst/auth-client.ts`, `sign-in-widget.tsx` and
  `public/catalyst-signin.css`, unchanged in behaviour. `AuthClient` is the only file allowed
  the Catalyst web SDK.
- **Page titles:** a React 19 `<title>` in each page.
- **Lint:** the shared `@repo/eslint-config`, plus `eslint-plugin-react-hooks` and
  `eslint-plugin-react-refresh`; `allowCatalystSdk` and `allowVendorNames` for
  `src/catalyst/`, and vendor names and no refresh rule for `src/components/ui/`.

## Repo wiring

- `catalyst.json` lists the AppSails `proxy` and `server`; there is no `slate` entry.
- `apps/proxy/src/index.ts` sends `/api` to `:8000` ahead of everything else to `:4000`.
- `packages/eslint-config` no longer exports the helpers that existed only for a Next.js
  config.
- Rules: `.claude/rules/react/` (scoped to `apps/web/**`) replaces the Next.js rules; the
  general, node-api and skill docs describe `apps/server` as the app's API.

## Verification

- `pnpm verify` - build, lint, typecheck, and the unit and integration tests.
- `pnpm bundle` - `appsails/server/` holds `index.js`, `package.json`, `app-config.json`,
  `node_modules/` and `public/index.html` with hashed assets. The bundled server answers `/`,
  `/sign-in` and `/sign-up` with `index.html`, static files with their type, and an unknown
  `/api` path with a JSON 404.
- `pnpm dev` through the URL it prints:
  - signed out, `/` lands on `/sign-in`, and `GET /api/session` answers `isSignedIn: false`;
  - sign-up puts a rejected email on the field, and a valid one shows the toast;
  - signing in lands on `/`, which shows the account from `/api/me`;
  - signing out returns to `/sign-in`.
- After the first `pnpm run deploy` ("The first AppSail deploy" in `README.md`): the sign-in
  widget signs in through the AppSail, `/api/session` flips to `true` afterwards, and
  `/api/me` answers the user.
