import { Router } from "express";
import {
  addWarehousePurchase,
  createWarehouse,
  deleteWarehouse,
  getWarehouseById,
  listWarehouseIngredients,
  listWarehousePurchases,
  listWarehouses,
  removeWarehouseStock,
  updateWarehouse,
} from "../controllers/warehouseController";

const router = Router();

router.get("/", listWarehouses);
router.post("/search", listWarehouses);
router.post("/", createWarehouse);
router.get("/:warehouseId/ingredients", listWarehouseIngredients);
router.post("/:warehouseId/ingredients/search", listWarehouseIngredients);
router.get("/:warehouseId/purchases", listWarehousePurchases);
router.post("/:warehouseId/purchases/search", listWarehousePurchases);
router.post("/:warehouseId/purchases", addWarehousePurchase);
router.post("/:warehouseId/stock/remove", removeWarehouseStock);
router.get("/:id", getWarehouseById);
router.patch("/:id", updateWarehouse);
router.put("/:id", updateWarehouse);
router.delete("/:id", deleteWarehouse);

export default router;
