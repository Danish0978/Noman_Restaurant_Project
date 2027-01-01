import { Request, Response } from "express";
import Warehouse from "../models/Warehouse";
import WarehouseInventory from "../models/WarehouseInventory";
import Ingredient from "../models/Ingredient";
import VendorPurchase from "../models/VendorPurchase";
import StockTransfer from "../models/StockTransfer";
import { apiDocument, asyncHandler, escapeRegex, parsePagination, requestFilters, sendError, sendList } from "../utils/controller";
import { sendResponse } from "../utils/response";
import { InventoryError, planWarehouseDeduction, applyWarehouseDeduction, getTotalWarehouseStock } from "../services/inventory";

const warehouseSortFields = new Set(["name", "warehouseCode", "location", "createdAt", "updatedAt"]);

export const createWarehouse = asyncHandler(async (req: Request, res: Response) => {
  const name = String(req.body?.name ?? "").trim();
  const warehouseCode = String(req.body?.warehouseCode ?? "").trim().toUpperCase();
  const location = String(req.body?.location ?? "").trim();
  if (!name || !warehouseCode || !location) return sendError(res, "Warehouse name, warehouseCode, and location are required.");
  if (await Warehouse.exists({ warehouseCode, isActive: true })) return sendError(res, `Warehouse code '${warehouseCode}' already exists.`, 409);

  const warehouse = await Warehouse.create({
    name,
    warehouseCode,
    location,
    contact: String(req.body?.contact ?? "").trim(),
  });
  const result = apiDocument(warehouse);
  return sendResponse(res, { status: "success", httpCode: 201, message: `Warehouse '${name}' created successfully.`, data: { warehouse: result } });
});

export const listWarehouses = asyncHandler(async (req: Request, res: Response) => {
  const { search, sortBy = "name", sortOrder = "asc", isActive } = requestFilters(req);
  const { page, limit, getAll } = parsePagination(req, { page: 1, limit: 20, getAll: true });
  const filter: Record<string, any> = {};
  if (isActive === undefined || !["true", "false"].includes(String(isActive))) filter.isActive = true;
  else filter.isActive = String(isActive) === "true";
  if (typeof search === "string" && search.trim()) {
    const regex = new RegExp(escapeRegex(search.trim()), "i");
    filter.$or = [{ name: regex }, { warehouseCode: regex }, { location: regex }, { contact: regex }];
  }
  const sortField = warehouseSortFields.has(String(sortBy)) ? String(sortBy) : "name";
  const sort = { [sortField]: String(sortOrder).toLowerCase() === "desc" ? -1 : 1 } as Record<string, 1 | -1>;
  const [rows, total] = await Promise.all([
    Warehouse.find(filter).sort(sort).skip(getAll ? 0 : (page - 1) * limit).limit(getAll ? 0 : limit).lean(),
    Warehouse.countDocuments(filter),
  ]);
  return sendList(res, rows.map((row) => apiDocument(row)), total, page, limit, getAll, "warehouses");
});

export const getWarehouseById = asyncHandler(async (req: Request, res: Response) => {
  const warehouse = await Warehouse.findOne({ _id: req.params.id, isActive: true }).lean();
  if (!warehouse) return sendError(res, `Warehouse with ID '${req.params.id}' was not found.`, 404);
  return sendResponse(res, { status: "success", data: { warehouse: apiDocument(warehouse) } });
});

export const updateWarehouse = asyncHandler(async (req: Request, res: Response) => {
  const updates: Record<string, unknown> = {};
  for (const field of ["name", "warehouseCode", "location", "contact"]) {
    if (req.body?.[field] !== undefined) updates[field] = req.body[field];
  }
  for (const field of ["name", "location", "contact"]) if (typeof updates[field] === "string") updates[field] = (updates[field] as string).trim();
  if (typeof updates.warehouseCode === "string") updates.warehouseCode = updates.warehouseCode.trim().toUpperCase();
  if (updates.name === "" || updates.warehouseCode === "" || updates.location === "") return sendError(res, "Warehouse name, warehouseCode, and location cannot be empty.");

  const warehouse = await Warehouse.findOneAndUpdate(
    { _id: req.params.id, isActive: true },
    { $set: updates },
    { new: true, runValidators: true },
  );
  if (!warehouse) return sendError(res, `Warehouse with ID '${req.params.id}' was not found.`, 404);
  return sendResponse(res, { status: "success", message: `Warehouse '${warehouse.name}' updated successfully.`, data: { warehouse: apiDocument(warehouse) } });
});

