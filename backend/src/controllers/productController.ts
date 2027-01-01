import { Request, Response } from "express";
import Category from "../models/Category";
import Ingredient from "../models/Ingredient";
import Product from "../models/Product";
import { apiDocument, asyncHandler, escapeRegex, idFrom, isObjectId, parsePagination, requestFilters, sendError, sendList } from "../utils/controller";
import { sendResponse } from "../utils/response";

type ReferenceType = "Ingredient" | "Product";

function parseRefType(value: unknown): ReferenceType | null {
  return value === "Ingredient" || value === "Product" ? value : null;
}

async function resolveObjectId(value: unknown, kind: ReferenceType): Promise<string | null> {
  const id = idFrom(value);
  if (!isObjectId(id)) return null;
  const Model = kind === "Ingredient" ? Ingredient : Product;
  const exists = await Model.exists({ _id: id, isActive: true });
  return exists ? id : null;
}

async function normalizeProductInput(input: any): Promise<Record<string, unknown>> {
  const name = String(input?.name ?? "").trim();
  if (!name) throw Object.assign(new Error("Product name is required."), { statusCode: 400 });

  const categoryId = idFrom(input.category ?? input.categoryId);
  const category = isObjectId(categoryId)
    ? await Category.findOne({ _id: categoryId, isActive: true })
    : await Category.findOne({ name: categoryId, isActive: true });
  if (!category || category.type !== "product") throw Object.assign(new Error("Valid product category is required."), { statusCode: 400 });

  const variationsInput = Array.isArray(input.variations) ? input.variations : [];
  const variations: any[] = [];
  for (const variation of variationsInput) {
    const price = Number(variation?.price);
    if (!Number.isFinite(price) || price < 0) throw Object.assign(new Error("Each product variation needs a valid non-negative price."), { statusCode: 400 });
    const ingredients: any[] = [];
    for (const item of Array.isArray(variation.ingredients) ? variation.ingredients : []) {
      const refType = parseRefType(item?.refType) || "Ingredient";
      const ingredientId = await resolveObjectId(item?.ingredientId, refType);
      if (!ingredientId) throw Object.assign(new Error(`A referenced ${refType.toLowerCase()} in a product variation was not found.`), { statusCode: 400 });
      ingredients.push({
        ingredientId,
        refType,
        quantity: Number(item?.quantity ?? 1),
        size: item?.size ? String(item.size) : null,
      });
    }
    variations.push({ size: String(variation?.size ?? "Regular").trim(), price, ingredients });
  }

  const addOn: any[] = [];
  for (const item of Array.isArray(input.addOn) ? input.addOn : []) {
    const refType = parseRefType(item?.refType);
    if (!refType) throw Object.assign(new Error("Each add-on must specify refType as Ingredient or Product."), { statusCode: 400 });
    const itemId = await resolveObjectId(item?.itemId, refType);
    if (!itemId) throw Object.assign(new Error(`A referenced ${refType.toLowerCase()} add-on was not found.`), { statusCode: 400 });
    addOn.push({
      itemId,
      refType,
      price: Number(item?.price ?? 0),
      quantity: Number(item?.quantity ?? 1),
      size: item?.size ? String(item.size) : null,
    });
  }

  const deal = input.deal && typeof input.deal === "object" ? input.deal : undefined;
  return {
    name,
    description: input.description ? String(input.description).trim() : "",
    image: input.image ? String(input.image).trim() : "",
    category: category._id,
    variations,
    addOn,
    ...(deal ? { deal } : {}),
    hasDeal: Boolean(deal),
    ...(input.isActive !== undefined ? { isActive: Boolean(input.isActive) } : {}),
  };
}

async function normalizeProduct(document: any): Promise<any> {
  const product = apiDocument(document);
  const categoryValue = product.category;
  if (categoryValue && typeof categoryValue === "object") {
    const categoryId = String(categoryValue._id ?? categoryValue.id);
    product.category = { ...categoryValue, id: categoryId, _id: categoryId };
    product.categoryId = categoryId;
  } else {
    product.categoryId = categoryValue ? String(categoryValue) : undefined;
  }

  const refs: { id: string; refType: ReferenceType }[] = [];
  for (const variation of product.variations ?? []) {
    for (const item of variation.ingredients ?? []) refs.push({ id: String(item.ingredientId), refType: item.refType });
  }
  for (const item of product.addOn ?? []) refs.push({ id: String(item.itemId), refType: item.refType });
  const ingredientIds = [...new Set(refs.filter((ref) => ref.refType === "Ingredient").map((ref) => ref.id).filter(isObjectId))];
  const relatedProductIds = [...new Set(refs.filter((ref) => ref.refType === "Product").map((ref) => ref.id).filter(isObjectId))];
  const [ingredients, relatedProducts] = await Promise.all([
    ingredientIds.length ? Ingredient.find({ _id: { $in: ingredientIds } }).select("name unitType").lean() : [],
    relatedProductIds.length ? Product.find({ _id: { $in: relatedProductIds } }).select("name").lean() : [],
  ]);
  const ingredientById = new Map(ingredients.map((item: any) => [String(item._id), { _id: String(item._id), id: String(item._id), name: item.name, unitType: item.unitType }]));
  const productById = new Map(relatedProducts.map((item: any) => [String(item._id), { _id: String(item._id), id: String(item._id), name: item.name }]));
  for (const variation of product.variations ?? []) {
    for (const item of variation.ingredients ?? []) {
      const id = String(item.ingredientId);
      item.ingredientId = (item.refType === "Product" ? productById : ingredientById).get(id) ?? { _id: id, id };
    }
  }
  for (const item of product.addOn ?? []) {
    const id = String(item.itemId);
    item.itemId = (item.refType === "Product" ? productById : ingredientById).get(id) ?? { _id: id, id };
  }
  product.isAvailable = product.isActive;
  return product;
}

