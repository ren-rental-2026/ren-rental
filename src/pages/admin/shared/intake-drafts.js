/*
 * @author Sathis Kumar Chandran <sathiskumarc0304@gmail.com>
 * GitHub: sathiskumar-c
 */
const prefix = "ren-rental-intake-draft:";
const legacyKeys = ["ren-rental-reservation-draft", "ren-rental-billing-draft"];
const lifetime = 30 * 60 * 1000;
const expiryTimers = new Map();

// Keep customer identity, contact details and payment references in memory only.
const fields = {
  reservation: [
    "selfDrive",
    "pickupDate",
    "pickupTime",
    "returnDate",
    "returnTime",
    "terrain",
    "vehicleName",
    "vehicleRegistration",
    "billingScheme",
    "dailyRate",
    "extraHourRate",
    "plannedDistance",
    "perKmRate",
    "packageAmount",
    "advancePaid",
    "securityDeposit",
    "paymentMode",
  ],
  billing: [
    "billingScheme",
    "pickupDate",
    "pickupTime",
    "returnDate",
    "returnTime",
    "dailyRate",
    "extraHourRate",
    "odometerStart",
    "odometerReturn",
    "includedDistance",
    "perKmRate",
    "packageAmount",
    "tollCharges",
    "fuelCharges",
    "driverCharges",
    "cleaningCharges",
    "lateReturnCharges",
    "damageCharges",
    "discount",
    "gstRate",
    "advancePaid",
    "returnPaid",
    "securityDeposit",
    "paymentMode",
  ],
};

export function clearIntakeDrafts() {
  for (const timer of expiryTimers.values()) window.clearTimeout(timer);
  expiryTimers.clear();
  try {
    for (const key of legacyKeys) localStorage.removeItem(key);
    for (const key of Object.keys(sessionStorage)) {
      if (key.startsWith(prefix)) sessionStorage.removeItem(key);
    }
  } catch {
    // Storage may be disabled by the browser.
  }
}

export function removeLegacyIntakeDrafts() {
  try {
    for (const key of legacyKeys) localStorage.removeItem(key);
    for (const key of Object.keys(sessionStorage)) {
      if (!key.startsWith(prefix)) continue;
      let draft;
      try {
        draft = JSON.parse(sessionStorage.getItem(key));
      } catch {
        draft = null;
      }
      if (
        !draft ||
        !Number.isFinite(draft.expiresAt) ||
        draft.expiresAt <= Date.now()
      ) {
        sessionStorage.removeItem(key);
      } else {
        scheduleExpiry(key, draft.expiresAt);
      }
    }
  } catch {
    // Storage may be disabled by the browser.
  }
}

function scheduleExpiry(key, expiresAt) {
  window.clearTimeout(expiryTimers.get(key));
  expiryTimers.set(
    key,
    window.setTimeout(
      () => {
        try {
          sessionStorage.removeItem(key);
        } catch {
          // Expired drafts are also rejected when read.
        } finally {
          expiryTimers.delete(key);
        }
      },
      Math.max(0, expiresAt - Date.now()),
    ),
  );
}

function draftKey(staffId, kind) {
  if (!staffId || !Object.hasOwn(fields, kind))
    throw new Error("Draft unavailable.");
  return `${prefix}${encodeURIComponent(staffId)}:${kind}`;
}

export function saveIntakeDraft(staffId, kind, form) {
  const key = draftKey(staffId, kind);
  const safeForm = Object.fromEntries(
    fields[kind]
      .filter((field) =>
        ["string", "number", "boolean"].includes(typeof form[field]),
      )
      .map((field) => [field, form[field]]),
  );
  const expiresAt = Date.now() + lifetime;
  sessionStorage.setItem(
    key,
    JSON.stringify({
      expiresAt,
      form: safeForm,
    }),
  );
  scheduleExpiry(key, expiresAt);
}

export function readIntakeDraft(staffId, kind) {
  if (!staffId) return null;
  try {
    const key = draftKey(staffId, kind);
    const draft = JSON.parse(sessionStorage.getItem(key));
    if (!draft) return null;
    if (
      !Number.isFinite(draft.expiresAt) ||
      draft.expiresAt <= Date.now() ||
      !draft.form ||
      typeof draft.form !== "object"
    ) {
      sessionStorage.removeItem(key);
      return null;
    }
    return {
      form: Object.fromEntries(
        fields[kind]
          .filter((field) => Object.hasOwn(draft.form, field))
          .map((field) => [field, draft.form[field]]),
      ),
    };
  } catch {
    return null;
  }
}
