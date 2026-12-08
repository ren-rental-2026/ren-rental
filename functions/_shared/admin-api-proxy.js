/*
 * @author Sathis Kumar Chandran <sathiskumarc0304@gmail.com>
 * GitHub: sathiskumar-c
 */
import {
  ADMIN_RECORDS_REQUEST_TIMEOUT_MS,
  API_BASE_PATH,
  DATA_ENDPOINTS,
} from "../../config/apiEndpoints.js";

const responseHeaders = {
  "Cache-Control": "no-store",
  "Content-Type": "application/json; charset=utf-8",
};

export async function proxyAdminCollection({
  env,
  request,
  resource,
  method = "GET",
  suffix = "",
}) {
  const endpoint = DATA_ENDPOINTS[resource];
  const assertion = request.headers.get("Cf-Access-Jwt-Assertion");

  if (!endpoint || !assertion) {
    return Response.json(
      { error: { message: "Cloudflare sign-in is required." } },
      { status: endpoint ? 401 : 404, headers: responseHeaders },
    );
  }

  try {
    const sourceUrl = new URL(request.url);
    const targetUrl = new URL(
      `${API_BASE_PATH}${endpoint}${suffix}`,
      sourceUrl,
    );
    targetUrl.search = sourceUrl.search;
    const headers = new Headers({
      Accept: "application/json",
      "Cf-Access-Jwt-Assertion": assertion,
    });
    const contentType = request.headers.get("Content-Type");
    const hasBody = method === "POST" || method === "PATCH";
    if (hasBody && contentType) headers.set("Content-Type", contentType);
    const response = await env.CONTENT_API.fetch(
      new Request(targetUrl, {
        method,
        headers,
        body: hasBody ? await request.arrayBuffer() : undefined,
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
