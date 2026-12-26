<!--
@author Sathis Kumar Chandran <sathiskumarc0304@gmail.com>
GitHub: sathiskumar-c
-->

# Ren Rental UI Repository Guide

> **Scope:** This document describes the current UI repository at `F:\Ren\ren-rental`, including its React app and its Cloudflare Pages Functions. It does not document the separate API repository, its database schema, or backend internals. Treat source code as authoritative when this guide and older README text disagree.

## 1. Application at a glance

- **Product:** public Ren Rental website plus a staff-facing reservation, billing and finance workspace.
- **Frontend:** React 19, Vite 8, Tailwind CSS 4, Sass.
- **Entrypoint:** `src/main.jsx` mounts `src/App.jsx` into `#root` under React `StrictMode`.
- **Routing:** small custom History API router in `src/App.jsx`; there is no React Router dependency.
- **Server endpoints in this repo:** Cloudflare Pages Functions under `functions/`. These proxy requests to the separate API Worker; they do not implement the database or business rules.
- **Main screen content:** fetched from content APIs and validated against bundled JSON structures. Operational records are fetched from record APIs except when local mock-record mode is explicitly enabled. Finance ledger values and mutations use the protected Finance API.

## 2. Repository map

```text
.
├── config/api-endpoints.js         # API paths, timeouts, public content allow-list
├── functions/                      # Same-origin Pages Function proxy routes
│   ├── _shared/admin-api-proxy.js  # Cloudflare Access checked admin proxy
│   └── api/v1/                     # Thin content and record route handlers
├── public/                         # Static images, icons, brochure assets
├── src/
│   ├── App.jsx / App.css           # Router, shared global styling
│   ├── components/                 # Shared UI grouped by component
│   │   ├── ApiErrorScreen/
│   │   ├── CalendarDatePicker/
│   │   ├── LoadingScreen/
│   │   └── SocialIcons/
│   ├── data/
│   │   ├── home/content/           # Bundled Home content fallback
│   │   ├── admin/content/          # Bundled Admin content fallback
│   │   ├── admin/fixtures/         # Local mock records only
│   │   └── shared/validation/      # Content and fixture validators
│   ├── pages/
│   │   ├── home/                   # Landing page and colocated section components/styles
│   │   └── admin/                  # Admin screens grouped by feature and shared layout
│   ├── services/
│   │   ├── api-client.js           # Shared fetch wrapper and response/error handling
│   │   ├── admin/                  # Admin API services and local records mock adapter
│   │   └── home/                   # Public Home content service
│   ├── styles/                     # Shared application styles
│   └── utils/date-time.js          # Shared date/time formatting and conversion
├── scripts/check-dependencies.js   # Dependency audit/outdated check helper
├── docs/                           # Project guides
├── package.json                    # Scripts and dependencies
└── vite.config.js                  # React/Tailwind plugins and local /api proxy
```

## 3. Routes and navigation

| Path                                      | Screen                    | Current purpose                                                                            |
| ----------------------------------------- | ------------------------- | ------------------------------------------------------------------------------------------ |
| `/`                                       | Public Home               | Landing page, vehicle offer, packages, enquiry and contact                                 |
| `/admin` or `/admin/`                     | Admin Dashboard           | Normalizes to `/admin/dashboard`                                                           |
| `/admin/dashboard`                        | Dashboard                 | Admin content must load; page currently shows the dashboard title/placeholder              |
| `/admin/vehicles`                         | My Vehicles               | Search/filter fleet and open a read-only vehicle detail dialog                             |
| `/admin/reservations/:reservationId/edit` | Reservation edit route    | Loads the saved reservation from the API (or local mock) and saves edits through API PATCH |
| `/admin/reservations`                     | Reservations              | Reservation history, filters, summary, details, status actions and CSV export              |
| `/admin/reservations/new`                 | New Reservation           | Reservation intake, calculations, preview and trip pass PDF                                |
| `/admin/invoices/new`                     | Generate Bill             | Invoice intake, calculations, preview and print/save PDF                                   |
| `/admin/invoices`                         | Billing History           | Invoice history, filters, summary, invoice preview/print and CSV export                    |
| `/admin/invoices/reservation/:id`         | Billing History deep link | Opens the invoice associated with a reservation reference when found                       |
| `/admin/finance`                          | Finance                   | API-backed monthly account summary, ledger and printable statement preview                 |
| `/admin/finance/pending`                  | Pending Queue             | Finance sidebar group; standalone customer/owner due records                               |
| `/admin/settings`                         | Settings                  | Placeholder content from admin configuration                                               |

