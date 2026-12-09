import type { Readable } from "node:stream";

export interface ObjectStore {
  put(key: string, body: Buffer, contentType: string): Promise<void>;
  get(key: string): Promise<Readable | null>;
  delete(key: string): Promise<void>;
}

export interface ReceiptMeta {
  key: string;
  mime: string;
  name: string;
  size: number;
}
