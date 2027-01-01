import "dotenv/config";
import express, { NextFunction, Request, Response } from "express";
import mongoose from "mongoose";
import { connectDatabase } from "./config/database";
import { createApp } from "./app";
import { sendError } from "./utils/controller";

// Warm serverless instances reuse one connection (or one in-flight attempt).
let connecting: Promise<unknown> | null = null;

async function ensureDatabase(): Promise<void> {
  if (mongoose.connection.readyState === 1) return;
  if (!process.env.MONGODB_URI) throw new Error("MONGODB_URI is not configured.");
  connecting ??= connectDatabase().finally(() => {
    connecting = null;
  });
  await connecting;
}

const api = createApp();
const app = express();

// Only /api routes need MongoDB; "/" stays usable as a health check.
app.use("/api", async (req: Request, res: Response, next: NextFunction) => {
  if (req.method === "OPTIONS") return next();
  try {
    await ensureDatabase();
  } catch (error) {
    console.error("Database connection failed:", error instanceof Error ? error.message : error);
    res.setHeader("Access-Control-Allow-Origin", req.headers.origin ?? "*");
    res.setHeader("Access-Control-Allow-Credentials", "true");
    sendError(res, "Database is unavailable. Please try again shortly.", 503);
    return;
  }
  next();
});
app.use(api);

export default app;
