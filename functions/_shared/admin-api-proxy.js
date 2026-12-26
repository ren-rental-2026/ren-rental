/*
 * @author Sathis Kumar Chandran <sathiskumarc0304@gmail.com>
 * GitHub: sathiskumar-c
 */
import {
  ADMIN_RECORDS_REQUEST_TIMEOUT_MS,
  API_BASE_PATH,
  DATA_ENDPOINTS,
} from "../../config/api-endpoints.js";
import { proxyError } from "./proxy-error.js";
import { readBoundedBody } from "./read-bounded-body.js";

const responseHeaders = {
  "Cache-Control": "no-store",
  "Content-Type": "application/json; charset=utf-8",
  "X-Content-Type-Options": "nosniff",
};

export function getAccessAssertion(request) {
  const headerAssertion = request.headers.get("Cf-Access-Jwt-Assertion");
  if (headerAssertion) {
    return headerAssertion.length <= 16384 ? headerAssertion : null;
  }

  const authorizationCookie = request.headers
    .get("Cookie")
    ?.split(";")
    .map((part) => part.trim())
    .find((part) => part.startsWith("CF_Authorization="));
  const cookieAssertion = authorizationCookie?.slice(
    "CF_Authorization=".length,
  );
  if (!cookieAssertion || cookieAssertion.length > 16384) return null;
  try {
    return decodeURIComponent(cookieAssertion);
  } catch {
    return null;
  }
}

export async function proxyAdminCollection({
  env,
  request,
  resource,
  method = "GET",
  suffix = "",
}) {
  const endpoint = Object.hasOwn(DATA_ENDPOINTS, resource)
    ? DATA_ENDPOINTS[resource]
    : undefined;
  const assertion = getAccessAssertion(request);

  if (!endpoint || !assertion) {
    return proxyError(
      endpoint ? 401 : 404,
      endpoint ? "AUTHENTICATION_REQUIRED" : "NOT_FOUND",
      endpoint ? "Cloudflare sign-in is required." : "Route was not found.",
      responseHeaders,
    );
  }

  try {
    const sourceUrl = new URL(request.url);
    const origin = request.headers.get("Origin");
    const write = !["GET", "HEAD", "OPTIONS"].includes(method);
    if (
      write &&
      ((origin && origin !== sourceUrl.origin) ||
        request.headers.get("Sec-Fetch-Site") === "cross-site")
    ) {
      return proxyError(
        403,
        "CROSS_SITE_REQUEST",
        "Cross-site writes are not allowed.",
        responseHeaders,
      );
    }
    const targetUrl = new URL(
      `${API_BASE_PATH}${endpoint}${suffix}`,
      sourceUrl,
    );
    if (targetUrl.pathname !== `${API_BASE_PATH}${endpoint}${suffix}`) {
      return proxyError(
        400,
        "INVALID_URL",
        "Request URL is invalid.",
        responseHeaders,
      );
    }
    targetUrl.search = sourceUrl.search;
    const headers = new Headers({
      Accept: "application/json",
      "Cf-Access-Jwt-Assertion": assertion,
    });
    const contentType = request.headers.get("Content-Type");
    const hasBody = method === "POST" || method === "PATCH";
    if (hasBody && contentType) headers.set("Content-Type", contentType);
    const idempotencyKey = request.headers.get("Idempotency-Key");
    if (idempotencyKey) headers.set("Idempotency-Key", idempotencyKey);
    const body = hasBody ? await readBoundedBody(request) : undefined;
    if (body === null) {
      return proxyError(
        413,
        "PAYLOAD_TOO_LARGE",
        "Request body is too large.",
        responseHeaders,
      );
    }
    const response = await env.CONTENT_API.fetch(
      new Request(targetUrl, {
        method,
        headers,
        body,
        redirect: "manual",
        signal: AbortSignal.timeout(ADMIN_RECORDS_REQUEST_TIMEOUT_MS),
      }),
    );

    const responseHeadersWithRetry = new Headers(responseHeaders);
    const retryAfter = response.headers.get("Retry-After");
    const requestId = response.headers.get("X-Request-Id");
    if (retryAfter) responseHeadersWithRetry.set("Retry-After", retryAfter);
    if (requestId) responseHeadersWithRetry.set("X-Request-Id", requestId);
    return new Response(response.body, {
      status: response.status,
      headers: responseHeadersWithRetry,
    });
  } catch {
    return proxyError(
      502,
      "UPSTREAM_UNAVAILABLE",
      "Admin records are temporarily unavailable.",
      responseHeaders,
    );
  }
}
