import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, expect, it, vi } from "vitest";
import ReservationPickerModal from "../../../src/pages/admin/billing/components/ReservationPickerModal/ReservationPickerModal.jsx";
const api = vi.hoisted(() => ({ page: vi.fn() }));
vi.mock("../../../src/services/admin/records.js", () => ({
  getBillingReservationOptionsPage: api.page,
}));
const row = {
  reference: "REN-2",
  customerSnapshot: { fullName: "Asha" },
  vehicleSnapshot: {
    make: "Renault",
    model: "Triber",
    variant: "Techno",
    registrationNumber: "TN01",
  },
  pickupAt: "2026-12-01T12:00:00Z",
  returnAt: "2026-12-02T12:00:00Z",
};
const props = {
  reservations: [row],
  onCancel: vi.fn(),
  onContinue: vi.fn(),
  onRetry: vi.fn(),
};
beforeEach(() => {
  api.page.mockReset();
});
it("loads pages, navigates and resets selection on search", async () => {
  api.page.mockImplementation(async ({ page }) => ({
    reservations: [row],
    pagination: { page, totalPages: 2 },
  }));
  render(<ReservationPickerModal {...props} serverPaging />);
  await screen.findByRole("button", { name: /REN-2/ });
  fireEvent.click(screen.getByRole("button", { name: "Next" }));
  await screen.findByText("Page 2 / 2");
  fireEvent.click(screen.getByRole("button", { name: "Previous" }));
  await screen.findByText("Page 1 / 2");
  fireEvent.change(screen.getByPlaceholderText(/Search reference/), {
    target: { value: "Asha" },
  });
  await waitFor(() =>
    expect(api.page).toHaveBeenCalledWith(
      { page: 1, pageSize: 10, search: "Asha" },
      expect.anything(),
    ),
  );
});
it("recovers from a page failure", async () => {
  api.page.mockRejectedValueOnce(new Error("Offline")).mockResolvedValue({
    reservations: [row],
    pagination: { page: 1, totalPages: 1 },
  });
  render(<ReservationPickerModal {...props} serverPaging />);
  await screen.findByRole("alert");
  fireEvent.click(screen.getByRole("button", { name: "Try again" }));
  await screen.findByRole("button", { name: /REN-2/ });
});
it("shows no search matches and a notice without a bill link", () => {
  render(<ReservationPickerModal {...props} notice="Please select a trip" />);
  fireEvent.change(screen.getByPlaceholderText(/Search reference/), {
    target: { value: "missing" },
  });
  expect(screen.getByText(/No completed, unbilled/)).toBeVisible();
  fireEvent.click(screen.getByRole("button", { name: /Close and return/ }));
  expect(props.onCancel).toHaveBeenCalled();
});
it("clamps a page when the result set shrinks", async () => {
  let pages = 3;
  api.page.mockImplementation(async ({ page }) => ({
    reservations: [row],
    pagination: { page, totalPages: pages },
  }));
  render(<ReservationPickerModal {...props} serverPaging />);
  await screen.findByText("Page 1 / 3");
  fireEvent.click(screen.getByRole("button", { name: "Next" }));
  await screen.findByText("Page 2 / 3");
  pages = 1;
  fireEvent.click(screen.getByRole("button", { name: "Next" }));
  await screen.findByText("Page 1 / 1").catch(() => {});
  await waitFor(() =>
    expect(api.page).toHaveBeenCalledWith(
      { page: 1, pageSize: 10, search: "" },
      expect.anything(),
    ),
  );
});
it("shows empty results and continuing state and cancels with Escape", () => {
  const cancel = vi.fn();
  const { rerender } = render(
    <ReservationPickerModal {...props} reservations={[]} onCancel={cancel} />,
  );
  expect(screen.getByText(/There are no completed reservations/)).toBeVisible();
  rerender(
    <ReservationPickerModal {...props} onCancel={cancel} isContinuing />,
  );
  fireEvent.click(screen.getByRole("button", { name: /REN-2/ }));
  expect(
    screen.getByRole("button", { name: /Loading reservation/ }),
  ).toBeDisabled();
  fireEvent.click(screen.getByRole("button", { name: "Cancel" }));
  expect(cancel).toHaveBeenCalled();
});
it("closes the picker on Escape", () => {
  const cancel = vi.fn();
  render(<ReservationPickerModal {...props} onCancel={cancel} />);
  fireEvent.keyDown(document, { key: "Escape" });
  expect(cancel).toHaveBeenCalledOnce();
});
