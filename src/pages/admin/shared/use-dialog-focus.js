import { useEffect, useRef } from "react";

const focusable =
  'button:not(:disabled), a[href], input:not(:disabled), select:not(:disabled), textarea:not(:disabled), [tabindex="0"]';
const dialogs = [];

export function useDialogFocus(open, onClose) {
  const ref = useRef(null);
  const close = useRef(onClose);
  useEffect(() => {
    close.current = onClose;
  }, [onClose]);
  useEffect(() => {
    const dialog = ref.current;
    if (!open || !dialog) return;
    const previous = document.activeElement;
    const controls = () =>
      [...dialog.querySelectorAll(focusable)].filter(
        (element) =>
          element.getClientRects().length && !element.closest("[inert]"),
      );
    dialogs.push(dialog);
    (
      dialog.querySelector("[data-initial-focus]") ??
      controls()[0] ??
      dialog
    ).focus();
    function handleKey(event) {
      if (dialogs.at(-1) !== dialog || event.defaultPrevented) return;
      if (event.key === "Escape" && close.current) {
        // A calendar or dropdown can consume Escape before the modal does.
        if (dialog.querySelector('[aria-haspopup][aria-expanded="true"]'))
          return;
        event.preventDefault();
        close.current();
      }
      if (event.key !== "Tab") return;
      const items = controls();
      const index = items.indexOf(document.activeElement);
      if (
        !items.length ||
        index < 0 ||
        (event.shiftKey ? index === 0 : index === items.length - 1)
      ) {
        event.preventDefault();
        (items[event.shiftKey ? items.length - 1 : 0] ?? dialog).focus();
      }
    }
    document.addEventListener("keydown", handleKey);
    return () => {
      dialogs.splice(dialogs.lastIndexOf(dialog), 1);
      document.removeEventListener("keydown", handleKey);
      if (
        previous?.isConnected &&
        (!dialogs.length || dialogs.at(-1)?.contains(previous))
      )
        previous.focus();
    };
  }, [open]);
  return ref;
}
