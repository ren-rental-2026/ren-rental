/*
 * @author Sathis Kumar Chandran <sathiskumarc0304@gmail.com>
 * GitHub: sathiskumar-c
 */
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, expect, it, vi } from "vitest";
import DashboardOverview from "../../../src/pages/admin/dashboard/DashboardOverview.jsx";
import {
  DashboardBadge,
  DashboardCards,
  DashboardChart,
  DashboardDonut,
  DashboardLink,
  DashboardMetric,
  DashboardPanel,
  DashboardTable,
  DashboardYearPicker,
} from "../../../src/pages/admin/dashboard/DashboardComponents.jsx";
import {
  dashboardChartHistory,
  groupDashboardHistory,
  loadDashboard,
} from "../../../src/pages/admin/dashboard/dashboard-data.js";
import {
  formatDashboardDate,
  formatRupees,
} from "../../../src/pages/admin/dashboard/dashboard-format.js";
import {
  exportHistory,
  getAdminReservations,
  getAdminInvoices,
  getAdminVehicles,
} from "../../../src/services/admin/records.js";
import { getFinanceLedger } from "../../../src/services/admin/finance.js";
import { listPendingMoneyEntries } from "../../../src/services/admin/pending-money.js";
import { isLocalMockAdminRecords } from "../../../src/services/admin/records-mode.js";
import { apiRequest } from "../../../src/services/api-client.js";

vi.mock("../../../src/services/admin/records-mode.js", () => ({
  isLocalMockAdminRecords: vi.fn(() => true),
}));
vi.mock("../../../src/services/api-client.js", () => ({ apiRequest: vi.fn() }));

vi.mock("../../../src/services/admin/records.js", () => ({
  exportHistory: vi.fn(),
  getAdminReservations: vi.fn(),
  getAdminInvoices: vi.fn(),
  getAdminVehicles: vi.fn(),
}));
vi.mock("../../../src/services/admin/finance.js", () => ({
  getFinanceLedger: vi.fn(),
}));
vi.mock("../../../src/services/admin/pending-money.js", () => ({
  listPendingMoneyEntries: vi.fn(),
}));

const ledger = {
  selectedMonth: "2026-12",
  months: [{ month: "2026-11" }, { month: "2026-12" }, { month: "2027-01" }],
  summary: { totalCreditRupees: 500, totalDebitRupees: 100 },
  currentBalanceRupees: 400,
};
const reservation = {
  reservationId: "REN-1",
  status: "CONFIRMED",
  vehicleId: "v1",
  pickupAt: "2000-01-01",
  returnAt: "2999-01-01",
  createdAt: "2026-01-01",
  customerSnapshot: { fullName: "Client" },
  pricing: { totalAmountInRupees: 500 },
};
const invoice = {
  invoiceId: "INV-1",
  status: "PAID",
  issuedAt: "2026-12-01",
  totalAmountInRupees: 500,
};

it("shows chart values on hover and keyboard focus", () => {
  render(
    <DashboardChart
      history={[{ month: "2026-12", credit: 500, debit: 100 }]}
      period="monthly"
      onPeriod={vi.fn()}
    />,
  );
  const points = screen.getAllByRole("button", { name: /Dec 2026.*Revenue/ });
  fireEvent.mouseEnter(points[0]);
  expect(screen.getByRole("tooltip")).toHaveTextContent("Net cash flow");
  fireEvent.mouseLeave(points[0]);
  expect(screen.queryByRole("tooltip")).not.toBeInTheDocument();
  fireEvent.focus(points[1]);
  fireEvent.keyDown(points[1], { key: "Escape" });
  fireEvent.keyDown(points[1], { key: "Enter" });
  fireEvent.click(points[1]);
  fireEvent.blur(points[1]);
});

