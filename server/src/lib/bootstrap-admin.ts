import bcrypt from "bcryptjs";
import { config } from "../config.ts";
import { User } from "../models/user.ts";

export async function bootstrapAdmin() {
  if (!config.BOOTSTRAP_ADMIN_EMAIL || !config.BOOTSTRAP_ADMIN_PASSWORD) return;

  const email = config.BOOTSTRAP_ADMIN_EMAIL.toLowerCase();
  const existing = await User.findOne({ email }).select("+passwordHash");
  if (existing) {
    if (existing.role !== "admin") {
      throw new Error("The configured bootstrap admin email belongs to a non-admin account.");
    }
    return;
  }

  await User.create({
    name: "Rentify Administrator",
    email,
    passwordHash: await bcrypt.hash(config.BOOTSTRAP_ADMIN_PASSWORD, 12),
    role: "admin",
  });
}
