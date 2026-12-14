import { proxyAdminCollection } from "../../../../../_shared/admin-api-proxy.js";

export function onRequestPatch({ env, request, params }) {
  return proxyAdminCollection({
    env,
    request,
    resource: "pendingMoney",
    method: "PATCH",
    suffix: `/${encodeURIComponent(params.id)}/paid`,
  });
}