it("opens, dismisses and selects a dashboard year", () => {
  const onYear = vi.fn();
  render(
    <DashboardYearPicker
      year="2026"
      years={["2026", "2025"]}
      onYear={onYear}
    />,
  );
  const picker = screen.getByRole("button", { name: "Year" });
  fireEvent.click(picker);
  expect(screen.getByRole("option", { name: "2024" })).toBeDisabled();
  fireEvent.keyDown(screen.getByRole("option", { name: "2025" }), {
    key: "Tab",
  });
  fireEvent.keyDown(screen.getByRole("option", { name: "2025" }), {
    key: "Escape",
  });
  expect(picker).toHaveAttribute("aria-expanded", "false");
  fireEvent.click(picker);
  fireEvent.click(screen.getByRole("option", { name: "2025" }));
  expect(onYear).toHaveBeenCalledWith("2025");
  render(<DashboardYearPicker />);
  const emptyPicker = screen.getAllByRole("button", { name: "Year" }).at(-1);
  fireEvent.click(emptyPicker);
  expect(dashboardChartHistory([], undefined, "2026", "weekly")).toEqual([]);
});
beforeEach(() => {
  vi.resetAllMocks();
  isLocalMockAdminRecords.mockReturnValue(true);
  getAdminReservations.mockResolvedValue({
    reservations: [
      reservation,
      { ...reservation, status: "COMPLETED" },
      { ...reservation, status: "CANCELLED" },
    ],
  });
  getAdminInvoices.mockResolvedValue([
    invoice,
    { ...invoice, invoiceId: "INV-2", status: "PENDING" },
    { ...invoice, status: "VOID" },
    { ...invoice, status: "OTHER" },
  ]);
  getAdminVehicles.mockResolvedValue([
    {
      id: "v1",
      make: "Renault",
      model: "Triber",
      variant: "RXT",
      modelYear: 2026,
      registrationNumber: "TN1",
      availability: "ON_RENT",
    },
  ]);
  getFinanceLedger.mockResolvedValue(ledger);
  listPendingMoneyEntries.mockResolvedValue({
    summary: { pendingAmount: 100, customerAmount: 70, ownerAmount: 30 },
  });
});

it("uses one dashboard request in API mode and handles invalid responses", async () => {
  isLocalMockAdminRecords.mockReturnValue(false);
  apiRequest.mockResolvedValueOnce({
    data: {
      overview: { recentReservations: [] },
      reservations: { total: 3 },
      invoices: { total: 2 },
    },
  });
  const result = await loadDashboard();
  expect(result.reservationCounts.total).toBe(3);
  expect(result.invoiceCount).toBe(2);
  expect(apiRequest).toHaveBeenCalledTimes(1);
  expect(apiRequest.mock.calls[0][0]).toBe("/admin/dashboard?chart=weekly");
  expect(getAdminReservations).not.toHaveBeenCalled();
  apiRequest.mockResolvedValueOnce({ data: {} });
  expect(await loadDashboard()).toEqual({ error: true });
  apiRequest.mockRejectedValueOnce(new Error("offline"));
  expect(await loadDashboard()).toEqual({ error: true });
  await loadDashboard(new AbortController().signal);
});

it("treats no current rental as a successful dashboard response", async () => {
  isLocalMockAdminRecords.mockReturnValue(false);
  apiRequest.mockResolvedValueOnce({
    data: {
      reservations: { total: 0, confirmed: 0, completed: 0, cancelled: 0 },
      invoices: { total: 0, totalAmountRupees: 0 },
      overview: {
        vehicleCount: 0,
        rentedCount: 0,
        currentRental: null,
        recentReservations: [],
        invoices: [],
        finance: { selectedMonth: null, currentBalanceRupees: null },
        pending: {
          summary: { pendingAmount: 0, customerAmount: 0, ownerAmount: 0 },
        },
        history: [],
        transactions: [],
      },
    },
  });
  render(<DashboardOverview header={{ title: "Dashboard" }} />);
  await waitFor(() => expect(apiRequest).toHaveBeenCalledTimes(1));
  await screen.findByText(/total invoiced/i);
  expect(screen.queryByRole("alert")).not.toBeInTheDocument();
});

it("retries an API failure and renders the aggregate dashboard", async () => {
  isLocalMockAdminRecords.mockReturnValue(false);
  apiRequest.mockRejectedValueOnce(new Error("offline")).mockResolvedValueOnce({
    data: {
      reservations: { total: 3, confirmed: 1, completed: 1, cancelled: 1 },
      invoices: { total: 1 },
      overview: {
        vehicleCount: 1,
        rentedCount: 1,
        invoiceTotalAmount: 500,
        currentRental: {
          vehicle: { id: "v1", make: "Renault", model: "Triber" },
          customerName: "Client",
          returnAt: "2026-12-01",
        },
        recentReservations: [reservation],
        invoices: [invoice],
        finance: { selectedMonth: "2026-12", currentBalanceRupees: 400 },
        pending: {
          summary: { pendingAmount: 100, customerAmount: 70, ownerAmount: 30 },
        },
        history: [{ month: "2026-12", credit: 500, debit: 100 }],
        transactions: [],
      },
    },
  });
  render(<DashboardOverview header={{ title: "Dashboard" }} />);
  fireEvent.click(await screen.findByRole("button", { name: /try again/i }));
  await screen.findByText("Renault Triber");
  expect(apiRequest).toHaveBeenCalledTimes(2);
});

