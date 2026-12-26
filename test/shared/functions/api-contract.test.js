import process from "node:process";
import { afterEach, expect, it, vi } from "vitest";

const fs = vi.hoisted(() => ({ access: vi.fn(), readFile: vi.fn() }));
vi.mock("node:fs/promises", () => fs);
vi.mock("node:url", async (original) => {
  const actual = await original();
  return {
    ...actual,
    fileURLToPath: (url) =>
      url.protocol === "file:" ? actual.fileURLToPath(url) : url.pathname,
  };
});

const routes = [
  'router.get("/summary"',
  'router.get("/:key"',
  'router.get("/"',
  'router.get("/years"',
  'router.post("/"',
  'router.get("/:id"',
  'router.get("/:scope/:key"',
  'router.get("/reservation-options"',
  'router.get("/reservation-options/:id"',
  'router.get("/:kind"',
  'router.post("/transactions"',
  'router.patch("/"',
  'router.post("/callback"',
].join("\n");
const financeSchema = `export const optionalPageQuerySchema = z.strictObject({
page: queryInteger().optional(),
pageSize: queryInteger().optional(),
})`;
const financeService = `requestedPage !== undefined || requestedPageSize !== undefined
data: { transactions: transactions.map(transactionView) }
pagination: { pageSize: pageSize, total, totalPages: 1 }`;

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllEnvs();
});

it("validates the UI and API endpoint contract and rejects missing sources", async () => {
  vi.stubEnv("REN_RENTAL_API_ROOT", "F:/Ren/ren-rental-api");
  const output = vi
    .spyOn(process.stdout, "write")
    .mockImplementation(() => true);
  fs.access.mockResolvedValue(undefined);
  fs.readFile.mockImplementation(async (path) => {
    const name = String(path).replaceAll("\\", "/");
    if (name.endsWith("routes/admin/finance.ts"))
      return routes + "\nconst query = optionalPageQuerySchema.extend";
    if (name.endsWith("lib/admin/schemas.ts")) return financeSchema;
    if (name.endsWith("services/admin/finance-service.ts"))
      return financeService;
    return routes;
  });
  vi.resetModules();
  await import("../../../scripts/check-api-contract.js");
  expect(output).toHaveBeenCalled();
  fs.readFile.mockResolvedValue("");
  vi.resetModules();
  await expect(
    import("../../../scripts/check-api-contract.js"),
  ).rejects.toThrow("empty");
  fs.readFile.mockResolvedValue('router.get("/missing"');
  vi.resetModules();
  await expect(
    import("../../../scripts/check-api-contract.js"),
  ).rejects.toThrow("Missing GET");
});

it("rejects invalid pagination and legacy finance response contracts", async () => {
  vi.stubEnv("REN_RENTAL_API_ROOT", "F:/Ren/ren-rental-api");
  vi.spyOn(process.stdout, "write").mockImplementation(() => true);
  let invalid = "schema";
  fs.access.mockResolvedValue(undefined);
  fs.readFile.mockImplementation(async (path) => {
    const name = String(path).replaceAll("\\", "/");
    if (name.endsWith("routes/admin/finance.ts"))
      return routes + "\nconst query = optionalPageQuerySchema.extend";
    if (name.endsWith("lib/admin/schemas.ts"))
      return invalid === "schema" ? "invalid" : financeSchema;
    if (name.endsWith("services/admin/finance-service.ts"))
      return invalid === "service" ? "invalid" : financeService;
    return routes;
  });
  vi.resetModules();
  await expect(
    import("../../../scripts/check-api-contract.js"),
  ).rejects.toThrow("pagination fields");
  invalid = "service";
  vi.resetModules();
  await expect(
    import("../../../scripts/check-api-contract.js"),
  ).rejects.toThrow("stable pagination");
});

it("reports inaccessible Pages files", async () => {
  vi.stubEnv("REN_RENTAL_API_ROOT", "F:/Ren/ren-rental-api");
  fs.access.mockRejectedValueOnce(Error("missing file"));
  vi.resetModules();
  await expect(
    import("../../../scripts/check-api-contract.js"),
  ).rejects.toThrow("missing file");
});

it("reports missing endpoint definitions", async () => {
  vi.stubEnv("REN_RENTAL_API_ROOT", "F:/Ren/ren-rental-api");
  const actual = await vi.importActual("../../../config/api-endpoints.js");
  try {
    vi.doMock("../../../config/api-endpoints.js", () => ({
      ...actual,
      PAGES_FUNCTION_ENDPOINTS: {},
    }));
    vi.resetModules();
    await expect(
      import("../../../scripts/check-api-contract.js"),
    ).rejects.toThrow("Missing Pages Function");
    vi.doMock("../../../config/api-endpoints.js", () => ({
      ...actual,
      DATA_ENDPOINTS: {},
    }));
    vi.resetModules();
    await expect(
      import("../../../scripts/check-api-contract.js"),
    ).rejects.toThrow("Missing API endpoint");
  } finally {
    vi.doUnmock("../../../config/api-endpoints.js");
    vi.resetModules();
  }
});

it("resolves the sibling API repository when no override is configured", async () => {
  vi.stubEnv("REN_RENTAL_API_ROOT", undefined);
  vi.spyOn(process.stdout, "write").mockImplementation(() => true);
  fs.access.mockResolvedValue(undefined);
  fs.readFile.mockImplementation(async (path) => {
    const name = String(path).split(String.fromCharCode(92)).join("/");
    if (name.endsWith("routes/admin/finance.ts"))
      return (
        routes +
        String.fromCharCode(10) +
        "const query = optionalPageQuerySchema.extend"
      );
    if (name.endsWith("lib/admin/schemas.ts")) return financeSchema;
    if (name.endsWith("services/admin/finance-service.ts"))
      return financeService;
    return routes;
  });
  vi.resetModules();
  await import("../../../scripts/check-api-contract.js");
});
