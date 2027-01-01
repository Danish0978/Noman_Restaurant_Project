import { Router } from "express";
import {
  listBranches,
  getBranchById,
  createBranch,
  updateBranch,
  deleteBranch,
} from "../controllers/branchController";

const router = Router();

// RestoTap alias: /all
router.get("/all", listBranches);

// List all branches
router.get("/", listBranches);
router.post("/search", listBranches);

// Get single branch
router.get("/:id", getBranchById);

// Create branch
router.post("/", createBranch);

// Update branch
router.patch("/:id", updateBranch);
router.put("/:id", updateBranch);

// Delete branch
router.delete("/:id", deleteBranch);

export default router;
