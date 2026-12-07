---
paths:
  - "apps/web/**"
---

# Where code goes in apps/web

`apps/web` is a React app that runs only in the browser. It has no server code: every read
and write is a call to `apps/server` under `/api`, on the page's own origin. This rule says
where each piece starts and when it moves. Code starts as small as it can and moves only
when a real caller asks for it, the same rule as "a file earns its existence from a second
caller" in the root `CLAUDE.md`.

What the server does behind each call - the route, its scopes, the repository it calls - is
`node-api/code-placement.md`. A caller outside the web app - a mobile app, a webhook, another
service - is served by a route in `apps/server` or by an API app of its own, agreed with the
user.

## Where it starts

| You need | It starts in |
|---|---|
| a page that shows data | the page component, reading with `useSuspenseQuery` over a `ServerApi` method. The nearest layout's `Suspense` shows `Loader` while it waits |
| a form that changes data | the form component, writing with `useMutation` over a `ServerApi` method - `sign-up-form.tsx` (`forms.md`) |
| a new read or write | a route in `apps/server` (`node-api/code-placement.md`), its segment on `ServerPath` (`@repo/routing/server-path`), and a method on `ServerApi` that calls it |
| a page | a component in `src/pages/`, a `WebPath` entry, and a route in `src/router.tsx` under the layout that decides who may see it |

`src/api/server-api.ts` is the one seam to the server. `ServerApi` holds the one
`HttpClient`, knows every path and the `{ status, data }` envelope, and hands callers domain
types from `@repo/types`. Nothing else in `src/` calls the server: ESLint bans `fetch`, and
the client is built in no other file.

```ts
// src/api/server-api.ts
static async currentUser(): Promise<CurrentUser> {
  const { body } = await ServerApi.client.get(ServerPath.Me);
  return (await body.json<RecordResponse<CurrentUser>>()).data;
}

// src/pages/home-page.tsx
const { data: user } = useSuspenseQuery({
  queryKey: ["me"],
  queryFn: () => ServerApi.currentUser(),
});
```

A path the app writes - a `<Navigate>`, a `<Link>`, a sign-out target - is a `WebPath`
constant from `@repo/routing/web-path`, never a string literal (`general/routing.md`).

## Who may see a page

Two layouts in `src/router.tsx` hold every page, and each reads `useSession()`
(`src/api/use-session.ts`), which asks `GET /api/session` once per page load:

| Layout | Holds | Sends away |
|---|---|---|
| `AppLayout` | every page that needs a signed-in user | a signed-out visitor, to `WebPath.SignIn` |
| `AuthLayout` | `/sign-in` and `/sign-up` | a signed-in user, to `WebPath.Home` |

A new page goes under one of them. This is display only - the session is a header the
server reads, with no Catalyst call - so it protects no data. Each server route names the
scopes it reads, and a User route answers a signed-out caller with a 401.

The session never goes stale while the app is open: signing in and signing out both end in a
full page load, which reads it again.

## When it moves

Each move is made when its trigger happens, never in advance:

| When | Move it to |
|---|---|
| a second component needs the same query - its key and its call | a hook beside `ServerApi`, `src/api/use-<thing>.ts`, as `use-session.ts` is |
| a second form needs the same input rules | `src/<area>/<area>-validation.ts` |
| a second area needs a component | the root `src/components/` |
| an area's screens grow past a page or two | `src/<area>/` with its own `components/` |

## An area

```
src/account/
  account-validation.ts   the form rules two account forms share
  components/             the account screens
```

- **Named after the business.** `account/`, `invoice/`, `patient/` - straight under `src/`,
  with no `features/` or `domains/` folder around them.
- **No pattern or framework words in a name.** `account-validation.ts`, not `-schema.ts`;
  no `-service`, no `-controller`.
- **An area uses another only through what it exports for that** - never another area's
  components reached into directly.
- **The rules a business follows live on the server.** An area here holds screens and the
  rules for the person typing; "an account with members cannot be deleted" is decided by
  the server route's area (`node-api/code-placement.md`).

## Boundaries that hold from the first file

These do not wait for a second caller:

- **Nothing here is trusted.** Every check in the browser can be skipped, so the server
  checks every input again with its own schema, and every route names its scopes.
- **No secret reaches the browser.** The app reads no environment variable, and a `VITE_*`
  key would be inlined into the public bundle at build.
- **Catalyst only through `src/catalyst/`.** `AuthClient` is the one file that reaches the
  Catalyst web SDK - showing the sign-in form and signing out - and ESLint allows the SDK
  nowhere else. Who is signed in is asked of the server, never of the SDK.
