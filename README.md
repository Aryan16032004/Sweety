# Sweety — Blood Glucose Tracker

Sweety is a full-stack blood glucose tracker where diabetes patients record up to 4 daily glucose readings across standard meal slots, view Daily, Month-to-Date, and Previous-Month summary reports with a trend chart, and doctors can view reports for patients assigned to them.

## Tech Stack

- **Backend:** Node.js, Express, PostgreSQL (`pg` with plain parameterized SQL — no ORM), `bcrypt`, `jsonwebtoken`, `dotenv`, `cors`
- **Frontend:** React (Vite), React Router, `axios`, Recharts, plain CSS
- **Testing:** Jest + Supertest (server unit & real-DB integration tests), Vitest + React Testing Library (frontend component tests)
- **Infrastructure:** Docker Compose (PostgreSQL 16) or Supabase / local PostgreSQL

## Prerequisites

- **Node.js** (v18+ recommended) & **npm**
- **PostgreSQL** (via Docker Desktop + Docker Compose, local PostgreSQL, or a hosted Postgres like Supabase)

## Project Structure

```text
sweety/
  server/
    db/                 # pg Pool, SQL migrations (001_init.sql, 002_doctor_role.sql), migrate.js, seed.js
    src/
      controllers/      # HTTP handlers
      middleware/       # authMiddleware (JWT), requireDoctor, centralized errorHandler
      routes/           # Express routers (/auth, /readings, /reports, /doctor)
      services/         # Business logic & plain SQL queries
      utils/            # AppError
      validators/       # Input & date validation
    tests/              # Jest + Supertest unit and integration tests
    utils/              # Pure calendar dateRanges helpers
  client/
    src/
      api/              # Axios instance with JWT & 401 interceptors
      components/       # Navbar, ProtectedRoute, ReadingForm, ReadingList, ReportSummary
      context/          # AuthContext (token + user in localStorage)
      pages/            # LoginPage, RegisterPage, DashboardPage, ReportsPage, DoctorPage
      tests/            # Vitest + React Testing Library component tests
      utils/            # Timezone-safe date formatting & glucose status helpers
  docker-compose.yml
  .env.example
  README.md
```

## Installation & Environment Setup

1. **Install dependencies:**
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
   - `TEST_DATABASE_URL` — Separate PostgreSQL database used **only** by server `npm test`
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

### Run the SQL Migrations
```bash
cd sweety/server
npm run migrate
```
This runs `001_init.sql` and `002_doctor_role.sql` in a transaction to create `users`, `readings`, `doctor_patients`, constraints, and indexes. It is safe to re-run.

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

Populate sample accounts and readings:
```bash
cd sweety/server
npm run seed
```
This creates:
- **Demo Patient:** `demo@sweety.com` / `Demo@1234` (40 days of readings across previous and current months)
- **Second Patient:** `ananya@sweety.com` / `Patient@1234` (14 days of readings)
- **Demo Doctor:** `doctor@sweety.com` / `Doctor@1234` (with both patients assigned in `doctor_patients`)

Re-running `npm run seed` is safe — it deletes the old seeded users (cascading to their readings and assignments) and re-inserts fresh data.

## Running Tests

### Backend Tests (Jest + Supertest)
Integration tests require a **separate** PostgreSQL database via `TEST_DATABASE_URL` so your dev data is never truncated:
1. Create `sweety_test` (`CREATE DATABASE sweety_test;`) and set `TEST_DATABASE_URL` in `sweety/.env`.
2. Run:
   ```bash
   cd sweety/server
   npm test
   ```
   `npm test` runs `jest --runInBand`, applies all SQL migrations to `TEST_DATABASE_URL`, and runs `TRUNCATE TABLE doctor_patients, readings, users RESTART IDENTITY CASCADE` between tests.

### Frontend Tests (Vitest + React Testing Library)
```bash
cd sweety/client
npm test
```

## API Endpoints

