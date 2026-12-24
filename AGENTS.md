# AutoVolt – Project Instructions

## Project Overview

AutoVolt is a simple automobile battery sales and distribution web application.

The company is located in Pondicherry and imports automobile batteries from Thailand for distribution throughout Tamil Nadu.

The application has three user roles:

1. Admin
2. Dealer
3. Customer

## Technology Stack

Frontend:
- React
- TypeScript
- Vite
- Tailwind CSS
- React Router
- Axios

Backend:
- Node.js
- Express.js
- TypeScript

Database:
- PostgreSQL
- Prisma ORM

Automation:
- Playwright
- TypeScript

Repository:
- Single monorepo containing frontend, backend and Playwright tests.

## Main Functionalities

### Admin
- Login
- Dashboard
- Manage battery products
- Manage inventory
- Manage dealers
- Approve or reject dealers
- Manage customers
- View orders
- Update order status

### Dealer
- Register
- Login
- View wholesale battery prices
- Browse products
- Add products to cart
- Place orders
- View order history

### Customer
- Register
- Login
- Browse products
- View retail battery prices
- Search products
- Add products to cart
- Place orders
- View order history

## Business Rules

- Admin manages the complete application.
- Dealers must be approved by the admin.
- Approved dealers can purchase at wholesale prices.
- Customers purchase at retail prices.
- Customers can browse products without logging in.
- Only authenticated users can place orders.
- Users cannot access another user's private orders.
- Backend must validate all prices and quantities.
- Prevent orders exceeding available stock.

## Development Rules

1. Develop one phase at a time.
2. Do not implement the entire application at once.
3. Explain the implementation before making major changes.
4. Use TypeScript properly.
5. Avoid unnecessary use of any.
6. Write clean and reusable code.
7. Keep frontend and backend separate.
8. Use proper error handling.
9. Never hardcode production credentials.
10. Do not introduce unnecessary libraries.
11. Run builds and relevant tests after implementation.
12. Do not delete existing functionality without permission.
13. Explain all terminal commands.
14. Provide exact file paths when creating files.

## Playwright Requirements

The application will be used for learning Playwright automation with TypeScript.

- Use stable selectors.
- Add data-testid attributes where appropriate.
- Make forms and validation testable.
- Support positive and negative test cases.
- Keep frontend behavior predictable.
- Create Playwright tests alongside completed features.

## Development Approach

Build a simple, functional and maintainable application.

Prioritize working functionality over unnecessary complexity.

Complete the current requested task and wait for confirmation before starting the next phase.