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
import contextPreview from "../../data/admin/admin-context-preview.json";
import themePreview from "../../data/admin/themes/themes.json";

// Keep the preview session stable for the lifetime of this local page load.
const previewStartedAt = new Date(
  Date.now() - contextPreview.session.elapsedMinutes * 60000,
).toISOString();

function getLocalAdminContext() {
  const theme = themePreview.themes.find(
    ({ id }) => id === themePreview.defaultThemeId,
  );
  return {
    ...localAdminContent.content,
    contextPreferences: {
      profile: contextPreview.profile,
      staffId: contextPreview.staffId,
      allowedPages: contextPreview.allowedPages,
      permissions: contextPreview.permissions,
      session: {
        status: contextPreview.session.status,
        startedAt: previewStartedAt,
        lastLoginAt: previewStartedAt,
      },
      theme: { ...theme, name: theme.label },
      defaultThemeId: themePreview.defaultThemeId,
    },
  };
}

function matchesContent(value, reference) {
  if (reference === null) return value === null || Number.isFinite(value);
  if (Array.isArray(reference)) {
    return (
      Array.isArray(value) &&
      (reference.length === 0 || value.length > 0) &&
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
  if (!Array.isArray(content.navigationItems)) return data;

  const screens = content.screens || {};
  const pages = content.pages || {};
  const navigation = content.navigation || {};
  const fallbackNavigation = localAdminContent.content.navigation;
  const navigationItems = content.navigationItems;
  const navigationOverrideIds = new Set([
    "all-reservations",
    "reservations",
    "finance",
    "finance-pending",
    "billing-history",
    "billing",
  ]);
  const localNavigationOverrides =
    localAdminContent.content.navigationItems.filter(({ id }) =>
      navigationOverrideIds.has(id),
    );
  const localNavigationById = new Map(
    localNavigationOverrides.map((item) => [item.id, item]),
  );
  let didUpdate = false;
  const normalizedNavigationItems = navigationItems.map((item) => {
    const localItem = localNavigationById.get(item.id);
    if (!localItem) return item;
    if (
      item.path !== localItem.path ||
      item.page !== localItem.page ||
      item.icon !== localItem.icon ||
      item.label !== localItem.label ||
      item.section !== localItem.section ||
      item.sectionLabel !== localItem.sectionLabel ||
      item.sortOrder !== localItem.sortOrder
    ) {
      didUpdate = true;
    }
    return { ...item, ...localItem };
  });
  const presentNavigationIds = new Set(
    normalizedNavigationItems.map(({ id }) => id),
  );
  const missingNavigationOverrides =
    navigationItems.length > 0
      ? localNavigationOverrides.filter(
          ({ id }) => !presentNavigationIds.has(id),
        )
      : [];
  if (missingNavigationOverrides.length > 0) didUpdate = true;
  const nextNavigationItems = [
    ...normalizedNavigationItems,
    ...missingNavigationOverrides,
  ];
  const nextNavigationLabels = {
    ...(navigation.labels || {}),
    reservationHistory: fallbackNavigation.labels.reservationHistory,
    pendingQueue:
      navigation.labels?.pendingQueue ?? fallbackNavigation.labels.pendingQueue,
  };
  const nextBreadcrumbTrails = {
    ...(navigation.breadcrumbTrails || {}),
    reservationHistory: fallbackNavigation.breadcrumbTrails.reservationHistory,
    financePending:
      navigation.breadcrumbTrails?.financePending ??
      fallbackNavigation.breadcrumbTrails.financePending,
  };
  const screenIds = ["reservationHistory", "billingHistory"];
  const nextScreens = { ...screens };
  const nextPages = { ...pages };
  didUpdate ||=
    navigation.labels?.reservationHistory !==
      fallbackNavigation.labels.reservationHistory ||
    JSON.stringify(navigation.breadcrumbTrails?.reservationHistory) !==
      JSON.stringify(fallbackNavigation.breadcrumbTrails.reservationHistory) ||
    navigation.labels?.pendingQueue == null ||
    navigation.breadcrumbTrails?.financePending == null;

  for (const screenId of screenIds) {
    const header = screens[screenId]?.header;
    if (screenId === "reservationHistory" && header?.title === "Reservations") {
      nextScreens[screenId] = {
        ...screens[screenId],
        header: {
          ...header,
          title: localAdminContent.content.screens[screenId].header.title,
        },
      };
      didUpdate = true;
    }
    const fallbackDescription =
      localAdminContent.content.screens[screenId].header.description;
    if (
      !header ||
      (typeof header.description === "string" && header.description.trim())
    ) {
      continue;
    }

    nextScreens[screenId] = {
      ...nextScreens[screenId],
      header: {
        ...nextScreens[screenId].header,
        description: fallbackDescription,
      },
    };
    didUpdate = true;
  }

  if (pages.reservations?.title === "Reservations") {
    nextPages.reservations = {
      ...pages.reservations,
      title: localAdminContent.content.pages.reservations.title,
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
          navigationItems: nextNavigationItems,
          navigation: {
            ...navigation,
            labels: nextNavigationLabels,
            breadcrumbTrails: nextBreadcrumbTrails,
          },
          ...(content.screens && { screens: nextScreens }),
          pages: nextPages,
        },
      }
    : data;
}

function isLocalAdminContentEnabled() {
  return (
    import.meta.env.DEV &&
    import.meta.env.VITE_USE_MOCK_ADMIN_CONTENT === "true"
  );
}

export async function getAdminContext() {
  if (isLocalAdminContentEnabled()) return getLocalAdminContext();
  {
    const response = await apiRequest(PAGES_FUNCTION_ENDPOINTS.adminContext, {
      method: "GET",
      expectedStatus: 200,
      signal: AbortSignal.timeout(CONTENT_REQUEST_TIMEOUT_MS),
    });
    const content = response?.content;
    const pageKeys = [
      "dashboard",
      "reservations",
      "vehicles",
      "vehicle-intake",
      "billing-history",
      "finance",
      "finance-pending",
      "settings",
      "activity-history",
      "reservation-intake",
      "editReservation",
      "bill-intake",
    ];
    if (
      !Array.isArray(content?.navigationItems) ||
      !content.navigation ||
      !response.data?.theme ||
      !pageKeys.every((key) => {
        const page = content.pages?.[key];
        return (
          typeof page?.title === "string" &&
          page.title.trim() &&
          typeof page.description === "string" &&
          page.description.trim() &&
          Array.isArray(
            content.navigation.breadcrumbTrails?.[page.breadcrumbTrail],
          )
        );
      })
    )
      throw new Error("Invalid admin context response.");
    return {
      ...localAdminContent.content,
      ...content,
      pages: content.pages,
      navigation: content.navigation,
      navigationItems: content.navigationItems,
      contextPreferences: response.data,
    };
  }
}

export async function getAdminContent() {
  if (isLocalAdminContentEnabled()) return localAdminContent.content;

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
    if (import.meta.env.DEV) return localAdminContent.content;
    throw error;
  }
}
