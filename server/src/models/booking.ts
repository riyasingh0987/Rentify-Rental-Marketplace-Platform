import mongoose from "mongoose";

const { model, models, Schema } = mongoose;

const bookingSchema = new Schema(
  {
    product: { type: Schema.Types.ObjectId, ref: "Product", required: true, index: true },
    renter: { type: Schema.Types.ObjectId, ref: "User", required: true, index: true },
    owner: { type: Schema.Types.ObjectId, ref: "User", required: true, index: true },
    startDate: { type: Date, required: true },
    endDate: { type: Date, required: true },
    rentalDays: { type: Number, required: true, min: 1 },
    rentalTotal: { type: Number, required: true, min: 0 },
    depositAmount: { type: Number, required: true, min: 0 },
    status: {
      type: String,
      enum: ["pending", "approved", "rejected", "active", "completed", "cancelled"],
      default: "pending",
      index: true,
    },
    cancellationNote: { type: String, trim: true, maxlength: 300 },
  },
  { timestamps: true },
);

bookingSchema.index({ product: 1, startDate: 1, endDate: 1, status: 1 });

export const Booking = models.Booking ?? model("Booking", bookingSchema);
