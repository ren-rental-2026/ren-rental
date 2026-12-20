/*
 * @author Sathis Kumar Chandran <sathiskumarc0304@gmail.com>
 * GitHub: sathiskumar-c
 */
import { useId, useState } from "react";
import { DropdownField } from "../shared/AdminFormComponents.jsx";
import { formatDashboardPeriod, formatRupees } from "./dashboard-format.js";
import { useDashboardContent } from "./dashboard-content-context.js";

export function DashboardIcon({ name }) {
  return (
    <span className="material-symbols-outlined" aria-hidden="true">
      {name}
    </span>
  );
}

export function DashboardCards({
  values,
  details,
  activePercent,
  completedPercent,
  history,
}) {
  const copy = useDashboardContent();
  const gradient = useId().replaceAll(":", "");
  const amounts = (history ?? []).map((item) => item.credit);
  const max = Math.max(1, ...amounts);
  const points = amounts.map((value, index) => [
    3 + (index * 94) / Math.max(1, amounts.length - 1),
    37 - (value / max) * 32,
  ]);
  const line = points.map((point) => point.join(",")).join(" ");
  return (
    <section className="dashboard-cards">
      {copy.cards.map(({ key, label, icon }) => (
        <article className={"dashboard-card dashboard-card-" + key} key={key}>
          <div className="dashboard-card-label">
            {label}
            {key !== "invoiced" && <DashboardIcon name={icon} />}
          </div>
          <div className="dashboard-card-main">
            <div>
              <strong>{values[key] ?? "—"}</strong>
            </div>
            {key === "invoiced" && points.length > 1 && (
              <svg
                className="dashboard-spark"
                viewBox="0 0 100 40"
                aria-hidden="true"
              >
                <defs>
                  <linearGradient id={gradient} x2="0" y2="1">
                    <stop
                      stopColor="var(--admin-primary, #f2ca50)"
                      stopOpacity=".3"
                    />
                    <stop
                      offset="1"
                      stopColor="var(--admin-primary, #f2ca50)"
                      stopOpacity="0"
                    />
                  </linearGradient>
                </defs>
                <polygon
                  points={`3,40 ${line} 97,40`}
                  fill={`url(#${gradient})`}
                />
                <polyline
                  points={line}
                  fill="none"
                  stroke="var(--admin-primary, #f2ca50)"
                  strokeWidth="2"
                />
              </svg>
            )}
          </div>
          {key === "confirmed" && activePercent != null && (
            <div className="dashboard-card-progress">
              <div className="dashboard-progress">
                <i style={{ width: activePercent + "%" }} />
                <i style={{ width: completedPercent + "%" }} />
              </div>
              <small>
                {activePercent}% Active{" "}
                <span>{completedPercent}% Completed</span>
              </small>
            </div>
          )}
          {details[key] && (
            <div className="dashboard-card-footer">
              <span>{details[key].left}</span>
              <strong>{details[key].right}</strong>
            </div>
          )}
        </article>
      ))}
    </section>
  );
}

export function DashboardPanel({
  title,
  children,
  action,
  subtitle,
  className = "",
}) {
  return (
    <section className={"dashboard-panel " + className}>
      <div className="dashboard-panel-heading">
        <div>
          <h2>{title}</h2>
          {subtitle && <small>{subtitle}</small>}
        </div>
        {action}
      </div>
      {children}
    </section>
  );
}

