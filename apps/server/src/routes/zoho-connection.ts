import { Router, type Request } from "express";
import { z } from "zod";
import { CatalystScope } from "@repo/catalyst-node/catalyst-scope";
import { InputValidation } from "@repo/input-validation/input-validation";
import { InvalidInputError } from "@repo/input-validation/invalid-input-error";
import { ServerPath } from "@repo/routing/server-path";
import { WebPath } from "@repo/routing/web-path";
import type { ZohoConnectionStatus, ZohoConsent, ZohoGrantCode } from "@repo/types/zoho-connection";
import { ZohoAuthError, ZohoAuthErrorCode } from "@repo/zoho-token/zoho-auth-error";
import { env } from "@/env";
import { HttpError } from "@/http-error";
import { initCatalystScopes } from "@/middleware";
import { toRecordResponse } from "@/response";
import { ZohoConnections } from "@/zoho-connections";

export const zohoConnectionRouter: Router = Router();

const grantCodeSchema = z.object(
  {
    code: z.string({ error: "is required." }).trim().min(1, "is required."),
    state: z.string({ error: "is required." }).trim().min(1, "is required."),
  },
  { error: "Expected a JSON object." },
);

/** Failures the user fixes by starting consent again. Every other `ZohoAuthError` -
 *  `invalid_client`, the accounts server unreachable - is ours and answers 500. */
const RESTART_CONSENT = new Set<string>([
  ZohoAuthErrorCode.StateMismatch,
  ZohoAuthErrorCode.InvalidGrantCode,
]);

/**
 * The callback page on the origin the browser is on - `localhost` under `catalyst serve`, the
 * AppSail's when deployed. The browser sends `Origin` with every POST, so consent and the grant
 * exchange build the same url, which Zoho requires.
 */
function redirectUri(req: Request): string {
  const origin = req.get("origin");
  if (origin === undefined) {
    throw HttpError.BadRequest("Zoho consent must come from the app's own page.");
  }
  return new URL(WebPath.ZohoTokenCallback, origin).toString();
}

// User for the caller and their grant row, Admin for Catalyst Cache and the delete of a grant
// Zoho rejected.
zohoConnectionRouter.use(initCatalystScopes([CatalystScope.User, CatalystScope.Admin]));

zohoConnectionRouter.get(ServerPath.Root, async (_req, res) => {
  const status: ZohoConnectionStatus = {
    isConnected: await ZohoConnections.user().isConnected(),
  };
  res.json(toRecordResponse(status));
});

/** Where to send the browser for Zoho's consent screen. A connected user is turned away, so a
 *  second consent never mints another refresh token. */
zohoConnectionRouter.post(ServerPath.Consent, async (req, res) => {
  const connection = ZohoConnections.user();
  if (await connection.isConnected()) {
    throw HttpError.Conflict("Zoho is already connected.");
  }
  const scopes = env
    .get("ZOHO_TOKEN_SCOPES")
    .split(",")
    .map((scope) => scope.trim())
    .filter((scope) => scope !== "");
  const consent: ZohoConsent = {
    consentUrl: await connection.consentUrl(scopes, redirectUri(req)),
  };
  res.json(toRecordResponse(consent));
});

/** Stores the grant Zoho sent the callback page. A bad code or state, or none, answers 400 with
 *  one message, since the fix is the same: connect again. */
zohoConnectionRouter.post(ServerPath.Root, async (req, res) => {
  try {
    const grant: ZohoGrantCode = InputValidation.parse(grantCodeSchema, req.body);
    await ZohoConnections.user().persistToken(grant.code, grant.state, redirectUri(req));
  } catch (error) {
    const mustRestart =
      error instanceof InvalidInputError ||
      (error instanceof ZohoAuthError && RESTART_CONSENT.has(error.code));
    if (mustRestart) {
      throw HttpError.BadRequest("Zoho consent did not complete. Connect again to retry.");
    }
    throw error;
  }
  const status: ZohoConnectionStatus = { isConnected: true };
  res.status(201).json(toRecordResponse(status));
});

/** Revokes the grant at Zoho and deletes it here. */
zohoConnectionRouter.delete(ServerPath.Root, async (_req, res) => {
  await ZohoConnections.user().disconnect();
  const status: ZohoConnectionStatus = { isConnected: false };
  res.json(toRecordResponse(status));
});
