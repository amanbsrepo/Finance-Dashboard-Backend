# Finance Records API

[![Verify](https://github.com/amanbsrepo/Finance-Dashboard-Backend/actions/workflows/verify.yml/badge.svg)](https://github.com/amanbsrepo/Finance-Dashboard-Backend/actions/workflows/verify.yml)

A backend where a team records the money it earns and spends. It decides who may see or change each record,
keeps a history of every change, and calculates totals.

**Built with** Node.js, Express, PostgreSQL, Docker, Jest and GitHub Actions.

![The API documentation page, listing the sign-in and user endpoints](docs/screenshots/api-docs.png)

## Why it exists

Many small teams keep their accounts in a shared spreadsheet. That causes four problems, and this project solves
each of them:

| Problem with a shared sheet | What this API does |
| --- | --- |
| Anyone with the link can change a number | Each person has a role that limits what they can do |
| Nobody knows who changed an amount | Every change is saved with the person, the time, and the old and new values |
| The same payment gets entered twice | A repeated request returns the first record instead of adding another |
| Small rounding errors make totals wrong | Money is stored in whole paise, so `0.1 + 0.2` is exactly `0.3` |

This repository is the backend only. A website or mobile app would call it. Until then, you can try everything on
the documentation page shown above.

## See it working

**An analyst asks for the totals.**

![The summary endpoint returns total income, total expenses and the balance](docs/screenshots/summary.png)

**A viewer tries to add a record and is refused.** Viewers can only read.

![The create record endpoint returns 403, access denied](docs/screenshots/viewer-blocked.png)

**An admin checks what happened to a record.** The amount changed from 1499.99 to 1599.99.

![The audit log shows the record before and after the change](docs/screenshots/audit-log.png)

## Who can do what

| Action | Viewer | Analyst | Admin |
| --- | :---: | :---: | :---: |
| Read records | ✅ | ✅ | ✅ |
| Add and change records, see reports | | ✅ | ✅ |
| Delete records, manage people, read the change history | | | ✅ |

Everyone who signs up starts as a viewer. Only an admin can give someone another role.

## Run it on your computer

You need [Node.js](https://nodejs.org) 20 or newer and [Docker](https://www.docker.com/products/docker-desktop/).

1. Download the project and install its packages.

   ```bash
   git clone https://github.com/amanbsrepo/Finance-Dashboard-Backend.git
   cd Finance-Dashboard-Backend
   npm ci
   cp .env.example .env
   ```

2. Create a secret key. The API uses it to sign login tokens.

   ```bash
   node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"
   ```

   Open `.env` and paste the result after `JWT_SECRET=`.

3. Start the database, add sample data and start the API.

   ```bash
   docker compose up -d --wait db
   npm run seed
   npm run dev
   ```

4. Open http://localhost:3000/docs. Sign in with `POST /api/auth/login`, copy the `token` from the answer, and
   paste it into **Authorize**.

| Sample account | Password |
| --- | --- |
| `admin@finance.dev` | `Admin@123` |
| `analyst@finance.dev` | `Analyst@123` |
| `viewer@finance.dev` | `Viewer@123` |

<details>
<summary>Run the API in Docker too, without sample data</summary>

Set `JWT_SECRET` and the three `ADMIN_` values in `.env`, then:

```bash
docker compose up --build --wait
docker compose exec api npm run create-admin
```

</details>

## How it works

```mermaid
flowchart LR
    A[Request] --> B{Signed in and<br>account active?}
    B -- No --> X[401]
    B -- Yes --> C{Role allowed?}
    C -- No --> Y[403]
    C -- Yes --> D{Input valid?}
    D -- No --> Z[400]
    D -- Yes --> E[Business rules]
    E --> F[(PostgreSQL)]
```

A change to a record and its history entry are saved in one database transaction. Either both are saved or neither
is, so the history can never miss a change.

```text
src/routes/        Which address does what, and who may use it
src/middleware/    Sign-in, role and input checks
src/controllers/   Reads the request and sends the answer
src/services/      Business rules and transactions
src/models/        SQL queries
src/config/        Database connection, table definitions and sample data
tests/             Automated tests
```

## Design choices

| Choice | Reason | Cost |
| --- | --- | --- |
| Look up the user on every request | A removed or demoted person loses access at once, even with a valid token | One more query per request |
| Store money as whole paise | Decimals such as 0.1 are not exact in most programming languages | Amounts are converted on the way in and out |
| Lock rows while changing them | Two admins cannot remove each other at the same moment and leave no admin | The second request waits briefly |
| Block edits to the history inside PostgreSQL | A bug in the API cannot rewrite the past | Mistakes stay visible for good |
| Hide deleted records instead of erasing them | The history still makes sense later | The table keeps growing |
| Write SQL by hand | Every query is easy to read and explain | More code than with an ORM |

## Endpoints

| Address | Purpose |
| --- | --- |
| `POST /api/auth/register`, `POST /api/auth/login`, `GET /api/auth/me` | Sign up, sign in, see your account |
| `GET, POST /api/records`, `GET, PATCH, DELETE /api/records/:id` | Work with records, with filters and pages |
| `GET /api/dashboard`, and `/summary`, `/categories`, `/trends`, `/activity` below it | Reports |
| `GET, POST /api/users`, `GET, PATCH, DELETE /api/users/:id` | Manage people |
| `GET /api/audit-logs` | Change history |

To make adding a record safe to repeat, send an `Idempotency-Key` header with a unique value. `/docs` describes every
field and error.

## Tests

```bash
docker compose up -d --wait db
npm test
```

The tests send real HTTP requests to the API and use a real PostgreSQL database. They work in temporary
schemas, so your data is not touched. They cover roles, wrong input, money, the change history, and requests that
arrive at the same moment.

On every push, GitHub Actions runs them on Node.js 22 and 24. It then starts the whole Docker setup and signs in to it.

## What it does not do yet

- It has no website or app of its own.
- It supports one organisation and one currency. Every signed-in user can read all records.
- Logins last one hour and cannot be renewed without signing in again.
- Old idempotency keys are not cleaned up.
- The request limit is counted per server, so it would need shared storage with several servers.
