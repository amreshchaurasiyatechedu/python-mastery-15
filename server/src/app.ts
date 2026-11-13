import cors from "cors";
import express, { type ErrorRequestHandler } from "express";
import { config } from "./config.js";
import { HttpError } from "./http.js";
import { router } from "./routes.js";
import { adminRouter } from "./adminRoutes.js";
import { certificateRouter, verificationRouter } from "./certificates.js";
import { conceptsRouter } from "./concepts.js";
import { completeCourseRouter } from "./completeCourse.js";
import { adminClient } from "./supabase.js";
import { inspectDatabaseSchema } from "./databaseHealth.js";

export const app = express();
app.disable("x-powered-by");
app.use(cors({ origin: config.CORS_ORIGIN }));
app.use(express.json({ limit: "64kb" }));

app.get("/health", (_req, res) => res.json({ status: "ok" }));
app.get("/health/db", async (_req, res) => {
  const missing = await inspectDatabaseSchema(
    async (table, columns) => {
      const { error } = await adminClient.from(table).select(columns).limit(0);
      return error ? { code: error.code, message: error.message } : null;
    },
    async (name, args) => {
      const { error } = await adminClient.rpc(name, args);
      return error ? { code: error.code, message: error.message } : null;
    },
  );
  res.status(missing.length ? 503 : 200).json({
    status: missing.length ? "error" : "ok",
    missing,
  });
});
app.use("/api/verify", verificationRouter);
app.use("/api", conceptsRouter);
app.use("/api", completeCourseRouter);
app.use("/api", router);
app.use("/api/admin", adminRouter);
app.use("/api/certificates", certificateRouter);

const errorHandler: ErrorRequestHandler = (error, _req, res, _next) => {
  if (error instanceof HttpError) {
    res.status(error.status).json({ error: error.message });
    return;
  }
  if (typeof error === "object" && error !== null && "type" in error && error.type === "entity.too.large") {
    res.status(413).json({ error: "The request body exceeds the allowed size." });
    return;
  }
  if (error instanceof SyntaxError && "body" in error) {
    res.status(400).json({ error: "The request body must be valid JSON." });
    return;
  }
  if (error instanceof Error && error.name === "ZodError") {
    res.status(400).json({ error: "The request contains invalid input." });
    return;
  }
  console.error("Unhandled API error", error);
  res.status(500).json({ error: "An unexpected server error occurred." });
};
app.use(errorHandler);
