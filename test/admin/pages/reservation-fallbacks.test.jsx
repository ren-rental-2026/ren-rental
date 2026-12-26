/*
 * @author Sathis Kumar Chandran <sathiskumarc0304@gmail.com>
 * GitHub: sathiskumar-c
 */
import { fireEvent, render, screen } from "@testing-library/react";
import { expect, it, vi } from "vitest";
import fixture from "../../../src/data/admin/fixtures/reservation-details.json";
import { beforeEach, afterEach } from "vitest";

beforeEach(() => vi.stubEnv("VITE_USE_MOCK_ADMIN_RECORDS", "true"));
afterEach(() => vi.unstubAllEnvs());

vi.mock("../../../src/data/admin/fixtures/customers.json", () => ({
  customers: [],
  default: { schemaVersion: 1, customers: [] },
}));
vi.mock("../../../src/data/admin/fixtures/vehicles.json", () => ({
  vehicles: [],
  default: { schemaVersion: 1, vehicles: [] },
}));
vi.mock(
  "../../../src/data/admin/fixtures/reservation-details.json",
  async (importOriginal) => {
    const original = await importOriginal();
    return {
      reservations: original.default.reservations.map((row, index) =>
        index === 0
          ? {
              ...row,
              driver: {},
              itinerary: {},
              pricing: {},
              payment: {},
              createdBy: undefined,
              referredBy: undefined,
              takenBy: undefined,
              selfDrive: undefined,
            }
          : row,
      ),
      default: {
        ...original.default,
        reservations: original.default.reservations.map((row, index) =>
          index === 0
            ? {
                ...row,
                driver: {},
                itinerary: {},
                pricing: {},
                payment: {},
                createdBy: undefined,
                referredBy: undefined,
                takenBy: undefined,
                selfDrive: undefined,
              }
            : row,
        ),
      },
    };
  },
);
vi.mock(
  "../../../src/data/admin/content/reservation-content.json",
  async (importOriginal) => {
    const original = await importOriginal();
    return {
      default: {
        ...original.default,
        content: {
          ...original.default.content,
          pricing: {},
          terrainProfiles: [],
          paymentModes: [],
        },
      },
    };
  },
);
vi.mock(
  "../../../src/data/admin/content/billing-content.json",
  async (importOriginal) => {
    const original = await importOriginal();
    return {
      default: {
        ...original.default,
        content: { ...original.default.content, billingSchemes: [] },
      },
    };
  },
);

it("opens an incomplete historical reservation using safe defaults", async () => {
  const Reservations = (
    await import("../../../src/pages/admin/reservations/ReservationIntake")
  ).default;
  const id = fixture.reservations[0].reservationId;
  render(<Reservations reservationId={id} />);
  expect(
    screen.getByRole("heading", { name: "Edit Reservation" }),
  ).toBeInTheDocument();
  fireEvent.click(
    await screen.findByRole("button", { name: /Preview Trip Sheet/ }),
  );
  expect(screen.getByRole("dialog")).toHaveTextContent(id);
  expect(screen.getByRole("dialog")).toHaveTextContent("Day Basis");
});
