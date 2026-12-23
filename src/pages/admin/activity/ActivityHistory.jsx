/*
 * @author Sathis Kumar Chandran <sathiskumarc0304@gmail.com>
 * GitHub: sathiskumar-c
 */
import { useEffect, useRef, useState } from "react";
import AdminHeader from "../layout/AdminHeader.jsx";
import { useAdminContent } from "../shared/admin-content-context.js";
import {
  listActivity,
  listActivityYears,
} from "../../../services/admin/activity.js";
import AdminContentLoading from "../shared/AdminContentLoading.jsx";
import { AdminRecordsTable } from "../shared/records/AdminRecordsComponents.jsx";
import AdminRecordsSortPicker from "../shared/records/AdminRecordsSortPicker.jsx";
import "./ActivityHistory.scss";
import "../settings/AdminSettings.scss";

const dateFormat = new Intl.DateTimeFormat("en-IN", {
  timeZone: "Asia/Kolkata",
  day: "2-digit",
  month: "short",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
  hour12: true,
});

function displayDate(value) {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "—" : dateFormat.format(date);
}

function titleCase(value) {
  return typeof value === "string"
    ? value.charAt(0).toUpperCase() + value.slice(1)
    : "—";
}

function detailLines(details) {
  if (!details || typeof details !== "object") return [];
  return Object.entries(details).flatMap(([key, value]) => {
    if (
      (key === "previous" || key === "current") &&
      value &&
      typeof value === "object"
    ) {
      return Object.entries(value).map(([field, item]) => {
        const label =
          {
            amountRupees: "Amount",
            totalRupees: "Invoice total",
            totalAmountRupees: "Reservation total",
            advancePaidRupees: "Advance paid",
            securityDepositRupees: "Security deposit",
            type: "Type",
            status: "Status",
          }[field] || field;
        const formatted = field.endsWith("Rupees")
          ? "₹" + Number(item).toLocaleString("en-IN")
          : titleCase(String(item));
        return [
          (key === "previous" ? "Previous · " : "New · ") + label,
          formatted,
        ];
      });
    }
    if (key === "changedFields" && Array.isArray(value))
      return [["Changed fields", value.join(", ") || "—"]];
    if (
      [
        "amountRupees",
        "amount",
        "totalRupees",
        "totalAmountRupees",
        "advancePaidRupees",
        "securityDepositRupees",
      ].includes(key) &&
      typeof value === "number"
    ) {
      const label =
        key === "advancePaidRupees"
          ? "Advance paid"
          : key === "securityDepositRupees"
            ? "Security deposit"
            : "Amount";
      return [[label, "₹" + value.toLocaleString("en-IN")]];
    }
    if (key === "reason" || key === "type" || key === "status")
      return [[titleCase(key), String(value)]];
    return [];
  });
}

function ActivityDetails({ entry, label, onClose }) {
  const dialog = useRef(null);
  useEffect(() => {
    const element = dialog.current;
    const previousFocus = document.activeElement;
    element.showModal();
    return () => {
      element.close();
      previousFocus?.focus();
    };
  }, []);
  return (
    <dialog
      ref={dialog}
      className="activity-dialog"
      aria-labelledby="activity-detail-title"
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) {
          const bounds = event.currentTarget.getBoundingClientRect();
          if (
            event.clientX < bounds.left ||
            event.clientX > bounds.right ||
            event.clientY < bounds.top ||
            event.clientY > bounds.bottom
          )
            onClose();
        }
      }}
    >
      <header>
        <h2 id="activity-detail-title">Activity Details</h2>
        <button
          type="button"
          autoFocus
          onClick={onClose}
          aria-label="Close details"
        >
          <span className="material-symbols-outlined" aria-hidden="true">
            close
          </span>
        </button>
      </header>
      <dl>
        {[
          ["Activity", label],
          ["Module", titleCase(entry.module)],
          ["Date & Time", displayDate(entry.createdAt)],
          ["Reference", entry.reference || entry.entityId],
          ["By", entry.actorId],
          ...detailLines(entry.details),
        ].map(([key, value], index) => (
          <div key={key + index}>
            <dt>{key}</dt>
            <dd>{value || "—"}</dd>
          </div>
        ))}
      </dl>
    </dialog>
  );
}

