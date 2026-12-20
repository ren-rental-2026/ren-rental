/*
 * @author Sathis Kumar Chandran <sathiskumarc0304@gmail.com>
 * GitHub: sathiskumar-c
 */
import { proxyAdminCollection } from "../../../../_shared/admin-api-proxy.js";

export function onRequestGet({ env, request, params }) {
  return proxyAdminCollection({
    env,
    request,
    resource: "adminForms",
    suffix: "/" + encodeURIComponent(params.kind),
  });
}
