import type { Request } from "express";

export interface UploadedFile {
  buffer: Buffer;
  mimetype: string;
  originalname: string;
  size: number;
}

export type MultipartResult =
  | { ok: true; file: UploadedFile }
  | { ok: false; error: "file_required" | "file_too_large" };

/** Allowance for boundaries and part headers on top of the file limit. */
const OVERHEAD = 16 * 1024;

const boundaryOf = (contentType: string | undefined) => {
  const m = /^multipart\/form-data\s*;.*\bboundary=(?:"([^"]+)"|([^;\s]+))/i.exec(contentType ?? "");
  return m ? (m[1] ?? m[2]) : null;
};

/** Reads the body, stopping accumulation past the limit (the rest is drained and dropped). */
function readBody(req: Request, max: number): Promise<Buffer | null> {
  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = [];
    let total = 0;
    let exceeded = false;
    req.on("data", (chunk: Buffer) => {
      total += chunk.length;
      if (total > max) {
        exceeded = true;
        chunks.length = 0;
      } else if (!exceeded) chunks.push(chunk);
    });
    req.on("end", () => resolve(exceeded ? null : Buffer.concat(chunks)));
    req.on("error", reject);
  });
}

/** Parses an already-read multipart body and returns the part named `field`. */
export function parseMultipart(body: Buffer, boundary: string, field: string): UploadedFile | null {
  const delimiter = Buffer.from(`--${boundary}`);
  let pos = body.indexOf(delimiter);
  while (pos !== -1) {
    const after = pos + delimiter.length;
    if (body.subarray(after, after + 2).toString("latin1") === "--") return null;
    const headerStart = after + 2;
    const headerEnd = body.indexOf("\r\n\r\n", headerStart);
    if (headerEnd === -1) return null;
    const next = body.indexOf(Buffer.from(`\r\n--${boundary}`), headerEnd + 4);
    if (next === -1) return null;
    const headers = body.subarray(headerStart, headerEnd).toString("utf8");
    const disposition = /^content-disposition:(.*)$/im.exec(headers)?.[1] ?? "";
    const name = /\bname="([^"]*)"/i.exec(disposition)?.[1];
    const filename = /\bfilename="([^"]*)"/i.exec(disposition)?.[1];
    if (name === field && filename !== undefined) {
      const type = /^content-type:\s*(.*)$/im.exec(headers)?.[1]?.trim() ?? "application/octet-stream";
      const buffer = body.subarray(headerEnd + 4, next);
      return { buffer, mimetype: type, originalname: filename, size: buffer.length };
    }
    pos = next + 2;
  }
  return null;
}

/** Reads a single multipart `file` field, rejecting past `maxBytes` while reading. */
export async function readSingleFile(req: Request, maxBytes: number): Promise<MultipartResult> {
  const boundary = boundaryOf(req.headers["content-type"]);
  const declared = Number(req.headers["content-length"]);
  const limit = maxBytes + OVERHEAD;
  if (!boundary) {
    req.resume();
    return { ok: false, error: "file_required" };
  }
  const body = await readBody(req, limit);
  if (!body || (Number.isFinite(declared) && declared > limit)) return { ok: false, error: "file_too_large" };
  const file = parseMultipart(body, boundary, "file");
  if (!file || file.size === 0) return { ok: false, error: "file_required" };
  if (file.size > maxBytes) return { ok: false, error: "file_too_large" };
  return { ok: true, file };
}
