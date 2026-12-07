# apps/server

The one deployable: an Express 5 app on the AppSail `server`. It serves the web app's own API
under `/api`, and once deployed, the web app's built files beside it. It is built as
`.claude/rules/node-api/express-app.md` describes; its paths are `ServerPath`
(`@repo/routing/server-path`), since the web app reads them too.

| Route | Scopes | Answers |
|---|---|---|
| `GET /api/session` | none | `{ isSignedIn }`, from the `x-zc-user-type` header Catalyst stamps - no Catalyst call |
| `GET /api/me` | User | the signed-in user, or 401 |
| `POST /api/users` | Admin | registers an app user (201), or names the rejected field (400) |
| `GET /api/zoho-connection` | User, Admin | `{ isConnected }` for the caller's Zoho grant |
| `POST /api/zoho-connection/consent` | User, Admin | `{ consentUrl }`, Zoho's consent screen, or 409 for a connected user |
| `POST /api/zoho-connection` | User, Admin | stores the grant the callback page posts (201), or 400 when the user must connect again |
| `DELETE /api/zoho-connection` | User, Admin | revokes the grant at Zoho and deletes it |

- **`GET /api/session` protects nothing.** The web app's route guard reads it to send a visitor
  to the right page. Every route that reads a user's records names User scope itself.
- **Locally** it listens on 8000 under `tsx watch`, and the proxy sends `/api` to it. Pages
  go to the Vite dev server, so the static and `index.html` fallback in `src/app.ts` only
  serve once deployed.
- **Deployed**, `app-config.json` sets `catalyst_auth: true`, as the proxy does locally, so
  Catalyst's sign-in paths pass through to Catalyst.
- **The Zoho connection** is declared once in `src/zoho-connections.ts`, its OAuth keys are on
  `src/env.ts`, and its routes are `src/routes/zoho-connection.ts` -
  `.claude/rules/general/zoho-token.md`.
- `scripts/bundle.mjs` stages `appsails/server/`: `index.js` with every `@repo/*` package
  inlined, the third-party dependencies installed, and `app-config.json`.