The listed paths are the canonical routes; legacy aliases are normalized in `admin-routes.js`. `App.jsx` reads the admin route/page map from bundled `src/data/admin/content/admin-shell-content.json`; Finance is explicitly mapped at `/admin/finance`. Unknown `/admin/...` paths fall back to public Home and replace the URL with `/`.

Navigation uses `history.pushState`, `history.replaceState`, and `popstate`. Each in-app transition briefly sets the page `inert`/`aria-busy` and displays `LoadingScreen`; this is a 1.5 second navigation animation, not an API loading indicator.

## 4. Identity, access and admin entry

- There is **no first-party login page or login form** in the current React app.
- Admin entry from Home is a hidden gesture: tap the Ren Rental logo five times within ten seconds; the app navigates to `/admin/dashboard`.
- This gesture is navigation only. It is **not authentication or authorization**.
- In production, Cloudflare Access protects admin pages/API routes. Admin Pages Functions require the `Cf-Access-Jwt-Assertion` header before forwarding protected requests.
- The admin shell shows configured “Ren Team”/security-clearance UI copy; it is not a live staff profile fetched from an identity API.
- Local Vite development does not reproduce production Cloudflare Access by itself. The API/proxy/dev environment must be configured for the protected calls to work.

## 5. Public customer flow

### Home content load

1. `Home` calls `useHomeContent()`.
2. `getHomeContent()` requests `GET /api/v1/public/content/home` through the Pages Function in production, or the API Worker's `GET /api/v1/content/home` directly when `VITE_CONTENT_API_ORIGIN` is set; it validates the document and its nested feature, plan, founder and copy structures.
3. It retries transient failures up to three total attempts, with 200 ms and 400 ms waits; the request timeout is four seconds.
4. The normal Home hook does not ask for mock data. A failed/invalid response blocks Home with `ApiErrorScreen`; user-triggered retry starts a new request.

Bundled content is under `src/data/home/content/` and assembled by `home-content-bundle.js`. `getHomeContent({ getDataFromMock: true })` can return the bundle for an explicit caller, but the normal Home flow does not automatically fall back to it.

### Home sections and interactions

- Sticky/scroll-aware navigation: Fleet, Experience, Packages and Enquiry anchors.
- Hero, vehicle facts, experience/features, plans, founders, concierge/contact and footer.
- Enquiry popup offers contact actions; brochure download uses the URL/name from content.
- Contact links can launch telephone, email, WhatsApp and Instagram.
- Callback form validates user input in `ConciergeWidget`. The browser posts the callback to the API and separately opens WhatsApp with the request details; the user still must press Send in WhatsApp. The API stores the enquiry and attempts server-side email delivery.
- EmailJS configuration is API/server configuration. Browser callback throttling is no longer the only abuse safeguard; the API applies server-side rate limiting.
- The customer-facing error variant adds email/WhatsApp/Instagram links. Error copy comes from UI config; backend `error.message` is not presented as the user-facing explanation.

**Customer API boundary:** the public UI reads Home content and posts callback enquiries to the API. It does not create a reservation through the reservation-intake API.

## 6. Shared admin shell and content

`src/pages/admin/AdminDashboard.jsx` owns the admin frame:

- Fetches admin content once per shell lifecycle and retains the pending Promise in a ref.
- Provides content through `AdminContentContext` to child screens.
- Lazy-loads reservation intake/history, billing intake/history, vehicles and Finance with `React.lazy`/`Suspense`.
- Renders responsive sidebar, mobile drawer/backdrop, fixed header, breadcrumb, public-site link and configured staff/security labels.
- Shows a blocking `ApiErrorScreen` with Retry and Back to public site if required admin content cannot load.
- Dashboard and Settings currently render title/description placeholder surfaces; they are not operational analytics/settings implementations.

`getAdminContent()` requests `GET /api/v1/admin/content` through the Pages Function in production, or the API Worker's `GET /api/v1/content/admin` directly when `VITE_CONTENT_API_ORIGIN` is set. It checks `schemaVersion`, checks the returned structure against bundled content, and checks that a default intake vehicle can be resolved. If the reservation-history or billing-history screen and its header exist but its description is missing/blank, it fills that description from the matching bundled UI JSON before validating. A missing screen/header is still invalid. During local development only, a failed or incompatible response falls back to bundled admin content. In production it propagates the error to the blocking screen.

Bundled Admin content fallbacks under `src/data/admin/content/` define navigation, copy, page configuration, defaults, rates, validation prompts, payment/billing choices, checklists, actions and UI labels. They do not represent live customers, reservations, invoices or fleet inventory. Local mock records are isolated under `src/data/admin/fixtures/`; deployed record data comes from the API.

