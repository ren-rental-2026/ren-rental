/*
 * @author Sathis Kumar Chandran <sathiskumarc0304@gmail.com>
 * GitHub: sathiskumar-c
 */
import {
  CONTENT_REQUEST_TIMEOUT_MS,
  PUBLIC_CONTENT_ROUTES,
} from "../../../../../config/api-endpoints.js";

import { proxyError } from "../../../../_shared/proxy-error.js";

export async function onRequestGet({ params, request, env = {} }) {
  if (!Object.hasOwn(PUBLIC_CONTENT_ROUTES, params.key)) {
    return Response.json(
      { error: { message: "Content not found." } },
      { status: 404 },
    );
  }

  const binding = env.CONTENT_API;
  const origin = binding ? request.url : env.CONTENT_API_ORIGIN;
  const transport = binding ? "service binding" : "public URL";
  let failure = "missing CONTENT_API binding and CONTENT_API_ORIGIN";

  if (origin) {
    try {
      const url = new URL(PUBLIC_CONTENT_ROUTES[params.key], origin);
      const options = {
        signal: AbortSignal.timeout(CONTENT_REQUEST_TIMEOUT_MS),
        // Pages runtimes without fetch_redirect_error reject "error" immediately.
        redirect: "manual",
      };
      // A service binding dispatches to the API Worker regardless of the URL host.
      const response = binding
        ? await binding.fetch(new Request(url, options))
        : await fetch(url, options);

      if (response.ok) {
        return new Response(response.body, {
          headers: {
            "Content-Type": "application/json",
            "Cache-Control": "public, max-age=300",
          },
        });
      }
      failure = `upstream HTTP ${response.status}`;
    } catch (error) {
      failure = error?.name ?? "request failed";
    }
  }

  console.error("Home content proxy failed", { transport, failure });
  return proxyError(
    502,
    "PUBLIC_API_UNAVAILABLE",
    "Content is temporarily unavailable.",
    { "Cache-Control": "no-store" },
  );
}
