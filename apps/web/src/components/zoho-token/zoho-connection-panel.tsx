import { useMutation, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { ArrowUpRight, CircleCheck, CircleDashed, PlugZap, Unplug } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import type { ZohoConnectionStatus } from "@repo/types/zoho-connection";
import { ServerApi, type ZohoConsentResult } from "@/api/server-api";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";

const ZOHO_CONNECTION_KEY = ["zoho-connection"];

function ConnectionStatus({ connected }: { connected: boolean }) {
  return connected ? (
    <span className="flex items-center gap-1 text-sm text-success">
      <CircleCheck aria-hidden className="size-3.5" />
      Connected
    </span>
  ) : (
    <span className="flex items-center gap-1 text-sm text-muted-foreground">
      <CircleDashed aria-hidden className="size-3.5" />
      Not connected
    </span>
  );
}

function ConnectButton() {
  // Stays set once the consent url arrives, so the button stays disabled while the browser
  // leaves for Zoho, which then sends it back to the /zoho-token/callback page.
  const [isLeavingForZoho, setIsLeavingForZoho] = useState(false);
  const consent = useMutation({
    mutationFn: () => ServerApi.startZohoConsent(),
    onSuccess: (result: ZohoConsentResult) => {
      if (!result.ok) {
        toast.error(result.problem);
        return;
      }
      setIsLeavingForZoho(true);
      window.location.assign(result.consentUrl);
    },
    onError: () => {
      toast.error("Zoho could not be reached. Please try again.");
    },
  });

  const isBusy = consent.isPending || isLeavingForZoho;
  return (
    <Button disabled={isBusy} onClick={() => consent.mutate()}>
      Connect
      {isBusy ? <Spinner aria-hidden /> : <ArrowUpRight aria-hidden />}
    </Button>
  );
}

function DisconnectButton() {
  const [isOpen, setIsOpen] = useState(false);
  const queryClient = useQueryClient();
  const disconnection = useMutation({
    mutationFn: () => ServerApi.disconnectZoho(),
    onSuccess: (status: ZohoConnectionStatus) => {
      setIsOpen(false);
      toast.success("Zoho disconnected.");
      queryClient.setQueryData(ZOHO_CONNECTION_KEY, status);
    },
    onError: () => {
      toast.error("Zoho could not be disconnected. Please try again.");
    },
  });
  const isPending = disconnection.isPending;

  return (
    <AlertDialog
      open={isOpen}
      onOpenChange={(open) => {
        // Not dismissed while the disconnect runs, so the outcome is always seen.
        if (!isPending) {
          setIsOpen(open);
        }
      }}
    >
      <AlertDialogTrigger asChild>
        <Button variant="outline">
          <Unplug aria-hidden />
          Disconnect
        </Button>
      </AlertDialogTrigger>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Disconnect Zoho?</AlertDialogTitle>
          <AlertDialogDescription>
            This app loses access to your Zoho account, and Zoho revokes the permission you
            gave it. To use Zoho here again, connect and give consent again.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel disabled={isPending}>Cancel</AlertDialogCancel>
          <AlertDialogAction
            disabled={isPending}
            onClick={(event) => {
              // Kept open until the disconnect finishes, rather than closing on click.
              event.preventDefault();
              disconnection.mutate();
            }}
          >
            {isPending && <Spinner aria-hidden />}
            {isPending ? "Disconnecting" : "Disconnect Zoho"}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}

/** The signed-in user's Zoho connection. Suspends until it is read. */
export function ZohoConnectionPanel() {
  const {
    data: { isConnected: connected },
  } = useSuspenseQuery({
    queryKey: ZOHO_CONNECTION_KEY,
    queryFn: () => ServerApi.zohoConnection(),
  });
  return (
    <div className="flex items-center gap-4">
      <span
        aria-hidden
        className={`flex size-10 shrink-0 items-center justify-center rounded-lg ${
          connected ? "bg-success-wash text-success" : "bg-muted text-muted-foreground"
        }`}
      >
        <PlugZap className="size-5" />
      </span>
      <div className="flex-1">
        <p className="text-sm font-medium">Zoho</p>
        <ConnectionStatus connected={connected} />
      </div>
      {connected ? <DisconnectButton /> : <ConnectButton />}
    </div>
  );
}