## 7. Reservation intake, preview and PDF

### Form fields and calculations

`src/pages/admin/reservations/ReservationIntake.jsx` builds its defaults and labels from admin content. The intake collects customer identity/contact, vehicle, creator/referrer, responsible party, self-drive, pickup/return date/time and locations, destination, terrain, billing scheme/rates, planned distance, payment/advance/deposit and dispatch-check selections. It validates required fields, date order, phone formats and payment amount consistency before sending.

The date helpers convert local India date/time inputs to ISO timestamps using `Asia/Kolkata`. The estimate is computed in the browser from the selected billing scheme, duration/rates, terrain surcharge, deposit and advance. API validation remains authoritative.

### Reservation form and POST fields

Form state keys (some are display-only and not sent):

`customerName`, `customerPhone`, `governmentId`, `emergencyContact`, `selfDrive`, `customerEmail`, `createdBy`, `referredBy`, `takenBy`, `requestId`, `pickupDate`, `pickupTime`, `returnDate`, `returnTime`, `pickupLocation`, `destination`, `terrain`, `vehicleName`, `vehicleRegistration`, `billingScheme`, `dailyRate`, `extraHourRate`, `plannedDistance`, `perKmRate`, `packageAmount`, `advancePaid`, `securityDeposit`, `paymentMode`, `reservationId`.

`POST /reservations/intake` payload (before URL prefix):

```text
requestId
customer: { fullName, phoneNumber, email, governmentId, emergencyPhone }
vehicleRegistrationNumber, createdBy, referredBy, takenBy, selfDrive
pickupAt, returnAt, billingScheme
dailyRateRupees, extraHourRateRupees, perKmRateRupees, packageAmountRupees
pickupLocation, destination, terrain, plannedDistanceKm
advancePaidRupees, securityDepositRupees, paymentMethod, paymentCollection
currency, dispatchChecks[]
```

`vehicleName`, form `reservationId`, browser-calculated totals, and PDF markup are not request fields. API response `data.reference` supplies the confirmed reference used by the preview. Exact accepted/stored fields are an API/database contract and must be verified in the API repository.

### Create and print sequence

1. Staff submit the intake form.
2. `createReservationIntakePayload()` in `src/services/admin/intake.js` builds the JSON body and omits only `undefined` optional fields; nullable optional amounts remain `null` where the form supplies no value.
3. `createReservationInApi()` sends `POST /api/v1/admin/reservations/intake` through the Pages Function and expects HTTP `201`.
4. On success, the returned reference and vehicle snapshot update the form. The reservation preview opens and the print dialog is triggered. The shared React `ReservationPdfDocument.jsx` is the rendered document used for the intake PDF and reservation-history PDF.
5. Browser print supports printing or “Save as PDF.” The PDF is generated client-side; the UI does not upload a PDF to the API/database.

Errors from POST intake do not offer automatic Retry, because blindly repeating a create request can create a duplicate. The error screen warns staff to check All Reservations before resubmitting, and shows the status/reference when available.

### Draft/edit boundaries

- Save Draft retains a limited set of fields in staff-scoped session storage for 30 minutes. Restore requires re-entering customer details and verifying dispatch checks. Legacy persistent drafts are removed when the admin area opens.
- The optional local mock-record implementation uses `ren-rental-reservations` and a local reservation sequence key. Browser-local records are not shared across users/devices and are not production database records.
- In API mode, the edit route loads one reservation with `GET /api/v1/admin/reservations/:id`, pre-fills the intake form, and persists changes through `PATCH /api/v1/admin/reservations/:id`. The API validates the merged reservation, recalculates totals and rejects edits to completed or cancelled reservations. Local mock mode edits only its browser-local record.
- A pre-submission preview is just a preview. The reservation is created only when the create action submits the intake POST.

## 8. Billing/invoice flow

`src/pages/admin/billing/BillIntake.jsx` is an admin invoice intake form driven by admin content. It calculates rental duration, billing scheme, rates, toll/fuel/driver/cleaning/late/damage/custom charges, discount, GST, payment allocations and balance. Limited session drafts exclude customer details and custom charges. Select a completed reservation before restoring a draft and verify its dispatch checks again.

On invoice submission, `createInvoiceInApi()` in `src/services/admin/intake.js`:

1. Looks up the referenced reservation via `GET /api/v1/admin/reservations?search=...` and requires a unique exact/display-reference match.
2. Sends the invoice intake body to `POST /api/v1/admin/invoices/intake` with the matched API reservation ID and invoice reference; expects HTTP `201`.
3. The invoice preview uses UI-rendered data and browser printing. It does not store a PDF in the database.

