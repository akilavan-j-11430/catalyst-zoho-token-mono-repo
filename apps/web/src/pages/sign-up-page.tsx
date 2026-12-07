import { WebPath } from "@repo/routing/web-path";
import { SignUpForm } from "@/components/auth/sign-up-form";
import { CardFooterLink } from "@/components/auth/card-footer-link";
import { CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

export function SignUpPage() {
  return (
    <>
      <title>Create account | Catalyst App</title>
      <CardHeader>
        <CardTitle className="text-2xl">Create your account</CardTitle>
        <CardDescription>
          We will email you a link to confirm your address and set a password.
        </CardDescription>
      </CardHeader>
      <CardContent className="flex flex-1 flex-col">
        <SignUpForm />
      </CardContent>
      <CardFooterLink prompt="Already have an account?" href={WebPath.SignIn} label="Sign in" />
    </>
  );
}
