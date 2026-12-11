<!--
@author Sathis Kumar Chandran <sathiskumarc0304@gmail.com>
GitHub: sathiskumar-c
-->

# Ren Rental

Ren Rental is a React web application for presenting self-drive rental options and supporting the rental team's billing workflow.

Production site: <https://ren-rental.pages.dev/>

## What the project does

- Presents the Ren Rental fleet, rental experience, self-drive packages, and contact/enquiry information.
- Lets visitors enquire or reserve through WhatsApp and reach the team through the configured social and email links.
- Provides an admin login flow and a billing workspace for recording rental, customer, vehicle, payment, and dispatch details.
- Provides a reservation form with date and time selection, duration and estimate calculations, a trip pass preview, and a printable reservation confirmation.
- Calculates rental duration, charges, discounts, tax, paid amounts, and balance due from the billing form.
- Shows read-only bill and reservation previews and opens the browser print dialog to print or save them as PDFs.
- Saves the latest billing and reservation drafts in the current browser's local storage. Saving again replaces the previous draft for that form.
- Saves created reservation records in the current browser's local storage. The admin reservation list supports previews, editing, and cancellation in that browser.
- Provides a mobile navigation drawer for the admin workspace. The Settings route is currently a placeholder.

## Tech stack

- React 19
- Vite 8
- Tailwind CSS 4 with the Vite plugin
- Sass stylesheets

## Run locally

### Requirements

- Node.js `^20.19.0` or `>=22.12.0`
- npm

### Install and start the development server

From the project root, run:

```powershell
npm install
npm run dev
```

