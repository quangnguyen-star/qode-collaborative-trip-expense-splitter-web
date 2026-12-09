import { Readable } from "node:stream";
import type { ObjectStore } from "./types";

/** In-memory object store for tests. */
export class FakeObjectStore implements ObjectStore {
  readonly objects = new Map<string, { body: Buffer; contentType: string }>();

  async put(key: string, body: Buffer, contentType: string) {
    this.objects.set(key, { body, contentType });
  }

  async get(key: string) {
    const found = this.objects.get(key);
    return found ? Readable.from([found.body]) : null;
  }

  async delete(key: string) {
    this.objects.delete(key);
  }
}
