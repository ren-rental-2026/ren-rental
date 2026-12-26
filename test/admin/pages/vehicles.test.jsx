/*
 * @author Sathis Kumar Chandran <sathiskumarc0304@gmail.com>
 * GitHub: sathiskumar-c
 */
import {
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import Vehicles from "../../../src/pages/admin/vehicles/Vehicles";
import reservationData from "../../../src/data/admin/fixtures/reservation-details.json";

const availableVehicle = {
  id: "vehicle-1",
  make: "Renault",
  model: "Triber",
  variant: "RXT",
  modelYear: 2026,
  seatCount: 7,
  registrationNumber: "TN 01 EL 0007",
  active: true,
  availability: "AVAILABLE",
  engine: "1.0L",
  transmission: "Manual",
  fuelType: "Petrol",
  createdAt: "2026-11-12T06:00:00.000Z",
  updatedAt: "2026-11-29T06:00:00.000Z",
  dailyRateRupees: 2850,
  imageUrl: "/images/fleet-test.jpg",
};
const rentedVehicle = {
  id: "vehicle-2",
  make: "Tata",
  model: "Punch",
  variant: null,
  modelYear: 2025,
  seatCount: 5,
  registrationNumber: "TN 38 BX 4410",
  availability: "ON_RENT",
};

function page(vehicles, totalPages = 1) {
  return Response.json({
    data: vehicles,
    pagination: { page: 1, pageSize: 12, total: vehicles.length, totalPages },
    history: {
      counts: {
        ALL: vehicles.length,
        AVAILABLE: vehicles.filter((v) => v.availability === "AVAILABLE")
          .length,
        ON_RENT: vehicles.filter((v) => v.availability === "ON_RENT").length,
      },
      months: [],
    },
  });
}

beforeEach(() => {
  vi.stubEnv("DEV", true);
  vi.stubEnv("VITE_USE_MOCK_ADMIN_RECORDS", "false");
});

// jsdom renders dialog elements but does not implement their native controls.
Object.defineProperties(HTMLDialogElement.prototype, {
  showModal: {
    configurable: true,
    value() {
      this.setAttribute("open", "");
    },
  },
  close: {
    configurable: true,
    value() {
      this.removeAttribute("open");
    },
  },
});

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

it("loads the local vehicle fixture without requesting the API when enabled", async () => {
  vi.stubEnv("VITE_USE_MOCK_ADMIN_RECORDS", "true");
  const booking = reservationData.reservations.find(
    ({ status, vehicleId }) =>
      status === "CONFIRMED" && vehicleId === "VEH-0001",
  );
  vi.spyOn(Date, "now").mockReturnValue(Date.parse(booking.pickupAt));
  const fetch = vi.fn();
  vi.stubGlobal("fetch", fetch);
  await import("../../../src/services/admin/records-mock.js");
  render(<Vehicles onNavigate={vi.fn()} />);

  expect(
    await screen.findByRole("heading", { name: /Renault Triber/ }),
  ).toBeInTheDocument();
  expect(screen.getByRole("img", { name: /Renault Triber/ })).toHaveAttribute(
    "src",
    "/images/renault-triber.png",
  );
  expect(
    screen.getByText("On Rent", { selector: '[data-availability="ON_RENT"]' }),
  ).toBeInTheDocument();
  expect(screen.getByText("₹2,500")).toBeInTheDocument();
  expect(
    screen.queryByRole("button", { name: "Edit", exact: true }),
  ).toBeNull();
  fireEvent.click(screen.getByRole("button", { name: "View Details" }));
  const details = within(
    screen.getByRole("dialog", { name: "Vehicle Details" }),
  );
  expect(details.getByText("Active")).toBeInTheDocument();
  expect(details.getByText("VEH-0001")).toBeInTheDocument();
  expect(fetch).not.toHaveBeenCalled();
});

it("loads all API vehicles once and reuses admin search and status filters", async () => {
  const fetch = vi.fn().mockResolvedValue(
    page([
      availableVehicle,
      {
        ...availableVehicle,
        id: "vehicle-3",
        registrationNumber: "TN 01 EL 0008",
        variant: "RXZ",
        imageUrl: undefined,
      },
      rentedVehicle,
    ]),
  );
  fetch.mockImplementation(async (url) => {
    const query = new URL(String(url), "http://localhost").searchParams;
    const all = [
      availableVehicle,
      {
        ...availableVehicle,
        id: "vehicle-3",
        registrationNumber: "TN 01 EL 0008",
        variant: "RXZ",
        imageUrl: undefined,
      },
      rentedVehicle,
    ];
    const rows = all.filter(
      (v) =>
        (!query.get("status") || v.availability === query.get("status")) &&
        (!query.get("search") ||
          [v.make, v.model, v.variant, v.registrationNumber]
            .join("")
            .toLowerCase()
            .replace(/\s/g, "")
            .includes(query.get("search").toLowerCase().replace(/\s/g, ""))),
    );
    return page(rows);
  });
  vi.stubGlobal("fetch", fetch);
  const onNavigate = vi.fn();
  render(<Vehicles onNavigate={onNavigate} />);

  expect(screen.getByRole("status")).toHaveTextContent("Loading vehicles");
  const addVehicle = screen.getByRole("button", { name: "Add New Car" });
  const initialUrl = window.location.href;
  expect(addVehicle).toBeEnabled();
  fireEvent.click(addVehicle);
  expect(onNavigate).toHaveBeenCalledWith("/admin/vehicles/new");
  expect(window.location.href).toBe(initialUrl);
  expect(screen.queryByRole("dialog")).toBeNull();
  expect(
    await screen.findByRole("img", { name: "Renault Triber RXT (2026)" }),
  ).toHaveAttribute("src", availableVehicle.imageUrl);
  expect(
    screen.getByRole("img", { name: "Renault Triber RXZ (2026)" }),
  ).toHaveAttribute("src", "/images/renault-triber.png");
  expect(screen.queryByRole("img", { name: /Tata Punch/ })).toBeNull();
  expect(screen.getAllByRole("article")).toHaveLength(3);
  expect(screen.getByText("—")).toBeInTheDocument();
  expect(
    screen.getByRole("navigation", { name: "Breadcrumb" }),
  ).toHaveTextContent("My Vehicles");
  expect(fetch).toHaveBeenCalledOnce();
  expect(fetch.mock.calls[0][0]).toContain("/vehicles");
  expect(fetch.mock.calls[0][0]).toContain("history=1");

  fireEvent.click(screen.getByRole("button", { name: /On Rent/ }));
  await waitFor(() => expect(screen.getAllByRole("article")).toHaveLength(1));
  expect(
    screen.getByRole("heading", { name: "Tata Punch (2025)" }),
  ).toBeInTheDocument();

  fireEvent.click(screen.getByRole("button", { name: /Available/ }));
  fireEvent.change(screen.getByRole("textbox", { name: /Search by vehicle/ }), {
    target: { value: "tn01el0007" },
  });
  await screen.findByText("TN 01 EL 0007");
  expect(screen.getAllByRole("article")).toHaveLength(1);
  expect(screen.getByText("TN 01 EL 0007")).toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: /On Rent/ }));
  expect(
    await screen.findByText("No vehicles match your filters."),
  ).toBeVisible();
  expect(fetch.mock.calls.length).toBeGreaterThan(1);
});

