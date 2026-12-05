/**
 * @author Sathis Kumar Chandran <sathiskumarc0304@gmail.com>
 * GitHub: sathiskumar-c
 */
import {
  CONTENT_ENDPOINTS,
  CONTENT_REQUEST_TIMEOUT_MS,
} from "../../config/apiEndpoints.js";
import { localAdminContent } from "../data/admin-content/admin-content-bundle.js";
import { apiRequest, CONTENT_API_BASE_URL } from "../lib/api.js";

function matchesContent(value, reference) {
  if (reference === null) return value === null || Number.isFinite(value);
  if (Array.isArray(reference)) {
    return (
      Array.isArray(value) &&
      value.length > 0 &&
      value.every((item) =>
        reference.some((sample) => matchesContent(item, sample)),
      )
    );
  }
  if (typeof reference === "object") {
    return (
      value !== null &&
      typeof value === "object" &&
      !Array.isArray(value) &&
      Object.entries(reference).every(([key, sample]) =>
        matchesContent(value[key], sample),
      )
    );
  }
  return typeof value === typeof reference;
}

export async function getAdminContent() {
  try {
    const { data, error } = await apiRequest(CONTENT_ENDPOINTS.admin, {
      method: "GET",
      baseUrl: CONTENT_API_BASE_URL,
      credentials: "same-origin",
      expectedStatus: 200,
      signal: AbortSignal.timeout(CONTENT_REQUEST_TIMEOUT_MS),
    });
    if (
      !error &&
      data?.schemaVersion === localAdminContent.schemaVersion &&
      matchesContent(data, localAdminContent)
    ) {
      return data.content;
    }
  } catch {
    // The bundled static text also supports local development and offline use.
  }
  return localAdminContent.content;
}
