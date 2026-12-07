# apps/web

React 19 / Tailwind 4 frontend, built with Vite 8. It runs only in the browser: `vite build`
writes static files to `dist/`, and the server AppSail serves them. There is no server code
here.

Dev port: **4000** (`vite`, `strictPort`).

## Where data comes from

Every read and write is a call to `apps/server` under `/api`, on the page's own origin, and
`src/api/server-api.ts` is the one seam that makes it. `ServerApi` holds the one
`HttpClient`, knows every `ServerPath` and the `{ status, data }` envelope, and hands callers
domain types from `@repo/types`. A page reads with `useSuspenseQuery` over a `ServerApi`
method and a form writes with `useMutation`:

```tsx
export function HomePage() {
  const { data: user } = useSuspenseQuery({
    queryKey: ["me"],
    queryFn: () => ServerApi.currentUser(),
  });
  ...
}
```

`.claude/rules/react/code-placement.md` is the full rule and loads automatically here - where
a page, a query and a mutation start, and when code moves. The route behind each call is
`apps/server`'s, and it names the Catalyst scopes it reads.

Open the URL `catalyst serve` prints (first free port from 3000 up - often 3001), not
`:4000`. The proxy behind it sends `/api` to the server and every other path here, and only
`catalyst serve` adds the `x-zc-*` headers the server builds its Catalyst app from. A page
opened straight on `:4000` loads, but every call to `/api` fails.

Shapes two workspaces use live in `@repo/types` (`@repo/types/user`, `session`,
`api-response`, `zoho-connection`) and the paths in `@repo/routing` (`server-path`,
`web-path`) - defined once, never redeclared here. The browser reads no environment variable:
there is no `src/env.ts` and no `VITE_*` key, so nothing configured here ends up in the
public bundle. Sign-up's confirmation link and the Zoho redirect uri both point at the origin
the request came from, so no URL is configured.

The Zoho panel on the home page (`src/components/zoho-token/zoho-connection-panel.tsx`) and
the `/zoho-token/callback` page Zoho returns to (`src/pages/zoho-token-callback-page.tsx`)
call `/api/zoho-connection` through `ServerApi` - `.claude/rules/general/zoho-token.md`.

## Who may see a page

`src/router.tsx` holds every page under one of two layouts, and each reads `useSession()`
(`src/api/use-session.ts`), which asks `GET /api/session` once per page load:

- `AppLayout` holds every page that needs a signed-in user, and renders
  `<Navigate to={WebPath.SignIn} replace />` for a signed-out visitor.
- `AuthLayout` holds `/sign-in` and `/sign-up` in one narrow card, and sends a signed-in user
  to `WebPath.Home`.
- A new page goes under one of them, with a `WebPath` entry in
  `packages/routing/src/web-path.ts` (`@repo/routing/web-path`).
- The session costs the server no Catalyst call: it reads the `x-zc-user-type` header
  Catalyst stamps, and only `project-user` counts. An anonymous visitor may arrive as
  `admin` - the gateway grants Admin to anonymous requests - so a presence check could let
  everyone in.
- Signing in and signing out both end in a full page load, so the cached session never goes
  stale while the app is open.

What the browser shows is display only. Data stays protected by the scopes each server route
names: a User route answers a signed-out caller with a 401.

## Waits, forms and errors

- **A wait** is a `Suspense` fallback: `src/router.tsx` wraps every layout in one for the
  session check, and `AppLayout` wraps its pages in another for their reads. Each shows the
  shared `Loader` with a label.
- **A form** is react-hook-form and writes with `useMutation` - `.claude/rules/react/forms.md`.
  A field the server rejects comes back as a 400 naming `field`; `ServerApi` returns it as
  `{ ok: false, field, problem }`, and the form puts it on that field with `setError`.
  Anything else that fails is a toast the form raises itself. Success messages stay with the
  form too.
- **An uncaught error** - a failed read, a 401, a path no route serves - reaches the router's
  `errorElement`, which shows `PageError`. Its "Try again" reloads the page, so every read
  starts over. The error's message is never shown; the server has already logged the real
  one with its execution ID - `.claude/rules/react/errors.md`.

`src/main.tsx` builds the `QueryClient` with `retry: false`, so a failed read shows the error
page at once rather than after three retries.

No `fetch` anywhere in `src/` - ESLint bans it. `sonner` renders the toasts.

What belongs here is the toast, because it is styling rather than data flow.
`components/ui/sonner.tsx` is the vendored Toaster, at sonner's own top-center position and
`--width: 26rem`. Never move the stack to the middle of the page: it lands on the control
that raised it, and sonner draws only the front toast's content, so the ones behind show
as bare strips across the layout. **Its whole look lives in `globals.css`, not in the
component.** Sonner
sets `background` as a shorthand, which wipes out any `background-image` a utility class
adds, and styles `[data-icon]` three attributes deep - so Tailwind classes lose on
specificity whatever you do. Each rule there is one attribute wider than the one it
replaces, which is why it wins on specificity rather than on the load order of sonner's
runtime `<style>`. Read the note above that block before changing how a toast looks.

## Where components go

Three tiers under `src/components/`, and the split is about who owns the file:

```
src/components/ui/       shadcn primitives - vendored, regenerated by `shadcn add`
src/components/shared/   our own reusable pieces, no feature knowledge (loader, form-field)
src/components/auth/     components that know what signing in means
src/components/zoho-token/  the Zoho connection panel
```

`ui/` is upstream code: it keeps shadcn's naming and is replaced wholesale on an
update, so nothing there should be hand-edited. Restyle through the tokens in
`globals.css` instead.

`shared/` is for pieces a second feature could use unchanged. A component that names
a domain concept does not belong here - it gets a folder beside `auth/`.

Pages live in `src/pages/` and layouts in `src/layouts/`, each a component the router
renders. Non-component code stays out of `components/` **once it has a second caller or is a
seam**: `src/api/server-api.ts` is the only code that calls the server, and
`src/catalyst/auth-client.ts` the only code that talks to the Catalyst web SDK - showing the
sign-in form and signing out. What one component alone uses - a form's resolver, a formatter
- stays in that component until something else needs it.

## Deployment

Nothing deploys from here. `vite build` (this app's `build`) writes `dist/`, and
`apps/server/scripts/bundle.mjs` copies it into `appsails/server/public/`, which the server
AppSail serves - its files as they are, and `index.html` for every other page path, so React
Router routes in the browser. `pnpm bundle` builds this app before it bundles the server.

## Notes

- Lint with `pnpm --filter web lint`, or `pnpm lint` for every workspace. The config spreads
  `@repo/eslint-config` and adds the React hooks and React Refresh rules.
- `components.json` sets `rsc: false` and points `shadcn add` at `src/globals.css`.
