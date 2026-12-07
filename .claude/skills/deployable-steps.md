# Steps every deployable shares

Every `add-*` skill reads this file before its own steps. It covers the parts that are the
same for any AppSail or function.

A new deployable changes the deploy surface, so the user agrees to it before anything is
built (root `CLAUDE.md`).

## The chain

Every deployable follows the same chain. Its source lives in a workspace, and
`scripts/bundle.mjs` stages a copy ready to deploy in a gitignored folder at the repo
root. `catalyst.json` points Catalyst at that folder, and the root `deploy` script names
it.

| | AppSail | Function |
|---|---|---|
| Workspace | `apps/<name>` | `apps/<name>` |
| Staged by `scripts/bundle.mjs` into | `appsails/<name>/` | `functions/<name>/` |
| Catalyst config, kept in the workspace and copied by the bundle | `app-config.json` | `catalyst-config.json` |
| `catalyst.json` | an `appsail` entry, `source: "appsails/<name>"` | `<name>` in `functions.targets` |
| Root `deploy` script | `--only appsail:server,appsail:<name>` | `--only appsail:server,functions:<name>` |

- **Use one name everywhere.** The workspace folder, the `package.json` name, the staged
  folder, the `catalyst.json` entry and the `--only` flag are all the same kebab-case
  string. The CLI accepts a hyphenated function name (`functions:add --name job-executor`).
- **Never edit the staged folder.** Every bundle wipes and rebuilds it, so change the
  workspace instead.
- **The bundle reads the workspace's `package.json`.** It strips every `@repo/*`
  dependency, which esbuild inlines, and installs the rest. A runtime dependency missing
  from that file is missing in the cloud - `pino`, which the logger needs, in every app
  that logs, and `express` in every app that serves HTTP when deployed.
- **Its logger** is configured once at its entry point with `output: CatalystLogOutput`,
  and an AppSail flushes it on shutdown (`general/logging.md`).
- **Its paths**, if it serves HTTP or has a dev server, go in its own `src/<name>-path.ts`,
  whose first segment is the app's own prefix (`general/routing.md`). In
  `apps/proxy/src/index.ts`, register a `createProxyMiddleware` for that prefix and port
  **before** `serverProxy` and `webProxy`, which takes every other path. If the app serves WebSockets, its
  upgrades need the same split: `server.on("upgrade")` hands every upgrade to `webProxy`
  today, so it then picks the proxy by prefix. This is the one change to `apps/proxy` a
  deployable makes, and it is what carries the headers `catalyst serve` injects through to
  the new app.
- **Local ports:** `web` (Vite) uses 4000, `proxy` 4600 and `server` 8000. Another AppSail
  takes 8001 and up, and a function's dev server 8100 and up.
- **Every new deployable gets** a `CLAUDE.md` in its workspace, a row in the root
  `CLAUDE.md` workspace table, and a line in the README architecture when the local
  routing changes.

## When the web app calls it

The browser calls only `apps/server`, on its own origin, under `/api`
(`react/code-placement.md`). When the web app needs a new deployable's work, an
`apps/server` route calls it through `HttpClient` (`outbound-http.md`), and the browser
calls that route - so there is no `VITE_*` key, client pair or CORS to add:

- Its base URL is a key on `apps/server/src/env.ts` (`BILLING_URL`), added in the four steps
  of `environment.md` and set in **Console -> AppSail -> server -> Configuration ->
  Environment Variables**.
- Its path file moves to `packages/routing`, so `apps/server` and the app import one
  definition of every path (`general/routing.md`, "When the paths move").
- No server-to-backend call exists yet, so the first one settles how it proves who the
  caller is - a route guarded with `initCatalystScopes([CatalystScope.User])` answers 401
  without it. Agree that with the user and write the decision into `apps/server/CLAUDE.md`.

## Before calling it done

- Run `pnpm verify`.
- Run `pnpm bundle`, then check the staged folder:
  - An AppSail has `index.js`, `package.json`, `app-config.json` and `node_modules/` -
    `appsails/server/` also `public/index.html`, the web app's build.
  - A function has `catalyst-config.json` beside those.
- Make one real request through the URL `pnpm dev` prints - to the app, or to the
  function's dev server.
- After `pnpm run deploy`, check the deployment in the Console.
