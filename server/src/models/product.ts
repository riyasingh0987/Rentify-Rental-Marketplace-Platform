import mongoose from "mongoose";

const { model, models, Schema } = mongoose;

const reservationSchema = new Schema(
  {
    bookingId: { type: Schema.Types.ObjectId, required: true },
    startDate: { type: Date, required: true },
    endDate: { type: Date, required: true },
  },
  { _id: false },
);

const productSchema = new Schema(
  {
    owner: { type: Schema.Types.ObjectId, ref: "User", required: true, index: true },
    title: { type: String, required: true, trim: true, minlength: 3, maxlength: 100 },
    description: { type: String, required: true, trim: true, minlength: 20, maxlength: 3000 },
    category: {
      type: String,
      enum: ["Electronics", "Cameras", "Computers", "Gaming", "Home", "Music", "Sports", "Travel", "Tools", "Other"],
      required: true,
      index: true,
    },
    brand: { type: String, trim: true, maxlength: 60 },
    condition: { type: String, enum: ["new", "like_new", "good", "fair"], required: true },
    pricePerDay: { type: Number, required: true, min: 1, max: 500000 },
    securityDeposit: { type: Number, required: true, min: 0, max: 5000000 },
    minDays: { type: Number, required: true, min: 1, max: 90, default: 1 },
    maxDays: { type: Number, required: true, min: 1, max: 180, default: 30 },
    city: { type: String, required: true, trim: true, maxlength: 60, index: true },
    neighborhood: { type: String, required: true, trim: true, maxlength: 80 },
    imageUrl: { type: String, trim: true, maxlength: 2048 },
    status: {
      type: String,
      enum: ["pending_review", "active", "paused", "rejected"],
      default: "pending_review",
      index: true,
    },
    reservations: { type: [reservationSchema], default: [], select: false },
  },
  { timestamps: true },
);

productSchema.index({ status: 1, city: 1, category: 1, pricePerDay: 1 });

export const Product = models.Product ?? model("Product", productSchema);
