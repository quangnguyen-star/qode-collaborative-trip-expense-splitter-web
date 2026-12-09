import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Lock, LockOpen, UserMinus } from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { isOrganizer } from "@/lib/permissions";
import { handleMutationError, refreshTrip, request, type TripDetail } from "./useTrip";

export function MembersPanel({ tripId, detail }: { tripId: string; detail: TripDetail }) {
  const client = useQueryClient();
  const organizer = isOrganizer(detail.member);
  const locked = detail.trip.locked === true;

  const lock = useMutation({
    mutationFn: (next: boolean) => request("PATCH", `/api/trips/${tripId}/lock`, { locked: next }),
    onSuccess: (_d, next) => {
      toast.success(next ? "Trip locked" : "Trip unlocked");
      return refreshTrip(client, tripId);
    },
    onError: (err) => handleMutationError(client, tripId, err, "Could not change the lock. Try again."),
  });
  const remove = useMutation({
    mutationFn: (memberId: string) => request("DELETE", `/api/trips/${tripId}/members/${memberId}`),
    onSuccess: () => {
      toast.success("Member removed");
      return refreshTrip(client, tripId);
    },
    onError: (err) => handleMutationError(client, tripId, err, "Could not remove the member. Try again."),
  });

  return (
    <Card data-testid="members-panel">
      <CardHeader className="flex flex-row items-center justify-between gap-3">
        <CardTitle>Members</CardTitle>
        {organizer ? (
          <Button
            type="button"
            size="sm"
            variant="outline"
            data-testid="lock-toggle"
            disabled={lock.isPending}
            onClick={() => lock.mutate(!locked)}
          >
            {locked ? <LockOpen aria-hidden="true" /> : <Lock aria-hidden="true" />}
            {locked ? "Unlock trip" : "Lock trip"}
          </Button>
        ) : null}
      </CardHeader>
      <CardContent>
        <ul className="space-y-2">
          {detail.members.map((m) => (
            <li key={m.id} className="flex items-center justify-between gap-3" data-testid={`member-${m.id}`}>
              <span className={`min-w-0 break-words ${m.removed ? "text-muted-foreground line-through" : ""}`}>{m.displayName}</span>
              <span className="flex items-center gap-2">
                {m.role === "owner" ? <Badge variant="secondary">Organizer</Badge> : null}
                {m.removed ? <Badge variant="outline" data-testid={`member-removed-${m.id}`}>Removed</Badge> : null}
                {organizer && !m.removed && m.role !== "owner" ? (
                  <Button
                    type="button"
                    size="sm"
                    variant="ghost"
                    data-testid={`remove-member-${m.id}`}
                    aria-label={`Remove member ${m.displayName}`}
                    disabled={remove.isPending}
                    onClick={() => remove.mutate(m.id)}
                  >
                    <UserMinus aria-hidden="true" />
                    Remove member
                  </Button>
                ) : null}
              </span>
            </li>
          ))}
        </ul>
      </CardContent>
    </Card>
  );
}
