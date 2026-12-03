# Sweety

A full-stack blood glucose tracker built with Node.js, Express, PostgreSQL (`pg`), and React (Vite).

## Database Setup & Migrations

1. **Create your `.env` file** in the `sweety/` root by copying `.env.example`:
   ```bash
   cp .env.example .env
   ```
2. **Set `DATABASE_URL` in `.env`:**
   - **Option A — Supabase (hosted PostgreSQL):**
     Supabase already provides the `postgres` database, so you do **not** need to run `CREATE DATABASE`. Paste your Supabase connection string (replacing `[YOUR-DATABASE-PASSWORD]` with your actual password) into `.env`:
     ```env
     DATABASE_URL=postgresql://postgres:YOUR_PASSWORD@db.<project-ref>.supabase.co:5432/postgres
     ```
     *(Tip: if your password has special characters like `@` or `#`, URL-encode them, e.g. `@` -> `%40`. If your network is IPv4-only and the direct `db.*.supabase.co` host fails to connect, use Supabase's **Session Pooler** URI from the Connect modal.)*
   - **Option B — Local PostgreSQL:**
     Create the database in `psql` or pgAdmin:
     ```sql
     CREATE DATABASE sweety;
     ```
     And set `DATABASE_URL=postgresql://postgres:your_password@localhost:5432/sweety` in `.env`.

3. **Run the SQL migration** to create the `users` and `readings` tables:
   ```bash
   cd server
   npm run migrate
   ```
   This executes `server/db/001_init.sql` inside a transaction. Because it uses `CREATE TABLE IF NOT EXISTS` and `CREATE INDEX IF NOT EXISTS`, it is safe to run again.
