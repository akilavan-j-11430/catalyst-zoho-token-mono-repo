import { HttpClient } from "@repo/http-client/http-client";
import { HttpRequestError } from "@repo/http-client/http-request-error";
import { ServerPath } from "@repo/routing/server-path";
import type { ErrorResponse, RecordResponse } from "@repo/types/api-response";
import type { Session } from "@repo/types/session";
import type { CurrentUser, NewUser, RegisteredUser } from "@repo/types/user";
import type {
  ZohoConnectionStatus,
  ZohoConsent,
  ZohoGrantCode,
} from "@repo/types/zoho-connection";

/** A registration the server took, or the field it rejected and why. */
export type RegisterResult =
  | { ok: true; registered: RegisteredUser }
  | { ok: false; field: string; problem: string };

/** Where to send the browser for Zoho's consent screen, or why not. */
export type ZohoConsentResult = { ok: true; consentUrl: string } | { ok: false; problem: string };

/** A stored Zoho grant, or why the user must connect again. */
export type ZohoGrantResult = { ok: true } | { ok: false; problem: string };

/**
 * Facade: every call this app makes to `apps/server`, and the only code that knows its
 * paths and its envelope. Callers get domain types back. The server is on this page's own
 * origin - `catalyst serve` locally, the AppSail when deployed - so there is no URL to
 * configure and no CORS.
 */
export class ServerApi {
  private static readonly client = new HttpClient({
    baseUrl: new URL(ServerPath.Api, window.location.origin).toString(),
    logger: console,
  });

  /** Whether the visitor is signed in. Costs the server no Catalyst call. */
  static async session(): Promise<Session> {
    const { body } = await ServerApi.client.get(ServerPath.Session);
    return (await body.json<RecordResponse<Session>>()).data;
  }

  /** The signed-in user. Rejects with a 401 `HttpRequestError` for a signed-out visitor. */
  static async currentUser(): Promise<CurrentUser> {
    const { body } = await ServerApi.client.get(ServerPath.Me);
    return (await body.json<RecordResponse<CurrentUser>>()).data;
  }

  /** Registers an app user. A 400 comes back as the field the server rejected, so the form
   *  can show it there; any other failure rejects. */
  static async registerUser(user: NewUser): Promise<RegisterResult> {
    try {
      const { body } = await ServerApi.client.post(ServerPath.Users, user);
      return { ok: true, registered: (await body.json<RecordResponse<RegisteredUser>>()).data };
    } catch (error) {
      if (error instanceof HttpRequestError && error.status === 400 && error.body !== undefined) {
        const rejection = JSON.parse(error.body) as ErrorResponse;
        return { ok: false, field: rejection.field ?? "", problem: rejection.message };
      }
      throw error;
    }
  }

  /** Whether the signed-in user has a Zoho grant. */
  static async zohoConnection(): Promise<ZohoConnectionStatus> {
    const { body } = await ServerApi.client.get(ServerPath.ZohoConnection);
    return (await body.json<RecordResponse<ZohoConnectionStatus>>()).data;
  }

  /** Where to send the browser for Zoho's consent screen. A user already connected gets the
   *  server's 409 back as the problem; any other failure rejects. */
  static async startZohoConsent(): Promise<ZohoConsentResult> {
    try {
      const { body } = await ServerApi.client.post(
        ServerPath.ZohoConnection + ServerPath.Consent,
        undefined,
      );
      const consent = (await body.json<RecordResponse<ZohoConsent>>()).data;
      return { ok: true, consentUrl: consent.consentUrl };
    } catch (error) {
      if (error instanceof HttpRequestError && error.status === 409 && error.body !== undefined) {
        const rejection = JSON.parse(error.body) as ErrorResponse;
        return { ok: false, problem: rejection.message };
      }
      throw error;
    }
  }

  /** Stores the grant Zoho sent the callback page. A 400 - a bad or reused code, a state
   *  issued to someone else - comes back as the problem; any other failure rejects. */
  static async completeZohoConsent(grant: ZohoGrantCode): Promise<ZohoGrantResult> {
    try {
      await ServerApi.client.post(ServerPath.ZohoConnection, grant);
      return { ok: true };
    } catch (error) {
      if (error instanceof HttpRequestError && error.status === 400 && error.body !== undefined) {
        const rejection = JSON.parse(error.body) as ErrorResponse;
        return { ok: false, problem: rejection.message };
      }
      throw error;
    }
  }

  /** Revokes the signed-in user's grant at Zoho and deletes it. */
  static async disconnectZoho(): Promise<ZohoConnectionStatus> {
    const { body } = await ServerApi.client.delete(ServerPath.ZohoConnection);
    return (await body.json<RecordResponse<ZohoConnectionStatus>>()).data;
  }
}
