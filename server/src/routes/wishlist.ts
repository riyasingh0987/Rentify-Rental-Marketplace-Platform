import { Router } from "express";
import mongoose from "mongoose";
import { asyncRoute, HttpError, pathParam, requireAuthUser } from "../lib/http.ts";
import { requireAuth } from "../middleware/auth.ts";
import { Product } from "../models/product.ts";
import { Wishlist } from "../models/wishlist.ts";

const router = Router();

router.get(
  "/",
  (request, response, next) => {
    if (!request.cookies?.rentify_token) {
      response.json({ products: [] });
      return;
    }
    next();
  },
  requireAuth,
  asyncRoute(async (request, response) => {
    const auth = requireAuthUser(request);
    const wishlist = await Wishlist.findOne({ user: auth.userId }).populate(
      "products",
      "title category city neighborhood imageUrl pricePerDay status",
    );
    response.json({ products: wishlist?.products ?? [] });
  }),
);

router.put(
  "/:productId",
  requireAuth,
  asyncRoute(async (request, response) => {
    const auth = requireAuthUser(request);
    const productId = pathParam(request, "productId");
    if (!mongoose.isValidObjectId(productId)) {
      throw new HttpError(400, "INVALID_ID", "The listing ID is not valid.");
    }
    const product = await Product.findOne({ _id: productId, status: "active" });
    if (!product) throw new HttpError(404, "PRODUCT_NOT_FOUND", "This listing is not available.");
    const wishlist = await Wishlist.findOneAndUpdate(
      { user: auth.userId },
      { $addToSet: { products: product._id } },
      { upsert: true, new: true, setDefaultsOnInsert: true },
    ).populate("products", "title category city neighborhood imageUrl pricePerDay status");
    response.json({ products: wishlist.products });
  }),
);

router.delete(
  "/:productId",
  requireAuth,
  asyncRoute(async (request, response) => {
    const auth = requireAuthUser(request);
    const productId = pathParam(request, "productId");
    if (!mongoose.isValidObjectId(productId)) {
      throw new HttpError(400, "INVALID_ID", "The listing ID is not valid.");
    }
    const wishlist = await Wishlist.findOneAndUpdate(
      { user: auth.userId },
      { $pull: { products: new mongoose.Types.ObjectId(productId) } },
      { new: true, upsert: true, setDefaultsOnInsert: true },
    ).populate("products", "title category city neighborhood imageUrl pricePerDay status");
    response.json({ products: wishlist.products });
  }),
);

export default router;
