import { useSuspenseQuery } from "@tanstack/react-query";
import { ServerApi } from "@/api/server-api";
import { SignedInAccount } from "@/components/auth/signed-in-account";
import { Card, CardContent } from "@/components/ui/card";

export function HomePage() {
  const { data: user } = useSuspenseQuery({
    queryKey: ["me"],
    queryFn: () => ServerApi.currentUser(),
  });
  return (
    <Card className="w-full max-w-md">
      <title>Catalyst App</title>
      <CardContent>
        <SignedInAccount user={user} />
      </CardContent>
    </Card>
  );
}
