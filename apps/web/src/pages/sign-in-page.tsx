import { WebPath } from "@repo/routing/web-path";
import { SignInWidget } from "@/components/auth/sign-in-widget";
import { CardFooterLink } from "@/components/auth/card-footer-link";
import { CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

export function SignInPage() {
  return (
    <>
      <title>Sign in | Catalyst App</title>
      <CardHeader>
        <CardTitle className="text-2xl">Sign in</CardTitle>
        <CardDescription>Use the email your account was created with.</CardDescription>
      </CardHeader>
      <CardContent className="flex flex-1 flex-col">
        <SignInWidget />
      </CardContent>
      <CardFooterLink prompt="New here?" href={WebPath.SignUp} label="Create an account" />
    </>
  );
}
