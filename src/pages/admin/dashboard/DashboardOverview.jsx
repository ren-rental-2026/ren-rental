import { csvCell } from "../../../utils/input-validation.js";
/*
 * @author Sathis Kumar Chandran <sathiskumarc0304@gmail.com>
 * GitHub: sathiskumar-c
 */
import { useContext, useEffect, useState } from "react";
import { AdminThemeContext } from "../shared/admin-theme-context.js";
import AdminHeader from "../layout/AdminHeader.jsx";
import { ADMIN_PATHS } from "../admin-routes.js";
import { dashboardChartHistory, loadDashboard } from "./dashboard-data.js";
import { exportHistory } from "../../../services/admin/records.js";
import { isLocalMockAdminRecords } from "../../../services/admin/records-mode.js";
import {
  dashboardContent as copy,
  formatDashboardDate,
  formatRupees,
} from "./dashboard-format.js";
import {
  DashboardCards,
  DashboardPanel,
  DashboardTable,
  DashboardLink,
  DashboardMetric,
  DashboardChart,
  DashboardYearPicker,
  DashboardDonut,
  DashboardBadge,
  DashboardIcon,
} from "./DashboardComponents.jsx";
import "./DashboardOverview.scss";
import AdminContentLoading from "../shared/AdminContentLoading.jsx";
import {
  DashboardContentContext,
  useDashboardContent,
} from "./dashboard-content-context.js";
import { useAdminContent } from "../shared/admin-content-context.js";
import { usePageContent } from "../shared/admin-page-content.js";

export default function DashboardOverview({ header, onNavigate }) {
  const pageContent = usePageContent();
  return (
    <DashboardContentContext.Provider
      value={pageContent.screens?.dashboard ?? copy}
    >
      <DashboardOverviewContent header={header} onNavigate={onNavigate} />
    </DashboardContentContext.Provider>
  );
}

