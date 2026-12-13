/*
 * @author Sathis Kumar Chandran <sathiskumarc0304@gmail.com>
 * GitHub: sathiskumar-c
 */
import { fireEvent, render, screen } from "@testing-library/react";
import { expect, it, vi } from "vitest";
import ReservationPickerModal from "../../../src/pages/admin/billing/components/ReservationPickerModal/ReservationPickerModal.jsx";

const reservation = {
  reference: "REN-1",
  status: "COMPLETED",
  pickupAt: "invalid",
  returnAt: null,
};

it("selects sparse reservation rows and shows the safe customer and vehicle labels", () => {
  const onContinue = vi.fn();
  render(
    <ReservationPickerModal
      reservations={[reservation]}
      onContinue={onContinue}
      onCancel={vi.fn()}
      onRetry={vi.fn()}
    />,
  );
  const row = screen.getByRole("button", { name: /REN-1/ });
  expect(row).toHaveTextContent("Customer details unavailable");
  expect(row).toHaveTextContent("Vehicle details unavailable");
  expect(row).toHaveTextContent("Not available");
  fireEvent.change(
    screen.getByPlaceholderText("Search reference, customer, or vehicle"),
    {
      target: { value: "REN-1" },
    },
  );
  fireEvent.keyDown(document, { key: "Enter" });
  fireEvent.click(row);
  expect(row).toHaveAttribute("aria-pressed", "true");
  fireEvent.click(screen.getByRole("button", { name: /Continue/ }));
  expect(onContinue).toHaveBeenCalledWith(reservation);
});

it("uses a vehicle name fallback and opens an existing bill from a notice", () => {
  const onCancel = vi.fn();
  render(
    <ReservationPickerModal
      reservations={[
        {
          ...reservation,
          customerSnapshot: { fullName: "Guest" },
          vehicleSnapshot: { name: "Fleet Car" },
        },
      ]}
      notice="This trip already has a bill."
      existingBillPath="/admin/invoices/reservation/REN-1"
      onContinue={vi.fn()}
      onCancel={onCancel}
      onRetry={vi.fn()}
    />,
  );
  fireEvent.change(
    screen.getByPlaceholderText("Search reference, customer, or vehicle"),
    {
      target: { value: "guest" },
    },
  );
  expect(screen.getByRole("button", { name: /REN-1/ })).toHaveTextContent(
    "Fleet Car",
  );
  fireEvent.click(screen.getByRole("button", { name: "View bill" }));
  expect(onCancel).toHaveBeenCalledWith("/admin/invoices/reservation/REN-1");
});

it("renders loading and API error states with retry", () => {
  const retry = vi.fn();
  const { rerender } = render(
    <ReservationPickerModal
      reservations={[]}
      isLoading
      onContinue={vi.fn()}
      onCancel={vi.fn()}
      onRetry={retry}
    />,
  );
  expect(screen.getByRole("status")).toHaveTextContent(
    "Loading completed reservations",
  );
  rerender(
    <ReservationPickerModal
      reservations={[]}
      error="Service unavailable"
      onContinue={vi.fn()}
      onCancel={vi.fn()}
      onRetry={retry}
    />,
  );
  expect(screen.getByRole("alert")).toHaveTextContent("Service unavailable");
  fireEvent.click(screen.getByRole("button", { name: "Try again" }));
  expect(retry).toHaveBeenCalledOnce();
});
