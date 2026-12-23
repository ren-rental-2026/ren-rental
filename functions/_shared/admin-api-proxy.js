/*
 * @author Sathis Kumar Chandran <sathiskumarc0304@gmail.com>
 * GitHub: sathiskumar-c
 */
import {
  ADMIN_RECORDS_REQUEST_TIMEOUT_MS,
  API_BASE_PATH,
  DATA_ENDPOINTS,
} from "../../config/api-endpoints.js";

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

const MAX_BODY_BYTES = 64 * 1024;

async function readBoundedBody(request) {
  if (Number(request.headers.get("Content-Length")) > MAX_BODY_BYTES)
    return null;
  const reader = request.body?.getReader();
  if (!reader) return new Uint8Array();
  const chunks = [];
  let size = 0;
  try {
    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > MAX_BODY_BYTES) {
        await reader.cancel();
        return null;
      }
      chunks.push(value);
    }
  } finally {
    reader.releaseLock();
  }
  const result = new Uint8Array(size);
  let offset = 0;
  for (const chunk of chunks) {
    result.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return result;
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
    return Response.json(
      { error: { message: "Cloudflare sign-in is required." } },
      { status: endpoint ? 401 : 404, headers: responseHeaders },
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
      return Response.json(
        {
          error: {
            code: "CROSS_SITE_REQUEST",
            message: "Cross-site writes are not allowed.",
          },
        },
        { status: 403, headers: responseHeaders },
      );
    }
    const targetUrl = new URL(
      `${API_BASE_PATH}${endpoint}${suffix}`,
      sourceUrl,
    );
    if (targetUrl.pathname !== `${API_BASE_PATH}${endpoint}${suffix}`) {
      return Response.json(
        { error: { code: "INVALID_URL", message: "Request URL is invalid." } },
        { status: 400, headers: responseHeaders },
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
      return Response.json(
        {
          error: {
            code: "PAYLOAD_TOO_LARGE",
            message: "Request body is too large.",
          },
        },
        { status: 413, headers: responseHeaders },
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

    return new Response(response.body, {
      status: response.status,
      headers: responseHeaders,
    });
  } catch {
    return Response.json(
      { error: { message: "Admin records are temporarily unavailable." } },
      { status: 502, headers: responseHeaders },
    );
  }
}
