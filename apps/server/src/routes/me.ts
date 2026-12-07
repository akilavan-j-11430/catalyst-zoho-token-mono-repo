import { Router } from "express";
import { CatalystScope } from "@repo/catalyst-node/catalyst-scope";
import { UserManagement } from "@repo/catalyst-node/user-management";
import { ServerPath } from "@repo/routing/server-path";
import { initCatalystScopes } from "@/middleware";
import { toRecordResponse } from "@/response";

export const meRouter: Router = Router();

/** The signed-in caller. User, because only their own credentials say who they are. */
meRouter.get(ServerPath.Root, initCatalystScopes([CatalystScope.User]), async (_req, res) => {
  const user = await UserManagement.currentUser();
  res.json(toRecordResponse(user));
});
