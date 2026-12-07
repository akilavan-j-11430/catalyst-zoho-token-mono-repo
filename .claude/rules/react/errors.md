---
paths:
  - "apps/web/**"
---

# Errors

A failure the code expects is a result the form shows, and one it does not is thrown and
shown by the router.

## An expected failure is a result

A field the server rejects, a record the caller may not change - the server answers a 400
with the field, `ServerApi` returns it as `{ ok: false, field, problem }`, and the form shows
it (`forms.md`). A page never catches a failure to show it itself.

## An uncaught failure is logged on the server and shown once

Anything else - a read that failed, a 401, a path no route serves - is thrown and left
uncaught. Two places handle it, and a page or a component adds no `try/catch` of its own to
log or hide it:

| Where | Does |
|---|---|
| `apps/server`'s `errorHandler` | logs a failure it did not expect, with the request's execution ID, and answers 500 `"Something went wrong."` - never the error's own message (`node-api/express-app.md`) |
| `errorElement` in `src/router.tsx` | shows `PageError` in place of whatever page or layout threw. A `useSuspenseQuery` that fails throws there; `retry: false` on the `QueryClient` makes it show at once |

- **Never show `error.message`.** A server failure reaches the browser as the generic 500
  text, and anything else is the browser's own wording, so a screen built on it says nothing
  a visitor can act on.
- **Try again reloads the page**, so every read starts over - session included.
- **The browser logs nothing of its own.** The server has the line, with its execution ID;
  `HttpClient` writes each call to `console`, which is enough to debug locally.

`PageError` (`src/components/shared/page-error.tsx`) is built from shadcn's `Card` and
`Button`. A part of the app that needs its own wording gets its own `errorElement` on its
route, rendering `PageError` with a prop for that wording - add the prop then, not before.
