import { proxyAdminCollection } from "../../../../../_shared/admin-api-proxy.js";

export function onRequestGet({ env, request, params }) {
  return proxyAdminCollection({
    env,
    request,
    resource: "adminRecovery",
    suffix: `/${encodeURIComponent(params.scope)}/${encodeURIComponent(params.key)}`,
  });
}
