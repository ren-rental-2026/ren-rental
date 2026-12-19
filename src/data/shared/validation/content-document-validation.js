/*
 * @author Sathis Kumar Chandran <sathiskumarc0304@gmail.com>
 * GitHub: sathiskumar-c
 */
const REQUIRED_FIELDS = {
  "dashboard-content": ["heading", "cards", "sections", "labels"],
  "settings-content": ["tabs"],
  "admin-shell-content": [
    "brandName",
    "systemStatus",
    "navigationItems",
    "pages",
    "navigation",
    "shared",
  ],
  "billing-content": [
    "chargeTypes",
    "dispatchChecks",
    "billingSchemes",
    "invoiceSocialLinks",
    "displayText",
  ],
  "reservation-content": [
    "greeting",
    "defaultVehicleId",
    "reservation",
    "pricing",
    "terrainProfiles",
    "paymentModes",
    "dispatchChecks",
    "displayText",
  ],
  "home-content": [
    "featureCards",
    "policyNotes",
    "plans",
    "founders",
    "hero",
    "experienceSection",
    "plansSection",
    "conciergeSection",
    "contact",
    "enquiryPopup",
    "callbackWidget",
  ],
  "reservation-history-content": [
    "header",
    "search",
    "tabs",
    "table",
    "cards",
    "actions",
    "copy",
  ],
  "billing-history-content": [
    "header",
    "search",
    "tabs",
    "table",
    "cards",
    "actions",
    "copy",
  ],
  "finance-content": [
    "header",
    "accountSummary",
    "monthlySummary",
    "filters",
    "table",
    "closing",
    "paymentModal",
  ],
  "vehicles-content": ["heading", "description", "addVehicleButton"],
};

const UI_CONTENT_DOCUMENTS = new Set([
  "reservation-history-content",
  "billing-history-content",
  "finance-content",
  "vehicles-content",
]);

export function validateContentDocument(name, document) {
  if (!document || document.schemaVersion !== 1)
    throw new Error(`${name}: unsupported schema version`);
  const section = UI_CONTENT_DOCUMENTS.has(name)
    ? document.ui
    : document.content;
  if (!section || typeof section !== "object" || Array.isArray(section))
    throw new Error(`${name}: missing content object`);
  for (const field of REQUIRED_FIELDS[name] || []) {
    const value = section[field];
    if (
      value == null ||
      value === "" ||
      (Array.isArray(value) && value.length === 0)
    )
      throw new Error(`${name}: missing ${field}`);
  }
  if (
    name === "finance-content" &&
    ["title", "description", "primaryActionLabel"].some(
      (field) =>
        typeof section.header[field] !== "string" ||
        section.header[field].trim() === "",
    )
  ) {
    throw new Error("finance-content: invalid header fields");
  }
  return document;
}