Billing form state includes: `customerName`, `customerPhone`, `customerEmail`, `createdBy`, `referredBy`, `billTo`, `bookingId`, `vehicle`, `vehicleVariant`, `billingScheme`, `pickupDate`, `pickupTime`, `returnDate`, `returnTime`, `dailyRate`, `extraHourRate`, `odometerStart`, `odometerReturn`, `includedDistance`, `perKmRate`, `packageAmount`, `tollCharges`, `fuelCharges`, `driverCharges`, `cleaningCharges`, `lateReturnCharges`, `damageCharges`, `discount`, `gstRate`, `advancePaid`, `returnPaid`, `securityDeposit`, and `paymentMode`. Custom charges and dispatch checks are held separately in component state.

The invoice POST body contains top-level `reference`, matched `reservationId`, and `intake`. `intake` contains `createdBy`, `referredBy`, `billTo`, pickup/return timestamps, billing scheme and rate fields, odometer start/return, included distance, all fixed/custom charge entries, discount, GST rate, advance/return payment, security deposit, payment method and dispatch checks. Form-only customer/vehicle display fields and computed totals are not all copied into the POST body; the API associates the invoice to the reservation.

The UI can pre-check an existing invoice on its recovery/retry path before creating another. Invoice form drafts remain local browser state until successful submission.

After invoice creation, a Pending invoice can be marked Paid in full from its preview. A modal captures payment method, collection point and optional external reference; the UI records the remaining balance through `POST /api/v1/admin/invoices/:id/payments` with an idempotency key. A successful response updates the preview status and payment summary. Invoice payment status is Paid or Pending; void is a separate lifecycle state.

## 9. Admin records screens

### Reservations (history screen; internal page key `reservations`)

- Loads reservation records through `getAdminReservations()`; the UI expects the endpoint response to contain a `data` array. The current client makes one collection request and does not loop through API pages. The UI hook handles unmount abort and retry.
- Maps the API object to a UI view model in `getAdminRecords.js`, including API ID/reference, customer/vehicle snapshots, attribution, timestamps, status, itinerary, pricing, driver and payment fields.
- Current visible statuses/actions are Confirmed, Completed and Cancelled. Legacy API statuses `ACTIVE` and `PENDING` are normalized to `CONFIRMED` in the UI mapper; the UI does not expose an Active tab/action.
- Search matches reference, status, guest, phone, vehicle, registration, dates and amount. Status/month/sort/page-size/pagination are client-side.
- Summary cards and table remain on screen for a successful empty response (zero records); empty results display the configured empty-state text.
- Eye opens a reservation details dialog. Reservation PDF uses the shared `ReservationPdfDocument` and browser print/save-as-PDF flow. Edit navigates to the special reservation edit route. Receipt links to Billing History for that reservation.
- Edit loads the full record on demand and saves via `PATCH /api/v1/admin/reservations/:id`; the table list response is not used as the edit payload.
- Mark completed and cancel call separate PATCH endpoints. Cancellation asks for confirmation. Successful updates immediately override the displayed status; errors are surfaced separately.
- CSV export includes the currently filtered/sorted visible result set (not necessarily every unfiltered API record).

### Billing History

- Loads invoice records through `getAdminInvoices()`; the UI expects the endpoint response to contain a `data` array. The current client makes one collection request and does not loop through API pages. It maps linked reservation/customer/vehicle, invoice totals/line items/payments, status and dates.
- Search/status/month/pagination are client-side; summary cards calculate totals from the loaded records.
- Payment status filters are All, Paid and Pending, with a separate Voided filter. Voided invoices are excluded from All, payment totals and summary calculations.
- A pending invoice can be voided only before any payment is recorded. The action opens a reason-required confirmation modal and calls `POST /api/v1/admin/invoices/:id/void`; voided invoices remain available under Voided for history.
- Empty successful API response renders the designed summary/filter/table shell with zero values and the empty-state row.
- Invoice view opens the read-only preview route. Its Download control uses the browser’s print/Save as PDF UI.
- CSV export uses the filtered visible rows.

### Finance

