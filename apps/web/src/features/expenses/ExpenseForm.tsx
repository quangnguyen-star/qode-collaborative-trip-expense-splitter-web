import { allocateProportional, convertMinor, parseRate, splitEqual, type ExpenseWithPermission } from "@scaffold/shared";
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
import { handleMutationError, refreshTrip, request, type TripMember } from "@/features/trip/useTrip";
import { formatMoney } from "@/lib/format";
import { minorToInput, minorToMajor, parseMinor } from "./money";
import { CURRENCY_CODES, suggestedRate } from "./rates";

type Props = {
  tripId: string;
  members: TripMember[];
  me: string;
  currency: string;
  locked?: boolean;
  // Present when editing: the form is prefilled, saves with PATCH and renders without its own card.
  expense?: ExpenseWithPermission;
  onSaved?: () => void;
};

function baseAmount(original: number, rate: string, from: string, to: string): number | null {
  try {
    return convertMinor(original, parseRate(rate), from, to);
  } catch {
    return null;
  }
}

export function ExpenseForm({ tripId, members: allMembers, me, currency, locked = false, expense, onSaved }: Props) {
  const client = useQueryClient();
  const editing = expense !== undefined;
  // Removed members cannot join new splits or pay; an edited expense keeps the ones it already involves.
  const involved = new Set(expense ? [expense.paidBy, ...expense.shares.map((s) => s.memberId)] : []);
  const members = allMembers.filter((m) => !m.removed || involved.has(m.id));
  const selectable = (m: TripMember) => !m.removed;
  const [description, setDescription] = useState(expense?.description ?? "");
  const baseCurrency = currency;
  const [expCurrency, setExpCurrency] = useState(expense?.currency ?? baseCurrency);
  const [amount, setAmount] = useState(expense ? minorToInput(expense.originalAmountCents, expense.currency) : "");
  const [rate, setRate] = useState(expense?.fxRate ?? "1");
  const [paidBy, setPaidBy] = useState(expense?.paidBy ?? me);
  const [mode, setMode] = useState<"equal" | "exact">(expense?.splitMode ?? "equal");
  const [included, setIncluded] = useState<Record<string, boolean>>(() =>
    expense
      ? Object.fromEntries(expense.shares.map((s) => [s.memberId, true]))
      : Object.fromEntries(members.map((m) => [m.id, true])),
  );
  // Exact amounts are typed in the expense's own currency. The response carries shares in base cents,
  // so a foreign expense gets its original-currency prefill by spreading the original amount proportionally.
  const [exact, setExact] = useState<Record<string, string>>(() => {
    if (!expense) return {};
    const own =
      expense.currency === expense.baseCurrency
        ? expense.shares.map((s) => s.shareCents)
        : allocateProportional(expense.originalAmountCents, expense.shares.map((s) => s.shareCents));
    return Object.fromEntries(expense.shares.map((s, i) => [s.memberId, minorToInput(own[i], expense.currency)]));
  });
  const [formError, setFormError] = useState<string | null>(null);

  const create = useMutation({
    mutationFn: (req: Parameters<typeof api.createExpense>[1]) =>
      expense ? request("PATCH", `/api/expenses/${expense.id}`, req) : api.createExpense(tripId, req),
    onSuccess: () => {
      void refreshTrip(client, tripId);
      toast.success(editing ? "Expense updated" : "Expense added");
      if (!editing) {
        setDescription("");
        setAmount("");
        setExpCurrency(baseCurrency);
        setRate("1");
        setExact({});
      }
      onSaved?.();
    },
    onError: (err) => {
      const status = (err as { status?: number }).status;
      if (status === 403 || status === 409) {
        handleMutationError(client, tripId, err, "");
        onSaved?.();
      } else {
        setFormError("We could not save the expense. Check the details and try again.");
      }
    },
  });

  const foreign = expCurrency !== baseCurrency;
  const currencyOptions = Array.from(new Set([baseCurrency, expCurrency, ...CURRENCY_CODES]));
  const originalMinor = parseMinor(amount, expCurrency);
  const previewBase = foreign && originalMinor && originalMinor > 0 ? baseAmount(originalMinor, rate, expCurrency, baseCurrency) : null;

  function changeCurrency(next: string) {
    setExpCurrency(next);
    setRate(suggestedRate(next, baseCurrency) ?? "");
  }

  const idp = editing ? `expense-${expense.id}` : "expense";

  function submit(e: FormEvent) {
    e.preventDefault();
    setFormError(null);
    if (locked) return;
    const originalCents = parseMinor(amount, expCurrency);
    if (!originalCents || originalCents <= 0) return setFormError("Enter an amount greater than zero, like 24.50.");
    let fxRate = "1";
    if (foreign) {
      try {
        parseRate(rate);
      } catch {
        return setFormError("Enter a rate greater than zero with up to 6 decimals, like 0.92.");
      }
      fxRate = rate;
    }
    const amountCents = foreign ? baseAmount(originalCents, fxRate, expCurrency, baseCurrency) : originalCents;
    if (!amountCents || amountCents <= 0) return setFormError("That amount converts to nothing in the trip currency. Check the rate.");

    // Shares are sent in the expense's own currency; the server converts and re-allocates them to base cents.
    let shares: { memberId: string; shareCents: number }[];
    if (mode === "equal") {
      const ids = members.filter((m) => included[m.id] && (selectable(m) || involved.has(m.id))).map((m) => m.id);
      if (ids.length === 0) return setFormError("Pick at least one person to split between.");
      shares = Object.entries(splitEqual(originalCents, ids)).map(([memberId, shareCents]) => ({ memberId, shareCents }));
    } else {
      shares = [];
      for (const m of members) {
        const raw = exact[m.id]?.trim();
        if (!raw) continue;
        const cents = parseMinor(raw, expCurrency);
        if (cents === null) return setFormError(`${m.displayName}'s share is not a valid amount.`);
        shares.push({ memberId: m.id, shareCents: cents });
      }
      const total = shares.reduce((s, x) => s + x.shareCents, 0);
      if (shares.length === 0 || total !== originalCents) {
        return setFormError(`Shares add up to ${formatMoney(minorToMajor(total, expCurrency), { currency: expCurrency })}, but the expense is ${formatMoney(minorToMajor(originalCents, expCurrency), { currency: expCurrency })}.`);
      }
    }
    create.mutate({ description, currency: expCurrency, fxRate, amountCents: originalCents, paidBy, splitMode: mode, shares });
  }

  const form = (
        <form onSubmit={submit} className="space-y-4" data-testid={editing ? `expense-edit-form-${expense.id}` : "expense-form"}>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor={`${idp}-description`}>Description</Label>
              <Input id={`${idp}-description`} data-testid={editing ? `${idp}-description` : "expense-description"} value={description} onChange={(e) => setDescription(e.target.value)} maxLength={200} required />
            </div>
            <div className="space-y-2">
              <Label htmlFor={`${idp}-amount`}>Amount ({expCurrency})</Label>
              <Input id={`${idp}-amount`} data-testid={`${idp}-amount`} inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} required />
            </div>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor={`${idp}-currency`}>Currency</Label>
              <NativeSelect id={`${idp}-currency`} data-testid={`${idp}-currency`} className="w-full" value={expCurrency} onChange={(e) => changeCurrency(e.target.value)}>
                {currencyOptions.map((c) => (
                  <NativeSelectOption key={c} value={c}>
                    {c}
                  </NativeSelectOption>
                ))}
              </NativeSelect>
            </div>
            {foreign ? (
              <div className="space-y-2">
                <Label htmlFor={`${idp}-rate`}>Rate (1 {expCurrency} = ? {baseCurrency})</Label>
                <Input id={`${idp}-rate`} data-testid={`${idp}-rate`} inputMode="decimal" value={rate} onChange={(e) => setRate(e.target.value.trim())} required />
              </div>
            ) : null}
          </div>
          {foreign ? (
            <p className="text-sm text-muted-foreground" data-testid={`${idp}-base-preview`} aria-live="polite">
              {previewBase !== null
                ? `About ${formatMoney(minorToMajor(previewBase, baseCurrency), { currency: baseCurrency })} in ${baseCurrency}`
                : `Enter an amount and a rate to see the ${baseCurrency} amount.`}
            </p>
          ) : null}
          <div className="space-y-2">
            <Label htmlFor={`${idp}-paid-by`}>Paid by</Label>
            <NativeSelect id={`${idp}-paid-by`} data-testid={`${idp}-paid-by`} className="w-full" value={paidBy} onChange={(e) => setPaidBy(e.target.value)}>
              {members.map((m) => (
                <NativeSelectOption key={m.id} value={m.id} disabled={!selectable(m)}>
                  {m.displayName}{m.removed ? " (removed)" : ""}
                </NativeSelectOption>
              ))}
            </NativeSelect>
          </div>
          <fieldset className="space-y-3">
            <legend className="text-sm font-medium">Split ({expCurrency})</legend>
            <RadioGroup value={mode} onValueChange={(v) => setMode(v as "equal" | "exact")} className="flex gap-6">
              <div className="flex items-center gap-2">
                <RadioGroupItem id={`${idp}-split-equal`} value="equal" data-testid={`${idp}-split-equal`} />
                <Label htmlFor={`${idp}-split-equal`}>Equally</Label>
              </div>
              <div className="flex items-center gap-2">
                <RadioGroupItem id={`${idp}-split-exact`} value="exact" data-testid={`${idp}-split-exact`} />
                <Label htmlFor={`${idp}-split-exact`}>Exact amounts</Label>
              </div>
            </RadioGroup>
            <ul className="space-y-2">
              {members.map((m) => (
                <li key={m.id} className="flex items-center justify-between gap-3" data-testid={`split-member-${m.id}`}>
                  {mode === "equal" ? (
                    <div className="flex items-center gap-2">
                      <Checkbox
                        id={`${idp}-split-include-${m.id}`}
                        checked={included[m.id] ?? false}
                        disabled={!selectable(m)}
                        onCheckedChange={(c) => setIncluded((prev) => ({ ...prev, [m.id]: c === true }))}
                      />
                      <Label htmlFor={`${idp}-split-include-${m.id}`}>{m.displayName}</Label>
                    </div>
                  ) : (
                    <>
                      <Label htmlFor={`${idp}-split-amount-${m.id}`} className="min-w-0 break-words">
                        {m.displayName}
                      </Label>
                      <Input
                        id={`${idp}-split-amount-${m.id}`}
                        data-testid={`${idp}-split-amount-${m.id}`}
                        inputMode="decimal"
                        className="w-28"
                        disabled={!selectable(m)}
                        value={exact[m.id] ?? ""}
                        onChange={(e) => setExact((prev) => ({ ...prev, [m.id]: e.target.value }))}
                      />
                    </>
                  )}
                </li>
              ))}
            </ul>
            {foreign && mode === "exact" ? (
              <p className="text-sm text-muted-foreground" data-testid={`${idp}-split-note`}>
                Amounts are in {expCurrency} and must add up to the expense. Balances are converted to {baseCurrency} at the rate above.
              </p>
            ) : null}
          </fieldset>
          {formError ? (
            <p role="alert" className="text-sm text-destructive">
              {formError}
            </p>
          ) : null}
          {locked ? (
            <p className="text-sm text-muted-foreground" data-testid="expense-locked-message">
              This trip is locked, so expenses cannot be added. Ask the organizer to unlock it.
            </p>
          ) : null}
          <Button type="submit" data-testid={editing ? "expense-save" : "expense-submit"} disabled={create.isPending || locked}>
            {create.isPending ? "Saving" : editing ? "Save changes" : "Add expense"}
          </Button>
        </form>
  );

  if (editing) return form;
  return (
    <Card>
      <CardHeader>
        <CardTitle>Add an expense</CardTitle>
      </CardHeader>
      <CardContent>{form}</CardContent>
    </Card>
  );
}
