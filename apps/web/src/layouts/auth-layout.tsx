import { Navigate, Outlet } from "react-router";
import { WebPath } from "@repo/routing/web-path";
import { useSession } from "@/api/use-session";
import { Card } from "@/components/ui/card";

/** The signed-out pages, in one narrow card. A visitor who is already signed in goes home. */
export function AuthLayout() {
  const { isSignedIn } = useSession();
  if (isSignedIn) {
    return <Navigate to={WebPath.Home} replace />;
  }
  return (
    <main className="flex flex-1 items-center justify-center px-6 py-12">
      <Card className="min-h-auth-card w-full max-w-md">
        <Outlet />
      </Card>
    </main>
  );
}
