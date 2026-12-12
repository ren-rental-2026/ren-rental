/*
 * @author Sathis Kumar Chandran <sathiskumarc0304@gmail.com>
 * GitHub: sathiskumar-c
 */
import { proxyAdminCollection } from "../../../../../_shared/admin-api-proxy.js";

export function onRequestPatch({ env, request, params }) {
  return proxyAdminCollection({
    env,
    request,
    resource: "finance",
    method: "PATCH",
    suffix: `/transactions/${encodeURIComponent(params.id)}`,
  });
}

export function onRequestDelete({ env, request, params }) {
  return proxyAdminCollection({
    env,
    request,
    resource: "finance",
    method: "DELETE",
    suffix: `/transactions/${encodeURIComponent(params.id)}`,
  });
}
