/*
 * @author Sathis Kumar Chandran <sathiskumarc0304@gmail.com>
 * GitHub: sathiskumar-c
 */
import "./App.css";
import { useCallback, useEffect, useRef, useState } from "react";
import ApiErrorScreen from "./components/ApiErrorScreen/ApiErrorScreen.jsx";
import Home from "./pages/home/Home.jsx";
import AdminDashboard from "./pages/admin/AdminDashboard.jsx";
import LoadingScreen from "./components/LoadingScreen/LoadingScreen.jsx";
import adminContent from "./data/admin/content/admin-shell-content.json";
import {
  ADMIN_PATHS,
  canonicalizeAdminPath,
  getAdminRoute,
} from "./pages/admin/admin-routes.js";

const ADMIN_PAGE_BY_PATH = Object.fromEntries(
  adminContent.content.navigationItems.map((item) => [item.path, item.page]),
);
ADMIN_PAGE_BY_PATH[ADMIN_PATHS.finance] = "finance";
ADMIN_PAGE_BY_PATH[ADMIN_PATHS.financePending] = "finance-pending";
ADMIN_PAGE_BY_PATH[ADMIN_PATHS.reservations] = "reservations";
ADMIN_PAGE_BY_PATH[ADMIN_PATHS.newReservation] = "reservation-intake";
ADMIN_PAGE_BY_PATH[ADMIN_PATHS.newVehicle] = "vehicle-intake";
ADMIN_PAGE_BY_PATH[ADMIN_PATHS.invoices] = "billing-history";
ADMIN_PAGE_BY_PATH[ADMIN_PATHS.newInvoice] = "bill-intake";
ADMIN_PAGE_BY_PATH[ADMIN_PATHS.settings] = "settings";
ADMIN_PAGE_BY_PATH[ADMIN_PATHS.activity] = "activity-history";
const ADMIN_ENTRY_PATH = ADMIN_PATHS.dashboard;

function App() {
  const [currentLocation, setCurrentLocation] = useState(
    () => `${window.location.pathname}${window.location.search}`,
  );
  const locationUrl = new URL(currentLocation, window.location.origin);
  const currentPath = locationUrl.pathname;
  const currentSearch = locationUrl.search;
  const activePath =
    currentPath === "/admin" || currentPath === "/admin/"
      ? ADMIN_ENTRY_PATH
      : canonicalizeAdminPath(currentPath);
  const reservationReference = new URLSearchParams(currentSearch).get(
    "reservation",
  );
  const [isNavigating, setIsNavigating] = useState(false);
  const loadingTimer = useRef(null);

  const showNavigation = useCallback((path) => {
    window.clearTimeout(loadingTimer.current);
    setIsNavigating(!path.startsWith("/admin"));
    setCurrentLocation(path);
    window.scrollTo(0, 0);
    loadingTimer.current = window.setTimeout(() => {
      setIsNavigating(false);
    }, 1250);
  }, []);

  useEffect(() => {
    const handlePopState = () =>
      showNavigation(`${window.location.pathname}${window.location.search}`);
    window.addEventListener("popstate", handlePopState);
    return () => {
      window.removeEventListener("popstate", handlePopState);
      window.clearTimeout(loadingTimer.current);
    };
  }, [showNavigation]);

  useEffect(() => {
    const canonicalLocation = `${activePath}${currentSearch}`;
    if (canonicalLocation !== currentLocation) {
      window.history.replaceState({}, "", canonicalLocation);
    }
  }, [activePath, currentLocation, currentSearch]);

  const navigate = useCallback(
    (path, { replace = false, printOnOpen = false } = {}) => {
      const target = new URL(path, window.location.origin);
      const targetLocation = `${target.pathname}${target.search}`;
      if (targetLocation === currentLocation) return;
      if (replace) {
        window.history.replaceState(
          window.history.state || {},
          "",
          targetLocation,
        );
      } else {
        window.history.pushState(
          { adminReturnTo: currentLocation, printOnOpen },
          "",
          targetLocation,
        );
      }
      showNavigation(targetLocation);
    },
    [currentLocation, showNavigation],
  );
  const navigateBack = useCallback(
    (fallbackPath = ADMIN_PATHS.invoices) => {
      if (window.history.state?.adminReturnTo) {
        window.history.back();
        return;
      }
      navigate(fallbackPath);
    },
    [navigate],
  );
  const {
    page: adminPage,
    invalid: invalidAdminRoute,
    vehicleId,
    reservationId,
    reservationPreviewId,
    invoiceId,
    invoiceReservationId,
  } = getAdminRoute(activePath, ADMIN_PAGE_BY_PATH);

  let page;
  if (invalidAdminRoute) {
    page = (
      <ApiErrorScreen
        blocking
        error={{ status: 400, code: "INVALID_URL" }}
        onBack={() => navigate(ADMIN_ENTRY_PATH)}
      />
    );
  } else if (adminPage) {
    page = (
      <AdminDashboard
        activePage={adminPage}
        vehicleId={vehicleId}
        invoiceId={invoiceId}
        invoiceReservationId={invoiceReservationId}
        onReturn={navigateBack}
        reservationReference={reservationReference}
        onNavigate={navigate}
        onBack={() => navigate("/")}
        reservationId={reservationId}
        reservationPreviewId={reservationPreviewId}
      />
    );
  } else {
    page = (
      <Home onAdminOpen={() => window.location.assign(ADMIN_ENTRY_PATH)} />
    );
  }

  return (
    <>
      <div
        className={activePath.startsWith("/admin") ? "admin-app" : undefined}
        inert={isNavigating}
        aria-busy={isNavigating}
      >
        {page}
      </div>
      <LoadingScreen active={isNavigating} />
    </>
  );
}

export default App;
