import {
  CONTENT_REQUEST_TIMEOUT_MS,
  PUBLIC_CONTENT_ROUTES,
} from "../../../../config/apiEndpoints.js";

export async function onRequestGet({ params, env = {} }) {
  if (!Object.hasOwn(PUBLIC_CONTENT_ROUTES, params.key)) {
    return Response.json(
      { error: { message: "Content not found." } },
      { status: 404 },
    );
  }

  try {
    const apiOrigin = env.CONTENT_API_ORIGIN;
    if (!apiOrigin) throw new Error("CONTENT_API_ORIGIN is not configured");

    const response = await fetch(
      new URL(PUBLIC_CONTENT_ROUTES[params.key], apiOrigin),
      {
        signal: AbortSignal.timeout(CONTENT_REQUEST_TIMEOUT_MS),
        redirect: "error",
      },
    );
    if (!response.ok) throw new Error("Content API request failed");

    return new Response(response.body, {
      headers: {
        "Content-Type": "application/json",
        "Cache-Control": "public, max-age=300",
      },
    });
  } catch {
    return Response.json(
      { error: { message: "Content is temporarily unavailable." } },
      { status: 502, headers: { "Cache-Control": "no-store" } },
    );
  }
}
