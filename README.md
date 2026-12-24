<div align="center">

# ShopOnline

### Full-stack e-commerce store: products, deals, reviews, auth and a persistent cart

![Next.js](https://img.shields.io/badge/Next.js-15-000000?style=for-the-badge&logo=nextdotjs&logoColor=white)
![React](https://img.shields.io/badge/React-19-20232A?style=for-the-badge&logo=react&logoColor=61DAFB)
![TypeScript](https://img.shields.io/badge/TypeScript-5-3178C6?style=for-the-badge&logo=typescript&logoColor=white)
![Express](https://img.shields.io/badge/Express-5-000000?style=for-the-badge&logo=express&logoColor=white)
![MongoDB](https://img.shields.io/badge/MongoDB-Mongoose_8-47A248?style=for-the-badge&logo=mongodb&logoColor=white)

[**Screenshots**](#screenshots) &nbsp;•&nbsp; [**Flow Diagrams**](#architecture-and-flow) &nbsp;•&nbsp; [**Quick Start**](#quick-start) &nbsp;•&nbsp; [**API**](#how-it-works) &nbsp;•&nbsp; [**Tech Stack**](#tech-stack) &nbsp;•&nbsp; [**Structure**](#project-structure)

<br />

<img src="docs/screenshots/home.jpg" alt="ShopOnline home page with the hero slider" width="90%" />

</div>

---

<details>
<summary><b>Table of contents</b></summary>

- [Overview](#overview)
- [Architecture and performance](#architecture-and-performance)
- [Features](#features)
- [Screenshots](#screenshots)
- [Architecture and flow](#architecture-and-flow)
- [Quick start](#quick-start)
- [Prerequisites](#prerequisites)
- [Project structure](#project-structure)
- [How it works](#how-it-works)
- [Running the pieces manually](#running-the-pieces-manually)
- [Known limitations / ideas for improvement](#known-limitations--ideas-for-improvement)
- [Tech stack](#tech-stack)

</details>

## Overview

ShopOnline is a full-stack online store. It has two parts:

- a **Next.js 15 (React 19, TypeScript, Tailwind CSS 4)** frontend
- an **Express 5 + MongoDB (Mongoose)** REST API backend

Shoppers can browse and search products, filter by category, open a product page, read and post reviews, see the discounted products on the deals page, sign up and log in. They can also keep a cart that survives page refreshes and place an order through checkout.

---

## Architecture and performance

I load-tested the API with 20,000 products, 60,000 reviews and 50,000 orders, then fixed what I found.

| | Before | After |
|---|---|---|
| Items sold with 100 in stock, 50 buyers at a time | 487 | **100** |
| Post a review, p95 | 252.9 ms | **11.9 ms** |
| Product list, p95 | 508.7 ms | **38.7 ms** |
| Product page, p95 | 394.8 ms | **68.5 ms** |

Checkout and search times did not improve. **[Read the full review](docs/architecture-review.md)** for the causes, options, trade-offs and how to repeat the test.

---

## Features

| | Feature | Details |
|:---:|---|---|
| 🔍 | **Search and filter** | Search by name, brand, category or description, filter by category, and share the URL |
| 🛒 | **Persistent cart** | Survives refreshes, syncs across tabs, and shows a live item count in the navbar |
| 📦 | **Checkout** | Shipping form, stock check and order confirmation, with cash on delivery |
| 🔐 | **Authentication** | Sign up and log in, with bcrypt-hashed passwords and 7-day JWTs |
| 🛡️ | **Server-side pricing** | The API looks up every price itself, so a client can't change what it pays |
| ⭐ | **Reviews and ratings** | Logged-in shoppers can rate a product, which updates its average rating |
| 🔥 | **Deals** | Discount badge, with the deal price next to the original |
| 📱 | **Responsive layout** | Product grids adapt from phones to wide screens |

---

## Screenshots

Captured from the running app with the included sample data.

### Browse and discover

<table>
  <tr>
    <td width="50%" align="center"><b>Featured products</b><br /><img src="docs/screenshots/home-products.jpg" alt="Featured products grid on the home page" /></td>
    <td width="50%" align="center"><b>Shop</b><br /><img src="docs/screenshots/shop.jpg" alt="Shop page with category filters" /></td>
  </tr>
  <tr>
    <td align="center"><b>Search results</b><br /><img src="docs/screenshots/search.jpg" alt="Search results for the word watch" /></td>
    <td align="center"><b>Deals</b><br /><img src="docs/screenshots/deals.jpg" alt="Deals page with discount badges" /></td>
  </tr>
  <tr>
    <td align="center"><b>Product details</b><br /><img src="docs/screenshots/product.jpg" alt="Product page with price, quantity and add to cart" /></td>
    <td align="center"><b>Reviews</b><br /><img src="docs/screenshots/reviews.jpg" alt="Customer reviews and the review form" /></td>
  </tr>
</table>

### Cart to confirmed order

<table>
  <tr>
    <td width="33%" align="center"><b>1. Cart popup</b><br /><img src="docs/screenshots/cart-popup.jpg" alt="Cart popup with two items" /></td>
    <td width="33%" align="center"><b>2. Checkout</b><br /><img src="docs/screenshots/checkout.jpg" alt="Cart page with order summary and shipping form" /></td>
    <td width="33%" align="center"><b>3. Confirmation</b><br /><img src="docs/screenshots/order-confirmed.jpg" alt="Order confirmation with order number and total" /></td>
  </tr>
</table>

<details>
<summary><b>More screens: login, signup, about, 404 and mobile</b></summary>

<br />

<table>
  <tr>
    <td width="50%" align="center"><b>Login</b><br /><img src="docs/screenshots/login.jpg" alt="Login page" /></td>
    <td width="50%" align="center"><b>Sign up</b><br /><img src="docs/screenshots/signup.jpg" alt="Sign up page" /></td>
  </tr>
  <tr>
    <td align="center"><b>About</b><br /><img src="docs/screenshots/about.jpg" alt="About page" /></td>
    <td align="center"><b>Custom 404</b><br /><img src="docs/screenshots/not-found.jpg" alt="Custom 404 page" /></td>
  </tr>
</table>

<p align="center">
  <img src="docs/screenshots/mobile-home.jpg" alt="Home page on a phone" width="30%" />
  <img src="docs/screenshots/mobile-shop.jpg" alt="Shop page on a phone" width="30%" />
  <img src="docs/screenshots/mobile-product.jpg" alt="Product page on a phone" width="30%" />
</p>

</details>

---

## Architecture and flow

### System architecture

```mermaid
flowchart LR
    subgraph Browser["Browser"]
        UI["Next.js 15 pages<br/>React 19 + Tailwind"]
        CTX["UserContext<br/>CartContext"]
        LS[("localStorage<br/>token + cart")]
        UI <--> CTX
        CTX <--> LS
    end

    subgraph API["Express 5 API, port 5000"]
        USER["/api/user<br/>signup, login"]
        PROD["/api/products<br/>search, deals, reviews"]
        AUTH{{"requireAuth<br/>verifies JWT"}}
        ORD["/api/orders<br/>checkout, my orders"]
        AUTH --> ORD
    end

    DB[("MongoDB<br/>via Mongoose 8")]

    UI -- "Axios / JSON" --> USER
    UI -- "Axios / JSON" --> PROD
    UI -- "Bearer token" --> AUTH
    USER --> DB
    PROD --> DB
    ORD --> DB
```

### Shopper journey

```mermaid
flowchart TD
    A(["Open the store"]) --> B["Sign up or log in"]
    B --> C{"How to browse?"}
    C --> D["Shop and category filters"]
    C --> E["Search"]
    C --> F["Deals"]
    D --> G["Product page"]
    E --> G
    G --> H["Add to cart"]
    F --> H
    H --> I["Review cart and quantities"]
    I --> J["Enter shipping address"]
    J --> K{"Logged in?"}
    K -- "No" --> B
    K -- "Yes" --> L["Place order"]
    L --> M{"Items valid<br/>and in stock?"}
    M -- "No" --> I
    M -- "Yes" --> N(["Order confirmed"])
```

### What happens at checkout

```mermaid
sequenceDiagram
    actor S as Shopper
    participant W as Next.js cart page
    participant A as requireAuth
    participant O as Order route
    participant D as MongoDB

    S->>W: Click Place order
    W->>A: POST /api/orders with Bearer token
    A->>D: Find the token's user
    alt Token missing or invalid
        A-->>W: 401 Please log in
    else Token valid
        A->>O: Continue with req.user
        O->>D: Look up each product or deal
        alt Item unavailable or out of stock
            O-->>W: 400 with the reason
        else All items valid
            O->>O: Total up database prices
            O->>D: Save order, then reduce product stock
            O-->>W: 201 Created
            W->>W: Empty the cart
            W-->>S: Show order confirmation
        end
    end
```

### Data model

```mermaid
erDiagram
    USER ||--o{ ORDER : places
    USER |o--o{ REVIEW : writes
    PRODUCT ||--o{ REVIEW : receives
    ORDER ||--|{ ORDER_ITEM : contains
    PRODUCT |o--o{ ORDER_ITEM : "ordered as"
    DEAL |o--o{ ORDER_ITEM : "ordered as"

    USER {
        ObjectId _id
        string name
        string email UK
        string password "bcrypt hash"
        string role "user or admin"
    }
    PRODUCT {
        ObjectId _id
        string name
        string category
        number price
        number stock
        number rating
        number numReviews
    }
    DEAL {
        ObjectId _id
        string name
        number originalPrice
        number discountPercentage
        number dealPrice
        boolean isActive
    }
    REVIEW {
        ObjectId _id
        ObjectId userId FK
        ObjectId productId FK
        number rating "1 to 5"
        string comment
    }
    ORDER {
        ObjectId _id
        ObjectId userId FK
        object shippingAddress
        string paymentMethod
        number totalPrice
        date createdAt
    }
    ORDER_ITEM {
        ObjectId productId "product or deal id"
        number quantity
        number price
    }
```

---

## Quick start

```bash
git clone https://github.com/Mian-Basam/Ecommerce.git
cd Ecommerce
chmod +x run.sh

# 1. Configure the backend (MongoDB URI + JWT secret)
cp Ecommerce/shop-online-backend/.env.example Ecommerce/shop-online-backend/.env
#    then edit Ecommerce/shop-online-backend/.env

# 2. First run: install, seed the DB with sample data, start everything
./run.sh --seed

# Later runs
./run.sh
```

Open **http://localhost:3000**. The API runs at **http://localhost:5000**.

If you skip step 1, `run.sh` copies both `.env.example` files for you. The backend example points at a local MongoDB on `mongodb://127.0.0.1:27017/shop-online`.

### `run.sh` options

| Command | What it does |
|---|---|
| `./run.sh` | Installs dependencies if they're missing, then starts the backend and the frontend in dev mode |
| `./run.sh --seed` | Same, but loads the sample data into MongoDB first. It's safe to re-run: existing users, products and deals are skipped (it adds 50 more sample reviews each time) |
| `./run.sh --prod` | Builds the frontend and serves it with `next start` |
| `FRONTEND_PORT=3001 ./run.sh` | Uses a different frontend port |

Press **Ctrl+C** to stop both servers.

---

## Prerequisites

- **Node.js 18.18+** (tested on v20 and v22)
- **MongoDB**: a local `mongod` or a free [MongoDB Atlas](https://www.mongodb.com/atlas) cluster

---

## Project structure

<details>
<summary><b>Show the full project structure</b></summary>

```
.
├── run.sh                       # one-command install / seed / start
├── Dockerfile                   # Ubuntu + Node 22 image with deps preinstalled
├── docs/screenshots/            # images used in this README
└── Ecommerce/
    ├── shop-online-backend/     # Express REST API
    │   ├── server.js            # connects to MongoDB and starts the API
    │   ├── app.js               # middleware and routes
    │   ├── services/
    │   │   └── orderService.js  # checkout rules: prices, stock, orders
    │   ├── test/                # API tests (npm test, needs MongoDB)
    │   ├── bench/               # load test (npm run bench, needs MongoDB)
    │   ├── lib/
    │   │   ├── dbConnect.js     # mongoose.connect(MONGO_URI)
    │   │   └── dbInit.js        # seed script (users, products, deals, reviews)
    │   ├── models/              # Mongoose schemas
    │   │   ├── Users.js         # name, email, password (bcrypt-hashed), role
    │   │   ├── Product.js       # name, brand, category, price, stock, image, rating…
    │   │   ├── Deal.js          # originalPrice, discountPercentage, dealPrice…
    │   │   ├── Review.js        # userId, productId, rating 1-5, comment
    │   │   ├── Cart.js          # (schema only - the cart lives in the browser)
    │   │   └── Order.js         # items, shippingAddress, totalPrice, userId
    │   ├── middleware/
    │   │   └── auth.js          # requireAuth: verifies "Authorization: Bearer <jwt>"
    │   ├── api/auth/
    │   │   ├── userRoutes.js    # /api/user/signup, /api/user/login
    │   │   ├── productRouters.js# /api/products… (list/search, categories, deals, reviews)
    │   │   ├── orderRoutes.js   # /api/orders (checkout), /api/orders/mine
    │   │   └── [...nextauth].js # unused NextAuth config (not wired into Express)
    │   ├── data/                # seed JSON: users, products (48), deals (28)
    │   └── .env.example
    └── shop-online-frontend/    # Next.js App Router frontend
        ├── public/              # logos, icons, product images by category
        └── src/app/
            ├── layout.tsx       # Navbar, Footer, toasts, User + Cart providers
            ├── page.tsx         # Home: hero slider + featured product grid
            ├── product/[id]/    # product details, reviews, add-to-cart
            ├── deals/           # discounted products
            ├── login/ signup/   # auth forms
            ├── about/ contact/  # static pages
            ├── list/            # Shop + search results, category filter, "Load more"
            ├── cart/            # full cart page + checkout form
            ├── not-found.tsx    # custom 404
            ├── components/      # Navbar, Slider, ProductList, ProductCard, CartModal, SearchBar…
            └── context/
                ├── UserContext.tsx  # isLoggedIn (based on JWT in localStorage)
                └── CartContext.tsx  # cart state, saved to localStorage
```

</details>

---

## How it works

### Backend (`Ecommerce/shop-online-backend`)

`server.js` turns on CORS and JSON body parsing, connects to MongoDB, and mounts three routers:

| Method | Endpoint | Description |
|---|---|---|
| `POST` | `/api/user/signup` | Body: `{ name, email, password }`. Creates a user (the password is hashed with bcrypt in a Mongoose `pre('save')` hook). Returns 400 if the email already exists |
| `POST` | `/api/user/login` | Body: `{ email, password }`. Returns `{ token, user }`. The token is a JWT that expires after 7 days |
| `GET` | `/api/products?skip=0&limit=20` | Newest products first, paginated (`limit` max 100). Optional filters: `search=<text>` (case-insensitive match on name, brand, category or description) and `category=<name>` |
| `GET` | `/api/products/categories` | Sorted list of the product categories that exist |
| `GET` | `/api/products/deals` | All deals, each with `price` (original), `dealPrice` and `discountPercentage` |
| `GET` | `/api/products/:id` | `{ product, reviews }`. Each review includes the reviewer's name |
| `POST` | `/api/products/:id/reviews` | Body: `{ rating, comment }`. Needs a login. Saves the review and updates the product's average `rating` and `numReviews` |
| `POST` | `/api/orders` 🔒 | Body: `{ items: [{ id, quantity }], shippingAddress: { address, city, postalCode, country } }`. The server looks up each price itself (the product price, or `dealPrice` for a deal) and ignores any price the client sends. It checks stock, saves the order and lowers product stock. Returns the order |
| `GET` | `/api/orders/mine` 🔒 | The logged-in user's orders, newest first |

🔒 = requires the `Authorization: Bearer <token>` header, using the token from `/api/user/login`.

**Environment variables** (`.env`):

| Variable | Purpose |
|---|---|
| `MONGO_URI` | MongoDB connection string |
| `JWT_SECRET` | Secret used to sign login tokens |
| `PORT` | API port (default `5000`) |

**Seeding:** `node lib/dbInit.js`, or `./run.sh --seed`. The script inserts 20 users, 48 products and 28 deals, skipping any that already exist (users are matched by email, products and deals by name). It also adds 50 random reviews. Seeded users' passwords are the plain values in `data/users.json`, e.g. `alice.johnson@example.com` / `hashedpassword1`, and they are bcrypt-hashed on insert.

### Frontend (`Ecommerce/shop-online-frontend`)

- Every API call uses `process.env.NEXT_PUBLIC_API_BASE` (set in `.env.local`). Because it's a `NEXT_PUBLIC_` variable, its value is **baked in at build time**: if you change it, rebuild.
- **Home**: a hero slider with CSS transitions and a product grid that loads 10 more products as you scroll.
- **Product page** (`/product/[id]`): shows details, stock and rating, lets you pick a quantity and add to the cart, and has a review list and review form.
- **Deals** (`/deals`): shows the discounted price next to the original.
- **Auth**: the login and signup pages are animated with Framer Motion. Login stores the JWT in `localStorage`, and `UserContext` reads it on page load to show or hide Login/Logout.
- **Shop and search** (`/list`): the navbar search box goes to `/list?name=<text>`, and the "Shop" link goes to `/list`. The page queries the API, so results cover every product, not just the ones already loaded. Category chips add `&category=<name>`, the URL is shareable, and "Load more" fetches 12 more products at a time.
- **Cart**: `CartContext` saves the cart to `localStorage`, so it survives refreshes and stays in sync across tabs. The navbar badge shows the total number of items. The cart popup (`CartModal`) has +/- quantity buttons, and **View Cart** / **Checkout** open `/cart`.
- **Checkout** (`/cart`): change quantities, enter a shipping address and click **Place order**. This sends the cart to `POST /api/orders` with the login token. On success, the page shows a confirmation and empties the cart. Payment is cash on delivery; there's no payment gateway.
- Images are served from `public/<category>/…`, and their paths are stored in the seed data.

---

## Running the pieces manually

```bash
# Backend
cd Ecommerce/shop-online-backend
npm install
cp .env.example .env        # then edit
node lib/dbInit.js          # optional: seed
npm run dev                 # nodemon, or: npm start

# Frontend (in another terminal)
cd Ecommerce/shop-online-frontend
npm install
cp .env.example .env.local
npm run dev                 # http://localhost:3000
# production:
npm run build && npm start
```

### Docker

The `Dockerfile` builds an Ubuntu 20.04 image with Node 22 and both projects' dependencies already installed:

```bash
docker build -t shop-online .
docker run -it -p 3000:3000 -p 5000:5000 \
  -e MONGO_URI="<your-uri>" -e JWT_SECRET="<secret>" \
  shop-online bash
# inside the container:
./run.sh
```

Inside a container, `localhost` refers to the container itself, so `MONGO_URI` must point to MongoDB Atlas or to a MongoDB host the container can reach.

---

## Known limitations / ideas for improvement

- **The cart is saved per browser.** It's kept in `localStorage`, not in the database, so it doesn't follow you to another device. There's no "My orders" page yet; `GET /api/orders/mine` is ready for one.
- **No online payment.** Orders are cash on delivery, and the Stripe packages are installed but not used yet.
- **The mobile menu** (`components/Menu.tsx`) still has placeholder links that all go to `/`, so on a phone you need to type URLs such as `/login` or `/cart` directly.
- **Footer links** to `/products`, `/categories/…`, `/faq` and `/returns` lead to the 404 page, because those pages don't exist yet.
- **Missing images:** the seed data uses `shoes1.jpg` to `shoes4.jpg`, which aren't in `public/shoes/`, so those four products show no photo.
- **Fixed navbar overlap:** on desktop it covers the top of the product and deals pages, including their headings.
- **Unused pieces:** `api/auth/[...nextauth].js` isn't connected to Express.
- **About the seed data:** prices are on different scales across categories (for example, makeup is around 1,299 and bags around 79.99), so mixed currencies show up side by side.

---

## Tech stack

**Frontend:** Next.js 15 (App Router, Turbopack), React 19, TypeScript, Tailwind CSS 4, Framer Motion, Axios, react-toastify, react-icons
**Backend:** Node.js, Express 5, Mongoose 8, bcrypt, jsonwebtoken, dotenv, cors

---

<div align="center">

**Built by [Mian Basam Ahmad](https://github.com/Mian-Basam)** · Software Engineer & Tech Lead

[![Blog](https://img.shields.io/badge/Blog-mian--basam.github.io-222222?style=flat-square&logo=githubpages&logoColor=white)](https://mian-basam.github.io) [![LinkedIn](https://img.shields.io/badge/LinkedIn-Connect-0A66C2?style=flat-square&logo=linkedin&logoColor=white)](https://www.linkedin.com/in/mian-basam-ahmad-68b997147/) [![GitHub](https://img.shields.io/badge/GitHub-Mian--Basam-181717?style=flat-square&logo=github&logoColor=white)](https://github.com/Mian-Basam)

<sub>If this project helped you, consider giving it a ⭐</sub>

</div>
