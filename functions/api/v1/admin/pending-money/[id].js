/*
 * @author Sathis Kumar Chandran <sathiskumarc0304@gmail.com>
 * GitHub: sathiskumar-c
 */
import { proxyAdminCollection } from "../../../../_shared/admin-api-proxy.js";

export function onRequestPatch({ env, request, params }) {
  return proxyAdminCollection({
    env,
    request,
    resource: "pendingMoney",
    method: "PATCH",
    suffix: `/${encodeURIComponent(params.id)}`,
  });
}

export function onRequestDelete({ env, request, params }) {
  return proxyAdminCollection({
    env,
    request,
    resource: "pendingMoney",
    method: "DELETE",
    suffix: `/${encodeURIComponent(params.id)}`,
  });
}
