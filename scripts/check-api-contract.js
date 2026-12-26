/*
 * @author Sathis Kumar Chandran <sathiskumarc0304@gmail.com>
 * GitHub: sathiskumar-c
 */
import process from "node:process";
import { access, readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import {
  DATA_ENDPOINTS,
  PAGES_FUNCTION_ENDPOINTS,
} from "../config/api-endpoints.js";

const mappings = {
  adminContext: {
    data: "adminContext",
    pagesFile: "functions/api/v1/admin/context.js",
    apiFile: "../../ren-rental-api/src/routes/admin/context.ts",
  },
  activity: {
    data: "activity",
    pagesFile: "functions/api/v1/admin/activity.js",
    apiFile: "../../ren-rental-api/src/routes/admin/activity.ts",
  },
  adminForms: {
    data: "adminForms",
    pagesFile: "functions/api/v1/admin/forms/[kind].js",
    apiFile: "../../ren-rental-api/src/routes/admin/forms.ts",
  },
  dashboard: {
    data: "dashboard",
    pagesFile: "functions/api/v1/admin/dashboard.js",
    apiFile: "../../ren-rental-api/src/routes/admin/dashboard.ts",
  },
  vehicles: {
    data: "vehicles",
    pagesFile: "functions/api/v1/admin/vehicles.js",
    apiFile: "../../ren-rental-api/src/routes/admin/vehicles.ts",
  },
  reservations: {
    data: "reservations",
    pagesFile: "functions/api/v1/admin/reservations.js",
    apiFile: "../../ren-rental-api/src/routes/admin/reservations.ts",
  },
  invoices: {
    data: "invoices",
    pagesFile: "functions/api/v1/admin/invoices.js",
    apiFile: "../../ren-rental-api/src/routes/admin/invoices.ts",
  },
  finance: {
    data: "finance",
    pagesFile: "functions/api/v1/admin/finance.js",
    apiFile: "../../ren-rental-api/src/routes/admin/finance.ts",
  },
  pendingMoney: {
    data: "pendingMoney",
    pagesFile: "functions/api/v1/admin/pending-money.js",
    apiFile: "../../ren-rental-api/src/routes/admin/pending-money.ts",
  },
  settings: {
    data: "settings",
    pagesFile: "functions/api/v1/admin/settings.js",
    apiFile: "../../ren-rental-api/src/routes/admin/settings.ts",
  },
  inquiries: {
    data: "inquiries",
    pagesFile: "functions/api/v1/inquiries/callback.js",
    apiFile: "../../ren-rental-api/src/routes/public/inquiries.ts",
  },
};

for (const [pagesKey, mapping] of Object.entries(mappings)) {
  if (!PAGES_FUNCTION_ENDPOINTS[pagesKey])
    throw new Error(`Missing Pages Function endpoint: ${pagesKey}`);
  if (!DATA_ENDPOINTS[mapping.data])
    throw new Error(`Missing API endpoint: ${mapping.data}`);
  await access(
    fileURLToPath(new URL(`../${mapping.pagesFile}`, import.meta.url)),
  );
  const apiSource = await readFile(
    fileURLToPath(new URL(mapping.apiFile, import.meta.url)),
    "utf8",
  );
  if (!apiSource.trim())
    throw new Error(`API route source is empty: ${mapping.apiFile}`);
}

process.stdout.write(
  `Validated ${Object.keys(mappings).length} UI/API endpoint mappings.\n`,
);
