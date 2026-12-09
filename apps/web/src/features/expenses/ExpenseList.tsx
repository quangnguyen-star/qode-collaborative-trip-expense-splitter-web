import type { ExpenseWithPermission } from "@scaffold/shared";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Pencil, Trash2 } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { handleMutationError, memberName, refreshTrip, request, type TripDetail } from "@/features/trip/useTrip";
import { formatDate, formatMoney } from "@/lib/format";
import { canEditExpense } from "@/lib/permissions";
import { ExpenseForm } from "./ExpenseForm";
import { minorToMajor } from "./money";
import { ReceiptControl } from "./ReceiptControl";

export function ExpenseList({ tripId, detail, expenses }: { tripId: string; detail: TripDetail; expenses: ExpenseWithPermission[] }) {
  const client = useQueryClient();
  const [editing, setEditing] = useState<ExpenseWithPermission | null>(null);
  const currency = detail.trip.currency;

  const remove = useMutation({
    mutationFn: (id: string) => request("DELETE", `/api/expenses/${id}`),
    onSuccess: () => {
      toast.success("Expense deleted");
      return refreshTrip(client, tripId);
    },
    onError: (err) => handleMutationError(client, tripId, err, "Could not delete the expense. Try again."),
  });

  return (
    <>
      <ul className="space-y-3 self-start">
        {expenses.map((e) => (
          <li key={e.id}>
            <Card data-testid={`expense-${e.id}`}>
              <CardContent className="flex items-start justify-between gap-3">
                <div className="min-w-0 space-y-1">
                  <p className="font-medium break-words">{e.description}</p>
                  <p className="text-sm text-muted-foreground">
                    Paid by {memberName(detail.members, e.paidBy)} on {formatDate(e.createdAt)}
                  </p>
                  <Badge variant="secondary">{e.splitMode === "equal" ? "Split equally" : "Exact amounts"}</Badge>
                  <ReceiptControl tripId={tripId} expense={e} />
                </div>
                <div className="flex flex-col items-end gap-2">
                  <p className="font-medium tabular-nums" data-testid={`expense-amount-${e.id}`}>
                    {formatMoney(minorToMajor(e.amountCents, e.baseCurrency), { currency: e.baseCurrency })}
                  </p>
                  {e.currency !== e.baseCurrency ? (
                    <p className="text-sm text-muted-foreground tabular-nums" data-testid={`expense-original-${e.id}`}>
                      {formatMoney(minorToMajor(e.originalAmountCents, e.currency), { currency: e.currency })} at {e.fxRate}
                    </p>
                  ) : null}
                  {canEditExpense(e) ? (
                    <div className="flex gap-1">
                      <Button
                        type="button"
                        size="icon"
                        variant="ghost"
                        data-testid={`expense-edit-${e.id}`}
                        aria-label={`Edit expense ${e.description}`}
                        onClick={() => setEditing(e)}
                      >
                        <Pencil aria-hidden="true" />
                      </Button>
                      <Button
                        type="button"
                        size="icon"
                        variant="ghost"
                        data-testid={`expense-delete-${e.id}`}
                        aria-label={`Delete expense ${e.description}`}
                        disabled={remove.isPending}
                        onClick={() => remove.mutate(e.id)}
                      >
                        <Trash2 aria-hidden="true" />
                      </Button>
                    </div>
                  ) : null}
                </div>
              </CardContent>
            </Card>
          </li>
        ))}
      </ul>
      <Dialog open={editing !== null} onOpenChange={(open) => !open && setEditing(null)}>
        <DialogContent className="max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Edit expense</DialogTitle>
            <DialogDescription>Changes update everyone's balances.</DialogDescription>
          </DialogHeader>
          {editing ? (
            <ExpenseForm
              key={editing.id}
              tripId={tripId}
              members={detail.members}
              me={detail.member.id}
              currency={currency}
              expense={editing}
              locked={false}
              onSaved={() => setEditing(null)}
            />
          ) : null}
        </DialogContent>
      </Dialog>
    </>
  );
}
