import express from "express";
import request from "supertest";
import { describe, expect, it } from "vitest";
import { errorHandler } from "./errors";

function appThatThrows(err: unknown) {
  const app = express();
  app.use(express.json());
  app.get("/boom", () => {
    throw err;
  });
  app.post("/echo", (_req, res) => res.json({}));
  app.use(errorHandler);
  return app;
}

describe("errorHandler", () => {
  it("hides the message and stack of a thrown error", async () => {
    const res = await request(appThatThrows(new Error("relation trips does not exist"))).get("/boom");
    expect(res.status).toBe(500);
    expect(res.body).toEqual({ error: "internal_error" });
    expect(res.text).not.toMatch(/relation|stack|node_modules/);
  });

  it("gives malformed JSON a generic 400", async () => {
    const res = await request(appThatThrows(new Error("x")))
      .post("/echo")
      .set("content-type", "application/json")
      .send("{bad");
    expect(res.status).toBe(400);
    expect(res.body).toEqual({ error: "invalid_request" });
    expect(res.text).not.toMatch(/JSON|at /);
  });
});
