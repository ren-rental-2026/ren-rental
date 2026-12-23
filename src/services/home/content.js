/*
 * @author Sathis Kumar Chandran <sathiskumarc0304@gmail.com>
 * GitHub: sathiskumar-c
 */
import {
  CONTENT_ENDPOINTS,
  CONTENT_REQUEST_TIMEOUT_MS,
  PAGES_FUNCTION_ENDPOINTS,
} from "../../../config/api-endpoints.js";
import { apiRequest, CONTENT_API_BASE_URL } from "../api-client.js";
import { validateContentDocument } from "../../data/shared/validation/content-document-validation.js";
import homeMock from "../../data/home/content/home-content-bundle.js";

const MAX_HOME_ATTEMPTS = 3;
const RETRY_DELAYS_MS = [200, 400];

const hasTextFields = (item, fields) =>
  Boolean(item) && fields.every((field) => typeof item[field] === "string");

function isPlan(plan) {
  return (
    hasTextFields(plan, ["id", "name", "description", "icon"]) &&
    hasTextFields(plan.pricing, ["unit"]) &&
    Number.isFinite(plan.pricing.amount) &&
    Array.isArray(plan.features) &&
    plan.features.every((feature) => typeof feature === "string") &&
    typeof plan.isFeatured === "boolean" &&
    (plan.badge == null || typeof plan.badge === "string")
  );
}

function isFounder(founder) {
  return (
    Number.isInteger(founder?.id) &&
    hasTextFields(founder, [
      "name",
      "role",
      "subtitle",
      "quote",
      "icon",
      "imageUrl",
    ]) &&
    hasTextFields(founder.contact, [
      "phone",
      "whatsapp",
      "instagram",
      "email",
    ]) &&
    typeof founder.isActive === "boolean"
  );
}

function isFounders(founders) {
  return (
    hasTextFields(founders, ["title", "subtitle"]) &&
    hasTextFields(founders.labels, [
      "sectionBadgeIcon",
      "sectionBadge",
      "cardBadgeIcon",
      "cardBadge",
      "activeStatus",
      "call",
      "whatsapp",
      "instagram",
      "email",
    ]) &&
    Array.isArray(founders.founders) &&
    founders.founders.length > 0 &&
    founders.founders.every(isFounder)
  );
}

function isTextRecordList(items, fields) {
  return (
    Array.isArray(items) && items.every((item) => hasTextFields(item, fields))
  );
}

function isHomeBodyCopy(content) {
  const copyBlocks = [
    [
      content.hero,
      [
        "vehicleName",
        "imageUrl",
        "imageAlt",
        "badge",
        "titleLine",
        "titleHighlight",
        "description",
      ],
    ],
    [content.experienceSection, ["title", "description"]],
    [content.plansSection, ["eyebrow", "title", "reserveButtonLabel"]],
    [
      content.conciergeSection,
      ["imageUrl", "imageAlt", "eyebrow", "title", "description"],
    ],
    [
      content.contact,
      [
        "phoneNumber",
        "countryCallingCode",
        "whatsappCountryCode",
        "officeAddress",
        "bookingWhatsAppMessage",
        "brochureUrl",
        "brochureFileName",
      ],
    ],
    [
      content.contact?.callbackMessage,
      [
        "introduction",
        "travelDatePrefix",
        "mobilePrefix",
        "namePrefix",
        "emailPrefix",
        "missingValue",
      ],
    ],
    [
      content.enquiryPopup,
      ["title", "description", "callButtonLabel", "whatsappButtonLabel"],
    ],
    [content.callbackWidget, ["title", "subtitle"]],
    [
      content.callbackWidget?.aria,
      ["form", "card", "online", "close", "request", "open"],
    ],
    [
      content.callbackWidget?.fields,
      [
        "travelDate",
        "dateError",
        "mobile",
        "countryRegion",
        "mobilePlaceholder",
        "mobileTypingError",
        "mobileValidationError",
        "additionalDetails",
        "namePlaceholder",
        "nameValidationError",
        "emailPlaceholder",
        "emailValidationError",
      ],
    ],
    [
      content.callbackWidget?.buttons,
      [
        "submitting",
        "sent",
        "submit",
        "openWhatsApp",
        "launcherRequest",
        "launcherLive",
        "launcherCaption",
      ],
    ],
    [
      content.callbackWidget?.messages,
      [
        "sending",
        "emailSentWhatsAppOpened",
        "emailSentWhatsAppNotOpened",
        "emailFailedWhatsAppOpened",
        "emailFailedWhatsAppNotOpened",
        "emailNotConfigured",
        "requestFailed",
        "trustNote",
      ],
    ],
    [
      content.callbackWidget?.calendar,
      [
        "label",
        "eyebrow",
        "previousMonth",
        "nextMonth",
        "today",
        "clear",
        "chooseDatePrefix",
        "chooseDateSuffix",
        "dialogSuffix",
      ],
    ],
  ];

  return (
    copyBlocks.every(([value, fields]) => hasTextFields(value, fields)) &&
    isTextRecordList(content.hero?.actions, ["id", "label", "action"]) &&
    isTextRecordList(content.hero?.stats, ["id", "label", "value"]) &&
    isTextRecordList(content.conciergeSection?.contacts, [
      "id",
      "icon",
      "label",
      "valueKey",
      "kind",
    ]) &&
    isTextRecordList(content.conciergeSection?.actions, [
      "id",
      "label",
      "action",
    ]) &&
    content.hero.actions.every((action) =>
      ["book", "experience"].includes(action.action),
    ) &&
    content.conciergeSection.contacts.every(
      (contact) =>
        ["phoneNumber", "officeAddress"].includes(contact.valueKey) &&
        ["phone", "address"].includes(contact.kind),
    ) &&
    content.conciergeSection.actions.every((action) =>
      ["enquire", "brochure"].includes(action.action),
    )
  );
}

