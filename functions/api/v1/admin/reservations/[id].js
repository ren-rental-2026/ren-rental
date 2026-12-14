/*
 * @author Sathis Kumar Chandran <sathiskumarc0304@gmail.com>
 * GitHub: sathiskumar-c
 */
import { proxyAdminCollection } from "../../../../_shared/admin-api-proxy.js";

export function onRequestGet({ env, request, params }) {
  return proxyAdminCollection({
    env,
    request,
    resource: "reservations",
    suffix: `/${encodeURIComponent(params.id)}`,
  });
}

export function onRequestPatch({ env, request, params }) {
  return proxyAdminCollection({
    env,
    request,
    resource: "reservations",
    method: "PATCH",
    suffix: `/${encodeURIComponent(params.id)}`,
  });
}
