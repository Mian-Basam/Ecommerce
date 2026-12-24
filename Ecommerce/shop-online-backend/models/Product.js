// models/Product.js
import mongoose from "mongoose";

const productSchema = new mongoose.Schema({
  name: { type: String, required: true },
  brand: String,
  category: { type: String },
  price: { type: Number, required: true },
  stock: { type: Number, required: true },
  description: String,
  image: String, 
  rating: { type: Number, default: 0 },
  numReviews: { type: Number, default: 0 },
  createdAt: { type: Date, default: Date.now },
});

// Product list: newest first, with _id to break ties
productSchema.index({ createdAt: -1, _id: -1 });

export default mongoose.models.Product || mongoose.model("Product", productSchema);
