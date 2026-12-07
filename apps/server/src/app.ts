import { join } from "node:path";
import express, { type Express } from "express";
import { ServerPath } from "@repo/routing/server-path";
import { HttpError } from "@/http-error";
import { errorHandler, initExecutionContext, recordRequestTiming } from "@/middleware";
import { serverRouter } from "@/routes/server-router";

/** The web app's build, copied beside the bundle by `scripts/bundle.mjs`. Locally the proxy
 *  sends every page to the Vite dev server instead, so this folder only exists once deployed. */
const WEB_APP_DIR = join(__dirname, "public");

/** The Express app, without a listener, so the deployed entry and the tests share it. The
 *  order is load-bearing: the API, then its 404, then the web app's files, then every other
 *  page path to the web app's `index.html`, which routes in the browser. */
export const app: Express = express();

app.use(express.json());
app.use(ServerPath.Api, initExecutionContext, recordRequestTiming);
app.use(ServerPath.Api, serverRouter);
app.use(ServerPath.Api, (req) => {
  throw HttpError.NotFound(`No route for ${req.method} ${req.originalUrl}.`);
});
app.use(express.static(WEB_APP_DIR));
app.get("/{*page}", (_req, res) => {
  res.sendFile(join(WEB_APP_DIR, "index.html"));
});
app.use(errorHandler);
