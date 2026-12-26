import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import AppErrorBoundary from "../../../src/components/ApiErrorScreen/AppErrorBoundary.jsx";

function BrokenPage() {
  throw new Error("render failed");
}

describe("application error boundary", () => {
  it("renders healthy children", () => {
    render(
      <AppErrorBoundary>
        <div>Healthy page</div>
      </AppErrorBoundary>,
    );
    expect(screen.getByText("Healthy page")).toBeInTheDocument();
  });

  it("shows a blocking recovery screen when rendering fails", () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    try {
      render(
        <AppErrorBoundary>
          <BrokenPage />
        </AppErrorBoundary>,
      );
      expect(screen.getByRole("dialog")).toHaveAttribute("open");
      expect(
        screen.getByRole("button", { name: "Try again" }),
      ).toBeInTheDocument();
      expect(
        screen.getByRole("button", { name: /Back to public site/ }),
      ).toBeInTheDocument();
    } finally {
      log.mockRestore();
    }
  });
});

it("offers reload and home recovery actions", () => {
  const reload = vi.fn();
  const assign = vi.fn();
  const originalWindow = globalThis.window;
  vi.stubGlobal("window", { location: { reload, assign } });
  try {
    const boundary = new AppErrorBoundary({});
    boundary.state = AppErrorBoundary.getDerivedStateFromError();
    const screenElement = boundary.render();
    screenElement.props.onRetry();
    screenElement.props.onBack();
    expect(reload).toHaveBeenCalledOnce();
    expect(assign).toHaveBeenCalledWith("/");
  } finally {
    vi.unstubAllGlobals();
    void originalWindow;
  }
});
