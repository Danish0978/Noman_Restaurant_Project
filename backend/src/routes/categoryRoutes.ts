import { Router } from "express";
import {
  listCategories,
  getCategoryById,
  createCategory,
  updateCategory,
  deleteCategory,
} from "../controllers/categoryController";

const router = Router();

// List all categories (supports ?type=product|ingredient&search=...&getAll=true)
router.get("/", listCategories);
router.post("/search", listCategories);

// Get single category
router.get("/:id", getCategoryById);

// Create category
router.post("/", createCategory);

// Update category
router.patch("/:id", updateCategory);
router.put("/:id", updateCategory);

// Delete category
router.delete("/:id", deleteCategory);

export default router;
