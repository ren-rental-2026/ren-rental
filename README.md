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
- Provides an admin workspace protected by Cloudflare Access for recording rental, customer, vehicle, payment, and dispatch details.
- Provides a reservation form with date and time selection, duration and estimate calculations, a trip pass preview, and a printable reservation confirmation.
- Calculates rental duration, charges, discounts, tax, paid amounts, and balance due from the billing form.
- Shows reservation and invoice previews and opens the browser print dialog to print or save them as PDFs. Pending invoices can be marked Paid in full from the invoice preview; unpaid invoices can be voided from Billing History with a reason.
- Saves the latest billing and reservation drafts in the current browser's local storage. Saving again replaces the previous draft for that form.
- Uses the API for live reservation and invoice records, including reservation preview/edit, completion/cancellation, invoice payment and invoice voiding. Explicit local mock mode keeps mock records in the browser and is available only during local development.
- Includes a standalone Finance Pending Queue for recording customer/owner dues, searching/filtering entries, and marking entries paid.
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
- `npm run contract:check` verifies the UI Pages Function endpoint map against the backend data endpoint map.
- `npm run ready` formats project files, runs tests and ESLint, builds the production site, then checks the Git diff for whitespace errors.
- `npm run lint` checks the project with ESLint.
- `npm run build` creates the production site in `dist/`.
- `npm run format` formats matching JavaScript, JSX, JSON, CSS, SCSS, HTML, and Markdown files in place.
- `npm run preview` serves the production build locally; run it after `npm run build`.

## Home content API

Browser-facing Pages Function paths are grouped under `PAGES_FUNCTION_ENDPOINTS`; backend Worker resource paths remain in `CONTENT_ENDPOINTS` and `DATA_ENDPOINTS` in `config/api-endpoints.js`. Locally, set `VITE_CONTENT_API_ORIGIN` in the ignored `.env.local` file to call the content Worker directly from the browser. The Worker must allow `http://localhost:5173` in its `CORS_ORIGIN` setting. In Cloudflare Pages, leave `VITE_CONTENT_API_ORIGIN` unset and keep `VITE_API_BASE_URL=/api/v1` so the browser uses the same-origin Pages Functions. Keep the existing Service binding named `CONTENT_API` targeting `ren-rental-api` under the Pages project's Settings > Bindings. Set it for Production and any Preview environment that needs live content. Configure a Pages rate limit for `/api/v1/telemetry` if an environment-wide limit is required. The checked-in handler also caps telemetry per instance. For deployments without the service binding, `CONTENT_API_ORIGIN` can point to an API origin reachable by the Pages Function.

Home loads feature cards, rental plans, policy notes, and founder profiles from one `GET /api/v1/public/content/home` Pages Function request. Local development calls the Worker origin directly at its existing `/api/v1/content/home` endpoint; Vite rewrites the namespaced local route to that backend path. The Pages route at `functions/api/v1/public/content/[key].js` forwards production requests and permits only endpoints listed in `PUBLIC_CONTENT_ROUTES`.

The Home API file in `src/services/home/content.js` defaults to `getDataFromMock = false`. Home tries the API first and uses the bundled JSON if the request fails, times out, or returns invalid content. To force the mock for Home, change the default on `getHomeContent` to `getDataFromMock = true`. For a single call, pass `getHomeContent({ getDataFromMock: true })`.

## Admin content

Dashboard loads one protected `GET /api/v1/admin/content` Pages Function request when it opens. It proxies to the API Worker's existing `/api/v1/content/admin` endpoint. The API assembles the Dashboard title, shared navigation and controls from `admin-content.json` and the display text from the Reservation, Billing, and history files. Page changes within Admin reuse that response. Direct links to other admin screens use bundled JSON until Dashboard is visited. If the API is unavailable or its document is incompatible, the screens use the matching bundled JSON.

