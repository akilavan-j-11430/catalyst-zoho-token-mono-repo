import { useMutation } from "@tanstack/react-query";
import { useEffect, useRef } from "react";
import { useNavigate, useSearchParams } from "react-router";
import { toast } from "sonner";
import { WebPath } from "@repo/routing/web-path";
import type { ZohoGrantCode } from "@repo/types/zoho-connection";
import { ServerApi, type ZohoGrantResult } from "@/api/server-api";
import { Loader } from "@/components/shared/loader";

/**
 * Where Zoho sends the browser after its consent screen - `WebPath.ZohoTokenCallback`, the
 * Authorized Redirect URI. It hands the grant to the server, then goes home either way. Zoho
 * sends `error` and no code when consent is denied, so a missing code covers that too.
 */
export function ZohoTokenCallbackPage() {
  const [searchParams] = useSearchParams();
  const code = searchParams.get("code");
  const state = searchParams.get("state");
  const navigate = useNavigate();
  // A grant code is single-use at Zoho. React's development double-run of effects would
  // send it twice and toast the second, rejected exchange, so it is sent once per mount.
  const isSent = useRef(false);
  const { mutate: completeConsent } = useMutation({
    mutationFn: (grant: ZohoGrantCode) => ServerApi.completeZohoConsent(grant),
    onSuccess: (result: ZohoGrantResult) => {
      if (result.ok) {
        toast.success("Zoho connected.");
      } else {
        toast.error(result.problem);
      }
    },
    onError: () => {
      toast.error("Zoho could not be connected. Please try again.");
    },
    onSettled: () => {
      void navigate(WebPath.Home, { replace: true });
    },
  });

  useEffect(() => {
    if (isSent.current) {
      return;
    }
    isSent.current = true;
    if (code === null || state === null) {
      toast.error("Zoho consent did not complete. Connect again to retry.");
      void navigate(WebPath.Home, { replace: true });
      return;
    }
    completeConsent({ code, state });
  }, [code, state, completeConsent, navigate]);

  return (
    <>
      <title>Connecting Zoho | Catalyst App</title>
      <Loader label="Connecting your Zoho account" />
    </>
  );
}
