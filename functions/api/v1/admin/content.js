/*
 * @author Sathis Kumar Chandran <sathiskumarc0304@gmail.com>
 * GitHub: sathiskumar-c
 */
import {
  API_BASE_PATH,
  CONTENT_ENDPOINTS,
  CONTENT_REQUEST_TIMEOUT_MS,
} from "../../../../config/api-endpoints.js";
import { proxyError } from "../../../_shared/proxy-error.js";
import { getAccessAssertion } from "../../../_shared/admin-api-proxy.js";

const headers = { "Cache-Control": "no-store" };

export async function onRequestGet({ env, request }) {
  const assertion = getAccessAssertion(request);
  if (!assertion) {
    return Response.json(
      { error: { message: "Cloudflare sign-in is required." } },
      { status: 401, headers },
    );
  }

  try {
    const url = new URL(API_BASE_PATH + CONTENT_ENDPOINTS.admin, request.url);
    const response = await env.CONTENT_API.fetch(
      new Request(url, {
        headers: { "Cf-Access-Jwt-Assertion": assertion },
        redirect: "manual",
        signal: AbortSignal.timeout(CONTENT_REQUEST_TIMEOUT_MS),
      }),
    );
    if (response.status < 300 || response.status >= 400) {
      return new Response(response.body, {
        status: response.status,
        headers: { ...headers, "Content-Type": "application/json" },
      });
    }
  } catch {
    // Admin assertions are forwarded only over the Worker service binding.
  }

  return proxyError(
    502,
    "UPSTREAM_UNAVAILABLE",
    "Admin content is temporarily unavailable.",
    headers,
  );
}
