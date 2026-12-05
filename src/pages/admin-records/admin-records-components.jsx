/*
 * @author Sathis Kumar Chandran <sathiskumarc0304@gmail.com>
 * GitHub: sathiskumar-c
 */
import AdminBreadcrumbs from "../admin/AdminBreadcrumbs";

export function AdminRecordsCreateButton({ label, icon, onClick }) {
  return (
    <button
      type="button"
      className="flex items-center gap-2 rounded bg-gradient-to-r from-primary via-primary-container to-primary-fixed-dim px-4 py-2.5 text-xs font-semibold tracking-wide text-on-primary shadow-sm transition-all duration-200 hover:shadow-[0_0_20px_rgba(242,202,80,0.3)]"
      onClick={onClick}
    >
      <span
        className="material-symbols-outlined text-[16px]"
        aria-hidden="true"
      >
        {icon}
      </span>
      <span>{label}</span>
    </button>
  );
}

export function AdminRecordsHeader({
  header,
  breadcrumbTrail,
  exportLedger,
  onNavigate,
}) {
  const {
    title,
    badge,
    badgeTone,
    exportLabel,
    createLabel,
    createIcon,
    createPath,
  } = header;
  return (
    <>
      {/* Top Ambient Glow */}
      <div className="relative w-full">
        <div className="absolute -top-12 left-1/3 w-96 h-40 bg-primary/5 rounded-full blur-[100px] pointer-events-none"></div>
        <div className="absolute -top-8 right-1/4 w-80 h-32 bg-primary-container/5 rounded-full blur-[90px] pointer-events-none"></div>
      </div>
      {/* Header Section */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 py-6 border-b border-outline-variant/20">
        <div className="flex flex-col gap-2">
          {/* Breadcrumb */}
          <AdminBreadcrumbs
            trail={breadcrumbTrail}
            className="flex items-center gap-2"
            itemClassName="font-label-caps text-outline text-[10px] tracking-[0.2em] uppercase"
            separatorClassName="text-outline-variant text-[10px]"
            currentClassName="font-label-caps text-primary text-[10px] tracking-[0.2em] uppercase font-bold"
          />
          <div className="flex items-center gap-4 flex-wrap">
            <h1 className="font-headline-md text-headline-md text-on-surface font-semibold tracking-tight">
              {Array.isArray(title) ? (
                <>
                  {title[0]}{" "}
                  <span className="font-normal text-primary text-xl font-headline-md tracking-normal">
                    &amp;
                  </span>{" "}
                  {title[1]}
                </>
              ) : (
                title
              )}
            </h1>
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-surface-container-high/80 text-on-surface-variant">
              <span
                className={
                  badgeTone === "emerald"
                    ? "w-1.5 h-1.5 rounded-full bg-emerald-400"
                    : "w-1.5 h-1.5 rounded-full bg-primary"
                }
              ></span>
              <span className="font-label-caps text-[10px] tracking-wider uppercase text-outline">
                {badge}
              </span>
            </div>
          </div>
        </div>
        {/* Action Buttons */}
        <div className="flex items-center gap-3">
          <button
            className="group flex items-center gap-2 px-4 py-2.5 rounded bg-surface-container-low hover:bg-surface-container-high text-on-surface text-xs font-medium tracking-wide transition-all duration-200 shadow-sm"
            onClick={() => {
              exportLedger();
            }}
          >
            <span className="material-symbols-outlined text-[16px] text-outline group-hover:text-on-surface transition-colors">
              file_download
            </span>
            <span>{exportLabel}</span>
          </button>
          <AdminRecordsCreateButton
            label={createLabel}
            icon={createIcon}
            onClick={() => onNavigate(createPath)}
          />
        </div>
      </div>
    </>
  );
}
const cardTones = {
  primary: { text: "text-primary", hover: "group-hover:bg-primary/10" },
  emerald: { text: "text-emerald-400", hover: "group-hover:bg-emerald-400/10" },
  amber: { text: "text-amber-400", hover: "group-hover:bg-amber-400/10" },
  rose: { text: "text-rose-400", hover: "group-hover:bg-rose-400/10" },
};
export function AdminRecordsSummary({ cards }) {
  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4 mt-6">
      {cards.map((card) => {
        const tone = cardTones[card.tone || "primary"];
        return (
          <div
            key={card.label}
            className="relative overflow-hidden rounded bg-surface-container-low p-5 flex flex-col justify-between group hover:bg-surface-container transition-all duration-300"
          >
            <div className="flex items-start justify-between">
              <div className="flex flex-col">
                <span className="font-label-caps text-[10px] tracking-[0.16em] uppercase text-outline">
                  {card.label}
                </span>
                <div className="flex items-baseline gap-1 mt-2">
                  {card.currency && (
                    <span
                      className={`text-xs font-semibold ${tone.text} font-headline-md`}
                    >
                      {card.currency}
                    </span>
                  )}
                  <span className="text-[20px] font-semibold text-on-surface font-headline-md">
                    {card.value}
                  </span>
                </div>
              </div>
              <div
                className={`w-8 h-8 rounded bg-surface-container-high flex items-center justify-center ${tone.text} ${tone.hover} transition-colors`}
              >
                <span
                  className="material-symbols-outlined text-[18px]"
                  aria-hidden={card.hideIcon}
                >
                  {card.icon}
                </span>
              </div>
            </div>
            <div className="flex items-center justify-between mt-4 pt-3 border-t border-outline-variant/15 text-[11px]">
              {card.dot ? (
                <div className="flex items-center gap-1.5">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-400"></span>
                  <span className={`${tone.text} font-medium tracking-wide`}>
                    {card.left}
                  </span>
                </div>
              ) : (
                <span
                  className={
                    card.tone
                      ? `${tone.text} font-medium`
                      : "text-outline text-xs"
                  }
                >
                  {card.left}
                </span>
              )}
              <span
                className={
                  card.tone
                    ? "text-outline text-xs"
                    : "text-primary font-medium tracking-wide"
                }
              >
                {card.right}
              </span>
            </div>
          </div>
        );
      })}
    </div>
  );
}
export function AdminRecordsFilters({
  search,
  query,
  setSearch,
  tabs,
  status,
  setStatus,
  wrapTabs,
  children,
}) {
  return (
    <div className="admin-records-filter-bar mt-6 p-3 rounded bg-surface-container-low flex flex-col xl:flex-row items-stretch xl:items-center justify-between gap-4">
      {/* Left: Tabs & Search */}
      <div className="admin-records-filter-primary flex flex-col md:flex-row items-stretch md:items-center gap-3 flex-1">
        {/* Search Input */}
        <div className="admin-records-filter-search relative flex-1 min-w-0">
          <span className="material-symbols-outlined absolute left-3 top-1/2 -translate-y-1/2 text-[16px] text-outline">
            search
          </span>
          <input
            className="w-full bg-surface-container-lowest text-on-surface text-xs rounded pl-9 pr-3 py-2 outline-none focus:ring-1 focus:ring-primary/40 placeholder:text-outline/60 transition-all font-body-md"
            id={search.id}
            aria-label={search.placeholder}
            value={query}
            onChange={(event) => setSearch(event.target.value)}
            placeholder={search.placeholder}
            type="text"
          />
        </div>
        {/* Filter Tabs */}
        <div
          className={`flex items-center p-1 rounded bg-surface-container-lowest gap-1${wrapTabs ? " overflow-x-auto" : ""}`}
        >
          {tabs.map(({ value, label, count }) => (
            <button
              key={value}
              type={wrapTabs ? "button" : undefined}
              className={`tab-btn px-3 py-1 rounded text-xs font-medium tracking-wide transition-all ${wrapTabs ? "whitespace-nowrap text-on-surface-variant hover:text-on-surface" : value === "ALL" ? "bg-surface-container-high text-primary shadow-xs" : "text-on-surface-variant hover:text-on-surface"}`}
              aria-pressed={status === value}
              onClick={() => setStatus(value)}
            >
              {label}{" "}
              <span className="text-[10px] opacity-75 font-label-caps">
                ({count})
              </span>
            </button>
          ))}
        </div>
      </div>
      {children}
    </div>
  );
}
const alignments = {
  5: " text-right",
  6: " text-center",
  7: " text-right pr-6",
};
export function AdminRecordsTable({
  table,
  visibleRows,
  renderRow,
  pagination,
}) {
  return (
    <div className="mt-4 rounded bg-surface-container-lowest overflow-hidden shadow-xl">
      <div className="overflow-x-auto">
        <table className="w-full text-left border-collapse" id={table.id}>
          <thead>
            <tr className="bg-surface-container-low text-outline uppercase font-label-caps text-[10px] tracking-[0.16em] border-b border-outline-variant/15 select-none">
              {table.columns.map((column, index) => (
                <th
                  key={column}
                  className={`py-3.5 px-4 font-semibold${alignments[index] || ""}`}
                >
                  {column}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-outline-variant/10 text-xs font-body-md text-on-surface">
            {visibleRows.length === 0 && (
              <tr>
                <td
                  colSpan={table.columns.length}
                  className="p-6 text-center text-outline"
                >
                  No matching records found.
                </td>
              </tr>
            )}
            {visibleRows.map(renderRow)}
          </tbody>
        </table>
      </div>
      {/* Bottom Pagination Strip */}
      <div className="admin-records-pagination">
        <div className="admin-records-pagination-data">
          <div className="admin-records-pagination-range">
            <span className="admin-records-pagination-label">Range:</span>
            <span className="admin-records-pagination-range-value">
              {String(pagination.rangeStart).padStart(2, "0")} —{" "}
              {String(pagination.rangeEnd).padStart(2, "0")}
            </span>
            <span className="admin-records-pagination-separator">//</span>
            <span className="admin-records-pagination-total">
              {pagination.total} Total Records
            </span>
          </div>
          <span
            className="admin-records-pagination-divider"
            aria-hidden="true"
          />
          <div className="admin-records-pagination-density">
            <span className="admin-records-pagination-label">
              Page Density:
            </span>
            <div
              className="admin-records-pagination-segments"
              role="group"
              aria-label="Records per page"
            >
              {pagination.pageSizeOptions.map((size) => (
                <button
                  key={size}
                  type="button"
                  className={`admin-records-pagination-segment${size === pagination.pageSize ? " is-active" : ""}`}
                  aria-pressed={size === pagination.pageSize}
                  onClick={() => pagination.setPageSize(size)}
                >
                  {size}
                </button>
              ))}
            </div>
          </div>
        </div>
        <div
          className="admin-records-page-navigation"
          aria-label="Table pagination"
        >
          <button
            type="button"
            className="admin-records-page-navigation-button"
            aria-label="First page"
            disabled={pagination.currentPage === 1}
            onClick={() => pagination.setPage(1)}
          >
            <span className="material-symbols-outlined" aria-hidden="true">
              first_page
            </span>
          </button>
          <button
            type="button"
            className="admin-records-page-navigation-button"
            aria-label="Previous page"
            disabled={pagination.currentPage === 1}
            onClick={() => pagination.setPage(pagination.currentPage - 1)}
          >
            <span className="material-symbols-outlined" aria-hidden="true">
              chevron_left
            </span>
          </button>
          <div
            className="admin-records-page-navigation-count"
            aria-live="polite"
          >
            <span>PAGE {String(pagination.currentPage).padStart(2, "0")}</span>
            <span className="admin-records-pagination-separator">/</span>
            <span>{String(pagination.pageCount).padStart(2, "0")}</span>
          </div>
          <button
            type="button"
            className="admin-records-page-navigation-button"
            aria-label="Next page"
            disabled={pagination.currentPage === pagination.pageCount}
            onClick={() => pagination.setPage(pagination.currentPage + 1)}
          >
            <span className="material-symbols-outlined" aria-hidden="true">
              chevron_right
            </span>
          </button>
          <button
            type="button"
            className="admin-records-page-navigation-button"
            aria-label="Last page"
            disabled={pagination.currentPage === pagination.pageCount}
            onClick={() => pagination.setPage(pagination.pageCount)}
          >
            <span className="material-symbols-outlined" aria-hidden="true">
              last_page
            </span>
          </button>
        </div>
      </div>
    </div>
  );
}
export function AdminRecordStatus({ status, color, dot }) {
  return (
    <span
      className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full font-label-caps text-[9px] tracking-wider uppercase font-semibold ${color}`}
    >
      <span className={`w-1 h-1 rounded-full ${dot}`} />
      {status}
    </span>
  );
}
export function AdminRecordActions({ actions, recordId, handlers }) {
  return (
    <div className="admin-records-table-actions">
      {actions.map((action, index) =>
        action ? (
          <button
            key={action.id}
            type="button"
            className={
              action.id === "cancel"
                ? "admin-records-table-action admin-records-table-action--cancel"
                : "admin-records-table-action"
            }
            title={action.title}
            aria-label={
              action.ariaLabel ? `${action.ariaLabel} ${recordId}` : undefined
            }
            onClick={() => handlers[action.id](recordId)}
          >
            <span
              className={
                action.iconSize
                  ? "material-symbols-outlined text-[16px]"
                  : "material-symbols-outlined"
              }
              aria-hidden={action.ariaLabel ? "true" : undefined}
            >
              {action.icon}
            </span>
          </button>
        ) : (
          <span key={index} aria-hidden="true" />
        ),
      )}
    </div>
  );
}
