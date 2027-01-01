import { Router } from "express";
import { registerUser, loginUser, getCurrentUser, logoutUser } from "../controllers/authController";
import { authenticateToken } from "../middleware/auth";

const router = Router();

// Registration
router.post("/register", registerUser);

// Login always uses an explicit action path.
router.post("/login", loginUser);

// Authenticated current user profile
router.get("/profile", authenticateToken, getCurrentUser);

// Logout changes authentication state, so it is POST-only.
router.post("/logout", logoutUser);

export default router;
