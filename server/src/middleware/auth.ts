import type { RequestHandler } from "express";
import jwt from "jsonwebtoken";
import { config } from "../config.ts";
import { HttpError } from "../lib/http.ts";
import { User } from "../models/user.ts";
import { asyncRoute } from "../lib/http.ts";

export const requireAuth: RequestHandler = asyncRoute(async (request, _response, next) => {
  const token = request.cookies?.rentify_token;
  if (!token) {
    throw new HttpError(401, "UNAUTHENTICATED", "Please sign in to continue.");
  }

  let claims: jwt.JwtPayload;
  try {
    const verified = jwt.verify(token, config.JWT_SECRET);
    if (typeof verified === "string" || typeof verified.sub !== "string") {
      throw new HttpError(401, "INVALID_SESSION", "Your session is invalid. Please sign in again.");
    }
    claims = verified;
  } catch (error) {
    if (error instanceof HttpError) throw error;
    throw new HttpError(401, "INVALID_SESSION", "Your session has expired. Please sign in again.");
  }

  const user = await User.findById(claims.sub).select("_id role isActive");
  if (!user || !user.isActive) {
    throw new HttpError(401, "INVALID_SESSION", "This account cannot access the marketplace.");
  }

  request.auth = { userId: user._id.toString(), role: user.role };
  next();
});

export const requireAdmin: RequestHandler = (request, _response, next) => {
  if (request.auth?.role !== "admin") {
    next(new HttpError(403, "FORBIDDEN", "Administrator access is required."));
    return;
  }
  next();
};
