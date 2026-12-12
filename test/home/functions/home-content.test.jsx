/*
 * @author Sathis Kumar Chandran <sathiskumarc0304@gmail.com>
 * GitHub: sathiskumar-c
 */
import { renderHook, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { onRequestGet } from "../../../functions/api/v1/public/content/[key].js";
import fallback from "../../../src/data/home/content/home-content-bundle.js";
import {
  getHomeContent,
  parseHomeContent,
} from "../../../src/services/home/content.js";
import { useHomeContent } from "../../../src/pages/home/use-home-content.js";

const HOME_CONTENT_URL = `${import.meta.env.VITE_CONTENT_API_ORIGIN || ""}/api/v1${import.meta.env.VITE_CONTENT_API_ORIGIN ? "/content/home" : "/public/content/home"}`;

beforeEach(() => {
  vi.stubGlobal("fetch", vi.fn());
});

afterEach(() => {
  vi.unstubAllGlobals();
});

it("forwards Home and rejects keys outside the public content routes", async () => {
  fetch.mockResolvedValue(Response.json({ data: fallback }));
  const response = await onRequestGet({
    params: { key: "home" },
    env: { CONTENT_API_ORIGIN: "https://api.example.test" },
  });
  expect(await response.json()).toEqual({ data: fallback });
  expect(String(fetch.mock.calls[0][0])).toMatch(/\/api\/v1\/content\/home$/);

  for (const key of ["admin", "unknown", "constructor"]) {
    expect((await onRequestGet({ params: { key } })).status).toBe(404);
  }
  expect(fetch).toHaveBeenCalledTimes(1);
});

it("uses the Pages environment API origin when configured", async () => {
  fetch.mockResolvedValue(Response.json({ data: fallback }));
  await onRequestGet({
    params: { key: "home" },
    env: { CONTENT_API_ORIGIN: "https://staging-api.example.test" },
  });
  expect(String(fetch.mock.calls[0][0])).toBe(
    "https://staging-api.example.test/api/v1/content/home",
  );
});

it("uses the API Worker service binding when both upstreams are configured", async () => {
  const binding = {
    fetch: vi.fn().mockResolvedValue(Response.json({ data: fallback })),
  };
  const response = await onRequestGet({
    params: { key: "home" },
    request: new Request(
      "https://ren-rental.pages.dev/api/v1/public/content/home",
    ),
    env: {
      CONTENT_API: binding,
      CONTENT_API_ORIGIN: "https://api.example.test",
    },
  });
  expect(binding.fetch).toHaveBeenCalledExactlyOnceWith(
    expect.objectContaining({
      method: "GET",
      redirect: "manual",
      url: "https://ren-rental.pages.dev/api/v1/content/home",
    }),
  );
  expect(fetch).not.toHaveBeenCalled();
  expect(await response.json()).toEqual({ data: fallback });
});

it("renders live content only after the API response arrives", async () => {
  const document = structuredClone(fallback);
  document.content.plans[0].name = "Live API package";
  fetch.mockResolvedValue(Response.json({ data: document }));

  const { result } = renderHook(useHomeContent);
  expect(result.current.content).toBeNull();
  await waitFor(() => expect(result.current.content).toEqual(document.content));
  expect(fetch).toHaveBeenCalledWith(
    HOME_CONTENT_URL,
    expect.objectContaining({
      method: "GET",
      credentials: "omit",
      signal: expect.anything(),
    }),
  );
});

it("uses the Pages Function route for Home content without a direct API origin", async () => {
  vi.stubEnv("VITE_CONTENT_API_ORIGIN", "");
  vi.resetModules();
  const { getHomeContent: getConfiguredHomeContent } =
    await import("../../../src/services/home/content.js");
  fetch.mockResolvedValue(Response.json({ data: fallback }));

  await expect(getConfiguredHomeContent()).resolves.toEqual(fallback.content);

  expect(fetch).toHaveBeenCalledWith(
    expect.stringMatching(/\/api\/v1\/public\/content\/home$/),
    expect.objectContaining({ method: "GET", credentials: "omit" }),
  );
});

it("skips the network in forced mock mode", async () => {
  await expect(getHomeContent({ getDataFromMock: true })).resolves.toEqual(
    fallback.content,
  );
  expect(fetch).not.toHaveBeenCalled();
});

it.each([
  () => Promise.reject(new TypeError("Offline")),
  () => Promise.resolve(Response.json({}, { status: 502 })),
  () =>
    Promise.resolve(Response.json({ data: { ...fallback, schemaVersion: 2 } })),
  () => Promise.resolve(Response.json({ data: {} })),
  () =>
    Promise.resolve(Response.json({ error: { message: "Backend failure" } })),
  () => Promise.resolve(Response.json({ data: fallback }, { status: 201 })),
  () => Promise.reject(new DOMException("Timed out", "TimeoutError")),
])("reports a failure after exhausting Home API retries", async (reply) => {
  fetch.mockImplementation(reply);
  await expect(getHomeContent()).rejects.toMatchObject({
    message: expect.any(String),
  });
  expect(fetch).toHaveBeenCalledTimes(3);
});

it("retries a temporary failure and returns a valid HTTP 200 response", async () => {
  const liveDocument = structuredClone(fallback);
  liveDocument.content.plans[0].name = "Live API plan";
  fetch
    .mockRejectedValueOnce(new TypeError("Temporary network error"))
    .mockRejectedValueOnce(new TypeError("Temporary network error"))
    .mockResolvedValueOnce(Response.json({ data: liveDocument }));

  await expect(getHomeContent()).resolves.toEqual(liveDocument.content);
  expect(fetch).toHaveBeenCalledTimes(3);
});

it("cancels the retry delay when Home unmounts", async () => {
  const controller = new AbortController();
  fetch.mockRejectedValueOnce(new TypeError("Temporary network error"));
  const request = getHomeContent({ signal: controller.signal });
  await new Promise((resolve) => setTimeout(resolve, 0));
  controller.abort();
  await expect(request).rejects.toMatchObject({ name: "AbortError" });
  expect(fetch).toHaveBeenCalledOnce();
});

it("aborts an in-flight request when Home unmounts", async () => {
  let requestSignal;
  fetch.mockImplementation(
    (_url, { signal }) =>
      new Promise((_resolve, reject) => {
        requestSignal = signal;
        signal.addEventListener("abort", () => reject(signal.reason));
      }),
  );
  const { unmount } = renderHook(useHomeContent);
  unmount();
  expect(requestSignal.aborted).toBe(true);
});

it("ignores a late API response after Home unmounts", async () => {
  let resolveRequest;
  fetch.mockImplementation(
    () => new Promise((resolve) => (resolveRequest = resolve)),
  );
  const { result, unmount } = renderHook(useHomeContent);
  unmount();
  const response = Response.json({ data: fallback });
  const readBody = vi.spyOn(response, "json");
  resolveRequest(response);
  await waitFor(() => expect(readBody).toHaveBeenCalled());
  expect(result.current.content).toBeNull();
});

it.each([
  (content) => (content.featureCards = {}),
  (content) => (content.featureCards[0] = null),
  (content) => (content.featureCards[0].eyebrow = {}),
  (content) => (content.plans = {}),
  (content) => (content.plans[0].id = null),
  (content) => (content.plans[0].pricing = null),
  (content) => (content.plans[0].pricing.amount = "2500"),
  (content) => (content.plans[0].features = {}),
  (content) => (content.plans[0].features[0] = {}),
  (content) => (content.plans[0].isFeatured = 1),
  (content) => (content.plans[0].badge = {}),
  (content) => (content.policyNotes = {}),
  (content) => (content.policyNotes[0].text = {}),
  (content) => (content.founders = {}),
  (content) => (content.founders.title = null),
  (content) => (content.founders.founders = {}),
  (content) => (content.founders.founders[0] = null),
  (content) => (content.founders.founders[0].id = "1"),
  (content) => (content.founders.founders[0].name = null),
  (content) => (content.founders.founders[0].contact = null),
  (content) => (content.founders.founders[0].contact.phone = null),
  (content) => (content.founders.founders[0].isActive = 1),
  (content) => (content.founders.labels = null),
  (content) => (content.founders.labels.sectionBadge = null),
  (content) => (content.hero = null),
  (content) => (content.hero.description = null),
  (content) => (content.hero.actions = {}),
  (content) => (content.hero.actions[0] = null),
  (content) => (content.hero.actions[0].action = "unknown"),
  (content) => (content.hero.stats = {}),
  (content) => (content.hero.stats[0].value = null),
  (content) => (content.experienceSection.title = null),
  (content) => (content.plansSection.reserveButtonLabel = null),
  (content) => (content.conciergeSection.imageUrl = null),
  (content) => (content.conciergeSection.contacts = {}),
  (content) => (content.conciergeSection.contacts[0] = null),
  (content) => (content.conciergeSection.contacts[0].valueKey = "unknown"),
  (content) => (content.conciergeSection.contacts[0].kind = "unknown"),
  (content) => (content.conciergeSection.actions = {}),
  (content) => (content.conciergeSection.actions[0].action = null),
  (content) => (content.conciergeSection.actions[0].action = "unknown"),
  (content) => (content.contact = null),
  (content) => (content.contact.phoneNumber = null),
  (content) => (content.contact.callbackMessage = null),
  (content) => (content.contact.callbackMessage.introduction = null),
  (content) => (content.enquiryPopup.title = null),
  (content) => (content.callbackWidget = null),
  (content) => (content.callbackWidget.aria = null),
  (content) => (content.callbackWidget.fields.mobile = null),
  (content) => (content.callbackWidget.buttons.submit = null),
  (content) => (content.callbackWidget.messages.trustNote = null),
  (content) => (content.callbackWidget.calendar.label = null),
])("rejects malformed values that Home cannot render", (mutate) => {
  const document = structuredClone(fallback);
  mutate(document.content);
  expect(() => parseHomeContent(document)).toThrow(
    /Invalid Home content|home-content: missing/,
  );
});