it("does not claim availability when the API omits the status", async () => {
  vi.stubGlobal(
    "fetch",
    vi
      .fn()
      .mockResolvedValue(page([{ ...rentedVehicle, availability: undefined }])),
  );
  render(<Vehicles />);
  expect(await screen.findByText("Status unavailable")).toBeInTheDocument();
  expect(screen.getByText("Rate unavailable")).toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: "View Details" }));
  const dialog = screen.getByRole("dialog", { name: "Vehicle Details" });
  expect(within(dialog).getByText("Rate unavailable")).toBeInTheDocument();
  const engine = within(dialog).getByText("Engine");
  expect(engine.nextElementSibling).toHaveTextContent("Not recorded");
  expect(
    within(dialog).queryByText("Estimated rental cost before extras"),
  ).toBeNull();
});

it("shows all available API vehicle details and actions in the dialog", async () => {
  const fetch = vi.fn().mockResolvedValue(page([availableVehicle]));
  vi.stubGlobal("fetch", fetch);
  render(<Vehicles />);
  expect(await screen.findByText("₹2,850")).toBeInTheDocument();
  expect(screen.queryByText("Estimated rental cost before extras")).toBeNull();
  fireEvent.click(screen.getByRole("button", { name: "View Details" }));
  const dialog = screen.getByRole("dialog", { name: "Vehicle Details" });
  expect(
    within(dialog).getByText("Estimated rental cost before extras"),
  ).toBeInTheDocument();
  expect(within(dialog).getByText("₹2,850 / day")).toBeInTheDocument();
  expect(
    within(dialog).getByText(availableVehicle.registrationNumber),
  ).toBeInTheDocument();
  for (const value of [
    "Renault",
    "Triber",
    "RXT",
    "2026",
    "7",
    "1.0L",
    "Manual",
    "Petrol",
    "vehicle-1",
    "12 Nov 2026",
    "29 Nov 2026",
  ]) {
    expect(
      within(dialog).getByText(value, { exact: true }),
    ).toBeInTheDocument();
  }
  expect(within(dialog).getByRole("img")).toHaveAttribute(
    "src",
    availableVehicle.imageUrl,
  );
  expect(
    within(dialog).getByRole("button", { name: "Edit Vehicle" }),
  ).toBeInTheDocument();
  expect(
    within(dialog).getByRole("button", { name: "Delete Vehicle" }),
  ).toBeInTheDocument();
  expect(dialog.querySelector("input")).toBeNull();
  expect(fetch).toHaveBeenCalledTimes(1);
  fireEvent(dialog, new Event("cancel", { cancelable: true }));
  expect(screen.queryByRole("dialog")).toBeNull();
  fireEvent.click(screen.getByRole("button", { name: "View Details" }));
  fireEvent.click(screen.getByRole("button", { name: "Close" }));
  expect(screen.queryByRole("dialog")).toBeNull();
});