Set `VITE_USE_MOCK_ADMIN_RECORDS=true` in the ignored `.env.local` file and restart `npm run dev` to load All Reservations, Billing History, and My Vehicles from sample JSON on localhost. Set it to `false` or leave it unset to use the configured API locally. Deployed builds always use the API.

In Cloudflare Pages, keep the existing `CONTENT_API` service binding for admin content and record requests. In Zero Trust > Access > Applications, ensure the Ren Rental app protects both `/admin/*` and `/api/v1/admin/*` with the same Access application audience accepted by the API Worker. Avoid creating a separate Access application unless the API Worker is updated to trust its audience too. If the current app protects the entire hostname, make `/api/v1/public/content/*` public or narrow the protected application paths so Home content remains public. Pages Functions forward the Access assertion over the service binding; the API validates the assertion and staff access. Admin Pages Function routes map to the API Worker's existing resource paths: `/api/v1/admin/content` maps to `/api/v1/content/admin`, while `/api/v1/admin/{vehicles,reservations,invoices,finance}/*` map to `/api/v1/{vehicles,reservations,invoices,finance}/*`. The existing UI record actions and intake submissions are separate write flows.

My Vehicles uses the shared admin content for labels. It reads fleet records from `GET /api/v1/admin/vehicles` through the Pages Function in API mode and displays them in a read-only details popup. The Pages Function forwards to the API Worker's existing `GET /api/v1/vehicles` route. The estimated daily cost uses the most recent recorded daily booking rate and excludes extras. Specifications absent from the vehicle record are shown as not recorded.

## Callback email setup

The callback form sends its request to the API. The API stores the enquiry and optionally sends email through EmailJS. The browser still opens WhatsApp with the same request details. Create an EmailJS service and template. Set the template's **To Email** to the fixed Ren Rental address `ren.rental.2026@gmail.com`; do not make the recipient depend on a visitor-provided template variable. Include these template variables:

- `vehicle_name`
- `preferred_travel_date`
- `customer_mobile`
- `customer_name`
- `customer_email`
- `message`

Configure `EMAILJS_SERVICE_ID`, `EMAILJS_TEMPLATE_ID`, and `EMAILJS_PUBLIC_KEY` on the API. Configure `EMAILJS_PRIVATE_KEY` only if the EmailJS account requires it and keep it server-only. The UI no longer needs EmailJS Vite variables. The API stores callback requests and applies server-side rate limiting; email delivery failure does not discard the captured enquiry.

Submitting starts the email request and opens WhatsApp with the same request details, including the preferred travel date and any name, mobile number, and email the visitor provided. These details are included in the WhatsApp URL and shared with WhatsApp when opened. The visitor still needs to press **Send** in WhatsApp. Email and WhatsApp outcomes are reported separately; if the browser blocks the WhatsApp popup, a fallback link is shown.

## Main routes and source folders

- `/` - public rental landing page.
- Admin access opens by tapping the landing-page logo five times within ten seconds; the admin entry route is `/admin/dashboard`.
- `/admin/reservations` - reservation records, filters, previews, and export.

## Rollback and compatibility

