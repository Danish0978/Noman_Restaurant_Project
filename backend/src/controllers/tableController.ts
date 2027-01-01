import { Request, Response } from "express";
import Table from "../models/Table";
import { apiDocument, asyncHandler, escapeRegex, parsePagination, requestFilters, sendError, sendList } from "../utils/controller";
import { sendResponse } from "../utils/response";

const allowedStatuses = new Set(["available", "reserved", "occupied"]);
const sortableFields = new Set(["tableNumber", "capacity", "status", "createdAt", "updatedAt"]);
const starterTables = [
  { tableNumber: 1, capacity: 2, status: "available", image: "https://images.unsplash.com/photo-1517248135467-4c7edcad34c4?w=500&auto=format&fit=crop&q=60", notes: "Window side, romantic couple table" },
  { tableNumber: 2, capacity: 4, status: "occupied", image: "https://images.unsplash.com/photo-1550966871-3ed3cdb5ed0c?w=500&auto=format&fit=crop&q=60", notes: "Center hall table", reservedBy: "John Doe" },
  { tableNumber: 3, capacity: 6, status: "reserved", image: "https://images.unsplash.com/photo-1578474846511-04ba529f0b88?w=500&auto=format&fit=crop&q=60", notes: "VIP family corner", reservedBy: "Ali Khan", reservationTime: new Date(Date.now() + 2 * 60 * 60 * 1000) },
  { tableNumber: 4, capacity: 4, status: "available", image: "https://images.unsplash.com/photo-1555396273-367ea4eb4db5?w=500&auto=format&fit=crop&q=60", notes: "Near kitchen entrance" },
  { tableNumber: 5, capacity: 8, status: "available", image: "https://images.unsplash.com/photo-1544025162-d76694265947?w=500&auto=format&fit=crop&q=60", notes: "Executive large group table" },
];

async function tableStats() {
  const [stats] = await Table.aggregate([
    { $match: { isActive: true } },
    {
      $group: {
        _id: null,
        totalTables: { $sum: 1 },
        availableCount: { $sum: { $cond: [{ $eq: ["$status", "available"] }, 1, 0] } },
        reservedCount: { $sum: { $cond: [{ $eq: ["$status", "reserved"] }, 1, 0] } },
        occupiedCount: { $sum: { $cond: [{ $eq: ["$status", "occupied"] }, 1, 0] } },
        totalCapacity: { $sum: "$capacity" },
      },
    },
  ]);
  return stats ?? { totalTables: 0, availableCount: 0, reservedCount: 0, occupiedCount: 0, totalCapacity: 0 };
}

export const listTables = asyncHandler(async (req: Request, res: Response) => {
  const { status, search, sortBy = "tableNumber", sortOrder = "asc" } = requestFilters(req);
  const { page, limit, getAll } = parsePagination(req, { page: 1, limit: 20, getAll: true });
  const filter: Record<string, any> = { isActive: true };
  if (typeof status === "string" && status !== "all") filter.status = status.trim().toLowerCase();
  if (typeof search === "string" && search.trim()) {
    const query = search.trim();
    const regex = new RegExp(escapeRegex(query), "i");
    const searchOr: Record<string, unknown>[] = [{ notes: regex }, { reservedBy: regex }];
    searchOr.push({ $expr: { $regexMatch: { input: { $toString: "$tableNumber" }, regex: escapeRegex(query), options: "i" } } });
    filter.$or = searchOr;
  }
  const field = sortableFields.has(String(sortBy)) ? String(sortBy) : "tableNumber";
  const sort = { [field]: String(sortOrder).toLowerCase() === "desc" ? -1 : 1 } as Record<string, 1 | -1>;
  const [rows, total, stats] = await Promise.all([
    Table.find(filter).sort(sort).skip(getAll ? 0 : (page - 1) * limit).limit(getAll ? 0 : limit).lean(),
    Table.countDocuments(filter),
    tableStats(),
  ]);
  const tables = rows.map(apiDocument);
  return sendList(res, tables, total, page, limit, getAll, "tables", { stats });
});

