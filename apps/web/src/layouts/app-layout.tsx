import { Suspense } from "react";
import { Navigate, Outlet } from "react-router";
import { WebPath } from "@repo/routing/web-path";
import { useSession } from "@/api/use-session";
import { Loader } from "@/components/shared/loader";

/**
 * Every page that needs a signed-in user; /sign-in and /sign-up sit under `AuthLayout`. It
 * sends a signed-out visitor to sign in, which is display only: each server route names the
 * scopes it reads, and that is what protects the data.
 */
export function AppLayout() {
  const { isSignedIn } = useSession();
  if (!isSignedIn) {
    return <Navigate to={WebPath.SignIn} replace />;
  }
  return (
    <main className="flex flex-1 items-center justify-center px-6 py-12">
      <Suspense fallback={<Loader label="Loading your account" />}>
        <Outlet />
      </Suspense>
    </main>
  );
}
