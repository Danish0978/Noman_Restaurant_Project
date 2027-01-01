import { Request, Response } from "express";
import Branch from "../models/Branch";
import Ingredient from "../models/Ingredient";
import StockTransfer from "../models/StockTransfer";
import Warehouse from "../models/Warehouse";
import { InventoryError, moveWarehouseStockToKitchen, StockLine } from "../services/inventory";
import { apiDocument, asyncHandler, isObjectId, parsePagination, requestFilters, sendError, sendList } from "../utils/controller";
import { sendResponse } from "../utils/response";

function readTransferItems(value: unknown): StockLine[] | null {
  if (!Array.isArray(value) || value.length === 0) return null;
  const lines: StockLine[] = [];
  const seen = new Set<string>();
  for (const raw of value) {
    const ingredientId = String(raw?.ingredientId ?? "").trim();
    const quantity = Number(raw?.quantity);
    if (!isObjectId(ingredientId) || !Number.isFinite(quantity) || quantity <= 0 || seen.has(ingredientId)) return null;
    seen.add(ingredientId);
    lines.push({ ingredientId, quantity });
  }
  return lines;
}

async function validateTransferParties(warehouseId: string, branchId: string, lines: StockLine[]) {
  const [warehouse, branch, ingredients] = await Promise.all([
    Warehouse.findOne({ _id: warehouseId, isActive: true }).select("_id name warehouseCode").lean(),
    Branch.findOne({ _id: branchId, isActive: true }).select("_id name branchCode").lean(),
    Ingredient.find({ _id: { $in: lines.map((line) => line.ingredientId) }, isActive: true }).select("_id").lean(),
  ]);
  return { warehouse, branch, ingredientsValid: ingredients.length === lines.length };
}

function transferDocument(document: any): any {
  const result = apiDocument(document);
  if (result.warehouse && typeof result.warehouse === "object") result.warehouseId = String(result.warehouse._id ?? result.warehouse.id);
  else result.warehouseId = String(result.warehouse ?? "");
  if (result.branch && typeof result.branch === "object") result.branchId = String(result.branch._id ?? result.branch.id);
  else result.branchId = String(result.branch ?? "");
  result.items = (result.items ?? []).map((item: any) => {
    const ingredientId = item.ingredient && typeof item.ingredient === "object"
      ? String(item.ingredient._id ?? item.ingredient.id)
      : String(item.ingredient ?? "");
    return { ingredientId, ingredient: item.ingredient, quantity: Number(item.quantity) };
  });
  return result;
}

const populatedTransfer = (query: any) => query
  .populate("warehouse", "name warehouseCode")
  .populate("branch", "name branchCode")
  .populate("items.ingredient", "name unitType");

export const listStockTransfers = asyncHandler(async (req: Request, res: Response) => {
  const { warehouseId, branchId, status, type } = requestFilters(req);
  const { page, limit, getAll } = parsePagination(req, { page: 1, limit: 20, getAll: true });
  const filter: Record<string, any> = {};
  if (typeof warehouseId === "string" && warehouseId) filter.warehouse = warehouseId;
  if (typeof branchId === "string" && branchId) filter.branch = branchId;
  if (typeof status === "string" && status) {
    const normalizedStatus = status.toUpperCase();
    if (!["PENDING", "PROCESSING", "COMPLETED", "REJECTED"].includes(normalizedStatus)) return sendError(res, "status must be PENDING, PROCESSING, COMPLETED, or REJECTED.");
    filter.status = normalizedStatus;
  }
  if (typeof type === "string" && type) {
    const normalizedType = type.toUpperCase();
    if (!["DIRECT_PUSH", "KITCHEN_REQUEST"].includes(normalizedType)) return sendError(res, "type must be DIRECT_PUSH or KITCHEN_REQUEST.");
    filter.type = normalizedType;
  }
  const [rows, total] = await Promise.all([
    populatedTransfer(StockTransfer.find(filter).sort({ createdAt: -1 }).skip(getAll ? 0 : (page - 1) * limit).limit(getAll ? 0 : limit)).lean(),
    StockTransfer.countDocuments(filter),
  ]);
  return sendList(res, rows.map((row: any) => transferDocument(row)), total, page, limit, getAll, "transfers");
});

export const getStockTransferById = asyncHandler(async (req: Request, res: Response) => {
  const transfer = await populatedTransfer(StockTransfer.findById(req.params.id)).lean();
  if (!transfer) return sendError(res, `Stock transfer with ID '${req.params.id}' was not found.`, 404);
  const result = transferDocument(transfer);
  return sendResponse(res, { status: "success", data: { transfer: result } });
});

export const requestStockTransfer = asyncHandler(async (req: Request, res: Response) => {
  const warehouseId = String(req.body?.warehouseId ?? "").trim();
  const branchId = String(req.body?.branchId ?? "").trim();
  const items = readTransferItems(req.body?.items);
  if (!isObjectId(warehouseId) || !isObjectId(branchId)) return sendError(res, "warehouseId and branchId must be valid IDs.");
  if (!items) return sendError(res, "items must contain unique ingredientId and positive quantity entries.");
  const parties = await validateTransferParties(warehouseId, branchId, items);
  if (!parties.warehouse) return sendError(res, "Active warehouse was not found.", 404);
  if (!parties.branch) return sendError(res, "Active branch was not found.", 404);
  if (!parties.ingredientsValid) return sendError(res, "Every item must reference an active ingredient.");

  const transfer = await StockTransfer.create({
    type: "KITCHEN_REQUEST",
    status: "PENDING",
    warehouse: warehouseId,
    branch: branchId,
    items: items.map(({ ingredientId, quantity }) => ({ ingredient: ingredientId, quantity })),
    notes: String(req.body?.notes ?? "").trim(),
  });
  const result = transferDocument(await populatedTransfer(StockTransfer.findById(transfer._id)).lean());
  return sendResponse(res, { status: "success", httpCode: 201, message: "Kitchen stock request submitted.", data: { transfer: result } });
});

