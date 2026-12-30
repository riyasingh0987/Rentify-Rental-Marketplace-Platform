# Rentify

Rentify is a peer-to-peer rental marketplace concept for borrowing useful things from people nearby. It combines a Next.js storefront and customer/owner/admin panels with a separate Express + MongoDB API.

## Run locally

Requirements: Node.js 22.18+ (native TypeScript runtime), npm, and MongoDB.

1. Start a local MongoDB server.
2. Copy `.env.example` to `.env`.
3. Set a private random `JWT_SECRET` of at least 32 characters.
4. To create the initial administrator, uncomment and set both `BOOTSTRAP_ADMIN_EMAIL` and `BOOTSTRAP_ADMIN_PASSWORD` to private values. The configured admin is created only when the email is not already registered.
5. Install and start the web app and API:

```bash
npm install
npm run dev
```

The storefront runs at [http://localhost:3000](http://localhost:3000); the API runs on port 4000 and is proxied through `/api`. The API refuses to start when MongoDB or required configuration is unavailable; it does not switch to fake or in-memory persistence.

## Working flows

- Register and sign in with a hashed password and an httpOnly, same-site JWT session cookie.
- One member account can rent items and use the owner workspace.
- Owners can submit listings for moderation, pause approved listings, and accept/reject rental requests.
- Admins can approve/reject new listings, view booking records, see live database counts, and suspend/restore member accounts.
- Renters can view their booking history, cancel pending/accepted requests, and manage saved listings.
- Booking requests have server-calculated dates, duration, rental total, and deposit estimate. MongoDB atomically claims date ranges so overlapping requests cannot both succeed.
- Dashboard counts and listing/booking panels load from persisted records, not display-only numbers.

### Workspaces

- `/customer` — booking overview, current/upcoming rentals, saved listings.
- `/owner` — listing inventory, moderation state, incoming booking requests, handover/return status.
- `/admin` — marketplace counts, listing moderation, booking records, member controls.
- `/login` and `/signup` — account flows.

The first admin account is bootstrapped from environment variables at API startup. Public registration never grants admin access.

## API outline

- `POST /api/auth/register`, `POST /api/auth/login`, `POST /api/auth/logout`, `GET /api/auth/me`
- `GET/POST /api/products`, `GET/PATCH/DELETE /api/products/:id`, `GET /api/products/mine`
- `POST /api/bookings`, `GET /api/bookings/mine`, `GET /api/bookings/owner`, owner status and renter cancellation actions
- `GET /api/dashboard/customer`, `/api/dashboard/owner`, `/api/dashboard/admin`
- `GET/PUT/DELETE /api/wishlist`
- Admin listing moderation and member controls under `/api/products/admin/*` and `/api/dashboard/admin/*`
- `GET /health`

## Safety and integration boundaries

- Input is validated server-side; API responses use explicit errors.
- Authentication routes are rate limited, passwords use bcrypt, and API responses never include password hashes.
- Listing images currently accept a URL only; binary uploads and Cloudinary are not configured.
- An accepted booking is **not a payment**. The owner panel tells both parties to coordinate payment and handover outside Rentify for now. No payment, refundable deposit, escrow, or payout is claimed.
- Password reset, reviews, notifications, dispute management, AI services, and automated email are not implemented yet.
- The storefront's initial curated catalogue remains illustrative preview content. Only owner listings approved by an administrator are persisted marketplace listings.

## Checks

```bash
npm run typecheck
npm run lint
npm run build
```

`npm run build` type-checks the API and builds the Next.js app. `npm run dev` starts both web and API processes together.

# Rentify-Rental-Marketplace-Platform
