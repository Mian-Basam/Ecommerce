// routes/orderRoutes.js - checkout
import express from "express";
import Order from "../../models/Order.js";
import { requireAuth } from "../../middleware/auth.js";
import { CheckoutError, placeOrder } from "../../services/orderService.js";

const router = express.Router();

// POST /api/orders  (auth required)
// Body: { items: [{ id, quantity }], shippingAddress: { address, city, postalCode, country } }
// Prices are looked up on the server (product price, or dealPrice for deals),
// so the client can't change what it pays.
router.post("/", requireAuth, async (req, res) => {
  try {
    const { items, shippingAddress = {} } = req.body;

    if (!Array.isArray(items) || items.length === 0) {
      return res.status(400).json({ message: "Your cart is empty" });
    }
    const { address, city, postalCode, country } = shippingAddress;
    if (![address, city, postalCode, country].every((v) => String(v || "").trim())) {
      return res.status(400).json({ message: "Please fill in the full shipping address" });
    }

    const order = await placeOrder({
      userId: req.user._id,
      items,
      shippingAddress: { address, city, postalCode, country },
    });

    res.status(201).json(order);
  } catch (error) {
    if (error instanceof CheckoutError) {
      return res.status(400).json({ message: error.message });
    }
    console.error("Error creating order", error);
    res.status(500).json({ message: "Server error" });
  }
});

// GET /api/orders/mine  (auth required) - the logged-in user's orders, newest first
router.get("/mine", requireAuth, async (req, res) => {
  try {
    const orders = await Order.find({ userId: req.user._id }).sort({ createdAt: -1 });
    res.json(orders);
  } catch (error) {
    res.status(500).json({ message: "Server error" });
  }
});

export default router;
