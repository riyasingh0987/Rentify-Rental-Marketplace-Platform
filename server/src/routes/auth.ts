import { Router } from "express";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import { z } from "zod";
import { config } from "../config.ts";
import { asyncRoute, HttpError, parseBody } from "../lib/http.ts";
import { requireAuth } from "../middleware/auth.ts";
import { User } from "../models/user.ts";

const router = Router();
const credentialsSchema = z.object({
  email: z.string().email().max(254).transform((email) => email.toLowerCase()),
  password: z.string().min(12).max(128),
});
const registrationSchema = credentialsSchema.extend({
  name: z.string().trim().min(2).max(80),
});

function publicUser(user: { _id: unknown; name: string; email: string; role: string }) {
  return { id: String(user._id), name: user.name, email: user.email, role: user.role };
}

function issueSession(user: { _id: unknown; name: string; email: string; role: string }, response: import("express").Response) {
  const token = jwt.sign(
    { role: user.role },
    config.JWT_SECRET,
    { subject: String(user._id), expiresIn: "7d" },
  );
  response.cookie("rentify_token", token, {
    httpOnly: true,
    secure: config.NODE_ENV === "production",
    sameSite: "lax",
    path: "/api",
    maxAge: 7 * 24 * 60 * 60 * 1000,
  });
  response.json({ user: publicUser(user) });
}

router.post(
  "/register",
  asyncRoute(async (request, response) => {
    const input = parseBody(registrationSchema, request.body);
    const passwordHash = await bcrypt.hash(input.password, 12);
    const user = await User.create({
      name: input.name,
      email: input.email,
      passwordHash,
    });
    response.status(201);
    issueSession(user, response);
  }),
);

router.post(
  "/login",
  asyncRoute(async (request, response) => {
    const input = parseBody(credentialsSchema, request.body);
    const user = await User.findOne({ email: input.email }).select("+passwordHash");
    if (!user || !user.isActive || !(await bcrypt.compare(input.password, user.passwordHash))) {
      throw new HttpError(401, "INVALID_CREDENTIALS", "Email or password is incorrect.");
    }
    issueSession(user, response);
  }),
);

router.post("/logout", (_request, response) => {
  response.clearCookie("rentify_token", {
    httpOnly: true,
    secure: config.NODE_ENV === "production",
    sameSite: "lax",
    path: "/api",
  });
  response.status(204).end();
});

router.get(
  "/me",
  requireAuth,
  asyncRoute(async (request, response) => {
    const auth = request.auth;
    if (!auth) throw new HttpError(401, "UNAUTHENTICATED", "Please sign in to continue.");
    const user = await User.findById(auth.userId).select("name email role");
    if (!user) throw new HttpError(401, "INVALID_SESSION", "Please sign in again.");
    response.json({ user: publicUser(user) });
  }),
);

export default router;
