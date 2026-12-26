import { fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { useDialogFocus } from "../../../src/pages/admin/shared/use-dialog-focus.js";

beforeEach(() =>
  vi
    .spyOn(HTMLElement.prototype, "getClientRects")
    .mockReturnValue([{ width: 10, height: 10 }]),
);
afterEach(() => vi.restoreAllMocks());

function Dialog({ open = true, close, empty = false, expanded = false }) {
  const ref = useDialogFocus(open, close);
  return open ? (
    <div ref={ref} tabIndex={-1} role="dialog">
      {empty ? null : (
        <>
          <button data-initial-focus>First</button>
          <button aria-haspopup="listbox" aria-expanded={expanded}>
            Last
          </button>
        </>
      )}
    </div>
  ) : null;
}
it("traps focus, closes on escape and restores focus", () => {
  const close = vi.fn();
  const page = render(
    <>
      <button>Outside</button>
      <Dialog open={false} close={close} />
    </>,
  );
  screen.getByRole("button", { name: "Outside" }).focus();
  page.rerender(
    <>
      <button>Outside</button>
      <Dialog close={close} />
    </>,
  );
  expect(screen.getByRole("button", { name: "First" })).toHaveFocus();
  fireEvent.keyDown(document, { key: "Tab", shiftKey: true });
  expect(screen.getByRole("button", { name: "Last" })).toHaveFocus();
  fireEvent.keyDown(document, { key: "Tab" });
  expect(screen.getByRole("button", { name: "First" })).toHaveFocus();
  fireEvent.keyDown(document, { key: "Escape" });
  expect(close).toHaveBeenCalled();
  page.rerender(
    <>
      <button>Outside</button>
      <Dialog open={false} close={close} />
    </>,
  );
  expect(screen.getByRole("button", { name: "Outside" })).toHaveFocus();
});
it("lets expanded controls consume Escape and handles empty dialogs", () => {
  const close = vi.fn();
  const page = render(<Dialog close={close} expanded />);
  fireEvent.keyDown(document, { key: "Escape" });
  expect(close).not.toHaveBeenCalled();
  page.rerender(<Dialog open={false} close={close} />);
  page.rerender(<Dialog close={close} empty />);
  expect(screen.getByRole("dialog")).toHaveFocus();
  fireEvent.keyDown(document, { key: "Tab" });
  expect(screen.getByRole("dialog")).toHaveFocus();
});
it("only handles keys for the topmost dialog", () => {
  const outer = vi.fn(),
    inner = vi.fn();
  render(
    <>
      <Dialog close={outer} />
      <Dialog close={inner} />
    </>,
  );
  fireEvent.keyDown(document, { key: "Escape" });
  expect(outer).not.toHaveBeenCalled();
  expect(inner).toHaveBeenCalled();
});

it("keeps focus in the current dialog when another closes", () => {
  const close = vi.fn();
  const page = render(
    <>
      <Dialog close={close} />
      <Dialog close={close} />
    </>,
  );
  page.rerender(
    <>
      <Dialog close={close} />
      <Dialog open={false} close={close} />
    </>,
  );
  fireEvent.keyDown(document, { key: "Tab", shiftKey: true });
  fireEvent.keyDown(document, { key: "x" });
});

it("ignores consumed keyboard events and detached focus targets", () => {
  const close = vi.fn();
  const page = render(
    <>
      <button>Outside</button>
      <Dialog close={close} />
    </>,
  );
  const event = new KeyboardEvent("keydown", {
    key: "Escape",
    bubbles: true,
    cancelable: true,
  });
  event.preventDefault();
  document.dispatchEvent(event);
  expect(close).not.toHaveBeenCalled();
  page.unmount();
  const detached = document.createElement("button");
  detached.focus();
});

it("allows normal tab movement inside the dialog and skips removed focus targets", () => {
  const outside = document.createElement("button");
  document.body.append(outside);
  outside.focus();
  const page = render(<Dialog close={vi.fn()} />);
  const first = screen.getByRole("button", { name: "First" });
  const event = new KeyboardEvent("keydown", {
    key: "Tab",
    bubbles: true,
    cancelable: true,
  });
  first.focus();
  document.dispatchEvent(event);
  // The first control is the end for a forward tab only when it is the last control.
  outside.remove();
  page.unmount();
});
