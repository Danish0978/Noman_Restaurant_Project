import { Router } from "express";
import {
  listTables,
  getTableById,
  createTable,
  updateTable,
  deleteTable,
  seedTables,
} from "../controllers/tableController";

const router = Router();

// Seed initial sample tables (useful for testing/resetting data)
router.post("/seed", seedTables);

// List all tables (with optional query filters: ?status=available&search=2&sortBy=capacity)
router.get("/", listTables);
router.post("/search", listTables);

// Get single table by ID
router.get("/:id", getTableById);

// Create new table
router.post("/", createTable);

// Update table by ID
router.patch("/:id", updateTable);
router.put("/:id", updateTable);

// Delete table by ID
router.delete("/:id", deleteTable);

export default router;
