/**
 * @author Sathis Kumar Chandran <sathiskumarc0304@gmail.com>
 * GitHub: sathiskumar-c
 */
import {
  CONTENT_ENDPOINTS,
  CONTENT_REQUEST_TIMEOUT_MS,
} from "../../config/apiEndpoints.js";
import {
  getDefaultIntakeVehicle,
  localAdminContent,
} from "../data/admin-content/admin-content-bundle.js";
import { apiRequest, CONTENT_API_BASE_URL } from "../lib/api.js";

const LOOPBACK_HOSTS = new Set(["localhost", "127.0.0.1", "[::1]"]);

function isLocalDevelopment() {
  return (
    import.meta.env.DEV &&
    typeof window !== "undefined" &&
    LOOPBACK_HOSTS.has(window.location.hostname)
  );
}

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
    const { data } = await apiRequest(CONTENT_ENDPOINTS.admin, {
      method: "GET",
      baseUrl: CONTENT_API_BASE_URL,
      credentials: "same-origin",
      expectedStatus: 200,
      signal: AbortSignal.timeout(CONTENT_REQUEST_TIMEOUT_MS),
    });
    if (
      data?.schemaVersion === localAdminContent.schemaVersion &&
      matchesContent(data, localAdminContent) &&
      getDefaultIntakeVehicle(data.content)
    ) {
      return data.content;
    }
    throw new Error("Admin content API returned an invalid response.");
  } catch (error) {
    if (isLocalDevelopment()) return localAdminContent.content;
    throw error;
  }
}
