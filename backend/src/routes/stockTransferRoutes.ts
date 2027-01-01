import { Router } from "express";
import {
  fulfillStockTransfer,
  getStockTransferById,
  listStockTransfers,
  pushStockTransfer,
  rejectStockTransfer,
  requestStockTransfer,
} from "../controllers/stockTransferController";

const router = Router();

router.get("/", listStockTransfers);
router.post("/search", listStockTransfers);
router.post("/push", pushStockTransfer);
router.post("/request", requestStockTransfer);
router.patch("/:id/fulfill", fulfillStockTransfer);
router.patch("/:id/reject", rejectStockTransfer);
router.get("/:id", getStockTransferById);

export default router;
