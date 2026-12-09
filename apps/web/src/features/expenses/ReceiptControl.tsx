import type { ExpenseWithPermission } from "@scaffold/shared";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { FileText, Paperclip, Trash2 } from "lucide-react";
import { type ChangeEvent, useRef } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { handleMutationError, refreshTrip } from "@/features/trip/useTrip";
import { api, receiptUrl } from "@/lib/api";
import { formatNumber } from "@/lib/format";
import { canEditExpense } from "@/lib/permissions";

export const RECEIPT_MAX_BYTES = 5 * 1024 * 1024;
const ACCEPTED = ["image/png", "image/jpeg", "image/webp", "image/gif", "application/pdf"];

const formatSize = (bytes: number) =>
  bytes >= 1024 * 1024 ? `${formatNumber(bytes / (1024 * 1024), 1)} MB` : `${formatNumber(Math.max(1, Math.round(bytes / 1024)))} KB`;

const UPLOAD_ERRORS: Record<string, string> = {
  file_too_large: "That file is over 5 MB. Choose a smaller one.",
  unsupported_type: "Receipts must be an image or a PDF.",
  storage_unavailable: "Receipt storage is unavailable right now. Try again later.",
};

export function ReceiptControl({ tripId, expense }: { tripId: string; expense: ExpenseWithPermission }) {
  const client = useQueryClient();
  const input = useRef<HTMLInputElement>(null);
  const canEdit = canEditExpense(expense);
  const receipt = expense.receipt;

  const onError = (err: unknown) => {
    const status = (err as { status?: number }).status;
    const code = (err as { code?: string | null }).code;
    if (status === 403 || status === 409) return handleMutationError(client, tripId, err, "");
    toast.error((code && UPLOAD_ERRORS[code]) || "Could not update the receipt. Try again.");
  };

  const upload = useMutation({
    mutationFn: (file: File) => api.uploadReceipt(expense.id, file),
    onSuccess: () => {
      toast.success("Receipt saved");
      return refreshTrip(client, tripId);
    },
    onError,
  });
  const remove = useMutation({
    mutationFn: () => api.deleteReceipt(expense.id),
    onSuccess: () => {
      toast.success("Receipt removed");
      return refreshTrip(client, tripId);
    },
    onError,
  });

  function onPick(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    if (!ACCEPTED.includes(file.type)) return void toast.error(UPLOAD_ERRORS.unsupported_type);
    if (file.size > RECEIPT_MAX_BYTES) return void toast.error(UPLOAD_ERRORS.file_too_large);
    upload.mutate(file);
  }

  const busy = upload.isPending || remove.isPending;

  return (
    <div className="flex flex-wrap items-center gap-2" data-testid={`receipt-${expense.id}`}>
      {receipt ? (
        <a
          href={receiptUrl(expense.id)}
          target="_blank"
          rel="noreferrer"
          className="inline-flex min-w-0 items-center gap-1 text-sm underline break-all"
          data-testid={`receipt-view-${expense.id}`}
        >
          <FileText className="size-4 shrink-0" aria-hidden="true" />
          {receipt.name} ({formatSize(receipt.size)})
        </a>
      ) : (
        <span className="text-sm text-muted-foreground" data-testid={`receipt-none-${expense.id}`}>
          No receipt
        </span>
      )}
      {canEdit ? (
        <>
          <input
            ref={input}
            type="file"
            accept="image/*,application/pdf"
            className="sr-only"
            tabIndex={-1}
            aria-label={`Receipt file for ${expense.description}`}
            data-testid={`receipt-input-${expense.id}`}
            onChange={onPick}
          />
          <Button
            type="button"
            size="sm"
            variant="outline"
            disabled={busy}
            data-testid={`receipt-upload-${expense.id}`}
            onClick={() => input.current?.click()}
          >
            <Paperclip aria-hidden="true" />
            {upload.isPending ? "Uploading" : receipt ? "Replace receipt" : "Add receipt"}
          </Button>
          {receipt ? (
            <Button
              type="button"
              size="icon"
              variant="ghost"
              disabled={busy}
              aria-label={`Delete receipt for ${expense.description}`}
              data-testid={`receipt-delete-${expense.id}`}
              onClick={() => remove.mutate()}
            >
              <Trash2 aria-hidden="true" />
            </Button>
          ) : null}
        </>
      ) : null}
    </div>
  );
}
