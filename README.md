# Becof Platform

**The digital commerce and operations platform for Becof Organic Chemicals Ltd.**

Becof helps Kenyan farmers and agricultural businesses discover and purchase biological crop inputs, learn how to use them, and connect with a growing network of distributors. The platform brings the public storefront and content together with customer accounts, order management, partner programmes, and permission-controlled administration.

**Live platform:** [becof-platform.lovable.app](https://becof-platform.lovable.app)

---

## Contents

- [What the platform does](#what-the-platform-does)
- [Who uses it](#who-uses-it)
- [Commerce and payments](#commerce-and-payments)
- [Farming knowledge and impact](#farming-knowledge-and-impact)
- [Operations and administration](#operations-and-administration)
- [Technology](#technology)
- [Run locally](#run-locally)
- [Configuration and integrations](#configuration-and-integrations)
- [Data, security, and deployment](#data-security-and-deployment)
- [Project map](#project-map)
- [Useful commands](#useful-commands)
- [License](#license)

---

## What the platform does

### Public website

Visitors can explore Becof, browse the product catalogue, read crop and product guidance, review impact information, and find ways to work with the company.

Public areas include:

- **Products:** searchable product listings, product details, categories, pack options, stock-aware shopping, and product usage information.
- **Crops and guides:** crop-specific programmes, application timing and rates, and tools to estimate product quantities for a farm area.
- **Learn:** articles and educational content managed through the admin tools.
- **Impact:** published impact measures, reports, and awards maintained by Becof.
- **Partners and affiliates:** distributor applications, application-status lookup, and the affiliate programme.
- **Company information:** About, Contact, Careers, FAQs, and privacy, terms, cookie, and accessibility pages.

### Customer shopping

- Persistent cart for signed-in customers and local cart support for guests.
- Product variants with individual pack sizes, units, pricing, stock, and optional pack-specific images.
- Wishlist for signed-in customers.
- Guest checkout and account-based order history.
- Coupons and eligible loyalty-point redemption at checkout.
- Kenyan delivery pricing: **KES 300**, with free delivery on product subtotals of **KES 10,000 or more**.

### Customer and partner accounts

Signed-in customers can manage their profile, view orders and payment status, retry eligible M-Pesa payments, request custom or bulk orders, and submit product reviews. Loyalty points, referrals, and review rewards are shown in the customer account.

Distributors have a dedicated portal for their profile and business details, standard and custom orders, products, testimonials, and account security. Public distributor applications are reviewed before applicants are onboarded.

---

## Who uses it

| Account type | What it supports |
| --- | --- |
| **Farmer / customer** | Shop for products, check out, manage orders and profile, use loyalty features, and review eligible purchases. |
| **Distributor** | Manage a distributor profile, view orders and products, submit custom orders, and provide testimonials. |
| **Admin** | Use only the operational modules granted to that account. Admins can request additional module access and view request history. |
| **Super admin** | Full administrative access, including permission management and oversight tools. |

Accounts and privileges are managed through the platform's authentication and role system. Administrative access is assigned by role and, for non-super-admin staff, module permissions.

---

## Commerce and payments

### M-Pesa checkout

Checkout uses Safaricom Daraja STK Push. A customer enters their M-Pesa phone number, receives a payment prompt, and the order is updated when payment is confirmed. Customers can check eligible pending payments again from the account area.

> **Live-payment warning:** the current `mpesa-stk-push` and `mpesa-stk-query` functions are configured for Safaricom's production API, and mock mode is off. A real checkout can move real money. Do not use the live flow for development or test transactions; use a separately configured test environment.

For ordinary orders, the admin receives an order alert when the order is placed. The customer is not sent a payment-confirmation email until payment has actually succeeded. Custom-order requests have a separate review and deposit workflow.

### Loyalty, reviews, and referrals

- A loyalty ledger records earned, redeemed, and adjusted points.
- Eligible delivered-order reviews can earn points; a review with a photo has a larger reward.
- Referral links attribute a new customer's signup, with the referral reward tied to the qualifying first delivered order.
- Checkout can redeem eligible points as a discount, subject to the current checkout rules.
- Admins with the appropriate permission can manage loyalty activity and make point adjustments.

### Affiliates and coupons

- Affiliate links support referral attribution and a customer-facing affiliate application page.
- Affiliate administrators can review programme activity and payout requests.
- Coupon codes support checkout discounts and are managed from the Coupons admin module.

---

## Farming knowledge and impact

The product and crop content is designed to make practical use guidance available alongside shopping. Crop programmes include product purpose, timing, per-acre application rates, and estimated seasonal quantities. Product units and pack sizes can be litres, kilograms, or grams; the interface formats the product's own unit rather than treating all products as liquids.

The public Impact page presents Becof-managed impact measures, reports, and awards. Separately, the Admin Analytics dashboard includes an internal monthly completed-order metric: orders that are **paid and delivered**, counted by delivery date in the Africa/Nairobi calendar month. This is a measure of completed commerce, not a direct measurement of yield improvement or farmer outcomes.

---

## Operations and administration

The admin area is a single dashboard with permission-filtered modules. Current modules include:

- Analytics
- Categories and products
- Orders and coupons
- Loyalty and affiliates
- Notifications and access requests
- Careers and applications
- Learn content
- Impact content
- Partners and distributor applications
- Inbox and testimonials
- User, permission, and activity-log administration

Non-super-admin staff can request access to modules they do not already have. Super admins can approve or deny requests from notifications; requesters can see whether their requests are pending, approved, or denied and can request additional modules later.

The platform also includes transactional email functions for order, contact, distributor, and affiliate workflows. Order-email behavior is intentionally payment-aware: order placement alerts the admin, while a customer confirmation is sent after successful payment.

---

## Technology

| Area | Technology |
| --- | --- |
| Web application | React 18, TypeScript, Vite, React Router |
| Styling and interface | Tailwind CSS, shadcn/ui, Radix UI, Lucide icons |
| Data fetching and charts | TanStack Query, Recharts |
| Forms and validation | React Hook Form, Zod |
| Rich content | Tiptap |
| Managed backend | Lovable Cloud (PostgreSQL database, authentication, storage, and Edge Functions) |
| Payments and email | Safaricom Daraja M-Pesa, Resend transactional email |
| Hosting and rebuilds | Vercel deployment; content changes can request a site rebuild |
| Tests and quality | Vitest, Testing Library, ESLint |

The frontend uses the generated Cloud client at `src/integrations/supabase/client.ts`. Do not edit generated integration files by hand.

---

## Run locally

### Requirements

- Node.js and npm (or Bun)
- Access to the project's Lovable Cloud environment for live database-backed features

### Install and start

```bash
git clone https://github.com/b3njaminbaya/becof-platform.git
cd becof-platform
npm install
```

Create a root `.env` file for the frontend:

```dotenv
VITE_SUPABASE_URL=<your-project-url>
VITE_SUPABASE_PUBLISHABLE_KEY=<your-publishable-key>
```

Use the values for the intended Cloud environment. Do not put a service-role key, database password, Daraja secret, or email-provider secret in this file. The `.env` file is ignored by Git.

Then start the development server:

```bash
npm run dev
```

Vite prints the local address when the server is ready. For any live backend features, the configured environment must have the matching schema, access policies, storage configuration, Edge Functions, and required server-side secrets.

Optional frontend variables:

```dotenv
VITE_GA_MEASUREMENT_ID=<google-analytics-measurement-id>
VITE_META_PIXEL_ID=<meta-pixel-id>
```

Analytics tracking is subject to the site's cookie-consent controls. The Meta Pixel has a source-code default; set the variable only when a different pixel is intended.

---

## Configuration and integrations

### Server-side secrets

Payment, email, and privileged backend credentials belong in the managed backend's secret settings—not in frontend variables, source files, or README examples. Depending on the deployed functions, server-side configuration includes:

- Daraja credentials and callback URL for M-Pesa.
- Resend API key and administrator email configuration for transactional messages.
- Platform-provided backend URL and keys used by Edge Functions.

Never expose a service-role key or other privileged secret in browser code. The M-Pesa callback is configured without JWT verification because Safaricom's callback does not include a platform auth header. It is therefore a public endpoint; review its callback-handling safeguards before changing or deploying it.

### Backend changes

- Database migrations live in `supabase/migrations/` and are intended to be applied to the correct Cloud environment through the project's migration workflow.
- Edge Functions live in `supabase/functions/`.
- The callback's `verify_jwt = false` setting is documented in `supabase/config.toml`; other function settings should remain aligned with the calling workflow.
- Do not apply an old migration or deploy a function to production without checking the target environment and reviewing the change first.

### Main Edge Functions

| Function | Purpose |
| --- | --- |
| `create-guest-order` | Create an order for guest checkout. |
| `mpesa-stk-push` | Start an M-Pesa payment request. |
| `mpesa-callback` | Process Safaricom payment results. |
| `mpesa-stk-query` | Check the status of a pending payment. |
| `send-order-email` | Send order and payment-related emails. |
| `redeem-points` | Handle eligible loyalty-point redemption. |
| `admin-adjust-points` | Apply authorized manual loyalty adjustments. |
| `request-affiliate-payout` | Submit an affiliate payout request. |
| `send-partner-email` | Send distributor application and account emails. |
| `send-affiliate-email` | Send affiliate programme emails. |
| `send-contact-email` | Send contact-form messages. |

---

## Data, security, and deployment

- Authentication, profiles, role assignments, business data, and commerce records are handled by the managed backend.
- Access to database records is governed by Row Level Security policies and database grants; review both when changing public or authenticated workflows.
- Staff permissions are stored separately from user-editable profile data. A frontend permission check is not a replacement for backend authorization.
- Public application forms must not rely on returning private rows to anonymous visitors. Keep public submissions limited to the intended operation and fields.
- Uploaded documents and images use the project's configured storage access rules. Do not make private documents public to simplify access.
- Rich-text content is sanitized before display.
- Keep `.env`, local credentials, and private keys out of commits. Never put a private key in the README or browser bundle.

The connected repository is deployed through the project's hosting workflow. Frontend build variables must be present in the hosting environment at build time. Backend migrations, Edge Functions, and secrets are managed separately from the frontend build and must target the same intended environment.

---

## Project map

```text
src/
  components/       Shared layout, home, and interface elements
  contexts/         Authentication, cart, and cookie-consent state
  hooks/            Permissions, loyalty, affiliate, and shared hooks
  integrations/      Generated managed-backend client and types
  lib/              Delivery, pack, crop, analytics, and domain helpers
  pages/            Public, customer, distributor, and admin pages
supabase/
  config.toml       Local function configuration
  functions/        Backend Edge Functions
  migrations/       Database migration history
drizzle/
  migrations/       Application schema change history and metadata
scripts/
  prerender.mjs     Static-page prerendering and generated public content
```

---

## Useful commands

```bash
npm run dev       # Start the local Vite development server
npm run test      # Run the Vitest suite once
npm run test:watch # Run tests in watch mode
npm run lint      # Run ESLint
npm run build     # Build, prerender public pages, and generate production output
npm run preview   # Preview the built frontend locally
```

Before changing permissions, payment behavior, delivery rules, or database policies, review the applicable migration and current backend configuration. For live M-Pesa behavior, validate changes in a non-production environment before enabling production checkout.

---

## License

Proprietary — © Becof Organic Chemicals Ltd. All rights reserved.