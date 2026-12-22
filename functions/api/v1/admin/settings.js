/*
 * @author Sathis Kumar Chandran <sathiskumarc0304@gmail.com>
 * GitHub: sathiskumar-c
 */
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
