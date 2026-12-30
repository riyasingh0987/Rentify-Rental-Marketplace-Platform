import { Router } from "express";
import mongoose from "mongoose";
import { z } from "zod";
import { asyncRoute, HttpError, parseBody, pathParam, requireAuthUser } from "../lib/http.ts";
import { requireAdmin, requireAuth } from "../middleware/auth.ts";
import { Booking } from "../models/booking.ts";
import { Product } from "../models/product.ts";

const router = Router();
const bookingSchema = z.object({
  productId: z.string().refine(mongoose.isValidObjectId, "Choose a valid listing."),
  startDate: z.coerce.date(),
  endDate: z.coerce.date(),
});

function isValidId(id: string) {
  if (!mongoose.isValidObjectId(id)) {
    throw new HttpError(400, "INVALID_ID", "The requested ID is not valid.");
  }
}

router.post(
  "/",
  requireAuth,
  asyncRoute(async (request, response) => {
    const auth = requireAuthUser(request);
    const input = parseBody(bookingSchema, request.body);
    const startDate = new Date(Date.UTC(
      input.startDate.getUTCFullYear(),
      input.startDate.getUTCMonth(),
      input.startDate.getUTCDate(),
    ));
    const endDate = new Date(Date.UTC(
      input.endDate.getUTCFullYear(),
      input.endDate.getUTCMonth(),
      input.endDate.getUTCDate(),
    ));
    if (endDate < startDate || startDate < new Date(new Date().setUTCHours(0, 0, 0, 0))) {
      throw new HttpError(400, "INVALID_DATES", "Choose valid rental dates starting today or later.");
    }

    const product = await Product.findOne({ _id: input.productId, status: "active" }).select(
      "+reservations",
    );
    if (!product) throw new HttpError(404, "PRODUCT_NOT_FOUND", "This listing is not available.");
    if (String(product.owner) === auth.userId) {
      throw new HttpError(400, "OWN_LISTING", "You cannot request to rent your own listing.");
    }

    const rentalDays = Math.floor((endDate.getTime() - startDate.getTime()) / 86_400_000) + 1;
    if (rentalDays < product.minDays || rentalDays > product.maxDays) {
      throw new HttpError(
        400,
        "INVALID_DURATION",
        `This listing can be rented for ${product.minDays}–${product.maxDays} days.`,
      );
    }

    const booking = await Booking.create({
      product: product._id,
      renter: auth.userId,
      owner: product.owner,
      startDate,
      endDate,
      rentalDays,
      rentalTotal: product.pricePerDay * rentalDays,
      depositAmount: product.securityDeposit,
    });
    try {
      const reservedProduct = await Product.findOneAndUpdate(
        {
          _id: product._id,
          status: "active",
          reservations: {
            $not: {
              $elemMatch: {
                startDate: { $lte: endDate },
                endDate: { $gte: startDate },
              },
            },
          },
        },
        {
          $push: {
            reservations: { bookingId: booking._id, startDate, endDate },
          },
        },
        { new: true },
      );
      if (!reservedProduct) {
        throw new HttpError(409, "DATES_UNAVAILABLE", "Those dates were just requested by someone else.");
      }
    } catch (error) {
      await Booking.deleteOne({ _id: booking._id });
      throw error;
    }

    response.status(201).json({ booking });
  }),
);

router.get(
  "/mine",
  requireAuth,
  asyncRoute(async (request, response) => {
    const auth = requireAuthUser(request);
    const bookings = await Booking.find({ renter: auth.userId })
      .populate("product", "title category city neighborhood imageUrl")
      .populate("owner", "name")
      .sort({ createdAt: -1 });
    response.json({ bookings });
  }),
);

router.get(
  "/owner",
  requireAuth,
  asyncRoute(async (request, response) => {
    const auth = requireAuthUser(request);
    const bookings = await Booking.find({ owner: auth.userId })
      .populate("product", "title category city neighborhood imageUrl")
      .populate("renter", "name email")
      .sort({ createdAt: -1 });
    response.json({ bookings });
  }),
);

router.patch(
  "/:id/status",
  requireAuth,
  asyncRoute(async (request, response) => {
    const id = pathParam(request, "id");
    isValidId(id);
    const auth = requireAuthUser(request);
    const input = parseBody(z.object({ status: z.enum(["approved", "rejected", "active", "completed"]) }), request.body);
    const booking = await Booking.findById(id);
    if (!booking) throw new HttpError(404, "BOOKING_NOT_FOUND", "This booking was not found.");
    if (String(booking.owner) !== auth.userId) {
      throw new HttpError(403, "FORBIDDEN", "Only the listing owner can update this booking.");
    }
    const allowedTransitions: Record<string, string[]> = {
      pending: ["approved", "rejected"],
      approved: ["active"],
      active: ["completed"],
    };
    if (!allowedTransitions[booking.status]?.includes(input.status)) {
      throw new HttpError(409, "INVALID_STATUS_CHANGE", `Cannot move a ${booking.status} booking to ${input.status}.`);
    }
    booking.status = input.status;
    await booking.save();
    if (input.status === "rejected" || input.status === "completed") {
      await Product.updateOne(
        { _id: booking.product },
        { $pull: { reservations: { bookingId: booking._id } } },
      );
    }
    response.json({ booking });
  }),
);

router.post(
  "/:id/cancel",
  requireAuth,
  asyncRoute(async (request, response) => {
    const id = pathParam(request, "id");
    isValidId(id);
    const auth = requireAuthUser(request);
    const booking = await Booking.findOne({ _id: id, renter: auth.userId });
    if (!booking) throw new HttpError(404, "BOOKING_NOT_FOUND", "This booking was not found.");
    if (!["pending", "approved"].includes(booking.status)) {
      throw new HttpError(409, "CANCELLATION_NOT_ALLOWED", "This booking can no longer be cancelled here.");
    }
    booking.status = "cancelled";
    await booking.save();
    await Product.updateOne(
      { _id: booking.product },
      { $pull: { reservations: { bookingId: booking._id } } },
    );
    response.json({ booking });
  }),
);

router.get(
  "/admin/all",
  requireAuth,
  requireAdmin,
  asyncRoute(async (_request, response) => {
    const bookings = await Booking.find()
      .populate("product", "title category city")
      .populate("renter", "name email")
      .populate("owner", "name email")
      .sort({ createdAt: -1 })
      .limit(250);
    response.json({ bookings });
  }),
);

export default router;
