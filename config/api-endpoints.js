/*
 * @author Sathis Kumar Chandran <sathiskumarc0304@gmail.com>
 * GitHub: sathiskumar-c
 */
export const API_BASE_PATH = "/api/v1";
export const CONTENT_PATH = "/content";
export const CONTENT_REQUEST_TIMEOUT_MS = 4000;
export const ADMIN_RECORDS_REQUEST_TIMEOUT_MS = 15000;

export const CONTENT_ENDPOINTS = Object.freeze({
  home: `${CONTENT_PATH}/home`,
  locations: `${CONTENT_PATH}/locations`,
  admin: `${CONTENT_PATH}/admin`,
  reservation: `${CONTENT_PATH}/reservation`,
  reservationUi: `${CONTENT_PATH}/reservationUi`,
  billing: `${CONTENT_PATH}/billing`,
  billingUi: `${CONTENT_PATH}/billingUi`,
});

export const DATA_ENDPOINTS = Object.freeze({
  session: "/session",
  inquiries: "/inquiries",
  dashboard: "/dashboard",
  customers: "/customers",
  vehicles: "/vehicles",
  reservations: "/reservations",
  invoices: "/invoices",
  finance: "/finance",
  pendingMoney: "/pending-money",
  drafts: "/drafts",
});

// Same-origin Cloudflare Pages Function paths. These are the browser-facing
// routes; Pages Functions continue proxying to the backend DATA_ENDPOINTS.
export const PAGES_FUNCTION_ENDPOINTS = Object.freeze({
  homeContent: "/public/content/home",
  adminContent: "/admin/content",
  vehicles: "/admin/vehicles",
  reservations: "/admin/reservations",
  invoices: "/admin/invoices",
  finance: "/admin/finance",
  pendingMoney: "/admin/pending-money",
});

// Expose only the content endpoints currently used by the public UI.
export const PUBLIC_CONTENT_ROUTES = Object.freeze({
  home: `${API_BASE_PATH}${CONTENT_ENDPOINTS.home}`,
});