it("groups chart data for the selected year and weekly periods", () => {
  const history = [
    { month: "2025-12", credit: 10, debit: 2 },
    { month: "2026-01", credit: 30, debit: 5 },
  ];
  const transactions = [
    { date: "2026-01-02", type: "Credit", amountRupees: 20 },
    { date: "2026-01-06", type: "Debit", amountRupees: 5 },
    { date: "2026-01-09", type: "Credit", amountRupees: 10 },
    { date: "2025-12-01", type: "Credit", amountRupees: 10 },
  ];
  expect(
    dashboardChartHistory(history, transactions, "2026", "monthly"),
  ).toEqual([history[1]]);
  expect(
    dashboardChartHistory(history, transactions, "2026", "weekly"),
  ).toEqual([
    { month: "2025-12-29", credit: 20, debit: 0 },
    { month: "2026-01-05", credit: 10, debit: 5 },
  ]);
  expect(
    dashboardChartHistory(history, transactions, "2026", "quarterly"),
  ).toEqual([{ month: "2026 Q1", credit: 30, debit: 5 }]);
});

it("loads and groups dashboard history and handles failed history", async () => {
  const data = await loadDashboard();
  expect(data.history).toHaveLength(2);
  expect(getFinanceLedger).toHaveBeenCalledTimes(2);
  expect(groupDashboardHistory(data.history, "monthly")).toBe(data.history);
  expect(groupDashboardHistory(data.history, "quarterly")).toEqual([
    { month: "2026 Q4", credit: 1000, debit: 200 },
  ]);
  expect(groupDashboardHistory(data.history, "yearly")).toEqual([
    { month: "2026", credit: 1000, debit: 200 },
  ]);
  getFinanceLedger
    .mockResolvedValueOnce(ledger)
    .mockRejectedValueOnce(new Error("offline"));
  expect((await loadDashboard()).history).toBeNull();
  getFinanceLedger.mockRejectedValue(new Error("offline"));
  expect((await loadDashboard()).finance).toBeNull();
});

it("renders live dashboard, changes periods, navigates and exports", async () => {
  const navigate = vi.fn();
  const create = vi.fn(() => "blob:test");
  const revoke = vi.fn();
  vi.stubGlobal(
    "URL",
    Object.assign(class extends URL {}, {
      createObjectURL: create,
      revokeObjectURL: revoke,
    }),
  );
  const click = vi
    .spyOn(HTMLAnchorElement.prototype, "click")
    .mockImplementation(() => {});
  const { unmount } = render(
    <DashboardOverview header={{ title: "Dashboard" }} onNavigate={navigate} />,
  );
  expect((await screen.findAllByText("Client")).length).toBeGreaterThan(0);
  fireEvent.click(screen.getByRole("button", { name: /Quarterly/i }));
  fireEvent.click(screen.getByRole("button", { name: /Weekly/i }));
  fireEvent.click(screen.getByRole("button", { name: /Monthly/i }));
  fireEvent.click(
    screen.getAllByRole("button", { name: /New Reservation/i })[0],
  );
  fireEvent.click(screen.getByRole("button", { name: /Open Pending Queue/i }));
  fireEvent.click(screen.getByRole("button", { name: /Generate Bill/i }));
  fireEvent.click(screen.getByRole("button", { name: /Export Report/i }));
  expect(navigate).toHaveBeenCalled();
  expect(create).toHaveBeenCalled();
  expect(revoke).toHaveBeenCalledWith("blob:test");
  click.mockRestore();
  vi.unstubAllGlobals();
  unmount();
});

