import { createContext, useContext } from "react";
import { dashboardContent } from "./dashboard-format.js";

export const DashboardContentContext = createContext(dashboardContent);
export function useDashboardContent() {
  return useContext(DashboardContentContext);
}
