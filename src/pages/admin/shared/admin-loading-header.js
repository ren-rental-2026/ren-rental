/*
 * @author Sathis Kumar Chandran <sathiskumarc0304@gmail.com>
 * GitHub: sathiskumar-c
 */
import { createContext, useContext } from "react";

export const AdminLoadingHeaderContext = createContext(null);

export function getLoadingHeader(content, page, editing = false) {
  const pageKey =
    page === "reservation-intake" && editing
      ? "editReservation"
      : page === "vehicle-intake" && editing
        ? "vehicle-edit"
        : page;
  const header = content.pages?.[pageKey];
  return header?.title && header.breadcrumbTrail
    ? { breadcrumbTrail: header.breadcrumbTrail, header }
    : null;
}

export function useLoadingHeader() {
  return useContext(AdminLoadingHeaderContext);
}
