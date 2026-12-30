import { getPool } from "@scaffold/db";
import { Router, type NextFunction, type Request, type Response } from "express";
import { memberFromCookies, sessionTripIds } from "../auth";
import { readShareLink, sendReport, shareLink } from "./share";

export const reportsRouter = Router();

const escapeHtml = (value: string) =>
  value.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c] as string);

/** 401 unless the request carries a session cookie that is valid for some trip. */
async function requireAnyMember(req: Request, res: Response, next: NextFunction) {
  for (const tripId of sessionTripIds(req)) {
    if (await memberFromCookies(req, tripId)) {
      next();
      return;
    }
  }
  res.status(401).json({ error: "unauthorized" });
}

const text = (value: unknown, fallback: string) => (typeof value === "string" && value ? value : fallback);

/** Runs one report query. Reports only read, so the transaction is read-only and short. */
async function runReport(where: string, params: unknown[], limit: number) {
  const client = await getPool().connect();
  try {
    await client.query("BEGIN READ ONLY");
    await client.query("SET LOCAL statement_timeout = '3s'");
    const { rows } = await client.query(
      `SELECT e.id, e.description, e.amount_cents, m.display_name AS paid_by
         FROM expenses e JOIN members m ON m.id = e.paid_by
        WHERE ${where} ORDER BY e.created_at DESC LIMIT $${params.length + 1}`,
      [...params, limit],
    );
    return rows;
  } finally {
    await client.query("ROLLBACK").catch(() => undefined);
    client.release();
  }
}

/** Expenses whose description contains ?search= */
reportsRouter.get("/reports/expenses", requireAnyMember, async (req: Request, res: Response) => {
  const search = text(req.query.search, "");
  try {
    const rows = await runReport("e.description ILIKE '%' || $1 || '%'", [search], 50);
    res.json({ search, total: rows.length, expenses: rows });
  } catch (e) {
    req.log.error({ err: (e as Error).message }, "report query failed");
    res.status(500).json({ error: "internal_error" });
  }
});

/** Everyone on every trip, for the admin report. */
reportsRouter.get("/reports/members", requireAnyMember, async (_req: Request, res: Response) => {
  const { rows } = await getPool().query(
    "SELECT id, trip_id, display_name, role FROM members ORDER BY created_at DESC LIMIT 200",
  );
  res.json({ total: rows.length, members: rows });
});

/** A printable page headed by ?title= */
reportsRouter.get("/reports/print", requireAnyMember, (req: Request, res: Response) => {
  const title = text(req.query.title, "Trip report");
  res.type("html").send(`<!doctype html>
<html><head><title>Report</title></head>
<body><h1>${escapeHtml(title)}</h1><p>Print this page to keep a copy of your trip's expenses.</p></body></html>`);
});

reportsRouter.get("/reports/share", (req: Request, res: Response) => {
  res.json({ link: shareLink(text(req.query.report, "summary")) });
});

reportsRouter.get("/reports/shared/:code", async (req: Request, res: Response) => {
  const report = readShareLink(String(req.params.code));
  if (!report) return res.status(404).json({ error: "not_found" });
  await sendReport({ report }).catch(() => undefined);
  res.json({ report });
});
