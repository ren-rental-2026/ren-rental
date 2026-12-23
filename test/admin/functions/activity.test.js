/*
 * @author Sathis Kumar Chandran <sathiskumarc0304@gmail.com>
 * GitHub: sathiskumar-c
 */
import { afterEach, expect, it, vi } from "vitest";
import { listActivity } from "../../../src/services/admin/activity.js";
afterEach(() => vi.unstubAllGlobals());
it("requests activity with optional module, cursor and abort signal", async () => {
  const fetch = vi
    .fn()
    .mockImplementation(() =>
      Promise.resolve(Response.json({ data: [], nextCursor: null })),
    );
  vi.stubGlobal("fetch", fetch);
  const signal = new AbortController().signal;
  await expect(listActivity({ tab: "all", signal })).resolves.toEqual({
    data: [],
    nextCursor: null,
  });
  await listActivity({
    tab: "financial",
    module: "billing",
    cursor: "next",
    signal,
  });
  expect(fetch.mock.calls[0][0]).toContain("tab=all&limit=25");
  expect(fetch.mock.calls[1][0]).toContain(
    "tab=financial&limit=25&module=billing&cursor=next",
  );
  expect(fetch.mock.calls[1][1].signal).toBe(signal);
});
