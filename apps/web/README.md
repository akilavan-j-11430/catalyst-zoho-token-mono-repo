# web

React frontend for the Catalyst monorepo starter kit, built with Vite. Its build is served by
the server AppSail, `apps/server`.

Runs on port **4000**, but open the URL `catalyst serve` prints instead (the first free
port from 3000 up, often 3001) - `apps/proxy` is the single origin, sending `/api` to the
server and every other path here. Opened on `:4000` directly, the pages load but every call
to `/api` fails.

```bash
pnpm dev                  # from the repo root: starts the proxy, the server and web together
pnpm --filter web dev     # this app alone, on :4000
```

See the root `README.md` for setup, deployment, and the rest of the stack.
