/*
 * @author Sathis Kumar Chandran <sathiskumarc0304@gmail.com>
 * GitHub: sathiskumar-c
 */
import { describe, expect, it } from "vitest";
import admin from "../../../src/data/admin-content/admin-content.json";
import entities from "../../../src/data/entities.json";
import home from "../../../src/data/home-content/home-content-bundle.js";
import reservation from "../../../src/data/admin-content/reservation-content.json";
import finance from "../../../src/data/admin-content/finance-ui.json";
import { validateContentDocument } from "../../../src/data/content-validation";

describe("static data contracts", () => {
  const documents = import.meta.glob("../../../src/data/*.json", {
    eager: true,
    import: "default",
  });
  it.each(Object.entries(documents))(
    "validates the versioned JSON envelope for %s",
    (_path, document) => {
      expect(document.schemaVersion).toBe(1);
      expect(Object.keys(document).length).toBeGreaterThan(1);
      expect(JSON.parse(JSON.stringify(document))).toEqual(document);
    },
  );
  it.each(
    Object.entries(documents).filter(
      ([path]) =>
        !/entities|all-reservation-data|billing-history-data/.test(path),
    ),
  )("validates content fields in %s", (path, document) => {
    const name = path.split("/").at(-1).replace(".json", "");
    expect(validateContentDocument(name, document)).toBe(document);
  });
  it("rejects invalid content envelopes and missing required fields", () => {
    expect(() => validateContentDocument("admin-content", null)).toThrow(
      "schema version",
    );
    expect(() =>
      validateContentDocument("admin-content", { schemaVersion: 2 }),
    ).toThrow("schema version");
    expect(() =>
      validateContentDocument("admin-content", { schemaVersion: 1 }),
    ).toThrow("content object");
    expect(() =>
      validateContentDocument("all-reservation-ui", {
        schemaVersion: 1,
        ui: [],
      }),
    ).toThrow("content object");
    expect(() =>
      validateContentDocument("admin-content", {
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
  it("keeps the admin navigation internally consistent", () => {
    const paths = admin.content.navigationItems.map((item) => item.path);
    expect(new Set(paths).size).toBe(paths.length);
    expect(
      admin.content.navigationItems.every((item) => item.id && item.icon),
    ).toBe(true);
  });

  it("validates the Finance screen copy in the admin content contract", () => {
    expect(validateContentDocument("finance-ui", finance)).toBe(finance);
  });

  it("rejects finance UI content when a required header label is blank", () => {
    const invalidFinanceUi = structuredClone(finance);
    invalidFinanceUi.ui.header.title = "  ";
    expect(() =>
      validateContentDocument("finance-ui", invalidFinanceUi),
    ).toThrow("finance-ui: invalid header fields");
  });

  it("keeps shared entities uniquely addressable", () => {
    expect(
      new Set(entities.customers.map((item) => item.customerId)).size,
    ).toBe(entities.customers.length);
    expect(new Set(entities.vehicles.map((item) => item.vehicleId)).size).toBe(
      entities.vehicles.length,
    );
    expect(entities.vehicles).toHaveLength(1);
    expect(entities.vehicles[0]).toMatchObject({
      make: "Renault",
      model: "Triber",
      seatingCapacity: 7,
    });
  });

  it("contains the form configuration used by the intake screen", () => {
    const { vehicles } = admin.content;
    const vehicle = vehicles.find(
      ({ vehicleId }) => vehicleId === reservation.content.defaultVehicleId,
    );
    expect(vehicles).toHaveLength(1);
    expect(vehicle).toMatchObject({
      name: "Renault Triber - 2026 (7 Seater)",
      registrationNumber: "TN34MC7845",
      seatCount: 7,
      transmission: "Manual",
    });
    expect(reservation.content.terrainProfiles.length).toBeGreaterThan(0);
    expect(reservation.content.paymentModes.length).toBeGreaterThan(0);
    expect(home.content.plans.length).toBeGreaterThan(0);
  });
});
