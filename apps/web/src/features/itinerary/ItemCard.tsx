import type { Item } from "@scaffold/shared";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { ExternalLink, ThumbsDown, ThumbsUp } from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { api } from "@/lib/api";
import { formatDate } from "@/lib/format";

function hostOf(url: string): string {
  try {
    return new URL(url).hostname;
  } catch {
    return url;
  }
}

export function ItemCard({ item }: { item: Item }) {
  const client = useQueryClient();
  const vote = useMutation({
    mutationFn: (value: 1 | -1 | 0) => api.vote(item.tripId, item.id, { value }),
    onSuccess: () => client.invalidateQueries({ queryKey: ["items", item.tripId] }),
    onError: () => toast.error("Could not save your vote. Try again."),
  });
  // Pressing the vote you already cast withdraws it.
  const cast = (value: 1 | -1) => vote.mutate(item.myVote === value ? 0 : value);

  return (
    <Card data-testid={`item-${item.id}`}>
      <CardHeader>
        <CardTitle className="flex flex-wrap items-center gap-2 text-base">
          <span className="break-words">{item.title}</span>
          <Badge variant="secondary" className="capitalize">{item.kind}</Badge>
          {item.status === "confirmed" ? <Badge>Confirmed</Badge> : null}
        </CardTitle>
        {item.dayDate ? <p className="text-sm text-muted-foreground">{formatDate(item.dayDate)}</p> : null}
      </CardHeader>
      <CardContent className="space-y-3">
        {item.notes ? <p className="text-sm whitespace-pre-line">{item.notes}</p> : null}
        {item.links.length > 0 ? (
          <ul className="flex flex-wrap gap-2" aria-label="Booking links">
            {item.links.map((l) => (
              <li key={l.id}>
                <Badge variant="outline" asChild>
                  <a href={l.url} target="_blank" rel="noopener noreferrer" data-testid={`link-${l.id}`}>
                    {l.label || hostOf(l.url)} <ExternalLink aria-hidden="true" />
                  </a>
                </Badge>
              </li>
            ))}
          </ul>
        ) : null}
        <div className="flex items-center gap-2">
          <Button
            type="button"
            size="sm"
            variant={item.myVote === 1 ? "default" : "outline"}
            aria-pressed={item.myVote === 1}
            aria-label={`Vote up ${item.title}`}
            data-testid={`vote-up-${item.id}`}
            disabled={vote.isPending}
            onClick={() => cast(1)}
          >
            <ThumbsUp aria-hidden="true" />
            <span data-testid={`up-count-${item.id}`}>{item.upCount}</span>
          </Button>
          <Button
            type="button"
            size="sm"
            variant={item.myVote === -1 ? "default" : "outline"}
            aria-pressed={item.myVote === -1}
            aria-label={`Vote down ${item.title}`}
            data-testid={`vote-down-${item.id}`}
            disabled={vote.isPending}
            onClick={() => cast(-1)}
          >
            <ThumbsDown aria-hidden="true" />
            <span data-testid={`down-count-${item.id}`}>{item.downCount}</span>
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}
