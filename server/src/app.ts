import cookieParser from "cookie-parser";
import cors from "cors";
import express from "express";
import { rateLimit } from "express-rate-limit";
import helmet from "helmet";
import { config } from "./config.ts";
import { sendError } from "./lib/http.ts";
import authRouter from "./routes/auth.ts";
import bookingRouter from "./routes/bookings.ts";
import dashboardRouter from "./routes/dashboard.ts";
import productRouter from "./routes/products.ts";
import wishlistRouter from "./routes/wishlist.ts";
import mongoose from "mongoose";

const app = express();

app.disable("x-powered-by");
app.use(helmet());
app.use(cors({ origin: config.CLIENT_ORIGIN, credentials: true }));
app.use(express.json({ limit: "1mb" }));
app.use(cookieParser());

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 12,
  standardHeaders: "draft-8",
  legacyHeaders: false,
});

app.get("/health", (_request, response) => {
  const connected = mongoose.connection.readyState === 1;
  response.status(connected ? 200 : 503).json({
    status: connected ? "ok" : "unavailable",
    database: connected ? "connected" : "disconnected",
  });
});

app.use("/api/auth", authLimiter, authRouter);
app.use("/api/products", productRouter);
app.use("/api/bookings", bookingRouter);
app.use("/api/dashboard", dashboardRouter);
app.use("/api/wishlist", wishlistRouter);

app.use((_request, response) => {
  response.status(404).json({ error: { code: "NOT_FOUND", message: "That API route does not exist." } });
});
app.use(sendError);

export default app;
