/*
 * @author Sathis Kumar Chandran <sathiskumarc0304@gmail.com>
 * GitHub: sathiskumar-c
 */
import AdminBreadcrumbs from "./AdminBreadcrumbs.jsx";
import { useLoadingHeader } from "../shared/admin-loading-header.js";
import "./AdminHeader.scss";

export function AdminHeaderStatus({ icon, label }) {
  return (
    <div
      aria-label={label}
      className="admin-page-status flex items-center gap-2 self-start rounded-DEFAULT border border-primary/30 bg-surface-container-low px-4 py-2 font-label-caps text-[10px] uppercase tracking-wider text-primary shadow-sm md:self-auto"
      role="status"
      style={{
        borderRadius: 2,
        minWidth: 152,
        height: 44,
        boxSizing: "border-box",
      }}
    >
      <span
        className="material-symbols-outlined text-[18px]"
        aria-hidden="true"
      >
        {icon}
      </span>
      <span>{label}</span>
    </div>
  );
}

export function AdminCreateButton({ label, icon, onClick, className }) {
  return (
    <button
      type="button"
      className={
        className ||
        "flex items-center gap-2 rounded bg-gradient-to-r from-primary via-primary-container to-primary-fixed-dim px-4 py-2.5 text-xs font-semibold tracking-wide text-on-primary shadow-sm transition-all duration-200 hover:shadow-[0_0_20px_color-mix(in_srgb,_var(--admin-primary,_#f2ca50)_30%,_transparent)]"
      }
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

function AdminHeaderAction({ action }) {
  if (action.variant === "secondary") {
    return (
      <button
        disabled={action.disabled}
        className={
          action.className ||
          "group flex items-center gap-2 px-4 py-2.5 rounded bg-surface-container-low hover:bg-surface-container-high text-on-surface text-xs font-medium tracking-wide transition-all duration-200 shadow-sm"
        }
        onClick={() => action.onClick?.()}
      >
        {action.icon && (
          <span className="material-symbols-outlined text-[16px] text-outline group-hover:text-on-surface transition-colors">
            {action.icon}
          </span>
        )}
        <span>{action.label}</span>
      </button>
    );
  }

  return (
    <AdminCreateButton
      icon={action.icon}
      label={action.label}
      onClick={action.onClick}
      className={action.className}
    />
  );
}

export default function AdminHeader({
  header,
  breadcrumbTrail,
  actions,
  exportLedger,
  onNavigate,
  onCreate,
  showBadge = true,
  showExport = true,
  compact = false,
  trailingContent,
  strongDivider = false,
}) {
  const sharedHeader = useLoadingHeader();
  if (sharedHeader) {
    header = { ...header, ...sharedHeader.header };
    breadcrumbTrail = sharedHeader.breadcrumbTrail;
  }
  const {
    title,
    badge,
    badgeTone,
    exportLabel,
    createLabel,
    createIcon,
    createPath,
    description,
  } = header;
  const headerActions =
    actions ??
    [
      showExport && {
        id: "export",
        label: exportLabel,
        icon: "file_download",
        variant: "secondary",
        onClick: exportLedger,
      },
      createLabel && {
        id: "create",
        label: createLabel,
        icon: createIcon,
        variant: "primary",
        onClick: onCreate || (() => onNavigate(createPath)),
      },
    ].filter(Boolean);
  const headerClassName = compact
    ? "flex flex-col lg:flex-row lg:items-center justify-between gap-4"
    : `flex flex-col lg:flex-row lg:items-end justify-between gap-6 py-6 border-b ${strongDivider ? "border-outline-variant/40" : "border-outline-variant/20"}`;

  return (
    <>
      <div className="relative w-full">
        <div className="absolute -top-12 left-1/3 w-96 h-40 bg-primary/5 rounded-full blur-[100px] pointer-events-none"></div>
        <div className="absolute -top-8 right-1/4 w-80 h-32 bg-primary-container/5 rounded-full blur-[90px] pointer-events-none"></div>
      </div>
      {/* Header Section */}
      <div className={headerClassName}>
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
            {showBadge && (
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
            )}
          </div>
          {description && (
            <p className="font-body-md text-sm text-on-surface-variant mt-1">
              {description}
            </p>
          )}
        </div>
        {/* Action Buttons */}
        <div className="flex items-center gap-3">
          {trailingContent ??
            headerActions.map((action, index) => (
              <AdminHeaderAction
                action={action}
                key={action.id || `${action.variant}-${index}`}
              />
            ))}
        </div>
      </div>
    </>
  );
}
