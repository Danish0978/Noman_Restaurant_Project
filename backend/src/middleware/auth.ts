import { Request, Response, NextFunction } from "express";
import jwt from "jsonwebtoken";
import User from "../models/User";
import { IUser, AuthTokenPayload } from "../types";
import { asyncHandler, sendError } from "../utils/controller";

export interface AuthenticatedRequest extends Request {
  user?: IUser;
}

export const authenticateToken = asyncHandler(async (request: Request, res: Response, next: NextFunction) => {
  const req = request as AuthenticatedRequest;
  const authHeader = req.headers.authorization;
  const rawHeaderToken = req.headers["x-auth-token"] ?? req.headers.token;
  const queryToken = req.query.token;
  const cookieToken = req.cookies?.restotap_token ?? req.cookies?.token;
  const token = authHeader?.startsWith("Bearer ")
    ? authHeader.slice(7)
    : authHeader || rawHeaderToken || queryToken || cookieToken;

  if (typeof token !== "string" || !token) {
    sendError(res, "Authentication token missing. Please send an Authorization bearer token.", 401);
    return;
  }

  const jwtSecret = process.env.JWT_SECRET;
  if (!jwtSecret) {
    sendError(res, "JWT_SECRET is not configured on the server.", 500);
    return;
  }

  try {
    const decoded = jwt.verify(token, jwtSecret) as AuthTokenPayload;
    const user = await User.findById(decoded.id).lean();
    if (!user) {
      sendError(res, "The user belonging to this token no longer exists.", 401);
      return;
    }
    if (!user.isActive) {
      sendError(res, "Your account has been deactivated. Please contact support.", 403);
      return;
    }

    req.user = {
      ...user,
      id: String(user._id),
      _id: String(user._id),
      createdAt: new Date(user.createdAt).toISOString(),
      updatedAt: new Date(user.updatedAt).toISOString(),
    } as unknown as IUser;
    return next();
  } catch {
    sendError(res, "Invalid or expired token. Please log in again to get a fresh token.", 401);
  }
});
