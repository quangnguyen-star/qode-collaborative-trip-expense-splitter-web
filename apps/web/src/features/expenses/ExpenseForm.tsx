import { splitEqual, type Member } from "@scaffold/shared";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { type FormEvent, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { api } from "@/lib/api";
import { formatMoney } from "@/lib/format";
import { parseCents } from "./money";

export function ExpenseForm({ tripId, members, me, currency }: { tripId: string; members: Member[]; me: string; currency: string }) {
  const client = useQueryClient();
  const [description, setDescription] = useState("");
  const [amount, setAmount] = useState("");
  const [paidBy, setPaidBy] = useState(me);
  const [mode, setMode] = useState<"equal" | "exact">("equal");
  const [included, setIncluded] = useState<Record<string, boolean>>(() => Object.fromEntries(members.map((m) => [m.id, true])));
  const [exact, setExact] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);

  const create = useMutation({
    mutationFn: (req: Parameters<typeof api.createExpense>[1]) => api.createExpense(tripId, req),
    onSuccess: () => {
      client.invalidateQueries({ queryKey: ["expenses", tripId] });
      client.invalidateQueries({ queryKey: ["balances", tripId] });
      toast.success("Expense added");
      setDescription("");
      setAmount("");
      setExact({});
    },
    onError: () => setFormError("We could not save the expense. Check the details and try again."),
  });

  function submit(e: FormEvent) {
    e.preventDefault();
    setFormError(null);
    const amountCents = parseCents(amount);
    if (!amountCents || amountCents <= 0) return setFormError("Enter an amount greater than zero, like 24.50.");

    let shares: { memberId: string; shareCents: number }[];
    if (mode === "equal") {
      const ids = members.filter((m) => included[m.id]).map((m) => m.id);
      if (ids.length === 0) return setFormError("Pick at least one person to split between.");
      shares = Object.entries(splitEqual(amountCents, ids)).map(([memberId, shareCents]) => ({ memberId, shareCents }));
    } else {
      shares = [];
      for (const m of members) {
        const raw = exact[m.id]?.trim();
        if (!raw) continue;
        const cents = parseCents(raw);
        if (cents === null) return setFormError(`${m.displayName}'s share is not a valid amount.`);
        shares.push({ memberId: m.id, shareCents: cents });
      }
      const total = shares.reduce((s, x) => s + x.shareCents, 0);
      if (shares.length === 0 || total !== amountCents) {
        return setFormError(`Shares add up to ${formatMoney(total / 100, { currency })}, but the expense is ${formatMoney(amountCents / 100, { currency })}.`);
      }
    }
    create.mutate({ description, amountCents, paidBy, splitMode: mode, shares });
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Add an expense</CardTitle>
      </CardHeader>
      <CardContent>
        <form onSubmit={submit} className="space-y-4" data-testid="expense-form">
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="expense-description">Description</Label>
              <Input id="expense-description" data-testid="expense-description" value={description} onChange={(e) => setDescription(e.target.value)} maxLength={200} required />
            </div>
            <div className="space-y-2">
              <Label htmlFor="expense-amount">Amount ({currency})</Label>
              <Input id="expense-amount" data-testid="expense-amount" inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} required />
            </div>
          </div>
          <div className="space-y-2">
            <Label htmlFor="expense-paid-by">Paid by</Label>
            <NativeSelect id="expense-paid-by" data-testid="expense-paid-by" className="w-full" value={paidBy} onChange={(e) => setPaidBy(e.target.value)}>
              {members.map((m) => (
                <NativeSelectOption key={m.id} value={m.id}>
                  {m.displayName}
                </NativeSelectOption>
              ))}
            </NativeSelect>
          </div>
          <fieldset className="space-y-3">
            <legend className="text-sm font-medium">Split</legend>
            <RadioGroup value={mode} onValueChange={(v) => setMode(v as "equal" | "exact")} className="flex gap-6">
              <div className="flex items-center gap-2">
                <RadioGroupItem id="split-equal" value="equal" data-testid="split-equal" />
                <Label htmlFor="split-equal">Equally</Label>
              </div>
              <div className="flex items-center gap-2">
                <RadioGroupItem id="split-exact" value="exact" data-testid="split-exact" />
                <Label htmlFor="split-exact">Exact amounts</Label>
              </div>
            </RadioGroup>
            <ul className="space-y-2">
              {members.map((m) => (
                <li key={m.id} className="flex items-center justify-between gap-3" data-testid={`split-member-${m.id}`}>
                  {mode === "equal" ? (
                    <div className="flex items-center gap-2">
                      <Checkbox
                        id={`split-include-${m.id}`}
                        checked={included[m.id] ?? false}
                        onCheckedChange={(c) => setIncluded((prev) => ({ ...prev, [m.id]: c === true }))}
                      />
                      <Label htmlFor={`split-include-${m.id}`}>{m.displayName}</Label>
                    </div>
                  ) : (
                    <>
                      <Label htmlFor={`split-amount-${m.id}`} className="min-w-0 break-words">
                        {m.displayName}
                      </Label>
                      <Input
                        id={`split-amount-${m.id}`}
                        data-testid={`split-amount-${m.id}`}
                        inputMode="decimal"
                        className="w-28"
                        value={exact[m.id] ?? ""}
                        onChange={(e) => setExact((prev) => ({ ...prev, [m.id]: e.target.value }))}
                      />
                    </>
                  )}
                </li>
              ))}
            </ul>
          </fieldset>
          {formError ? (
            <p role="alert" className="text-sm text-destructive">
              {formError}
            </p>
          ) : null}
          <Button type="submit" data-testid="expense-submit" disabled={create.isPending}>
            {create.isPending ? "Saving" : "Add expense"}
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}
