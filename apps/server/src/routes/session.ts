import { Router } from "express";
import { RequestSession } from "@repo/catalyst-node/request-session";
import { ServerPath } from "@repo/routing/server-path";
import type { Session } from "@repo/types/session";
import { toRecordResponse } from "@/response";

export const sessionRouter: Router = Router();

/** Whether the caller is signed in, read from the header Catalyst stamps - no Catalyst call,
 *  so the web app can ask on every page it guards. It protects no data: every route that
 *  reads a user's records names User scope itself. */
sessionRouter.get(ServerPath.Root, (req, res) => {
  const session: Session = { isSignedIn: RequestSession.isSignedIn(req.headers) };
  res.json(toRecordResponse(session));
});
