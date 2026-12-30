import mongoose from "mongoose";

const { model, models, Schema } = mongoose;

const wishlistSchema = new Schema(
  {
    user: { type: Schema.Types.ObjectId, ref: "User", required: true, unique: true },
    products: [{ type: Schema.Types.ObjectId, ref: "Product" }],
  },
  { timestamps: true },
);

export const Wishlist = models.Wishlist ?? model("Wishlist", wishlistSchema);
