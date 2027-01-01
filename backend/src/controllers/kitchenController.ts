import { Request, Response } from "express";
import Branch from "../models/Branch";
import Ingredient from "../models/Ingredient";
import KitchenInventory from "../models/KitchenInventory";
import { apiDocument, asyncHandler, escapeRegex, parsePagination, requestFilters, sendError, sendList } from "../utils/controller";
import { sendResponse } from "../utils/response";

async function kitchenStockRows(branchId: string, search = "", lowStockOnly = false) {
  const stocks = await KitchenInventory.find({ branch: branchId }).lean();
  const ingredientFilter: Record<string, any> = {
    $or: [
      { isActive: true },
      { _id: { $in: stocks.map((stock: any) => stock.ingredient) } },
    ],
  };
  if (search) ingredientFilter.name = new RegExp(escapeRegex(search), "i");
  const ingredients = await Ingredient.find(ingredientFilter).sort({ name: 1 }).lean();
  const stockByIngredient = new Map(stocks.map((stock: any) => [String(stock.ingredient), stock]));
  const rows = ingredients.map((ingredient: any) => {
    const stock: any = stockByIngredient.get(String(ingredient._id));
    const totalStock = Number(stock?.quantity ?? 0);
    const reorderLevel = Number(stock?.reorderLevel ?? 0);
    return {
      ingredient: apiDocument(ingredient),
      totalStock,
      reorderLevel,
      isLowStock: totalStock <= reorderLevel,
    };
  });
  return lowStockOnly ? rows.filter((row) => row.isLowStock) : rows;
}

export const listKitchenStock = asyncHandler(async (req: Request, res: Response) => {
  const branchId = String(req.params.branchId);
  const branch = await Branch.findOne({ _id: branchId, isActive: true }).select("_id name branchCode").lean();
  if (!branch) return sendError(res, `Active branch with ID '${branchId}' was not found.`, 404);
  const filters = requestFilters(req);
  const search = typeof filters.search === "string" ? filters.search.trim() : "";
  const lowStockOnly = String(filters.lowStock ?? "false") === "true";
  const items = await kitchenStockRows(branchId, search, lowStockOnly);
  const { page, limit, getAll } = parsePagination(req, { page: 1, limit: 20, getAll: true });
  const results = getAll ? items : items.slice((page - 1) * limit, page * limit);
  return sendList(res, results, items.length, page, limit, getAll, "kitchen stock");
});

export const listKitchenAlerts = asyncHandler(async (req: Request, res: Response) => {
  const branchId = String(req.params.branchId);
  const branch = await Branch.findOne({ _id: branchId, isActive: true }).select("_id name branchCode").lean();
  if (!branch) return sendError(res, `Active branch with ID '${branchId}' was not found.`, 404);
  const filters = requestFilters(req);
  const items = await kitchenStockRows(branchId, typeof filters.search === "string" ? filters.search.trim() : "", true);
  const { page, limit, getAll } = parsePagination(req, { page: 1, limit: 20, getAll: true });
  const results = getAll ? items : items.slice((page - 1) * limit, page * limit);
  return sendList(res, results, items.length, page, limit, getAll, "kitchen stock alerts");
});

export const updateKitchenReorderLevel = asyncHandler(async (req: Request, res: Response) => {
  const branchId = String(req.params.branchId);
  const ingredientId = String(req.params.ingredientId);
  const [branch, ingredient] = await Promise.all([
    Branch.findOne({ _id: branchId, isActive: true }).select("_id").lean(),
    Ingredient.findOne({ _id: ingredientId, isActive: true }).select("_id name unitType").lean(),
  ]);
  if (!branch) return sendError(res, `Active branch with ID '${branchId}' was not found.`, 404);
  if (!ingredient) return sendError(res, `Active ingredient with ID '${ingredientId}' was not found.`, 404);
  const reorderLevel = Number(req.body?.reorderLevel);
  if (!Number.isFinite(reorderLevel) || reorderLevel < 0) return sendError(res, "reorderLevel must be a non-negative number.");
  const stock = await KitchenInventory.findOneAndUpdate(
    { branch: branchId, ingredient: ingredientId },
    { $set: { reorderLevel }, $setOnInsert: { quantity: 0 } },
    { new: true, upsert: true, runValidators: true, setDefaultsOnInsert: true },
  ).lean();
  return sendResponse(res, {
    status: "success",
    message: "Kitchen reorder level updated.",
    data: { branchId, ingredient: apiDocument(ingredient), totalStock: Number((stock as any).quantity), reorderLevel: Number((stock as any).reorderLevel) },
  });
});
