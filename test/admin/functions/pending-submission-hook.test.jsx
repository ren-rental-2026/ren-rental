import React from "react";
import { act, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import usePendingSubmission, {
  purgeLegacySubmissions,
} from "../../../src/pages/admin/shared/use-pending-submission.js";
import { AdminContentContext } from "../../../src/pages/admin/shared/admin-content-context.js";
import { apiRequest } from "../../../src/services/api-client.js";
vi.mock("../../../src/services/api-client.js", () => ({ apiRequest: vi.fn() }));
vi.mock("../../../src/services/admin/records-mode.js", () => ({
  isLocalMockAdminRecords: vi.fn(() => false),
}));
const wrapper = ({ children }) =>
  React.createElement(
    AdminContentContext.Provider,
    { value: { contextPreferences: { staffId: "staff-1" } } },
    children,
  );
const key = "ren-rental-recovery:staff-1:invoice-payment";
beforeEach(() => {
  sessionStorage.clear();
  vi.useFakeTimers();
});
afterEach(() => {
  vi.clearAllTimers();
  vi.useRealTimers();
  vi.restoreAllMocks();
});
it("checks unconfirmed, failed and completed payment recovery", async () => {
  const hook = renderHook(() => usePendingSubmission("invoice-payment"), {
    wrapper,
  });
  await act(async () => {
    await expect(
      hook.result.current.run(
        { requestId: "r1", invoiceId: "i1" },
        async () => {
          throw new TypeError("lost");
        },
      ),
    ).rejects.toThrow("lost");
  });
  expect(hook.result.current.hasPayload).toBe(true);
  expect(JSON.parse(sessionStorage.getItem(key))).toMatchObject({
    requestId: "r1",
    invoiceId: "i1",
  });
  apiRequest
    .mockResolvedValueOnce({ data: { status: "PENDING" } })
    .mockRejectedValueOnce(Error("offline"))
    .mockResolvedValueOnce({ data: { status: "COMPLETED" } });
  await act(async () => {
    await hook.result.current.check();
  });
  expect(hook.result.current.status).toMatch(/unconfirmed/);
  await act(async () => {
    await hook.result.current.check();
  });
  expect(hook.result.current.status).toMatch(/Could not check/);
  await act(async () => {
    await hook.result.current.check();
  });
  expect(hook.result.current.pending).toBeNull();
  expect(hook.result.current.status).toMatch(/completed/);
});
it("recovers metadata after expiry and clears only after review", async () => {
  const hook = renderHook(() => usePendingSubmission("invoice-payment"), {
    wrapper,
  });
  await act(async () => {
    await expect(
      hook.result.current.run({ form: { requestId: "r2" } }, async () => {
        throw Error("lost");
      }),
    ).rejects.toThrow();
  });
  act(() => vi.advanceTimersByTime(86400001));
  expect(hook.result.current.hasPayload).toBe(false);
  await expect(
    hook.result.current.run({ requestId: "new" }, vi.fn()),
  ).rejects.toThrow(/Check the original/);
  vi.spyOn(window, "confirm").mockReturnValue(false);
  act(() => hook.result.current.clearAfterReview());
  expect(hook.result.current.pending).toBeTruthy();
  window.confirm.mockReturnValue(true);
  act(() => hook.result.current.clearAfterReview());
  expect(hook.result.current.pending).toBeNull();
});
it("purges legacy data and handles unowned requests", async () => {
  sessionStorage.setItem(
    "ren-rental-pending:reservation",
    JSON.stringify({ form: { requestId: "old", name: "private" } }),
  );
  sessionStorage.setItem(
    key,
    JSON.stringify({ requestId: "expired", expiresAt: 0 }),
  );
  purgeLegacySubmissions();
  expect(sessionStorage.getItem("ren-rental-pending:reservation")).toBeNull();
  expect(
    sessionStorage.getItem("ren-rental-unowned:reservation"),
  ).not.toContain("private");
  const hook = renderHook(() => usePendingSubmission("reservation"), {
    wrapper,
  });
  await act(async () => {
    await hook.result.current.check();
  });
  expect(hook.result.current.status).toMatch(/cannot be matched/);
  vi.spyOn(window, "confirm").mockReturnValue(true);
  act(() => hook.result.current.clearAfterReview());
});

it("handles unavailable storage, empty checks and legacy invoice metadata", async () => {
  sessionStorage.setItem(
    "ren-rental-pending:invoice-payment",
    JSON.stringify({ requestId: "old", invoiceId: "i2" }),
  );
  sessionStorage.setItem("ren-rental-pending:empty", "{}");
  sessionStorage.setItem(
    "ren-rental-recovery:expired",
    JSON.stringify({ expiresAt: 0 }),
  );
  purgeLegacySubmissions();
  expect(
    JSON.parse(sessionStorage.getItem("ren-rental-unowned:invoice-payment"))
      .invoiceId,
  ).toBe("i2");
  const hook = renderHook(() => usePendingSubmission("other"), { wrapper });
  await act(async () => {
    await hook.result.current.check();
  });
  const get = vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => {
    throw Error("blocked");
  });
  const blocked = renderHook(() => usePendingSubmission("blocked"), {
    wrapper,
  });
  expect(blocked.result.current.pending).toBeNull();
  get.mockRestore();
  const remove = vi
    .spyOn(Storage.prototype, "removeItem")
    .mockImplementation(() => {
      throw Error("blocked");
    });
  vi.spyOn(window, "confirm").mockReturnValue(true);
  act(() => hook.result.current.clearAfterReview());
  remove.mockRestore();
  const keys = vi.spyOn(Object, "keys").mockImplementationOnce(() => {
    throw Error("blocked");
  });
  expect(() => purgeLegacySubmissions()).not.toThrow();
  keys.mockRestore();
});

