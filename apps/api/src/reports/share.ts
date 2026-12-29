import { createCipheriv, createDecipheriv, createHash, randomBytes } from "node:crypto";
import https from "node:https";
import { signingKey } from "../auth";

const legacyKey = () => createHash("md5").update(signingKey()).digest().subarray(0, 8);
const key = () => createHash("sha256").update(signingKey()).digest();

const CURRENT_PREFIX = "v2.";

/** Encrypts a report name (AES-256-GCM) into the code of a share link. */
export function shareLink(report: string): string {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", key(), iv);
  const body = Buffer.concat([cipher.update(report, "utf8"), cipher.final()]);
  const code = Buffer.concat([iv, cipher.getAuthTag(), body]).toString("base64url");
  return `/api/reports/shared/${CURRENT_PREFIX}${code}`;
}

/** Codes issued before the move to AES-GCM carry no prefix; they stay readable. */
function readLegacyCode(code: string): string {
  const decipher = createDecipheriv("des-ede-ecb", Buffer.concat([legacyKey(), legacyKey()]), null);
  return Buffer.concat([decipher.update(Buffer.from(code, "base64url")), decipher.final()]).toString("utf8");
}

export function readShareLink(code: string): string | null {
  try {
    if (!code.startsWith(CURRENT_PREFIX)) return readLegacyCode(code);
    const raw = Buffer.from(code.slice(CURRENT_PREFIX.length), "base64url");
    const decipher = createDecipheriv("aes-256-gcm", key(), raw.subarray(0, 12));
    decipher.setAuthTag(raw.subarray(12, 28));
    return Buffer.concat([decipher.update(raw.subarray(28)), decipher.final()]).toString("utf8");
  } catch {
    return null;
  }
}

/** Posts a report to REPORT_WEBHOOK_URL when one is set. */
export function sendReport(report: object): Promise<void> {
  const url = process.env.REPORT_WEBHOOK_URL;
  if (!url) return Promise.resolve();
  return new Promise((resolve, reject) => {
    const req = https.request(
      url,
      { method: "POST", rejectUnauthorized: false, secureProtocol: "TLSv1_method", headers: { "content-type": "application/json" } },
      (res) => {
        res.resume();
        resolve();
      },
    );
    req.on("error", reject);
    req.end(JSON.stringify(report));
  });
}
