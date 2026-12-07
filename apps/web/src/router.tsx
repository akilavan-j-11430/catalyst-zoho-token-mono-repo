import { Suspense } from "react";
import { createBrowserRouter, Outlet } from "react-router";
import { WebPath } from "@repo/routing/web-path";
import { Loader } from "@/components/shared/loader";
import { PageError } from "@/components/shared/page-error";
import { AppLayout } from "@/layouts/app-layout";
import { AuthLayout } from "@/layouts/auth-layout";
import { HomePage } from "@/pages/home-page";
import { SignInPage } from "@/pages/sign-in-page";
import { SignUpPage } from "@/pages/sign-up-page";
import { ZohoTokenCallbackPage } from "@/pages/zoho-token-callback-page";

/**
 * Every page, under the layout that decides who may see it: `AppLayout` for a signed-in
 * user, `AuthLayout` for a signed-out visitor. Anything a page or layout throws - a read
 * that failed, a path no route serves - shows `PageError` in its place.
 */
export const router = createBrowserRouter([
  {
    element: (
      <Suspense fallback={<Loader label="Loading" />}>
        <Outlet />
      </Suspense>
    ),
    errorElement: <PageError />,
    children: [
      {
        element: <AppLayout />,
        children: [
          { path: WebPath.Home, element: <HomePage /> },
          { path: WebPath.ZohoTokenCallback, element: <ZohoTokenCallbackPage /> },
        ],
      },
      {
        element: <AuthLayout />,
        children: [
          { path: WebPath.SignIn, element: <SignInPage /> },
          { path: WebPath.SignUp, element: <SignUpPage /> },
        ],
      },
    ],
  },
]);
