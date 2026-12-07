/** Whether the caller of `GET /api/session` is a signed-in app user. */
export interface Session {
  isSignedIn: boolean;
}
