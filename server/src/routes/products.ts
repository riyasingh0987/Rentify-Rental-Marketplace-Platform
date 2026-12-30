import { Router } from "express";
import mongoose from "mongoose";
import { z } from "zod";
import { asyncRoute, HttpError, parseBody, pathParam, requireAuthUser } from "../lib/http.ts";
import { requireAdmin, requireAuth } from "../middleware/auth.ts";
import { Booking } from "../models/booking.ts";
import { Product } from "../models/product.ts";

const router = Router();
const categories = [
  "Electronics",
  "Cameras",
  "Computers",
  "Gaming",
  "Home",
  "Music",
  "Sports",
  "Travel",
  "Tools",
  "Other",
] as const;
const productFields = z.object({
  title: z.string().trim().min(3).max(100),
  description: z.string().trim().min(20).max(3000),
  category: z.enum(categories),
  brand: z.string().trim().max(60).optional(),
  condition: z.enum(["new", "like_new", "good", "fair"]),
  pricePerDay: z.number().positive().max(500000),
  securityDeposit: z.number().min(0).max(5000000),
  minDays: z.number().int().min(1).max(90),
  maxDays: z.number().int().min(1).max(180),
  city: z.string().trim().min(2).max(60),
  neighborhood: z.string().trim().min(2).max(80),
  imageUrl: z
    .string()
    .url()
    .max(2048)
    .refine((value) => /^https:\/\//i.test(value), "Use an HTTPS image URL.")
    .or(z.literal(""))
    .optional(),
});
const createProductSchema = productFields.refine((value) => value.maxDays >= value.minDays, {
  path: ["maxDays"],
  message: "Maximum duration must be at least the minimum duration.",
});
const updateProductSchema = productFields.partial().extend({
  status: z.enum(["active", "paused"]).optional(),
});

function isValidId(id: string) {
  if (!mongoose.isValidObjectId(id)) {
    throw new HttpError(400, "INVALID_ID", "The requested ID is not valid.");
  }
}

router.get(
  "/mine",
  requireAuth,
  asyncRoute(async (request, response) => {
    const auth = requireAuthUser(request);
    const products = await Product.find({ owner: auth.userId })
      .populate("owner", "name")
      .sort({ createdAt: -1 });
    response.json({ products });
  }),
);

router.get(
  "/",
  asyncRoute(async (request, response) => {
    const search = String(request.query.search ?? "").trim().slice(0, 100);
    const city = String(request.query.city ?? "").trim().slice(0, 60);
    const category = String(request.query.category ?? "");
    const minPrice = Number(request.query.minPrice ?? 0);
    const maxPrice = Number(request.query.maxPrice ?? 500000);
    const page = Math.max(1, Number(request.query.page ?? 1) || 1);
    const limit = Math.min(40, Math.max(1, Number(request.query.limit ?? 16) || 16));
    const sort = String(request.query.sort ?? "newest");

    if (category && !categories.includes(category as (typeof categories)[number])) {
      throw new HttpError(400, "INVALID_CATEGORY", "Choose a valid product category.");
    }
    if (!Number.isFinite(minPrice) || !Number.isFinite(maxPrice) || minPrice < 0 || maxPrice < minPrice) {
      throw new HttpError(400, "INVALID_PRICE_FILTER", "Enter a valid rental price range.");
    }

    const filter: Record<string, unknown> = {
      status: "active",
      pricePerDay: { $gte: minPrice, $lte: maxPrice },
    };
    if (city) filter.city = new RegExp(city.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "i");
    if (category) filter.category = category;
    if (search) {
      const safeSearch = search.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      filter.$or = [
        { title: new RegExp(safeSearch, "i") },
        { description: new RegExp(safeSearch, "i") },
        { category: new RegExp(safeSearch, "i") },
        { neighborhood: new RegExp(safeSearch, "i") },
      ];
    }

    const sortOption: Record<string, 1 | -1> =
      sort === "price_asc"
        ? { pricePerDay: 1 as const }
        : sort === "price_desc"
          ? { pricePerDay: -1 as const }
          : { createdAt: -1 as const };
    const [products, total] = await Promise.all([
      Product.find(filter)
        .populate("owner", "name")
        .sort(sortOption)
        .skip((page - 1) * limit)
        .limit(limit),
      Product.countDocuments(filter),
    ]);

    response.json({ products, page, limit, total, pages: Math.ceil(total / limit) });
  }),
);

router.post(
  "/",
  requireAuth,
  asyncRoute(async (request, response) => {
    const auth = requireAuthUser(request);
    const input = parseBody(createProductSchema, request.body);
    const product = await Product.create({ ...input, owner: auth.userId });
    response.status(201).json({ product });
  }),
);

router.get(
  "/:id",
  asyncRoute(async (request, response) => {
    const id = pathParam(request, "id");
    isValidId(id);
    const product = await Product.findOne({ _id: id, status: "active" }).populate("owner", "name");
    if (!product) throw new HttpError(404, "PRODUCT_NOT_FOUND", "This listing is not available.");
    response.json({ product });
  }),
);

router.patch(
  "/:id",
  requireAuth,
  asyncRoute(async (request, response) => {
    const id = pathParam(request, "id");
    isValidId(id);
    const auth = requireAuthUser(request);
    const input = parseBody(updateProductSchema, request.body);
    const product = await Product.findById(id);
    if (!product) throw new HttpError(404, "PRODUCT_NOT_FOUND", "This listing was not found.");
    if (String(product.owner) !== auth.userId) {
      throw new HttpError(403, "FORBIDDEN", "Only the listing owner can edit this item.");
    }
    if (Object.keys(input).length === 0) {
      throw new HttpError(400, "EMPTY_UPDATE", "Provide at least one listing change.");
    }
    const hasContentChange = Object.keys(input).some((key) => key !== "status");
    if (input.status === "active" && !["active", "paused"].includes(product.status)) {
      throw new HttpError(409, "LISTING_NOT_APPROVED", "Only an approved listing can be reactivated.");
    }
    if (input.minDays !== undefined || input.maxDays !== undefined) {
      const minDays = input.minDays ?? product.minDays;
      const maxDays = input.maxDays ?? product.maxDays;
      if (maxDays < minDays) {
        throw new HttpError(400, "INVALID_DURATION", "Maximum duration must be at least the minimum.");
      }
    }
    Object.assign(product, input);
    if (hasContentChange && product.status === "active") product.status = "pending_review";
    await product.save();
    response.json({ product });
  }),
);

router.delete(
  "/:id",
  requireAuth,
  asyncRoute(async (request, response) => {
    const id = pathParam(request, "id");
    isValidId(id);
    const auth = requireAuthUser(request);
    const product = await Product.findById(id);
    if (!product) throw new HttpError(404, "PRODUCT_NOT_FOUND", "This listing was not found.");
    if (String(product.owner) !== auth.userId) {
      throw new HttpError(403, "FORBIDDEN", "Only the listing owner can remove this item.");
    }
    const activeBooking = await Booking.exists({
      product: product._id,
      status: { $in: ["pending", "approved", "active"] },
    });
    if (activeBooking) {
      throw new HttpError(409, "LISTING_HAS_BOOKINGS", "Resolve open rentals before removing this listing.");
    }
    await product.deleteOne();
    response.status(204).end();
  }),
);

router.get(
  "/admin/review",
  requireAuth,
  requireAdmin,
  asyncRoute(async (_request, response) => {
    const products = await Product.find({ status: "pending_review" })
      .populate("owner", "name email")
      .sort({ createdAt: 1 });
    response.json({ products });
  }),
);

router.patch(
  "/admin/:id/status",
  requireAuth,
  requireAdmin,
  asyncRoute(async (request, response) => {
    const id = pathParam(request, "id");
    isValidId(id);
    const input = parseBody(z.object({ status: z.enum(["active", "rejected"]) }), request.body);
    const product = await Product.findByIdAndUpdate(
      id,
      { status: input.status },
      { new: true, runValidators: true },
    );
    if (!product) throw new HttpError(404, "PRODUCT_NOT_FOUND", "This listing was not found.");
    response.json({ product });
  }),
);

export default router;
