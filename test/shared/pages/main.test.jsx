/*
 * @author Sathis Kumar Chandran <sathiskumarc0304@gmail.com>
 * GitHub: sathiskumar-c
 */
import { expect, it, vi } from "vitest";
const mocks = vi.hoisted(() => ({ render: vi.fn(), createRoot: vi.fn() }));
vi.mock("react-dom/client", () => ({ createRoot: mocks.createRoot }));
vi.mock("../../../src/App.jsx", () => ({ default: () => null }));
it("mounts the application in the root under React StrictMode", async () => {
  const root = document.createElement("div");
  root.id = "root";
  document.body.append(root);
  mocks.createRoot.mockReturnValue({ render: mocks.render });
  await import("../../../src/main.jsx");
  expect(mocks.createRoot).toHaveBeenCalledWith(root);
  expect(mocks.render).toHaveBeenCalledOnce();
  expect(mocks.render.mock.calls[0][0].type).toBe(
    Symbol.for("react.strict_mode"),
  );
  root.remove();
});
