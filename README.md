# Sweety — Blood Glucose Tracker

Sweety is a full-stack blood glucose tracker where users can register/log in, record up to 4 daily glucose readings across standard meal slots, edit/delete their own readings, and view Daily, Month-to-date, and Previous-Month summary reports with a trend chart.

## Tech Stack

- **Backend:** Node.js, Express, PostgreSQL (`pg` with plain parameterized SQL — no ORM), `bcrypt`, `jsonwebtoken`, `dotenv`, `cors`
- **Frontend:** React (Vite), React Router, `axios`, Recharts, plain CSS
- **Testing:** Jest, Supertest (with a separate `TEST_DATABASE_URL`)
- **Infrastructure:** Docker Compose (PostgreSQL 16) or Supabase / local PostgreSQL

## Prerequisites

- **Node.js** (v18+ recommended; built on v26) & **npm**
- **PostgreSQL** (via Docker Desktop + Docker Compose, local PostgreSQL, or a hosted Postgres like Supabase)

## Project Structure

```text
sweety/
  server/
    db/                 # pg Pool, 001_init.sql migration, migrate.js, seed.js
    src/
      controllers/      # HTTP handlers
      middleware/       # authMiddleware (JWT) & centralized errorHandler
      routes/           # Express routers (/auth, /readings, /reports)
      services/         # Business logic & plain SQL queries
      utils/            # AppError
      validators/       # Input & date validation
    tests/              # Jest + Supertest unit and integration tests
    utils/              # Pure calendar dateRanges helpers
  client/
    src/
      api/              # Axios instance with JWT & 401 interceptors
      components/       # Navbar, ProtectedRoute, ReadingForm, ReadingList
      context/          # AuthContext (token + user in localStorage)
      pages/            # LoginPage, RegisterPage, DashboardPage, ReportsPage
      utils/            # Timezone-safe date & range formatting helpers
  docker-compose.yml
  .env.example
  README.md
```

## Installation & Environment Setup

1. **Clone and install dependencies:**
   ```bash
   cd sweety/server
   npm install

   cd ../client
   npm install
   ```

2. **Create `.env` in the `sweety/` root:**
   ```bash
   cd ..
   cp .env.example .env
   ```
   Fill in your values in `sweety/.env`:
   - `PORT` — Backend API port (default `5000`)
   - `POSTGRES_USER`, `POSTGRES_PASSWORD`, `POSTGRES_DB`, `POSTGRES_PORT` — Used by `docker-compose.yml`
   - `DATABASE_URL` — Main PostgreSQL connection string
   - `DB_SSL` — Optional (`true` / `false`). Auto-enables SSL for non-localhost hosts (e.g., Supabase) when unset
   - `TEST_DATABASE_URL` — Separate PostgreSQL database used **only** by `npm test`
   - `JWT_SECRET` — Long random secret string for signing JWTs
   - `JWT_EXPIRES_IN` — Token lifetime (e.g., `7d`)
   - `CLIENT_URL` — Allowed frontend CORS origin (e.g., `http://localhost:5173`)
   - `VITE_API_URL` — Backend URL read by the Vite client (e.g., `http://localhost:5000`)

## Database Setup & Migrations

### Option 1: Docker Compose (Recommended for Local Dev)
Start PostgreSQL using `docker-compose.yml`:
```bash
cd sweety
docker compose up -d
```
Wait a few seconds for PostgreSQL to become healthy, then make sure `DATABASE_URL` in `.env` matches your `POSTGRES_*` values (for example `postgresql://postgres:your_password@localhost:5432/sweety`).

### Option 2: Supabase or Local PostgreSQL
- **Supabase:** Copy your **Session pooler** connection string (IPv4-compatible) from Supabase Dashboard → **Connect** into `DATABASE_URL` in `.env`. (`postgres` database already exists, so no `CREATE DATABASE` is needed.)
- **Local PostgreSQL:** Create the database in `psql` or pgAdmin:
  ```sql
  CREATE DATABASE sweety;
  ```

### Run the SQL Migration
```bash
cd sweety/server
npm run migrate
```
This runs `server/db/001_init.sql` in a transaction to create `users`, `readings`, constraints, and `idx_readings_user_date`.

## Running the App

- **Start the backend API (dev mode with nodemon):**
  ```bash
  cd sweety/server
  npm run dev
  ```
  (Or `npm start` for production mode.)

- **Start the React frontend (in a second terminal):**
  ```bash
  cd sweety/client
  npm run dev
  ```
  Open `http://localhost:5173`.

## Seeding Sample Data