| Method | Path | Auth | Description |
| --- | --- | --- | --- |
| `GET` | `/health` | No | Health check (`{ status: "ok" }`) |
| `POST` | `/auth/register` | No | Register patient/doctor (`name`, `email`, `password` min 8 chars, optional `role`), return `{ token, user }` |
| `POST` | `/auth/login` | No | Verify credentials, return `{ token, user }` |
| `POST` | `/readings` | Bearer JWT | Create reading (`reading_date`, `slot`, `value` 40–600) |
| `GET` | `/readings` | Bearer JWT | List user's readings (`?date=`, `?from=&to=`, `?page=1&limit=20`) |
| `PUT` | `/readings/:id` | Bearer JWT | Update owned reading (`404` if missing or owned by another user) |
| `DELETE` | `/readings/:id` | Bearer JWT | Delete owned reading (`404` if missing or owned by another user) |
| `GET` | `/reports/daily?date=` | Bearer JWT | Stats (`highest`, `lowest`, `average`, `count`, `from`, `to`) + `readings` for `date` |
| `GET` | `/reports/month-to-date?date=` | Bearer JWT | Stats from 1st of `date`'s month through `date` |
| `GET` | `/reports/monthly?date=` | Bearer JWT | Stats for the entire previous month (1st to last day) |
| `GET` | `/doctor/patients` | Bearer JWT (Doctor) | List patients assigned to the authenticated doctor (`403` for patients) |
| `POST` | `/doctor/patients` | Bearer JWT (Doctor) | Assign an existing patient by `{ email }` to the doctor |
| `GET` | `/doctor/patients/:patientId/reports?date=` | Bearer JWT (Doctor) | View daily, month-to-date, monthly reports & month readings for an assigned patient (`404` if unassigned) |

All errors return consistent JSON: `{ "error": "message" }`.

## Notes

### Assumptions & Design Decisions
- **Timezone Handling:** Glucose slots belong to calendar days (`YYYY-MM-DD`), not UTC instants. SQL queries select `TO_CHAR(reading_date, 'YYYY-MM-DD')` so `pg` does not parse `DATE` into a local-midnight JS `Date` that shifts backward when serialized to UTC JSON. On both client and server, `getTodayDateString()` uses local `getFullYear()` / `getMonth()` / `getDate()` instead of `toISOString().slice(0, 10)`. Assumption: the user and server share the same calendar day; a multi-region deployment would accept the user's IANA timezone or local date header.
- **How Dates Are Compared:** All future-date and report-range calculations (`dateStr > todayStr`, `reading_date BETWEEN $2 AND $3`, and pure functions in `server/utils/dateRanges.js`) use lexicographical `YYYY-MM-DD` comparison and integer calendar math (handling 28/29/30/31-day months, leap years, century rules, and January → previous December rollbacks) rather than `new Date("YYYY-MM-DD")`.
- **Password Rules & Security:** Passwords require at least 8 characters, are hashed with `bcrypt` (10 salt rounds), and `password_hash` is never returned in any SQL `RETURNING` or API response.
- **One Reading Per Slot Meaning:** Each patient can log at most 1 reading per meal slot (`Morning (fasting)`, `After breakfast`, `After lunch`, `After dinner`) per day (max 4/day total), enforced by both backend validation (`400` / `409`) and PostgreSQL `UNIQUE` + `CHECK` constraints. Max-4 is checked before duplicate-slot so trying to add a 5th reading on a full 4-slot day triggers `"You can add only 4 readings per day."` (`400`). On `PUT`, the current reading ID is excluded from both checks.
- **Doctor Role Scope:** Doctors have read-only access to reports of patients explicitly assigned to them in `doctor_patients`. Requesting an unassigned patient's ID returns `404` so unassigned patient IDs cannot be enumerated.

### What I'd Improve With More Time
- **Redis Caching for Reports:** Cache `/reports/daily`, `/reports/month-to-date`, and `/reports/monthly` (and doctor patient reports) in Redis keyed by `(userId, reportType, date)` with a short TTL, and automatically invalidate keys for that user whenever a reading is created, updated, or deleted (`POST`, `PUT`, `DELETE /readings`).
- **Automated Notifications & Reminders (BullMQ):** Add a Redis-backed BullMQ scheduled/repeatable job that checks users who have logged fewer than 4 readings by evening (or missed their `Morning (fasting)` slot) and sends an email/push reminder, plus alert notifications when a reading is critically low (`< 70 mg/dl`) or high (`> 250 mg/dl`).
- **Patient Consent & Clinic Invites:** Replace direct email assignment by doctors with an invite/approval flow where a patient accepts a doctor's access request and can revoke access anytime.
- **Refresh Tokens in `HttpOnly` Cookies:** Replace long-lived `localStorage` JWTs with short-lived access tokens + `HttpOnly`, `SameSite=Strict` refresh cookies to protect against XSS token theft.
- **Rate Limiting & Security Headers:** Add `express-rate-limit` on `/auth/login` and `/auth/register` to stop brute-force attempts, plus `helmet` for HTTP security headers.
- **CSV/PDF Export & Code Splitting:** Allow patients and doctors to export monthly glucose logs as CSV/PDF for clinic visits, and lazy-load `ReportsPage` / `DoctorPage` (`React.lazy`) so the initial bundle stays small.
