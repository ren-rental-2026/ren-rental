/*
 * @author Sathis Kumar Chandran <sathiskumarc0304@gmail.com>
 * GitHub: sathiskumar-c
 */
export const ADMIN_PATHS = Object.freeze({
  dashboard: "/admin/dashboard",
  reservations: "/admin/reservations",
  newReservation: "/admin/reservations/new",
  invoices: "/admin/invoices",
  newInvoice: "/admin/invoices/new",
  finance: "/admin/finance",
  financePending: "/admin/finance/pending",
  vehicles: "/admin/vehicles",
  newVehicle: "/admin/vehicles/new",
  settings: "/admin/settings",
  activity: "/admin/activity",
});

export const ADMIN_NAVIGATION_PATHS = Object.freeze({
  dashboard: ADMIN_PATHS.dashboard,
  "all-reservations": ADMIN_PATHS.reservations,
  reservations: ADMIN_PATHS.newReservation,
  vehicles: ADMIN_PATHS.vehicles,
  finance: ADMIN_PATHS.finance,
  "finance-pending": ADMIN_PATHS.financePending,
  "billing-history": ADMIN_PATHS.invoices,
  billing: ADMIN_PATHS.newInvoice,
  settings: ADMIN_PATHS.settings,
  "activity-history": ADMIN_PATHS.activity,
});

export function getInvoiceReference(activeInvoice) {
  if (typeof activeInvoice === "string") return activeInvoice;
  if (!activeInvoice || typeof activeInvoice !== "object") return "";
  return (
    activeInvoice.reference || activeInvoice.invoiceId || activeInvoice.id || ""
  );
}

export function getVehicleEditPath(id) {
  return ADMIN_PATHS.vehicles + "/" + encodeURIComponent(id) + "/edit";
}

export function getInvoicePath(invoiceId) {
  return `${ADMIN_PATHS.invoices}/${encodeURIComponent(invoiceId)}`;
}

export function canonicalizeAdminPath(path) {
  const reservationEdit = path.match(/^\/admin\/reservations\/edit\/([^/]+)$/);
  if (reservationEdit) {
    return `${ADMIN_PATHS.reservations}/${reservationEdit[1]}/edit`;
  }

  const legacyInvoiceForReservation = path.match(
    /^\/admin\/billing-history\/reservation\/([^/]+)$/,
  );
  if (legacyInvoiceForReservation) {
    return `${ADMIN_PATHS.invoices}/reservation/${legacyInvoiceForReservation[1]}`;
  }

  const aliases = {
    "/admin/all-reservations": ADMIN_PATHS.reservations,
    "/admin/billing-history": ADMIN_PATHS.invoices,
    "/admin/billing": ADMIN_PATHS.newInvoice,
    "/admin/setting": ADMIN_PATHS.settings,
  };
  return aliases[path] || path;
}

export function getAdminRoute(path, pageByPath) {
  try {
    return parseAdminRoute(path, pageByPath);
  } catch (error) {
    if (error instanceof URIError) return { invalid: true };
    throw error;
  }
}

function decodeRouteIdentifier(segment) {
  const id = decodeURIComponent(segment);
  if (!/^[a-z\d_-]{1,80}$/i.test(id))
    throw new URIError("Invalid route identifier");
  return id;
}

function parseAdminRoute(path, pageByPath) {
  const canonicalPath = canonicalizeAdminPath(path);
  const vehicleEdit = canonicalPath.match(/^\/admin\/vehicles\/([^/]+)\/edit$/);
  if (vehicleEdit)
    return {
      page: "vehicle-intake",
      vehicleId: decodeRouteIdentifier(vehicleEdit[1]),
    };
  const reservationEdit = canonicalPath.match(
    /^\/admin\/reservations\/([^/]+)\/edit$/,
  );
  if (reservationEdit) {
    return {
      page: "reservation-intake",
      reservationId: decodeRouteIdentifier(reservationEdit[1]),
    };
  }

  const reservationInvoice = canonicalPath.match(
    /^\/admin\/invoices\/reservation\/([^/]+)$/,
  );
  if (reservationInvoice) {
    return {
      page: "bill-intake",
      invoiceReservationId: decodeRouteIdentifier(reservationInvoice[1]),
    };
  }

  if (canonicalPath.startsWith(`${ADMIN_PATHS.invoices}/`)) {
    const invoiceId = canonicalPath.slice(`${ADMIN_PATHS.invoices}/`.length);
    if (invoiceId && invoiceId !== "new" && !invoiceId.includes("/")) {
      return {
        page: "bill-intake",
        invoiceId: decodeRouteIdentifier(invoiceId),
      };
    }
  }

  if (canonicalPath.startsWith(`${ADMIN_PATHS.reservations}/`)) {
    const reservationId = canonicalPath.slice(
      `${ADMIN_PATHS.reservations}/`.length,
    );
    if (
      reservationId &&
      reservationId !== "new" &&
      !reservationId.includes("/")
    ) {
      return {
        page: "reservations",
        reservationPreviewId: decodeRouteIdentifier(reservationId),
      };
    }
  }

  if (Object.hasOwn(pageByPath, canonicalPath))
    return { page: pageByPath[canonicalPath] };
  return canonicalPath.startsWith("/admin/") ? { invalid: true } : {};
}
