import { useQuery } from "@tanstack/react-query";
import { Users } from "lucide-react";
import { CenteredLayout } from "@/components/layout/centered-layout";
import { ErrorState, LoadingState } from "@/components/layout/states";
import { Card, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { api } from "@/lib/api";

// Invite landing: shows which trip the link is for. The join form is added on top of this.
export default function JoinPage({ token }: { token: string }) {
  const invite = useQuery({ queryKey: ["invite", token], queryFn: () => api.getInvite(token) });
  return (
    <CenteredLayout>
      {invite.isLoading ? (
        <LoadingState rows={2} label="Loading invite" />
      ) : invite.isError ? (
        <ErrorState title="This invite link does not work" message="Ask the trip owner for a fresh link." onRetry={() => invite.refetch()} />
      ) : (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-xl">
              <Users className="size-5" /> Join {invite.data?.tripName}
            </CardTitle>
            <CardDescription>
              {invite.data?.memberCount} {invite.data?.memberCount === 1 ? "person has" : "people have"} joined so far.
            </CardDescription>
          </CardHeader>
        </Card>
      )}
    </CenteredLayout>
  );
}
