import { Router } from "express";
import { listKitchenAlerts, listKitchenStock, updateKitchenReorderLevel } from "../controllers/kitchenController";

const router = Router();

router.get("/:branchId/stock", listKitchenStock);
router.post("/:branchId/stock/search", listKitchenStock);
router.get("/:branchId/alerts", listKitchenAlerts);
router.post("/:branchId/alerts/search", listKitchenAlerts);
router.patch("/:branchId/stock/:ingredientId/reorder-level", updateKitchenReorderLevel);

export default router;