export const getTableById = asyncHandler(async (req: Request, res: Response) => {
  const table = await Table.findOne({ _id: req.params.id, isActive: true }).lean();
  if (!table) return sendError(res, `Table with ID '${req.params.id}' was not found.`, 404);
  const result = apiDocument(table);
  return sendResponse(res, { status: "success", data: result, extra: { table: result } });
});

export const createTable = asyncHandler(async (req: Request, res: Response) => {
  const tableNumber = Number(req.body?.tableNumber);
  const capacity = Number(req.body?.capacity ?? 4);
  const status = String(req.body?.status ?? "available").trim().toLowerCase();
  if (!Number.isInteger(tableNumber) || tableNumber < 1) return sendError(res, "Table number must be a positive integer.");
  if (!Number.isInteger(capacity) || capacity < 1 || capacity > 100) return sendError(res, "Capacity must be between 1 and 100 persons.");
  if (!allowedStatuses.has(status)) return sendError(res, "Status must be available, reserved, or occupied.");
  if (await Table.exists({ tableNumber, isActive: true })) return sendError(res, `Table #${tableNumber} already exists.`, 409);

  const table = await Table.create({
    tableNumber,
    capacity,
    status,
    image: req.body?.image ? String(req.body.image).trim() : "",
    notes: req.body?.notes ? String(req.body.notes).trim() : "",
    reservedBy: req.body?.reservedBy ? String(req.body.reservedBy).trim() : null,
    reservationTime: req.body?.reservationTime || null,
  });
  const result = apiDocument(table);
  return sendResponse(res, { status: "success", httpCode: 201, message: `Table #${table.tableNumber} created successfully.`, data: result, extra: { table: result } });
});

export const updateTable = asyncHandler(async (req: Request, res: Response) => {
  const updates: Record<string, unknown> = {};
  if (req.body?.tableNumber !== undefined) {
    const value = Number(req.body.tableNumber);
    if (!Number.isInteger(value) || value < 1) return sendError(res, "Table number must be a positive integer.");
    updates.tableNumber = value;
  }
  if (req.body?.capacity !== undefined) {
    const value = Number(req.body.capacity);
    if (!Number.isInteger(value) || value < 1 || value > 100) return sendError(res, "Capacity must be between 1 and 100 persons.");
    updates.capacity = value;
  }
  if (req.body?.status !== undefined) {
    const value = String(req.body.status).trim().toLowerCase();
    if (!allowedStatuses.has(value)) return sendError(res, "Status must be available, reserved, or occupied.");
    updates.status = value;
  }
  for (const field of ["image", "notes", "reservedBy", "reservationTime"]) {
    if (req.body?.[field] !== undefined) updates[field] = req.body[field] === "" ? null : req.body[field];
  }
  const table = await Table.findOneAndUpdate(
    { _id: req.params.id, isActive: true },
    { $set: updates },
    { new: true, runValidators: true },
  );
  if (!table) return sendError(res, `Table with ID '${req.params.id}' was not found.`, 404);
  const result = apiDocument(table);
  return sendResponse(res, { status: "success", message: `Table #${table.tableNumber} updated successfully.`, data: result, extra: { table: result } });
});

export const deleteTable = asyncHandler(async (req: Request, res: Response) => {
  const table = await Table.findOneAndUpdate({ _id: req.params.id, isActive: true }, { $set: { isActive: false } }, { new: true });
  if (!table) return sendError(res, `Table with ID '${req.params.id}' was not found.`, 404);
  return sendResponse(res, { status: "success", message: `Table #${table.tableNumber} deleted successfully.`, data: { id: String(table._id), tableNumber: table.tableNumber } });
});

export const seedTables = asyncHandler(async (_req: Request, res: Response) => {
  const result = await Table.bulkWrite(
    starterTables.map((table) => ({
      updateOne: {
        filter: { tableNumber: table.tableNumber, isActive: true },
        update: { $setOnInsert: table },
        upsert: true,
      },
    })),
  );
  const tables = await Table.find({ isActive: true }).sort({ tableNumber: 1 }).lean();
  return sendResponse(res, {
    status: "success",
    message: `Sample table setup complete; added ${result.upsertedCount ?? 0} missing tables.`,
    data: tables.map(apiDocument),
    extra: { tables: tables.map(apiDocument) },
  });
});
