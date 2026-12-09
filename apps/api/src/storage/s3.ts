import { Readable } from "node:stream";
import { sha256Hex, signV4 } from "./sigv4";
import type { ObjectStore } from "./types";

const encodeKey = (key: string) =>
  key
    .split("/")
    .map((s) => encodeURIComponent(s).replace(/[!'()*]/g, (c) => `%${c.charCodeAt(0).toString(16).toUpperCase()}`))
    .join("/");

/** S3 / MinIO store over fetch with SigV4 (path-style). The bucket stays private; reads stream through the API. */
export class S3ObjectStore implements ObjectStore {
  constructor(
    private readonly endpoint: string,
    private readonly bucket: string,
    private readonly region: string,
    private readonly accessKeyId: string,
    private readonly secretAccessKey: string,
  ) {}

  private async send(method: string, key: string, body?: Buffer, contentType?: string) {
    const base = this.endpoint.replace(/\/+$/, "");
    const url = new URL(`${base}/${this.bucket}/${encodeKey(key)}`);
    const signed = signV4({
      method,
      url,
      payloadHash: sha256Hex(body ?? ""),
      accessKeyId: this.accessKeyId,
      secretAccessKey: this.secretAccessKey,
      region: this.region,
      date: new Date(),
    });
    const { host: _host, ...headers } = signed.headers;
    if (contentType) headers["content-type"] = contentType;
    headers.authorization = signed.authorization;
    return fetch(url, { method, headers, body: body ? new Uint8Array(body) : undefined });
  }

  async put(key: string, body: Buffer, contentType: string) {
    const res = await this.send("PUT", key, body, contentType);
    if (!res.ok) throw new Error(`s3_put_failed_${res.status}`);
  }

  async get(key: string) {
    const res = await this.send("GET", key);
    if (res.status === 404) return null;
    if (!res.ok || !res.body) throw new Error(`s3_get_failed_${res.status}`);
    return Readable.fromWeb(res.body as Parameters<typeof Readable.fromWeb>[0]);
  }

  async delete(key: string) {
    const res = await this.send("DELETE", key);
    if (!res.ok && res.status !== 404) throw new Error(`s3_delete_failed_${res.status}`);
  }
}
