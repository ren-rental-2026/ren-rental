import { describe, expect, it } from "vitest";
import admin from "../src/data/admin-content.json";
import entities from "../src/data/entities.json";
import home from "../src/data/home-content.json";
import reservation from "../src/data/reservation-content.json";

describe("static data contracts", () => {
  const documents = import.meta.glob("../src/data/*.json", {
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
  it("keeps the admin navigation internally consistent", () => {
    const paths = admin.content.navigationItems.map((item) => item.path);
    expect(new Set(paths).size).toBe(paths.length);
    expect(
      admin.content.navigationItems.every((item) => item.id && item.icon),
    ).toBe(true);
  });

  it("keeps shared entities uniquely addressable", () => {
    expect(
      new Set(entities.customers.map((item) => item.customerId)).size,
    ).toBe(entities.customers.length);
    expect(new Set(entities.vehicles.map((item) => item.vehicleId)).size).toBe(
      entities.vehicles.length,
    );
  });

  it("contains the form configuration used by the intake screen", () => {
    expect(reservation.content.vehicle.vehicleId).toEqual(expect.any(String));
    expect(reservation.content.vehicle.name).toContain("7 Seater");
    expect(reservation.content.terrainProfiles.length).toBeGreaterThan(0);
    expect(reservation.content.paymentModes.length).toBeGreaterThan(0);
    expect(home.content.plans.length).toBeGreaterThan(0);
  });
});
