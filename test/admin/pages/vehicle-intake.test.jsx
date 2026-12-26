/*
 * @author Sathis Kumar Chandran <sathiskumarc0304@gmail.com>
 * GitHub: sathiskumar-c
 */
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { AdminContentContext } from "../../../src/pages/admin/shared/admin-content-context.js";
import VehicleIntake from "../../../src/pages/admin/vehicles/VehicleIntake.jsx";
import form from "../../../src/data/admin/content/vehicle-intake-content.json";
import {
  getVehicleEditPath,
  getAdminRoute,
  canonicalizeAdminPath,
} from "../../../src/pages/admin/admin-routes.js";
import { getLoadingHeader } from "../../../src/pages/admin/shared/admin-loading-header.js";
import { localAdminContent } from "../../../src/data/admin/content/admin-content-bundle.js";

const vehicle = {
  id: "vehicle-1",
  make: "Renault",
  model: "Triber",
  variant: "Techno",
  modelYear: 2026,
  registrationNumber: "TN01EL0007",
  seatCount: 7,
  transmission: "Manual",
  fuelType: "Petrol",
  dailyRateRupees: 2500,
};
const formResponse = () => Response.json({ content: form.content });
beforeEach(() => {
  vi.stubEnv("DEV", true);
  vi.stubEnv("VITE_USE_MOCK_ADMIN_RECORDS", "false");
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

it("resolves vehicle edit navigation and loading headers", () => {
  const path = getVehicleEditPath("id-1");
  expect(path).toBe("/admin/vehicles/id-1/edit");
  expect(getAdminRoute(path, {})).toEqual({
    page: "vehicle-intake",
    vehicleId: "id-1",
  });
  expect(canonicalizeAdminPath("/admin/reservations/edit/R1")).toBe(
    "/admin/reservations/R1/edit",
  );
  expect(
    getLoadingHeader(localAdminContent.content, "vehicle-intake", true).header
      .title,
  ).toBe("Edit Vehicle");
  expect(getLoadingHeader({}, "missing")).toBeNull();
});

it("loads and edits a vehicle with a partial PATCH", async () => {
  const fetch = vi.fn().mockImplementation((url, options) => {
    if (url.endsWith("/forms/vehicle")) return Promise.resolve(formResponse());
    if (options.method === "PATCH")
      return Promise.resolve(Response.json({ data: vehicle }));
    return Promise.resolve(Response.json({ data: vehicle }));
  });
  vi.stubGlobal("fetch", fetch);
  const navigate = vi.fn();
  render(<VehicleIntake vehicleId="vehicle-1" onNavigate={navigate} />);
  const save = await screen.findByRole("button", { name: "Save Changes" });
  expect(save).toBeDisabled();
  fireEvent.change(screen.getByLabelText("Model"), {
    target: { value: "Triber X" },
  });
  expect(save).toBeEnabled();
  fireEvent.click(save);
  await waitFor(() => expect(navigate).toHaveBeenCalledWith("/admin/vehicles"));
  const patch = fetch.mock.calls.find(
    ([, options]) => options.method === "PATCH",
  );
  expect(JSON.parse(patch[1].body)).toEqual({ model: "Triber X" });
});

it("handles form errors, retries and cancels", async () => {
  const fetch = vi
    .fn()
    .mockResolvedValueOnce(Response.json({ content: {} }))
    .mockResolvedValueOnce(formResponse());
  vi.stubGlobal("fetch", fetch);
  const navigate = vi.fn();
  render(
    <AdminContentContext.Provider
      value={{
        ...localAdminContent.content,
        contextPreferences: { staffId: "staff-1" },
      }}
    >
      <VehicleIntake onNavigate={navigate} />
    </AdminContentContext.Provider>,
  );
  await screen.findByText("We couldn’t complete that request.", {
    exact: false,
  });
  fireEvent.click(await screen.findByRole("button", { name: /try again/i }));
  const save = await screen.findByRole("button", { name: "Save Vehicle" });
  expect(save).toBeDisabled();
  fireEvent.change(screen.getByLabelText("Make"), {
    target: { value: "Renault" },
  });
  fireEvent.click(save);
  expect(await screen.findByRole("alert")).toHaveTextContent(
    form.content.messages.invalid,
  );
  fireEvent.click(screen.getByRole("button", { name: "Cancel" }));
  expect(navigate).toHaveBeenCalledWith("/admin/vehicles");
});

it("creates a vehicle across tabs and shows save failures", async () => {
  const fetch = vi.fn().mockImplementation((url) => {
    if (url.endsWith("/forms/vehicle")) return Promise.resolve(formResponse());
    return Promise.resolve(
      Response.json(
        { error: { message: "Duplicate registration" } },
        { status: 409 },
      ),
    );
  });
  vi.stubGlobal("fetch", fetch);
  render(
    <AdminContentContext.Provider
      value={{
        ...localAdminContent.content,
        contextPreferences: { staffId: "staff-1" },
      }}
    >
      <VehicleIntake onNavigate={vi.fn()} />
    </AdminContentContext.Provider>,
  );
  const save = await screen.findByRole("button", { name: "Save Vehicle" });
  for (const [label, value] of [
    ["Make", "Renault"],
    ["Model", "Triber"],
    ["Model year", "2026"],
    ["Registration number", "TN01EL0007"],
    ["Seating capacity", "7"],
  ]) {
    fireEvent.change(screen.getByLabelText(label), { target: { value } });
  }
  fireEvent.click(screen.getByRole("tab", { name: "Specifications" }));
  fireEvent.click(screen.getByRole("button", { name: /Transmission/ }));
  fireEvent.click(screen.getByRole("option", { name: "Manual" }));
  fireEvent.click(screen.getByRole("button", { name: /Fuel type/ }));
  fireEvent.click(screen.getByRole("option", { name: "Petrol" }));
  fireEvent.click(screen.getByRole("tab", { name: "Rental Pricing" }));
  fireEvent.change(screen.getByLabelText(/Daily rate/), {
    target: { value: "2500" },
  });
  fireEvent.click(save);
  expect(await screen.findByRole("alert")).toHaveTextContent(
    "Duplicate registration",
  );
  expect(fetch.mock.calls.at(-1)[1].method).toBe("POST");
});
it("loads legacy transmissions and reports missing records", async () => {
  const fetch = vi.fn().mockImplementation((url) =>
    Promise.resolve(
      url.endsWith("/forms/vehicle")
        ? formResponse()
        : Response.json({
            data: {
              ...vehicle,
              transmission: "6-speed automatic",
              extra: {},
              imageUrl: null,
            },
          }),
    ),
  );
  vi.stubGlobal("fetch", fetch);
  const view = render(
    <VehicleIntake vehicleId="vehicle-1" onNavigate={vi.fn()} />,
  );
  await screen.findByRole("button", { name: "Save Changes" });
  fireEvent.click(screen.getByRole("tab", { name: "Specifications" }));
  expect(
    screen.getByRole("button", { name: /Transmission/ }),
  ).toHaveTextContent("Automatic");
  view.unmount();
  fetch.mockImplementation((url) =>
    Promise.resolve(
      url.endsWith("/forms/vehicle")
        ? formResponse()
        : Response.json({ data: null }),
    ),
  );
  render(<VehicleIntake vehicleId="missing" onNavigate={vi.fn()} />);
  expect(
    await screen.findByText(/We couldn’t complete that request/),
  ).toBeInTheDocument();
});

it("validates numeric, select and URL fields and previews a photo", async () => {
  vi.stubGlobal("fetch", vi.fn().mockResolvedValue(formResponse()));
  render(
    <AdminContentContext.Provider
      value={{
        ...localAdminContent.content,
        contextPreferences: { staffId: "staff-1" },
      }}
    >
      <VehicleIntake onNavigate={vi.fn()} />
    </AdminContentContext.Provider>,
  );
  const save = await screen.findByRole("button", { name: "Save Vehicle" });
  for (const [label, value] of [
    ["Make", "Renault"],
    ["Model", "Triber"],
    ["Model year", "2026"],
    ["Registration number", "TN01EL0007"],
    ["Seating capacity", "7"],
  ]) {
    fireEvent.change(screen.getByLabelText(label), { target: { value } });
  }
  fireEvent.change(screen.getByLabelText("Make"), {
    target: { value: "<script>" },
  });
  fireEvent.click(save);
  expect(await screen.findByRole("alert")).toBeInTheDocument();
  fireEvent.change(screen.getByLabelText("Make"), {
    target: { value: "Renault" },
  });
  fireEvent.change(screen.getByLabelText("Registration number"), {
    target: { value: "TN01@TEST" },
  });
  fireEvent.click(save);
  expect(await screen.findByRole("alert")).toBeInTheDocument();
  fireEvent.change(screen.getByLabelText("Registration number"), {
    target: { value: "TN01EL0007" },
  });
  fireEvent.click(screen.getByRole("tab", { name: "Specifications" }));
  fireEvent.click(screen.getByRole("button", { name: /Transmission/ }));
  fireEvent.click(screen.getByRole("option", { name: "Manual" }));
  fireEvent.click(screen.getByRole("button", { name: /Fuel type/ }));
  fireEvent.click(screen.getByRole("option", { name: "Petrol" }));
  fireEvent.click(screen.getByRole("tab", { name: "Rental Pricing" }));
  fireEvent.change(screen.getByLabelText(/Daily rate/), {
    target: { value: "0" },
  });
  fireEvent.click(save);
  expect(await screen.findByRole("alert")).toBeInTheDocument();
  fireEvent.change(screen.getByLabelText(/Daily rate/), {
    target: { value: "2500" },
  });
  fireEvent.click(screen.getByRole("tab", { name: "Vehicle Photo" }));
  fireEvent.change(screen.getByLabelText("Photo URL"), {
    target: { value: "invalid" },
  });
  fireEvent.click(save);
  expect(await screen.findByRole("alert")).toBeInTheDocument();
  fireEvent.change(screen.getByLabelText("Photo URL"), {
    target: { value: "ftp://example.com" },
  });
  fireEvent.click(save);
  expect(await screen.findByRole("alert")).toBeInTheDocument();
  fireEvent.change(screen.getByLabelText("Photo URL"), {
    target: { value: "https://example.com/car.jpg" },
  });
  expect(
    screen.getByRole("img", { name: /Vehicle photo preview/ }),
  ).toBeInTheDocument();
  fireEvent.click(save);
  await waitFor(() => expect(fetch).toHaveBeenCalledTimes(2));
});

it("handles local mock edits and missing mock vehicles", async () => {
  vi.stubEnv("VITE_USE_MOCK_ADMIN_RECORDS", "true");
  vi.stubGlobal("fetch", vi.fn().mockResolvedValue(formResponse()));
  const navigate = vi.fn();
  const view = render(
    <VehicleIntake vehicleId="VEH-0001" onNavigate={navigate} />,
  );
  await screen.findByRole("button", { name: "Save Changes" });
  fireEvent.change(screen.getByLabelText("Model"), {
    target: { value: "Triber Updated" },
  });
  fireEvent.click(screen.getByRole("button", { name: "Save Changes" }));
  await waitFor(() => expect(navigate).toHaveBeenCalledWith("/admin/vehicles"));
  view.unmount();
  render(<VehicleIntake vehicleId="missing" onNavigate={navigate} />);
  expect(
    await screen.findByText(/We couldn’t complete that request/),
  ).toBeInTheDocument();
});
it("covers canceled requests and absent transmission values", async () => {
  let rejectForm, rejectVehicle;
  const fetch = vi.fn().mockImplementation(
    (url) =>
      new Promise((_, reject) => {
        if (url.endsWith("/forms/vehicle")) rejectForm = reject;
        else rejectVehicle = reject;
      }),
  );
  vi.stubGlobal("fetch", fetch);
  const view = render(
    <VehicleIntake vehicleId="vehicle-1" onNavigate={vi.fn()} />,
  );
  view.unmount();
  rejectForm(new Error("aborted"));
  rejectVehicle(new Error("aborted"));
  await Promise.resolve();
  fetch.mockImplementation((url) =>
    Promise.resolve(
      url.endsWith("/forms/vehicle")
        ? formResponse()
        : Response.json({ data: { ...vehicle, transmission: null } }),
    ),
  );
  render(<VehicleIntake vehicleId="vehicle-1" onNavigate={vi.fn()} />);
  await screen.findByRole("button", { name: "Save Changes" });
});
it("saves a new vehicle successfully and handles unclassified save errors", async () => {
  const fetch = vi.fn().mockImplementation((url) => {
    if (url.endsWith("/forms/vehicle")) return Promise.resolve(formResponse());
    return Promise.resolve(Response.json({ data: vehicle }, { status: 201 }));
  });
  vi.stubGlobal("fetch", fetch);
  const navigate = vi.fn();
  render(
    <AdminContentContext.Provider
      value={{
        ...localAdminContent.content,
        contextPreferences: { staffId: "staff-1" },
      }}
    >
      <VehicleIntake onNavigate={navigate} />
    </AdminContentContext.Provider>,
  );
  const save = await screen.findByRole("button", { name: "Save Vehicle" });
  for (const [label, value] of [
    ["Make", "Renault"],
    ["Model", "Triber"],
    ["Model year", "2026"],
    ["Registration number", "TN01EL0007"],
    ["Seating capacity", "7"],
  ]) {
    fireEvent.change(screen.getByLabelText(label), { target: { value } });
  }
  fireEvent.click(screen.getByRole("tab", { name: "Specifications" }));
  fireEvent.click(screen.getByRole("button", { name: /Transmission/ }));
  fireEvent.click(screen.getByRole("option", { name: "Manual" }));
  fireEvent.click(screen.getByRole("button", { name: /Fuel type/ }));
  fireEvent.click(screen.getByRole("option", { name: "Petrol" }));
  fireEvent.click(screen.getByRole("tab", { name: "Rental Pricing" }));
  fireEvent.change(screen.getByLabelText(/Daily rate/), {
    target: { value: "2500" },
  });
  fetch.mockImplementationOnce(() => Promise.reject({}));
  fireEvent.click(save);
  expect(await screen.findByRole("alert")).toHaveTextContent(
    form.content.messages.saveError,
  );
  fireEvent.click(
    screen.getByRole("button", { name: "Retry original submission" }),
  );
  await waitFor(() => expect(navigate).toHaveBeenCalledWith("/admin/vehicles"));
});
it("ignores repeat submissions while a save is in progress", async () => {
  let finish;
  const fetch = vi.fn().mockImplementation((url, options) =>
    url.endsWith("/forms/vehicle")
      ? Promise.resolve(formResponse())
      : options.method === "PATCH"
        ? new Promise((resolve) => {
            finish = resolve;
          })
        : Promise.resolve(Response.json({ data: vehicle })),
  );
  vi.stubGlobal("fetch", fetch);
  render(<VehicleIntake vehicleId="vehicle-1" onNavigate={vi.fn()} />);
  const save = await screen.findByRole("button", { name: "Save Changes" });
  fireEvent.change(screen.getByLabelText("Model"), {
    target: { value: "Updated" },
  });
  fireEvent.click(save);
  expect(save).toBeDisabled();
  fireEvent.submit(document.getElementById("vehicle-intake-form"));
  finish(Response.json({ data: vehicle }));
});
