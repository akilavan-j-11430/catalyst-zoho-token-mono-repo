import { useSuspenseQuery } from "@tanstack/react-query";
import { ServerApi } from "@/api/server-api";
import { SignedInAccount } from "@/components/auth/signed-in-account";
import { Card, CardContent } from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import { ZohoConnectionPanel } from "@/components/zoho-token/zoho-connection-panel";

export function HomePage() {
  const { data: user } = useSuspenseQuery({
    queryKey: ["me"],
    queryFn: () => ServerApi.currentUser(),
  });
  return (
    <Card className="w-full max-w-md">
      <title>Catalyst App</title>
      <CardContent className="space-y-6">
        <SignedInAccount user={user} />
        <Separator />
        <ZohoConnectionPanel />
      </CardContent>
    </Card>
  );
}
