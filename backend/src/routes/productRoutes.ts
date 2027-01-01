import { Router } from "express";
import {
  listProducts,
  listDealProducts,
  getProductById,
  createProduct,
  updateProduct,
  deleteProduct,
} from "../controllers/productController";

const router = Router();

// List all products (supports ?category=...&search=...&isSpecific=true|false&sortBy=...&sortOrder=...&getAll=true)
router.get("/", listProducts);
router.post("/search", listProducts);

// List deal products
router.get("/deal", listDealProducts);
router.post("/deal/search", listDealProducts);

// Get single product
router.get("/:id", getProductById);

// Create product
router.post("/", createProduct);

// Update product
router.patch("/:id", updateProduct);
router.put("/:id", updateProduct);

// Delete product
router.delete("/:id", deleteProduct);

export default router;
