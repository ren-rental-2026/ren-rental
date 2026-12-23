/*
 * @author Sathis Kumar Chandran <sathiskumarc0304@gmail.com>
 * GitHub: sathiskumar-c
 */
import { useEffect, useRef, useState } from "react";
import AdminHeader from "../layout/AdminHeader.jsx";
import { useAdminContent } from "../shared/admin-content-context.js";
import { listActivity } from "../../../services/admin/activity.js";
import AdminContentLoading from "../shared/AdminContentLoading.jsx";
import "./ActivityHistory.scss";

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
    listActivity({ tab, module, cursor, signal: controller.signal })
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
  }, [tab, module, cursor, attempt]);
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
    <section className="admin-records-page activity-history">
      <AdminHeader
        header={content}
        breadcrumbTrail={content.breadcrumbTrail}
        actions={[]}
        showBadge={false}
      />
      <div
        className="activity-tabs"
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
        <label>
          Module{" "}
          <select
            value={module}
            onChange={(event) => {
              startLoading();
              setModule(event.target.value);
              resetPage();
            }}
          >
            <option value="">All modules</option>
            {content.modules
              .filter(
                (item) =>
                  tab === "all" ||
                  ["reservations", "billing", "finance"].includes(item.id),
              )
              .map((item) => (
                <option value={item.id} key={item.id}>
                  {item.label}
                </option>
              ))}
          </select>
        </label>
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
        <div className="activity-table-wrap">
          <table>
            <thead>
              <tr>
                {content.columns.map((column) => (
                  <th scope="col" key={column}>
                    {column}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {!result.data.length && (
                <tr>
                  <td
                    colSpan={content.columns.length}
                    className="activity-empty"
                  >
                    No activity recorded yet.
                  </td>
                </tr>
              )}
              {result.data.map((entry) => (
                <tr key={entry.id}>
                  <td>{displayDate(entry.createdAt)}</td>
                  <td>{labelFor(entry)}</td>
                  <td>
                    <span className="activity-module">
                      {titleCase(entry.module)}
                    </span>
                  </td>
                  <td>{entry.reference || entry.entityId || "—"}</td>
                  <td>{entry.actorId}</td>
                  <td>
                    <button
                      className="activity-view"
                      type="button"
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
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          <div className="activity-pagination">
            <button
              type="button"
              disabled={!previous.length}
              onClick={() => {
                startLoading();
                setCursor(previous.at(-1) ?? null);
                setPrevious((items) => items.slice(0, -1));
              }}
            >
              Previous
            </button>
            <span>Page {previous.length + 1}</span>
            <button
              type="button"
              disabled={!result.nextCursor}
              onClick={() => {
                startLoading();
                setPrevious((items) => [...items, cursor]);
                setCursor(result.nextCursor);
              }}
            >
              Next
            </button>
          </div>
        </div>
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
