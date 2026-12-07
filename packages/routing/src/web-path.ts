/** Every page `apps/web` serves, read by its router and its links. */
export const WebPath = {
  Home: "/",
  SignIn: "/sign-in",
  SignUp: "/sign-up",
} as const;

export type WebPath = (typeof WebPath)[keyof typeof WebPath];
