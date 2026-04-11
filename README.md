# Finance Dashboard Backend API

A production-quality REST API for a finance dashboard system — featuring role-based access control, financial record management, and analytics endpoints.

Built with **Node.js**, **Express**, and **SQLite** (via `better-sqlite3`).

---

## Table of Contents

- [Tech Stack](#tech-stack)
- [Architecture Overview](#architecture-overview)
- [Role-Based Access Control](#role-based-access-control)
- [Getting Started](#getting-started)
- [API Reference](#api-reference)
- [Design Decisions & Assumptions](#design-decisions--assumptions)
- [Running Tests](#running-tests)

---

## Tech Stack

| Layer        | Technology                          |
|--------------|-------------------------------------|
| Runtime      | Node.js 18+                         |
| Framework    | Express 4                           |
| Database     | SQLite via `better-sqlite3`         |
| Auth         | JWT (jsonwebtoken)                  |
| Validation   | Zod                                 |
| Security     | Helmet, CORS, express-rate-limit    |
| Testing      | Jest + Supertest                    |
| Password     | bcryptjs (cost factor 12)           |

---

## Architecture Overview

```
src/
├── config/
│   ├── database.js      # SQLite connection, schema init, test DB
│   └── seed.js          # Seed script for default users & sample data
├── controllers/         # Handle HTTP layer — parse request, call service, send response
│   ├── auth.controller.js
│   ├── user.controller.js
│   ├── record.controller.js
│   └── dashboard.controller.js
├── middleware/
│   ├── auth.middleware.js     # JWT verification + role authorization
│   ├── validate.middleware.js # Zod schema validation for body & query
│   └── error.middleware.js    # Central error handler + 404 handler
├── models/              # Direct database access layer
│   ├── user.model.js
│   └── record.model.js
├── routes/              # Route definitions with middleware chains
│   ├── auth.routes.js
│   ├── user.routes.js
│   ├── record.routes.js
│   └── dashboard.routes.js
├── services/            # Business logic — isolated from HTTP concerns
│   ├── auth.service.js
│   ├── user.service.js
│   ├── record.service.js
│   └── dashboard.service.js
├── utils/
│   ├── jwt.js           # Token sign/verify helpers
│   ├── response.js      # Consistent API response shapes
│   └── validators.js    # Zod schemas for all inputs
├── app.js               # Express app factory (accepts optional DB for testing)
└── server.js            # HTTP server entry point
tests/
├── auth.test.js
└── records-dashboard.test.js
```

The project follows a **Controller → Service → Model** pattern:
- **Controllers** handle HTTP concerns only (parsing, responding)
- **Services** contain all business logic and throw domain errors
- **Models** handle SQL and return plain objects

---

## Role-Based Access Control

| Action                         | Viewer | Analyst | Admin |
|--------------------------------|--------|---------|-------|
| Login / Register               | ✅     | ✅      | ✅    |
| View own profile               | ✅     | ✅      | ✅    |
| List financial records         | ✅     | ✅      | ✅    |
| View single record             | ✅     | ✅      | ✅    |
| Create financial record        | ❌     | ✅      | ✅    |
| Update financial record        | ❌     | ✅      | ✅    |
| Delete financial record        | ❌     | ❌      | ✅    |
| Access dashboard analytics     | ❌     | ✅      | ✅    |
| List / manage users            | ❌     | ❌      | ✅    |
| Update user roles/status       | ❌     | ❌      | ✅    |

Access control is enforced at the route level using `authenticate` (JWT check) and `authorize(...roles)` middleware. No frontend tricks — the backend rejects unauthorized requests outright with `403 Forbidden`.

---

## Getting Started

### Prerequisites
- Node.js 18 or higher
- npm

### 1. Clone the repository

```bash
git clone https://github.com/amanbsrepo/finance-dashboard-backend.git
cd finance-dashboard-backend
```

### 2. Install dependencies

```bash
npm install
```

### 3. Set up environment variables

```bash
cp .env.example .env
```

Edit `.env` and set a strong `JWT_SECRET`. Everything else has sensible defaults.

### 4. Seed the database

```bash
npm run seed
```

This creates the SQLite database and populates it with three test users and sample financial records.

**Default credentials:**

| Role    | Email                  | Password     |
|---------|------------------------|--------------|
| Admin   | admin@finance.dev      | Admin@123    |
| Analyst | analyst@finance.dev    | Analyst@123  |
| Viewer  | viewer@finance.dev     | Viewer@123   |

### 5. Start the server

```bash
# Development (auto-restart on changes)
npm run dev

# Production
npm start
```

Server runs at: `http://localhost:3000`

---

## API Reference

All API responses follow this shape:

```json
{
  "success": true,
  "message": "Human readable message",
  "data": { }
}
```

Errors:

```json
{
  "success": false,
  "message": "What went wrong",
  "errors": [{ "field": "email", "message": "Invalid email" }]
}
```

### Authentication

All protected routes require: `Authorization: Bearer <token>`

#### `POST /api/auth/register`
Register a new user.

```json
{
  "name": "Alice",
  "email": "alice@example.com",
  "password": "Alice@123",
  "role": "analyst"
}
```

#### `POST /api/auth/login`
Login and receive a JWT.

```json
{
  "email": "alice@example.com",
  "password": "Alice@123"
}
```

#### `GET /api/auth/me`
Get the currently authenticated user's profile. 🔒

---

### Users *(Admin only)*

| Method | Path             | Description         |
|--------|------------------|---------------------|
| GET    | /api/users       | List all users      |
| GET    | /api/users/:id   | Get user by ID      |
| PATCH  | /api/users/:id   | Update role/status  |
| DELETE | /api/users/:id   | Delete a user       |

**PATCH body:**
```json
{
  "role": "analyst",
  "status": "inactive"
}
```

---

### Financial Records

| Method | Path              | Access          | Description              |
|--------|-------------------|-----------------|--------------------------|
| GET    | /api/records      | All roles       | List with filters        |
| GET    | /api/records/:id  | All roles       | Get single record        |
| POST   | /api/records      | Analyst, Admin  | Create record            |
| PATCH  | /api/records/:id  | Analyst, Admin  | Update record            |
| DELETE | /api/records/:id  | Admin only      | Soft delete              |

**Query Parameters for GET /api/records:**

| Param    | Type   | Example       | Description              |
|----------|--------|---------------|--------------------------|
| type     | string | income        | Filter by type           |
| category | string | Marketing     | Filter by category       |
| dateFrom | date   | 2024-01-01    | Start date (YYYY-MM-DD)  |
| dateTo   | date   | 2024-12-31    | End date (YYYY-MM-DD)    |
| page     | number | 1             | Page number              |
| limit    | number | 20            | Items per page (max 100) |

**POST body:**
```json
{
  "amount": 5000.00,
  "type": "income",
  "category": "Sales",
  "date": "2024-03-15",
  "description": "Q1 product sales"
}
```

---

### Dashboard *(Analyst + Admin)*

| Method | Path                      | Description                        |
|--------|---------------------------|------------------------------------|
| GET    | /api/dashboard            | Full overview (all data combined)  |
| GET    | /api/dashboard/summary    | Total income, expenses, net        |
| GET    | /api/dashboard/categories | Breakdown by category & type       |
| GET    | /api/dashboard/trends     | Monthly income vs expense trends   |
| GET    | /api/dashboard/activity   | Most recent records                |

All dashboard endpoints accept optional `dateFrom` and `dateTo` query params. `/api/dashboard/trends` also accepts `year`.

**Example summary response:**
```json
{
  "total_income": 266000,
  "total_expenses": 25500,
  "net_balance": 240500,
  "total_records": 12
}
```

---

### Health Check

`GET /health` — Returns server status. No authentication required.

---

## Running Tests

```bash
npm test
```

Tests use an **in-memory SQLite database** so they are fully isolated, fast, and leave no side effects. Each test suite sets up its own data.

```bash
npm run test:coverage   # With coverage report
```

Test coverage includes:
- User registration, login, and profile endpoints
- All RBAC rules (viewer/analyst/admin restrictions)
- Financial record CRUD
- Input validation rejection
- Dashboard analytics endpoints
- Error cases (404, 401, 403, 409)

---

## Design Decisions & Assumptions

**SQLite over PostgreSQL:** SQLite was chosen for zero-config local setup while still being a proper relational database. The model layer abstracts the database — swapping to PostgreSQL requires only changing the `database.js` config and installing `pg`.

**Soft deletes for records:** Financial records use `is_deleted = 1` instead of hard deletes. This is standard in finance systems where audit trails matter.

**Zod for validation:** Zod provides type-safe schema validation with detailed error paths. Validation runs at the middleware level — controllers only see clean data.

**App factory pattern:** `createApp(db)` accepts an optional database connection. This makes testing trivial — tests pass an in-memory DB and get full isolation without mocking.

**JWT stored client-side:** No server-side session storage is needed. Token contains `id`, `email`, `role`, and `name` — enough for all authorization decisions without a DB round-trip per request.

**Role assignment during registration:** Any role can be assigned during registration in this implementation. In a real system, only admins would be able to assign privileged roles — this would be enforced by requiring an admin token to create analyst/admin accounts.

**WAL mode for SQLite:** Write-Ahead Logging is enabled for better concurrent read performance.