- Keep the existing Pages Function route map and API response fields during a rollout.
- If callback API routing fails, restore the previous UI callback handler only after the API endpoint and server-side EmailJS configuration are confirmed.
- If CSP blocks a required resource, restore the previous CSP only for the affected source while preserving `frame-ancestors`, `object-src`, `base-uri`, and `form-action`.
- If pagination appears incomplete, restore the previous unpaginated request only as a temporary compatibility measure; do not remove server-side bounds permanently.
- If a RBAC role map is incomplete, remove `ADMIN_ROLE_MAP` to restore the existing full-staff role, then configure the map before re-enabling restricted roles.
- Roll back a Pages deployment by promoting the last known-good build. Keep the API and UI versions compatible during rollback.
- `/admin/reservations/new` - reservation intake, draft saving, and trip pass preview.
- `/admin/dashboard` - Admin landing page. `/admin` opens this page too.
- `/admin/invoices` - Search, filter, preview, and export invoice records. The Pages Function route is `GET /api/v1/admin/invoices` and proxies to the API Worker's `/api/v1/invoices` route.
- `/admin/invoices/new` - Bill intake and invoice preview.
- `/admin/finance` - Monthly finance ledger and payments.
- `/admin/finance/pending` - Standalone Pending Queue backed by its own API records.
- `/admin/vehicles` - Search and filter the active fleet by availability using `GET /api/v1/admin/vehicles` through the Pages Function.
- `/admin/settings` - Settings placeholder.
- Legacy URLs such as `/admin/all-reservations`, `/admin/billing-history`, `/admin/billing`, and `/admin/setting` redirect to their canonical routes.
- `src/pages/home/` - public landing page and its styles.
- `src/services/home/content.js` - Home API request, validation, retries, and explicit bundled-content access.
- `src/data/home/content/` - Bundled Home content fragments and their fallback bundle.
- `src/pages/admin/` - Admin screens grouped by feature, shared UI, and layout.
- `src/styles/admin.css` - Shared Admin theme, form, modal, and print styles.
- `src/data/admin/content/` - Bundled Admin content fallbacks, including navigation and screen copy/configuration.
- `src/data/admin/fixtures/` - Local mock finance, reservation, invoice, customer, and vehicle records; not operational history.
- `src/data/shared/validation/` - Separate CMS content-document and mock-record fixture validators.
- `src/services/admin/records-mock.js` - Builds Admin mock API records from the local fixtures.
- `src/pages/admin/shared/payment-method-label.js` - Resolves payment labels from the reservation content configuration.
- The CMS content JSON is bundled fallback/configuration; live content is fetched through the API. Reservation, invoice, customer, vehicle, and finance fixture JSON is for local mock mode and tests only.
- `public/` - static assets copied into the production build.

In deployed builds, the admin history screens request one page of filtered results at a time. CSV exports fetch matching pages up to 5,000 records and allow up to 60 seconds. Narrow the filters if an export reaches either limit. Dashboard exports use the same limits. The build rejects any bundled admin record fixture. Monetary values are whole rupees; invoice totals reconcile as subtotal plus tax minus discount.

Staff enter monetary amounts as whole rupees in the reservation and billing forms. The billing form rounds calculated GST to the nearest rupee before adding it to the total; records and displays use rupees throughout.

Reservation records use `payment.method` for the selected payment method and `operations.pickupBranchName` for the rental branch. `itinerary.pickupLocation` records the customer's specific pickup location, which may differ from the branch. `driver.governmentId` remains broad because the form accepts a driving licence or another government ID.

The reservation form supports only `cash` and `upi` payment methods. Historical sample records use the same choices, and the invoice preview shows their readable labels. Invoice status colors match the billing history table.

The admin shell's `sessionStorage` state is only a UI convenience. Admin content and record APIs enforce Cloudflare Access authentication and staff authorization. Callback capture and email delivery are handled by the API; WhatsApp remains a browser action.

Billing drafts, reservation drafts, and new intake submissions are still stored only in the current browser; they do not sync across devices. Deployed history reads use the database APIs, while edit and cancellation writes remain separate API work. Settings is a placeholder.

## Brochure asset

The landing page's **BROCHURE** action downloads `public/images/brochure.png`.

### Cross-repository contract check

Update `config/api-contract-revision.txt` to the full approved API commit SHA for this UI release. Commit and publish the API revision first so CI can fetch it. The checked-in SHA currently names the last published API revision. Bump it before releasing UI changes that require the new Finance, history, or recovery contracts. If the API repository is private, set the `API_CONTRACT_READ_TOKEN` Actions secret to a credential with read-only access to the API repository. Protected secrets are unavailable to fork pull requests, so run the cross-repo check from a trusted branch when needed. Local checks can use the sibling API checkout or set `REN_RENTAL_API_ROOT` to an explicit checkout.
