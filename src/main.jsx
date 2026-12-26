/*
 * @author Sathis Kumar Chandran <sathiskumarc0304@gmail.com>
 * GitHub: sathiskumar-c
 */
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import App from "./App.jsx";
import AppErrorBoundary from "./components/ApiErrorScreen/AppErrorBoundary.jsx";
import { purgeLegacySubmissions } from "./pages/admin/shared/use-pending-submission.js";
import { startUiTelemetry } from "./services/telemetry.js";

purgeLegacySubmissions();
startUiTelemetry();

createRoot(document.getElementById("root")).render(
  <StrictMode>
    <AppErrorBoundary>
      <App />
    </AppErrorBoundary>
  </StrictMode>,
);
