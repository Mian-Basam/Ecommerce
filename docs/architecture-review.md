# Architecture and performance review

I load-tested the ShopOnline API with a large dataset, found four problems, and fixed each one in its own pull request. The most serious was not about speed: the store could sell items it did not have.

## Results

Median of 5 runs. Old and new versions were run alternately on the same machine.

| | Before | After |
|---|---|---|
| Items sold with 100 in stock | 487 | **100** |
| Post a review, p95 | 252.9 ms | **11.9 ms** |
| Product list, p95 | 508.7 ms | **38.7 ms** |
| Product page, p95 | 394.8 ms | **68.5 ms** |
| Order history, p95 | 334.2 ms | **61.7 ms** |
| Queries for a 5-item checkout | 12 | **8** |
| 5-item checkout, p95 | 121.7 ms | 124.3 ms (no change) |
| Search with no match, p95 | 314.9 ms | 324.1 ms (no change) |
| Search for a common word, p95 | 414.0 ms | 430.2 ms (no change) |

Median (p50) search times were about 20% higher after the changes. The slowest and fastest runs of both versions overlap at p95, so I treat search as unchanged, not improved.

p95 means that 95% of requests were at least this fast.

## How I measured

- **Data:** 20,000 products, 60,000 reviews (10,000 on one product) and 50,000 orders.
- **Load:** 500 requests from 10 concurrent users per operation. Reviews used 100 requests, one at a time.
- **Stock test:** 50 simultaneous buyers for a product with 10 in stock, repeated 10 times.
- **Machine:** 2 CPU cores and 8 GB of memory, with Node.js 22 and MongoDB 9. The API, the database and the load generator shared the machine.

The script is in [`bench/bench.js`](../Ecommerce/shop-online-backend/bench/bench.js). To repeat the test, start MongoDB and run:

```bash
cd Ecommerce/shop-online-backend
npm ci
npm run bench
```

It uses its own database and deletes it afterwards. Your times will differ, so compare versions on one machine.

## 1. Checkout sold more than was in stock

[Issue #2](https://github.com/Mian-Basam/Ecommerce/issues/2) · [Pull request #6](https://github.com/Mian-Basam/Ecommerce/pull/6)

**Cause:** the code read the stock, checked it, and reduced it in a later step. Every buyer who arrived in between saw the same stock.

```mermaid
sequenceDiagram
    participant A as Buyer A
    participant B as Buyer B
    participant DB as MongoDB
    Note over A,DB: Before
    A->>DB: How many are left?
    DB-->>A: 1
    B->>DB: How many are left?
    DB-->>B: 1
    A->>DB: Reduce by 1
    B->>DB: Reduce by 1 (now -1)
    Note over A,DB: After
    A->>DB: Reduce by 1 if at least 1 is left
    DB-->>A: Done
    B->>DB: Reduce by 1 if at least 1 is left
    DB-->>B: Sold out
```

**Options**

| Option | Why or why not |
|---|---|
| **Conditional update (chosen)** | MongoDB checks and changes one document in a single step. Works on any MongoDB setup |
| Transaction | Also covers a crash halfway through, but needs a replica set |
| Lock or queue | Another service to run, for a problem the database already solves |

**Trade-off:** if the server stops between taking stock and saving the order, that stock stays reserved. I would move to a transaction once the database runs as a replica set.

## 2. Checkout ran a query for every item

[Issue #3](https://github.com/Mian-Basam/Ecommerce/issues/3) · [Pull request #7](https://github.com/Mian-Basam/Ecommerce/pull/7)

Products were looked up one after another. They are now loaded together, which cuts a 5-item cart from 12 queries to 8.

**This did not make checkout faster in my test.** The database was on the same machine, so each query cost almost nothing. It should help when the database is on another server, but I have not measured that yet.

## 3. Reviews got slower as they piled up

[Issue #4](https://github.com/Mian-Basam/Ecommerce/issues/4) · [Pull request #8](https://github.com/Mian-Basam/Ecommerce/pull/8)

Every new review loaded all the others to work out the average again. The average is now updated from the stored rating and count, in one database step. Simultaneous reviews are also all counted, which was not guaranteed before.

**Trade-off:** if reviews can be edited or deleted in future, those actions must update the average too.

## 4. Pages scanned whole collections

[Issue #5](https://github.com/Mian-Basam/Ecommerce/issues/5) · [Pull request #9](https://github.com/Mian-Basam/Ecommerce/pull/9)

Product pages, order history and the product list had no matching indexes. I added three, each with the same filter and sort order as its query.

**The first version made something worse.** Searches with no match became about 3 times slower, from 150 ms to 449 ms at p50, because MongoDB followed the new index and fetched products one by one. Searches now skip that index. I only noticed because the benchmark covered search, which I had not meant to change.

## Structure

Checkout rules moved out of the route into [`services/orderService.js`](../Ecommerce/shop-online-backend/services/orderService.js).

```mermaid
flowchart LR
    subgraph Before
        R1["Route: HTTP, prices,<br/>stock and orders"] --> D1[(MongoDB)]
    end
    subgraph After
        R2["Route: HTTP only"] --> S2["Order service:<br/>prices, stock and orders"] --> D2[(MongoDB)]
    end
```

Product and review rules are still in their route. They are short, so moving them would add files without making them clearer.

## What I would do next

1. **Search:** it still reads every product. A text index is fast but matches whole words only, so "lip" would no longer find "Lipstick". A search engine would solve both, at the cost of another service.
2. **Product page:** it returns all reviews at once, so a product with thousands of reviews needs pages of results.
3. **Measure a deployed version**, with the database on a separate server.
