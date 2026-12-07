import { Router } from "express";
import { z } from "zod";
import { CatalystScope } from "@repo/catalyst-node/catalyst-scope";
import { UserManagement } from "@repo/catalyst-node/user-management";
import { InputValidation } from "@repo/input-validation/input-validation";
import { ServerPath } from "@repo/routing/server-path";
import type { NewUser } from "@repo/types/user";
import { HttpError } from "@/http-error";
import { initCatalystScopes } from "@/middleware";
import { toRecordResponse } from "@/response";

export const userRouter: Router = Router();

/** What a registration must send. Each message says what is wrong with its field. */
const newUserSchema = z.object(
  {
    firstName: z.string({ error: "is required." }).trim().min(1, "is required."),
    lastName: z.string({ error: "is required." }).trim().min(1, "is required."),
    emailId: z
      .string({ error: "is required." })
      .trim()
      .pipe(z.email("is not a valid email address.")),
  },
  { error: "Expected a JSON object." },
);

/**
 * Registers an app user, and Catalyst emails them a link to confirm and set a password. Admin,
 * because registering is not a browser SDK method and the caller has no account yet - so this
 * route is public, and its input is all it trusts.
 *
 * The link lands on this app's home page. The browser sends `Origin` with every POST, so it is
 * the origin the person signed up on - `localhost` under `catalyst serve`, the AppSail's when
 * deployed.
 */
userRouter.post(ServerPath.Root, initCatalystScopes([CatalystScope.Admin]), async (req, res) => {
  const user: NewUser = InputValidation.parse(newUserSchema, req.body);
  const origin = req.get("origin");
  if (origin === undefined) {
    throw HttpError.BadRequest("A registration must come from the app's own page.");
  }
  const registered = await UserManagement.register({
    user,
    redirectUrl: new URL(ServerPath.Root, origin).toString(),
  });
  res.status(201).json(toRecordResponse(registered));
});