- Route: `/admin/finance`; the page key is `finance`. `App.jsx` maps the route explicitly. The Finance navigation item and breadcrumb are in `src/data/admin/content/admin-shell-content.json`.
- The visible page label is **Finance**. The page uses the shared `AdminRecordsHeader` (breadcrumb, title, description and action), `AdminRecordsSummary` cards, `AdminRecordsFilters`, and `AdminRecordsMonthPicker`; the transaction table and payment modal are Finance-specific.
- `src/data/admin/content/finance-content.json` supplies Finance headings, descriptions, labels, and Credit/Debit category choices. The Pages Function serves this as `screens.finance` through `GET /api/v1/admin/content`, proxying to the API Worker's `/api/v1/content/admin`.
- The page loads the ledger from `GET /api/v1/admin/finance`; the Pages Function proxies to the API Worker's `/api/v1/finance` route, which is authoritative for account balances, month summaries, and transaction rows.
- Staff can filter by month/type, search usage/category/date, create transactions with `POST /api/v1/admin/finance/transactions`, edit/delete open-month transactions with `PATCH`/`DELETE /api/v1/admin/finance/transactions/:id`, and close the active month with `POST /api/v1/admin/finance/months/:month/complete`. The Pages Functions forward these to their existing API Worker paths under `/api/v1/finance`.
- Closed months are read-only and retain their stored closing balance. Only the active open month accepts changes; completing it creates the next month from that closing balance. Future months are unavailable until then.
- `src/data/admin/fixtures/finance-ledger.json` supplies the explicit local Finance mock and remains the fixture used by Finance tests; it is not loaded in live API mode.
- In local development only, when `VITE_USE_MOCK_ADMIN_RECORDS="true"` and the host is loopback, Finance uses this fixture through the same explicit mock-mode gate as reservations and billing history. Mock edits and month closes live only in memory.
- Outside that local mock gate, Finance remains API-backed. The API returns `FINANCE_NOT_INITIALIZED` until its migration is applied and the account/month ledger is provisioned; database provisioning and deployment are still pending.

### Pending Queue

- Route: `/admin/finance/pending`, available under the Finance sidebar group beside Finance Ledger. Billing History and Generate Bill are grouped separately under Billing.
- Reuses the shared admin summary cards, search/status filters, month picker, table and pagination styles.
- Loads paginated records, period summaries and filter counts from `GET /api/v1/admin/pending-money`; creates records with `POST` and marks them paid with `PATCH /:id/paid` through the Pages Functions.
- Pending entries have their own data model and lifecycle; they do not reference or change reservations, invoices, or Finance ledger transactions. Local mock mode stores preview entries in browser localStorage.

### My Vehicles

