# Online Payroll Management System (OPMS)

A full-stack **Online Payroll Management System (OPMS)** built for a Software Engineering college project using **React + Vite + Tailwind CSS**, **Node.js + Express.js**, and **Supabase** (PostgreSQL + Authentication + Row Level Security).

## Architecture

```text
React Frontend (Vite + Tailwind CSS + Recharts + jsPDF)
        │
        │  REST API (Bearer JWT from Supabase Auth)
        ▼
Express.js Backend (Business Logic, Salary Engine, Validation)
        │
        │  @supabase/supabase-js (Per-request JWT-scoped client)
        ▼
Supabase Cloud Database (PostgreSQL + RLS Policies)
```

---

## Step-by-Step Setup Guide (Beginner Friendly)

### 1. Create a Supabase Project
1. Go to [https://supabase.com](https://supabase.com) and sign in.
2. Click **New Project**, choose an organization, enter project name `OPMS`, set a database password, and click **Create new project**.

### 2. Upgrade an earlier OPMS database (if you already created the simple profiles/employees tables)
1. In Supabase SQL Editor, run `supabase_upgrade_existing.sql` first. This adds the fields required by the current app while preserving existing rows.
2. Then continue with the full schema below.

### 3. Create Database Tables & Seed Data
1. In your Supabase Dashboard, click **SQL Editor** in the left sidebar.
2. Click **New query**.
3. Open `supabase_schema.sql` from this repository, copy its entire contents, paste it into the SQL Editor, and click **Run**.
4. You should see `Success. No rows returned` — all 8 tables, RLS policies, triggers, and sample seed data are now created!

### 4. Find Your Supabase Project URL & Publishable Key
1. In Supabase Dashboard, go to **Project Settings** (gear icon) -> **API** (or **Data API** / **API Keys**).
2. Copy:
   - **Project URL** (looks like `https://xxxxxxxxxxxx.supabase.co`)
   - **Publishable key** (or `anon` `public` key)

### 5. Configure Environment Variables
1. Create `backend/.env` from `backend/.env.example`:
   ```env
   PORT=5001
   FRONTEND_URL=http://localhost:5173
   SUPABASE_URL=https://YOUR_PROJECT_ID.supabase.co
   SUPABASE_PUBLISHABLE_KEY=YOUR_SUPABASE_PUBLISHABLE_OR_ANON_KEY
   ```
2. Create `frontend/.env` from `frontend/.env.example`:
   ```env
   VITE_API_BASE_URL=http://localhost:5002/api
   VITE_SUPABASE_URL=https://YOUR_PROJECT_ID.supabase.co
   VITE_SUPABASE_PUBLISHABLE_KEY=YOUR_SUPABASE_PUBLISHABLE_OR_ANON_KEY
   ```
   > **Security Note:** Never place a Supabase `service_role` / secret key in `frontend/.env`.

### 6. Create Demo Accounts (Admin & Employee)
1. In Supabase Dashboard, go to **Authentication** -> **Providers** -> **Email**.
   - *(Tip for local college demos)*: Turn OFF **Confirm email** so demo accounts can sign in immediately without email verification.
2. Create the **Admin/HR** demo account (`admin@opms.com` / `Admin@1234`) and **Employee** demo account (`employee@opms.com` / `Employee@1234`) either via Supabase **Authentication -> Users -> Add user** or via the OPMS **Register** page.
3. Promote the Admin user in Supabase **SQL Editor**:
   ```sql
   UPDATE public.profiles SET role = 'admin' WHERE email = 'admin@opms.com';
   ```
   *(The `employee@opms.com` account is automatically linked to seeded employee `Priya Sharma / EMP-1002` by the database trigger!)*

---

## Environment file safety

The supplied project archive had local environment files. The corrected archive contains placeholder-only `.env` files so no keys are shared. Replace `YOUR_SUPABASE_PUBLISHABLE_OR_ANON_KEY` in both `frontend/.env` and `backend/.env` with the publishable/anon key from the same Supabase project. The project URL must match in both files. Never use a `service_role` or secret key in the frontend.

## Running Locally

### Install Dependencies
From the `OPMS/` root directory:
```bash
npm run install:all
```

### Start Both Backend and Frontend
```bash
npm run dev
```
Or run them in two separate terminals:
- **Backend** (`http://localhost:5001`):
  ```bash
  cd backend && npm run dev
  ```
- **Frontend** (`http://localhost:5173`):
  ```bash
  cd frontend && npm run dev
  ```

### Run Backend Tests
```bash
npm test
```

---

## Implemented Modules
- **Authentication & RBAC**: Supabase Auth login/registration, Admin/HR vs Employee roles enforced in Express middleware and Supabase RLS.
- **Dashboard**: Summary KPI cards, Recharts Monthly Payroll bar chart, Department distribution pie chart, Attendance stacked chart, and activity feeds.
- **Employee Management**: Add, view, edit, delete, search, department filter, pagination, and detailed employee profile pages.
- **Attendance Management**: Mark Present/Absent/On Leave + Overtime hours, employee/date filters, edit modal, and `409 Conflict` duplicate prevention.
- **Leave Management**: Employee leave submission, Admin approve/reject actions, and status filtering.
- **Payroll Settings & Processing**: Configurable Tax %, PF %, Allowances, Overtime rate, Working days/month; transparent backend payroll calculation factoring attendance & unpaid leaves; batch & single-employee processing with duplicate prevention.
- **Payslips**: Interactive payslip view and PDF download powered by `jsPDF`.
- **Payment Management**: Simulated salary disbursements with Pending, Paid, and Failed statuses.
- **Reports**: Monthly Payroll, Employee Salary, Department Payroll, Attendance, and Leave reports with CSV and PDF exports.
