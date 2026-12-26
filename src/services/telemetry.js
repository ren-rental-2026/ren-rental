/*
 * @author Sathis Kumar Chandran <sathiskumarc0304@gmail.com>
 * GitHub: sathiskumar-c
 */
export function reportUiError({ path, status, code, requestId, errorName }) {
  if (typeof window === "undefined") return;
  window.dispatchEvent(
    new CustomEvent("ren-rental-ui-error", {
      detail: {
        path,
        status,
        code,
        requestId,
        errorName,
      },
    }),
  );
}
