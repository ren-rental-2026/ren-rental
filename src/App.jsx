import "./App.css";
import { useCallback, useEffect, useRef, useState } from "react";
import Home from "./pages/home/home";
import AdminLogin from "./pages/admin/admin-login";
import AdminDashboard from "./pages/admin/admin-dashboard";
import LoadingScreen from "./components/LoadingScreen";

const ADMIN_PAGE_BY_PATH = {
  "/admin/reservations": "reservations",
  "/admin/billing": "billing",
  "/admin/setting": "settings",
};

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
  const isAdminLoginRoute = currentPath === "/admin/login";
  const adminPage = ADMIN_PAGE_BY_PATH[currentPath];
  const isAdminModeEnabled =
    sessionStorage.getItem("adminmodeenable") === "true";

  let page;
  if (adminPage && isAdminModeEnabled) {
    page = (
      <AdminDashboard
        activePage={adminPage}
        onNavigate={navigate}
        onBack={() => navigate("/")}
      />
    );
  } else if (isAdminLoginRoute && isAdminModeEnabled) {
    page = (
      <AdminLogin
        onBack={() => window.history.back()}
        onAuthenticated={() => navigate("/admin/billing")}
      />
    );
  } else {
    if (adminPage || isAdminLoginRoute) {
      window.history.replaceState({}, "", "/");
    }
    page = <Home onAdminOpen={() => navigate("/admin/login")} />;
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
