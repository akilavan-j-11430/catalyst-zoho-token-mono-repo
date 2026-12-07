import { useSuspenseQuery } from "@tanstack/react-query";
import type { Session } from "@repo/types/session";
import { ServerApi } from "@/api/server-api";

/**
 * The visitor's session, read once per page load. Signing in and out both end in a full
 * page load, so it never goes stale while the app is open. Suspends until it arrives.
 */
export function useSession(): Session {
  const { data } = useSuspenseQuery({
    queryKey: ["session"],
    queryFn: () => ServerApi.session(),
    staleTime: Infinity,
  });
  return data;
}
