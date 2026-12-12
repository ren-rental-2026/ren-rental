/*
 * @author Sathis Kumar Chandran <sathiskumarc0304@gmail.com>
 * GitHub: sathiskumar-c
 */
import { fireEvent, render, screen } from "@testing-library/react";
import { expect, it, vi } from "vitest";

const { useHomeContent } = vi.hoisted(() => ({ useHomeContent: vi.fn() }));
vi.mock("../../../src/pages/home/use-home-content.js", () => ({
  useHomeContent,
}));

const { default: Home } = await import("../../../src/pages/home/Home.jsx");

it("shows the blocking error popup when the Home API fails", () => {
  const retry = vi.fn();
  useHomeContent.mockReturnValue({
    content: null,
    error: { code: "DATABASE_UNAVAILABLE", status: 503 },
    retry,
  });
  render(<Home />);
  fireEvent.scroll(window);
  const dialog = screen.getByRole("dialog");
  expect(dialog).toHaveTextContent("The service is temporarily unavailable.");
  expect(screen.getByRole("button", { name: "Try again" })).toBeInTheDocument();
  expect(
    screen.queryByRole("button", { name: "← Back to public site" }),
  ).toBeNull();
  fireEvent.click(screen.getByRole("button", { name: "Try again" }));
  expect(retry).toHaveBeenCalledOnce();
});
