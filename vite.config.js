/*
 * @author Sathis Kumar Chandran <sathiskumarc0304@gmail.com>
 * GitHub: sathiskumar-c
 */
import { defineConfig, loadEnv } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import { readFileSync } from "node:fs";

function localVehicleFormContent() {
  return {
    name: "local-vehicle-form-content",
    configureServer(server) {
      server.middlewares.use((request, response, next) => {
        if (
          request.method !== "GET" ||
          request.url?.split("?")[0] !== "/api/v1/admin/forms/vehicle"
        ) {
          return next();
        }
        try {
          const form = JSON.parse(
            readFileSync(
              new URL(
                "./src/data/admin/content/vehicle-intake-content.json",
                import.meta.url,
              ),
              "utf8",
            ),
          );
          response.writeHead(200, {
            "Content-Type": "application/json",
            "Cache-Control": "no-store",
          });
          response.end(JSON.stringify({ content: form.content }));
        } catch {
          response.writeHead(500, { "Content-Type": "application/json" });
          response.end(
            JSON.stringify({
              error: { message: "Could not load vehicle form." },
            }),
          );
        }
      });
    },
  };
}

function preventAdminFixturesInBuild() {
  return {
    name: "prevent-admin-fixtures-in-build",
    apply: "build",
    generateBundle(_options, bundle) {
      for (const chunk of Object.values(bundle)) {
        if (chunk.type !== "chunk") continue;
        for (const id of Object.keys(chunk.modules)) {
          if (id.replaceAll("\\", "/").includes("/data/admin/fixtures/")) {
            this.error(
              "Admin record fixtures must stay out of the production bundle.",
            );
          }
        }
      }
    },
  };
}

// https://vite.dev/config/
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, ".", "VITE_");
  return {
    plugins: [
      react(),
      tailwindcss(),
      preventAdminFixturesInBuild(),
      ...(env.VITE_USE_MOCK_ADMIN_RECORDS === "true"
        ? [localVehicleFormContent()]
        : []),
    ],
    server: {
      port: 5173,
      strictPort: true,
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
