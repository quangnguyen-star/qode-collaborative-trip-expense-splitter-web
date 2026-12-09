import { useMutation, useQuery } from "@tanstack/react-query";
import { Users } from "lucide-react";
import { type FormEvent, useState } from "react";
import { useLocation } from "wouter";
import { CenteredLayout } from "@/components/layout/centered-layout";
import { ErrorState, LoadingState } from "@/components/layout/states";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { routes } from "@/config/site";
import { api } from "@/lib/api";

// Invite landing: shows which trip the link is for and asks for a display name to join with.
export default function JoinPage({ token }: { token: string }) {
  const [, navigate] = useLocation();
  const [displayName, setDisplayName] = useState("");
  const invite = useQuery({ queryKey: ["invite", token], queryFn: () => api.getInvite(token) });
  const join = useMutation({
    mutationFn: () => api.joinTrip(token, { displayName }),
    onSuccess: (res) => navigate(routes.itinerary(res.trip.id)),
  });

  function submit(e: FormEvent) {
    e.preventDefault();
    join.mutate();
  }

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
              <Users className="size-5" aria-hidden="true" /> Join {invite.data?.tripName}
            </CardTitle>
            <CardDescription>
              {invite.data?.memberCount} {invite.data?.memberCount === 1 ? "person has" : "people have"} joined so far.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={submit} className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="display-name">Your name</Label>
                <Input id="display-name" data-testid="display-name" value={displayName} onChange={(e) => setDisplayName(e.target.value)} maxLength={80} required />
              </div>
              {join.isError ? (
                <p role="alert" className="text-sm text-destructive">
                  We could not add you to the trip. Try again.
                </p>
              ) : null}
              <Button type="submit" className="w-full" data-testid="join-submit" disabled={join.isPending}>
                {join.isPending ? "Joining" : "Join trip"}
              </Button>
            </form>
          </CardContent>
        </Card>
      )}
    </CenteredLayout>
  );
}
