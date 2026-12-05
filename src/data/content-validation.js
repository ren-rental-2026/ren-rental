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
};

export function validateContentDocument(name, document) {
  if (!document || document.schemaVersion !== 1)
    throw new Error(`${name}: unsupported schema version`);
  const section = name.endsWith("-ui") ? document.ui : document.content;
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
  return document;
}