it("shows idle fleet totals and exports missing invoice references", async () => {
  getAdminReservations.mockResolvedValueOnce({ reservations: [] });
  getAdminVehicles.mockResolvedValueOnce([]);
  getAdminInvoices.mockResolvedValueOnce([{ ...invoice, invoiceId: null }]);
  const create = vi.fn(() => "blob:test");
  const revoke = vi.fn();
  vi.stubGlobal(
    "URL",
    Object.assign(class extends URL {}, {
      createObjectURL: create,
      revokeObjectURL: revoke,
    }),
  );
  const click = vi
    .spyOn(HTMLAnchorElement.prototype, "click")
    .mockImplementation(() => {});
  render(<DashboardOverview header={{ title: "Dashboard" }} />);
  expect(
    await screen.findByRole("heading", { name: /Fleet Status/ }),
  ).toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: /Export Report/ }));
  expect(create).toHaveBeenCalled();
  click.mockRestore();
  vi.unstubAllGlobals();
});

it("loads the complete invoice list for export and reports failures", async () => {
  isLocalMockAdminRecords.mockReturnValue(false);
  apiRequest.mockResolvedValue({
    data: {
      overview: {
        vehicleCount: 0,
        rentedCount: 0,
        recentReservations: [],
        invoices: [invoice],
        history: [],
        transactions: [],
        pending: { summary: {} },
      },
      reservations: { total: 0, confirmed: 0, completed: 0, cancelled: 0 },
      invoices: { total: 10, totalAmountRupees: 5000 },
    },
  });
  vi.mocked(exportHistory)
    .mockRejectedValueOnce(new Error("offline"))
    .mockResolvedValueOnce([invoice]);
  render(<DashboardOverview header={{ title: "Dashboard" }} />);
  const button = await screen.findByRole("button", { name: /Export Report/ });
  await waitFor(() => expect(button).toBeEnabled());
  fireEvent.click(button);
  expect(await screen.findByRole("alert")).toBeInTheDocument();
  const create = vi.fn(() => "blob:test");
  const revoke = vi.fn();
  vi.stubGlobal(
    "URL",
    Object.assign(class extends URL {}, {
      createObjectURL: create,
      revokeObjectURL: revoke,
    }),
  );
  const click = vi
    .spyOn(HTMLAnchorElement.prototype, "click")
    .mockImplementation(() => {});
  fireEvent.click(button);
  await waitFor(() => expect(revoke).toHaveBeenCalledWith("blob:test"));
  expect(exportHistory).toHaveBeenCalledTimes(2);
  click.mockRestore();
  vi.unstubAllGlobals();
});

it.each([
  [
    Object.assign(new Error("timeout"), { name: "TimeoutError" }),
    /Export timed out/,
  ],
  [
    Object.assign(new Error("limit"), { code: "EXPORT_LIMIT_EXCEEDED" }),
    /5,000 records/,
  ],
])("reports export errors", async (error, message) => {
  isLocalMockAdminRecords.mockReturnValue(false);
  apiRequest.mockResolvedValue({
    data: {
      overview: {
        vehicleCount: 0,
        rentedCount: 0,
        recentReservations: [],
        invoices: [invoice],
        history: [],
        transactions: [],
        pending: { summary: {} },
      },
      reservations: { total: 0, confirmed: 0, completed: 0, cancelled: 0 },
      invoices: { total: 1, totalAmountRupees: 500 },
    },
  });
  vi.mocked(exportHistory).mockRejectedValueOnce(error);
  render(<DashboardOverview header={{ title: "Dashboard" }} />);
  const button = await screen.findByRole("button", { name: /Export Report/ });
  await waitFor(() => expect(button).toBeEnabled());
  fireEvent.click(button);
  expect(await screen.findByText(message)).toBeVisible();
});

it("shows unknown fleet counts when reservations are unavailable", async () => {
  getAdminReservations.mockRejectedValueOnce(new Error("offline"));
  getAdminVehicles.mockResolvedValueOnce([]);
  render(<DashboardOverview header={{ title: "Dashboard" }} />);
  expect(await screen.findByRole("alert")).toBeInTheDocument();
});

it("renders errors, retries, empty data and fallback vehicle", async () => {
  getAdminReservations.mockRejectedValueOnce(new Error("offline"));
  getAdminInvoices.mockRejectedValueOnce(new Error("offline"));
  getAdminVehicles.mockResolvedValueOnce([]);
  listPendingMoneyEntries.mockRejectedValueOnce(new Error("offline"));
  render(<DashboardOverview header={{ title: "Dashboard" }} />);
  expect(await screen.findByRole("alert")).toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: /Export Report/i }));
  fireEvent.click(screen.getByRole("button", { name: /Try again/i }));
  await waitFor(() =>
    expect(screen.queryByRole("alert")).not.toBeInTheDocument(),
  );
});