export const pushStockTransfer = asyncHandler(async (req: Request, res: Response) => {
  const warehouseId = String(req.body?.warehouseId ?? "").trim();
  const branchId = String(req.body?.branchId ?? "").trim();
  const items = readTransferItems(req.body?.items);
  if (!isObjectId(warehouseId) || !isObjectId(branchId)) return sendError(res, "warehouseId and branchId must be valid IDs.");
  if (!items) return sendError(res, "items must contain unique ingredientId and positive quantity entries.");
  const parties = await validateTransferParties(warehouseId, branchId, items);
  if (!parties.warehouse) return sendError(res, "Active warehouse was not found.", 404);
  if (!parties.branch) return sendError(res, "Active branch was not found.", 404);
  if (!parties.ingredientsValid) return sendError(res, "Every item must reference an active ingredient.");

  const transfer = await StockTransfer.create({
    type: "DIRECT_PUSH",
    status: "PROCESSING",
    warehouse: warehouseId,
    branch: branchId,
    items: items.map(({ ingredientId, quantity }) => ({ ingredient: ingredientId, quantity })),
    notes: String(req.body?.notes ?? "").trim(),
  });
  try {
    await moveWarehouseStockToKitchen(warehouseId, branchId, items);
    transfer.status = "COMPLETED";
    transfer.fulfilledAt = new Date();
    await transfer.save();
    const result = transferDocument(await populatedTransfer(StockTransfer.findById(transfer._id)).lean());
    return sendResponse(res, { status: "success", httpCode: 201, message: "Stock sent to kitchen and transfer completed.", data: { transfer: result } });
  } catch (error) {
    await StockTransfer.deleteOne({ _id: transfer._id });
    if (error instanceof InventoryError) return sendError(res, error.message, error.statusCode);
    throw error;
  }
});

export const fulfillStockTransfer = asyncHandler(async (req: Request, res: Response) => {
  const transfer: any = await StockTransfer.findOneAndUpdate(
    { _id: req.params.id, status: "PENDING" },
    { $set: { status: "PROCESSING" } },
    { new: true },
  );
  if (!transfer) {
    const existing = await StockTransfer.findById(req.params.id).select("status").lean();
    if (!existing) return sendError(res, `Stock transfer with ID '${req.params.id}' was not found.`, 404);
    return sendError(res, `Only a PENDING transfer can be fulfilled. Current status: ${existing.status}.`, 409);
  }
  const items: StockLine[] = transfer.items.map((item: any) => ({ ingredientId: String(item.ingredient), quantity: Number(item.quantity) }));
  try {
    const [warehouse, branch] = await Promise.all([
      Warehouse.findOne({ _id: transfer.warehouse, isActive: true }).select("_id").lean(),
      Branch.findOne({ _id: transfer.branch, isActive: true }).select("_id").lean(),
    ]);
    if (!warehouse || !branch) throw new InventoryError("The warehouse or branch is no longer active.", 409);
    await moveWarehouseStockToKitchen(String(transfer.warehouse), String(transfer.branch), items);
    transfer.status = "COMPLETED";
    transfer.fulfilledAt = new Date();
    await transfer.save();
  } catch (error) {
    await StockTransfer.updateOne({ _id: transfer._id, status: "PROCESSING" }, { $set: { status: "PENDING" } });
    if (error instanceof InventoryError) return sendError(res, error.message, error.statusCode);
    throw error;
  }
  const result = transferDocument(await populatedTransfer(StockTransfer.findById(transfer._id)).lean());
  return sendResponse(res, { status: "success", message: "Stock request fulfilled and kitchen stock updated.", data: { transfer: result } });
});

export const rejectStockTransfer = asyncHandler(async (req: Request, res: Response) => {
  const rejectionReason = String(req.body?.rejectionReason ?? "").trim();
  if (!rejectionReason) return sendError(res, "rejectionReason is required.");
  const transfer = await StockTransfer.findOneAndUpdate(
    { _id: req.params.id, status: "PENDING" },
    { $set: { status: "REJECTED", rejectionReason, rejectedAt: new Date() } },
    { new: true },
  );
  if (!transfer) {
    const existing = await StockTransfer.findById(req.params.id).select("status").lean();
    if (!existing) return sendError(res, `Stock transfer with ID '${req.params.id}' was not found.`, 404);
    return sendError(res, `Only a PENDING transfer can be rejected. Current status: ${existing.status}.`, 409);
  }
  const result = transferDocument(await populatedTransfer(StockTransfer.findById(transfer._id)).lean());
  return sendResponse(res, { status: "success", message: "Stock request rejected.", data: { transfer: result } });
});
