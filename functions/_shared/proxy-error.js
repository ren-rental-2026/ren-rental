export function proxyError(status, code, message, headers) {
  const requestId = crypto.randomUUID();
  const responseHeaders = new Headers(headers);
  responseHeaders.set("X-Request-Id", requestId);
  if (status >= 500)
    console.warn({ event: "ren_rental_proxy_error", status, code, requestId });
  return Response.json(
    { error: { code, message, requestId } },
    { status, headers: responseHeaders },
  );
}
