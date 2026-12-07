---
name: add-aio-fn
description: Add a Catalyst Advanced I/O function to this repo - an exported Express app with its workspace, catalyst-config.json, bundle, catalyst.json and deploy entries, dev server and proxy route. Use when an HTTP API should deploy apart from apps/server, each request under 30 s, or when asked to create an Advanced I/O function.
---

# Add an Advanced I/O function

An Advanced I/O function is an Express app built as `.claude/rules/node-api/express-app.md`
describes. It is exported and never listens. What differs from any other Express app is in
`.claude/rules/catalyst/advanced-io-function.md`. This skill creates it.

1. **Agree it with the user.** It is a new deployable, so settle these first:
   - its name, for what it serves (`billing`)
   - who calls it, and why neither `apps/server` nor an AppSail will do - "`apps/server`,
     and a second API app only when one is needed" in
     `.claude/rules/node-api/code-placement.md`
   - whether the web app needs it
2. **Read `.claude/skills/deployable-steps.md` and `.claude/skills/function-steps.md`**,
   then follow them with `--type aio`.
3. **Write the app**, following `express-app.md` and `advanced-io-function.md`:
   - `src/middleware.ts`, `src/http-error.ts` and `src/response.ts`, written as "The
     plumbing" in `express-app.md` describes.
   - `src/app.ts` sets the middleware order `express-app.md` gives.
   - `src/index.ts` is `module.exports = app`.
   - `src/dev-server.ts` is `app.listen(<port>)`, using a port from 8100 up.
   - `src/routes/` holds the routes.
   - `src/env.ts` holds its own keys.
   - `express` is a runtime `dependency`.
4. **Add its paths** in `src/<name>-path.ts` (`.claude/rules/general/routing.md`). Then add
   a proxy route for its prefix, and a `dev` script that runs `tsx watch` on
   `src/dev-server.ts`.
5. **If the web app needs it**, `apps/server` calls it from a route - follow "When the web
   app calls it" in `deployable-steps.md`. That covers its URL key and how the call is
   authenticated.
6. **Guard each route** that needs a signed-in caller with
   `initCatalystScopes([CatalystScope.User])`. Its Security Rule starts at `optional`, so
   the URL is public.
7. **Verify:**
   - Run `pnpm verify`. Its integration tests drive `src/app.ts` through Supertest.
   - Make one request through the URL `pnpm dev` prints.
   - After the first deploy, log `req.url` from a known route once. If it differs from
     the local path, add a `pathRewrite` to the proxy route so the two match.
