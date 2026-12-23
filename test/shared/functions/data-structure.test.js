/*
 * @author Sathis Kumar Chandran <sathiskumarc0304@gmail.com>
 * GitHub: sathiskumar-c
 */
import { describe, expect, it } from "vitest";
import admin from "../../../src/data/admin/content/admin-shell-content.json";
import customers from "../../../src/data/admin/fixtures/customers.json";
import vehicles from "../../../src/data/admin/fixtures/vehicles.json";
import home from "../../../src/data/home/content/home-content-bundle.js";
import reservation from "../../../src/data/admin/content/reservation-content.json";
import finance from "../../../src/data/admin/content/finance-content.json";
import { validateContentDocument } from "../../../src/data/shared/validation/content-document-validation.js";

describe("static data contracts", () => {
  it("rejects missing required content and invalid finance headers", () => {
    expect(() =>
      validateContentDocument("settings-content", {
        schemaVersion: 1,
        content: { tabs: [] },
      }),
    ).toThrow("missing tabs");
    expect(() =>
      validateContentDocument("settings-content", {
        schemaVersion: 1,
        content: { tabs: "" },
      }),
    ).toThrow("missing tabs");
    expect(() =>
      validateContentDocument("finance-content", {
        ...finance,
        ui: { ...finance.ui, header: { ...finance.ui.header, title: null } },
      }),
    ).toThrow("invalid header fields");
    expect(() =>
      validateContentDocument("settings-content", {
        schemaVersion: 1,
        content: [],
      }),
    ).toThrow("missing content object");
  });
  const adminContentDocuments = import.meta.glob(
    "../../../src/data/admin/content/*.json",
    { eager: true, import: "default" },
  );
  const adminFixtures = import.meta.glob(
    "../../../src/data/admin/fixtures/*.json",
    { eager: true, import: "default" },
  );
  const versionedDocuments = { ...adminContentDocuments, ...adminFixtures };

  it.each(Object.entries(versionedDocuments))(
    "validates the versioned JSON envelope for %s",
    (_path, document) => {
      expect(document.schemaVersion).toBe(1);
      expect(Object.keys(document).length).toBeGreaterThan(1);
      expect(JSON.parse(JSON.stringify(document))).toEqual(document);
    },
  );

  it.each(Object.entries(adminContentDocuments))(
    "validates content fields in %s",
    (path, document) => {
      const name = path.split("/").at(-1).replace(".json", "");
      expect(validateContentDocument(name, document)).toBe(document);
    },
  );

  it("rejects invalid content envelopes and missing required fields", () => {
    expect(() => validateContentDocument("admin-shell-content", null)).toThrow(
      "schema version",
    );
    expect(() =>
      validateContentDocument("admin-shell-content", { schemaVersion: 2 }),
    ).toThrow("schema version");
    expect(() =>
      validateContentDocument("admin-shell-content", { schemaVersion: 1 }),
    ).toThrow("content object");
    expect(() =>
      validateContentDocument("reservation-history-content", {
        schemaVersion: 1,
        ui: [],
      }),
    ).toThrow("content object");
    expect(() =>
      validateContentDocument("admin-shell-content", {
        schemaVersion: 1,
        content: { brandName: "" },
      }),
    ).toThrow("brandName");
    expect(() =>
      validateContentDocument("home-content", {
        schemaVersion: 1,
        content: { featureCards: [] },
      }),
    ).toThrow("featureCards");
    expect(
      validateContentDocument("custom-content", {
        schemaVersion: 1,
        content: {},
      }),
    ).toEqual({ schemaVersion: 1, content: {} });
  });

  it("validates the assembled Home content fallback", () => {
    expect(validateContentDocument("home-content", home)).toBe(home);
  });

  it("keeps the admin navigation internally consistent", () => {
    const paths = admin.content.navigationItems.map((item) => item.path);
    expect(new Set(paths).size).toBe(paths.length);
    expect(
      admin.content.navigationItems.every((item) => item.id && item.icon),
    ).toBe(true);
  });

  it("validates the Finance screen copy in the admin content contract", () => {
    expect(validateContentDocument("finance-content", finance)).toBe(finance);
  });

  it("rejects finance content when a required header label is blank", () => {
    const invalidFinanceContent = structuredClone(finance);
    invalidFinanceContent.ui.header.title = "  ";
    expect(() =>
      validateContentDocument("finance-content", invalidFinanceContent),
    ).toThrow("finance-content: invalid header fields");
  });

  it("keeps customer and vehicle fixtures uniquely addressable", () => {
    expect(
      new Set(customers.customers.map((item) => item.customerId)).size,
    ).toBe(customers.customers.length);
    expect(new Set(vehicles.vehicles.map((item) => item.vehicleId)).size).toBe(
      vehicles.vehicles.length,
    );
    expect(vehicles.vehicles).toHaveLength(1);
    expect(vehicles.vehicles[0]).toMatchObject({
      make: "Renault",
      model: "Triber",
      seatingCapacity: 7,
    });
  });

  it("contains the form configuration used by the intake screen", () => {
    const { vehicles: adminVehicles } = admin.content;
    const vehicle = adminVehicles.find(
      ({ vehicleId }) => vehicleId === reservation.content.defaultVehicleId,
    );
    expect(adminVehicles).toHaveLength(1);
    expect(vehicle).toMatchObject({
      name: "Renault Triber Techno (2026)",
      registrationNumber: "TN34MC7845",
      seatCount: 7,
      transmission: "5-speed manual",
    });
    expect(reservation.content.terrainProfiles.length).toBeGreaterThan(0);
    expect(reservation.content.paymentModes.length).toBeGreaterThan(0);
    expect(home.content.plans.length).toBeGreaterThan(0);
  });
});
