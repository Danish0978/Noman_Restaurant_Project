import { Request, Response } from "express";
import Branch from "../models/Branch";
import { apiDocument, asyncHandler, escapeRegex, parsePagination, requestFilters, sendError, sendList } from "../utils/controller";
import { sendResponse } from "../utils/response";

const sortableFields = new Set(["name", "branchCode", "location", "createdAt", "updatedAt"]);

export const createBranch = asyncHandler(async (req: Request, res: Response) => {
  const { name, branchCode, location, contact, timing, timezone, tax, shifts } = req.body ?? {};
  if (!String(name ?? "").trim()) return sendError(res, "Branch name is required.");
  if (!String(location ?? "").trim()) return sendError(res, "Branch location is required.");

  let code = String(branchCode ?? "").trim().toUpperCase();
  if (!code) {
    const next = (await Branch.countDocuments({ isActive: true })) + 1;
    code = `${String(name).trim().slice(0, 3).toUpperCase()}-${String(next).padStart(2, "0")}`;
  }
  if (await Branch.exists({ branchCode: code, isActive: true })) {
    return sendError(res, `Branch code '${code}' already exists.`, 409);
  }

  const branch = await Branch.create({
    name: String(name).trim(),
    branchCode: code,
    location: String(location).trim(),
    contact: contact ? String(contact).trim() : "",
    timing: timing ?? { open: "10:00 AM", close: "11:00 PM" },
    timezone: timezone || "Asia/Karachi",
    tax: tax ?? { cash: 5, card: 5, bank: 5 },
    shifts: Array.isArray(shifts) ? shifts : [],
  });
  const result = apiDocument(branch);
  return sendResponse(res, {
    status: "success",
    httpCode: 201,
    message: `Branch '${branch.name}' created successfully.`,
    data: { branch: result },
    extra: { branch: result },
  });
});

export const listBranches = asyncHandler(async (req: Request, res: Response) => {
  const { search, sortBy = "createdAt", sortOrder = "desc" } = requestFilters(req);
  const { page, limit, getAll } = parsePagination(req, { page: 1, limit: 20, getAll: true });
  const filter: Record<string, unknown> = { isActive: true };
  if (typeof search === "string" && search.trim()) {
    const regex = new RegExp(escapeRegex(search.trim()), "i");
    filter.$or = [{ name: regex }, { branchCode: regex }, { location: regex }, { contact: regex }];
  }
  const sortField = sortableFields.has(String(sortBy)) ? String(sortBy) : "createdAt";
  const sort = { [sortField]: String(sortOrder).toLowerCase() === "asc" ? 1 : -1 } as Record<string, 1 | -1>;
  const [rows, total] = await Promise.all([
    Branch.find(filter).sort(sort).skip(getAll ? 0 : (page - 1) * limit).limit(getAll ? 0 : limit).lean(),
    Branch.countDocuments(filter),
  ]);
  return sendList(res, rows.map(apiDocument), total, page, limit, getAll, "branches");
});

export const getBranchById = asyncHandler(async (req: Request, res: Response) => {
  const branch = await Branch.findOne({ _id: req.params.id, isActive: true }).lean();
  if (!branch) return sendError(res, `Branch with ID '${req.params.id}' was not found.`, 404);
  const result = apiDocument(branch);
  return sendResponse(res, { status: "success", data: { branch: result }, extra: { branch: result } });
});

export const updateBranch = asyncHandler(async (req: Request, res: Response) => {
  const allowed = ["name", "branchCode", "location", "contact", "timing", "timezone", "tax", "shifts"];
  const updates: Record<string, unknown> = {};
  for (const field of allowed) if (req.body?.[field] !== undefined) updates[field] = req.body[field];
  if (typeof updates.name === "string") updates.name = updates.name.trim();
  if (typeof updates.location === "string") updates.location = updates.location.trim();
  if (typeof updates.branchCode === "string") updates.branchCode = updates.branchCode.trim().toUpperCase();
  const branch = await Branch.findOneAndUpdate(
    { _id: req.params.id, isActive: true },
    { $set: updates },
    { new: true, runValidators: true },
  );
  if (!branch) return sendError(res, `Branch with ID '${req.params.id}' was not found.`, 404);
  const result = apiDocument(branch);
  return sendResponse(res, { status: "success", message: `Branch '${branch.name}' updated successfully.`, data: { branch: result }, extra: { branch: result } });
});

export const deleteBranch = asyncHandler(async (req: Request, res: Response) => {
  const branch = await Branch.findOneAndUpdate({ _id: req.params.id, isActive: true }, { $set: { isActive: false } }, { new: true });
  if (!branch) return sendError(res, `Branch with ID '${req.params.id}' was not found.`, 404);
  return sendResponse(res, { status: "success", message: `Branch '${branch.name}' deleted successfully.`, data: { id: String(branch._id) } });
});
