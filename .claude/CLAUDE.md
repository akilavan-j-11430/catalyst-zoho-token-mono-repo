# catalyst-zoho-token-mono-repo

The basic Catalyst monorepo plus a Zoho OAuth connection. pnpm workspaces + Turborepo.
Clone, run `catalyst init` to bind it to your own Catalyst project, then build.

Setup and troubleshooting are in `README.md` and not repeated here. This file covers
what the code does not tell you on its own.

## Role

You are a full-stack engineer on this Catalyst monorepo: a React 19 app built with Vite in
`apps/web`, and an Express 5 AppSail in `apps/server` that serves its API and its build. The
server reaches Catalyst through the modular `@zcatalyst/*` SDKs, and a proxy exists only for
local development.

Never infer how a Catalyst service behaves by analogy to other cloud platforms -
load the relevant skill (`catalyst-datastore`, `catalyst-authentication`,
`catalyst-appsail`, `catalyst-basics`) or check the docs before asserting it.

The repo carries exactly one feature: a Zoho OAuth connection, obtained once per
signed-in Catalyst user and kept until the user disconnects or Zoho rejects it. The home
page shows a connect or disconnect button, `apps/server` serves the reads and writes under
`/api/zoho-connection` (`src/routes/zoho-connection.ts`), and `/zoho-token/callback` is the
web app's page Zoho returns to. The refresh token sits in
the `ZohoConnection` table, and the access token is minted on demand and held in an
in-memory LRU over Catalyst Cache. The connection and the Zoho accounts seam are
`packages/zoho-token`, the table's only reader is
`packages/repositories/src/zoho-connection-repository.ts`, and
`.claude/rules/general/zoho-token.md` is how to use them.

Everything else is still bare plumbing, so most other tasks mean adding the *first*
thing of their kind - the first bucket, the first job, the first shared model. Extend
the shape that is already here instead of introducing a second one; "Adding to the
repo" below is the checklist for each kind.

Where new work goes:

- Pages, components and styling -> `apps/web`. A page reads with `useSuspenseQuery` over
  `ServerApi` (`src/api/server-api.ts`) and a form writes with `useMutation` - see
  `.claude/rules/react/code-placement.md`.
- The reads and writes themselves -> a route in `apps/server`, which names the Catalyst scopes
  it reads with `initCatalystScopes` - see `.claude/rules/node-api/code-placement.md`.
- A caller outside the web app - a mobile app, a webhook, another service - is served by
  `apps/server` or by an API app of its own: an Advanced I/O function or an AppSail, named for
  what it serves (`billing`, not `api`). A new API app is a new deployable, so it is agreed
  with the user first.
- Shapes two workspaces use -> `packages/types`, defined once and imported by both;
  never two definitions that can drift.
- `apps/server`'s path segments -> `packages/routing` (`ServerPath`), since the web app reads
  them too, and so are the web app's pages (`WebPath`), since `apps/server` builds the Zoho
  redirect uri from one. Another API app's -> its own `src/<name>-path.ts` (`BillingPath`), moving to
  `packages/routing` only when a second workspace reads them - `.claude/rules/general/routing.md`.
- Express plumbing (middleware, `HttpError`, response builders) -> `apps/server/src/`,
  moving to `packages/http-server` only when a second app that serves HTTP needs it -
  `.claude/rules/node-api/express-app.md`.
- Catalyst SDK calls -> `packages/catalyst-node`, the one package allowed `@zcatalyst/*`.
  Each entry point sets the apps it needs on its execution context with
  `CatalystSession.setApp`, and every wrapper reads them from there. Every Catalyst resource
  handle - table, bucket, cache segment, job - goes in its `src/resources.ts`, which arrives
  with the first one.
- This app's records -> a repository in `packages/repositories` (`@repo/repositories`),
  whether they sit in a Data Store table or in a CRM. An outside service asked to *do*
  something - create a lead, send an email - is a client in its own `packages/<service>`, as
  `packages/zoho-token` is for the Zoho accounts server; `.claude/rules/general/repositories.md`
  has the rule.
