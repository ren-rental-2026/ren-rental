/*
 * @author Sathis Kumar Chandran <sathiskumarc0304@gmail.com>
 * GitHub: sathiskumar-c
 */
const REQUIRED_FIELDS = {
  "admin-content": [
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
    "vehicle",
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
  "all-reservation-ui": [
    "header",
    "search",
    "tabs",
    "table",
    "cards",
    "actions",
    "copy",
  ],
  "billing-history-ui": [
    "header",
    "search",
    "tabs",
    "table",
    "cards",
    "actions",
    "copy",
  ],
  "finance-ui": [
    "header",
    "accountSummary",
    "monthlySummary",
    "filters",
    "table",
    "closing",
    "paymentModal",
  ],
  "finance-data": [
    "account",
    "defaultMonth",
    "defaultTransactionDate",
    "months",
    "transactions",
  ],
};

export function validateContentDocument(name, document) {
  if (!document || document.schemaVersion !== 1)
    throw new Error(`${name}: unsupported schema version`);
  const section = name.endsWith("-ui")
    ? document.ui
    : name === "finance-data"
      ? document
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
    name === "finance-ui" &&
    ["title", "description", "primaryActionLabel"].some(
      (field) =>
        typeof section.header[field] !== "string" ||
        section.header[field].trim() === "",
    )
  ) {
    throw new Error("finance-ui: invalid header fields");
  }
  return document;
}