it("shows an empty state when the API returns an empty fleet", async () => {
  vi.stubGlobal("fetch", vi.fn().mockResolvedValue(page([], 0)));
  render(<Vehicles />);
  expect(
    await screen.findByText("No vehicles are listed."),
  ).toBeInTheDocument();
});

it("keeps the API in production even when the mock flag is enabled", async () => {
  vi.stubEnv("DEV", false);
  vi.stubEnv("VITE_USE_MOCK_ADMIN_RECORDS", "true");
  vi.stubGlobal(
    "fetch",
    vi.fn().mockResolvedValue(Response.json({}, { status: 502 })),
  );
  render(<Vehicles />);
  expect(await screen.findByRole("dialog")).toHaveTextContent("HTTP 502");
  expect(screen.queryByRole("article")).toBeNull();
});
it("confirms vehicle deletion, handles errors and navigates to edit", async () => {
  const onNavigate = vi.fn();
  const fetch = vi
    .fn()
    .mockResolvedValueOnce(page([availableVehicle]))
    .mockResolvedValueOnce(
      Response.json(
        { error: { message: "Active reservation" } },
        { status: 409 },
      ),
    )
    .mockResolvedValueOnce(new Response(null, { status: 204 }))
    .mockResolvedValueOnce(page([]));
  vi.stubGlobal("fetch", fetch);
  render(<Vehicles onNavigate={onNavigate} />);
  fireEvent.click(await screen.findByRole("button", { name: "View Details" }));
  fireEvent.click(screen.getByRole("button", { name: "Delete Vehicle" }));
  let confirm = screen.getByRole("alertdialog");
  fireEvent.click(within(confirm).getByRole("button", { name: "Cancel" }));
  expect(screen.queryByRole("alertdialog")).toBeNull();
  fireEvent.click(screen.getByRole("button", { name: "Delete Vehicle" }));
  confirm = screen.getByRole("alertdialog");
  fireEvent.click(
    within(confirm).getByRole("button", { name: "Delete Vehicle" }),
  );
  expect(await within(confirm).findByRole("alert")).toHaveTextContent(
    "Active reservation",
  );
  fireEvent.click(
    within(confirm).getByRole("button", { name: "Delete Vehicle" }),
  );
  expect(
    await screen.findByText("No vehicles are listed."),
  ).toBeInTheDocument();
  expect(fetch.mock.calls[2][1].method).toBe("DELETE");
});

it("opens the edit page from vehicle details", async () => {
  vi.stubGlobal("fetch", vi.fn().mockResolvedValue(page([availableVehicle])));
  const onNavigate = vi.fn();
  render(<Vehicles onNavigate={onNavigate} />);
  fireEvent.click(await screen.findByRole("button", { name: "View Details" }));
  fireEvent.click(screen.getByRole("button", { name: "Edit Vehicle" }));
  expect(onNavigate).toHaveBeenCalledWith("/admin/vehicles/vehicle-1/edit");
  expect(screen.queryByRole("dialog")).toBeNull();
});
it("handles confirmation escape and generic deletion failures", async () => {
  vi.stubGlobal("fetch", vi.fn().mockResolvedValue(page([availableVehicle])));
  render(<Vehicles onNavigate={vi.fn()} />);
  fireEvent.click(await screen.findByRole("button", { name: "View Details" }));
  fireEvent.click(screen.getByRole("button", { name: "Delete Vehicle" }));
  const confirm = screen.getByRole("alertdialog");
  fireEvent(confirm, new Event("cancel", { cancelable: true }));
  expect(screen.queryByRole("alertdialog")).toBeNull();
});

