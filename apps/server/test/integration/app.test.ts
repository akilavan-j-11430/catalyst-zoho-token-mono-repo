import request from "supertest";
import { describe, expect, it, vi } from "vitest";
import { CatalystScope } from "@repo/catalyst-node/catalyst-scope";
import { CatalystError } from "@repo/catalyst-node/catalyst-error";
import { ServerPath } from "@repo/routing/server-path";
import { catalystAuth } from "@repo/testing/catalyst-auth";
import { app } from "@/app";

const { currentUser, register } = vi.hoisted(() => ({
  currentUser: vi.fn(),
  register: vi.fn(),
}));

vi.mock("@repo/catalyst-node/user-management", () => ({
  UserManagement: { currentUser, register },
}));

const ORIGIN = "http://localhost:3001";
const asha = { firstName: "Asha", lastName: "Rao", emailId: "asha@example.com" };

describe("GET /api/session", () => {
  const sessionPath = ServerPath.Api + ServerPath.Session;

  it("says a signed-in app user is signed in", async () => {
    const response = await request(app).get(sessionPath).set("x-zc-user-type", "project-user");

    expect(response.status).toBe(200);
    expect(response.body).toEqual({ status: "success", data: { isSignedIn: true } });
  });

  it("says an anonymous visitor is not, though Catalyst stamps them admin", async () => {
    const response = await request(app).get(sessionPath).set("x-zc-user-type", "admin");

    expect(response.status).toBe(200);
    expect(response.body).toEqual({ status: "success", data: { isSignedIn: false } });
    expect(catalystAuth.init).not.toHaveBeenCalled();
  });
});

describe("GET /api/me", () => {
  const mePath = ServerPath.Api + ServerPath.Me;

  it("answers the signed-in user, read with User scope", async () => {
    const user = { userId: "7", emailId: "asha@example.com", firstName: "Asha", lastName: "Rao" };
    currentUser.mockResolvedValue(user);

    const response = await request(app).get(mePath);

    expect(response.status).toBe(200);
    expect(response.body).toEqual({ status: "success", data: user });
    expect(catalystAuth.init).toHaveBeenCalledExactlyOnceWith(expect.anything(), {
      scope: CatalystScope.User,
    });
  });

  it("answers 401 when the request has no signed-in user", async () => {
    catalystAuth.init.mockRejectedValue(new Error("app/invalid_project_details"));

    const response = await request(app).get(mePath);

    expect(response.status).toBe(401);
    expect(response.body).toEqual({ status: "error", message: "Sign in to continue." });
    expect(currentUser).not.toHaveBeenCalled();
  });
});

describe("POST /api/users", () => {
  const usersPath = ServerPath.Api + ServerPath.Users;

  it("registers the user with Admin scope and links them back to the origin", async () => {
    const registered = { userId: "7", ...asha, isConfirmed: false };
    register.mockResolvedValue(registered);

    const response = await request(app).post(usersPath).set("origin", ORIGIN).send(asha);

    expect(response.status).toBe(201);
    expect(response.body).toEqual({ status: "success", data: registered });
    expect(register).toHaveBeenCalledExactlyOnceWith({
      user: asha,
      redirectUrl: `${ORIGIN}/`,
    });
    expect(catalystAuth.init).toHaveBeenCalledExactlyOnceWith(expect.anything(), {
      scope: CatalystScope.Admin,
    });
  });

  it("names the field a registration got wrong", async () => {
    const response = await request(app)
      .post(usersPath)
      .set("origin", ORIGIN)
      .send({ ...asha, emailId: "not-an-email" });

    expect(response.status).toBe(400);
    expect(response.body).toEqual({
      status: "error",
      message: "is not a valid email address.",
      field: "emailId",
    });
    expect(register).not.toHaveBeenCalled();
  });

  it("answers 500 without Catalyst's message when registering fails", async () => {
    register.mockRejectedValue(CatalystError.InvalidResource("Failed to register asha"));

    const response = await request(app).post(usersPath).set("origin", ORIGIN).send(asha);

    expect(response.status).toBe(500);
    expect(response.body).toEqual({ status: "error", message: "Something went wrong." });
  });
});

describe("an API path no route serves", () => {
  it("answers a JSON 404 rather than the web app", async () => {
    const response = await request(app).get(`${ServerPath.Api}/nowhere`);

    expect(response.status).toBe(404);
    expect(response.body).toEqual({ status: "error", message: "No route for GET /api/nowhere." });
  });
});