function validProductPayload(input: any): boolean {
  if (!input || typeof input !== "object") return false;
  return true;
}

export const createProduct = asyncHandler(async (req: Request, res: Response) => {
  if (!validProductPayload(req.body)) return sendError(res, "Product data is required.");
  const input = await normalizeProductInput(req.body);
  if (await Product.exists({ name: (input as any).name, isActive: true })) {
    return sendError(res, `Product '${(input as any).name}' already exists.`, 409);
  }
  const product = await Product.create(input);
  await product.populate("category", "name type");
  const result = await normalizeProduct(product);
  return sendResponse(res, {
    status: "success",
    httpCode: 201,
    message: `Product '${product.name}' created successfully.`,
    data: { product: result },
    extra: { product: result },
  });
});

async function queryProducts(req: Request, res: Response, dealOnly = false) {
  const { search, category, isActive, hasDeal, sortBy = "createdAt", sortOrder = "desc" } = requestFilters(req);
  const { page, limit, getAll } = parsePagination(req, { page: 1, limit: 20, getAll: true });
  const filter: Record<string, any> = { isActive: isActive === "false" ? false : true };
  if (dealOnly) filter.hasDeal = true;
  else filter.hasDeal = hasDeal === "true";
  if (typeof category === "string" && category && category !== "all") {
    if (isObjectId(category)) filter.category = category;
    else {
      const match = await Category.findOne({ name: category, isActive: true }).select("_id").lean();
      if (!match) filter.category = null;
      else filter.category = match._id;
    }
  }
  if (typeof search === "string" && search.trim()) filter.name = new RegExp(escapeRegex(search.trim()), "i");
  const sortable = new Set(["name", "createdAt", "updatedAt", "hasDeal"]);
  const field = sortable.has(String(sortBy)) ? String(sortBy) : "createdAt";
  const sort = { [field]: String(sortOrder).toLowerCase() === "asc" ? 1 : -1 } as Record<string, 1 | -1>;
  const [documents, total] = await Promise.all([
    Product.find(filter).populate("category", "name type").sort(sort).skip(getAll ? 0 : (page - 1) * limit).limit(getAll ? 0 : limit).lean(),
    Product.countDocuments(filter),
  ]);
  const products = await Promise.all(documents.map(normalizeProduct));
  return sendList(res, products, total, page, limit, getAll, "products");
}

export const listProducts = asyncHandler((req: Request, res: Response) => queryProducts(req, res, false));
export const listDealProducts = asyncHandler((req: Request, res: Response) => queryProducts(req, res, true));

export const getProductById = asyncHandler(async (req: Request, res: Response) => {
  const product = await Product.findOne({ _id: req.params.id, isActive: true }).populate("category", "name type").lean();
  if (!product) return sendError(res, `Product with ID '${req.params.id}' was not found.`, 404);
  const result = await normalizeProduct(product);
  return sendResponse(res, { status: "success", data: { product: result }, extra: { product: result } });
});

export const updateProduct = asyncHandler(async (req: Request, res: Response) => {
  if (!validProductPayload(req.body)) return sendError(res, "Product data is required.");
  const input = await normalizeProductInput(req.body);
  const product = await Product.findOneAndUpdate(
    { _id: req.params.id, isActive: true },
    { $set: input },
    { new: true, runValidators: true },
  ).populate("category", "name type");
  if (!product) return sendError(res, `Product with ID '${req.params.id}' was not found.`, 404);
  const result = await normalizeProduct(product);
  return sendResponse(res, { status: "success", message: `Product '${product.name}' updated successfully.`, data: { product: result }, extra: { product: result } });
});

export const deleteProduct = asyncHandler(async (req: Request, res: Response) => {
  const product = await Product.findOneAndUpdate({ _id: req.params.id, isActive: true }, { $set: { isActive: false } }, { new: true });
  if (!product) return sendError(res, `Product with ID '${req.params.id}' was not found.`, 404);
  return sendResponse(res, { status: "success", message: `Product '${product.name}' deleted successfully.`, data: { id: String(product._id) } });
});
