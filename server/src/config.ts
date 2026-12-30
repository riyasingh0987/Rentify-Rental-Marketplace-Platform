import "dotenv/config";
import { z } from "zod";

const configSchema = z.object({
  MONGODB_URI: z.string().url(),
  JWT_SECRET: z.string().min(32),
  CLIENT_ORIGIN: z.string().url().default("http://localhost:3000"),
  PORT: z.coerce.number().int().positive().default(4000),
  BOOTSTRAP_ADMIN_EMAIL: z.string().email().optional(),
  BOOTSTRAP_ADMIN_PASSWORD: z.string().min(12).optional(),
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
});

const parsedConfig = configSchema.safeParse(process.env);

if (!parsedConfig.success) {
  throw new Error(
    `Invalid server configuration: ${parsedConfig.error.issues
      .map((issue) => `${issue.path.join(".")}: ${issue.message}`)
      .join("; ")}`,
  );
}

if (
  Boolean(parsedConfig.data.BOOTSTRAP_ADMIN_EMAIL) !==
  Boolean(parsedConfig.data.BOOTSTRAP_ADMIN_PASSWORD)
) {
  throw new Error(
    "BOOTSTRAP_ADMIN_EMAIL and BOOTSTRAP_ADMIN_PASSWORD must be configured together.",
  );
}

export const config = parsedConfig.data;
