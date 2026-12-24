# AutoVolt Authentication API

## Initialize the development admin

Copy `backend/.env.example` to `backend/.env`, then set:

- `DATABASE_URL` to the local PostgreSQL connection string.
- `JWT_SECRET` to a cryptographically random secret of at least 32 characters.
- `ADMIN_EMAIL` and `ADMIN_PASSWORD` to the development admin credentials. The password must be at least 12 characters.

From `backend/`, run `npm run db:seed:admin`. The command hashes the password with bcrypt and creates or updates the configured account to an active `ADMIN`. The seed password is read only from the ignored local `.env`; public registration rejects the `ADMIN` role.

Start the API from `backend/` with `npm run dev` (default base URL `http://localhost:3000`).

## Endpoints

| Method | Path | Access | Purpose |
| --- | --- | --- | --- |
| POST | `/api/auth/register` | Public | Create an active customer or a pending dealer account. |
| POST | `/api/auth/login` | Public | Verify credentials and return an access token plus safe user details. |
| GET | `/api/auth/me` | Bearer token | Return the current account details. |

Registration accepts `name`, `email`, `phone`, `password`, and `role` (`CUSTOMER` or `DEALER`). Dealer registrations also require `businessName` and `businessAddress`; `gstin` is optional. Passwords must be at least 8 characters (maximum 72 UTF-8 bytes); phone numbers must be 10-digit Indian mobile numbers. Email is normalized to lowercase.

Dealer login returns HTTP 403 with `DEALER_PENDING_APPROVAL` until an admin approves the account. Suspended or rejected users cannot log in; tokens belonging to subsequently suspended accounts are also denied by protected routes.

Errors use `{ "success": false, "code": "...", "message": "..." }`. Validation errors also include an `errors` object keyed by field. Successful responses use `{ "success": true, "data": ... }`.

## REST Client / Postman

`backend/auth-api.http` contains ready-to-run customer registration, dealer registration, login, and `/me` examples for the VS Code REST Client extension. In Postman, send JSON bodies with `Content-Type: application/json`; copy `data.accessToken` from a successful login and set `/api/auth/me` authorization to **Bearer Token**. Do not commit or share the development admin password or JWT secret.

## Integration test

Ensure PostgreSQL is running, migrations are applied, and the local environment has `DATABASE_URL`, `JWT_SECRET`, `ADMIN_EMAIL`, and `ADMIN_PASSWORD`. Seed the admin first, then run `npm run test:auth`. The Node built-in integration test exercises registration, login, duplicate emails, invalid tokens, role gates, dealer approval, and suspended accounts against the configured local database.

## Authorization middleware

Import `authenticate` before protected routes. `adminOnly`, `approvedDealerOnly`, and `customerOnly` enforce role and status access. The middleware resolves the account from PostgreSQL for every request, so a newly suspended account loses access even if it still holds a valid unexpired token.