Vite prints the local URL in the terminal (usually <http://localhost:5173/>). Open that URL in a browser. Changes are served with Vite's development hot reload.

### Other project commands

```powershell
npm run check
npm run ready
npm run lint
npm run build
npm run format
npm run preview
```

- `npm run check` runs `npm audit` and `npm outdated`. Audit findings fail the command; outdated-package output is informational.
- `npm run ready` formats project files, runs ESLint, builds the production site, then checks the Git diff for whitespace errors.
- `npm run lint` checks the project with ESLint.
- `npm run build` creates the production site in `dist/`.
- `npm run format` formats matching JavaScript, JSX, JSON, CSS, SCSS, HTML, and Markdown files in place.
- `npm run preview` serves the production build locally; run it after `npm run build`.

## Home content API

Browser-facing Pages Function paths are grouped under `PAGES_FUNCTION_ENDPOINTS`; backend Worker resource paths remain in `CONTENT_ENDPOINTS` and `DATA_ENDPOINTS` in `config/apiEndpoints.js`. Locally, set `VITE_CONTENT_API_ORIGIN` in the ignored `.env.local` file to call the content Worker directly from the browser. The Worker must allow `http://localhost:5173` in its `CORS_ORIGIN` setting. In Cloudflare Pages, leave `VITE_CONTENT_API_ORIGIN` unset and keep `VITE_API_BASE_URL=/api/v1` so the browser uses the same-origin Pages Functions. Keep the existing Service binding named `CONTENT_API` targeting `ren-rental-api` under the Pages project's Settings > Bindings. Set it for Production and any Preview environment that needs live content. For deployments without the service binding, `CONTENT_API_ORIGIN` can point to an API origin reachable by the Pages Function.

Home loads feature cards, rental plans, policy notes, and founder profiles from one `GET /api/v1/public/content/home` Pages Function request. Local development calls the Worker origin directly at its existing `/api/v1/content/home` endpoint; Vite rewrites the namespaced local route to that backend path. The Pages route at `functions/api/v1/public/content/[key].js` forwards production requests and permits only endpoints listed in `PUBLIC_CONTENT_ROUTES`.

The Home API file in `src/services/home/content.js` defaults to `getDataFromMock = false`. Home tries the API first and uses the bundled JSON if the request fails, times out, or returns invalid content. To force the mock for Home, change the default on `getHomeContent` to `getDataFromMock = true`. For a single call, pass `getHomeContent({ getDataFromMock: true })`.

## Admin content

Dashboard loads one protected `GET /api/v1/admin/content` Pages Function request when it opens. It proxies to the API Worker's existing `/api/v1/content/admin` endpoint. The API assembles the Dashboard title, shared navigation and controls from `admin-content.json` and the display text from the Reservation, Billing, and history files. Page changes within Admin reuse that response. Direct links to other admin screens use bundled JSON until Dashboard is visited. If the API is unavailable or its document is incompatible, the screens use the matching bundled JSON.

Set `VITE_USE_MOCK_ADMIN_RECORDS=true` in the ignored `.env.local` file and restart `npm run dev` to load All Reservations, Billing History, and My Vehicles from sample JSON on localhost. Set it to `false` or leave it unset to use the configured API locally. Deployed builds always use the API.

In Cloudflare Pages, keep the existing `CONTENT_API` service binding for admin content and record requests. In Zero Trust > Access > Applications, ensure the Ren Rental app protects both `/admin/*` and `/api/v1/admin/*` with the same Access application audience accepted by the API Worker. Avoid creating a separate Access application unless the API Worker is updated to trust its audience too. If the current app protects the entire hostname, make `/api/v1/public/content/*` public or narrow the protected application paths so Home content remains public. Pages Functions forward the Access assertion over the service binding; the API validates the assertion and staff access. Admin Pages Function routes map to the API Worker's existing resource paths: `/api/v1/admin/content` maps to `/api/v1/content/admin`, while `/api/v1/admin/{vehicles,reservations,invoices,finance}/*` map to `/api/v1/{vehicles,reservations,invoices,finance}/*`. The existing UI record actions and intake submissions are separate write flows.

My Vehicles uses the shared admin content for labels. It reads fleet records from `GET /api/v1/admin/vehicles` through the Pages Function in API mode and displays them in a read-only details popup. The Pages Function forwards to the API Worker's existing `GET /api/v1/vehicles` route. The estimated daily cost uses the most recent recorded daily booking rate and excludes extras. Specifications absent from the vehicle record are shown as not recorded.

## Callback email setup

The callback form sends its email through the EmailJS browser SDK. Create an EmailJS service and template. Set the template's **To Email** to the fixed Ren Rental address `ren.rental.2026@gmail.com`; do not make the recipient depend on a visitor-provided template variable. Include these template variables:

- `vehicle_name`
- `preferred_travel_date`
- `customer_mobile`
- `customer_name`
- `customer_email`
- `message`

Copy `.env.example` to `.env.local` and fill in the service ID, template ID, and public key from EmailJS. For production, also set these three variables in the Cloudflare Pages build environment and redeploy. These Vite values are public in the browser bundle; never put an EmailJS private key or mail password in them. Restrict the EmailJS service to the production site domain and configure account-level abuse limits in the EmailJS dashboard. The SDK's client-side rate limit is only an additional safeguard and can be bypassed; this browser-only setup cannot provide server-enforced abuse protection.

Submitting starts the email request and opens WhatsApp with the same request details, including the preferred travel date and any name, mobile number, and email the visitor provided. These details are included in the WhatsApp URL and shared with WhatsApp when opened. The visitor still needs to press **Send** in WhatsApp. Email and WhatsApp outcomes are reported separately; if the browser blocks the WhatsApp popup, a fallback link is shown.

## Main routes and source folders

- `/` - public rental landing page.
- Admin access opens by tapping the landing-page logo five times within ten seconds; the admin entry route is `/admin/dashboard`.
- `/admin/reservations` - reservation records, filters, previews, and export.
- `/admin/reservations/new` - reservation intake, draft saving, and trip pass preview.
- `/admin/dashboard` - Admin landing page. `/admin` opens this page too.
- `/admin/invoices` - Search, filter, preview, and export invoice records. The Pages Function route is `GET /api/v1/admin/invoices` and proxies to the API Worker's `/api/v1/invoices` route.
- `/admin/invoices/new` - Bill intake and invoice preview.
- `/admin/finance` - Monthly finance ledger and payments.
- `/admin/vehicles` - Search and filter the active fleet by availability using `GET /api/v1/admin/vehicles` through the Pages Function.
- `/admin/settings` - Settings placeholder.
- Legacy URLs such as `/admin/all-reservations`, `/admin/billing-history`, `/admin/billing`, and `/admin/setting` redirect to their canonical routes.
- `src/pages/home/` - public landing page and its styles.
- `src/services/home/content.js` - Home API request, validation, retries, and mock fallback.
- `src/data/home-content.json` - Bundled Home content fallback.
- `src/pages/admin/` - Admin screens grouped by feature, shared UI, and layout.
- `src/styles/admin.css` - Shared Admin theme, form, modal, and print styles.
- `src/data/billing-content.json` - Billing navigation, charge types, dispatch checks, billing schemes, and invoice links.
- `src/data/reservation-content.json` - Reservation form copy, vehicle defaults, pricing options, and dispatch checks.
- `src/data/entities.json` - Shared customer and vehicle records referenced by reservations and invoices.
- `src/data/all-reservation-data.json` - Reservation sample data for local history, tests, and the reservation edit fallback.
- `src/data/all-reservation-ui.json` - Reservation list labels, actions, and layout settings.
- `src/data/billing-history-data.json` - Invoice sample data for local Billing History and tests.
- `src/data/billing-history-ui.json` - Billing list labels, actions, and layout settings.
- The JSON `content` and `ui` sections hold labels, form choices, and screen configuration. The `reservations`, `invoices`, `customers`, and `vehicles` arrays hold sample records. Sample records cover each month from March 2025 through November 2026 and are not operational history.
- `public/` - static assets copied into the production build.

In deployed builds, the admin history screens use paginated reservation and invoice API responses. The UI requests every page to preserve its existing client-side search, filters, summaries, sorting, and export behavior. The API returns related customer and vehicle records with each history item. Monetary values are whole rupees; invoice totals reconcile as subtotal plus tax minus discount.

Staff enter monetary amounts as whole rupees in the reservation and billing forms. The billing form rounds calculated GST to the nearest rupee before adding it to the total; records and displays use rupees throughout.

Reservation records use `payment.method` for the selected payment method and `operations.pickupBranchName` for the rental branch. `itinerary.pickupLocation` records the customer's specific pickup location, which may differ from the branch. `driver.governmentId` remains broad because the form accepts a driving licence or another government ID.

The reservation form supports only `cash` and `upi` payment methods. Historical sample records use the same choices, and the invoice preview shows their readable labels. Invoice status colors match the billing history table.

The admin shell's `sessionStorage` state is only a UI convenience. Admin content and record APIs enforce Cloudflare Access authentication and staff authorization. Callback email delivery uses the EmailJS third-party API from the browser.

Billing drafts, reservation drafts, and new intake submissions are still stored only in the current browser; they do not sync across devices. Deployed history reads use the database APIs, while edit and cancellation writes remain separate API work. Settings is a placeholder.

## Brochure asset

The landing page's **BROCHURE** action downloads `public/images/broucher.png`. `public/Ren-Rental-Brochure.pdf` is not referenced by the application code, but Vite copies it into the production output, where it is available as `/Ren-Rental-Brochure.pdf`.
