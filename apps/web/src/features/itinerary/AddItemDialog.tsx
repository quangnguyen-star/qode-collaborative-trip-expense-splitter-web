import type { CreateItemRequest } from "@scaffold/shared";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Plus } from "lucide-react";
import { type FormEvent, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import { Textarea } from "@/components/ui/textarea";
import { api } from "@/lib/api";

const kinds: { value: CreateItemRequest["kind"]; label: string }[] = [
  { value: "activity", label: "Activity" },
  { value: "restaurant", label: "Restaurant" },
  { value: "stay", label: "Stay" },
  { value: "other", label: "Other" },
];

export function AddItemDialog({ tripId }: { tripId: string }) {
  const client = useQueryClient();
  const [open, setOpen] = useState(false);
  const [kind, setKind] = useState<CreateItemRequest["kind"]>("activity");
  const [title, setTitle] = useState("");
  const [notes, setNotes] = useState("");
  const [dayDate, setDayDate] = useState("");
  const [url, setUrl] = useState("");
  const [linkLabel, setLinkLabel] = useState("");

  const create = useMutation({
    mutationFn: (req: CreateItemRequest) => api.createItem(tripId, req),
    onSuccess: () => {
      client.invalidateQueries({ queryKey: ["items", tripId] });
      toast.success("Added to the itinerary");
      setOpen(false);
      setTitle("");
      setNotes("");
      setDayDate("");
      setUrl("");
      setLinkLabel("");
    },
  });

  function submit(e: FormEvent) {
    e.preventDefault();
    const link = url.trim();
    create.mutate({
      kind,
      title,
      notes: notes.trim() || undefined,
      dayDate: dayDate || undefined,
      links: link ? [{ url: link, label: linkLabel.trim() || undefined }] : undefined,
    });
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button data-testid="add-item">
          <Plus aria-hidden="true" /> Add item
        </Button>
      </DialogTrigger>
      <DialogContent>
        <form onSubmit={submit} className="space-y-4">
          <DialogHeader>
            <DialogTitle>Add to the itinerary</DialogTitle>
            <DialogDescription>Everyone on the trip can see and vote on it.</DialogDescription>
          </DialogHeader>
          <div className="space-y-2">
            <Label htmlFor="item-kind">Type</Label>
            <NativeSelect id="item-kind" className="w-full" value={kind} onChange={(e) => setKind(e.target.value as CreateItemRequest["kind"])}>
              {kinds.map((k) => (
                <NativeSelectOption key={k.value} value={k.value}>
                  {k.label}
                </NativeSelectOption>
              ))}
            </NativeSelect>
          </div>
          <div className="space-y-2">
            <Label htmlFor="item-title">Title</Label>
            <Input id="item-title" data-testid="item-title" value={title} onChange={(e) => setTitle(e.target.value)} maxLength={200} required />
          </div>
          <div className="space-y-2">
            <Label htmlFor="item-day">Day (optional)</Label>
            <Input id="item-day" type="date" value={dayDate} onChange={(e) => setDayDate(e.target.value)} />
          </div>
          <div className="space-y-2">
            <Label htmlFor="item-notes">Notes (optional)</Label>
            <Textarea id="item-notes" value={notes} onChange={(e) => setNotes(e.target.value)} maxLength={2000} />
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="item-link-url">Booking link (optional)</Label>
              <Input id="item-link-url" data-testid="item-link-url" type="url" value={url} onChange={(e) => setUrl(e.target.value)} />
            </div>
            <div className="space-y-2">
              <Label htmlFor="item-link-label">Link label (optional)</Label>
              <Input id="item-link-label" value={linkLabel} onChange={(e) => setLinkLabel(e.target.value)} maxLength={120} />
            </div>
          </div>
          {create.isError ? (
            <p role="alert" className="text-sm text-destructive">
              We could not add the item. Check the details and try again.
            </p>
          ) : null}
          <DialogFooter>
            <Button type="submit" data-testid="item-submit" disabled={create.isPending}>
              {create.isPending ? "Adding" : "Add item"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
