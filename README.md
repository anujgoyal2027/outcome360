# Outcome360 — Outcome-Based Education (OBE) & Accreditation Management Platform

Outcome360 is a full-stack Outcome-Based Education (OBE) governance and analytics platform designed for **NBA SAR Criterion 3 / NAAC** accreditation compliance. It connects **Super Admins**, **Heads of Department (HODs)**, and **Course Faculty** on live relational data—automating Course Outcome (CO) & Program Outcome (PO) attainment computation, student-level tracking, and Continuous Quality Improvement (CQI) workflows.

---

## Problem Statement

Academic institutions implementing Outcome-Based Education often struggle with:
- Fragmented spreadsheets for Continuous Assessments (CA), Mid-Term, and End-Term marks.
- Manual, error-prone calculation of Course Outcome (CO) and Program Outcome (PO1–PO12) attainment levels.
- Lack of role-separated governance between institutional administration, department leadership, and teaching faculty.
- Disconnected Continuous Quality Improvement (CQI) tracking when attainment drops below institutional targets.

**Outcome360** solves this with a strict three-panel architecture backed by live Prisma queries (`force-dynamic` / `no-store`) and zero hardcoded analytics.

---

## System Architecture & Three-Panel Role Boundaries

Outcome360 enforces strict institutional role separation across three dedicated portals:

| Role | Route Prefix | Responsibilities & Strict Boundaries |
| :--- | :--- | :--- |
| **Super Admin** | `/super-admin/*` | **Institutional Oversight & Governance**:<br>• Read-only institutional KPIs & department-wise CO attainment summaries (`/super-admin/dashboard`)<br>• Create/manage `HOD` and `Faculty` accounts, assign roles/departments, edit emails, and set/reset passwords (`/super-admin/users`)<br>• Manage academic departments and configure institutional Academic Term & OBE benchmark thresholds (`/super-admin/settings`)<br>• *Never performs course/section creation, section allotment, marks entry, or CQI approvals* |
| **Head of Department (HOD)** | `/hod/*` | **Department Analytics & Approvals**:<br>• Department-wide CO & PO1–PO12 attainment health analytics and NBA Excel/PDF exports (`/hod/dashboard`)<br>• Individual **Student CO & PO Attainment** inspection with per-CO and mapped-PO breakdowns (`/hod/dashboard`)<br>• Course & section allotments (`/hod/allotments`), CO–PO articulation matrix governance (`/hod/co-po-master`), and CQI directive approvals (`/hod/cqi-approvals`) |
| **Course Faculty** | `/faculty/*` | **Teaching, Assessment & Marks Execution**:<br>• Assigned sections & live CO attainment overview (`/faculty/dashboard`)<br>• Assessment & OMR blueprint setup across **CA1, CA2, CA3, Mid-Term, and End-Term** (`/faculty/assessments`)<br>• Student marks entry & evaluation (`/faculty/marks`), student rosters (`/faculty/students`), and CQI action/revision submissions (`/faculty/cqi`) |

---

## Authentication & Security Flows

- **Role-Based Sign-In (`/login`)**: Dedicated presets and portal routing for Super Admin (`/super-admin/dashboard`), HOD (`/hod/dashboard`), and Faculty (`/faculty/dashboard`).
- **Secure Password Hashing (`src/lib/password.ts`)**: Passwords are salted and hashed with Node.js `crypto.scryptSync` and verified with constant-time `crypto.timingSafeEqual`.
- **Single-Use Forgot & Reset Password Flow**:
  1. User requests a reset on `/forgot-password` (`POST /api/auth/forgot-password`).
  2. Backend verifies the normalized email exists in Prisma `User`, clears prior unused tokens, and stores a 1-hour single-use `PasswordResetToken`.
  3. **Nodemailer SMTP** dispatches an HTML + plain-text reset link directly to the user's registered email—tokens and reset URLs are never exposed on the webpage or in API responses.
  4. User opens `/reset-password?token=...`, validates the token (`GET /api/auth/reset-password`), sets a new password (`POST /api/auth/reset-password`), and marks the token used.

