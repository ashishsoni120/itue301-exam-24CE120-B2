# SwiftParcel — Courier Booking & Tracking System

Full-stack courier booking, tracking, and dispatch operations platform built with **React (Vite)**, **Express.js**, and **MongoDB (Mongoose)** for **ITUE301: Advanced Web Development Frameworks (Set A)**.

---

## Project Structure

```text
expra/
├── backend/
│   ├── controllers/         # Auth, Hub, and Parcel route handlers
│   ├── events/              # Shared ParcelEventEmitter singleton
│   ├── listeners/           # Async parcel-booked notification listener
│   ├── middleware/          # requestLogger, authGuard, authorize, validateParcel, errorHandler
│   ├── models/              # Mongoose schemas pinned to Customer, Hub, Parcel
│   ├── routes/              # /api/v1/auth, /api/v1/hubs, /api/v1/parcels
│   ├── scripts/seed.js      # Seeds hubs (including non-operational) + demo accounts & parcels
│   ├── tests/api.test.js    # Integration tests (node:test + supertest)
│   ├── utils/               # Charge calculation, status flow, node-cache helper
│   ├── app.js               # Express pipeline configuration
│   ├── server.js            # Entry point (loads env, listener, MongoDB, HTTP server)
│   └── .env.example
├── frontend/
│   ├── src/
│   │   ├── components/      # NavBar, ProtectedRoute, ParcelCard, Radix UI primitives
│   │   ├── context/         # AuthContext ({ customer, token, role }, login, logout)
│   │   ├── lib/             # Charge formula, status color map, utilities
│   │   ├── pages/           # LoginPage, BookParcelPage, MyParcelsPage, lazy AgentPanel
│   │   ├── services/        # Fetch API wrapper with Bearer token & 401 handling
│   │   └── styles/          # Locked design tokens, reduced-motion & stagger animations
│   ├── .env.example
│   └── vite.config.js
├── .env.example
└── README.md
```

---

## MongoDB Setup

1. Create a MongoDB database (local MongoDB Community Server or MongoDB Atlas cluster).
2. Copy `backend/.env.example` to `backend/.env` and set your connection string and secrets:

```env
PORT=5000
MONGO_URI=mongodb+srv://<username>:<password>@<cluster-host>/swiftparcel?retryWrites=true&w=majority
JWT_SECRET=replace_with_a_strong_secret_key
CORS_ORIGIN=http://localhost:5173
```

3. Seed initial hubs (4 hubs, including 1 non-operational hub), demo accounts, and sample parcels:

```bash
cd backend
npm run seed
```

> **Note:** Never commit real `.env` files. Only `.env.example` templates are tracked in git.

---

## Running the Project

### 1. Backend (Express + MongoDB)

```bash
cd backend
npm install
npm start        # or: node server.js
```

To run the automated API integration test suite:

```bash
cd backend
npm test
```

### 2. Frontend (React + Vite)

Copy `frontend/.env.example` to `frontend/.env`:

```env
VITE_API_URL=http://localhost:5000/api/v1
```

Then install dependencies and start Vite:

```bash
cd frontend
npm install
npm run dev
```

To create a production build:

```bash
cd frontend
npm run build
```

### Demo Credentials (created by `npm run seed`)

| Role | Email | Password |
|---|---|---|
| Customer | `customer@swiftparcel.in` | `Swift@123` |
| Agent | `agent@swiftparcel.in` | `Swift@123` |

---

## REST API & Richardson Maturity Model

SwiftParcel reaches **Richardson Maturity Model Level 2**: endpoints map cleanly to noun-based resource URIs (`/api/v1/auth`, `/api/v1/hubs`, `/api/v1/parcels`) and use semantically appropriate HTTP verbs (`GET`, `POST`, `PATCH`) with standard status codes (`200`, `201`, `400`, `401`, `403`, `404`, `409`, `500`). It does not reach Level 3 because JSON responses do not embed HATEOAS hypermedia action links.

---

## Task 2: Lazy Loading Bundle Evidence

`AgentPanel` is loaded via `React.lazy(() => import('./pages/AgentPanel'))` inside a `Suspense` boundary (`"Loading agent tools…"`).

| Build Mode | Main JS Chunk (`index-*.js`) | Lazy Agent Chunk (`AgentPanel-*.js`) |
|---|---|---|
| Before lazy loading | `479.56 kB` (gzip `147.97 kB`) | None (bundled in main JS) |
| After lazy loading | `467.82 kB` (gzip `146.14 kB`) | `12.87 kB` (gzip `4.08 kB`) |

---

## Task 5: Hub Caching (`node-cache`) & Timing Evidence

`GET /api/v1/hubs` caches the hub list under `'hubs:all'` with a 60-second TTL and sets `X-Cache: MISS` or `X-Cache: HIT`. `PATCH /api/v1/hubs/:id` deletes `'hubs:all'` so subsequent reads refresh from MongoDB.

Measured end-to-end API timings from `backend/tests/api.test.js`:

| Request # | `X-Cache: MISS` (ms) | `X-Cache: HIT` (ms) |
|---|---:|---:|
| 1 | `39.88` | `2.56` |
| 2 | `31.88` | `2.11` |
| 3 | `28.45` | `2.08` |
| **Average** | **`33.40 ms`** | **`2.25 ms`** |

**Interpretation:** Cache `HIT` responses are roughly 14.8× faster than `MISS` responses because serving the serialized hub list from in-memory `node-cache` avoids MongoDB Atlas network round-trips and query execution overhead.

---

## Task 5: Scaling Analysis (3 Load-Balanced Instances)

Running 3 backend instances behind a load balancer breaks in-memory `node-cache` and in-process `EventEmitter` because each instance has isolated process memory: invalidating `'hubs:all'` on Instance A leaves stale hub data cached on Instances B and C, and any in-flight `parcel-booked` timer inside a crashed or restarted instance is permanently lost. To preserve **stateless service design**, replace `node-cache` with a shared external cache such as **Redis** so all instances read and invalidate the same key space, and replace the in-process `EventEmitter` with a durable distributed message queue/broker (such as **BullMQ on Redis**, **RabbitMQ**, or **Amazon SQS**) processed by background workers independently of HTTP request lifecycles.
