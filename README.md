# BizFlow — Business Management System (MERN Stack)

A complete, responsive, production-structured Business Management System built with **MongoDB, Express.js, React (Vite), and Node.js** following MVC architecture, JWT + RBAC authentication, and atomic inventory & financial ledger workflows.

---

## Tech Stack

- **Frontend:** React.js (Vite), JavaScript, Tailwind CSS, React Router DOM, Axios, React Context API, Recharts, React Icons
- **Backend:** Node.js, Express.js, MongoDB, Mongoose, JSON Web Tokens (`jsonwebtoken`), `bcryptjs`, `express-validator`, `dotenv`, `helmet`, `cors`, `morgan`

---

## Project Structure

```text
business-management-system/
├── client/                     # React + Vite Frontend
│   ├── public/
│   └── src/
│       ├── assets/
│       ├── components/
│       │   ├── common/         # Navbar, Sidebar, Modal, ConfirmDialog, Pagination, ToastContainer, Loader, ProtectedRoute
│       │   └── dashboard/      # StatCard, SalesChart
│       ├── context/            # AuthContext, ToastContext
│       ├── hooks/              # useDebounce, useToast
│       ├── layouts/            # AdminLayout
│       ├── pages/
│       │   ├── auth/           # Login, Register
│       │   ├── Dashboard.jsx
│       │   ├── Employees.jsx
│       │   ├── Customers.jsx
│       │   ├── Products.jsx
│       │   ├── Categories.jsx
│       │   ├── Inventory.jsx
│       │   ├── Sales.jsx
│       │   ├── Purchases.jsx
│       │   ├── Transactions.jsx
│       │   └── Reports.jsx
│       ├── routes/             # AppRoutes
│       ├── services/           # api.js, authService.js, productService.js, employeeService.js, businessService.js
│       └── utils/              # formatters.js
├── server/                     # Node.js + Express Backend (MVC)
│   ├── config/                 # db.js (MongoDB connection + replica-set transaction detection)
│   ├── controllers/            # auth, employee, customer, category, product, inventory, sales, purchase, transaction, dashboard, report
│   ├── middleware/             # authMiddleware, roleMiddleware, errorMiddleware, validateMiddleware
│   ├── models/                 # User, Employee, Customer, Category, Product, Sale, Purchase, Transaction
│   ├── routes/                 # REST API route definitions
│   ├── services/               # salesService, purchaseService, inventoryService, transactionHelper
│   ├── utils/                  # ApiResponse, asyncHandler, generateToken, queryFeatures
│   ├── validators/             # express-validator request schemas
│   └── server.js
└── package.json
```

---

## Core Modules & Business Logic

1. **Authentication & RBAC (`/api/auth`)**
   - Password hashing via `bcryptjs`, stateless JWT tokens, protected frontend routes, and role-based permissions (`admin`, `manager`, `staff`).
2. **Executive Dashboard (`/api/dashboard`)**
   - Live MongoDB aggregations for Total Revenue, Total Sales, Customers, Employees, Products, Low-Stock Alerts, 12-month Revenue vs. Purchase chart, Sales Summary, and Recent Transactions.
3. **Employee Management (`/api/employees`)**
   - Full CRUD with search, department & status filters, sorting, and pagination.
4. **Customer Management (`/api/customers`)**
   - Full CRUD, segmentation (`retail`, `wholesale`, `corporate`), and automatic `totalOrders` & `totalSpent` tracking from sales.
5. **Category & Product Management (`/api/categories`, `/api/products`)**
   - SKU uniqueness, cost/selling price tracking, category linking, and delete protection when categories have linked products.
6. **Inventory Control (`/api/inventory`)**
   - Stock valuation metrics, low-stock and out-of-stock alerts in the top navbar & inventory view, and stock level adjustments.
7. **Sales Management (`/api/sales`)**
   - Multi-item invoice builder, server-side subtotal/tax/discount/total calculation, oversell prevention (`stock >= quantity`), automatic stock deduction, idempotency protection against duplicate submissions, and automatic stock/ledger reversal on cancellation.
8. **Purchase Management (`/api/purchases`)**
   - Multi-item supplier POs with automatic stock increment when received, cost price updates, and reversal on cancellation/deletion.
9. **Transaction Management (`/api/transactions`)**
   - Unified cash-flow ledger automatically synced with Sales and Purchases, plus manual income/expense/refund/adjustment CRUD.
10. **Reports & Analytics (`/api/reports`)**
    - Date-range filterable monthly cash flow, revenue by category, top products, top customers, payment method breakdown, and inventory valuation.

---

## Prerequisites

- **Node.js** v18+ (tested on v22)
- **MongoDB** running locally (`mongodb://127.0.0.1:27017`) or MongoDB Atlas URI

---

## Installation & Setup

1. **Install dependencies (root, server, and client):**
   ```bash
   npm install
   npm run install:all
   ```

2. **Configure environment variables:**
   - Verify `server/.env` (created by default for local dev):
     ```env
     PORT=5000
     NODE_ENV=development
     MONGO_URI=mongodb://127.0.0.1:27017/business_management_system
     JWT_SECRET=bms_super_secret_jwt_key_change_in_production_2026
     JWT_EXPIRES_IN=7d
     CLIENT_URL=http://localhost:5173
     ```
   - Verify `client/.env`:
     ```env
     VITE_API_URL=http://localhost:5000/api
     ```

3. **Run the application (Backend + Frontend concurrently):**
   ```bash
   npm run dev
   ```
   - Backend API: `http://localhost:5000/api`
   - Frontend App: `http://localhost:5173`
   - Register the first account to create the initial admin user. Sample data is not seeded automatically.

4. **Build Frontend for Production:**
   ```bash
   npm run build
   ```

---

## Key API Endpoints

| Module | Endpoints |
| :--- | :--- |
| Health | `GET /api/health` |
| Auth | `POST /api/auth/register`, `POST /api/auth/login`, `GET /api/auth/me`, `GET /api/auth/users` |
| Dashboard | `GET /api/dashboard` |
| Employees | `GET/POST /api/employees`, `GET/PUT/DELETE /api/employees/:id` |
| Customers | `GET/POST /api/customers`, `GET/PUT/DELETE /api/customers/:id` |
| Categories | `GET/POST /api/categories`, `GET/PUT/DELETE /api/categories/:id` |
| Products | `GET/POST /api/products`, `GET/PUT/DELETE /api/products/:id` |
| Inventory | `GET /api/inventory`, `GET /api/inventory/low-stock`, `PATCH /api/inventory/adjust/:productId` |
| Sales | `GET/POST /api/sales`, `GET/PUT/DELETE /api/sales/:id` |
| Purchases | `GET/POST /api/purchases`, `GET/PUT/DELETE /api/purchases/:id` |
| Transactions | `GET/POST /api/transactions`, `GET/PUT/DELETE /api/transactions/:id` |
| Reports | `GET /api/reports?startDate=...&endDate=...` |
