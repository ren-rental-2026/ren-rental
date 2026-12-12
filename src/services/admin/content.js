/**
 * @author Sathis Kumar Chandran <sathiskumarc0304@gmail.com>
 * GitHub: sathiskumar-c
 */
import {
  CONTENT_ENDPOINTS,
  CONTENT_REQUEST_TIMEOUT_MS,
  PAGES_FUNCTION_ENDPOINTS,
} from "../../../config/api-endpoints.js";
import {
  getDefaultIntakeVehicle,
  localAdminContent,
} from "../../data/admin/content/admin-content-bundle.js";
import { apiRequest, CONTENT_API_BASE_URL } from "../api-client.js";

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

function withAdminContentFallbacks(data) {
  const content = data?.content;
  if (!content) return data;

  const screens = content.screens || {};
  const pages = content.pages || {};
  const screenIds = ["reservationHistory", "billingHistory"];
  const nextScreens = { ...screens };
  const nextPages = { ...pages };
  let didUpdate = false;

  for (const screenId of screenIds) {
    const header = screens[screenId]?.header;
    const fallbackDescription =
      localAdminContent.content.screens[screenId].header.description;
    if (
      !header ||
      (typeof header.description === "string" && header.description.trim())
    ) {
      continue;
    }

    nextScreens[screenId] = {
      ...screens[screenId],
      header: { ...header, description: fallbackDescription },
    };
    didUpdate = true;
  }

  for (const pageId of ["dashboard", "settings"]) {
    const page = pages[pageId];
    const fallbackPage = localAdminContent.content.pages[pageId];
    if (!page || !fallbackPage) continue;

    const nextPage = { ...page };
    for (const field of ["description", "headerStatus", "headerIcon"]) {
      if (nextPage[field] == null || nextPage[field] === "") {
        nextPage[field] = fallbackPage[field];
        didUpdate = true;
      }
    }
    nextPages[pageId] = nextPage;
  }

  return didUpdate
    ? {
        ...data,
        content: {
          ...content,
          ...(content.screens && { screens: nextScreens }),
          pages: nextPages,
        },
      }
    : data;
}

export async function getAdminContent() {
  const endpoint = import.meta.env.VITE_CONTENT_API_ORIGIN
    ? CONTENT_ENDPOINTS.admin
    : PAGES_FUNCTION_ENDPOINTS.adminContent;

  try {
    const { data: responseData } = await apiRequest(endpoint, {
      method: "GET",
      baseUrl: CONTENT_API_BASE_URL,
      credentials: "same-origin",
      expectedStatus: 200,
      signal: AbortSignal.timeout(CONTENT_REQUEST_TIMEOUT_MS),
    });
    const data = withAdminContentFallbacks(responseData);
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
