/*
 * @author Sathis Kumar Chandran <sathiskumarc0304@gmail.com>
 * GitHub: sathiskumar-c
 */
import { defineConfig } from "vitest/config";
import process from "node:process";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";

process.env.VITE_USE_MOCK_HOME_CONTENT = "false";
process.env.VITE_USE_MOCK_ADMIN_CONTENT = "false";
process.env.VITE_USE_MOCK_ADMIN_RECORDS = "false";

export default defineConfig({
  plugins: [react(), tailwindcss()],
  test: {
    environment: "jsdom",
    setupFiles: ["./test/setup.js"],
    maxWorkers: 4,
    testTimeout: 10000,
    env: {
      VITE_USE_MOCK_HOME_CONTENT: "false",
      VITE_USE_MOCK_ADMIN_CONTENT: "false",
      VITE_USE_MOCK_ADMIN_RECORDS: "false",
    },
    coverage: {
      provider: "v8",
      reportOnFailure: true,
      reporter: ["text", "html", "json-summary", "json"],
      reportsDirectory: "coverage",
      include: ["src/**/*.{js,jsx}", "scripts/**/*.js"],
      thresholds: {
        statements: 100,
        branches: 100,
        functions: 100,
        lines: 100,
      },
    },
  },
});
