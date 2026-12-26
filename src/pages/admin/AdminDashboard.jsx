/*
 * @author Sathis Kumar Chandran <sathiskumarc0304@gmail.com>
 * GitHub: sathiskumar-c
 */
import AdminSidebar from "./layout/AdminSidebar.jsx";
import {
  lazy,
  Suspense,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import { getAdminContext } from "../../services/admin/content.js";
import { apiRequest } from "../../services/api-client.js";
import { PAGES_FUNCTION_ENDPOINTS } from "../../../config/api-endpoints.js";
import { isLocalMockAdminRecords } from "../../services/admin/records-mode.js";
import { AdminContentContext } from "./shared/admin-content-context.js";
import { AdminThemeContext } from "./shared/admin-theme-context.js";
import { useAdminTheme } from "./shared/use-admin-theme.js";
import {
  clearPageContent,
  usePageContent,
} from "./shared/admin-page-content.js";
import "../../styles/admin.css";
import "../../styles/admin-theme.scss";
import "./AdminDashboard.scss";
import LoadingScreen from "../../components/LoadingScreen/LoadingScreen.jsx";
import AdminContentLoading from "./shared/AdminContentLoading.jsx";
import {
  AdminLoadingHeaderContext,
  getLoadingHeader,
} from "./shared/admin-loading-header.js";
import ApiErrorScreen from "../../components/ApiErrorScreen/ApiErrorScreen.jsx";

const AdminSettings = lazy(() => import("./settings/AdminSettings.jsx"));

const DashboardOverview = lazy(
  () => import("./dashboard/DashboardOverview.jsx"),
);
const Reservations = lazy(() => import("./reservations/Reservations.jsx"));
const BillingHistory = lazy(() => import("./billing/BillingHistory.jsx"));
const BillIntake = lazy(() => import("./billing/BillIntake.jsx"));
const ReservationIntake = lazy(
  () => import("./reservations/ReservationIntake.jsx"),
);
const Vehicles = lazy(() => import("./vehicles/Vehicles.jsx"));
const VehicleIntake = lazy(() => import("./vehicles/VehicleIntake.jsx"));
const Finance = lazy(() => import("./finance/Finance.jsx"));
const FinancePendingQueue = lazy(
  () => import("./finance/FinancePendingQueue.jsx"),
);
const ActivityHistory = lazy(() => import("./activity/ActivityHistory.jsx"));

export default function AdminDashboard({
  activePage,
  vehicleId,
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
  const mainRef = useRef(null);
  const [initialPageLoading, setInitialPageLoading] = useState(true);
  const previousPage = useRef(activePage);
  const [transitionPage, setTransitionPage] = useState(null);
  useLayoutEffect(() => {
    if (previousPage.current === activePage) return;
    previousPage.current = activePage;
    setTransitionPage(activePage);
    const timer = window.setTimeout(() => setTransitionPage(null), 1000);
    return () => window.clearTimeout(timer);
  }, [activePage]);
  const [portalRoot, setPortalRoot] = useState(null);
  const [menuOpen, setMenuOpen] = useState(false);
  const [sidebarHidden, setSidebarHidden] = useState(false);
  const adminTheme = useAdminTheme(
    contentState.status === "loaded",
    activePage,
    contentState.content?.contextPreferences,
  );
  const pageContent = usePageContent();
  const allowedPages = contentState.content?.contextPreferences?.allowedPages;
  const permissionPage =
    activePage === "bill-intake" && (invoiceId || invoiceReservationId)
      ? "billing-history"
      : activePage;
  const pageDenied =
    Array.isArray(allowedPages) && !allowedPages.includes(permissionPage);
  const defaultAllowedPath = contentState.content?.navigationItems.find(
    ({ page }) => page !== "dashboard" && allowedPages?.includes(page),
  )?.path;
  useEffect(() => {
    if (pageDenied && activePage === "dashboard" && defaultAllowedPath)
      onNavigate?.(defaultAllowedPath, { replace: true });
  }, [activePage, defaultAllowedPath, onNavigate, pageDenied]);
  const [formState, setFormState] = useState({
    page: null,
    retry: -1,
    error: false,
  });
  const [formRetry, setFormRetry] = useState(0);
  useLayoutEffect(() => {
    if (
      contentState.status !== "loaded" ||
      !initialPageLoading ||
      !mainRef.current
    )
      return;
    const main = mainRef.current;
    let frame;
    const check = () => {
      window.cancelAnimationFrame(frame);
      frame = window.requestAnimationFrame(() => {
        if (!main.querySelector(".admin-content-loading"))
          setInitialPageLoading(false);
      });
    };
    const observer = new MutationObserver(check);
    observer.observe(main, { childList: true, subtree: true });
    check();
    return () => {
      observer.disconnect();
      window.cancelAnimationFrame(frame);
    };
  }, [contentState.status, initialPageLoading]);
  const formKind =
    activePage === "reservation-intake"
      ? "reservation"
      : activePage === "bill-intake"
        ? "billing"
        : null;
  useEffect(() => {
    if (
      !formKind ||
      pageDenied ||
      contentState.status !== "loaded" ||
      isLocalMockAdminRecords()
    )
      return;
    const controller = new AbortController();
    apiRequest(PAGES_FUNCTION_ENDPOINTS.adminForms + "/" + formKind, {
      signal: controller.signal,
    })
      .then(() => {
        if (!controller.signal.aborted)
          setFormState({ page: formKind, retry: formRetry, error: false });
      })
      .catch((error) => {
        if (!controller.signal.aborted)
          setFormState({ page: formKind, retry: formRetry, error });
      });
    return () => controller.abort();
  }, [formKind, formRetry, pageDenied, contentState.status]);
  const theme = adminTheme;
  const isDashboard = activePage === "dashboard";
  useEffect(() => () => clearPageContent(), []);
  useEffect(() => {
    let active = true;
    contentRequest.current ??= getAdminContext();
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
  const contextContent = contentState.content;
  const adminContent = {
    ...contextContent,
    ...(pageContent.vehicles && { vehicles: pageContent.vehicles }),
    pages: contextContent.pages,
    screens: { ...contextContent.screens, ...pageContent.screens },
  };
  const { pages: adminPageDetails, navigation } = adminContent;
  const loadingHeader = getLoadingHeader(
    contextContent,
    activePage,
    Boolean(reservationId || vehicleId),
  );
  const page = pageDenied ? (
    <ApiErrorScreen
      blocking
      error={{ status: 403, code: "ACCESS_DENIED" }}
      onBack={onBack}
    />
  ) : isDashboard ? (
    <DashboardOverview
      header={{
        title: adminPageDetails.dashboard.title,
        description: adminPageDetails.dashboard.description,
      }}
      onNavigate={onNavigate}
    />
  ) : activePage === "reservations" ? (
    <Reservations
      initialReservationId={reservationPreviewId}
      onNavigate={onNavigate}
    />
  ) : activePage === "vehicles" ? (
    <Vehicles onNavigate={onNavigate} />
  ) : activePage === "vehicle-intake" ? (
    <VehicleIntake
      key={vehicleId || "new"}
      vehicleId={vehicleId}
      onNavigate={onNavigate}
    />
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
  ) : activePage === "activity-history" ? (
    <ActivityHistory />
  ) : (
    <AdminSettings header={adminPageDetails.settings} />
  );

  return (
    <AdminContentContext.Provider value={adminContent}>
      <AdminThemeContext.Provider value={theme}>
        <AdminLoadingHeaderContext.Provider value={loadingHeader}>
          <div
            inert={initialPageLoading}
            className={`billing-page bg-background font-body-md text-body-md text-on-surface ${sidebarHidden ? "admin-sidebar-hidden" : ""}`}
            ref={setPortalRoot}
            onKeyDown={(event) => {
              if (event.key === "Escape") setMenuOpen(false);
            }}
          >
            <button
              type="button"
              className="admin-menu-toggle"
              aria-label={
                menuOpen ? navigation.menu.close : navigation.menu.open
              }
              aria-expanded={menuOpen}
              aria-controls="admin-sidebar"
              onClick={() => setMenuOpen((open) => !open)}
            >
              <span className="material-symbols-outlined" aria-hidden="true">
                menu_open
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
              showCollapseButton={
                adminTheme.preferences?.display?.showSidebarToggle ??
                adminTheme.settings?.values.display?.showSidebarToggle ??
                true
              }
              onCollapse={() => {
                setSidebarHidden(true);
                setMenuOpen(false);
              }}
              onNavigate={(path) => {
                setMenuOpen(false);
                onNavigate(path);
              }}
            />

            <div className="admin-content pl-72">
              <header className="admin-header fixed top-0 left-72 right-0 h-20 bg-surface-container-lowest/90 backdrop-blur-xl border-b border-outline-variant/30 z-40 px-8 flex items-center justify-between shadow-[0_4px_20px_rgba(0,0,0,0.5)]">
                <div className="flex items-center gap-6">
                  {sidebarHidden && (
                    <button
                      type="button"
                      className="admin-sidebar-restore"
                      aria-label="Show sidebar"
                      aria-controls="admin-sidebar"
                      aria-expanded={false}
                      onClick={() => setSidebarHidden(false)}
                    >
                      <span
                        className="material-symbols-outlined"
                        aria-hidden="true"
                      >
                        menu_open
                      </span>
                    </button>
                  )}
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
                ref={mainRef}
                className="min-h-screen w-full bg-background px-gutter pb-gutter pt-20 mt-8"
                style={{
                  background:
                    "radial-gradient(circle at 85% 15%, color-mix(in srgb, var(--admin-primary-container, #d4af37) 4%, transparent) 0%, transparent 45%), radial-gradient(circle at 10% 70%, color-mix(in srgb, var(--admin-primary-container, #d4af37) 3%, transparent) 0%, transparent 50%), var(--admin-surface-container-lowest, #0e0e0e)",
                }}
              >
                <Suspense
                  fallback={
                    <AdminContentLoading label="Loading page…" showHeader />
                  }
                >
                  {formKind &&
                  formState.page === formKind &&
                  formState.retry === formRetry &&
                  formState.error ? (
                    <ApiErrorScreen
                      error={formState.error}
                      onRetry={() => setFormRetry((count) => count + 1)}
                      onBack={onBack}
                    />
                  ) : formKind &&
                    !isLocalMockAdminRecords() &&
                    (formState.page !== formKind ||
                      formState.retry !== formRetry) ? (
                    <AdminContentLoading label="Loading form…" showHeader />
                  ) : (
                    <>
                      <div hidden={transitionPage === activePage}>{page}</div>
                      {transitionPage === activePage && (
                        <AdminContentLoading label="Loading page…" showHeader />
                      )}
                    </>
                  )}
                </Suspense>
              </main>
            </div>
          </div>
          {initialPageLoading && <LoadingScreen />}
        </AdminLoadingHeaderContext.Provider>
      </AdminThemeContext.Provider>
    </AdminContentContext.Provider>
  );
}
