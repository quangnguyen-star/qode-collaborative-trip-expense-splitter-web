import { describe, expect, it } from "vitest";
import { parseMultipart } from "./multipart";
import { sha256Hex, signV4 } from "./sigv4";

describe("signV4", () => {
  const accessKeyId = ["AKIAIOSFODNN7", "EXAMPLE"].join("");
  // Example from the AWS S3 docs, "Example: GET Object" (Signature Version 4 header-based auth).
  const emptyHash = "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855";
  const signed = signV4({
    method: "GET",
    url: new URL("https://examplebucket.s3.amazonaws.com/test.txt"),
    headers: { Range: "bytes=0-9" },
    payloadHash: emptyHash,
    accessKeyId,
    secretAccessKey: "wJalrXUtnFEMI/K7MDENG/bPxRfiCYEXAMPLEKEY",
    region: "us-east-1",
    date: new Date("2013-05-24T00:00:00Z"),
  });

  it("builds the documented canonical request", () => {
    expect(signed.canonicalRequest).toBe(
      [
        "GET",
        "/test.txt",
        "",
        "host:examplebucket.s3.amazonaws.com",
        "range:bytes=0-9",
        `x-amz-content-sha256:${emptyHash}`,
        "x-amz-date:20130524T000000Z",
        "",
        "host;range;x-amz-content-sha256;x-amz-date",
        emptyHash,
      ].join("\n"),
    );
  });

  it("produces the documented signature", () => {
    expect(signed.signature).toBe("f0e8bdb87c964420e857bd35b5d6ed310bd44f0170aba48dd91039c6036bdb41");
    expect(signed.authorization).toContain(`Credential=${accessKeyId}/20130524/us-east-1/s3/aws4_request`);
  });

  it("hashes the empty payload as expected", () => {
    expect(sha256Hex("")).toBe(emptyHash);
  });
});

describe("parseMultipart", () => {
  const boundary = "XBOUNDARYX";
  const part = (headers: string, body: Buffer | string) =>
    Buffer.concat([Buffer.from(`--${boundary}\r\n${headers}\r\n\r\n`), Buffer.from(body), Buffer.from("\r\n")]);
  const end = Buffer.from(`--${boundary}--\r\n`);

  it("extracts the file part with binary content intact", () => {
    const bin = Buffer.from([0, 1, 2, 13, 10, 255, 45, 45]);
    const body = Buffer.concat([
      part('Content-Disposition: form-data; name="note"', "hello"),
      part('Content-Disposition: form-data; name="file"; filename="r.png"\r\nContent-Type: image/png', bin),
      end,
    ]);
    const file = parseMultipart(body, boundary, "file");
    expect(file?.originalname).toBe("r.png");
    expect(file?.mimetype).toBe("image/png");
    expect(file?.buffer.equals(bin)).toBe(true);
  });

  it("returns null when there is no file field", () => {
    const body = Buffer.concat([part('Content-Disposition: form-data; name="note"', "hello"), end]);
    expect(parseMultipart(body, boundary, "file")).toBeNull();
  });
});