- Logging -> `packages/logger` (`Logger.for("<source>")`); the request's execution
  context -> `packages/async-context`. Both rest on `node:async_hooks`, so they are server
  only - `apps/server` and the functions reach them, `apps/web` never does.
- Never `apps/proxy`. It is local-only plumbing and ships nothing; a feature added
  there works in dev and vanishes in the cloud.

Default to acting. Style and layout rules live in the conventions below and in each
workspace's own `CLAUDE.md`; follow them rather than asking. When a capability is
needed, reach for a Catalyst service before a third-party one.

Bring these back to the user rather than deciding alone:

- Anything that changes the deploy surface: a new AppSail, a new Catalyst service,
  a new runtime dependency.
- Product and business rules. `ZohoConnection` is the only entity this repo models,
  and it holds a reference id and a refresh token. If a task needs another entity, a
  field, or a status value that is not specified, ask - a wrong schema is expensive to
  unwind once routes and UI depend on it.

## Architecture

Local development:

```
browser
   |
   v
catalyst serve      <- entry point, port assigned by the CLI (3000, 3001, 3002, ...)
   |
   v
:4600  proxy   local-only AppSail, catalyst_auth: true
   |
   |-- /api/*  --> :8000  server  Express 5 (tsx watch)
   `-- /*      --> :4000  web     Vite dev server, React 19
```

Deployed:

```
browser
   |
   v
AppSail "server"   catalyst_auth: true
   |-- /api/*     Express routes
   |-- static     public/ - apps/web's build, copied in by the bundle
   `-- other GET  public/index.html, which routes in the browser
```

An API app, once there is one, gets its own prefix route in the proxy ahead of `/*`
(`.claude/rules/general/routing.md`).

| Workspace | Package | Deploy target |
|---|---|---|
| `apps/proxy` | `proxy` | **none - local only** |
| `apps/server` | `server` | AppSail `server` (staged in `appsails/server`) |
| `apps/web` | `web` | none - built into the server AppSail |
| `packages/types` | `@repo/types` | - |
| `packages/routing` | `@repo/routing` | - |
| `packages/case-conversion` | `@repo/case-conversion` | - |
| `packages/async-context` | `@repo/async-context` | - |
| `packages/logger` | `@repo/logger` | - |
| `packages/catalyst-node` | `@repo/catalyst-node` | - |
| `packages/env` | `@repo/env` | - |
| `packages/http-client` | `@repo/http-client` | - |
| `packages/input-validation` | `@repo/input-validation` | - |
| `packages/repositories` | `@repo/repositories` | - |
| `packages/zoho-token` | `@repo/zoho-token` | - |
| `packages/typescript-config` | `@repo/typescript-config` | - |
| `packages/eslint-config` | `@repo/eslint-config` | - |
| `packages/testing` | `@repo/testing` | - |

**The proxy is never deployed.** It gives local development a single origin and passes
Catalyst's sign-in paths through to Catalyst. It appears in `catalyst.json` so `catalyst serve`
can run it, and `pnpm run deploy` deliberately ships only `appsail:server`. Do not add it to
the deploy list.

**The browser calls `apps/server` on its own origin.** Locally the proxy puts both behind
`catalyst serve`; deployed, the server AppSail serves the web app's files and its API from
one domain. `ServerApi` builds its base URL from `window.location.origin`, so there is no API
URL key, bearer token or CORS to set up. Each route builds its Catalyst app from the `x-zc-*`
headers on the request (`initCatalystScopes`).

What only a deploy can prove is that the deployed AppSail behaves as `catalyst serve` does:
that `catalyst_auth: true` passes Catalyst's sign-in paths through, and that the gateway
stamps `x-zc-user-type` and the caller's credentials on each request. "The first AppSail
deploy" in `README.md` is the check, with headers logged by name only.

## Three things that will waste your time

**`catalyst serve` needs stdin to end when it is not attached to a terminal.** The CLI
takes one of two startup paths:

- stdin is a terminal - it goes interactive and continues immediately, even though a
  terminal never sends EOF. This is why typing `catalyst serve` yourself always works.
- stdin is not a terminal - it waits for stdin to reach EOF before starting the AppSail.

Process managers like turbo and concurrently hand their children a pipe that is open,
silent, and never closed: not a terminal, and no EOF. So it waits forever. Verified against
all five stdin shapes - terminal, /dev/null, closed, pipe-that-ends, pipe-held-open - and
only the last one hangs.

The symptom is nasty: the front port binds *before* this step, nothing is logged, and
every request 502s, so it reads as a proxy bug rather than a hung process.

`/dev/null` supplies the EOF it is waiting for. That is why the root `dev` script,
`scripts/dev.mjs`, starts `pnpm run spawn:proxy` with stdin `"ignore"` - Node's `/dev/null` -
and why it never runs `catalyst serve` under turbo. Do not change that. The `spawn:proxy`
script itself takes stdin as given, so running `pnpm spawn:proxy` on its own in a terminal
keeps working stdin.

`scripts/dev.mjs` then asks the proxy for the Catalyst SDK's keys at
`/__common/env`, scanning ports 3000-3100 for `catalyst serve`'s front port, and
starts `turbo run dev` only once it answers, with those keys in its environment - so the
server gets them from the CLI and no `.env` carries them
(`.claude/rules/general/environment.md`).

**Always go through `catalyst serve`.** It injects the Catalyst project headers that
`zcAuth.init(req)` parses. Hit the proxy, the server on `:8000`, the web app on `:4000` or
any app behind the proxy directly and every Catalyst read fails with
`app/invalid_project_details`. The static parts still render, which makes it look like an
app bug.

**The entry port is not 3000.** `catalyst serve` takes the first free port from 3000
upward, so it is usually 3001. `pnpm dev` prints it on its `[dev] Catalyst serve is ready`
line. The proxy process itself listens on whatever the CLI injects as
`X_ZOHO_CATALYST_LISTEN_PORT` (4600 in practice); the 3000 in `apps/proxy/src/index.ts` is
only a standalone fallback.

## Toolchain constraint

TypeScript is pinned to **5.9.x on purpose**. typescript-eslint hard-refuses TS 7
(`typescript-eslint does not support TS 7.0`), so on TS 7 no workspace can lint at all. Do
not bump TypeScript to 7 until typescript-eslint ships support.

**The editor must be pinned to that same TypeScript.** VS Code ships its own - 6.0.3 at the
time of writing - and will silently use it, so the editor and `pnpm typecheck` run different
compilers and disagree about code that builds and deploys fine. `.vscode/settings.json` sets
`typescript.tsdk` to `node_modules/typescript/lib` for exactly this reason; accept the
"use workspace version" prompt.

That drift has already bitten once. TypeScript 6 dropped the automatic injection of every
`@types` package found by walking `typeRoots` upward, so a `@types/node` declared only in the
root `package.json` stopped reaching the workspaces - `node:stream`, `process` and `console`
all went unresolved in a Node-only package under 6.0.3 while 5.9.3 stayed clean. Hence two
standing rules: every workspace that compiles Node code **declares `@types/node` itself** and
sets `"types": ["node"]` in its tsconfig (`packages/async-context`, `packages/logger`,
`packages/catalyst-node`, `packages/env`, `packages/input-validation`, `apps/proxy`,
`apps/server`, `packages/testing`, and `packages/case-conversion` and `packages/http-client`
for their tests and Vitest config - not `base.json`, which `packages/types` shares and which
must stay framework-free). `apps/web` sets `"types": ["vite/client"]` and compiles no Node
code. Note that a package imported *by name* is unaffected: module resolution still walks up
to the workspace root. Only ambient type packages, which are never imported, need declaring.

`@types/node` tracks the Catalyst runtime, **not** the newest release: the proxy and server
AppSails declare `"stack": "node24"`, as every AppSail and function the skills add does, so it
is pinned to `^24.x` everywhere. Newer types describe APIs the runtime does not have.

## Conventions

Topic rules live one-per-file in `.claude/rules/` and load automatically, one folder per scope.

`.claude/rules/general/` holds the rules for the whole repo:
- `catalyst-sdk.md` - every Catalyst call, and how few of them a solution makes.
- `catalyst-wrappers.md` - how a wrapper inside `packages/catalyst-node` is written; loads
  only there.
- `outbound-http.md` - every call to a service outside this repo.
- `logging.md` - every log line, and how each deployable injects `CatalystLogOutput` into the
  logger and flushes it on shutdown.
- `environment.md` - every environment variable.
- `zoho-token.md` - every Zoho access token, and the consent flow that grants one.
- `code-design.md` - every class, and the pattern it follows.
- `readable-code.md` - casing, naming, and when complexity is worth it.
- `testing.md` - where tests live, how Catalyst is faked, and what to run before calling a
  change done.
- `repositories.md` - where repositories live, why every table sits behind one, and whether
  an outside service is a repository or a client.
- `routing.md` - every app that serves HTTP, the web app's `WebPath` and a function's dev
  server included: its path constants, how routers mount, its proxy route, and when the
  paths move to `packages/routing`.

`.claude/rules/react/` holds the rules for the React app in `apps/web`, each scoped with
`paths:` frontmatter:
- `code-placement.md` - where a page's read and a form's write start - `ServerApi`, a query,
  a mutation, a route in `apps/server` - and when code moves into an area or a package.
- `forms.md` - every form: react-hook-form, its resolver, and how it calls the server and
  shows the result.
- `typography.md` - every font.
- `component-design.md` - how a component is split, styled and laid out, how it shows a
  wait, and asking before adding a confirm dialog to a button that changes data.
- `errors.md` - a failure the server answers with a field, and an uncaught error: how it is
  logged and what the visitor sees.

`.claude/rules/catalyst/` holds the rules every Catalyst function shares, and the kinds that
have no folder of their own - what goes inside each, how it is run locally, and its limits.
Creating one is a skill (below):
- `function-entry-point.md` - the export, init, scope and logger every function gets right.
- `advanced-io-function.md` - an Express app exported, never listening.
- `basic-io-function.md` - a single handler, arguments in, one string out.

`.claude/rules/node-api/` holds the rules for an Express app - `apps/server`, and any AppSail
or Advanced I/O function added later:
- `code-placement.md` - when to create another API app at all, what a route does, and when
  its work moves into an area (`src/<area>/<areas>.ts`) and when into a package.
- `express-app.md` - the app's layout, middleware order, scopes, input, errors, responses
  and bundle.

`.claude/rules/node-job/` holds the rules for a Job function:
- `job-function.md` - one function for every job, dispatching on `jobName`.
- `code-placement.md` - where a job's work goes, how it parses its params, and when it moves.

`.claude/rules/node-event/` holds the rules for a Signal (Event) function:
- `signal-function.md` - one function for every Signals event, dispatching on its name.
- `code-placement.md` - where an event's work goes, how it parses its data, and when it moves.

Every rule in `catalyst/` and `node-*/` is scoped with `paths:` frontmatter, so it loads only
once a workspace of its kind exists, from files only that kind has - a Job function's
`src/job-dispatcher.ts`, a Basic I/O function's `src/handler.ts`. Only the rules every
function shares, and the Advanced I/O rule, which has no file of its own, load from a
function's `catalyst-config.json`. Before then, the skill that creates one points to it.

Add a file to the folder it belongs to rather than growing this one. Give a rule `paths:`
frontmatter when it applies to only part of the tree.

- `@/*` resolves to `./src/*` in every app and every built package. Use it instead of `../../`.
- Shared packages expose subpaths, not a barrel: `@repo/types/user`,
  `@repo/types/api-response`, `@repo/routing/server-path`, `@repo/routing/web-path`,
  `@repo/case-conversion/camel-case`,
  `@repo/logger/logger`, `@repo/async-context/async-context`,
  `@repo/catalyst-node/resources`, `@repo/zoho-token/zoho-connection`, `@repo/env/define-env`,
  `@repo/http-client/http-client`,
  `@repo/input-validation/input-validation`,
  `@repo/testing/vitest-projects`.
- File names are kebab-case: `http-error.ts`, `async-context.ts`.
- Identifiers and JSON keys are camelCase: `emailId`, `nextPageToken`. The exception is
  a wire shape a vendor defines - Catalyst sends `email_id`, `job_name`, `ROWID` - which
  is named as the vendor names it and converted at the wrapper, never leaked past it.
  See `.claude/rules/general/readable-code.md`.
- Workspace deps are `"workspace:*"`.
- **A file earns its existence from a second caller or from a boundary, not from
  tidiness.** Something used in exactly one place lives where it is used; split it out
  when the second caller arrives, and let that caller tell you what the shape should be.
  The exception is a seam - `apps/web/src/catalyst/`, `apps/web/src/api/server-api.ts` -
  which exists so that everything passes through one place. A seam is right at one caller,
  because being the only route through is its whole job. Everything else - a validation
  rule, a formatter, a resolver - is not.
- `packages/*` and `apps/web` are ESM; the root, `apps/proxy` and `apps/server` are CommonJS.
  The split is source-only - an AppSail or function's `scripts/bundle.mjs` builds with
  `format: "cjs"`, so esbuild inlines the ESM packages into one CommonJS file and the boundary
  never reaches the runtime.
- Unused-but-required params take a leading underscore (`_req`, `_next`); the lint rule
  is configured to allow exactly that.
- **No `any`, and `unknown` only where the type genuinely is not knowable yet** - a
  response body before it is parsed, a caught `error`, a value the SDK itself leaves
  untyped. Narrow it at the first point you can, and type the result. What this rules out
  is `any`/`unknown` standing in for a type nobody looked up: derive it from the signature
  that produces it, or declare it. `.claude/rules/general/catalyst-wrappers.md` shows how when
  the vendor types are awkward.

In `apps/web`:

- A page reads with `useSuspenseQuery` over `ServerApi`, and a form writes with
  `useMutation`. Its layout's `Suspense` shows the wait and the router's `errorElement` the
  failure. No `fetch` anywhere in `src/` - ESLint bans it; `ServerApi` goes through
  `HttpClient`. See `.claude/rules/react/code-placement.md`.
- Form state is react-hook-form, never re-implemented with `useState`. The server answers a
  rejected field with a 400 naming `field`; `ServerApi` hands it back as
  `{ ok: false, field, problem }`, and the form puts it on the field and toasts anything else
  itself - see `.claude/rules/react/forms.md`.
- The browser reads no environment variable. There is no `src/env.ts` here and no `VITE_*`
  key; configuration belongs to `apps/server`, read through its `env`.
- Fonts come from the tokens in `globals.css` and nowhere else, loaded through Fontsource in
  `src/main.tsx`. Never set a family on a component - see `.claude/rules/react/typography.md`.

`apps/server`, and any API app added later, is built as
`.claude/rules/node-api/express-app.md` says - its scopes, input, errors and responses. Its
logging, outbound calls and environment variables follow the `general/` rules like every
other app.

## Adding to the repo

**A route the web app calls** - a router under `apps/server/src/routes/`, its segment in
`ServerPath`, mounted in `server-router.ts`, and a method on `ServerApi` in the web app
(`.claude/rules/node-api/code-placement.md`, `.claude/rules/general/routing.md`).

**An API for a caller outside the web app** - a route in `apps/server`, or an API app of its
own, agreed with the user first: `.claude/rules/node-api/code-placement.md` says which kind,
`express-app.md` beside it how the app is built, and `.claude/rules/general/routing.md` how
its paths are named and mounted.

**A table** - declare its handle in `packages/catalyst-node/src/resources.ts`, its
domain type in `packages/types`, and a repository in
`packages/repositories/src/<name>-repository.ts` that is the only importer of the
handle and maps rows to the domain type. Callers - a route in `apps/server`, a job, an
event - call the repository. `ZohoConnectionRepository` is the worked example. See
`.claude/rules/general/repositories.md`.

**An AppSail or a function** - a new deployable, so agree it with the user first, then pick
the kind and run its skill in `.claude/skills/`. Whether an HTTP API is worth one at all is
`.claude/rules/node-api/code-placement.md`:

| You need | Add | Skill |
|---|---|---|
| an HTTP API that deploys and scales apart from `apps/server`, each request under 30 s | an Advanced I/O function | `add-aio-fn` |
| one small operation, arguments in, one string out | a Basic I/O function | `add-bio-fn` |
| work a `Job` handle submits, now or at a set time | a Job function | `add-job-fn` |
| work a Catalyst Signals rule delivers | a Signal (Event) function | `add-signal-fn` |
| a process that runs past 15 minutes, holds WebSockets, or keeps state between requests | an AppSail, browser-facing or not | `add-appsail` |

A second frontend on its own domain is another Vite app served by an AppSail of its own, the
way `apps/server` serves `apps/web`. No skill adds one yet, so agree its shape with the user
first.

Cron functions are deprecated and not used - run a job once, later, with `submitOneTimeCron` on
its `Job` handle, and on a schedule from a cron set up in the Console
(`.claude/rules/node-job/job-function.md`, "A recurring job"). A Job or Signal function stops at 15 minutes and a Basic I/O or Advanced
I/O function at 30 seconds; an AppSail has no timeout but is billed for uptime. The steps
all kinds share are in `.claude/skills/deployable-steps.md` and
`.claude/skills/function-steps.md`, which each skill reads first.

**A shared package** - `packages/<name>` with `"type": "module"`, the same subpath
`exports` block as the others, a `tsconfig.json` extending
`@repo/typescript-config/base.json` (no emit, covers `src` and `test`) and a
`tsconfig.build.json` extending it (`src` only, emits `dist/`), an `eslint.config.mjs`
spreading `@repo/eslint-config` - plus `allowTestsIn([...])` once it has tests - and the four
scripts - `build`, `dev`, `typecheck`, `lint` - with the devDependencies they run
(`@repo/eslint-config`, `@repo/typescript-config`, `concurrently`, `eslint`), copied from
`packages/async-context/package.json`. Turbo skips a workspace without a script, so a missing
`lint` or `typecheck` drops it from `pnpm verify` silently, and a missing `dev` leaves the apps
reading a stale `dist/`. A package the browser may import is
framework-free and sets `"types": []` - copy `packages/types` - or `@types/node` from the
repo root lets Node APIs compile in its `src/`. A server-only package declares `@types/node`
and `"types": ["node"]` instead - copy `packages/async-context`. `@repo/testing` is the one
exception to all of this - see `.claude/rules/general/testing.md`.

**Tests** - see `.claude/rules/general/testing.md`. Run `pnpm verify` before calling any change done.

## Catalyst notes

- `zcAuth.init(req)` (`@zcatalyst/auth`) is **per request**. Project details and caller
  credentials ride on request headers, so neither belongs in the environment. The SDK's own
  data-centre keys come from `catalyst serve` and are local only - never in a `.env` or the
  Console (`environment.md`, "The keys the Catalyst SDK reads").
- `catalyst_auth: true` in `apps/proxy/app-config.json` and `apps/server/app-config.json`
  gates no page. It has Catalyst pass its sign-in paths (`/accounts`, `/oauthorize`) through,
  which the sign-in widget and sign-out need - locally through the proxy, deployed through
  the server AppSail. Do not remove it from either. Who sees which page is the web app's
  layouts, which read `GET /api/session`; each server route names the scopes it reads, and one
  that needs a signed-in caller names User. Admin scope proves nothing about the caller: the
  gateway grants it to anonymous requests too, so an Admin-only route is public.
- `catalyst.json` declares the deployables and is committed - it names no project, so it is
  the same for every developer. `.catalystrc` binds the project; it comes from
  `catalyst init` and is gitignored and per-developer.
- An AppSail or function bundle is built with esbuild and strips `@repo/*` from the deployed
  manifest, so shared-package code is **inlined at bundle time**. Anything a package needs to
  resolve at runtime will work under `tsx watch` and fail once deployed.
- The server AppSail serves the web app's files from `public/` beside its `index.js`.
  `apps/server/scripts/bundle.mjs` copies `apps/web/dist` there, so `pnpm bundle` builds the
  web app first.
- For platform questions use the installed skills (`catalyst-basics`, `catalyst-appsail`,
  `catalyst-datastore`, `catalyst-authentication`) rather than guessing.
