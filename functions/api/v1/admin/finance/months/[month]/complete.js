/*
 * @author Sathis Kumar Chandran <sathiskumarc0304@gmail.com>
 * GitHub: sathiskumar-c
 */
import { proxyAdminCollection } from "../../../../../../_shared/admin-api-proxy.js";

export function onRequestPost({ env, request, params }) {
  return proxyAdminCollection({
    env,
    request,
    resource: "finance",
    method: "POST",
    suffix: `/months/${encodeURIComponent(params.month)}/complete`,
  });
}