export function parseHomeContent(document) {
  const { content } = validateContentDocument("home-content", document);
  const { featureCards, plans, policyNotes, founders } = content;
  if (
    !Array.isArray(featureCards) ||
    !featureCards.every(
      (card) =>
        hasTextFields(card, ["id", "title", "imageUrl", "altText", "layout"]) &&
        (card.eyebrow == null || typeof card.eyebrow === "string"),
    ) ||
    !Array.isArray(plans) ||
    !plans.every(isPlan) ||
    !Array.isArray(policyNotes) ||
    !policyNotes.every((note) => hasTextFields(note, ["id", "icon", "text"])) ||
    !isFounders(founders) ||
    !isHomeBodyCopy(content)
  ) {
    throw new Error("Invalid Home content response");
  }
  return content;
}

function waitBeforeRetry(delay, signal) {
  return new Promise((resolve, reject) => {
    const handleAbort = () => {
      clearTimeout(timeoutId);
      reject(signal.reason);
    };
    const timeoutId = setTimeout(() => {
      signal?.removeEventListener("abort", handleAbort);
      resolve();
    }, delay);
    signal?.addEventListener("abort", handleAbort, { once: true });
  });
}

export async function getHomeContent({ signal, getDataFromMock = false } = {}) {
  if (
    getDataFromMock ||
    (import.meta.env.DEV &&
      import.meta.env.VITE_USE_MOCK_HOME_CONTENT === "true")
  )
    return homeMock.content;

  const endpoint = import.meta.env.VITE_CONTENT_API_ORIGIN
    ? CONTENT_ENDPOINTS.home
    : PAGES_FUNCTION_ENDPOINTS.homeContent;

  for (let attempt = 0; attempt < MAX_HOME_ATTEMPTS; attempt += 1) {
    signal?.throwIfAborted();
    const timeout = AbortSignal.timeout(CONTENT_REQUEST_TIMEOUT_MS);
    try {
      const { data, error } = await apiRequest(endpoint, {
        method: "GET",
        baseUrl: CONTENT_API_BASE_URL,
        credentials: "omit",
        expectedStatus: 200,
        signal: signal ? AbortSignal.any([signal, timeout]) : timeout,
      });
      if (error) throw new Error("Home content API returned an error");
      return parseHomeContent(data);
    } catch (error) {
      signal?.throwIfAborted();
      if (
        attempt === MAX_HOME_ATTEMPTS - 1 ||
        (error.status >= 400 && error.status < 500)
      )
        throw error;
      await waitBeforeRetry(RETRY_DELAYS_MS[attempt], signal);
    }
  }
}
