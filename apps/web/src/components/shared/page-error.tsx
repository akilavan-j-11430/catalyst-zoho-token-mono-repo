import { RotateCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

/**
 * Shown by the router in place of whatever page or layout threw - a read that failed, a path
 * no route serves. The error itself is never shown: a server failure reaches the browser as
 * a generic message, and apps/server has already logged the real one. Trying again reloads
 * the page, so every read starts over.
 */
export function PageError() {
  return (
    <main className="flex flex-1 items-center justify-center px-6 py-12">
      <title>Something went wrong | Catalyst App</title>
      <Card className="w-full max-w-md">
        <CardHeader>
          <CardTitle>Something went wrong</CardTitle>
          <CardDescription>
            This page could not load. Try again, and if it keeps failing, contact support.
          </CardDescription>
        </CardHeader>
        <CardFooter>
          <Button variant="outline" onClick={() => window.location.reload()}>
            <RotateCw aria-hidden />
            Try again
          </Button>
        </CardFooter>
      </Card>
    </main>
  );
}
