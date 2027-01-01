import { Request, Response } from "express";
import Category from "../models/Category";
import { apiDocument, asyncHandler, escapeRegex, parsePagination, requestFilters, sendError, sendList } from "../utils/controller";
import { sendResponse } from "../utils/response";

const categoryTypes = new Set(["product", "ingredient", "general"]);
const sortableFields = new Set(["name", "type", "createdAt", "updatedAt"]);

export const createCategory = asyncHandler(async (req: Request, res: Response) => {
  const name = String(req.body?.name ?? "").trim();
  const type = String(req.body?.type ?? "product").trim().toLowerCase();
  if (!name) return sendError(res, "Category name is required.");
  if (!categoryTypes.has(type)) return sendError(res, "Category type must be product, ingredient, or general.");
  if (await Category.exists({ name, type, isActive: true })) {
    return sendError(res, `Category '${name}' with type '${type}' already exists.`, 409);
  }

  const category = await Category.create({
    name,
    type,
    description: req.body?.description ? String(req.body.description).trim() : "",
    image: req.body?.image ? String(req.body.image).trim() : "",
  });
  const result = apiDocument(category);
  return sendResponse(res, {
    status: "success",
    httpCode: 201,
    message: `Category '${category.name}' created successfully.`,
    data: { category: result },
    extra: { category: result },
  });
});

export const listCategories = asyncHandler(async (req: Request, res: Response) => {
  const { type, search, sortBy = "name", sortOrder = "asc" } = requestFilters(req);
  const { page, limit, getAll } = parsePagination(req, { page: 1, limit: 20, getAll: true });
  const filter: Record<string, unknown> = { isActive: true };
  if (typeof type === "string" && type.trim() && type !== "all") filter.type = type.trim().toLowerCase();
  if (typeof search === "string" && search.trim()) {
    const regex = new RegExp(escapeRegex(search.trim()), "i");
    filter.$or = [{ name: regex }, { description: regex }];
  }
  const sortField = sortableFields.has(String(sortBy)) ? String(sortBy) : "name";
  const sort = { [sortField]: String(sortOrder).toLowerCase() === "desc" ? -1 : 1 } as Record<string, 1 | -1>;
  const [rows, total] = await Promise.all([
    Category.find(filter).sort(sort).skip(getAll ? 0 : (page - 1) * limit).limit(getAll ? 0 : limit).lean(),
    Category.countDocuments(filter),
  ]);
  return sendList(res, rows.map(apiDocument), total, page, limit, getAll, "categories");
});

export const getCategoryById = asyncHandler(async (req: Request, res: Response) => {
  const category = await Category.findOne({ _id: req.params.id, isActive: true }).lean();
  if (!category) return sendError(res, `Category with ID '${req.params.id}' was not found.`, 404);
  const result = apiDocument(category);
  return sendResponse(res, { status: "success", data: { category: result }, extra: { category: result } });
});

export const updateCategory = asyncHandler(async (req: Request, res: Response) => {
  const updates: Record<string, unknown> = {};
  for (const field of ["name", "type", "description", "image"]) {
    if (req.body?.[field] !== undefined) updates[field] = req.body[field];
  }
  if (typeof updates.name === "string") updates.name = updates.name.trim();
  if (typeof updates.type === "string") updates.type = updates.type.trim().toLowerCase();
  if (updates.type && !categoryTypes.has(String(updates.type))) return sendError(res, "Invalid category type.");

  const category = await Category.findOneAndUpdate(
    { _id: req.params.id, isActive: true },
    { $set: updates },
    { new: true, runValidators: true },
  );
  if (!category) return sendError(res, `Category with ID '${req.params.id}' was not found.`, 404);
  const result = apiDocument(category);
  return sendResponse(res, { status: "success", message: `Category '${category.name}' updated successfully.`, data: { category: result }, extra: { category: result } });
});

export const deleteCategory = asyncHandler(async (req: Request, res: Response) => {
  const category = await Category.findOneAndUpdate({ _id: req.params.id, isActive: true }, { $set: { isActive: false } }, { new: true });
  if (!category) return sendError(res, `Category with ID '${req.params.id}' was not found.`, 404);
  return sendResponse(res, { status: "success", message: `Category '${category.name}' deleted successfully.`, data: { id: String(category._id) } });
});
