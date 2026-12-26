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

export function startUiTelemetry() {
  if (!import.meta.env.PROD) return;
  let lastReportAt = 0;
  window.addEventListener("ren-rental-ui-error", ({ detail }) => {
    if (
      detail.errorName === "AbortError" ||
      (detail.status && detail.status < 500 && detail.status !== 429)
    )
      return;
    const now = Date.now();
    if (now - lastReportAt < 1000) return;
    lastReportAt = now;
    const segments = detail.path.split("?")[0].split("/").filter(Boolean);
    const resource = segments[0] === "admin" ? segments[1] : segments[0];
    const payload = {
      resource,
      status: detail.status,
      code: detail.code,
      requestId: detail.requestId,
      errorName: detail.errorName,
    };
    void fetch("/api/v1/telemetry", {
      method: "POST",
      credentials: "omit",
      keepalive: true,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    }).catch(() => {});
  });
}
