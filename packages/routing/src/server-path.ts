/** Every path segment `apps/server` serves under its prefix, read by the server's routers and
 *  by the web app's calls to them. */
export const ServerPath = {
  Api: "/api",
  /** A router's own segment, for the route it serves at the path it is mounted on. */
  Root: "/",
  Session: "/session",
  Me: "/me",
  Users: "/users",
  ZohoConnection: "/zoho-connection",
  Consent: "/consent",
} as const;

export type ServerPath = (typeof ServerPath)[keyof typeof ServerPath];
