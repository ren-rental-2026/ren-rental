import { proxyAdminCollection } from "../../../_shared/admin-api-proxy.js";

export function onRequestGet({ env, request }) {
  return proxyAdminCollection({
    env,
    request,
    resource: "dashboard",
    suffix: "/summary",
  });
}
