/*
 * @author Sathis Kumar Chandran <sathiskumarc0304@gmail.com>
 * GitHub: sathiskumar-c
 */
import { useRef, useState } from "react";
import { isDefinitiveSubmissionError } from "../../../services/admin/idempotent-request.js";

function readPending(key) {
  try {
    return JSON.parse(sessionStorage.getItem(key)) || null;
  } catch {
    return null;
  }
}

function clearPending(key, original) {
  if (JSON.stringify(readPending(key)) === JSON.stringify(original))
    sessionStorage.removeItem(key);
}

/** Persist only a submitted operation, in this browser tab, until its outcome is known. */
export default function usePendingSubmission(scope) {
  const key = "ren-rental-pending:" + scope;
  const [pending, setPending] = useState(() => readPending(key));
  const current = useRef(pending);
  const busy = useRef(false);

  async function run(submission, submit) {
    if (busy.current) return;
    // A re-mounted screen may have been opened while the original request was in flight.
    const original = readPending(key) || current.current || submission;
    busy.current = true;
    try {
      // Do not send a request if we cannot save its recovery data.
      sessionStorage.setItem(key, JSON.stringify(original));
      current.current = original;
      setPending(original);
      const result = await submit(original);
      // Leave another mounted screen's newer request intact.
      clearPending(key, original);
      current.current = null;
      setPending(null);
      return { result, submission: original };
    } catch (error) {
      if (isDefinitiveSubmissionError(error)) {
        clearPending(key, original);
        current.current = null;
        setPending(null);
      }
      throw error;
    } finally {
      busy.current = false;
    }
  }

  return { pending, run, busy };
}
