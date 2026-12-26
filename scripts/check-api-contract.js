/*
 * @author Sathis Kumar Chandran <sathiskumarc0304@gmail.com>
 * GitHub: sathiskumar-c
 */
import process from "node:process";
import { access, readFile } from "node:fs/promises";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";
import {
  DATA_ENDPOINTS,
  PAGES_FUNCTION_ENDPOINTS,
} from "../config/api-endpoints.js";

const mappings = {
  homeContent: {
    pagesFile: "functions/api/v1/public/content/[key].js",
    apiFile: "src/routes/public/content.ts",
    routeFragments: [{ method: "get", route: "/:key" }],
  },
  adminContent: {
    pagesFile: "functions/api/v1/admin/content.js",
    apiFile: "src/routes/admin/content.ts",
    routeFragments: [{ method: "get", route: "/:key" }],
  },
  adminContext: {
    data: "adminContext",
    pagesFile: "functions/api/v1/admin/context.js",
    apiFile: "src/routes/admin/context.ts",
    routeFragments: [{ method: "get", route: "/" }],
  },
  activity: {
    data: "activity",
    pagesFile: "functions/api/v1/admin/activity.js",
    apiFile: "src/routes/admin/activity.ts",
    routeFragments: [
      { method: "get", route: "/years" },
      { method: "get", route: "/" },
    ],
  },
  adminForms: {
    data: "adminForms",
    pagesFile: "functions/api/v1/admin/forms/[kind].js",
    apiFile: "src/routes/admin/forms.ts",
    routeFragments: [{ method: "get", route: "/:kind" }],
  },
  dashboard: {
    data: "dashboard",
    pagesFile: "functions/api/v1/admin/dashboard.js",
    apiFile: "src/routes/admin/dashboard.ts",
    routeFragments: [{ method: "get", route: "/summary" }],
  },
  vehicles: {
    data: "vehicles",
    pagesFile: "functions/api/v1/admin/vehicles.js",
    apiFile: "src/routes/admin/vehicles.ts",
    routeFragments: [
      { method: "get", route: "/" },
      { method: "post", route: "/" },
    ],
  },
  reservations: {
    data: "reservations",
    pagesFile: "functions/api/v1/admin/reservations.js",
    apiFile: "src/routes/admin/reservations.ts",
    routeFragments: [
      { method: "get", route: "/" },
      { method: "post", route: "/" },
    ],
  },
  invoices: {
    data: "invoices",
    pagesFile: "functions/api/v1/admin/invoices.js",
    additionalPagesFiles: ["functions/api/v1/admin/invoices/[id].js"],
    apiFile: "src/routes/admin/invoices.ts",
    routeFragments: [
      { method: "get", route: "/:id" },
      { method: "get", route: "/" },
      { method: "post", route: "/" },
    ],
  },
  adminRecovery: {
    data: "adminRecovery",
    pagesFile: "functions/api/v1/admin/recovery/[scope]/[key].js",
    apiFile: "src/routes/admin/recovery.ts",
    routeFragments: [{ method: "get", route: "/:scope/:key" }],
  },
  billingReservationOptions: {
    data: "invoices",
    pagesFile: "functions/api/v1/admin/invoices/reservation-options.js",
    additionalPagesFiles: [
      "functions/api/v1/admin/invoices/reservation-options/[id].js",
    ],
    apiFile: "src/routes/admin/invoices.ts",
    routeFragments: [
      { method: "get", route: "/reservation-options" },
      { method: "get", route: "/reservation-options/:id" },
    ],
  },
  finance: {
    data: "finance",
    pagesFile: "functions/api/v1/admin/finance.js",
    apiFile: "src/routes/admin/finance.ts",
    routeFragments: [
      { method: "get", route: "/" },
      { method: "post", route: "/transactions" },
    ],
  },
  pendingMoney: {
    data: "pendingMoney",
    pagesFile: "functions/api/v1/admin/pending-money.js",
    apiFile: "src/routes/admin/pending-money.ts",
    routeFragments: [
      { method: "get", route: "/" },
      { method: "post", route: "/" },
    ],
  },
  settings: {
    data: "settings",
    pagesFile: "functions/api/v1/admin/settings.js",
    apiFile: "src/routes/admin/settings.ts",
    routeFragments: [
      { method: "get", route: "/" },
      { method: "patch", route: "/" },
    ],
  },
  inquiries: {
    data: "inquiries",
    pagesFile: "functions/api/v1/inquiries/callback.js",
    apiFile: "src/routes/public/inquiries.ts",
    routeFragments: [{ method: "post", route: "/callback" }],
  },
};

const apiRoot =
  process.env.REN_RENTAL_API_ROOT ??
  fileURLToPath(new URL("../../ren-rental-api", import.meta.url));

for (const [pagesKey, mapping] of Object.entries(mappings)) {
  if (!PAGES_FUNCTION_ENDPOINTS[pagesKey])
    throw new Error(`Missing Pages Function endpoint: ${pagesKey}`);
  if (mapping.data && !DATA_ENDPOINTS[mapping.data])
    throw new Error(`Missing API endpoint: ${mapping.data}`);
  for (const pagesFile of [
    mapping.pagesFile,
    ...(mapping.additionalPagesFiles ?? []),
  ]) {
    await access(fileURLToPath(new URL(`../${pagesFile}`, import.meta.url)));
  }
  const apiSource = await readFile(resolve(apiRoot, mapping.apiFile), "utf8");
  if (!apiSource.trim())
    throw new Error(`API route source is empty: ${mapping.apiFile}`);
  for (const fragment of mapping.routeFragments) {
    const escapedRoute = fragment.route.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const routePattern = new RegExp(
      `\\b(?:[A-Za-z0-9_]+Router|router)\\.${fragment.method}\\(\\s*["']${escapedRoute}["']`,
    );
    if (!routePattern.test(apiSource))
      throw new Error(
        `Missing ${fragment.method.toUpperCase()} ${fragment.route} in ${mapping.apiFile}`,
      );
  }
}

const financeRoute = await readFile(
  resolve(apiRoot, "src/routes/admin/finance.ts"),
  "utf8",
);
const financeSchema = await readFile(
  resolve(apiRoot, "src/lib/admin/schemas.ts"),
  "utf8",
);
const financeService = await readFile(
  resolve(apiRoot, "src/services/admin/finance-service.ts"),
  "utf8",
);
const optionalPagination = financeSchema.match(
  /export const optionalPageQuerySchema = z\.strictObject\(\{([\s\S]*?)\}\)/,
)?.[1];
if (
  !/const query = optionalPageQuerySchema\s*\.extend/.test(financeRoute) ||
  !optionalPagination ||
  !/page:[^\n]+\.optional\(\)/.test(optionalPagination) ||
  !/pageSize:[^\n]+\.optional\(\)/.test(optionalPagination) ||
  optionalPagination.includes(".default(")
) {
  throw new Error("Finance must leave omitted pagination fields undefined.");
}
if (
  !/requestedPage !== undefined \|\| requestedPageSize !== undefined/.test(
    financeService,
  ) ||
  !/data:\s*\{[\s\S]*?transactions: transactions\.map\(transactionView\)/.test(
    financeService,
  ) ||
  !/pagination:\s*\{[\s\S]*?pageSize:[\s\S]*?total,[\s\S]*?totalPages:/.test(
    financeService,
  )
) {
  throw new Error(
    "Finance legacy and paginated responses must include transactions and stable pagination metadata.",
  );
}

process.stdout.write(
  `Validated ${Object.keys(mappings).length} UI/API endpoint mappings.\n`,
);