export const deleteWarehouse = asyncHandler(async (req: Request, res: Response) => {
  const warehouse = await Warehouse.findOne({ _id: req.params.id, isActive: true });
  if (!warehouse) return sendError(res, `Warehouse with ID '${req.params.id}' was not found.`, 404);
  const [inventories, pendingTransfers] = await Promise.all([
    WarehouseInventory.find({ warehouse: warehouse._id }).lean(),
    StockTransfer.countDocuments({ warehouse: warehouse._id, status: "PENDING" }),
  ]);
  if (inventories.some((inventory: any) => getTotalWarehouseStock(inventory) > 0)) {
    return sendError(res, "Warehouse cannot be deactivated while it has stock. Transfer or remove all stock first.", 409);
  }
  if (pendingTransfers > 0) return sendError(res, "Warehouse cannot be deactivated while it has pending kitchen requests.", 409);
  warehouse.isActive = false;
  await warehouse.save();
  return sendResponse(res, { status: "success", message: `Warehouse '${warehouse.name}' deactivated successfully.`, data: { id: String(warehouse._id), isActive: false } });
});

export const listWarehouseIngredients = asyncHandler(async (req: Request, res: Response) => {
  const warehouse = await Warehouse.findOne({ _id: req.params.warehouseId, isActive: true }).select("_id").lean();
  if (!warehouse) return sendError(res, `Warehouse with ID '${req.params.warehouseId}' was not found.`, 404);
  const inventories = await WarehouseInventory.find({ warehouse: warehouse._id }).lean();
  const filters = requestFilters(req);
  const search = typeof filters.search === "string" ? filters.search.trim() : "";
  const ingredientFilter: Record<string, any> = {
    $or: [
      { isActive: true },
      { _id: { $in: inventories.map((inventory: any) => inventory.ingredient) } },
    ],
  };
  if (search) ingredientFilter.name = new RegExp(escapeRegex(search), "i");
  const ingredients = await Ingredient.find(ingredientFilter).sort({ name: 1 }).lean();
  const stockByIngredient = new Map(inventories.map((inventory: any) => [String(inventory.ingredient), inventory]));
  const rows = ingredients.map((ingredient: any) => {
    const inventory: any = stockByIngredient.get(String(ingredient._id));
    const lots = (inventory?.lots ?? []).map((lot: any) => ({ ...apiDocument(lot), quantity: Number(lot.quantity) }));
    return {
      ingredient: apiDocument(ingredient),
      totalStock: getTotalWarehouseStock(inventory),
      lots,
    };
  });
  const { page, limit, getAll } = parsePagination(req, { page: 1, limit: 20, getAll: true });
  const results = getAll ? rows : rows.slice((page - 1) * limit, page * limit);
  return sendList(res, results, rows.length, page, limit, getAll, "warehouse ingredients");
});

function parseExpirationDate(value: unknown): Date | null | undefined {
  if (value === undefined || value === null || value === "") return null;
  const date = new Date(String(value));
  return Number.isNaN(date.getTime()) ? undefined : date;
}

