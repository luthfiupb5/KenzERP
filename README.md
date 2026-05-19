# 🏦 Kenz Financial Support Scheme — ERP System

A full-stack web ERP for managing member deposits, loans, and repayments.

## Tech Stack
- **Frontend**: React + Vite → Deploy on Vercel
- **Backend**: Node.js + Express → Deploy on Railway
- **Database**: PostgreSQL → Hosted on Railway
- **Auth**: JWT tokens

---

## 🚀 Quick Start (Local Development)

### 1. Setup Server

```bash
cd server
copy .env.example .env
# Edit .env with your PostgreSQL connection string and credentials
npm start
```

### 2. Setup Client

```bash
cd client
copy .env.example .env
# Edit .env — set VITE_API_URL=http://localhost:5000/api
npm run dev
```

Open http://localhost:5173 → Login as Admin

---

## 📋 Environment Variables

### Server (`server/.env`)
```
DATABASE_URL=postgresql://...    ← Your PostgreSQL URL
ADMIN_EMAIL=admin@kenz.com
ADMIN_PASSWORD=your_password
JWT_SECRET=your_random_secret
CLIENT_URL=http://localhost:5173
PORT=5000
```

### Client (`client/.env`)
```
VITE_API_URL=http://localhost:5000/api
```

---

## ☁️ Cloud Deployment

### Backend → Railway
1. Create account at [railway.app](https://railway.app)
2. New Project → Deploy from GitHub (server folder)
3. Add PostgreSQL plugin → Copy DATABASE_URL
4. Set all environment variables in Railway dashboard
5. Deploy → Copy your Railway URL

### Frontend → Vercel
1. Create account at [vercel.com](https://vercel.com)
2. Import GitHub repo (client folder)
3. Set `VITE_API_URL` = your Railway backend URL
4. Deploy → Done!

---

## 💾 Local Database Backup

To backup your cloud PostgreSQL to local PC:

```bash
# Windows — run daily or on schedule
pg_dump "your-railway-DATABASE_URL" > backup_2026_05_05.sql
```

---

## 🎯 Features
- ✅ Admin dashboard with live stats + charts
- ✅ Member management with auto account numbers (KENZ-YYYY-NNNN)
- ✅ Deposit tracking (transaction-based, no stored balances)
- ✅ Loan approval with 3-rule validation engine
  - Membership ≥ 6 months
  - Loan ≤ 3× member deposits
  - System liquidity check
- ✅ Auto loan closure when fully repaid
- ✅ Member passbook (login with account number)
- ✅ Indian currency formatting (₹1,00,000)
- ✅ 1-year loan tenure (interest-free)
- ✅ Overdue & nearing-due alerts

---

## 📂 Project Structure
```
Kenz_ERP/
├── client/          ← React + Vite frontend
│   └── src/
│       ├── pages/admin/    ← Dashboard, Members, Deposits, Loans, Repayments
│       ├── pages/member/   ← Passbook
│       ├── components/     ← AdminLayout
│       ├── context/        ← AuthContext
│       ├── services/       ← API (Axios)
│       └── utils/          ← Indian currency formatter
└── server/          ← Node.js + Express backend
    ├── routes/      ← auth, members, deposits, loans, repayments
    ├── middleware/  ← JWT auth
    └── db.js        ← PostgreSQL schema
```