Populate a demo user (`demo@sweety.com` / `Demo@1234`) with 40 days of realistic readings across the previous and current months:
```bash
cd sweety/server
npm run seed
```
Re-running `npm run seed` is safe — it deletes the existing `demo@sweety.com` user (cascading to their readings) and inserts fresh sample data.

## Running Tests

Integration tests require a **separate** PostgreSQL database via `TEST_DATABASE_URL` so your dev data is never truncated:
1. Create `sweety_test` (e.g., `CREATE DATABASE sweety_test;`) and set `TEST_DATABASE_URL` in `sweety/.env`.
2. Run Jest + Supertest:
   ```bash
   cd sweety/server
   npm test
   ```
   `npm test` runs `jest --runInBand`, automatically ensures `001_init.sql` is applied to `TEST_DATABASE_URL`, and runs `TRUNCATE TABLE readings, users RESTART IDENTITY CASCADE` between tests.

## API Endpoints

| Method | Path | Auth | Description |
| --- | --- | --- | --- |
| `GET` | `/health` | No | Health check (`{ status: "ok" }`) |
| `POST` | `/auth/register` | No | Validate name/email/password (min 8 chars), hash password, return `{ token, user }` |
| `POST` | `/auth/login` | No | Verify credentials, return `{ token, user }` |
| `POST` | `/readings` | Bearer JWT | Create reading (`reading_date`, `slot`, `value` 40–600) |
| `GET` | `/readings` | Bearer JWT | List user's readings (`?date=`, `?from=&to=`, `?page=1&limit=20`) |
| `PUT` | `/readings/:id` | Bearer JWT | Update owned reading (`404` if missing or owned by another user) |
| `DELETE` | `/readings/:id` | Bearer JWT | Delete owned reading (`404` if missing or owned by another user) |
| `GET` | `/reports/daily?date=` | Bearer JWT | Stats (`highest`, `lowest`, `average`, `count`, `from`, `to`) + `readings` for `date` |
| `GET` | `/reports/month-to-date?date=` | Bearer JWT | Stats from 1st of `date`'s month through `date` |
| `GET` | `/reports/monthly?date=` | Bearer JWT | Stats for the entire previous month (1st to last day) |

All errors return consistent JSON: `{ "error": "message" }`.

## Notes & Design Assumptions

- **Timezone Handling:** Blood glucose slots belong to calendar days (`YYYY-MM-DD`), not UTC instants. On the backend, SQL queries select `TO_CHAR(reading_date, 'YYYY-MM-DD')` so `pg` does not parse `DATE` into a local-midnight `Date` that shifts backward when serialized to UTC JSON. On both client and server, `getTodayDateString()` reads local `getFullYear()` / `getMonth()` / `getDate()` instead of `toISOString().slice(0, 10)`. Assumption: the server and user share the same calendar day; a multi-timezone deployment would pass the user's local date/IANA timezone explicitly.
- **How Dates Are Compared:** All date comparisons (`dateStr > todayStr`, `reading_date BETWEEN $2 AND $3`, and `server/utils/dateRanges.js`) use pure `YYYY-MM-DD` lexicographical ordering and integer year/month/day calendar math (handling leap years, century rules, and January-to-previous-December rollbacks) without `new Date("YYYY-MM-DD")` UTC pitfalls.
- **Password Rules:** Passwords must be at least 8 characters, are hashed with `bcrypt` (10 salt rounds), and `password_hash` is never selected in `RETURNING` or returned in any API response.
- **One Reading Per Slot Meaning:** Each user can log at most one reading per meal slot (`Morning (fasting)`, `After breakfast`, `After lunch`, `After dinner`) per day, enforced by both backend validation (`409` conflict / `400` max 4 per day) and PostgreSQL `UNIQUE (user_id, reading_date, slot)` + `CHECK` constraints. On `PUT`, the current reading ID is excluded from both checks.

## What I'd Improve With More Time

- **Redis Caching for Reports:** Cache `/reports/daily`, `/reports/month-to-date`, and `/reports/monthly` per `(userId, range)` and invalidate on reading create/update/delete.
- **BullMQ Reminder Jobs:** Schedule background reminder jobs for users who haven't logged expected daily meal slots.
- **Doctor Role & Sharing:** Add role-based access (`patient` / `doctor`) so patients can grant read-only dashboard/report access to their clinician.
- **Frontend Tests:** Add Vitest + React Testing Library tests for `ReadingForm`, `ReportsPage`, and `AuthContext`.
- **Refresh Tokens:** Move from a single `localStorage` JWT to short-lived access tokens paired with `HttpOnly` refresh cookies to mitigate XSS risk.
- **Rate Limiting:** Add `express-rate-limit` on `/auth/login` and `/auth/register` to prevent brute-force attempts.
