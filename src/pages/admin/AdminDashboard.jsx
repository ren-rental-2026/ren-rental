/*
 * @author Sathis Kumar Chandran <sathiskumarc0304@gmail.com>
 * GitHub: sathiskumar-c
 */
import AdminSidebar from "./layout/AdminSidebar.jsx";
import { lazy, Suspense, useEffect, useRef, useState } from "react";
import { getAdminContent } from "../../services/admin/content.js";
import { AdminContentContext } from "./shared/admin-content-context.js";
import AdminHeader, { AdminHeaderStatus } from "./layout/AdminHeader.jsx";
import "../../styles/admin.css";
import "./AdminDashboard.scss";
import LoadingScreen from "../../components/LoadingScreen/LoadingScreen.jsx";
import ApiErrorScreen from "../../components/ApiErrorScreen/ApiErrorScreen.jsx";
import { SectionCard } from "./shared/AdminFormComponents.jsx";

const Reservations = lazy(() => import("./reservations/Reservations.jsx"));
const BillingHistory = lazy(() => import("./billing/BillingHistory.jsx"));
const BillIntake = lazy(() => import("./billing/BillIntake.jsx"));
const ReservationIntake = lazy(
  () => import("./reservations/ReservationIntake.jsx"),
);
const Vehicles = lazy(() => import("./vehicles/Vehicles.jsx"));
const Finance = lazy(() => import("./finance/Finance.jsx"));
const FinancePendingQueue = lazy(
  () => import("./finance/FinancePendingQueue.jsx"),
);

export default function AdminDashboard({
  activePage,
  invoiceId,
  invoiceReservationId,
  reservationReference,
  onReturn,
  onBack,
  onNavigate,
  reservationId,
  reservationPreviewId,
}) {
  const [contentState, setContentState] = useState({
    status: "loading",
    content: null,
    error: null,
  });
  const [retryCount, setRetryCount] = useState(0);
  const contentRequest = useRef(null);
  const [portalRoot, setPortalRoot] = useState(null);
  const [menuOpen, setMenuOpen] = useState(false);
  const isDashboard = activePage === "dashboard";
  useEffect(() => {
    let active = true;
    contentRequest.current ??= getAdminContent();
    const request = contentRequest.current;
    request.then(
      (content) => {
        if (active) setContentState({ status: "loaded", content, error: null });
      },
      (error) => {
        if (contentRequest.current === request) contentRequest.current = null;
        if (active) setContentState({ status: "error", content: null, error });
      },
    );
    return () => {
      active = false;
    };
  }, [retryCount]);
  if (contentState.status === "loading") return <LoadingScreen />;
  if (contentState.status === "error") {
    return (
      <ApiErrorScreen
        blocking
        error={contentState.error}
        onBack={onBack}
        onRetry={() => {
          setContentState({ status: "loading", content: null, error: null });
          setRetryCount((count) => count + 1);
        }}
      />
    );
  }
  const adminContent = contentState.content;
  const { pages: adminPageDetails, navigation } = adminContent;
  const page = isDashboard ? (
    <div className="flex w-full flex-col gap-gutter">
      <AdminHeader
        breadcrumbTrail="dashboard"
        header={{
          title: adminPageDetails.dashboard.title,
          description: adminPageDetails.dashboard.description,
        }}
        actions={[]}
        trailingContent={
          <AdminHeaderStatus
            icon={adminPageDetails.dashboard.headerIcon}
            label={adminPageDetails.dashboard.headerStatus}
          />
        }
        showBadge={false}
      />
    </div>
  ) : activePage === "reservations" ? (
    <Reservations
      initialReservationId={reservationPreviewId}
      onNavigate={onNavigate}
    />
  ) : activePage === "vehicles" ? (
    <Vehicles />
  ) : activePage === "billing-history" ? (
    <BillingHistory onNavigate={onNavigate} />
  ) : activePage === "bill-intake" ? (
    <BillIntake
      key={
        invoiceId ||
        invoiceReservationId ||
        reservationReference ||
        "new-invoice-intake"
      }
      invoiceId={invoiceId}
      invoiceReservationId={invoiceReservationId}
      onNavigate={onNavigate}
      onReturn={onReturn}
      portalRoot={portalRoot}
      reservationReference={reservationReference}
    />
  ) : activePage === "reservation-intake" ? (
    <ReservationIntake
      key={reservationId || "new-reservation"}
      onNavigate={onNavigate}
      reservationId={reservationId}
    />
  ) : activePage === "finance" ? (
    <Finance />
  ) : activePage === "finance-pending" ? (
    <FinancePendingQueue />
  ) : (
    <div className="flex w-full flex-col gap-gutter">
      <AdminHeader
        breadcrumbTrail="settings"
        header={{
          title: adminPageDetails[activePage].title,
          description: adminPageDetails[activePage].description,
        }}
        actions={[]}
        trailingContent={
          <AdminHeaderStatus
            icon={adminPageDetails[activePage].headerIcon}
            label={adminPageDetails[activePage].headerStatus}
          />
        }
        showBadge={false}
      />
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
    <AdminContentContext.Provider value={adminContent}>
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
          aria-label={menuOpen ? navigation.menu.close : navigation.menu.open}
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
            aria-label={navigation.menu.close}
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
                  {navigation.menu.backToPublicSite}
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
                  {navigation.header.timeZoneLabel}
                </span>
              </div>
            </div>
            <div className="flex items-center gap-6">
              <div className="hidden md:flex items-center gap-2 px-3 py-1 rounded bg-surface-container border border-primary/30">
                <span className="font-label-caps text-[10px] text-primary tracking-widest font-bold uppercase">
                  {navigation.header.securityClearance}
                </span>
                <span className="material-symbols-outlined text-primary text-[14px]">
                  verified_user
                </span>
              </div>
              <div className="flex items-center gap-3 pl-4 border-l border-outline-variant/30">
                <div className="flex flex-col text-right">
                  <span className="font-body-md text-[13px] font-semibold text-on-surface leading-tight">
                    {navigation.header.staffLabel}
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
            className="min-h-screen w-full bg-background px-gutter pb-gutter pt-20 mt-8"
            style={{
              background:
                "radial-gradient(circle at 85% 15%, rgba(212, 175, 55, 0.04) 0%, transparent 45%), radial-gradient(circle at 10% 70%, rgba(212, 175, 55, 0.03) 0%, transparent 50%), #0e0e0e",
            }}
          >
            <Suspense fallback={<LoadingScreen />}>{page}</Suspense>
          </main>
        </div>
      </div>
    </AdminContentContext.Provider>
  );
}