function DashboardOverviewContent({ header, onNavigate }) {
  const copy = useDashboardContent();
  const theme = useContext(AdminThemeContext);
  const preferences = useAdminContent().contextPreferences;
  const canExport =
    !preferences?.permissions ||
    preferences.permissions.includes("billing:read");
  const canBook =
    !preferences?.permissions ||
    preferences.permissions.includes("reservations:write");
  const allowedPaths = new Map([
    [ADMIN_PATHS.newReservation, "reservation-intake"],
    [ADMIN_PATHS.newInvoice, "bill-intake"],
    [ADMIN_PATHS.finance, "finance"],
    [ADMIN_PATHS.vehicles, "vehicles"],
  ]);
  const defaultPeriod =
    theme?.preferences?.display?.graphPeriod ??
    theme?.settings?.values.display?.graphPeriod;
  const [data, setData] = useState(null);
  const [exportError, setExportError] = useState("");
  const [exporting, setExporting] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [chosenPeriod, setPeriod] = useState(null);
  const period = chosenPeriod ?? defaultPeriod ?? "monthly";
  const [selectedYear, setSelectedYear] = useState("");
  const [now] = useState(() => Date.now());
  useEffect(() => {
    const controller = new AbortController();
    loadDashboard(controller.signal).then((result) => {
      if (!controller.signal.aborted) setData(result);
    });
    return () => controller.abort();
  }, [attempt]);

  const link = (label, path, outlined = false) => (
    <DashboardLink
      label={label}
      path={path}
      onNavigate={onNavigate}
      outlined={outlined}
    />
  );
  const overview = data?.reservationCounts ? data : null;
  const reservations =
    overview?.recentReservations ?? data?.reservations?.reservations ?? [];
  const invoices = data?.invoices ?? [];
  const vehicles = data?.vehicles ?? [];
  const active = reservations.filter(
    (r) =>
      r.status === "CONFIRMED" &&
      Date.parse(r.pickupAt) <= now &&
      Date.parse(r.returnAt) > now,
  );
  const rented =
    overview?.rentedCount ??
    new Set(active.map((r) => r.vehicleId).filter(Boolean)).size;
  const vehicleCount = overview?.vehicleCount ?? vehicles.length;
  const utilization =
    overview || (data?.vehicles && data?.reservations)
      ? Math.round((rented / Math.max(1, vehicleCount)) * 100)
      : null;
  const count = (status) =>
    overview?.reservationCounts[status.toLowerCase()] ??
    reservations.filter((r) => r.status === status).length;
  const reservationCount =
    overview?.reservationCounts.total ?? reservations.length;
  const total =
    overview?.invoiceTotalAmount ??
    invoices
      .filter((i) => i.status !== "VOID")
      .reduce((sum, i) => sum + i.totalAmountInRupees, 0);
  const pending = data?.pending?.summary;
  const values = {
    invoiced: data?.invoices ? formatRupees(total) : "—",
    confirmed: overview || data?.reservations ? count("CONFIRMED") : "—",
    fleet: utilization != null ? utilization + "%" : "—",
    balance:
      data?.finance?.currentBalanceRupees != null
        ? formatRupees(data.finance.currentBalanceRupees)
        : "—",
  };
  const current = active[0];
  const vehicle =
    overview?.currentRental?.vehicle ??
    vehicles.find((v) => v.id === current?.vehicleId) ??
    vehicles.find((v) => v.availability === "ON_RENT");
  const vehicleName =
    vehicle &&
    [vehicle.make, vehicle.model, vehicle.variant].filter(Boolean).join(" ") +
      (vehicle.modelYear ? " (" + vehicle.modelYear + ")" : "");
  const years = [
    ...new Set((data?.history ?? []).map(({ month }) => month.slice(0, 4))),
  ]
    .sort()
    .reverse();
  const year = selectedYear || data?.finance?.selectedMonth?.slice(0, 4) || "";
  const history = dashboardChartHistory(
    data?.history,
    data?.transactions,
    year,
    period,
  );
  const percent = (n) =>
    reservationCount ? Math.round((n / reservationCount) * 100) : 0;
  const quick = [
    [
      copy.actions.new,
      copy.labels.booking,
      "add_circle",
      ADMIN_PATHS.newReservation,
    ],
    [
      copy.labels.bill,
      copy.labels.invoicing,
      "description",
      ADMIN_PATHS.newInvoice,
    ],
    [copy.labels.ledger, copy.labels.credit, "payments", ADMIN_PATHS.finance],
    [
      copy.labels.viewFleet,
      copy.labels.allocation,
      "directions_car",
      ADMIN_PATHS.vehicles,
    ],
  ].filter(
    ([, , , path]) =>
      !preferences?.allowedPages ||
      preferences.allowedPages.includes(allowedPaths.get(path)),
  );
  async function exportReport() {
    if (!data?.invoices || exporting) return;
    setExporting(true);
    setExportError("");
    let reportInvoices;
    try {
      reportInvoices = isLocalMockAdminRecords()
        ? invoices
        : await exportHistory("invoices");
    } catch (error) {
      setExportError(
        error.name === "TimeoutError"
          ? "Export timed out. Use Billing History to filter by month and try again."
          : error.code === "EXPORT_LIMIT_EXCEEDED"
            ? "Exports are limited to 5,000 records. Filter in Billing History to export a smaller set."
            : copy.labels.error,
      );
      return;
    } finally {
      setExporting(false);
    }
    const report =
      [copy.labels.reference, copy.labels.status, copy.labels.amount].join(
        ",",
      ) +
      "\n" +
      reportInvoices
        .map((invoice) =>
          [invoice.invoiceId, invoice.status, invoice.totalAmountInRupees]
            .map(csvCell)
            .join(","),
        )
        .join("\n");
    const url = URL.createObjectURL(new Blob([report], { type: "text/csv" }));
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = "dashboard-invoices.csv";
    anchor.click();
    URL.revokeObjectURL(url);
  }
  return (
    <div className="dashboard-overview">
      <AdminHeader
        breadcrumbTrail="dashboard"
        header={header}
        actions={[
          ...(canExport
            ? [
                {
                  id: "export",
                  label: copy.actions.report,
                  icon: "download",
                  variant: "secondary",
                  disabled: exporting,
                  onClick: exportReport,
                },
              ]
            : []),
          ...(canBook
            ? [
                {
                  id: "new",
                  label: copy.actions.new,
                  icon: "add",
                  variant: "primary",
                  onClick: () => onNavigate?.(ADMIN_PATHS.newReservation),
                },
              ]
            : []),
        ]}
        showBadge={false}
      />
      {!data ? (
        <AdminContentLoading label={`${copy.labels.period}…`} />
      ) : data.error ? (
        <div role="alert">
          {copy.labels.error}{" "}
          <button
            type="button"
            onClick={() => {
              setData(null);
              setAttempt(attempt + 1);
            }}
          >
            {copy.labels.retry}
          </button>
        </div>
      ) : (
        <>
          {exportError && <p role="alert">{exportError}</p>}
          {!overview && Object.values(data).some((value) => value === null) && (
            <div role="alert">
              {copy.labels.error}{" "}
              <button
                type="button"
                onClick={() => {
                  setData(null);
                  setAttempt(attempt + 1);
                }}
              >
                {copy.labels.retry}
              </button>
            </div>
          )}
          <DashboardCards
            values={values}
            details={{
              invoiced: {
                left: data.invoices
                  ? (overview?.invoiceCount ??
                      invoices.filter((i) => i.status !== "VOID").length) +
                    " " +
                    copy.labels.invoiceCount
                  : "—",
                right: copy.labels.invoiceScope,
              },
              confirmed: {
                left:
                  overview || data.reservations
                    ? reservationCount + " " + copy.labels.reservationCount
                    : "—",
                right:
                  overview || data.reservations
                    ? count("CONFIRMED") + " " + copy.labels.confirmedCount
                    : "—",
              },
              fleet: {
                left:
                  utilization != null
                    ? rented + " " + copy.labels.fleetCount
                    : "—",
                right:
                  overview || data.vehicles
                    ? vehicleCount + " " + copy.labels.fleetTotal
                    : "—",
              },
              balance: {
                left: copy.labels.pending,
                right: pending ? formatRupees(pending.pendingAmount) : "—",
              },
            }}
            utilization={utilization}
            activePercent={
              overview || data.reservations ? percent(count("CONFIRMED")) : null
            }
            completedPercent={percent(count("COMPLETED"))}
            history={data.history?.map(({ month }) => ({
              credit: invoices
                .filter(
                  (invoice) =>
                    invoice.status !== "VOID" &&
                    invoice.issuedAt?.slice(0, 7) === month,
                )
                .reduce((sum, invoice) => sum + invoice.totalAmountInRupees, 0),
            }))}
          />
          <div className="dashboard-grid">
            <DashboardPanel
              title={copy.sections.cashflow}
              subtitle={copy.labels.history}
              className="dashboard-cashflow-panel"
              action={
                <DashboardYearPicker
                  year={year}
                  years={years}
                  onYear={setSelectedYear}
                />
              }
            >
              <DashboardChart
                history={history}
                period={period}
                onPeriod={setPeriod}
              />
            </DashboardPanel>
            <DashboardPanel
              title={copy.sections.statuses}
              subtitle={copy.labels.distribution}
            >
              <DashboardDonut
                items={["completed", "confirmed", "cancelled"].map(
                  (status, index) => ({
                    label: copy.labels[status],
                    value: count(status.toUpperCase()),
                    color: [
                      "var(--admin-success, #34d399)",
                      "var(--admin-warning, #f2ca50)",
                      "var(--admin-danger, #f87171)",
                    ][index],
                  }),
                )}
              />
            </DashboardPanel>
          </div>
          <div className="dashboard-three">
            <DashboardPanel
              title={copy.sections.fleet}
              className="dashboard-fleet-panel"
            >
              {vehicle ? (
                <>
                  <div className="dashboard-vehicle-name">
                    <strong>{vehicleName}</strong>
                    <DashboardBadge status={copy.labels.onRent} />
                  </div>
                  <div className="dashboard-registration">
                    {vehicle.registrationNumber}
                  </div>
                  <div className="dashboard-detail-box">
                    <DashboardMetric
                      icon="person"
                      label={copy.labels.renter}
                      value={
                        overview?.currentRental?.customerName ??
                        current?.customerSnapshot?.fullName ??
                        "—"
                      }
                    />
                    <DashboardMetric
                      icon="event"
                      label={copy.labels.return}
                      value={formatDashboardDate(
                        overview?.currentRental?.returnAt ?? current?.returnAt,
                      )}
                    />
                  </div>
                </>
              ) : (
                <>
                  <DashboardMetric
                    label={copy.labels.onRent}
                    value={data.reservations ? rented : "—"}
                  />
                  <DashboardMetric
                    label={copy.labels.total}
                    value={data.vehicles ? vehicles.length : "—"}
                  />
                </>
              )}
              {link(copy.labels.manage, ADMIN_PATHS.vehicles, true)}
            </DashboardPanel>
            <DashboardPanel
              title={copy.sections.pending}
              className="dashboard-pending-panel"
            >
              <strong className="dashboard-pending-total">
                {pending ? formatRupees(pending.pendingAmount) : "—"}
              </strong>
              <div className="dashboard-pending-progress">
                <i
                  style={{
                    width:
                      (pending?.pendingAmount
                        ? (pending.customerAmount / pending.pendingAmount) * 100
                        : 0) + "%",
                  }}
                />
              </div>
              <div className="dashboard-pending-key">
                <span>
                  <i />
                  {copy.labels.customers}:{" "}
                  <b>{pending ? formatRupees(pending.customerAmount) : "—"}</b>
                </span>
                <span>
                  <i />
                  {copy.labels.owners}:{" "}
                  <b>{pending ? formatRupees(pending.ownerAmount) : "—"}</b>
                </span>
              </div>
              {link(copy.labels.queue, ADMIN_PATHS.financePending, true)}
            </DashboardPanel>
            <DashboardPanel title={copy.sections.quick}>
              <div className="dashboard-tiles">
                {quick.map(([label, subtitle, icon, path]) => (
                  <button
                    type="button"
                    key={path}
                    onClick={() => onNavigate?.(path)}
                  >
                    <span className="dashboard-tile-top">
                      <span className="dashboard-tile-icon">
                        <DashboardIcon name={icon} />
                      </span>
                      <DashboardIcon name="arrow_outward" />
                    </span>
                    <strong>{label}</strong>
                    <small>{subtitle}</small>
                  </button>
                ))}
              </div>
            </DashboardPanel>
          </div>
          <div className="dashboard-tables">
            <DashboardTable
              title={copy.sections.reservations}
              columns={[
                copy.labels.reference,
                copy.labels.client,
                copy.labels.status,
                copy.labels.amount,
              ]}
              rows={[...reservations]
                .sort(
                  (a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt),
                )
                .slice(0, 5)
                .map((r) => [
                  r.reservationId,
                  r.customerSnapshot?.fullName ?? "—",
                  <DashboardBadge status={r.status} />,
                  formatRupees(r.pricing?.totalAmountInRupees),
                ])}
              action={link(
                copy.labels.allReservations,
                ADMIN_PATHS.reservations,
              )}
            />
            <DashboardTable
              title={copy.sections.invoices}
              columns={[
                copy.labels.reference,
                copy.labels.date,
                copy.labels.status,
                copy.labels.amount,
              ]}
              rows={[...invoices]
                .sort((a, b) => Date.parse(b.issuedAt) - Date.parse(a.issuedAt))
                .slice(0, 5)
                .map((i) => [
                  i.invoiceId,
                  formatDashboardDate(i.issuedAt),
                  <DashboardBadge
                    status={
                      i.status === "PAID"
                        ? copy.labels.paid
                        : i.status === "PENDING"
                          ? copy.labels.pending
                          : i.status
                    }
                  />,
                  formatRupees(i.totalAmountInRupees),
                ])}
              action={link(copy.labels.allInvoices, ADMIN_PATHS.invoices)}
            />
          </div>
        </>
      )}
    </div>
  );
}
