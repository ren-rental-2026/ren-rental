/*
 * @author Sathis Kumar Chandran <sathiskumarc0304@gmail.com>
 * GitHub: sathiskumar-c
 */
import { proxyAdminCollection } from "../../../_shared/admin-api-proxy.js";

export function onRequestGet({ env, request }) {
  return proxyAdminCollection({ env, request, resource: "reservations" });
}

export function onRequestPost({ env, request }) {
  return proxyAdminCollection({
    env,
    request,
    resource: "reservations",
    method: "POST",
  });
}
