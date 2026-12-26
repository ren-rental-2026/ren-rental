/*
 * @author Sathis Kumar Chandran <sathiskumarc0304@gmail.com>
 * GitHub: sathiskumar-c
 */
import { useRef, useState } from "react";
import { useAdminContent } from "./admin-content-context.js";
import { apiRequest } from "../../../services/api-client.js";
import { PAGES_FUNCTION_ENDPOINTS } from "../../../../config/api-endpoints.js";
import { isLocalMockAdminRecords } from "../../../services/admin/records-mode.js";
import { isDefinitiveSubmissionError } from "../../../services/admin/idempotent-request.js";

const MAX_AGE_MS = 24 * 60 * 60 * 1000;
const memory = new Map();
const expiryTimers = new Map();

function forgetPayload(key) {
  memory.delete(key);
  clearTimeout(expiryTimers.get(key));
  expiryTimers.delete(key);
}
const inFlight = new Set();

function readPending(key) {
  try {
    return JSON.parse(sessionStorage.getItem(key)) || null;
  } catch {
    return null;
  }
}

export function purgeLegacySubmissions() {
  try {
    const keys = Object.keys(sessionStorage).filter((key) =>
      key.startsWith("ren-rental-pending:"),
    );
    for (const key of keys) {
      const old = readPending(key);
      const requestId = old?.requestId ?? old?.form?.requestId;
      sessionStorage.removeItem(key);
      if (requestId)
        sessionStorage.setItem(
          "ren-rental-unowned:" + key.slice("ren-rental-pending:".length),
          JSON.stringify({
            requestId,
            ...(old.invoiceId && { invoiceId: old.invoiceId }),
            expiresAt: Date.now(),
            unowned: true,
          }),
        );
    }
    for (const key of Object.keys(sessionStorage).filter((key) =>
      key.startsWith("ren-rental-recovery:"),
    )) {
      const item = readPending(key);
      if (item && item.expiresAt <= Date.now()) {
        // Keep the key for status-only recovery, without retaining an editable payload.
        memory.delete(key);
      }
    }
  } catch {
    // A blocked storage area cannot be used for recovery.
  }
}

export default function usePendingSubmission(scope) {
  const staffId = useAdminContent().contextPreferences?.staffId;
  const localMock = isLocalMockAdminRecords();
  const key = `ren-rental-recovery:${staffId ?? "local"}:${scope}`;
  const legacyKey = "ren-rental-unowned:" + scope;
  const [pending, setPending] = useState(() =>
    staffId || localMock ? (readPending(key) ?? readPending(legacyKey)) : null,
  );
  const [status, setStatus] = useState("");
  const [checking, setChecking] = useState(false);
  const hasPayload = Boolean(pending && memory.has(key));
  const clear = () => {
    try {
      sessionStorage.removeItem(key);
      sessionStorage.removeItem(legacyKey);
    } catch {
      // A completed write must remain successful even if storage changes mid-request.
    }
    forgetPayload(key);
    setPending(null);
  };
  const busy = useRef(false);

  async function check() {
    if (!pending || checking) return;
    if (!staffId || pending.unowned) {
      setStatus(
        "Review the records to confirm the original result. This request cannot be matched to a signed-in staff member.",
      );
      return;
    }
    setChecking(true);
    try {
      const query = pending.invoiceId
        ? "?" + new URLSearchParams({ invoiceId: pending.invoiceId })
        : "";
      const response = await apiRequest(
        `${PAGES_FUNCTION_ENDPOINTS.adminRecovery}/${encodeURIComponent(scope)}/${encodeURIComponent(pending.requestId)}${query}`,
        { expectedStatus: 200, signal: AbortSignal.timeout(8000) },
      );
      if (response?.data?.status === "COMPLETED") {
        clear();
        setStatus(
          "The original submission completed. Refresh the records to see the result.",
        );
      } else {
        setStatus(
          "The outcome is unconfirmed. Check the records before starting another submission.",
        );
      }
    } catch {
      setStatus(
        "Could not check this submission. Try again before creating another record.",
      );
    } finally {
      setChecking(false);
    }
  }

  async function run(submission, submit) {
    if (busy.current || inFlight.has(key))
      throw new Error("A submission is already in progress.");
    if (!staffId && !localMock)
      throw new Error("Refresh the admin session before submitting.");
    const saved = readPending(key) ?? readPending(legacyKey);
    const original = saved ? memory.get(key) : submission;
    if (!original || (saved && saved.expiresAt <= Date.now())) {
      setPending(saved);
      throw new Error(
        "Check the original submission before creating another record.",
      );
    }
    const requestId = original.requestId ?? original.form?.requestId;
    const metadata = saved ?? {
      requestId,
      expiresAt: Date.now() + MAX_AGE_MS,
      ...(scope === "invoice-payment" && { invoiceId: original.invoiceId }),
    };
    busy.current = true;
    inFlight.add(key);
    try {
      try {
        sessionStorage.setItem(key, JSON.stringify(metadata));
      } catch {
        throw Object.assign(
          new Error(
            "Storage unavailable. Enable browser session storage and try again. This submission was not sent.",
          ),
          { code: "SUBMISSION_STORAGE_UNAVAILABLE" },
        );
      }
      forgetPayload(key);
      memory.set(key, original);
      expiryTimers.set(
        key,
        setTimeout(
          () => {
            forgetPayload(key);
            setPending((value) => (value ? { ...value } : null));
          },
          Math.max(0, metadata.expiresAt - Date.now()),
        ),
      );
      setPending(metadata);
      const result = await submit(original);
      clear();
      return { result, submission: original };
    } catch (error) {
      if (
        isDefinitiveSubmissionError(error) &&
        error.code !== "IDEMPOTENCY_CONFLICT"
      )
        clear();
      throw error;
    } finally {
      busy.current = false;
      inFlight.delete(key);
    }
  }

  function clearAfterReview() {
    if (inFlight.has(key) || checking) return;
    if (
      !window.confirm(
        "Have you checked that the original submission did not create or change a record?",
      )
    )
      return;
    clear();
    setStatus("Recovery notice cleared after your review.");
  }

  return {
    pending,
    run,
    busy,
    hasPayload,
    original: hasPayload ? memory.get(key) : null,
    check,
    checking,
    status,
    clearAfterReview,
  };
}
