import { proxyAdminCollection } from "../../../../_shared/admin-api-proxy.js";

export function onRequestGet({ env, request, params }) {
  return proxyAdminCollection({
    env,
    request,
    resource: "adminForms",
    suffix: "/" + encodeURIComponent(params.kind),
  });
}
