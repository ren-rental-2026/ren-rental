/*
 * @author Sathis Kumar Chandran <sathiskumarc0304@gmail.com>
 * GitHub: sathiskumar-c
 */
import { defineConfig, loadEnv } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";

// https://vite.dev/config/
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, ".", "VITE_");
  return {
    plugins: [react(), tailwindcss()],
    server: {
      proxy: {
        "/api": {
          target: env.VITE_API_PROXY_TARGET || "http://localhost:4000",
          rewrite: (path) =>
            path
              .replace("/api/v1/admin/context", "/api/v1/admin/context")
              .replace("/api/v1/admin/forms/", "/api/v1/admin/forms/")
              .replace(
                "/api/v1/admin/dashboard",
                "/api/v1/admin/dashboard/summary",
              )
              .replace("/api/v1/public/content", "/api/v1/content")
              .replace("/api/v1/admin/content", "/api/v1/content/admin")
              .replace(
                /\/api\/v1\/admin\/(vehicles|reservations|invoices|finance|pending-money|settings)(?=\/|\?|$)/,
                "/api/v1/$1",
              ),
        },
      },
    },
  };
});