export default function ActivityHistory() {
  const content = useAdminContent().pages["activity-history"];
  const [tab, setTab] = useState("all");
  const [module, setModule] = useState("");
  const [year, setYear] = useState("");
  const [month, setMonth] = useState("");
  const [years, setYears] = useState([]);
  const [yearsError, setYearsError] = useState(false);
  const [yearsAttempt, setYearsAttempt] = useState(0);
  const [cursor, setCursor] = useState(null);
  const [previous, setPrevious] = useState([]);
  const [result, setResult] = useState({
    data: [],
    nextCursor: null,
    loading: true,
    error: null,
  });
  const [attempt, setAttempt] = useState(0);
  const [selected, setSelected] = useState(null);
  const startLoading = () =>
    setResult({ data: [], nextCursor: null, loading: true, error: null });
  useEffect(() => {
    const controller = new AbortController();
    listActivityYears({ signal: controller.signal })
      .then((values) => {
        if (!controller.signal.aborted) {
          if (!Array.isArray(values))
            throw new Error("Invalid activity years.");
          setYears(
            values.filter(
              (value) =>
                typeof value === "string" && /^(19|20)\d{2}$/.test(value),
            ),
          );
          setYearsError(false);
        }
      })
      .catch(() => {
        if (!controller.signal.aborted) setYearsError(true);
      });
    return () => controller.abort();
  }, [yearsAttempt]);
  useEffect(() => {
    const controller = new AbortController();
    listActivity({
      tab,
      module,
      year,
      month,
      cursor,
      signal: controller.signal,
    })
      .then((response) => {
        if (!Array.isArray(response?.data))
          throw new Error("Invalid activity response.");
        if (!controller.signal.aborted)
          setResult({
            data: response.data,
            nextCursor: response.nextCursor,
            loading: false,
            error: null,
          });
      })
      .catch((error) => {
        if (!controller.signal.aborted)
          setResult({ data: [], nextCursor: null, loading: false, error });
      });
    return () => controller.abort();
  }, [tab, module, year, month, cursor, attempt]);
  const resetPage = () => {
    setCursor(null);
    setPrevious([]);
  };
  const labelFor = (entry) => {
    if (entry.action === "payment recorded") return "Payment recorded";
    if (entry.module === "finance" && entry.action === "month closed")
      return "Finance month closed";
    const subject =
      entry.module === "billing"
        ? "Invoice"
        : entry.module === "reservations"
          ? "Reservation"
          : entry.module === "vehicles"
            ? "Vehicle"
            : entry.module === "customers"
              ? "Customer"
              : entry.module === "settings"
                ? "Settings"
                : entry.action.startsWith("pending") ||
                    entry.action === "marked paid"
                  ? "Pending entry"
                  : "Finance transaction";
    return subject + " " + entry.action.replace(/^pending entry /, "");
  };
  return (
    <section className="admin-records-page settings-page activity-history">
      <AdminHeader
        header={content}
        breadcrumbTrail={content.breadcrumbTrail}
        actions={[]}
        showBadge={false}
      />
      <div
        className="settings-tabs"
        role="tablist"
        aria-label="Activity type"
        onKeyDown={(event) => {
          if (!["ArrowLeft", "ArrowRight", "Home", "End"].includes(event.key))
            return;
          event.preventDefault();
          const tabs = [
            ...event.currentTarget.querySelectorAll('[role="tab"]'),
          ];
          const current = tabs.indexOf(document.activeElement);
          const index =
            event.key === "Home"
              ? 0
              : event.key === "End"
                ? tabs.length - 1
                : (current +
                    (event.key === "ArrowRight" ? 1 : -1) +
                    tabs.length) %
                  tabs.length;
          tabs[index]?.focus();
          tabs[index]?.click();
        }}
      >
        {content.tabs.map((item) => (
          <button
            key={item.id}
            type="button"
            role="tab"
            aria-selected={tab === item.id}
            tabIndex={tab === item.id ? 0 : -1}
            onClick={() => {
              if (tab === item.id) return;
              startLoading();
              setTab(item.id);
              setModule("");
              setYear("");
              setMonth("");
              resetPage();
            }}
          >
            <span className="material-symbols-outlined" aria-hidden="true">
              {item.icon}
            </span>
            {item.label}
          </button>
        ))}
      </div>
      <div className="activity-filter">
        <div className="activity-filter-field">
          <span className="activity-filter-label">Module</span>
          <AdminRecordsSortPicker
            label="Filter by module"
            menuLabel="Activity modules"
            placeholder="All modules"
            icon="expand_more"
            value={module}
            options={[
              { value: "", label: "All modules" },
              ...content.modules
                .filter(
                  (item) =>
                    tab === "all" ||
                    ["reservations", "billing", "finance"].includes(item.id),
                )
                .map((item) => ({ value: item.id, label: item.label })),
            ]}
            onChange={(value) => {
              if (value === module) return;
              startLoading();
              setModule(value);
              resetPage();
            }}
          />
        </div>
        <div className="activity-filter-field">
          <span className="activity-filter-label">Year</span>
          <AdminRecordsSortPicker
            label="Filter by year"
            menuLabel="Activity years"
            icon="calendar_month"
            placeholder="All years"
            value={year}
            options={[
              { value: "", label: "All years" },
              ...years.map((value) => ({ value, label: value })),
            ]}
            onChange={(value) => {
              if (value === year) return;
              startLoading();
              setYear(value);
              setMonth("");
              resetPage();
            }}
          />
        </div>
        <div className="activity-filter-field">
          <span className="activity-filter-label">Month</span>
          <AdminRecordsSortPicker
            label="Filter by month"
            menuLabel="Activity months"
            icon="expand_more"
            placeholder="All months"
            value={month}
            disabled={!year}
            options={[
              { value: "", label: "All months" },
              ...Array.from({ length: 12 }, (_, index) => ({
                value: String(index + 1).padStart(2, "0"),
                label: new Intl.DateTimeFormat("en-IN", {
                  month: "long",
                  timeZone: "UTC",
                }).format(new Date(Date.UTC(2020, index, 1))),
              })),
            ]}
            onChange={(value) => {
              if (value === month) return;
              startLoading();
              setMonth(value);
              resetPage();
            }}
          />
        </div>
        {yearsError && (
          <button
            type="button"
            className="activity-years-retry"
            onClick={() => setYearsAttempt((count) => count + 1)}
          >
            Retry years
          </button>
        )}
      </div>
      {result.loading ? (
        <AdminContentLoading label="Loading activity…" />
      ) : result.error ? (
        <div className="activity-state" role="alert">
          <p>Activity history could not be loaded.</p>
          <button
            type="button"
            onClick={() => {
              startLoading();
              setAttempt((value) => value + 1);
            }}
          >
            Try again
          </button>
        </div>
      ) : (
        <AdminRecordsTable
          emptyMessage="No activity recorded yet."
          table={{ id: "activity-history-table", columns: content.columns }}
          visibleRows={result.data}
          renderRow={(entry) => (
            <tr
              key={entry.id}
              className="hover:bg-surface-container-low/50 transition-colors"
            >
              <td
                data-label="Date & Time"
                className="py-3.5 px-4 text-on-surface-variant text-[11px]"
              >
                {displayDate(entry.createdAt)}
              </td>
              <td
                data-label="Activity"
                className="py-3.5 px-4 font-medium text-on-surface"
              >
                {labelFor(entry)}
              </td>
              <td data-label="Module" className="py-3.5 px-4">
                <span className="inline-flex items-center px-2 py-0.5 rounded bg-surface-container text-on-surface-variant text-[10px]">
                  {titleCase(entry.module)}
                </span>
              </td>
              <td
                data-label="Reference"
                className="py-3.5 px-4 text-primary text-[11px]"
              >
                {entry.reference || entry.entityId || "—"}
              </td>
              <td
                data-label="By"
                className="py-3.5 px-4 text-on-surface-variant"
              >
                {entry.actorId || "—"}
              </td>
              <td data-label="Details" className="py-3.5 px-4 text-right pr-6">
                <div className="admin-records-table-actions">
                  <button
                    type="button"
                    className="admin-records-table-action"
                    title="View details"
                    aria-label={"View " + labelFor(entry) + " details"}
                    onClick={() => setSelected(entry)}
                  >
                    <span
                      className="material-symbols-outlined"
                      aria-hidden="true"
                    >
                      visibility
                    </span>
                  </button>
                </div>
              </td>
            </tr>
          )}
          paginationContent={
            <div className="admin-records-pagination">
              <div className="admin-records-pagination-data">
                <span className="admin-records-pagination-total">
                  {result.data.length} records on this page
                </span>
              </div>
              <div
                className="admin-records-page-navigation"
                aria-label="Table pagination"
              >
                <button
                  type="button"
                  className="admin-records-page-navigation-button"
                  aria-label="Previous page"
                  disabled={!previous.length}
                  onClick={() => {
                    startLoading();
                    setCursor(previous.at(-1) ?? null);
                    setPrevious((items) => items.slice(0, -1));
                  }}
                >
                  <span
                    className="material-symbols-outlined"
                    aria-hidden="true"
                  >
                    chevron_left
                  </span>
                </button>
                <div
                  className="admin-records-page-navigation-count"
                  aria-live="polite"
                >
                  <span>
                    PAGE {String(previous.length + 1).padStart(2, "0")}
                  </span>
                </div>
                <button
                  type="button"
                  className="admin-records-page-navigation-button"
                  aria-label="Next page"
                  disabled={!result.nextCursor}
                  onClick={() => {
                    startLoading();
                    setPrevious((items) => [...items, cursor]);
                    setCursor(result.nextCursor);
                  }}
                >
                  <span
                    className="material-symbols-outlined"
                    aria-hidden="true"
                  >
                    chevron_right
                  </span>
                </button>
              </div>
            </div>
          }
        />
      )}
      {selected && (
        <ActivityDetails
          entry={selected}
          label={labelFor(selected)}
          onClose={() => setSelected(null)}
        />
      )}
    </section>
  );
}
