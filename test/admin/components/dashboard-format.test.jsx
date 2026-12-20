/*
 * @author Sathis Kumar Chandran <sathiskumarc0304@gmail.com>
 * GitHub: sathiskumar-c
 */
import { expect, it } from "vitest";
import { render, screen } from "@testing-library/react";
import { AdminHeaderStatus } from "../../../src/pages/admin/layout/AdminHeader.jsx";
import { formatDashboardPeriod } from "../../../src/pages/admin/dashboard/dashboard-format.js";

it("renders header status and formats chart periods safely", () => {
  render(<AdminHeaderStatus icon="shield" label="Secure" />);
  expect(screen.getByRole("status", { name: "Secure" })).toBeInTheDocument();
  expect(formatDashboardPeriod("2026-10")).toBe("Oct 2026");
  expect(formatDashboardPeriod("2026 Q1")).toBe("2026 Q1");
  expect(formatDashboardPeriod("2026-99")).toBe("2026-99");
  expect(formatDashboardPeriod(null)).toBeNull();
});
