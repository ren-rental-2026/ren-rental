import AdminSidebar from "./admin-sidebar";
import { lazy, Suspense, useState } from "react";
import adminContent from "../../data/admin-content.json";
import "../billing/billing.css";
import LoadingScreen from "../../components/LoadingScreen";
import { SectionCard } from "./admin-form-components";

const { pages: adminPageDetails } = adminContent.content;
const AllReservations = lazy(() => import("../admin-records/all-reservation"));
const BillingHistory = lazy(() => import("../admin-records/billing-history"));
const Billing = lazy(() => import("../billing/billing"));
const Reservations = lazy(() => import("../reservations/reservations"));

export default function AdminDashboard({
  activePage,
  invoiceReservationId,
  onBack,
  onNavigate,
  reservationId,
}) {
  const [portalRoot, setPortalRoot] = useState(null);
  const [menuOpen, setMenuOpen] = useState(false);
  const page =
    activePage === "all-reservations" ? (
      <AllReservations onNavigate={onNavigate} />
    ) : activePage === "billing-history" ? (
      <BillingHistory
        key={invoiceReservationId || "billing-history"}
        initialReservationId={invoiceReservationId}
        onNavigate={onNavigate}
      />
    ) : activePage === "billing" ? (
      <Billing portalRoot={portalRoot} />
    ) : activePage === "reservations" ? (
      <Reservations
        key={reservationId || "new-reservation"}
        onNavigate={onNavigate}
        reservationId={reservationId}
      />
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
      <AdminSidebar
        menuOpen={menuOpen}
        onNavigate={(path) => {
          setMenuOpen(false);
          onNavigate(path);
        }}
      />

      <div className="admin-content pl-72">
        <header className="admin-header fixed top-0 left-72 right-0 h-20 bg-surface-container-lowest/90 backdrop-blur-xl border-b border-outline-variant/30 z-40 px-8 flex items-center justify-between shadow-[0_4px_20px_rgba(0,0,0,0.5)]">
          <div className="flex items-center gap-6">
            <a
              className="flex items-center gap-2 px-3 py-1.5 rounded border border-outline-variant/40 text-on-surface-variant hover:border-primary hover:text-primary transition-all duration-200"
              href="/"
              onClick={(event) => {
                event.preventDefault();
                onBack?.();
              }}
            >
              <span className="material-symbols-outlined text-[16px]">
                arrow_back
              </span>
              <span className="font-label-caps text-[11px] tracking-wider uppercase">
                BACK TO PUBLIC SITE
              </span>
            </a>
            <div className="hidden xl:flex items-center gap-2 text-outline">
              <span className="material-symbols-outlined text-[16px]">
                schedule
              </span>
              <span className="font-label-caps text-on-surface-variant text-[11px] tracking-wider">
                {new Intl.DateTimeFormat("en-IN", {
                  dateStyle: "medium",
                  timeStyle: "short",
                  timeZone: "Asia/Kolkata",
                }).format(new Date())}{" "}
                IST
              </span>
            </div>
          </div>
          <div className="flex items-center gap-6">
            <div className="hidden md:flex items-center gap-2 px-3 py-1 rounded bg-surface-container border border-primary/30">
              <span className="font-label-caps text-[10px] text-primary tracking-widest font-bold uppercase">
                SECURITY CLEARANCE
              </span>
              <span className="material-symbols-outlined text-primary text-[14px]">
                verified_user
              </span>
            </div>
            <div className="flex items-center gap-3 pl-4 border-l border-outline-variant/30">
              <div className="flex flex-col text-right">
                <span className="font-body-md text-[13px] font-semibold text-on-surface leading-tight">
                  Ren Team
                </span>
              </div>
              <div className="w-8 h-8 rounded-full bg-primary flex items-center justify-center">
                <span className="material-symbols-outlined text-on-primary text-[18px]">
                  person
                </span>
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
