import { expect, it, vi } from "vitest";
import { getAdminVehicles } from "../../../src/services/admin/records.js";
it("loads vehicle collections without a record mapper", async () => {
  vi.stubGlobal(
    "fetch",
    vi
      .fn()
      .mockResolvedValue(
        Response.json({ data: [{ id: "v1" }], pagination: { totalPages: 1 } }),
      ),
  );
  await expect(getAdminVehicles()).resolves.toEqual([{ id: "v1" }]);
  vi.unstubAllGlobals();
});
