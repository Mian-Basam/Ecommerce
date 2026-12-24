// services/orderService.js - checkout rules, independent of HTTP
import mongoose from "mongoose";
import Deal from "../models/Deal.js";
import Order from "../models/Order.js";
import Product from "../models/Product.js";

// A problem the customer can fix. The route turns it into a 400 response.
export class CheckoutError extends Error {}

// Look up the current price of every item, so the client can't change what it pays.
async function priceItems(items) {
  const priced = [];
  for (const { id, quantity: requested } of items) {
    const quantity = parseInt(requested);
    if (!mongoose.isValidObjectId(id) || !(quantity >= 1)) {
      throw new CheckoutError("Invalid cart item");
    }

    const product = await Product.findById(id);
    if (product) {
      if (product.stock < quantity) {
        throw new CheckoutError(`Only ${product.stock} left of ${product.name}`);
      }
      priced.push({ productId: product._id, quantity, price: product.price, tracksStock: true });
      continue;
    }

    const deal = await Deal.findById(id);
    if (!deal?.isActive) {
      throw new CheckoutError("An item in your cart is no longer available");
    }
    priced.push({ productId: deal._id, quantity, price: deal.dealPrice, tracksStock: false });
  }
  return priced;
}

const changeStock = ({ productId }, amount, condition = {}) =>
  Product.updateOne({ _id: productId, ...condition }, { $inc: { stock: amount } });

// MongoDB checks and updates one document as a single step, so two buyers can't take the same item.
const reserve = async (item) =>
  (await changeStock(item, -item.quantity, { stock: { $gte: item.quantity } })).modifiedCount === 1;

const release = (items) => Promise.all(items.map((item) => changeStock(item, item.quantity)));

export async function placeOrder({ userId, items, shippingAddress }) {
  const orderItems = await priceItems(items);

  const tracked = orderItems.filter((item) => item.tracksStock);
  const outcomes = await Promise.allSettled(tracked.map(reserve));
  const reserved = tracked.filter((_, i) => outcomes[i].value === true);

  try {
    const failure = outcomes.find((outcome) => outcome.status === "rejected");
    if (failure) throw failure.reason;
    if (reserved.length < tracked.length) {
      throw new CheckoutError("An item in your cart just sold out. Please review your cart");
    }

    const total = orderItems.reduce((sum, item) => sum + item.price * item.quantity, 0);
    return await Order.create({
      userId,
      items: orderItems,
      shippingAddress,
      paymentMethod: "Cash on delivery",
      totalPrice: Math.round(total * 100) / 100,
    });
  } catch (error) {
    await release(reserved);
    throw error;
  }
}
