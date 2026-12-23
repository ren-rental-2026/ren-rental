/*
 * @author Sathis Kumar Chandran <sathiskumarc0304@gmail.com>
 * GitHub: sathiskumar-c
 */
import { PAGES_FUNCTION_ENDPOINTS } from "../../../config/api-endpoints.js";
import { apiRequest } from "../api-client.js";

export function listActivity({ tab, module, cursor, signal }) {
  const query = new URLSearchParams({ tab, limit: "25" });
  if (module) query.set("module", module);
  if (cursor) query.set("cursor", cursor);
  return apiRequest(PAGES_FUNCTION_ENDPOINTS.activity + "?" + query, {
    signal,
  });
}
