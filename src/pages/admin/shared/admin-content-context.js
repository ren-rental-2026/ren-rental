/*
 * @author Sathis Kumar Chandran <sathiskumarc0304@gmail.com>
 * GitHub: sathiskumar-c
 */
import { createContext, useContext } from "react";
import { localAdminContent } from "../../../data/admin/content/admin-content-bundle.js";

export const AdminContentContext = createContext(localAdminContent.content);

export function useAdminPermission(permission) {
  const permissions = useAdminContent().contextPreferences?.permissions;
  return !permissions || permissions.includes(permission);
}

export function useAdminContent() {
  return useContext(AdminContentContext);
}