export const addWarehousePurchase = asyncHandler(async (req: Request, res: Response) => {
  const warehouseId = String(req.params.warehouseId);
  const warehouse = await Warehouse.findOne({ _id: warehouseId, isActive: true }).select("_id").lean();
  if (!warehouse) return sendError(res, `Warehouse with ID '${warehouseId}' was not found.`, 404);
  const ingredientId = String(req.body?.ingredientId ?? "").trim();
  const ingredient = await Ingredient.findOne({ _id: ingredientId, isActive: true }).select("_id").lean();
  if (!ingredient) return sendError(res, "An active ingredientId is required.", 400);
  const vendorName = String(req.body?.vendorName ?? "").trim();
  const quantity = Number(req.body?.quantity);
  const pricePerUnit = Number(req.body?.pricePerUnit);
  const expirationDate = parseExpirationDate(req.body?.expirationDate);
  if (!vendorName) return sendError(res, "vendorName is required.");
  if (!Number.isFinite(quantity) || quantity <= 0) return sendError(res, "quantity must be a number greater than 0.");
  if (!Number.isFinite(pricePerUnit) || pricePerUnit < 0) return sendError(res, "pricePerUnit must be a non-negative number.");
  if (expirationDate === undefined) return sendError(res, "expirationDate must be a valid date or null.");

  const purchase = await VendorPurchase.create({
    warehouse: warehouseId,
    ingredient: ingredientId,
    vendorName,
    quantity,
    pricePerUnit,
    totalPrice: quantity * pricePerUnit,
    expirationDate,
    notes: String(req.body?.notes ?? "").trim(),
  });
  const inventory: any = await WarehouseInventory.findOneAndUpdate(
    { warehouse: warehouseId, ingredient: ingredientId },
    { $push: { lots: { quantity, pricePerUnit, expirationDate, receivedAt: purchase.purchasedAt, purchase: purchase._id } } },
    { new: true, upsert: true, runValidators: true, setDefaultsOnInsert: true },
  );
  const result = apiDocument(purchase);
  return sendResponse(res, {
    status: "success",
    httpCode: 201,
    message: "Purchase recorded and warehouse stock updated.",
    data: { purchase: result, totalStock: getTotalWarehouseStock(inventory) },
  });
});

export const listWarehousePurchases = asyncHandler(async (req: Request, res: Response) => {
  const warehouse = await Warehouse.findOne({ _id: req.params.warehouseId, isActive: true }).select("_id").lean();
  if (!warehouse) return sendError(res, `Warehouse with ID '${req.params.warehouseId}' was not found.`, 404);
  const { search, ingredientId } = requestFilters(req);
  const { page, limit, getAll } = parsePagination(req, { page: 1, limit: 20, getAll: true });
  const filter: Record<string, any> = { warehouse: warehouse._id };
  if (typeof ingredientId === "string" && ingredientId) filter.ingredient = ingredientId;
  if (typeof search === "string" && search.trim()) filter.vendorName = new RegExp(escapeRegex(search.trim()), "i");
  const [rows, total] = await Promise.all([
    VendorPurchase.find(filter).populate("ingredient", "name unitType").sort({ purchasedAt: -1 }).skip(getAll ? 0 : (page - 1) * limit).limit(getAll ? 0 : limit).lean(),
    VendorPurchase.countDocuments(filter),
  ]);
  const purchases = rows.map((row: any) => apiDocument(row));
  return sendList(res, purchases, total, page, limit, getAll, "purchases");
});

export const removeWarehouseStock = asyncHandler(async (req: Request, res: Response) => {
  const warehouseId = String(req.params.warehouseId);
  const warehouse = await Warehouse.findOne({ _id: warehouseId, isActive: true }).select("_id").lean();
  if (!warehouse) return sendError(res, `Warehouse with ID '${warehouseId}' was not found.`, 404);
  const ingredientId = String(req.body?.ingredientId ?? "").trim();
  if (!await Ingredient.exists({ _id: ingredientId })) return sendError(res, "A valid ingredientId is required.", 400);
  const quantity = Number(req.body?.quantity);
  const reason = String(req.body?.reason ?? "").trim().toUpperCase();
  if (!Number.isFinite(quantity) || quantity <= 0) return sendError(res, "quantity must be a number greater than 0.");
  if (!["DAMAGED", "EXPIRED", "OTHER"].includes(reason)) return sendError(res, "reason must be DAMAGED, EXPIRED, or OTHER.");
  const lotId = req.body?.lotId ? String(req.body.lotId).trim() : undefined;
  try {
    const plan = await planWarehouseDeduction(warehouseId, [{ ingredientId, quantity, lotId }]);
    await applyWarehouseDeduction(plan);
    const inventory = await WarehouseInventory.findOne({ warehouse: warehouseId, ingredient: ingredientId }).lean();
    return sendResponse(res, {
      status: "success",
      message: "Warehouse stock removed.",
      data: { warehouseId, ingredientId, quantityRemoved: quantity, reason, notes: String(req.body?.notes ?? "").trim(), totalStock: getTotalWarehouseStock(inventory) },
    });
  } catch (error) {
    if (error instanceof InventoryError) return sendError(res, error.message, error.statusCode);
    throw error;
  }
});
