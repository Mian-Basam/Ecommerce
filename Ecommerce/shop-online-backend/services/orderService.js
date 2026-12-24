// services/orderService.js - checkout rules, independent of HTTP
import mongoose from "mongoose";
import Deal from "../models/Deal.js";
import Order from "../models/Order.js";
import Product from "../models/Product.js";

// A problem the customer can fix. The route turns it into a 400 response.
export class CheckoutError extends Error {}

const findByIds = async (Model, ids) => {
  const docs = await Model.find({ _id: { $in: ids } });
  return new Map(docs.map((doc) => [doc.id, doc]));
};

// Look up the current price of every item, so the client can't change what it pays.
async function priceItems(items) {
  const cart = items.map((item) => ({ id: String(item?.id), quantity: parseInt(item?.quantity) }));
  if (cart.some(({ id, quantity }) => !mongoose.isObjectIdOrHexString(id) || !(quantity >= 1))) {
    throw new CheckoutError("Invalid cart item");
  }

  // One query for all products, plus one for deals only if the cart has any.
  const ids = cart.map(({ id }) => id.toLowerCase());
  const products = await findByIds(Product, ids);
  const otherIds = ids.filter((id) => !products.has(id));
  const deals = otherIds.length > 0 ? await findByIds(Deal, otherIds) : new Map();

  return cart.map(({ quantity }, i) => {
    const product = products.get(ids[i]);
    if (product) {
      if (product.stock < quantity) {
        throw new CheckoutError(`Only ${product.stock} left of ${product.name}`);
      }
      return { productId: product._id, quantity, price: product.price, tracksStock: true };
    }

    const deal = deals.get(ids[i]);
    if (!deal?.isActive) {
      throw new CheckoutError("An item in your cart is no longer available");
    }
    return { productId: deal._id, quantity, price: deal.dealPrice, tracksStock: false };
  });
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