---

## Tech Stack

- **Framework**: Next.js 16 (App Router) & React 19
- **Language**: TypeScript 5
- **Styling**: Tailwind CSS v4 & Lucide Icons
- **ORM & Database**: Prisma ORM (`@prisma/client` v5) with SQLite (`dev.db`) — PostgreSQL compatible
- **Email Service**: Nodemailer (SMTP)
- **Reporting**: `xlsx` (NBA Excel workbooks) & `jspdf` (NBA PDF reports)

---

## Project Structure

```text
├── prisma/
│   ├── schema.prisma               # 13 models: User, Department, InstitutionalSetting,
│   │                               # PasswordResetToken, Course, Section, Student,
│   │                               # CourseOutcome, CoPoMapping, Assessment,
│   │                               # AssessmentQuestion, StudentMark, CqiDirective
│   └── seed.ts                     # Database seed script
├── src/
│   ├── lib/
│   │   ├── prisma.ts               # PrismaClient singleton
│   │   ├── password.ts             # scrypt password hashing & verification
│   │   └── faculty-dashboard.ts    # Weighted CO & grade bucket calculation engine
│   └── app/
│       ├── (auth)/
│       │   ├── login/              # Role-based portal login
│       │   ├── forgot-password/    # Registered email verification & SMTP dispatch
│       │   └── reset-password/     # Single-use token verification & password update
│       ├── super-admin/
│       │   ├── dashboard/          # Institutional KPIs, governance & drill-down modals
│       │   ├── users/              # HOD & Faculty provisioning, roles, emails, passwords
│       │   └── settings/           # Department registry & Academic Term / OBE rules
│       ├── hod/
│       │   ├── dashboard/          # Dept PO health, Student CO/PO attainment & exports
│       │   ├── allotments/         # Course & faculty section allotment
│       │   ├── co-po-master/       # CO-PO articulation matrix governance
│       │   └── cqi-approvals/      # CQI directive verification & closure
│       ├── faculty/
│       │   ├── dashboard/          # Section CO attainment & grade distribution
│       │   ├── assessments/        # CA1-CA3, Mid-Term & End-Term blueprints
│       │   ├── marks/              # Student marks entry ledger
│       │   ├── cqi/                # CQI corrective action submissions
│       │   └── students/           # Student profile views
│       └── api/
│           ├── auth/               # forgot-password, reset-password
│           ├── super-admin/        # dashboard, users, settings
│           ├── hod/                # dashboard, allotments, approvals, co-po-master, courses, cqi-*
│           └── faculty/            # dashboard, assessments, marks, cqi
└── package.json
```

---

## Local Setup & Live Database Inspection

### 1. Install Dependencies
```bash
npm install
```

### 2. Configure `.env`
Create a `.env` file in the project root using safe local/SMTP credentials (never commit `.env` to version control):

```env
DATABASE_URL="file:./dev.db"

# SMTP Email Configuration (Forgot Password)
SMTP_HOST="smtp.gmail.com"
SMTP_PORT="465"
SMTP_USER="your-email@gmail.com"
SMTP_PASS="your-16-char-app-password"
SMTP_FROM="Outcome360 <your-email@gmail.com>"
NEXT_PUBLIC_APP_URL="http://localhost:3000"
```

### 3. Push Prisma Schema & Generate Client
```bash
npx prisma db push
npx prisma generate
```

### 4. Run the Development Server
```bash
npm run dev
```
Open [http://localhost:3000/login](http://localhost:3000/login) in your browser.

### 5. Inspect Live Data with Prisma Studio
```bash
npx prisma studio
```
Prisma Studio launches at [http://localhost:5555](http://localhost:5555) for real-time inspection of all tables and records.

### 6. Type Check & Build
```bash
npx tsc --noEmit
npm run build
```
