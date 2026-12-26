/*
 * @author Sathis Kumar Chandran <sathiskumarc0304@gmail.com>
 * GitHub: sathiskumar-c
 */
import { CONTENT_PATH, API_BASE_PATH } from "../../config/api-endpoints.js";

import { validatePayload } from "../utils/input-validation.js";
import { reportUiError } from "./telemetry.js";

const API_BASE_URL = (
  import.meta.env.VITE_API_BASE_URL || API_BASE_PATH
).replace(/\/$/, "");
export const CONTENT_API_BASE_URL = `${(
  import.meta.env.VITE_CONTENT_API_ORIGIN || ""
).replace(/\/+$/, "")}${API_BASE_PATH}`;

export async function apiRequest(
  path,
  {
    baseUrl = API_BASE_URL,
    credentials = "include",
    expectedStatus,
    ...options
  } = {},
) {
  if (options.body) {
    const error = validatePayload(JSON.parse(options.body));
    if (error)
      throw Object.assign(new Error(error), {
        status: 400,
        code: "VALIDATION_ERROR",
      });
  }
  let response;
  try {
    response = await fetch(`${baseUrl}${path}`, {
      ...options,
      credentials,
      headers: {
        ...(options.body ? { "Content-Type": "application/json" } : {}),
        ...options.headers,
      },
    });
  } catch (error) {
    reportUiError({
      path,
      errorName: error instanceof Error ? error.name : "unknown",
    });
    throw error;
  }
  if (
    !response.ok ||
    (expectedStatus !== undefined && response.status !== expectedStatus)
  ) {
    const payload = await response.json().catch(() => null);
    const retryAfter = response.headers.get("Retry-After");
    const retryAt =
      retryAfter && /^\d+$/.test(retryAfter)
        ? Date.now() + Number(retryAfter) * 1000
        : Date.parse(retryAfter ?? "");
    const requestId =
      payload?.error?.requestId || response.headers.get("X-Request-Id");
    reportUiError({
      path,
      status: response.status,
      code: payload?.error?.code,
      requestId,
    });
    throw Object.assign(
      new Error(
        payload?.error?.message || `Request failed (${response.status})`,
      ),
      {
        status: response.status,
        requestId,
        code: payload?.error?.code,
        retryAfter,
        ...(response.status === 429 && Number.isFinite(retryAt) && { retryAt }),
      },
    );
  }
  const payload =
    response.status === 204
      ? null
      : await response.json().catch((error) => {
          reportUiError({
            path,
            requestId: response.headers.get("X-Request-Id"),
            errorName: error instanceof Error ? error.name : "unknown",
          });
          throw error;
        });
  if (
    payload?.content &&
    path.startsWith("/admin/") &&
    path !== "/admin/context" &&
    typeof window !== "undefined"
  ) {
    window.dispatchEvent(
      new CustomEvent("admin-page-content", { detail: payload.content }),
    );
  }
  return payload;
}

export async function getContent(key, options) {
  const directContentOrigin = Boolean(import.meta.env.VITE_CONTENT_API_ORIGIN);
  const endpoint = directContentOrigin
    ? `${CONTENT_PATH}/${key}`
    : `/public${CONTENT_PATH}/${key}`;
  const { data } = await apiRequest(endpoint, {
    ...(directContentOrigin && { baseUrl: CONTENT_API_BASE_URL }),
    method: "GET",
    ...options,
  });
  return data;
}
