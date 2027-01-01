import { Request, Response } from "express";
import Category from "../models/Category";
import Ingredient from "../models/Ingredient";
import { apiDocument, asyncHandler, escapeRegex, idFrom, isObjectId, parsePagination, requestFilters, sendError, sendList } from "../utils/controller";
import { sendResponse } from "../utils/response";

function normalizeIngredient(document: any): any {
  const result = apiDocument(document);
  if (result.category && typeof result.category === "object") {
    const categoryId = String(result.category._id ?? result.category.id);
    result.category = { ...result.category, id: categoryId, _id: categoryId };
    result.categoryId = categoryId;
  } else {
    result.categoryId = result.category ? String(result.category) : undefined;
  }
  return result;
}

export const createIngredient = asyncHandler(async (req: Request, res: Response) => {
  const name = String(req.body?.name ?? "").trim();
  if (!name) return sendError(res, "Ingredient name is required.");
  if (await Ingredient.exists({ name, isActive: true })) return sendError(res, `Ingredient '${name}' already exists.`, 409);

  const categoryInput = req.body?.category ?? req.body?.categoryId;
  const categoryId = idFrom(categoryInput);
  let category = null;
  if (categoryId) {
    category = isObjectId(categoryId)
      ? await Category.findOne({ _id: categoryId, isActive: true })
      : await Category.findOne({ name: categoryId, isActive: true });
    if (!category) return sendError(res, "Category was not found.", 400);
  }

  const ingredient = await Ingredient.create({
    name,
    unitType: String(req.body?.unitType || "kg").trim(),
    category: category?._id ?? null,
    costPrice: Number(req.body?.costPrice ?? 0),
  });
  await ingredient.populate("category", "name type");
  const result = normalizeIngredient(ingredient);
  return sendResponse(res, {
    status: "success",
    httpCode: 201,
    message: `Ingredient '${ingredient.name}' created successfully.`,
    data: { ingredient: result },
    extra: { ingredient: result },
  });
});

export const listIngredients = asyncHandler(async (req: Request, res: Response) => {
  const { category, search, sortBy = "name", sortOrder = "asc" } = requestFilters(req);
  const { page, limit, getAll } = parsePagination(req, { page: 1, limit: 20, getAll: true });
  const filter: Record<string, any> = { isActive: true };
  if (typeof category === "string" && category && category !== "all") {
    if (isObjectId(category)) filter.category = category;
    else {
      const match = await Category.findOne({ name: category, isActive: true }).select("_id").lean();
      if (!match) filter.category = null;
      else filter.category = match._id;
    }
  }
  if (typeof search === "string" && search.trim()) filter.name = new RegExp(escapeRegex(search.trim()), "i");
  const fields = new Set(["name", "unitType", "costPrice", "createdAt", "updatedAt"]);
  const sortField = fields.has(String(sortBy)) ? String(sortBy) : "name";
  const sort = { [sortField]: String(sortOrder).toLowerCase() === "desc" ? -1 : 1 } as Record<string, 1 | -1>;
  const [rows, total] = await Promise.all([
    Ingredient.find(filter).populate("category", "name type").sort(sort).skip(getAll ? 0 : (page - 1) * limit).limit(getAll ? 0 : limit).lean(),
    Ingredient.countDocuments(filter),
  ]);
  return sendList(res, rows.map(normalizeIngredient), total, page, limit, getAll, "ingredients");
});

export const getIngredientById = asyncHandler(async (req: Request, res: Response) => {
  const ingredient = await Ingredient.findOne({ _id: req.params.id, isActive: true }).populate("category", "name type").lean();
  if (!ingredient) return sendError(res, `Ingredient with ID '${req.params.id}' was not found.`, 404);
  const result = normalizeIngredient(ingredient);
  return sendResponse(res, { status: "success", data: { ingredient: result }, extra: { ingredient: result } });
});

export const updateIngredient = asyncHandler(async (req: Request, res: Response) => {
  const updates: Record<string, unknown> = {};
  for (const field of ["name", "unitType", "costPrice"]) if (req.body?.[field] !== undefined) updates[field] = req.body[field];
  if (typeof updates.name === "string") updates.name = updates.name.trim();
  if (typeof updates.unitType === "string") updates.unitType = updates.unitType.trim();

  const categoryInput = req.body?.category ?? req.body?.categoryId;
  if (categoryInput !== undefined) {
    const categoryId = idFrom(categoryInput);
    if (!categoryId) updates.category = null;
    else {
      const category = isObjectId(categoryId)
        ? await Category.findOne({ _id: categoryId, isActive: true })
        : await Category.findOne({ name: categoryId, isActive: true });
      if (!category) return sendError(res, "Category was not found.", 400);
      updates.category = category._id;
    }
  }

  const ingredient = await Ingredient.findOneAndUpdate(
    { _id: req.params.id, isActive: true },
    { $set: updates },
    { new: true, runValidators: true },
  ).populate("category", "name type");
  if (!ingredient) return sendError(res, `Ingredient with ID '${req.params.id}' was not found.`, 404);
  const result = normalizeIngredient(ingredient);
  return sendResponse(res, { status: "success", message: `Ingredient '${ingredient.name}' updated successfully.`, data: { ingredient: result }, extra: { ingredient: result } });
});

export const deleteIngredient = asyncHandler(async (req: Request, res: Response) => {
  const ingredient = await Ingredient.findOneAndUpdate({ _id: req.params.id, isActive: true }, { $set: { isActive: false } }, { new: true });
  if (!ingredient) return sendError(res, `Ingredient with ID '${req.params.id}' was not found.`, 404);
  return sendResponse(res, { status: "success", message: `Ingredient '${ingredient.name}' deleted successfully.`, data: { id: String(ingredient._id) } });
});
