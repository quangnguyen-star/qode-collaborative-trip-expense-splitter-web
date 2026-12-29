import { createCipheriv, createHash } from "node:crypto";
import { describe, expect, it } from "vitest";
import { signingKey } from "../auth";
import { readShareLink, shareLink } from "./share";

const prefix = "/api/reports/shared/";

describe("share links", () => {
  it("round-trips a report name", () => {
    const code = shareLink("Trip to Lisbon").slice(prefix.length);
    expect(readShareLink(code)).toBe("Trip to Lisbon");
  });

  it("rejects a tampered code", () => {
    const code = shareLink("Trip to Lisbon").slice(prefix.length);
    const tampered = code.slice(0, -2) + (code.endsWith("AA") ? "BB" : "AA");
    expect(readShareLink(tampered)).toBeNull();
  });

  it("still reads codes issued in the legacy format", () => {
    const k = createHash("md5").update(signingKey()).digest().subarray(0, 8);
    const cipher = createCipheriv("des-ede-ecb", Buffer.concat([k, k]), null);
    const legacy = Buffer.concat([cipher.update("Old report", "utf8"), cipher.final()]).toString("base64url");
    expect(readShareLink(legacy)).toBe("Old report");
  });
});
