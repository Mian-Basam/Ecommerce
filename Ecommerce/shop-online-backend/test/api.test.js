// Runs against a real MongoDB. Uses its own database, which is deleted afterwards.
import { after, before, beforeEach, test } from "node:test";
import assert from "node:assert/strict";
import mongoose from "mongoose";

process.env.JWT_SECRET = "test-secret";
const { default: app } = await import("../app.js");
const { default: Product } = await import("../models/Product.js");
const { default: Deal } = await import("../models/Deal.js");

const address = { address: "1 Main St", city: "Lahore", postalCode: "54000", country: "Pakistan" };
const account = { name: "Test User", email: "test@example.com", password: "a-long-password" };
let server, base, product;

async function call(method, path, { body, token } = {}) {
  const res = await fetch(base + path, {
    method,
    headers: {
      "Content-Type": "application/json",
      ...(token && { Authorization: "Bearer " + token }),
    },
    body: body && JSON.stringify(body),
  });
  return { status: res.status, data: await res.json() };
}

async function logIn() {
  await call("POST", "/api/user/signup", { body: account });
  const { data } = await call("POST", "/api/user/login", { body: account });
  return data.token;
}

before(async () => {
  await mongoose.connect(process.env.TEST_MONGO_URI || "mongodb://127.0.0.1:27017/shop-online-test", {
    serverSelectionTimeoutMS: 5000,
  });
  server = app.listen(0);
  await new Promise((resolve) => server.once("listening", resolve));
  base = "http://127.0.0.1:" + server.address().port;
});

beforeEach(async () => {
  await mongoose.connection.dropDatabase();
  product = await Product.create({ name: "Red Lipstick", category: "makeup", price: 12.5, stock: 5 });
});

after(async () => {
  await mongoose.connection.dropDatabase();
  await mongoose.disconnect();
  server.close();
});

test("signs up, logs in and never returns the password", async () => {
  assert.equal((await call("POST", "/api/user/signup", { body: account })).status, 201);
  const { status, data } = await call("POST", "/api/user/login", { body: account });
  assert.equal(status, 200);
  assert.ok(data.token);
  assert.equal(data.user.password, undefined);
});

test("rejects a wrong password, a duplicate email and query objects", async () => {
  await call("POST", "/api/user/signup", { body: account });
  const wrong = { ...account, password: "wrong" };
  assert.equal((await call("POST", "/api/user/login", { body: wrong })).status, 401);
  assert.equal((await call("POST", "/api/user/signup", { body: account })).status, 400);
  const injection = { email: { $ne: null }, password: account.password };
  assert.equal((await call("POST", "/api/user/login", { body: injection })).status, 400);
});

test("searches products and handles unknown ids", async () => {
  assert.equal((await call("GET", "/api/products?search=lipstick")).data.length, 1);
  assert.equal((await call("GET", "/api/products?search=shoes")).data.length, 0);
  assert.equal((await call("GET", "/api/products/not-an-id")).status, 404);
});

test("checkout uses the server price and reduces stock", async () => {
  const token = await logIn();
  const body = { items: [{ id: product.id, quantity: 2, price: 0.01 }], shippingAddress: address };
  const { status, data } = await call("POST", "/api/orders", { body, token });
  assert.equal(status, 201);
  assert.equal(data.totalPrice, 25);
  assert.equal((await Product.findById(product.id)).stock, 3);
  assert.equal((await call("GET", "/api/orders/mine", { token })).data.length, 1);
});

test("checkout needs a login and enough stock", async () => {
  const body = { items: [{ id: product.id, quantity: 6 }], shippingAddress: address };
  assert.equal((await call("POST", "/api/orders", { body })).status, 401);
  assert.equal((await call("POST", "/api/orders", { body, token: await logIn() })).status, 400);
  assert.equal((await Product.findById(product.id)).stock, 5);
});

test("a cart can mix products and deals, but not unknown items", async () => {
  const token = await logIn();
  const deal = await Deal.create({
    name: "Perfume", brand: "Brand", category: "makeup", description: "Deal", image: "/deal.jpg",
    originalPrice: 40, discountPercentage: 25, dealPrice: 30,
  });
  const order = (ids) => ({
    token,
    body: { items: ids.map((id) => ({ id, quantity: 1 })), shippingAddress: address },
  });
  const mixed = await call("POST", "/api/orders", order([deal.id, product.id]));
  assert.equal(mixed.data.totalPrice, 42.5);
  const unknown = new mongoose.Types.ObjectId().toString();
  assert.equal((await call("POST", "/api/orders", order([product.id, unknown]))).status, 400);
  assert.equal((await call("POST", "/api/orders", order(["not-an-id"]))).status, 400);
});

test("simultaneous orders can't sell more than is in stock", async () => {
  const token = await logIn();
  const body = { items: [{ id: product.id, quantity: 1 }], shippingAddress: address };
  const orders = await Promise.all(Array.from({ length: 20 }, () => call("POST", "/api/orders", { body, token })));
  assert.equal(orders.filter((o) => o.status === 201).length, 5);
  assert.equal((await Product.findById(product.id)).stock, 0);
});

test("a failed checkout returns the stock it had taken", async () => {
  const token = await logIn();
  const other = await Product.create({ name: "Mirror", price: 3, stock: 4 });
  // Together the two lines ask for more mirrors than exist, but each line alone looks fine.
  const items = [{ id: product.id, quantity: 1 }, { id: other.id, quantity: 3 }, { id: other.id, quantity: 3 }];
  const { status } = await call("POST", "/api/orders", { body: { items, shippingAddress: address }, token });
  assert.equal(status, 400);
  assert.equal((await Product.findById(product.id)).stock, 5);
  assert.equal((await Product.findById(other.id)).stock, 4);
});

test("reviews need a login and a valid rating, then update the average", async () => {
  const path = "/api/products/" + product.id + "/reviews";
  const review = { rating: 4, comment: "Good colour" };
  assert.equal((await call("POST", path, { body: review })).status, 401);
  const token = await logIn();
  assert.equal((await call("POST", path, { body: { ...review, rating: 9 }, token })).status, 400);
  assert.equal((await call("POST", path, { body: review, token })).status, 201);
  const { data } = await call("GET", "/api/products/" + product.id);
  assert.equal(data.product.rating, 4);
  assert.equal(data.reviews[0].userId.name, account.name);
});

test("simultaneous reviews all count towards the average", async () => {
  const token = await logIn();
  const path = "/api/products/" + product.id + "/reviews";
  const ratings = [1, 2, 3, 4, 5, 5, 5, 5];
  await Promise.all(ratings.map((rating) => call("POST", path, { body: { rating, comment: "Fine" }, token })));
  const saved = await Product.findById(product.id);
  assert.equal(saved.numReviews, 8);
  assert.ok(Math.abs(saved.rating - 3.75) < 1e-9);
});
