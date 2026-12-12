/*
 * @author Sathis Kumar Chandran <sathiskumarc0304@gmail.com>
 * GitHub: sathiskumar-c
 */
import "./App.css";
import { useCallback, useEffect, useRef, useState } from "react";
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
ADMIN_PAGE_BY_PATH[ADMIN_PATHS.reservations] = "reservations";
ADMIN_PAGE_BY_PATH[ADMIN_PATHS.newReservation] = "reservation-intake";
ADMIN_PAGE_BY_PATH[ADMIN_PATHS.invoices] = "billing-history";
ADMIN_PAGE_BY_PATH[ADMIN_PATHS.newInvoice] = "bill-intake";
ADMIN_PAGE_BY_PATH[ADMIN_PATHS.settings] = "settings";
const ADMIN_ENTRY_PATH = ADMIN_PATHS.dashboard;

function App() {
  const [currentPath, setCurrentPath] = useState(window.location.pathname);
  const activePath =
    currentPath === "/admin" || currentPath === "/admin/"
      ? ADMIN_ENTRY_PATH
      : canonicalizeAdminPath(currentPath);
  const [isNavigating, setIsNavigating] = useState(false);
  const loadingTimer = useRef(null);

  const showNavigation = useCallback((path) => {
    window.clearTimeout(loadingTimer.current);
    setIsNavigating(true);
    setCurrentPath(path);
    window.scrollTo(0, 0);
    loadingTimer.current = window.setTimeout(() => {
      setIsNavigating(false);
    }, 1500);
  }, []);

  useEffect(() => {
    const handlePopState = () => showNavigation(window.location.pathname);
    window.addEventListener("popstate", handlePopState);
    return () => {
      window.removeEventListener("popstate", handlePopState);
      window.clearTimeout(loadingTimer.current);
    };
  }, [showNavigation]);

  useEffect(() => {
    if (activePath !== currentPath) {
      window.history.replaceState({}, "", activePath);
    }
  }, [activePath, currentPath]);

  const navigate = (path) => {
    if (path === activePath) return;
    window.history.pushState({}, "", path);
    showNavigation(path);
  };
  const {
    page: adminPage,
    reservationId,
    reservationPreviewId,
    invoiceId,
    invoiceReservationId,
  } = getAdminRoute(activePath, ADMIN_PAGE_BY_PATH);

  let page;
  if (adminPage) {
    page = (
      <AdminDashboard
        activePage={adminPage}
        invoiceId={invoiceId}
        invoiceReservationId={invoiceReservationId}
        onNavigate={navigate}
        onBack={() => navigate("/")}
        reservationId={reservationId}
        reservationPreviewId={reservationPreviewId}
      />
    );
  } else {
    if (currentPath.startsWith("/admin/")) {
      window.history.replaceState({}, "", "/");
    }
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
