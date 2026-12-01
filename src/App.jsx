import "./App.css";
import { useCallback, useEffect, useRef, useState } from "react";
import Home from "./pages/home/home";
import AdminDashboard from "./pages/admin/admin-dashboard";
import LoadingScreen from "./components/LoadingScreen";
import adminContent from "./data/admin-content.json";

const ADMIN_PAGE_BY_PATH = Object.fromEntries(
  adminContent.content.navigationItems.map((item) => [item.path, item.page]),
);

function getAdminRoute(path) {
  const reservationEdit = path.match(/^\/admin\/reservations\/edit\/([^/]+)$/);
  if (reservationEdit) {
    return {
      page: "reservations",
      reservationId: decodeURIComponent(reservationEdit[1]),
    };
  }

  const invoicePreview = path.match(
    /^\/admin\/billing-history\/reservation\/([^/]+)$/,
  );
  if (invoicePreview) {
    return {
      page: "billing-history",
      invoiceReservationId: decodeURIComponent(invoicePreview[1]),
    };
  }

  return { page: ADMIN_PAGE_BY_PATH[path] };
}

function App() {
  const [currentPath, setCurrentPath] = useState(window.location.pathname);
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

  const navigate = (path) => {
    if (path === currentPath) return;
    window.history.pushState({}, "", path);
    showNavigation(path);
  };
  const {
    page: adminPage,
    reservationId,
    invoiceReservationId,
  } = getAdminRoute(currentPath);

  let page;
  if (adminPage) {
    page = (
      <AdminDashboard
        activePage={adminPage}
        invoiceReservationId={invoiceReservationId}
        onNavigate={navigate}
        onBack={() => navigate("/")}
        reservationId={reservationId}
      />
    );
  } else {
    if (currentPath.startsWith("/admin/")) {
      window.history.replaceState({}, "", "/");
    }
    page = (
      <Home onAdminOpen={() => window.location.assign("/admin/billing")} />
    );
  }

  return (
    <>
      <div inert={isNavigating} aria-busy={isNavigating}>
        {page}
      </div>
      <LoadingScreen active={isNavigating} />
    </>
  );
}

export default App;
