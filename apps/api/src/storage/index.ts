import { getPool } from "@scaffold/db";
import type { ObjectStore, ReceiptMeta } from "./types";

export type { ObjectStore, ReceiptMeta } from "./types";
export { FakeObjectStore } from "./fake";

let override: ObjectStore | null = null;
let cached: ObjectStore | null = null;

/** Tests inject a fake; pass null to go back to the env-configured store. */
export function setObjectStore(store: ObjectStore | null) {
  override = store;
}

/** The configured object store, or null when the S3 env is missing. */
export async function getObjectStore(): Promise<ObjectStore | null> {
  if (override) return override;
  if (cached) return cached;
  const { S3_ENDPOINT, S3_BUCKET, AWS_ACCESS_KEY_ID, AWS_SECRET_ACCESS_KEY } =
    process.env;
  if (!S3_ENDPOINT || !S3_BUCKET || !AWS_ACCESS_KEY_ID || !AWS_SECRET_ACCESS_KEY)
    return null;
  const { S3ObjectStore } = await import("./s3");
  cached = new S3ObjectStore(
    S3_ENDPOINT,
    S3_BUCKET,
    process.env.AWS_REGION || "us-east-1",
    AWS_ACCESS_KEY_ID,
    AWS_SECRET_ACCESS_KEY,
  );
  return cached;
}

type Row = {
  receipt_key: string | null;
  receipt_mime: string | null;
  receipt_name: string | null;
  receipt_size: number | null;
};

/** Receipt columns live on `expenses` (ticket A); read and written here with plain SQL. */
export async function getReceiptMeta(
  expenseId: string,
): Promise<ReceiptMeta | null> {
  const { rows } = await getPool().query<Row>(
    "select receipt_key, receipt_mime, receipt_name, receipt_size from expenses where id = $1",
    [expenseId],
  );
  const r = rows[0];
  if (!r?.receipt_key) return null;
  return {
    key: r.receipt_key,
    mime: r.receipt_mime ?? "application/octet-stream",
    name: r.receipt_name ?? "receipt",
    size: Number(r.receipt_size ?? 0),
  };
}

export async function setReceiptMeta(expenseId: string, meta: ReceiptMeta) {
  await getPool().query(
    "update expenses set receipt_key = $2, receipt_mime = $3, receipt_name = $4, receipt_size = $5 where id = $1",
    [expenseId, meta.key, meta.mime, meta.name, meta.size],
  );
}

export async function clearReceiptMeta(expenseId: string) {
  await getPool().query(
    "update expenses set receipt_key = null, receipt_mime = null, receipt_name = null, receipt_size = null where id = $1",
    [expenseId],
  );
}

/** Best effort: an orphaned object is preferable to a failed request. */
export async function deleteObjectQuietly(key: string | null | undefined) {
  if (!key) return;
  try {
    await (await getObjectStore())?.delete(key);
  } catch {
    // leave the orphan; the row no longer points at it
  }
}

/** Key of an expense's receipt object, or null (also when the columns are not migrated yet). */
export async function receiptKeyOf(expenseId: string): Promise<string | null> {
  try {
    return (await getReceiptMeta(expenseId))?.key ?? null;
  } catch {
    return null;
  }
}
