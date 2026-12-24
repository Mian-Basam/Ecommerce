// models/Review.js
import mongoose from "mongoose";

const reviewSchema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
  productId: { type: mongoose.Schema.Types.ObjectId, ref: "Product" },
  rating: { type: Number, required: true, min: 1, max: 5 },
  comment: String,
  createdAt: { type: Date, default: Date.now },
});

// Product page: one product's reviews, newest first
reviewSchema.index({ productId: 1, createdAt: -1 });

export default mongoose.models.Review || mongoose.model("Review", reviewSchema);
