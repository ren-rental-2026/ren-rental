/*
 * @author Sathis Kumar Chandran <sathiskumarc0304@gmail.com>
 * GitHub: sathiskumar-c
 */
import { act, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("../../../src/services/admin/records.js", () => ({
  cancelAdminReservation: vi.fn(),
  getAdminInvoicesForReservation: vi.fn(),
  getAdminReservationById: vi.fn(),
  getAdminReservations: vi.fn(),
  markAdminReservationCompleted: vi.fn(),
}));

import {
  getAdminReservationById,
  getAdminReservations,
} from "../../../src/services/admin/records.js";
import { localAdminRecords } from "../../../src/services/admin/records-mock.js";
import Reservations from "../../../src/pages/admin/reservations/Reservations.jsx";

describe("reservation detail request errors", () => {
  beforeEach(() => {
    const reservation = localAdminRecords
      .reservations()
      .find(({ reservationId }) => reservationId === "REN-8842");
    vi.mocked(getAdminReservations).mockResolvedValue([reservation]);
    vi.mocked(getAdminReservationById).mockRejectedValue(
      new Error("Reservation details are unavailable."),
    );
  });

  it("shows an error when the selected reservation detail request fails", async () => {
    render(
      <Reservations initialReservationId="REN-8842" onNavigate={vi.fn()} />,
    );

    expect(
      await screen.findByRole("dialog", { name: /couldn’t complete/i }),
    ).toBeVisible();
    expect(getAdminReservationById).toHaveBeenCalledWith(
      "REN-8842",
      expect.any(AbortSignal),
    );
  });

  it("ignores a failed detail response after the preview unmounts", async () => {
    let rejectDetails;
    let requestSignal;
    vi.mocked(getAdminReservationById).mockImplementationOnce((_id, signal) => {
      requestSignal = signal;
      return new Promise((_, reject) => {
        rejectDetails = reject;
      });
    });
    const page = render(
      <Reservations initialReservationId="REN-8842" onNavigate={vi.fn()} />,
    );
    await waitFor(() => expect(rejectDetails).toBeTypeOf("function"));
    page.unmount();
    expect(requestSignal.aborted).toBe(true);
    await act(async () => rejectDetails(new Error("request aborted")));
  });

  it("derives reservation summary cards from legacy list arrays", async () => {
    const reservation = localAdminRecords
      .reservations()
      .find(({ reservationId }) => reservationId === "REN-8842");
    vi.mocked(getAdminReservations).mockResolvedValue([
      {
        ...reservation,
        status: "CONFIRMED",
        vehicleId: "vehicle-1",
        payment: { ...reservation.payment, securityDepositInRupees: 5000 },
        itinerary: { ...reservation.itinerary, pickupLocation: "Salem" },
      },
      {
        ...reservation,
        reservationId: "REN-8843",
        status: "CONFIRMED",
        vehicleId: "vehicle-1",
        payment: { ...reservation.payment, securityDepositInRupees: 2500 },
        itinerary: { ...reservation.itinerary, pickupLocation: "" },
      },
    ]);

    render(<Reservations onNavigate={vi.fn()} />);

    expect(await screen.findByText("1 Vehicle")).toBeInTheDocument();
    expect(screen.getByText("7,500")).toBeInTheDocument();
    expect(screen.getByText("Salem")).toBeInTheDocument();
  });
});
