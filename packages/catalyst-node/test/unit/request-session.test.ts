import { describe, expect, it } from "vitest";
import { RequestSession } from "@/request-session";

describe("RequestSession.isSignedIn", () => {
  it("is true for a signed-in app user", () => {
    expect(RequestSession.isSignedIn({ "x-zc-user-type": "project-user" })).toBe(true);
  });

  it("is false for the admin identity Catalyst gives an anonymous visitor", () => {
    expect(RequestSession.isSignedIn({ "x-zc-user-type": "admin" })).toBe(false);
  });

  it("is false when Catalyst stamped no user type", () => {
    expect(RequestSession.isSignedIn({})).toBe(false);
  });
});
