import mongoose from "mongoose";
import app from "./app.ts";
import { bootstrapAdmin } from "./lib/bootstrap-admin.ts";
import { config } from "./config.ts";

await mongoose.connect(config.MONGODB_URI, {
  serverSelectionTimeoutMS: 5000,
});
await bootstrapAdmin();

const server = app.listen(config.PORT, () => {
  console.info(`Rentify API listening on http://127.0.0.1:${config.PORT}`);
});

function shutdown() {
  server.close(() => {
    void mongoose.disconnect().then(() => process.exit(0));
  });
}

process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);
