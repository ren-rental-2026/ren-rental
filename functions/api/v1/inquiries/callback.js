/*
 * @author Sathis Kumar Chandran <sathiskumarc0304@gmail.com>
 * GitHub: sathiskumar-c
 */
import { proxyPublicCollection } from "../../../_shared/public-api-proxy.js";

export function onRequestPost({ env, request }) {
  return proxyPublicCollection({
    env,
    request,
    resource: "inquiries",
    method: "POST",
    suffix: "/callback",
  });
}
