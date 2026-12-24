# AutoVolt Playwright Automation Framework

AutoVolt is a battery sales and distribution application with customer, dealer, and administrator workflows. This repository contains the React frontend, Express API, PostgreSQL database setup, and a Playwright Test suite written in TypeScript.

The automation suite exercises important user journeys against the running application, including customer authentication, public catalogue and cart behavior, dealer approval, and administrator product, inventory, order, and notification workflows.

## Project Overview

This is a single repository with separate frontend and backend Node.js projects. PostgreSQL stores application data. Playwright Test starts the backend and frontend during a test run; PostgreSQL remains a separate prerequisite and must already be running.

## Application Screenshots

### AutoVolt Homepage

![AutoVolt homepage showing the public landing page](screenshots/homepage.png)

### Product Catalogue

![AutoVolt product catalogue displaying available battery products](screenshots/product-catalogue.png)

### Customer Login

![AutoVolt customer login form](screenshots/customer-login.png)

### Admin Dashboard

![AutoVolt administrator dashboard](screenshots/admin-dashboard.png)

### Inventory Management

![AutoVolt admin inventory management page](screenshots/inventory-management.png)

### Playwright Test Results

The latest captured Playwright report shows all 27 tests passing.

![Playwright HTML report showing 27 passed tests](screenshots/playwright-report.png)

## Application Features

### Customer

- Register and sign in.
- Browse, search, and view battery products at retail prices.
- Add products to a cart and place orders.
- View personal order history.

### Dealer

- Register for a dealer account, which requires administrator approval.
- Sign in after approval and browse products at wholesale prices.
- Use the dealer shopping and order workflows.

### Administrator

- Sign in and use the administration dashboard.
- Manage products and inventory.
- Review and approve or reject dealer registrations.
- Manage customers, orders, and notifications.
- Update order status and review inventory adjustments.

## Technology Stack

| Area | Technologies |
| --- | --- |
| Frontend | React 19, TypeScript, Vite, Tailwind CSS, Axios, React Router |
| Backend | Node.js, Express, TypeScript |
| Database | PostgreSQL, Prisma ORM |
| End-to-end automation | Playwright Test, TypeScript, Chromium |
| CI | GitHub Actions |

## Project Structure

```text
.
|-- .github/
|   `-- workflows/
|       `-- playwright.yml
|-- backend/
|   |-- prisma/                  # Prisma schema, migrations, and seed scripts
|   |-- scripts/                 # Development server helper
|   |-- src/                     # Express API source
|   |-- .env.example
|   `-- package.json
|-- frontend/
|   |-- src/                     # React application source
|   |-- .env.example
|   `-- package.json
|-- tests/
|   |-- fixtures/
|   |   `-- authenticatedTest.ts
|   |-- pages/
|   |   `-- LoginPage.ts
|   `-- *.spec.ts
|-- docker-compose.yml
|-- package.json
|-- playwright.config.ts
`-- README.md
```

## Prerequisites

- Git.
- Node.js and npm. The GitHub Actions workflow currently selects the latest Node.js LTS release; use a current LTS release locally.
- Docker Desktop or Docker Engine with the Docker Compose plugin, for the repository's PostgreSQL service.
- A terminal with access to the `npm`, `npx`, and `docker compose` commands.

## Installation and Setup

Clone the repository and install dependencies in each project directory. The repository has a package lock at the root, in `backend`, and in `frontend`.

```powershell
git clone https://github.com/Aravind-Kumar2004/playwright-typescript.git
Set-Location playwright-typescript

npm ci
Push-Location backend
npm ci
Pop-Location
Push-Location frontend
npm ci
Pop-Location
```

Create local environment files from the checked-in templates. Keep real credentials in these ignored local files or in your shell environment; do not commit them.

```powershell
if (!(Test-Path backend/.env)) { Copy-Item backend/.env.example backend/.env }
if (!(Test-Path frontend/.env)) { Copy-Item frontend/.env.example frontend/.env }
```

Review `backend/.env` and set a local PostgreSQL password consistently in `POSTGRES_PASSWORD` and `DATABASE_URL`. Set a private `JWT_SECRET`, and choose an administrator email and password. The seed script requires the admin password to be at least 12 characters and at most 72 UTF-8 bytes. The frontend template points `VITE_API_BASE_URL` at the local backend API.

The authenticated Playwright fixtures read credentials from the environment of the Playwright process. Set `ADMIN_EMAIL` and `ADMIN_PASSWORD` for an active seeded administrator. Customer-authenticated coverage uses `AUTOVOLT_CUSTOMER_EMAIL` and `AUTOVOLT_CUSTOMER_PASSWORD`; the fixture skips when those are absent. These shell variables are separate from values loaded by the backend from `backend/.env`.

For example, set the variables in the PowerShell session used to run Playwright, using the same admin account configured for local seeding and an existing active customer account:

```powershell
$env:ADMIN_EMAIL = "your-local-admin@example.test"
$env:ADMIN_PASSWORD = "your-local-admin-password"
$env:AUTOVOLT_CUSTOMER_EMAIL = "your-active-customer@example.test"
$env:AUTOVOLT_CUSTOMER_PASSWORD = "your-active-customer-password"
```

Start the PostgreSQL service from the repository root:

```powershell
docker compose up -d postgres
```

The Compose configuration publishes PostgreSQL on `localhost:5433` and reads its database settings from `backend/.env`. After PostgreSQL is available, initialize the local development database and seed the sample products and administrator:

