import { NextFunction, Request, RequestHandler, Response } from "express";
import mongoose from "mongoose";
import { sendResponse } from "./response";

export const asyncHandler = (handler: RequestHandler): RequestHandler =>
  (req: Request, res: Response, next: NextFunction) => {
    Promise.resolve(handler(req, res, next)).catch(next);
  };

export function apiDocument<T extends Record<string, any>>(document: any): T {
  const value = document?.toObject ? document.toObject({ virtuals: false }) : document;
  const id = String(value?._id ?? value?.id ?? "");
  return { ...value, _id: id, id } as T;
}

export function idFrom(value: unknown): string {
  if (value && typeof value === "object") {
    const candidate = value as Record<string, unknown>;
    return String(candidate._id ?? candidate.id ?? "").trim();
  }
  return String(value ?? "").trim();
}

export function requestFilters(req: Request): Record<string, unknown> {
  return { ...req.query, ...(req.body && typeof req.body === "object" && !Array.isArray(req.body) ? req.body : {}) };
}

export function isObjectId(value: string): boolean {
  return mongoose.isValidObjectId(value);
}

export function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

export function sendError(res: Response, message: string, httpCode = 400): Response {
  return sendResponse(res, {
    status: "fail",
    message,
    httpCode,
    data: { errorCode: httpCode === 404 ? "NOT_FOUND" : httpCode === 409 ? "CONFLICT" : "REQUEST_FAILED" },
  });
}

export function sendList<T>(
  res: Response,
  items: T[],
  total: number,
  page: number,
  limit: number,
  getAll: boolean,
  listName: string,
  extra: Record<string, unknown> = {},
): Response {
  const pagination = getAll ? undefined : { page, limit, total };
  return sendResponse(res, {
    status: "success",
    data: items,
    pagination,
    totalCount: getAll ? undefined : total,
    extra: { [listName]: items, ...extra },
    message: `${listName} retrieved successfully.`,
  });
}

export function parsePagination(req: Request, defaults: { page: number; limit: number; getAll: boolean }) {
  const nestedPagination = (req as Request & { pagination?: Record<string, unknown> }).pagination;
  if (nestedPagination !== undefined) {
    const paginationObject = nestedPagination && typeof nestedPagination === "object" ? nestedPagination : {};
    const requestedLimit = Number(paginationObject.itemsPerPage ?? paginationObject.limit);
    if (!Number.isFinite(requestedLimit) || requestedLimit <= 0) {
      return { page: 1, limit: 0, getAll: true };
    }
    const rawPage = paginationObject.pageNo !== undefined
      ? Number(paginationObject.pageNo) + 1
      : Number(paginationObject.page ?? 1);
    const page = Math.max(1, Number.isFinite(rawPage) ? Math.floor(rawPage) : 1);
    const limit = Math.min(250, Math.max(1, Math.floor(requestedLimit)));
    return { page, limit, getAll: false };
  }

  const page = Math.max(1, Number.parseInt(String(req.query.page ?? defaults.page), 10) || defaults.page);
  const limit = Math.min(250, Math.max(1, Number.parseInt(String(req.query.limit ?? defaults.limit), 10) || defaults.limit));
  const getAll = req.query.getAll !== undefined
    ? String(req.query.getAll) === "true"
    : (!req.query.page && !req.query.limit && defaults.getAll);
  return { page, limit, getAll };
}

export function handleControllerError(error: unknown, req: Request, res: Response, next: NextFunction): void {
  if (res.headersSent) return next(error);

  const err = error as { name?: string; message?: string; code?: number; keyValue?: Record<string, unknown> };
  const statusCode = Number((error as { statusCode?: number })?.statusCode);
  if (statusCode >= 400 && statusCode < 500) {
    sendResponse(res, {
      status: "fail",
      message: err?.message || "Invalid request data.",
      data: { errorCode: "INVALID_REQUEST" },
      httpCode: statusCode,
    });
    return;
  }
  if (err?.code === 11000) {
    const field = Object.keys(err.keyValue ?? {})[0] ?? "record";
    sendResponse(res, { status: "fail", message: `An active record with this ${field} already exists.`, data: { errorCode: "DUPLICATE_RECORD" }, httpCode: 409 });
    return;
  }
  if (err?.name === "ValidationError" || err?.name === "CastError") {
    sendResponse(res, { status: "fail", message: err.message || "Invalid request data.", data: { errorCode: "INVALID_REQUEST" }, httpCode: 400 });
    return;
  }

  console.error(`${req.method} ${req.originalUrl}:`, err?.message ?? error);
  sendResponse(res, { status: "error", message: "Internal server error.", data: { errorCode: "INTERNAL_ERROR" }, httpCode: 500 });
}