- Fetches `GET /api/v1/admin/vehicles` through the Pages Function in live mode (proxied to the API Worker's `/api/v1/vehicles`); local mock mode can supply fixture vehicles.
- Search and availability tabs filter a read-only card grid. Detail opens `VehicleDetailsDialog`.
- Daily rate comes from the vehicle record (e.g. `dailyRateRupees`); missing/null values display as “Rate unavailable.” This page does not provide an operational API vehicle editor.

## 10. Data and persistence map

| Data                       | Where it comes from                                                | Persistence/meaning                                                                |
| -------------------------- | ------------------------------------------------------------------ | ---------------------------------------------------------------------------------- |
| Public Home content        | `GET /api/v1/public/content/home`; fixture bundle exists           | Content/configuration, not customer records                                        |
| Admin screen content       | `GET /api/v1/admin/content`; dev-only fallback bundle              | UI text/configuration/defaults                                                     |
| Fleet                      | `GET /api/v1/admin/vehicles`; mock fixtures in eligible local mode | API response drives live fleet display                                             |
| Reservations               | `GET /api/v1/admin/reservations`; intake POST; detail GET/PATCH    | API response drives live history and edits; localStorage mock data is browser-only |
| Invoices                   | `GET /api/v1/admin/invoices`; intake POST; payments/void POST      | API response drives live history and lifecycle actions; mock data is browser-only  |
| Finance UI copy/categories | `GET /api/v1/admin/content` → `screens.finance`                    | Versioned static admin content from the API repo                                   |
| Finance ledger             | Finance API; explicit local fixture in mock mode                   | API/PostgreSQL in live mode; local mock is memory-only                             |
| Pending dues               | Pending Money API; local mock fixture in `pending-money.js`        | Independent PostgreSQL records; never linked to reservation/invoice/ledger data    |
| Reservation/Billing drafts | Browser `localStorage`                                             | Device/browser only; not submitted until intake action                             |
| Intake PDF                 | React document + browser print                                     | Generated in browser; not sent/stored by UI                                        |
| Callback request           | API capture/email + WhatsApp launch                                | Stored as a customer inquiry; email and WhatsApp outcomes are reported separately  |

Mock admin records are used only if all conditions hold: Vite development build, `VITE_USE_MOCK_ADMIN_RECORDS="true"`, and loopback hostname (`localhost`, `127.0.0.1`, or `[::1]`). A deployed build always uses API records. Restart Vite after changing `.env.local` values.

## 11. API and Pages Function map

UI endpoint constants live in `config/api-endpoints.js`; the shared fetch wrapper lives in `src/services/api-client.js`.

| Pages Function browser path                    | Backend Worker path                      | Method(s)    | Audience / UI consumer                            |
| ---------------------------------------------- | ---------------------------------------- | ------------ | ------------------------------------------------- |
| `/api/v1/public/content/home`                  | `/api/v1/content/home`                   | GET          | Public Home content                               |
| `/api/v1/admin/content`                        | `/api/v1/content/admin`                  | GET          | Admin content/configuration                       |
| `/api/v1/admin/vehicles`                       | `/api/v1/vehicles`                       | GET          | Admin fleet list                                  |
| `/api/v1/admin/reservations`                   | `/api/v1/reservations`                   | GET          | Reservations history; billing reservation lookup  |
| `/api/v1/admin/reservations/intake`            | `/api/v1/reservations/intake`            | POST         | Reservation creation                              |
| `/api/v1/admin/reservations/:id`               | `/api/v1/reservations/:id`               | GET/PATCH    | Reservation details and editing                   |
| `/api/v1/admin/reservations/:id/status`        | `/api/v1/reservations/:id/status`        | PATCH        | Mark reservation completed                        |
| `/api/v1/admin/reservations/:id/cancellation`  | `/api/v1/reservations/:id/cancellation`  | PATCH        | Cancel reservation                                |
| `/api/v1/admin/invoices`                       | `/api/v1/invoices`                       | GET          | Billing History; invoice lookup                   |
| `/api/v1/admin/invoices/intake`                | `/api/v1/invoices/intake`                | POST         | Invoice creation                                  |
| `/api/v1/admin/invoices/:id/payments`          | `/api/v1/invoices/:id/payments`          | POST         | Record invoice payment (idempotency key required) |
| `/api/v1/admin/invoices/:id/void`              | `/api/v1/invoices/:id/void`              | POST         | Void unpaid invoice with a reason                 |
| `/api/v1/admin/finance`                        | `/api/v1/finance`                        | GET          | Finance ledger                                    |
| `/api/v1/admin/finance/transactions`           | `/api/v1/finance/transactions`           | POST         | Register payment                                  |
| `/api/v1/admin/finance/transactions/:id`       | `/api/v1/finance/transactions/:id`       | PATCH/DELETE | Edit/delete open-month transaction                |
| `/api/v1/admin/finance/months/:month/complete` | `/api/v1/finance/months/:month/complete` | POST         | Complete the active finance month                 |
| `/api/v1/admin/pending-money`                  | `/api/v1/pending-money`                  | GET/POST     | List or create standalone Pending Queue records   |
| `/api/v1/admin/pending-money/:id/paid`         | `/api/v1/pending-money/:id/paid`         | PATCH        | Mark a standalone queue record paid               |

Shared-call note: **every admin screen first depends on the admin shell’s `GET /api/v1/admin/content` content load**. The list above shows the page-specific data/API calls after that shell succeeds. Finance ledger reads and writes use `/api/v1/admin/finance`. Dashboard and Settings have no page-specific operational record call today. Public callback email/WhatsApp actions are external integrations, not rows in Ren Rental’s API.

Pages Function files are thin method handlers grouped by audience. Admin routes call `proxyAdminCollection()`, which allow-lists resource names, requires the Cloudflare Access assertion, forwards the request/body/query over `env.CONTENT_API`, disables caching, and applies a 15-second timeout. Public content `[key].js` permits only the `PUBLIC_CONTENT_ROUTES` allow-list (currently Home), proxies via Service binding or configured origin and caches successful content briefly. Vite rewrites the new browser paths to existing backend resource paths during local development. These functions are in the UI deployment repository; the API Worker and database are separate.

`apiRequest()` includes credentials by default, sets JSON content type for requests with bodies, expects JSON responses, and throws errors carrying `status`, `requestId`, and `code`. `ApiErrorScreen` maps known stable codes through `src/components/ApiErrorScreen/api-error-messages.js`; it shows HTTP status/reference and safe UI-authored descriptions, not the raw backend error message.

## 12. UI component and service catalog

| File/component                                                                         | Responsibility                                                                                |
| -------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------- |
| `src/components/ApiErrorScreen/ApiErrorScreen.jsx`                                     | Shared modal/inline API error presentation, retry/back/contact actions                        |
| `src/components/LoadingScreen/LoadingScreen.jsx`                                       | Navigation and lazy-load visual state                                                         |
| `src/pages/home/components/ConciergeWidget/ConciergeWidget.jsx`                        | Public callback form and date/contact interaction                                             |
| `src/components/CalendarDatePicker/CalendarDatePicker.jsx` + `CalendarDatePicker.scss` | Accessible date selection and colocated calendar/popover styling                              |
| `src/utils/date-time.js`                                                               | Shared date formatting and India-time conversion helpers                                      |
| `src/pages/admin/vehicles/components/VehicleCard/VehicleCard.jsx`                      | Admin fleet vehicle card presentation                                                         |
| `src/components/SocialIcons/SocialIcons.jsx`                                           | Shared social icon primitives                                                                 |
| `src/pages/admin/layout/AdminSidebar.jsx`                                              | Config-driven admin navigation                                                                |
| `src/pages/admin/layout/AdminBreadcrumbs.jsx`                                          | Config-driven admin breadcrumb trails                                                         |
| `src/pages/admin/shared/AdminFormComponents.jsx`                                       | Shared form, field, card and action primitives                                                |
| `src/pages/admin/shared/records/AdminRecordsComponents.jsx`                            | Shared history header, summary, filters, table, actions and empty states                      |
| `AdminRecordsMonthPicker.jsx`, `AdminRecordsSortPicker.jsx`                            | History period/sort controls                                                                  |
| `src/pages/admin/finance/Finance.jsx` + `Finance.scss`                                 | API-backed Finance summaries, ledger filters/table, payment modal and month close             |
| `src/pages/admin/finance/FinanceLedgerPreview.jsx`                                     | Reusable full-month statement preview and browser print/save-as-PDF flow                      |
| `src/data/admin/content/finance-content.json`                                          | Bundled Finance page copy fallback; API source is `src/content/admin-content/finance-ui.json` |
| `src/data/admin/fixtures/finance-ledger.json`                                          | Local mock account/month/transaction fixtures; not live ledger data                           |
| `src/pages/admin/reservations/ReservationPdfDocument.jsx`                              | Shared print-styled reservation/trip-pass document                                            |
| `src/pages/admin/reservations/ReservationGreeting.jsx`                                 | Reservation preview greeting/copy                                                             |
| `src/pages/admin/vehicles/VehicleDetailsDialog.jsx`                                    | Fleet record detail dialog                                                                    |
| `src/services/home/content.js`                                                         | Home content fetch/retry/schema validation                                                    |
| `src/services/admin/content.js`                                                        | Admin content fetch/shape validation/dev fallback/default vehicle resolution                  |
| `src/services/admin/records.js`                                                        | API record fetch, record-to-UI mapping, status PATCH operations                               |
| `src/services/admin/finance.js`                                                        | Finance ledger fetch, transaction create/edit, and month completion API calls                 |
| `src/services/admin/pending-money.js`                                                  | Pending Queue API and local mock persistence                                                  |
| `src/services/admin/intake.js`                                                         | Reservation/invoice payload building and POST submission                                      |
| `src/services/admin/records-mode.js`                                                   | Exact local mock-mode gate                                                                    |
| `src/pages/admin/shared/records/use-admin-records-data.js`                             | Data loading, abort/retry and client pagination hooks                                         |
| `src/data/shared/validation/content-document-validation.js`                            | CMS content document validation                                                               |
| `test/admin/helpers/record-data-validation.js`                                         | Admin record fixture validation used by tests                                                 |
| `src/pages/admin/shared/payment-method-label.js`                                       | Payment method labels resolved from Admin content                                             |
| `src/services/admin/records-mock.js`                                                   | Converts local record fixtures into mock API responses                                        |

## 13. Styling and visual conventions

- Admin screens primarily use Tailwind utility classes and shared theme names.
- `src/styles/admin.css` is the admin shell's Tailwind CSS v4 theme/base entry. It defines the Ren Rental design tokens, imports the shared fonts, and keeps admin-wide base/reset rules.
- Admin page styles are colocated with their owners: `AdminDashboard.scss`, `AdminSidebar.scss`, `AdminHeader.scss`, `BillIntake.scss`, `BillingHistory.scss`, `ReservationIntake.scss`, `ReservationGreeting.scss`, `Reservations.scss`, `Vehicles.scss`, and `Finance.scss`.
- Shared Admin styles are in `AdminFormComponents.scss`, `AdminDocumentPreview.scss`, `AdminIntakeActions.scss`, and `_admin-records-shared.scss`. Home styles remain colocated with `Home.scss` and its sections; shared component Sass includes `ApiErrorScreen.scss`, `CalendarDatePicker.scss`, `LoadingScreen.scss`, and `VehicleCard.scss`. `App.css` contains app-wide styles.
- The common admin visual language is near-black surfaces, gold borders/highlights, compact uppercase labels, responsive cards/tables, Material Symbols and print-specific overrides.
- Reservation, Billing History, and Finance descriptions and page labels live in their respective admin UI JSON and are served by the API. The shared admin header renders configured descriptions below each title.
- Finance deliberately reuses the shared admin-record header, summary cards, search/type filters and month picker, while keeping its own ledger table and payment modal. This keeps the Finance page aligned with the history screens.
- Summary cards in the shared admin-record component, its table shell, and the Finance transaction/closing panels use a 1px radius. Type/category pills remain pill-shaped. Button and picker radii are still component-specific; there is not a repo-wide 1px button-radius rule in the current source.
- Keep screen copy, labels, choices and action configuration in the relevant JSON bundle when the screen is already content-driven. Keep behavior and calculations in React/services, not JSON.

## 14. Environment and commands

Copy `.env.example` to `.env.local` for local development. Relevant variables:

- `VITE_API_BASE_URL`: data API base path; defaults to `/api/v1`.
- `VITE_API_PROXY_TARGET`: local Vite `/api` proxy target; defaults to `http://localhost:4000`.
- `VITE_CONTENT_API_ORIGIN`: optional direct content API origin.
- `VITE_USE_MOCK_ADMIN_RECORDS`: only the literal string `true` enables local mock record mode, and only under the local gate above.
- `CONTENT_API_ORIGIN`: Pages Function fallback origin if no `CONTENT_API` binding is configured.

```powershell
npm install
npm run dev
npm run check
npm run lint
npm run build
npm run ready
```

`npm run ready` formats matching files, runs coverage tests, lint, production build and `git diff --check`. `npm run check` runs the repository dependency check script. Formatting is a write operation across matched files; inspect Git status before using it when staged or uncommitted work must be preserved.

The current package manifest and lockfile declare `vite` `^8.4.2` and `sass-embedded` `^1.109.0`. Last verified on 2026-12-10: `npm run ready` passed with 34 test files / 326 tests and 100% statement, branch, function and line coverage; lint, production build and `git diff --check` also passed.

## 15. Change guide for a future agent

1. **New route:** add/adjust its navigation entry in admin content, map it in `src/App.jsx`, and render it in `AdminDashboard`. Ensure direct URL and browser back/forward behavior work.
2. **New admin screen:** consume `useAdminContent()` for configured labels; use shared form or admin-record components; add screen-specific styles beside the page.
3. **New API request:** add endpoint constants in `config/api-endpoints.js`; call through `apiRequest`; add/update a Pages Function route if the request must pass through the same-origin Access-protected proxy.
4. **New admin write:** verify request method/body, expected success status, idempotency/retry semantics, mock behavior and API-side authorization. Avoid blind retries for create POSTs.
5. **New content fields:** update bundled JSON and its bundle/validation shape together with the API content document contract. Local admin fallback is development-only; Home has no normal-flow automatic fixture fallback.
6. **New reservation PDF field:** map the API record in `getAdminRecords.js`, map it into the form/document model in `reservationPdfData.js` as appropriate, then render it in shared `ReservationPdfDocument.jsx`; verify both intake and history use the same document.
7. **Status/action changes:** update `getAdminRecords.js`, reservation-history action configuration and status filters together. Current visible statuses are Confirmed, Completed and Cancelled; the mapper still normalizes legacy `ACTIVE`/`PENDING` API values to Confirmed.
8. **Before committing:** check `git status` to preserve staged/unstaged work, then use the specific checks requested for the change. `npm run ready` is broader and formats files before checking.

## 16. Known boundaries and documentation warnings

- The separate API repo/database are outside this guide’s scope. The UI’s request body only proves what the browser sends; database persistence and API response completeness must be confirmed in the API repo/runtime.
- The current UI does not include a real login form; admin security depends on Cloudflare Access and backend authorization.
- Dashboard/Settings and vehicle editing are placeholders or read-only; do not infer full functionality from navigation labels.
- Reservation and invoice drafts are browser-local; the API draft endpoints are not used by the current intake forms.
- Local mock records and local drafts do not prove live API/database behavior.
- Some existing README statements describe older behavior (including an admin login route, browser-local record creation as the live flow, and automatic content fallback). For current behavior, follow the source files referenced above.
