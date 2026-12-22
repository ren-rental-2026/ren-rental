import { fireEvent, render, screen } from "@testing-library/react";
import { expect, it, vi } from "vitest";
import VehicleIntake from "../../../src/pages/admin/vehicles/VehicleIntake.jsx";
import form from "../../../src/data/admin/content/vehicle-intake-content.json";

it("reports a vehicle edit error without losing the form", async () => {
  vi.stubEnv("DEV", true);
  vi.stubEnv("VITE_USE_MOCK_ADMIN_RECORDS", "false");
  let message = "Edit failed";
  const fetch = vi.fn().mockImplementation((url, options) =>
    Promise.resolve(
      url.endsWith("/forms/vehicle")
        ? Response.json({ content: form.content })
        : options.method === "PATCH"
          ? Response.json({ error: { message } }, { status: 400 })
          : Response.json({
              data: {
                id: "vehicle-1",
                make: "Renault",
                model: "Triber",
                modelYear: 2026,
                registrationNumber: "TN01EL0007",
                seatCount: 7,
                transmission: "Manual",
                fuelType: "Petrol",
                dailyRateRupees: 2500,
              },
            }),
    ),
  );
  vi.stubGlobal("fetch", fetch);
  render(<VehicleIntake vehicleId="vehicle-1" onNavigate={vi.fn()} />);
  const save = await screen.findByRole("button", { name: "Save Changes" });
  fireEvent.change(screen.getByLabelText("Model"), {
    target: { value: "Updated" },
  });
  fireEvent.click(save);
  expect(await screen.findByRole("alert")).toHaveTextContent("Edit failed");
  fetch.mockImplementationOnce(() => Promise.reject({}));
  fireEvent.click(save);
  expect(
    await screen.findByText(form.content.messages.saveError),
  ).toBeVisible();
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});
