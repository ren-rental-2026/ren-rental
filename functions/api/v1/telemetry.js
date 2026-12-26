import { readBoundedBody } from "../../_shared/read-bounded-body.js";

const resources = new Set([
  "context",
  "dashboard",
  "activity",
  "forms",
  "content",
  "public",
  "customers",
  "vehicles",
  "reservations",
  "invoices",
  "finance",
  "pending-money",
  "settings",
  "inquiries",
  "drafts",
]);

const buckets = new Map();
let windowStarted = 0;
let eventCount = 0;

function allowEvent(request) {
  const now = Date.now();
  if (now - windowStarted >= 60_000) {
    buckets.clear();
    windowStarted = now;
    eventCount = 0;
  }
  const ip = request.headers.get("CF-Connecting-IP") ?? "unknown";
  const count = buckets.get(ip) ?? 0;
  if (count >= 15 || eventCount >= 300) return false;
  buckets.set(ip, count + 1);
  eventCount++;
  return true;
}

export async function onRequestPost({ request, env = {} }) {
  const origin = new URL(request.url).origin;
  if (
    request.headers.get("Origin") !== origin ||
    request.headers.get("Sec-Fetch-Site") === "cross-site"
  )
    return new Response(null, { status: 403 });
  if (!request.headers.get("Content-Type")?.startsWith("application/json"))
    return new Response(null, { status: 415 });
  try {
    const limiter = env.UI_TELEMETRY_RATE_LIMITER;
    if (
      !allowEvent(request) ||
      (limiter &&
        !(
          await limiter.limit({
            key: request.headers.get("CF-Connecting-IP") ?? "unknown",
          })
        ).success)
    )
      return new Response(null, {
        status: 429,
        headers: { "Retry-After": "60", "Cache-Control": "no-store" },
      });
    const body = await readBoundedBody(request, 1024);
    if (!body) return new Response(null, { status: 413 });
    const { resource, status, code, requestId, errorName } = JSON.parse(
      new TextDecoder().decode(body),
    );
    console.warn({
      event: "ren_rental_ui_error",
      resource: resources.has(resource) ? resource : "other",
      status:
        Number.isInteger(status) && status >= 100 && status <= 599
          ? status
          : undefined,
      code:
        typeof code === "string" && /^[A-Z_]{1,64}$/.test(code)
          ? code
          : undefined,
      requestId:
        typeof requestId === "string" &&
        /^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/i.test(requestId)
          ? requestId
          : undefined,
      errorName: ["TypeError", "TimeoutError", "SyntaxError"].includes(
        errorName,
      )
        ? errorName
        : undefined,
    });
  } catch {
    return new Response(null, { status: 400 });
  }
  return new Response(null, {
    status: 204,
    headers: { "Cache-Control": "no-store" },
  });
}
