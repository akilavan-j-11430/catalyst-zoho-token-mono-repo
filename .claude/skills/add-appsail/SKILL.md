---
name: add-appsail
description: Add a second Catalyst AppSail to this repo, beside apps/server - an Express app with its workspace, app-config.json, bundle, catalyst.json and deploy entries, proxy route, and the apps/server wiring when the web app needs it. Use when a request must run past 30 seconds, work past 15 minutes, or a process must hold WebSockets or keep state between requests, or when asked to create an AppSail.
---

# Add an AppSail

1. **Agree it with the user.** `apps/server` is already the AppSail that serves the web app
   and its API, so a second one is for what `apps/server` cannot do - deploy, scale or
   version apart, or hold a process of its own. It is a new deployable, so settle three
   things first: its name, for what it serves (`billing`); who calls it, and why neither
   `apps/server` nor a function will do - "`apps/server`, and a second API app only when one
   is needed" in `.claude/rules/node-api/code-placement.md`; and whether the web app needs
   it.
2. **Read `.claude/skills/deployable-steps.md`.**
3. **Build `apps/<name>` as `.claude/rules/node-api/express-app.md` describes**, moving the
   plumbing `apps/server/src/` already has into `packages/http-server` rather than copying
   it (its "The plumbing"). Then:
   - `package.json`: the dependencies and scripts its "Build and bundle" lists, under the
     app's name, with the `dev` script running `tsx watch --env-file-if-exists=.env` on
     `src/index.ts`.
   - `src/index.ts`: configure the logger with `CatalystLogOutput`, listen on
     `X_ZOHO_CATALYST_LISTEN_PORT`, then `PORT`, then a free local port from 8001 up -
     `apps/server` holds 8000 - and on `SIGTERM` and `SIGINT` close the server and flush the
     logger before exiting (`general/logging.md`).
   - `app-config.json`: `command`, `build_path: "./"`, `stack: "node24"`, and `memory`
     (256-2048).
     - Leave out `env_variables`. Values never live in a Catalyst file
       (`environment.md`).
     - Leave out `catalyst_auth`. A route that needs a signed-in caller mounts
       `initCatalystScopes([CatalystScope.User])` instead.
   - `scripts/bundle.mjs`: as "Build and bundle" in `express-app.md` describes, from a copy
     of `apps/proxy/scripts/bundle.mjs`, with `outDir` set to `appsails/<name>`.
   - `src/env.ts`, `turbo.json` (`dev` `passThroughEnv`) and `.env.example` for its own
     keys, in the four steps `environment.md` lists. Two AppSails never share a key list.
   - Not the Catalyst SDK's five keys: `pnpm dev` hands them to every task turbo starts
     (`environment.md`, "The keys the Catalyst SDK reads").
4. **Outside the workspace:**
   - `catalyst.json`: add `{ "source": "appsails/<name>", "name": "<name>" }` under
     `appsail`.
   - Root `package.json`: add `appsail:<name>` to the `deploy` script's `--only` list.
   - A proxy route for its prefix, as `deployable-steps.md` describes. Its paths stay in
     its own `src/<name>-path.ts` (`.claude/rules/general/routing.md`).
5. **If the web app needs it**, `apps/server` calls it from a route - follow "When the web
   app calls it" in `deployable-steps.md`.
6. **In the Console**, set its environment variables under
   **AppSail -> <name> -> Configuration** before the first deploy that needs them.
7. **Verify** with "Before calling it done" in `deployable-steps.md`.
