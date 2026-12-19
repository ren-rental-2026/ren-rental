export { onRequestGet, onRequestPatch };
import { proxyAdminCollection } from "../../../_shared/admin-api-proxy.js";

function onRequestGet({ env, request }) {
  return proxyAdminCollection({ env, request, resource: "settings" });
}

function onRequestPatch({ env, request }) {
  return proxyAdminCollection({
    env,
    request,
    resource: "settings",
    method: "PATCH",
  });
}
