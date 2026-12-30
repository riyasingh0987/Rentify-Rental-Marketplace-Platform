import { Router } from "express";
import { z } from "zod";
import { asyncRoute, HttpError, parseBody, pathParam, requireAuthUser } from "../lib/http.ts";
import { requireAdmin, requireAuth } from "../middleware/auth.ts";
import { Booking } from "../models/booking.ts";
import { Product } from "../models/product.ts";
import { User } from "../models/user.ts";
import { Wishlist } from "../models/wishlist.ts";

const router = Router();

router.get(
  "/customer",
  requireAuth,
  asyncRoute(async (request, response) => {
    const auth = requireAuthUser(request);
    const [bookings, wishlist] = await Promise.all([
      Booking.find({ renter: auth.userId })
        .populate("product", "title category city neighborhood imageUrl")
        .populate("owner", "name")
        .sort({ createdAt: -1 }),
      Wishlist.findOne({ user: auth.userId }).populate("products", "title category city neighborhood imageUrl pricePerDay status"),
    ]);
    const today = new Date(new Date().setUTCHours(0, 0, 0, 0));
    const active = bookings.filter((booking) => booking.status === "active").length;
    const upcoming = bookings.filter(
      (booking) => ["pending", "approved"].includes(booking.status) && booking.startDate >= today,
    ).length;
    const completedRentalValue = bookings
      .filter((booking) => booking.status === "completed")
      .reduce((sum, booking) => sum + booking.rentalTotal, 0);

    response.json({
      stats: {
        bookings: bookings.length,
        upcoming,
        active,
        completedRentalValue,
      },
      bookings,
      wishlist: wishlist?.products ?? [],
    });
  }),
);

router.get(
  "/owner",
  requireAuth,
  asyncRoute(async (request, response) => {
    const auth = requireAuthUser(request);
    const [products, bookings] = await Promise.all([
      Product.find({ owner: auth.userId }).sort({ createdAt: -1 }),
      Booking.find({ owner: auth.userId })
        .populate("product", "title category city imageUrl")
        .populate("renter", "name email")
        .sort({ createdAt: -1 }),
    ]);
    const completedRentalValue = bookings
      .filter((booking) => booking.status === "completed")
      .reduce((sum, booking) => sum + booking.rentalTotal, 0);
    response.json({
      stats: {
        listings: products.length,
        pendingReview: products.filter((product) => product.status === "pending_review").length,
        pendingRequests: bookings.filter((booking) => booking.status === "pending").length,
        activeRentals: bookings.filter((booking) => booking.status === "active").length,
        completedRentalValue,
      },
      products,
      bookings,
    });
  }),
);

router.get(
  "/admin",
  requireAuth,
  requireAdmin,
  asyncRoute(async (_request, response) => {
    const [users, products, bookings, pendingListings, pendingBookings, recentUsers] = await Promise.all([
      User.countDocuments(),
      Product.countDocuments(),
      Booking.countDocuments(),
      Product.countDocuments({ status: "pending_review" }),
      Booking.countDocuments({ status: "pending" }),
      User.find().select("name email role isActive createdAt").sort({ createdAt: -1 }).limit(50),
    ]);
    response.json({
      stats: { users, products, bookings, pendingListings, pendingBookings },
      recentUsers,
    });
  }),
);

router.get(
  "/admin/users",
  requireAuth,
  requireAdmin,
  asyncRoute(async (request, response) => {
    const page = Math.max(1, Number(request.query.page ?? 1) || 1);
    const limit = Math.min(100, Math.max(1, Number(request.query.limit ?? 50) || 50));
    const [users, total] = await Promise.all([
      User.find().select("name email role isActive createdAt").sort({ createdAt: -1 }).skip((page - 1) * limit).limit(limit),
      User.countDocuments(),
    ]);
    response.json({ users, page, limit, total });
  }),
);

router.patch(
  "/admin/users/:id",
  requireAuth,
  requireAdmin,
  asyncRoute(async (request, response) => {
    const id = pathParam(request, "id");
    if (!/^[a-f\d]{24}$/i.test(id)) {
      throw new HttpError(400, "INVALID_ID", "The requested user ID is not valid.");
    }
    if (id === requireAuthUser(request).userId) {
      throw new HttpError(400, "SELF_UPDATE", "You cannot suspend your own administrator account.");
    }
    const body = parseBody(z.object({ isActive: z.boolean() }), request.body);
    const user = await User.findByIdAndUpdate(
      id,
      { isActive: body.isActive },
      { new: true, runValidators: true },
    ).select("name email role isActive createdAt");
    if (!user) throw new HttpError(404, "USER_NOT_FOUND", "This user was not found.");
    response.json({ user });
  }),
);

router.get(
  "/admin/products",
  requireAuth,
  requireAdmin,
  asyncRoute(async (request, response) => {
    const status = String(request.query.status ?? "");
    const filter = status ? { status } : {};
    const products = await Product.find(filter)
      .populate("owner", "name email")
      .sort({ createdAt: -1 })
      .limit(250);
    response.json({ products });
  }),
);

export default router;