it("renders reusable dashboard components in empty and populated states", () => {
  const navigate = vi.fn();
  const period = vi.fn();
  render(
    <>
      <DashboardCards
        values={{}}
        details={{}}
        activePercent={null}
        utilization={null}
      />
      <DashboardPanel
        title="Panel"
        subtitle="Subtitle"
        action={<span>Action</span>}
      >
        Body
      </DashboardPanel>
      <DashboardTable title="Empty" columns={["A"]} rows={[]} />
      <DashboardTable title="Rows" columns={["B"]} rows={[["Cell"]]} />
      <DashboardLink label="Link" path="/x" onNavigate={navigate} outlined />
      <DashboardMetric label="Metric" value={1} icon="event" />
      <DashboardMetric label="Plain" value={0} />
      <DashboardDonut items={[{ label: "Zero", value: 0, color: "red" }]} />
      <DashboardChart history={[]} period="monthly" onPeriod={period} />
      <DashboardChart history={null} period="monthly" onPeriod={period} />
      <DashboardChart
        history={[{ month: "2026-01", credit: 1, debit: 0 }]}
        period="monthly"
        onPeriod={period}
      />
      <DashboardBadge status="Paid In Full" />
    </>,
  );
  fireEvent.click(screen.getByRole("button", { name: "Link" }));
  expect(navigate).toHaveBeenCalledWith("/x");
  fireEvent.click(screen.getAllByRole("button", { name: /Quarterly/i })[0]);
  expect(period).toHaveBeenCalledWith("quarterly");
  expect(formatDashboardDate(null)).toBe("—");
  expect(formatDashboardDate("2026-12-01")).toContain("2026");
  expect(formatRupees(null)).toContain("0");
});

it("handles missing optional fields, unavailable data and fallback fleet allocation", async () => {
  getAdminReservations.mockResolvedValueOnce({
    reservations: [
      { ...reservation, customerSnapshot: null, vehicleId: "missing" },
    ],
  });
  getAdminVehicles.mockResolvedValueOnce([
    { id: "v2", availability: "ON_RENT", make: "Car" },
  ]);
  getAdminInvoices.mockResolvedValueOnce([
    { ...invoice, status: "OTHER", issuedAt: null },
  ]);
  const { unmount } = render(
    <DashboardOverview header={{ title: "Dashboard" }} />,
  );
  expect(await screen.findByText("Car")).toBeInTheDocument();
  unmount();
  getAdminReservations.mockRejectedValueOnce(new Error("offline"));
  getAdminVehicles.mockRejectedValueOnce(new Error("offline"));
  getFinanceLedger.mockRejectedValueOnce(new Error("offline"));
  listPendingMoneyEntries.mockRejectedValueOnce(new Error("offline"));
  render(<DashboardOverview header={{ title: "Dashboard" }} />);
  expect(await screen.findByRole("alert")).toBeInTheDocument();
});

it("hides actions and quick links for restricted staff", async () => {
  const { AdminContentContext } =
    await import("../../../src/pages/admin/shared/admin-content-context.js");
  const { localAdminContent } =
    await import("../../../src/data/admin/content/admin-content-bundle.js");
  const content = {
    ...localAdminContent.content,
    contextPreferences: { permissions: [], allowedPages: [] },
  };
  render(
    <AdminContentContext.Provider value={content}>
      <DashboardOverview header={{ title: "Dashboard" }} />
    </AdminContentContext.Provider>,
  );
  await screen.findByRole("heading", { name: "Dashboard" });
  expect(
    screen.queryByRole("button", { name: /Create Reservation/i }),
  ).not.toBeInTheDocument();
});

it("ignores dashboard data after unmount", async () => {
  let resolve;
  const pending = new Promise((done) => {
    resolve = done;
  });
  const module =
    await import("../../../src/pages/admin/dashboard/dashboard-data.js");
  const spy = vi.spyOn(module, "loadDashboard").mockReturnValueOnce(pending);
  const view = render(<DashboardOverview header={{ title: "Dashboard" }} />);
  view.unmount();
  await import("@testing-library/react").then(({ act }) =>
    act(async () => {
      resolve({});
      await pending;
    }),
  );
  spy.mockRestore();
});
