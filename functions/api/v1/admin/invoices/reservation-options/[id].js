import { proxyAdminCollection } from "../../../../../_shared/admin-api-proxy.js";

export function onRequestGet({ env, request, params }) {
  return proxyAdminCollection({
    env,
    request,
    resource: "invoices",
    suffix: `/reservation-options/${encodeURIComponent(params.id)}`,
  });
}
