# Finance Records API

[![Verify](https://github.com/amanbsrepo/Finance-Dashboard-Backend/actions/workflows/verify.yml/badge.svg)](https://github.com/amanbsrepo/Finance-Dashboard-Backend/actions/workflows/verify.yml)

A REST API for a team's income and expense records. Viewers read, analysts edit, and admins manage people.
Every change is kept in an audit log.

**Built with** Node.js, Express, SQLite, Zod, JWT, Jest and Docker.

## What it does

- **Role-based access.** The role is read from the database on each request, so a demoted or deactivated user
  loses access at once, even with a valid token.
- **Exact money.** Amounts are stored as whole paise. `0.1 + 0.2` is `0.3`.
- **Audit log.** Each change is saved in the same transaction as its log entry. The log is append-only.
- **Safe retries.** Repeating a request with the same `Idempotency-Key` does not create a second record.
- **Reports.** Totals by date range, category and month.
- **Versioned migrations.** Databases made by the first version are upgraded without losing rows.

## Quick start

You need Node.js 20 or newer.

```bash
git clone https://github.com/amanbsrepo/Finance-Dashboard-Backend.git
cd Finance-Dashboard-Backend
npm ci
cp .env.example .env
```

Set `JWT_SECRET` in `.env`. The file shows a command that creates one. Then:

```bash
npm run seed   # optional sample data, for an empty development database
npm run dev
```

Open http://localhost:3000/docs to try the API. The sample accounts are `admin@finance.dev` / `Admin@123`,
`analyst@finance.dev` / `Analyst@123` and `viewer@finance.dev` / `Viewer@123`.

### Docker

Set `JWT_SECRET` and the three `ADMIN_` values in `.env`, then:

```bash
docker compose up --build --wait
docker compose exec api npm run create-admin
```

## Who can do what

| Action | Viewer | Analyst | Admin |
| --- | :---: | :---: | :---: |
| Read records | ✅ | ✅ | ✅ |
| Create and change records, read reports | | ✅ | ✅ |
| Delete records, manage users, read the audit log | | | ✅ |

Public signup always creates a viewer. Only an admin can give someone another role.

## API

| Method and path | Purpose |
| --- | --- |
| `POST /api/auth/register`, `POST /api/auth/login`, `GET /api/auth/me` | Sign up, sign in, own account |
| `GET, POST /api/users`, `GET, PATCH, DELETE /api/users/:id` | Manage users |
| `GET, POST /api/records`, `GET, PATCH, DELETE /api/records/:id` | Manage records, with filters and pages |
| `GET /api/dashboard`, `/summary`, `/categories`, `/trends`, `/activity` | Reports |
| `GET /api/audit-logs` | Change history |

`/docs` describes every field and error. A test compares that description with the routes in the code.

## How it is organised

```text
src/routes/        URLs, access rules and validation
src/controllers/   HTTP requests and responses
src/services/      Business rules and transactions
src/models/        SQL
src/config/        Database connection, migrations and sample data
tests/             API, security, migration and documentation tests
```

## Tests

```bash
npm test
npm run test:coverage
npm run lint
```

Tests send real HTTP requests to the app and use an in-memory SQLite database. GitHub Actions runs them on
Node.js 22 and 24, then builds the container and signs in to it.

## Design decisions

- **SQLite** keeps setup simple and suits one server. Moving to PostgreSQL would mean changing the queries, the
  date functions and the synchronous model code, not only the connection.
- **One database read per request** is the price of applying role changes immediately.
- **Soft delete** hides a record but keeps it for the audit history.
- **Users with records cannot be deleted.** Deactivate them instead.

## Limitations

- One organisation and one currency. Everyone who is signed in can read all records.
- Tokens cannot be refreshed. They expire after one hour by default.
- Idempotency keys are never cleaned up.
- The rate limit is kept in memory, so it resets on restart.
