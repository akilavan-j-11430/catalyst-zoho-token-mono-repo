import type { CatalystHeaders } from "@/catalyst-session";

/** Adapter: reads the session Catalyst stamps on each request, without a Catalyst call. */
export class RequestSession {
  /**
   * Catalyst stamps every request with `x-zc-user-type`. A signed-in app user is
   * `project-user`, and an anonymous visitor may arrive as `admin`, so only an exact match
   * counts. The same request carries Catalyst credentials in other `x-zc-*` headers, so never
   * log or echo the headers this reads from.
   */
  static isSignedIn(headers: CatalystHeaders): boolean {
    return headers["x-zc-user-type"] === "project-user";
  }
}
