/*
 * @author Sathis Kumar Chandran <sathiskumarc0304@gmail.com>
 * GitHub: sathiskumar-c
 */
import { CONTENT_PATH, API_BASE_PATH } from "../../config/apiEndpoints.js";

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
  const response = await fetch(`${baseUrl}${path}`, {
    ...options,
    credentials,
    headers: {
      ...(options.body ? { "Content-Type": "application/json" } : {}),
      ...options.headers,
    },
  });
  if (
    !response.ok ||
    (expectedStatus !== undefined && response.status !== expectedStatus)
  ) {
    const payload = await response.json().catch(() => null);
    throw Object.assign(
      new Error(
        payload?.error?.message || `Request failed (${response.status})`,
      ),
      {
        status: response.status,
        requestId: payload?.error?.requestId,
        code: payload?.error?.code,
      },
    );
  }
  return response.status === 204 ? null : response.json();
}

export async function getContent(key, options) {
  return (
    await apiRequest(`${CONTENT_PATH}/${key}`, {
      method: "GET",
      ...options,
    })
  ).data;
}