it("guards concurrent submissions and releases definitive failures", async () => {
  const hook = renderHook(() => usePendingSubmission("reservation"), {
    wrapper,
  });
  let finish;
  const promise = new Promise((resolve) => {
    finish = resolve;
  });
  let running;
  act(() => {
    running = hook.result.current.run({ requestId: "r3" }, () => promise);
  });
  await expect(hook.result.current.run({}, vi.fn())).rejects.toThrow(
    /already in progress/,
  );
  act(() => hook.result.current.clearAfterReview());
  await act(async () => {
    finish("ok");
    await running;
  });
  await act(async () => {
    await expect(
      hook.result.current.run({ requestId: "r4" }, async () => {
        throw Object.assign(Error("bad"), { status: 400 });
      }),
    ).rejects.toThrow("bad");
  });
  expect(hook.result.current.pending).toBeNull();
  await act(async () => {
    await expect(
      hook.result.current.run({ requestId: "r5" }, async () => {
        throw Object.assign(Error("conflict"), {
          status: 409,
          code: "IDEMPOTENCY_CONFLICT",
        });
      }),
    ).rejects.toThrow();
  });
  act(() => hook.result.current.clearAfterReview());
  vi.spyOn(window, "confirm").mockReturnValue(true);
  act(() => hook.result.current.clearAfterReview());
});

it("requires a staff session", async () => {
  const noStaff = ({ children }) =>
    React.createElement(
      AdminContentContext.Provider,
      { value: { contextPreferences: {} } },
      children,
    );
  const hook = renderHook(() => usePendingSubmission("reservation"), {
    wrapper: noStaff,
  });
  await expect(hook.result.current.run({}, vi.fn())).rejects.toThrow(
    /admin session/,
  );
});

it("checks submissions without invoice references and handles local recovery", async () => {
  sessionStorage.setItem(
    "ren-rental-recovery:staff-1:reservation",
    JSON.stringify({ requestId: "r6" }),
  );
  const hook = renderHook(() => usePendingSubmission("reservation"), {
    wrapper,
  });
  apiRequest.mockResolvedValueOnce({ data: { status: "COMPLETED" } });
  await act(async () => {
    await hook.result.current.check();
  });
  const { isLocalMockAdminRecords } =
    await import("../../../src/services/admin/records-mode.js");
  isLocalMockAdminRecords.mockReturnValue(true);
  const noStaff = ({ children }) =>
    React.createElement(
      AdminContentContext.Provider,
      { value: { contextPreferences: {} } },
      children,
    );
  const local = renderHook(() => usePendingSubmission("local"), {
    wrapper: noStaff,
  });
  await act(async () => {
    await expect(
      local.result.current.run({ requestId: "local" }, async () => "ok"),
    ).resolves.toMatchObject({ result: "ok" });
  });
  isLocalMockAdminRecords.mockReturnValue(false);
});

it("handles an expiry callback after recovery has cleared", async () => {
  const timer = vi.spyOn(globalThis, "setTimeout");
  const hook = renderHook(() => usePendingSubmission("reservation"), {
    wrapper,
  });
  await act(async () => {
    await hook.result.current.run({ requestId: "r7" }, async () => "ok");
  });
  const expiry = timer.mock.calls.find(([, delay]) => delay === 86400000)?.[0];
  expect(expiry).toBeTypeOf("function");
  act(() => expiry());
});

it("keeps future recovery metadata and refuses expired saved submissions", async () => {
  sessionStorage.setItem(
    "ren-rental-recovery:staff-1:reservation",
    JSON.stringify({ requestId: "r8", expiresAt: Date.now() + 5000 }),
  );
  purgeLegacySubmissions();
  const hook = renderHook(() => usePendingSubmission("reservation"), {
    wrapper,
  });
  await expect(hook.result.current.run({}, vi.fn())).rejects.toThrow(
    /Check the original/,
  );
  vi.spyOn(window, "confirm").mockReturnValue(true);
  act(() => hook.result.current.clearAfterReview());
  await act(async () => {
    await expect(
      hook.result.current.run({ requestId: "r9" }, async () => {
        throw Error("lost");
      }),
    ).rejects.toThrow();
  });
  sessionStorage.setItem(
    "ren-rental-recovery:staff-1:reservation",
    JSON.stringify({ requestId: "r9", expiresAt: 0 }),
  );
  await expect(hook.result.current.run({}, vi.fn())).rejects.toThrow(
    /Check the original/,
  );
  act(() => hook.result.current.clearAfterReview());
});
