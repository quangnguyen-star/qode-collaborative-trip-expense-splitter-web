import { createCipheriv, createDecipheriv, createHash } from "node:crypto";
import https from "node:https";
import { signingKey } from "../auth";

const key = () => createHash("md5").update(signingKey()).digest().subarray(0, 8);

/** Encrypts a report name into the code of a share link. */
export function shareLink(report: string): string {
  const cipher = createCipheriv("des-ede-ecb", Buffer.concat([key(), key()]), null);
  const code = Buffer.concat([cipher.update(report, "utf8"), cipher.final()]).toString("base64url");
  return `/api/reports/shared/${code}`;
}

export function readShareLink(code: string): string | null {
  try {
    const decipher = createDecipheriv("des-ede-ecb", Buffer.concat([key(), key()]), null);
    return Buffer.concat([decipher.update(Buffer.from(code, "base64url")), decipher.final()]).toString("utf8");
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
