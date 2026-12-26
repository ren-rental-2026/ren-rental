import React from "react";
import { AdminContentContext } from "../../../src/pages/admin/shared/admin-content-context.js";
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

it("recovers the original submission after remount", async () => {
  const wrapper = ({ children }) =>
    React.createElement(
      AdminContentContext.Provider,
      { value: { contextPreferences: { staffId: "staff-1" } } },
      children,
    );
  const first = renderHook(() => usePendingSubmission("reservation"), {
    wrapper,
  });
  await act(async () => {
    await expect(
      first.result.current.run(
        original,
        vi.fn().mockRejectedValue(new TypeError("Connection lost")),
      ),
    ).rejects.toThrow("Connection lost");
  });
  expect(first.result.current.pending.requestId).toBe(original.requestId);
  first.unmount();
  const second = renderHook(() => usePendingSubmission("reservation"), {
    wrapper,
  });
  const submit = vi.fn().mockResolvedValue({ id: "existing-record" });
  await act(async () => {
    expect(
      await second.result.current.run({ requestId: "new" }, submit),
    ).toEqual({ result: { id: "existing-record" }, submission: original });
  });
  expect(submit).toHaveBeenCalledWith(original);
  expect(second.result.current.pending).toBeNull();
});

it("guards concurrent calls and clears definitive rejections", async () => {
  const wrapper = ({ children }) =>
    React.createElement(
      AdminContentContext.Provider,
      { value: { contextPreferences: { staffId: "staff-1" } } },
      children,
    );
  const hook = renderHook(() => usePendingSubmission("reservation"), {
    wrapper,
  });
  let resolve;
  await act(async () => {
    const pending = hook.result.current.run(
      original,
      () =>
        new Promise((done) => {
          resolve = done;
        }),
    );
    await expect(hook.result.current.run(original, vi.fn())).rejects.toThrow(
      "already in progress",
    );
    resolve({ id: "one" });
    await pending;
  });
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

it("requires a staff session and avoids sending if storage fails", async () => {
  const noSession = renderHook(() => usePendingSubmission("reservation"));
  await expect(noSession.result.current.run(original, vi.fn())).rejects.toThrow(
    "Refresh the admin session",
  );
  noSession.unmount();
  const wrapper = ({ children }) =>
    React.createElement(
      AdminContentContext.Provider,
      { value: { contextPreferences: { staffId: "staff-1" } } },
      children,
    );
  const hook = renderHook(() => usePendingSubmission("reservation"), {
    wrapper,
  });
  const spy = vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
    throw Error("Storage unavailable");
  });
  try {
    await expect(hook.result.current.run(original, vi.fn())).rejects.toThrow(
      "Storage unavailable",
    );
  } finally {
    spy.mockRestore();
  }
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

it("honors retry-after seconds and HTTP dates and refuses unsafe retries", async () => {
  const options = {
    method: "POST",
    body: "{}",
    headers: { "Idempotency-Key": "id" },
  };
  vi.useFakeTimers();
  try {
    for (const header of ["1", new Date(Date.now() + 2000).toUTCString()]) {
      apiRequest
        .mockReset()
        .mockRejectedValueOnce({ status: 429, retryAfter: header })
        .mockResolvedValueOnce("ok");
      const result = submitIdempotentRequest("/test", options);
      await vi.runAllTimersAsync();
      await expect(result).resolves.toBe("ok");
    }
    for (const error of [
      { status: 429 },
      { status: 429, retryAfter: "9999999" },
      { status: 429, retryAfter: "invalid" },
    ]) {
      apiRequest.mockReset().mockRejectedValue(error);
      await expect(submitIdempotentRequest("/test", options)).rejects.toEqual(
        error,
      );
      expect(apiRequest).toHaveBeenCalledOnce();
    }
  } finally {
    vi.useRealTimers();
  }
});