export function DashboardTable({ title, columns, rows, action }) {
  const copy = useDashboardContent();
  return (
    <DashboardPanel
      title={title}
      action={action}
      className="dashboard-table-panel"
    >
      <div className="dashboard-table-scroll">
        <table>
          <thead>
            <tr>
              {columns.map((column) => (
                <th key={column}>{column}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((row, index) => (
              <tr key={index}>
                {row.map((cell, position) => (
                  <td key={position}>{cell}</td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {!rows.length && <p>{copy.labels.empty}</p>}
    </DashboardPanel>
  );
}

export function DashboardLink({ label, path, onNavigate, outlined = false }) {
  return (
    <button
      className={"dashboard-link" + (outlined ? " dashboard-outline" : "")}
      type="button"
      onClick={() => onNavigate?.(path)}
    >
      {label} <DashboardIcon name="arrow_forward" />
    </button>
  );
}

export function DashboardMetric({ label, value, icon }) {
  return (
    <div className="dashboard-metric">
      <span>
        {icon && <DashboardIcon name={icon} />}
        {label}
      </span>
      <strong>{value}</strong>
    </div>
  );
}

export function DashboardDonut({ items }) {
  const copy = useDashboardContent();
  const total = items.reduce((sum, item) => sum + item.value, 0);
  let offset = 0;
  const segments = items.map((item) => {
    const start = offset;
    offset += total ? (item.value / total) * 100 : 0;
    return item.color + " " + start + "% " + offset + "%";
  });
  return (
    <>
      <div
        className="dashboard-donut"
        style={{
          background: total
            ? "conic-gradient(" + segments.join(",") + ")"
            : "var(--admin-surface-container-highest, #38362f)",
        }}
      >
        <div>
          <strong>{total}</strong>
          <small>{copy.labels.total}</small>
        </div>
      </div>
      <div className="dashboard-legend">
        {items.map((item) => (
          <div className="dashboard-metric" key={item.label}>
            <span>
              <i style={{ background: item.color }} />
              {item.label}
            </span>
            <strong>
              {item.value}{" "}
              <small>
                ({total ? ((item.value / total) * 100).toFixed(1) : 0}%)
              </small>
            </strong>
          </div>
        ))}
      </div>
    </>
  );
}

export function DashboardYearPicker({ year, years, onYear }) {
  const copy = useDashboardContent();
  const latest = Number(
    (years ?? []).slice().sort().at(-1) || year || new Date().getFullYear(),
  );
  const choices = [latest, latest - 1, latest - 2].map(String);
  return (
    <div className="dashboard-year-picker">
      <DropdownField
        label={copy.labels.year}
        hideLabel
        value={year}
        placeholder="—"
        options={choices.map((item) => ({
          value: item,
          label: item,
          disabled: !(years ?? []).includes(item),
        }))}
        onChange={(item) => onYear?.(item)}
      />
    </div>
  );
}

export function DashboardChart({ history, period, onPeriod }) {
  const copy = useDashboardContent();
  const [activePoint, setActivePoint] = useState(null);
  const gradient = useId().replaceAll(":", "");
  const periods = ["weekly", "monthly", "quarterly"];
  const max = Math.max(
    1,
    ...(history ?? []).flatMap((item) => [item.credit, item.debit]),
  );
  const x = (index) =>
    history.length === 1
      ? 360
      : 76 + (index * 616) / Math.max(1, history.length - 1);
  const y = (value) => 185 - (value / max) * 160;
  const points = (key) =>
    history.map((item, index) => [x(index), y(item[key])].join(",")).join(" ");
  return (
    <>
      <div className="dashboard-chart-controls">
        <div className="dashboard-chart-key">
          <span>
            <i />
            {copy.labels.credit}
          </span>
          <span>
            <i />
            {copy.labels.debit}
          </span>
        </div>
        <div className="dashboard-periods">
          {periods.map((key) => (
            <button
              type="button"
              key={key}
              aria-pressed={period === key}
              onClick={() => onPeriod(key)}
            >
              {copy.labels[key]}
            </button>
          ))}
        </div>
      </div>
      {!history?.length ? (
        <p>{copy.labels.empty}</p>
      ) : (
        <div className="dashboard-line-chart">
          <svg
            viewBox="0 0 720 220"
            role="img"
            aria-label={copy.sections.cashflow}
          >
            <defs>
              <linearGradient id={gradient} x2="0" y2="1">
                <stop
                  stopColor="var(--admin-primary, #f2ca50)"
                  stopOpacity=".28"
                />
                <stop
                  offset="1"
                  stopColor="var(--admin-primary, #f2ca50)"
                  stopOpacity="0"
                />
              </linearGradient>
            </defs>
            {[0, 1, 2, 3, 4].map((step) => (
              <g key={step}>
                <line
                  x1="65"
                  x2="700"
                  y1={y((max * step) / 4)}
                  y2={y((max * step) / 4)}
                  stroke="var(--admin-surface-container-highest, #353534)"
                  strokeDasharray="3 4"
                />
                <text x="57" y={y((max * step) / 4) + 4} textAnchor="end">
                  {new Intl.NumberFormat("en-IN", {
                    notation: "compact",
                    maximumFractionDigits: 1,
                  })
                    .format((max * step) / 4)
                    .replace(/^/, "₹")}
                </text>
              </g>
            ))}
            {history.length > 1 && (
              <polygon
                points={`${x(0)},185 ${points("credit")} ${x(history.length - 1)},185`}
                fill={`url(#${gradient})`}
              />
            )}
            <polyline
              points={points("debit")}
              fill="none"
              stroke="var(--admin-outline, #99907c)"
              strokeWidth="2"
              strokeDasharray="6 4"
            />
            <polyline
              points={points("credit")}
              fill="none"
              stroke="var(--admin-primary, #f2ca50)"
              strokeWidth="2.5"
            />
            {history.map((item, index) => (
              <g key={item.month}>
                <circle
                  cx={x(index)}
                  cy={y(item.credit)}
                  r="4"
                  fill="var(--admin-surface-container, #201f1f)"
                  stroke="var(--admin-primary, #f2ca50)"
                  strokeWidth="2"
                >
                  <title>{formatRupees(item.credit)}</title>
                </circle>
                <circle
                  cx={x(index)}
                  cy={y(item.debit)}
                  r="3.5"
                  fill="var(--admin-surface-container, #201f1f)"
                  stroke="var(--admin-outline, #99907c)"
                  strokeWidth="2"
                />
                {[item.credit, item.debit].map((value, series) => (
                  <circle
                    key={series}
                    cx={x(index)}
                    cy={y(value)}
                    r="9"
                    fill="transparent"
                    tabIndex={0}
                    role="button"
                    aria-label={
                      formatDashboardPeriod(item.month) +
                      " · " +
                      copy.labels.credit +
                      " " +
                      formatRupees(item.credit) +
                      " · " +
                      copy.labels.debit +
                      " " +
                      formatRupees(item.debit)
                    }
                    onMouseEnter={() => setActivePoint(index)}
                    onMouseLeave={() => setActivePoint(null)}
                    onFocus={() => setActivePoint(index)}
                    onBlur={() => setActivePoint(null)}
                    onClick={() => setActivePoint(index)}
                    onKeyDown={(event) => {
                      if (event.key === "Escape") setActivePoint(null);
                    }}
                  />
                ))}
                <text x={x(index)} y="211" textAnchor="middle">
                  {formatDashboardPeriod(item.month)}
                </text>
              </g>
            ))}
          </svg>
          {activePoint !== null && history[activePoint] && (
            <div
              className="dashboard-chart-tooltip"
              role="tooltip"
              style={{
                left:
                  Math.min(76, Math.max(12, (x(activePoint) / 720) * 100)) +
                  "%",
                top:
                  Math.max(
                    4,
                    (y(
                      Math.max(
                        history[activePoint].credit,
                        history[activePoint].debit,
                      ),
                    ) /
                      220) *
                      100 -
                      8,
                  ) + "%",
              }}
            >
              <strong>
                {formatDashboardPeriod(history[activePoint].month)}
              </strong>
              <span>
                {copy.labels.credit}
                <b>{formatRupees(history[activePoint].credit)}</b>
              </span>
              <span>
                {copy.labels.debit}
                <b>{formatRupees(history[activePoint].debit)}</b>
              </span>
              <span>
                {copy.labels.net}
                <b>
                  {formatRupees(
                    history[activePoint].credit - history[activePoint].debit,
                  )}
                </b>
              </span>
            </div>
          )}
        </div>
      )}
    </>
  );
}

export function DashboardBadge({ status }) {
  const normalized = String(status).toLowerCase().replaceAll(" ", "-");
  return (
    <span className={"dashboard-badge status-" + normalized}>
      <i />
      {status}
    </span>
  );
}
