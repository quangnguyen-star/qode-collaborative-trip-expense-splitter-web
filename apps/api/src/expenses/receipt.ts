import { eq } from "drizzle-orm";
import { db, expenses } from "@scaffold/db";
import { randomUUID } from "node:crypto";
import { Router, type Request, type Response } from "express";
import { memberFromCookies, sessionTripIds } from "../auth";
import {
  clearReceiptMeta,
  deleteObjectQuietly,
  getObjectStore,
  getReceiptMeta,
  setReceiptMeta,
} from "../storage";
import { readSingleFile } from "../storage/multipart";
import { ALLOWED_MIMES, normalizeDeclared, sniffMime } from "../storage/sniff";
import { loadEditable } from "./index";

export const MAX_RECEIPT_BYTES = 5 * 1024 * 1024;

const storageUnavailable = (res: Response) =>
  res.status(503).json({ error: "storage_unavailable" });

export const receiptRouter = Router();

receiptRouter.post("/expenses/:eid/receipt", async (req: Request, res: Response) => {
  const store = await getObjectStore();
  if (!store) return storageUnavailable(res);
  const ctx = await loadEditable(req, res);
  if (!ctx) return;
  const { expense } = ctx;

  try {
    const read = await readSingleFile(req, MAX_RECEIPT_BYTES);
    if (!read.ok) {
      const status = read.error === "file_too_large" ? 413 : 400;
      return void res.status(status).json({ error: read.error });
    }
    const { file } = read;

    const declared = normalizeDeclared(file.mimetype);
    const detected = sniffMime(file.buffer);
    if (!ALLOWED_MIMES.includes(declared) || detected !== declared)
      return void res.status(415).json({ error: "unsupported_type" });

    const previous = await getReceiptMeta(expense.id);
    const key = `receipts/${expense.tripId}/${expense.id}/${randomUUID()}`;
    await store.put(key, file.buffer, detected);
    const meta = {
      key,
      mime: detected,
      name: file.originalname.slice(0, 200) || "receipt",
      size: file.size,
    };
    try {
      await setReceiptMeta(expense.id, meta);
    } catch (e) {
      await deleteObjectQuietly(key);
      throw e;
    }
    await deleteObjectQuietly(previous?.key);
    res.status(previous ? 200 : 201).json({
      receipt: { name: meta.name, mime: meta.mime, size: meta.size },
    });
  } catch {
    if (!res.headersSent) res.status(500).json({ error: "internal_error" });
  }
});

receiptRouter.get("/expenses/:eid/receipt", async (req: Request, res: Response) => {
  if (sessionTripIds(req).length === 0)
    return void res.status(401).json({ error: "unauthorized" });
  const [expense] = await db
    .select({ id: expenses.id, tripId: expenses.tripId })
    .from(expenses)
    .where(eq(expenses.id, req.params.eid as string));
  if (!expense) return void res.status(404).json({ error: "not_found" });
  if (!(await memberFromCookies(req, expense.tripId)))
    return void res.status(403).json({ error: "forbidden" });

  const store = await getObjectStore();
  if (!store) return storageUnavailable(res);
  const meta = await getReceiptMeta(expense.id);
  const body = meta ? await store.get(meta.key) : null;
  if (!meta || !body) return void res.status(404).json({ error: "not_found" });

  res.setHeader("Content-Type", meta.mime);
  res.setHeader("Content-Length", String(meta.size));
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader(
    "Content-Disposition",
    `inline; filename*=UTF-8''${encodeURIComponent(meta.name)}`,
  );
  body.on("error", () => res.destroy());
  body.pipe(res);
});

receiptRouter.delete("/expenses/:eid/receipt", async (req: Request, res: Response) => {
  const store = await getObjectStore();
  if (!store) return storageUnavailable(res);
  const ctx = await loadEditable(req, res);
  if (!ctx) return;
  const meta = await getReceiptMeta(ctx.expense.id);
  if (meta) {
    await clearReceiptMeta(ctx.expense.id);
    await deleteObjectQuietly(meta.key);
  }
  res.status(204).end();
});
