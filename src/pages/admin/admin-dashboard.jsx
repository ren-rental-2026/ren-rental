import { lazy, Suspense, useState } from "react";
import adminContent from "./admin-content.json";
import "../billing/billing.css";
import LoadingScreen from "../../components/LoadingScreen";
import { SectionCard } from "./admin-form-components";

const { navigationItems, adminPageDetails } = adminContent;
const Billing = lazy(() => import("../billing/billing"));
const Reservations = lazy(() => import("../reservations/reservations"));

export default function AdminDashboard({ activePage, onBack, onNavigate }) {
  const [portalRoot, setPortalRoot] = useState(null);
  const [menuOpen, setMenuOpen] = useState(false);
  const page =
    activePage === "billing" ? (
      <Billing portalRoot={portalRoot} />
    ) : activePage === "reservations" ? (
      <Reservations />
    ) : (
      <div className="flex w-full flex-col gap-gutter">
        <div className="rounded-DEFAULT border border-primary/20 bg-surface-container-lowest/40 p-5 shadow-sm">
          <nav className="mb-2 flex items-center gap-2 font-label-caps text-[11px] uppercase tracking-wider text-on-surface-variant">
            <span>Dashboard</span>
            <span className="text-outline">/</span>
            <span className="font-semibold text-primary">
              {adminPageDetails[activePage].title}
            </span>
          </nav>
          <h1 className="text-[22px] font-semibold tracking-wide text-on-surface">
            {adminPageDetails[activePage].title}
          </h1>
        </div>
        <SectionCard className="gap-2">
          <h2 className="text-[16px] font-semibold text-on-surface">
            {adminPageDetails[activePage].title}
          </h2>
          <p className="text-[13px] text-on-surface-variant">
            {adminPageDetails[activePage].description}
          </p>
        </SectionCard>
      </div>
    );

  return (
    <div
      className="billing-page bg-background font-body-md text-body-md text-on-surface"
      ref={setPortalRoot}
      onKeyDown={(event) => {
        if (event.key === "Escape") setMenuOpen(false);
      }}
    >
      <button
        type="button"
        className="admin-menu-toggle"
        aria-label={menuOpen ? "Close navigation" : "Open navigation"}
        aria-expanded={menuOpen}
        aria-controls="admin-sidebar"
        onClick={() => setMenuOpen((open) => !open)}
      >
        <span className="material-symbols-outlined" aria-hidden="true">
          {menuOpen ? "close" : "menu"}
        </span>
      </button>
      {menuOpen && (
        <button
          type="button"
          className="admin-menu-backdrop"
          aria-label="Close navigation"
          onClick={() => setMenuOpen(false)}
        />
      )}
      <aside
        id="admin-sidebar"
        className={`admin-sidebar ${menuOpen ? "admin-sidebar--open" : ""} fixed left-0 top-0 z-50 flex h-full w-72 flex-col justify-between bg-surface-container-lowest shadow-[0_1px_8px_rgba(0,0,0,0.04)]`}
      >
        <div className="flex flex-col">
          <div className="flex h-20 items-center gap-unit bg-surface-container-lowest px-gutter">
            <span className="material-symbols-outlined text-[28px] text-primary">
              speed
            </span>
            <span
              className="font-headline-md text-headline-md tracking-tight text-on-surface"
              style={{ fontSize: "24px", textTransform: "lowercase" }}
            >
              REN RENTAL
            </span>
          </div>
          <nav className="mt-unit flex flex-col gap-1 px-unit">
            {navigationItems.map(({ path, page: navPage, icon, label }) => (
              <a
                aria-current={activePage === navPage ? "page" : undefined}
                className={`flex items-center gap-unit px-unit py-unit transition-all ${
                  activePage === navPage
                    ? "bg-primary-container font-semibold text-on-primary-container shadow-[0_0_24px_rgba(212,175,55,0.15)]"
                    : "text-on-surface-variant hover:bg-surface-container hover:text-on-surface"
                }`}
                href={path}
                onClick={(event) => {
                  if (
                    event.button !== 0 ||
                    event.metaKey ||
                    event.ctrlKey ||
                    event.shiftKey ||
                    event.altKey
                  )
                    return;
                  event.preventDefault();
                  setMenuOpen(false);
                  onNavigate(path);
                }}
                key={path}
              >
                <span className="material-symbols-outlined text-[20px]">
                  {icon}
                </span>
                <span className="font-body-md text-body-md">{label}</span>
              </a>
            ))}
          </nav>
        </div>
        <div className="flex flex-col gap-unit bg-surface-container-low p-gutter">
          <div className="flex items-center justify-between text-on-surface-variant">
            <span className="font-label-caps text-label-caps uppercase">
              SYSTEM STATUS
            </span>
            <span className="font-label-caps text-label-caps text-primary">
              ENCRYPTED
            </span>
          </div>
          <div className="h-1 w-full rounded-full bg-surface-container-high">
            <div className="h-1 w-full rounded-full bg-primary" />
          </div>
        </div>
      </aside>

      <div className="admin-content pl-72">
        <header className="admin-header fixed left-72 right-0 top-0 z-40 h-20 bg-surface-dim/80 shadow-[0_1px_8px_rgba(0,0,0,0.04)] backdrop-blur-xl">
          <div className="flex h-20 w-full items-center justify-between px-gutter">
            <div className="flex items-center gap-gutter">
              <a
                className="flex items-center gap-1 font-label-caps text-label-caps uppercase tracking-wider text-on-surface-variant transition-colors hover:text-primary"
                href="/"
                onClick={(event) => {
                  event.preventDefault();
                  onBack?.();
                }}
              >
                <span className="material-symbols-outlined text-[16px]">
                  arrow_back
                </span>
                <span>Back to Public Site</span>
              </a>
              <div className="h-4 w-px bg-surface-container-highest" />
              <div className="flex items-center gap-unit text-on-surface-variant">
                <span className="material-symbols-outlined text-[16px] text-primary">
                  schedule
                </span>
                <span className="font-label-caps text-label-caps uppercase tracking-widest">
                  {new Intl.DateTimeFormat("en-IN", {
                    dateStyle: "medium",
                    timeStyle: "short",
                    timeZone: "Asia/Kolkata",
                  }).format(new Date())}{" "}
                  IST
                </span>
              </div>
            </div>
            <div className="flex items-center gap-gutter">
              <div className="flex items-center gap-unit rounded-full bg-surface-container px-unit py-1">
                <span className="h-2 w-2 rounded-full bg-primary" />
                <span className="font-label-caps text-label-caps uppercase tracking-wider text-on-surface">
                  SECURITY CLEARANCE: L4 ACTIVE
                </span>
              </div>
              <div className="flex items-center gap-unit">
                <div className="flex flex-col text-right">
                  <span className="font-body-md text-body-md font-semibold leading-none text-on-surface">
                    Commander Vance
                  </span>
                  <span className="mt-1 font-label-caps text-label-caps text-on-surface-variant">
                    MASTER DISPATCH
                  </span>
                </div>
                <div className="flex h-8 w-8 items-center justify-center rounded-full bg-primary">
                  <span className="material-symbols-outlined text-[18px] text-on-primary">
                    person
                  </span>
                </div>
              </div>
            </div>
          </div>
        </header>

        <main
          className="min-h-screen w-full bg-background px-gutter pb-gutter pt-20"
          style={{
            background:
              "radial-gradient(circle at 85% 15%, rgba(212, 175, 55, 0.04) 0%, transparent 45%), radial-gradient(circle at 10% 70%, rgba(212, 175, 55, 0.03) 0%, transparent 50%), #0e0e0e",
          }}
        >
          <Suspense fallback={<LoadingScreen />}>{page}</Suspense>
        </main>
      </div>
    </div>
  );
}
