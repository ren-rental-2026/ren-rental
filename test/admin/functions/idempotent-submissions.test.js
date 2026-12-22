/*
 * @author Sathis Kumar Chandran <sathiskumarc0304@gmail.com>
 * GitHub: sathiskumar-c
 */
import { act, renderHook } from "@testing-library/react";
import { beforeEach, expect, it, vi } from "vitest";
import usePendingSubmission from "../../../src/pages/admin/shared/use-pending-submission.js";
import {
  isDefinitiveSubmissionError,
  isRetryableSubmissionError,
  submitIdempotentRequest,
} from "../../../src/services/admin/idempotent-request.js";
const { apiRequest } = vi.hoisted(() => ({ apiRequest: vi.fn() }));
vi.mock("../../../src/services/api-client.js", () => ({ apiRequest }));

const original = { requestId: "stable-id", amount: 200 };
beforeEach(() => {
  sessionStorage.clear();
  apiRequest.mockReset();
});

it.each([
  "reservation",
  "invoice",
  "invoice-payment",
  "finance-transaction",
  "pending-money-create",
  "vehicle-create",
])("recovers the original %s submission after remount", async (scope) => {
  const first = renderHook(() => usePendingSubmission(scope));
  const failed = vi.fn().mockRejectedValue(new TypeError("Connection lost"));
  await act(async () => {
    await expect(first.result.current.run(original, failed)).rejects.toThrow(
      "Connection lost",
    );
  });
  expect(first.result.current.pending).toEqual(original);
  first.unmount();
  const second = renderHook(() => usePendingSubmission(scope));
  expect(second.result.current.pending).toEqual(original);
  const submit = vi.fn().mockResolvedValue({ id: "existing-record" });
  await act(async () => {
    expect(
      await second.result.current.run(
        { requestId: "new", amount: 500 },
        submit,
      ),
    ).toEqual({ result: { id: "existing-record" }, submission: original });
  });
  expect(submit).toHaveBeenCalledWith(original);
  expect(second.result.current.pending).toBeNull();
  expect(sessionStorage.getItem("ren-rental-pending:" + scope)).toBeNull();
});

it("guards concurrent calls and clears definitive rejections", async () => {
  const hook = renderHook(() => usePendingSubmission("reservation"));
  let resolve;
  const submit = vi.fn(
    () =>
      new Promise((done) => {
        resolve = done;
      }),
  );
  await act(async () => {
    const pending = hook.result.current.run(original, submit);
    expect(await hook.result.current.run(original, submit)).toBeUndefined();
    resolve({ id: "one" });
    await pending;
  });
  expect(submit).toHaveBeenCalledOnce();
  await act(async () => {
    await expect(
      hook.result.current.run(
        original,
        vi.fn().mockRejectedValue({ status: 400 }),
      ),
    ).rejects.toEqual({ status: 400 });
  });
  expect(hook.result.current.pending).toBeNull();
});

it("handles unreadable pending storage and avoids writing if persistence fails", async () => {
  sessionStorage.setItem("ren-rental-pending:reservation", "invalid");
  const hook = renderHook(() => usePendingSubmission("reservation"));
  expect(hook.result.current.pending).toBeNull();
  const spy = vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
    throw new Error("Storage unavailable");
  });
  const submit = vi.fn();
  try {
    await act(async () => {
      await expect(hook.result.current.run(original, submit)).rejects.toThrow(
        "Storage unavailable",
      );
    });
    expect(submit).not.toHaveBeenCalled();
  } finally {
    spy.mockRestore();
  }
});

it("keeps a newer pending operation from another mounted screen", async () => {
  const hook = renderHook(() => usePendingSubmission("reservation"));
  await act(async () => {
    await hook.result.current.run(original, async () => {
      sessionStorage.setItem(
        "ren-rental-pending:reservation",
        JSON.stringify({ requestId: "newer" }),
      );
      return {};
    });
  });
  expect(sessionStorage.getItem("ren-rental-pending:reservation")).toContain(
    "newer",
  );
});

it("reuses the exact original request after a network failure and stops after one retry", async () => {
  const options = {
    method: "POST",
    body: JSON.stringify(original),
    headers: { "Idempotency-Key": original.requestId },
  };
  apiRequest
    .mockRejectedValueOnce(new TypeError("Offline"))
    .mockResolvedValueOnce({ data: { id: "one" } });
  expect(await submitIdempotentRequest("/test", options)).toEqual({
    data: { id: "one" },
  });
  expect(apiRequest).toHaveBeenCalledTimes(2);
  for (const call of apiRequest.mock.calls)
    expect(call[1]).toMatchObject(options);
  apiRequest.mockReset().mockRejectedValue({ status: 503 });
  await expect(submitIdempotentRequest("/test", options)).rejects.toEqual({
    status: 503,
  });
  expect(apiRequest).toHaveBeenCalledTimes(2);
  apiRequest.mockReset().mockRejectedValue({ status: 400 });
  await expect(submitIdempotentRequest("/test", options)).rejects.toEqual({
    status: 400,
  });
  expect(apiRequest).toHaveBeenCalledOnce();
});

it("classifies transient and definitive errors separately", () => {
  expect(isRetryableSubmissionError({ name: "TimeoutError" })).toBe(true);
  expect(isRetryableSubmissionError({ code: "CONCURRENT_WRITE" })).toBe(true);
  expect(isRetryableSubmissionError(null)).toBe(false);
  expect(
    isDefinitiveSubmissionError({ status: 409, code: "IDEMPOTENCY_CONFLICT" }),
  ).toBe(true);
  expect(
    isDefinitiveSubmissionError({ status: 409, code: "CONCURRENT_WRITE" }),
  ).toBe(false);
  expect(isDefinitiveSubmissionError(null)).toBe(false);
});
