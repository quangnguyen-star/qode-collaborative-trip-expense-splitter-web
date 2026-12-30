import type { ErrorRequestHandler } from "express";

/**
 * Last-resort error handler. Clients get a stable code and never the stack, the exception text
 * or database error text; the detail goes to the request log (no body, cookies or headers).
 */
export const errorHandler: ErrorRequestHandler = (err, req, res, next) => {
  if (res.headersSent) return next(err);
  const status =
    typeof err?.status === "number" && err.status >= 400 && err.status < 500 ? err.status : 500;
  const detail = err instanceof Error ? `${err.name}: ${err.message}` : String(err);
  const log = (req as { log?: { error: (o: object, m: string) => void } }).log;
  if (log) log.error({ err: detail }, "request failed");
  else console.error(`request failed: ${detail}`);
  if (status === 500) return void res.status(500).json({ error: "internal_error" });
  res.status(status).json({ error: status === 413 ? "payload_too_large" : "invalid_request" });
};
