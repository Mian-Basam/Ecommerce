// Measures the API against a large dataset. Usage: npm run bench
// The API runs in its own process, so the load generator does not slow it down.
import { fork } from "node:child_process";
import { once } from "node:events";
import { fileURLToPath } from "node:url";
import jwt from "jsonwebtoken";
import mongoose from "mongoose";

const URI = process.env.BENCH_MONGO_URI || "mongodb://127.0.0.1:27017/shop-online-bench";
process.env.JWT_SECRET = "bench-secret";

if (process.argv[2] === "serve") await serve();
else await run();

async function serve() {
  let queries = 0;
  mongoose.set("debug", () => queries++);
  const { default: app } = await import("../app.js");
  await mongoose.connect(URI);
  await Promise.all(Object.values(mongoose.models).map((model) => model.init()));
  const server = app.listen(0, () => process.send({ port: server.address().port }));
  process.on("message", () => {
    process.send({ queries });
    queries = 0;
  });
}

async function run() {
  const load = async (name) => (await import(`../models/${name}.js`)).default;
  const [User, Product, Review, Order] = await Promise.all(["Users", "Product", "Review", "Order"].map(load));
  await mongoose.connect(URI, { autoIndex: false });
  await mongoose.connection.dropDatabase();

  // 20,000 products, 60,000 reviews (10,000 on one product) and 50,000 orders
  const user = await User.create({ name: "Bench", email: "bench@example.com", password: "bench-password" });
  const customer = await User.create({ name: "Customer", email: "customer@example.com", password: "bench-password" });
  const range = (n, make) => Array.from({ length: n }, (_, i) => make(i));
  const day = (i) => new Date(Date.UTC(2026, 0, 1) + i * 60_000);
  const products = await Product.insertMany(
    range(20_000, (i) => ({
      name: `${i % 10 === 0 ? "Leather" : "Cotton"} item ${i}`,
      category: `category-${i % 8}`,
      description: "A sample product used only for benchmarking.",
      price: 10,
      stock: 1_000_000,
      createdAt: day(i),
    }))
  );
  const popular = products[0];
  await Review.insertMany(
    range(60_000, (i) => ({
      userId: user._id,
      productId: i < 10_000 ? popular._id : products[1 + (i % 2_500)]._id,
      rating: (i % 5) + 1,
      comment: "Sample",
      createdAt: day(i),
    }))
  );
  await Order.insertMany(
    range(50_000, (i) => ({
      userId: i % 2_500 === 0 ? customer._id : new mongoose.Types.ObjectId(),
      totalPrice: 10,
      createdAt: day(i),
    }))
  );

  const api = fork(fileURLToPath(import.meta.url), ["serve"]);
  const [{ port }] = await once(api, "message");
  const countQueries = async () => {
    api.send("count");
    return (await once(api, "message"))[0].queries;
  };

  const tokenFor = ({ _id }) => jwt.sign({ id: _id }, process.env.JWT_SECRET);
  const [userToken, customerToken] = [user, customer].map(tokenFor);
  const send = async (path, body, token = userToken) => {
    const res = await fetch(`http://127.0.0.1:${port}/api${path}`, {
      method: body ? "POST" : "GET",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
      body: body && JSON.stringify(body),
    });
    await res.arrayBuffer();
    return res.status;
  };
  const order = (items) => ({
    items: items.map((product) => ({ id: product._id, quantity: 1 })),
    shippingAddress: { address: "1 Main St", city: "Lahore", postalCode: "54000", country: "Pakistan" },
  });

  const results = {};
  const measure = async (name, { requests, concurrency, expected = 200 }, makeRequest) => {
    for (let i = 0; i < 20; i++) await makeRequest(i); // warm up
    await countQueries();
    const times = [];
    let next = 0;
    const worker = async () => {
      while (next < requests) {
        const i = next++;
        const start = performance.now();
        const status = await makeRequest(i);
        times.push(performance.now() - start);
        if (status !== expected) throw new Error(`${name} returned ${status}`);
      }
    };
    await Promise.all(range(concurrency, worker));
    times.sort((a, b) => a - b);
    const percentile = (p) => Number(times[Math.ceil(times.length * p) - 1].toFixed(1));
    results[name] = {
      "p50 ms": percentile(0.5),
      "p95 ms": percentile(0.95),
      "queries/request": Number(((await countQueries()) / requests).toFixed(1)),
    };
  };

  // 50 buyers try to buy one item each when only 10 are left, 10 times over
  let sold = 0;
  for (let round = 0; round < 10; round++) {
    const limited = await Product.create({ name: "Limited", price: 10, stock: 10 });
    const statuses = await Promise.all(range(50, () => send("/orders", order([limited]))));
    sold += statuses.filter((status) => status === 201).length;
    await limited.deleteOne();
  }

  const load10 = { requests: 500, concurrency: 10 };
  const cart = (i) => range(5, (n) => products[(i * 5 + n) % products.length]);
  await measure("Checkout, 5-item cart", { ...load10, expected: 201 }, (i) => send("/orders", order(cart(i))));
  await measure("Post a review (10,000 existing)", { requests: 100, concurrency: 1, expected: 201 }, () =>
    send(`/products/${popular._id}/reviews`, { rating: 5, comment: "Great" })
  );
  await measure("Product page (20 reviews)", load10, (i) => send(`/products/${products[1 + (i % 2_500)]._id}`));
  await measure("My orders (20 orders)", load10, () => send("/orders/mine", undefined, customerToken));
  await measure("Product list", load10, () => send("/products"));
  await measure("Search, common word", load10, () => send("/products?search=leather"));
  await measure("Search, no match", load10, () => send("/products?search=zzz"));

  console.log(`Stock test: 100 items available, ${sold} sold, ${Math.max(0, sold - 100)} oversold`);
  console.table(results);

  api.kill();
  await mongoose.connection.dropDatabase();
  await mongoose.disconnect();
}
