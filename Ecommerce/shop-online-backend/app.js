// app.js - the Express app, without a database connection or port, so tests can use it
import express from "express";
import cors from "cors";
import authRoutes from "./api/auth/userRoutes.js";
import productRoutes from "./api/auth/productRouters.js";
import orderRoutes from "./api/auth/orderRoutes.js";

const app = express();

app.use(cors());
app.use(express.json());

app.use("/api/user", authRoutes);
app.use("/api", productRoutes);
app.use("/api/orders", orderRoutes);

export default app;