it("keeps the details open while deletion fails", async () => {
  const { default: VehicleDetailsDialog } =
    await import("../../../src/pages/admin/vehicles/VehicleDetailsDialog.jsx");
  const { localAdminContent } =
    await import("../../../src/data/admin/content/admin-content-bundle.js");
  render(
    <VehicleDetailsDialog
      vehicle={availableVehicle}
      title="Triber"
      copy={localAdminContent.content.screens.vehicles.details}
      pricing={{ label: "Rate", amount: "₹2500" }}
      onClose={vi.fn()}
      onEdit={vi.fn()}
      onDelete={vi.fn().mockRejectedValue(new Error())}
    />,
  );
  fireEvent.click(screen.getByRole("button", { name: "Delete Vehicle" }));
  const confirm = screen.getByRole("alertdialog");
  fireEvent.click(
    within(confirm).getByRole("button", { name: "Delete Vehicle" }),
  );
  expect(await within(confirm).findByRole("alert")).toHaveTextContent(
    "Could not delete vehicle.",
  );
});
it("uses the local delete path when mock records are enabled", async () => {
  vi.stubEnv("VITE_USE_MOCK_ADMIN_RECORDS", "true");
  render(<Vehicles onNavigate={vi.fn()} />);
  fireEvent.click(await screen.findByRole("button", { name: "View Details" }));
  fireEvent.click(screen.getByRole("button", { name: "Delete Vehicle" }));
  fireEvent.click(
    within(screen.getByRole("alertdialog")).getByRole("button", {
      name: "Delete Vehicle",
    }),
  );
  expect(
    await screen.findByText("No vehicles are listed."),
  ).toBeInTheDocument();
});

it("keeps the parent open during confirmation", async () => {
  vi.stubGlobal("fetch", vi.fn().mockResolvedValue(page([availableVehicle])));
  render(<Vehicles onNavigate={vi.fn()} />);
  fireEvent.click(await screen.findByRole("button", { name: "View Details" }));
  const parent = screen.getByRole("dialog", { name: "Vehicle Details" });
  fireEvent.click(screen.getByRole("button", { name: "Delete Vehicle" }));
  fireEvent(parent, new Event("cancel", { cancelable: true }));
  expect(parent).toBeInTheDocument();
});
it("reports unknown local vehicle IDs", async () => {
  const { updateLocalMockVehicle, deleteLocalMockVehicle } =
    await import("../../../src/services/admin/records-mock.js");
  expect(() => updateLocalMockVehicle("missing", {})).toThrow(
    "could not be found",
  );
  expect(() => deleteLocalMockVehicle("missing")).toThrow("could not be found");
});
it("prevents dismissing confirmation while deletion is pending", async () => {
  let reject;
  const { default: VehicleDetailsDialog } =
    await import("../../../src/pages/admin/vehicles/VehicleDetailsDialog.jsx");
  const { localAdminContent } =
    await import("../../../src/data/admin/content/admin-content-bundle.js");
  render(
    <VehicleDetailsDialog
      vehicle={availableVehicle}
      title="Triber"
      copy={localAdminContent.content.screens.vehicles.details}
      pricing={{ label: "Rate", amount: "₹2500" }}
      onClose={vi.fn()}
      onEdit={vi.fn()}
      onDelete={() =>
        new Promise((_, fail) => {
          reject = fail;
        })
      }
    />,
  );
  fireEvent.click(screen.getByRole("button", { name: "Delete Vehicle" }));
  const confirm = screen.getByRole("alertdialog");
  fireEvent.click(
    within(confirm).getByRole("button", { name: "Delete Vehicle" }),
  );
  fireEvent(confirm, new Event("cancel", { cancelable: true }));
  expect(confirm).toBeInTheDocument();
  reject(new Error("Failed"));
  expect(await within(confirm).findByRole("alert")).toHaveTextContent("Failed");
});