```powershell
Set-Location backend
npm run db:generate
npm run db:migrate
npm run db:seed
npm run db:seed:admin
Set-Location ..
```

`db:seed` upserts the sample categories, products, and inventory. `db:seed:admin` creates or updates the local administrator using `ADMIN_EMAIL` and `ADMIN_PASSWORD` from `backend/.env`.

## Running the Application

To browse the application outside Playwright, leave PostgreSQL running and start each application in a separate terminal from the repository root.

Backend terminal:

```powershell
Set-Location backend
npm run dev
```

Frontend terminal:

```powershell
Set-Location frontend
npm run dev -- --host 127.0.0.1
```

The frontend is served at [http://127.0.0.1:5173](http://127.0.0.1:5173). The backend health endpoint is [http://127.0.0.1:3000/api/health](http://127.0.0.1:3000/api/health).

## Running Playwright Tests

Install the Chromium browser used by the configured project:

```powershell
npx playwright install chromium
```

Run all Playwright tests:

```powershell
npx playwright test
```

Run one spec file:

```powershell
npx playwright test tests/admin-inventory.spec.ts
```

Run tests with a visible Chromium window:

```powershell
npx playwright test --headed
```

Open the HTML report after a run:

```powershell
npx playwright show-report
```

Playwright starts the backend and frontend through the configured `webServer` entries. PostgreSQL is not started by Playwright: start it with Docker Compose first and configure the environment variables and database described above. During local development, Playwright reuses an already-running backend or frontend server when available.

## Test Coverage

The current suite contains 27 test cases across eight spec files.

| Specification | Coverage | Tests |
| --- | --- | ---: |
| `admin-inventory.spec.ts` | Admin inventory view, stock adjustments, history, low-stock behavior, and dashboard consistency | 7 |
| `admin-notifications.spec.ts` | Admin notification listing, read state, and header notification bell | 3 |
| `admin-orders.spec.ts` | Admin order listing, filtering, details, status transitions, and COD payment | 6 |
| `admin-products.spec.ts` | Product creation, retail price editing, and activation state | 2 |
| `catalogue-cart.spec.ts` | Public product search and adding a product to the cart | 1 |
| `customer-login.spec.ts` | Customer login page, invalid credentials, successful login, and protected orders access | 5 |
| `dealer-approval.spec.ts` | Dealer registration, administrator approval, dealer access, and wholesale products | 2 |
| `homepage.spec.ts` | Public AutoVolt homepage | 1 |
| **Total** |  | **27** |

## Playwright Configuration

The root `playwright.config.ts` configures the suite as follows:

- Test directory: `./tests`.
- Browser project: Chromium only.
- Base URL: `http://localhost:5173`.
- One worker, with tests not fully parallelized.
- HTML reporter.
- Retries: two on CI and zero locally.
- Trace collection: `on-first-retry`.
- Backend startup: `npm run dev` in `backend`, with readiness checked at `http://127.0.0.1:3000/api/health`.
- Frontend startup: `npm run dev -- --host 127.0.0.1` in `frontend`, with readiness checked at `http://127.0.0.1:5173`.
- Both server entries use `reuseExistingServer: !process.env.CI` and a 120-second startup timeout.

The configuration does not load a root `.env` file for Playwright. Provide fixture credentials in the environment of the shell that starts the test command.

## Automation Framework Design

The suite uses Playwright Test with TypeScript and runs against the real local frontend and backend. Specs retain scenario-specific setup, API checks, assertions, and cleanup. The test configuration starts the application servers and provides a single Chromium project with HTML reporting and trace collection on retry.

## Page Object Model and Fixtures

`tests/pages/LoginPage.ts` is the current Page Object Model class. It encapsulates the login form's email, password, and submit-button selectors, login navigation, credential entry, submission, and form visibility checks.

`tests/fixtures/authenticatedTest.ts` extends the Playwright test with `adminPage` and `customerPage` fixtures. Each fixture authenticates through `LoginPage`, reads its role's credentials from environment variables, and uses the test's own Playwright page. Missing credentials trigger a clear skip for tests that request that fixture. Other page interactions and scenario assertions remain in their respective spec files; the whole suite is not implemented as page objects.

## GitHub Actions CI/CD

The workflow at [`.github/workflows/playwright.yml`](.github/workflows/playwright.yml) is configured to run on pushes and pull requests targeting `main`. Its job:

1. Checks out the repository, sets up Node.js LTS, and installs the root, backend, and frontend dependencies with `npm ci`.
2. Starts a PostgreSQL 16 service for the job and waits for its health check before setup continues.
3. Generates the Prisma client, applies database migrations, and seeds sample products, inventory, and the administrator account.
4. Creates temporary administrator and active customer accounts for authenticated Playwright fixtures. Their credentials and the JWT secret are generated for the run and masked in workflow logs.
5. Installs Chromium and its required system dependencies, then runs `npx playwright test`.
6. Uploads the HTML Playwright report as an artifact, including after test failures. The artifact is retained for 30 days.

The current workflow requires no GitHub repository secrets. Its PostgreSQL service and generated test credentials are scoped to the CI job. The workflow has not yet been executed on GitHub, so its CI result is unverified.

## Author and GitHub Repository

- Author: Aravind Kumar
- Repository: [Aravind-Kumar2004/playwright-typescript](https://github.com/Aravind-Kumar2004/playwright-typescript)
