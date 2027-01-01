import { Router } from "express";
import {
  listIngredients,
  getIngredientById,
  createIngredient,
  updateIngredient,
  deleteIngredient,
} from "../controllers/ingredientController";

const router = Router();

// List all ingredients (supports ?category=...&search=...&getAll=true)
router.get("/", listIngredients);
router.post("/search", listIngredients);

// Get single ingredient
router.get("/:id", getIngredientById);

// Create ingredient
router.post("/", createIngredient);

// Update ingredient
router.patch("/:id", updateIngredient);
router.put("/:id", updateIngredient);

// Delete ingredient
router.delete("/:id", deleteIngredient);

export default router;
