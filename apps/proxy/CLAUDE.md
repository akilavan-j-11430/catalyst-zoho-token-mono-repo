# apps/proxy

Reverse proxy that gives local development a single origin. Runs as the Catalyst
AppSail named `proxy`, and is the only service the browser talks to directly.

**This app is never deployed.** It exists for local development only. In the cloud the
server AppSail does its job, serving the web app and its API from one domain (see the root
`.claude/CLAUDE.md`). It is declared in `catalyst.json` so `catalyst serve` can run it;
`pnpm run deploy` ships only `appsail:server`. Do not add it to the deploy list.

Port: `X_ZOHO_CATALYST_LISTEN_PORT` when the CLI injects it (4600 in practice), else
**3000** as a standalone fallback. Under `catalyst serve` the CLI fronts it on a
separate, first-free port from 3000 upward - commonly 3001 or 3002. That printed URL is
the entry point, not 3000.

## Routing

`src/index.ts` answers `/__common/env` itself (below), then registers two
`http-proxy-middleware` instances, in order:

- `serverProxy` sends `/api` to `http://localhost:8000` - `apps/server` under `tsx watch`.
- `webProxy` sends every other path to `http://localhost:4000` - `apps/web`'s Vite dev
  server. It sets `ws: true` for HMR, and the `server.on("upgrade")` handler hands every
  WebSocket upgrade to it.

Both set `changeOrigin: true`. There is no path rewriting.

An app added later that serves HTTP - an API app, a function's dev server - gets its own
instance for its prefix, registered before `webProxy`, which takes every other path.
`.claude/rules/general/routing.md` shows it.

## Auth

`app-config.json` sets `catalyst_auth: true` with `login_redirect: "/"`. It gates no page:
`catalyst serve` reads it to pass Catalyst's own sign-in paths (`/accounts`, `/oauthorize`)
and the web SDK's requests through to Catalyst, and to send a signed-in browser to `/`. The
sign-in widget and sign-out need that locally, so keep it. The server AppSail sets the same,
so deployed behaves alike. Who sees which page is the web app's layouts, which read
`GET /api/session`, and each server route guards its data by naming the scopes it reads.

## Running

There is no `dev` script - the proxy runs from bundled output through the Catalyst CLI.
From the repo root:

```bash
pnpm dev      # everything: this proxy via catalyst serve, plus server, web and the package watchers
pnpm spawn:proxy    # this proxy alone
```

`pnpm dev` (`scripts/dev.mjs`) runs `catalyst serve` with **stdin from `/dev/null`**. When
its stdin is not a terminal, the CLI waits for EOF before starting the AppSail - and a
process manager's pipe never sends one, so it hangs. The front port still binds, so
every request 502s and it looks like a proxy fault. Running `pnpm spawn:proxy` yourself is
unaffected: a terminal takes the interactive path.

`pnpm dev` also drops the CLI's output, this proxy's `[proxy]` line included, and prints only
its own `[dev]` lines. Run `pnpm spawn:proxy` alone to see what the CLI says.

It serves the five keys the Catalyst SDK reads, which `catalyst serve` set for it from the
project you signed in to, as JSON at `/__common/env`.
`scripts/dev.mjs` asks for them through the front port and starts the apps with them, so
keep its copy of the path in step. They are URLs and a suffix, never a credential; serve or
log nothing else from the environment.

Because it serves the bundle, **edits to `src/` require a re-bundle** to take effect.

Running `node appsails/proxy/index.js` by hand serves the pages but breaks every call to
`/api`: the Catalyst SDK parses project details off request headers, and only
`catalyst serve` injects them, so each fails with `app/invalid_project_details`.

## Build output

`scripts/bundle.mjs` wipes and rebuilds `appsails/proxy/` at the repo root:
esbuild bundles `src/index.ts` to `index.js` (cjs, node24, `packages: "external"`),
writes a minimal `package.json`, copies `app-config.json`, then runs `npm install`
there. `appsails/` is gitignored. `catalyst.json` points the AppSail source at it.

Note the package.json emitted by the bundle script is **hand-written inside the
script**, not derived from `apps/proxy/package.json`. Adding a runtime dependency
means editing that literal too.
