/*
 * @author Sathis Kumar Chandran <sathiskumarc0304@gmail.com>
 * GitHub: sathiskumar-c
 */
import {
  ADMIN_RECORDS_REQUEST_TIMEOUT_MS,
  API_BASE_PATH,
  DATA_ENDPOINTS,
} from "../../config/api-endpoints.js";
import { readBoundedBody } from "./read-bounded-body.js";

const responseHeaders = {
  "Cache-Control": "no-store",
  "Content-Type": "application/json; charset=utf-8",
  "X-Content-Type-Options": "nosniff",
};

export async function proxyPublicCollection({
  env,
  request,
  resource,
  method = "POST",
  suffix = "",
}) {
  const endpoint = Object.hasOwn(DATA_ENDPOINTS, resource)
    ? DATA_ENDPOINTS[resource]
    : undefined;
  if (!endpoint) {
    return Response.json(
      { error: { code: "NOT_FOUND", message: "Route was not found." } },
      { status: 404, headers: responseHeaders },
    );
  }

  try {
    const sourceUrl = new URL(request.url);
    const origin = request.headers.get("Origin");
    if (
      (origin && origin !== sourceUrl.origin) ||
      request.headers.get("Sec-Fetch-Site") === "cross-site"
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
    const body = await readBoundedBody(request);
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
    const headers = new Headers({
      Accept: "application/json",
      "Content-Type": request.headers.get("Content-Type") ?? "application/json",
    });
    const requestOrigin = request.headers.get("Origin");
    const fetchSite = request.headers.get("Sec-Fetch-Site");
    if (requestOrigin) headers.set("Origin", requestOrigin);
    if (fetchSite) headers.set("Sec-Fetch-Site", fetchSite);

    const binding = env.CONTENT_API;
    const upstream = binding
      ? await binding.fetch(
          new Request(targetUrl, {
            method,
            headers,
            body,
            redirect: "manual",
            signal: AbortSignal.timeout(ADMIN_RECORDS_REQUEST_TIMEOUT_MS),
          }),
        )
      : await fetch(
          new Request(
            new URL(
              `${API_BASE_PATH}${endpoint}${suffix}`,
              env.CONTENT_API_ORIGIN,
            ),
            {
              method,
              headers,
              body,
              redirect: "manual",
              signal: AbortSignal.timeout(ADMIN_RECORDS_REQUEST_TIMEOUT_MS),
            },
          ),
        );
    const responseHeadersWithRetry = new Headers(responseHeaders);
    const retryAfter = upstream.headers.get("Retry-After");
    if (retryAfter) responseHeadersWithRetry.set("Retry-After", retryAfter);
    return new Response(upstream.body, {
      status: upstream.status,
      headers: responseHeadersWithRetry,
    });
  } catch {
    return Response.json(
      {
        error: {
          code: "PUBLIC_API_UNAVAILABLE",
          message: "The request could not be completed.",
        },
      },
      { status: 502, headers: responseHeaders },
    );
  }
}
