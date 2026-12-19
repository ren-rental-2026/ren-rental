/*
 * @author Sathis Kumar Chandran <sathiskumarc0304@gmail.com>
 * GitHub: sathiskumar-c
 */
import { act, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import App from "../../../src/App";
vi.mock("../../../src/pages/home/Home", () => ({
  default: ({ onAdminOpen }) => (
    <>
      <h1>Public home</h1>
      <button onClick={onAdminOpen}>Open admin</button>
    </>
  ),
}));
vi.mock("../../../src/pages/admin/AdminDashboard", () => ({
  default: (props) => (
    <>
      <output>
        {JSON.stringify({
          page: props.activePage,
          reservationId: props.reservationId,
          reservationPreviewId: props.reservationPreviewId,
          invoiceId: props.invoiceId,
          invoiceReservationId: props.invoiceReservationId,
        })}
      </output>
      <button onClick={() => props.onNavigate(window.location.pathname)}>
        Same page
      </button>
      <button onClick={props.onBack}>Back</button>
    </>
  ),
}));
afterEach(() => {
  vi.useRealTimers();
  history.replaceState({}, "", "/");
});
it.each([
  [
    "/admin/reservations/REN%20TEST/edit",
    { page: "reservation-intake", reservationId: "REN TEST" },
    "/admin/reservations/REN%20TEST/edit",
  ],
  [
    "/admin/invoices/reservation/REN-1",
    { page: "bill-intake", invoiceReservationId: "REN-1" },
    "/admin/invoices/reservation/REN-1",
  ],
  [
    "/admin/invoices/INV-1",
    { page: "bill-intake", invoiceId: "INV-1" },
    "/admin/invoices/INV-1",
  ],
])(
  "decodes deep link %s without affecting new-intake navigation",
  (path, expected, canonicalPath) => {
    vi.useFakeTimers();
    history.replaceState({}, "", path);
    render(<App />);
    expect(JSON.parse(document.querySelector("output").textContent)).toEqual(
      expected,
    );
    fireEvent.click(screen.getByText("Same page"));
    expect(window.location.pathname).toBe(canonicalPath);
    fireEvent.click(screen.getByText("Back"));
    expect(window.location.pathname).toBe("/");
    expect(document.querySelector("[aria-busy]")).toHaveAttribute(
      "aria-busy",
      "true",
    );
    act(() => vi.advanceTimersByTime(1249));
    expect(document.querySelector("[aria-busy]")).toHaveAttribute(
      "aria-busy",
      "true",
    );
    act(() => vi.advanceTimersByTime(1));
    expect(document.querySelector("[aria-busy]")).toHaveAttribute(
      "aria-busy",
      "false",
    );
  },
);
it("redirects an unknown admin path to the public page", () => {
  history.replaceState({}, "", "/admin/unknown");
  render(<App />);
  expect(screen.getByRole("heading")).toHaveTextContent("Public home");
  expect(window.location.pathname).toBe("/");
});

it("invokes the public admin entry gesture", () => {
  history.replaceState({}, "", "/");
  render(<App />);
  fireEvent.click(screen.getByRole("button", { name: "Open admin" }));
  expect(
    screen.getByRole("heading", { name: "Public home" }),
  ).toBeInTheDocument();
});

it.each(["/admin", "/admin/", "/admin/dashboard"])(
  "opens Dashboard from %s",
  (path) => {
    history.replaceState({}, "", path);
    render(<App />);
    expect(JSON.parse(document.querySelector("output").textContent)).toEqual({
      page: "dashboard",
    });
    expect(window.location.pathname).toBe("/admin/dashboard");
  },
);
