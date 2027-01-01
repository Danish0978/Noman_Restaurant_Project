import bcrypt from "bcryptjs";
import jwt, { SignOptions } from "jsonwebtoken";
import { Request, Response } from "express";
import User from "../models/User";
import { asyncHandler, sendError } from "../utils/controller";
import { sendResponse } from "../utils/response";
import { AuthenticatedRequest } from "../middleware/auth";

const tokenExpiry = (process.env.JWT_EXPIRES_IN || "7d") as SignOptions["expiresIn"];

function safeUser(user: any): Record<string, unknown> {
  const value = user?.toObject ? user.toObject() : { ...user };
  delete value.password;
  value.id = String(value._id ?? value.id);
  value._id = value.id;
  return value;
}

function issueToken(user: any): string {
  const jwtSecret = process.env.JWT_SECRET;
  if (!jwtSecret) throw new Error("JWT_SECRET must be configured before issuing authentication tokens.");
  return jwt.sign(
    { id: String(user._id), email: user.email, role: user.role, restaurantName: user.restaurantName },
    jwtSecret,
    { expiresIn: tokenExpiry },
  );
}

function setAuthCookie(res: Response, token: string): void {
  res.cookie("token", token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    maxAge: 7 * 24 * 60 * 60 * 1000,
  });
}

export const registerUser = asyncHandler(async (req: Request, res: Response) => {
  const { name, email, password, restaurantName, resName } = req.body ?? {};
  if (!name || !email || !password) return sendError(res, "Please provide name, email, and password.");
  const normalizedEmail = String(email).trim().toLowerCase();
  if (await User.exists({ email: normalizedEmail })) {
    return sendError(res, "A user with this email address already exists.", 409);
  }

  const user = await User.create({
    name: String(name).trim(),
    email: normalizedEmail,
    password: String(password),
    restaurantName: String(restaurantName || resName || "My Restaurant").trim(),
    role: "owner",
  });
  const token = issueToken(user);
  setAuthCookie(res, token);
  return sendResponse(res, {
    status: "success",
    httpCode: 201,
    message: "User registered successfully.",
    data: { token, user: safeUser(user) },
  });
});

export const loginUser = asyncHandler(async (req: Request, res: Response) => {
  const { email, password } = req.body ?? {};
  if (!email || !password) return sendError(res, "Please provide email and password.");

  const user = await User.findOne({ email: String(email).trim().toLowerCase() }).select("+password");
  if (!user || !(await bcrypt.compare(String(password), user.password))) {
    return sendError(res, "Invalid email or password.", 401);
  }
  if (!user.isActive) return sendError(res, "Your account has been deactivated. Please contact support.", 403);

  const token = issueToken(user);
  setAuthCookie(res, token);
  return sendResponse(res, {
    status: "success",
    message: "Login successful.",
    data: { token, user: safeUser(user) },
  });
});

export const getCurrentUser = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
  if (!req.user) return sendError(res, "User not authenticated.", 401);
  return sendResponse(res, { status: "success", data: { user: safeUser(req.user) } });
});

export const logoutUser = asyncHandler(async (_req: Request, res: Response) => {
  res.clearCookie("token");
  res.clearCookie("restotap_token");
  return sendResponse(res, { status: "success", message: "Logout successful.", data: null });
});
