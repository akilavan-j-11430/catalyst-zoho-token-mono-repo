import request from "supertest";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { CatalystScope } from "@repo/catalyst-node/catalyst-scope";
import { ServerPath } from "@repo/routing/server-path";
import { catalystAuth } from "@repo/testing/catalyst-auth";
import { ZohoAuthError, ZohoAuthErrorCode } from "@repo/zoho-token/zoho-auth-error";
import { app } from "@/app";

const { consentUrl, disconnect, isConnected, persistToken } = vi.hoisted(() => ({
  consentUrl: vi.fn(),
  disconnect: vi.fn(),
  isConnected: vi.fn(),
  persistToken: vi.fn(),
}));

vi.mock("@/zoho-connections", () => ({
  ZohoConnections: { user: () => ({ consentUrl, disconnect, isConnected, persistToken }) },
}));

const ORIGIN = "http://localhost:3001";
const CALLBACK_URL = `${ORIGIN}/zoho-token/callback`;
const RETRY_MESSAGE = "Zoho consent did not complete. Connect again to retry.";
const connectionPath = ServerPath.Api + ServerPath.ZohoConnection;
const consentPath = connectionPath + ServerPath.Consent;
const grant = { code: "1000.grant", state: "1700000000000.signature" };

function expectUserAndAdminScopes(): void {
  expect(catalystAuth.init).toHaveBeenCalledTimes(2);
  expect(catalystAuth.init).toHaveBeenNthCalledWith(1, expect.anything(), {
    scope: CatalystScope.User,
  });
  expect(catalystAuth.init).toHaveBeenNthCalledWith(2, expect.anything(), {
    scope: CatalystScope.Admin,
  });
}

describe("GET /api/zoho-connection", () => {
  it("answers whether the caller is connected, with User and Admin scope", async () => {
    isConnected.mockResolvedValue(true);

    const response = await request(app).get(connectionPath);

    expect(response.status).toBe(200);
    expect(response.body).toEqual({ status: "success", data: { isConnected: true } });
    expectUserAndAdminScopes();
  });

  it("answers 401 when the request has no signed-in user", async () => {
    catalystAuth.init.mockRejectedValue(new Error("app/invalid_project_details"));

    const response = await request(app).get(connectionPath);

    expect(response.status).toBe(401);
    expect(response.body).toEqual({ status: "error", message: "Sign in to continue." });
    expect(isConnected).not.toHaveBeenCalled();
  });
});

describe("POST /api/zoho-connection/consent", () => {
  beforeEach(() => {
    vi.stubEnv("ZOHO_TOKEN_SCOPES", "ZohoCRM.modules.ALL, ZohoCRM.settings.READ,");
  });

  it("answers the consent url, asking Zoho to return to the callback page", async () => {
    isConnected.mockResolvedValue(false);
    consentUrl.mockResolvedValue("https://accounts.zoho.in/oauth/v2/auth?state=s");

    const response = await request(app).post(consentPath).set("origin", ORIGIN);

    expect(response.status).toBe(200);
    expect(response.body).toEqual({
      status: "success",
      data: { consentUrl: "https://accounts.zoho.in/oauth/v2/auth?state=s" },
    });
    expect(consentUrl).toHaveBeenCalledExactlyOnceWith(
      ["ZohoCRM.modules.ALL", "ZohoCRM.settings.READ"],
      CALLBACK_URL,
    );
    expectUserAndAdminScopes();
  });

  it("answers 409 for a user who is already connected", async () => {
    isConnected.mockResolvedValue(true);

    const response = await request(app).post(consentPath).set("origin", ORIGIN);

    expect(response.status).toBe(409);
    expect(response.body).toEqual({ status: "error", message: "Zoho is already connected." });
    expect(consentUrl).not.toHaveBeenCalled();
  });

  it("answers 400 for a request with no Origin", async () => {
    isConnected.mockResolvedValue(false);

    const response = await request(app).post(consentPath);

    expect(response.status).toBe(400);
    expect(response.body).toEqual({
      status: "error",
      message: "Zoho consent must come from the app's own page.",
    });
  });
});

describe("POST /api/zoho-connection", () => {
  it("stores the grant with the same callback url consent used", async () => {
    persistToken.mockResolvedValue(undefined);

    const response = await request(app).post(connectionPath).set("origin", ORIGIN).send(grant);

    expect(response.status).toBe(201);
    expect(response.body).toEqual({ status: "success", data: { isConnected: true } });
    expect(persistToken).toHaveBeenCalledExactlyOnceWith(grant.code, grant.state, CALLBACK_URL);
    expectUserAndAdminScopes();
  });

  it("asks the user to connect again when the code is missing", async () => {
    const response = await request(app)
      .post(connectionPath)
      .set("origin", ORIGIN)
      .send({ state: grant.state });

    expect(response.status).toBe(400);
    expect(response.body).toEqual({ status: "error", message: RETRY_MESSAGE });
    expect(persistToken).not.toHaveBeenCalled();
  });

  it.each([ZohoAuthErrorCode.StateMismatch, ZohoAuthErrorCode.InvalidGrantCode])(
    "asks the user to connect again when Zoho's answer is %s",
    async (code) => {
      persistToken.mockRejectedValue(new ZohoAuthError(code, "rejected"));

      const response = await request(app).post(connectionPath).set("origin", ORIGIN).send(grant);

      expect(response.status).toBe(400);
      expect(response.body).toEqual({ status: "error", message: RETRY_MESSAGE });
    },
  );

  it("answers 500 for a failure the user cannot fix", async () => {
    persistToken.mockRejectedValue(new ZohoAuthError("invalid_client", "bad client"));

    const response = await request(app).post(connectionPath).set("origin", ORIGIN).send(grant);

    expect(response.status).toBe(500);
    expect(response.body).toEqual({ status: "error", message: "Something went wrong." });
  });
});

describe("DELETE /api/zoho-connection", () => {
  it("disconnects the caller", async () => {
    disconnect.mockResolvedValue(undefined);

    const response = await request(app).delete(connectionPath);

    expect(response.status).toBe(200);
    expect(response.body).toEqual({ status: "success", data: { isConnected: false } });
    expect(disconnect).toHaveBeenCalledOnce();
    expectUserAndAdminScopes();
  });
});
