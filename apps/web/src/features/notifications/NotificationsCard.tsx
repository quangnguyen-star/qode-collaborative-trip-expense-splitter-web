import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState, type FormEvent } from "react";
import { toast } from "sonner";
import { ErrorState, LoadingState } from "@/components/layout/states";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { ApiError } from "@/features/trip/useTrip";
import { api } from "@/lib/api";

function sendErrorMessage(err: unknown): string {
  if (err instanceof ApiError) {
    if (err.status === 409) return "Add an email address and save it before sending a summary.";
    if (err.status === 429) return "A summary was sent recently. Try again in a little while.";
    if (err.status === 503) return "Email is unavailable right now. Try again later.";
  }
  return "Could not send the summary. Try again.";
}

export function NotificationsCard({ tripId }: { tripId: string }) {
  const client = useQueryClient();
  const prefs = useQuery({ queryKey: ["notifications", tripId], queryFn: () => api.getNotifications(tripId) });
  const [email, setEmail] = useState("");
  const [dailySummary, setDailySummary] = useState(false);
  const [message, setMessage] = useState<{ tone: "success" | "error"; text: string } | null>(null);

  useEffect(() => {
    if (prefs.data) {
      setEmail(prefs.data.email ?? "");
      setDailySummary(prefs.data.dailySummary);
    }
  }, [prefs.data]);

  const save = useMutation({
    mutationFn: () => api.updateNotifications(tripId, { email: email.trim() === "" ? null : email.trim(), dailySummary }),
    onSuccess: (saved) => {
      client.setQueryData(["notifications", tripId], saved);
      toast.success("Notification settings saved");
    },
    onError: () => toast.error("Could not save the settings. Check the email address and try again."),
  });

  const send = useMutation({
    mutationFn: () => api.sendSummary(tripId),
    onSuccess: (res) => {
      setMessage(
        res.sent
          ? { tone: "success", text: `Summary sent with ${res.eventCount} ${res.eventCount === 1 ? "event" : "events"}.` }
          : { tone: "success", text: "No new activity" },
      );
    },
    onError: (err) => setMessage({ tone: "error", text: sendErrorMessage(err) }),
  });

  const onSubmit = (e: FormEvent) => {
    e.preventDefault();
    save.mutate();
  };

  return (
    <Card className="self-start" data-testid="notifications-card">
      <CardHeader>
        <CardTitle>Email summary</CardTitle>
        <CardDescription>Get the trip's activity in your inbox.</CardDescription>
      </CardHeader>
      <CardContent>
        {prefs.isLoading ? (
          <LoadingState rows={2} label="Loading notification settings" />
        ) : prefs.isError ? (
          <ErrorState title="Could not load settings" message="Check your connection and try again." onRetry={() => prefs.refetch()} />
        ) : (
          <div className="space-y-4">
            <form className="space-y-4" onSubmit={onSubmit}>
              <div className="space-y-2">
                <Label htmlFor="notification-email">Email</Label>
                <Input
                  id="notification-email"
                  type="email"
                  autoComplete="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  data-testid="notification-email"
                />
              </div>
              <div className="flex items-center justify-between gap-3">
                <Label htmlFor="notification-daily">Daily email summary</Label>
                <Switch
                  id="notification-daily"
                  checked={dailySummary}
                  onCheckedChange={setDailySummary}
                  data-testid="notification-daily"
                />
              </div>
              <Button type="submit" disabled={save.isPending} data-testid="notification-save">
                {save.isPending ? "Saving..." : "Save"}
              </Button>
            </form>
            <div className="space-y-2 border-t border-border pt-4">
              <Button
                type="button"
                variant="outline"
                disabled={send.isPending}
                onClick={() => {
                  setMessage(null);
                  send.mutate();
                }}
                data-testid="send-summary"
              >
                {send.isPending ? "Sending..." : "Send summary now"}
              </Button>
              {message ? (
                <p
                  role={message.tone === "error" ? "alert" : "status"}
                  className={message.tone === "error" ? "text-sm text-destructive" : "text-sm text-success"}
                  data-testid="send-summary-result"
                >
                  {message.text}
                </p>
              ) : null}
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
