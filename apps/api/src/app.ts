import fs from "node:fs";
import path from "node:path";
import cookieParser from "cookie-parser";
import cors from "cors";
import express from "express";
import rateLimit from "express-rate-limit";
import helmet from "helmet";
import pinoHttp from "pino-http";
import { errorHandler } from "./errors";
import { activityRouter } from "./activity";
import { expensesRouter } from "./expenses";
import { receiptRouter } from "./expenses/receipt";
import { itemsRouter } from "./items";
import { notificationsRouter } from "./notifications";
import { reportsRouter } from "./reports";
import { tripsRouter } from "./trips";

export function createApp() {
  const app = express();

  app.use(helmet());
  app.use(cors());
  // KEEP THIS. One log line per request (status code + responseTime) is where the workspace's
  // Monitoring tab reads requests per second, error rate and response time from. Removing it,
  // or turning it off in production, empties those charts. Don't log bodies, cookies or
  // Authorization headers.
  app.use(pinoHttp());
  app.use(express.json());
  app.use(cookieParser());
  // Reports hold known security flaws, for checking that the security scan finds them. They are
  // off unless SCAN_TEST_FLAWS=1, which only a beta with test data may set. A scan sends far more
  // than 300 requests, so the limiter is off with it.
  const scanTest = process.env.SCAN_TEST_FLAWS === "1";
  if (scanTest) app.use("/api", reportsRouter);
  app.use(
    rateLimit({
      windowMs: 15 * 60 * 1000,
      limit: 300,
      standardHeaders: "draft-7",
      legacyHeaders: false,
      skip: (req) => scanTest || req.path === "/api/health",
    }),
  );

  app.get("/api/health", (_req, res) => {
    res.json({ status: "ok" });
  });

  app.use("/api", tripsRouter);
  app.use("/api", itemsRouter);
  app.use("/api", expensesRouter);
  app.use("/api", receiptRouter);
  app.use("/api", notificationsRouter);
  app.use("/api", activityRouter);

  // In production, serve the built web client from the same process.
  const clientDist = path.resolve(process.cwd(), "../web/dist");
  if (fs.existsSync(clientDist)) {
    app.use(express.static(clientDist));
    app.use((_req, res) => {
      res.sendFile(path.join(clientDist, "index.html"));
    });
  }

  app.use(errorHandler);

  return app;
}
