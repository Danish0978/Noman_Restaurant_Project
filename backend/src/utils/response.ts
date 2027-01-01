import { Response } from "express";

export interface PaginationMeta {
  currentPage: number;
  totalPages: number;
  totalItems: number;
  itemsPerPage: number;
  hasPreviousPage: boolean;
  hasNextPage: boolean;
  results?: number;
}

export interface SendResponseOptions {
  status?: "success" | "error" | "fail";
  data?: unknown;
  pagination?: {
    page?: number;
    limit?: number;
    total?: number;
    pageNo?: number;
    itemsPerPage?: number;
    totalItems?: number;
  } | null;
  totalCount?: number | null;
  message?: string;
  httpCode?: number;
  extra?: Record<string, unknown>;
}

export function sendResponse(
  res: Response,
  {
    status = "success",
    data = null,
    pagination,
    totalCount,
    message,
    httpCode = 200,
  }: SendResponseOptions = {}
): Response {
  let responseData: unknown[][];
  if (totalCount !== null && totalCount !== undefined) {
    responseData = [[data || [], totalCount]];
  } else if (Array.isArray(data)) {
    responseData = [[data]];
  } else if (data !== null && data !== undefined) {
    responseData = [[data]];
  } else {
    responseData = [[null]];
  }

  const payload: Record<string, unknown> = {
    documentation: message || (status === "success" ? "Request completed successfully." : "Request failed."),
    data: responseData,
    success: status === "success",
    statusCode: httpCode,
  };

  if (message && status === "success") payload.message = message;
  // The backend response service accepts pagination but leaves it out of its wire format.
  void pagination;

  return res.status(httpCode).json(payload);
}
