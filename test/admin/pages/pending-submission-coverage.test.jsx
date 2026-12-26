import { fireEvent, render, screen } from "@testing-library/react";
import { expect, it, vi } from "vitest";
import PendingSubmission from "../../../src/pages/admin/shared/PendingSubmission.jsx";
import {
  AdminContentContext,
  useAdminPermission,
  useAdminContent,
} from "../../../src/pages/admin/shared/admin-content-context.js";

function Permission() {
  const content = useAdminContent();
  return (
    <p>
      {String(useAdminPermission("billing:write"))}:{content.name}
    </p>
  );
}
it("respects explicit permissions and defaults", () => {
  const page = render(
    <AdminContentContext.Provider value={{ name: "test" }}>
      <Permission />
    </AdminContentContext.Provider>,
  );
  expect(screen.getByText("true:test")).toBeVisible();
  page.rerender(
    <AdminContentContext.Provider
      value={{ name: "test", contextPreferences: { permissions: [] } }}
    >
      <Permission />
    </AdminContentContext.Provider>,
  );
  expect(screen.getByText("false:test")).toBeVisible();
});
it("offers retry, recovery and review actions", () => {
  const retry = vi.fn(),
    check = vi.fn(),
    clear = vi.fn();
  const page = render(<PendingSubmission label="Booking" onRetry={retry} />);
  fireEvent.click(
    screen.getByRole("button", { name: "Retry original submission" }),
  );
  expect(retry).toHaveBeenCalled();
  page.rerender(
    <PendingSubmission
      label="Booking"
      busy
      onRetry={retry}
      recovery={{ pending: true, hasPayload: true }}
    />,
  );
  expect(screen.getByRole("button", { name: "Checking…" })).toBeDisabled();
  page.rerender(
    <PendingSubmission
      label="Booking"
      recovery={{
        pending: true,
        hasPayload: false,
        status: "Review needed",
        check,
        clearAfterReview: clear,
      }}
    />,
  );
  fireEvent.click(
    screen.getByRole("button", { name: "Check original submission" }),
  );
  fireEvent.click(
    screen.getByRole("button", { name: "Clear after reviewing records" }),
  );
  expect(check).toHaveBeenCalled();
  expect(clear).toHaveBeenCalled();
  page.rerender(<PendingSubmission recovery={{ pending: true }} />);
  expect(screen.getByText(/details were cleared/)).toBeVisible();
  page.rerender(
    <PendingSubmission recovery={{ pending: false, status: "Recovered" }} />,
  );
  expect(screen.getByText("Recovered")).toBeVisible();
  page.rerender(<PendingSubmission recovery={{ pending: false }} />);
  expect(screen.queryByRole("status")).not.toBeInTheDocument();
});
