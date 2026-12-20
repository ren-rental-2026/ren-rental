/*
 * @author Sathis Kumar Chandran <sathiskumarc0304@gmail.com>
 * GitHub: sathiskumar-c
 */
import { useSyncExternalStore } from "react";

let pages = {};
const listeners = new Set();
window.addEventListener("admin-page-content", (event) => {
  const content = event.detail;
  pages = {
    ...pages,
    ...(content.vehicles && { vehicles: content.vehicles }),
    pages: { ...pages.pages, ...content.pages },
    screens: { ...pages.screens, ...content.screens },
  };
  for (const listener of listeners) listener();
});
function subscribe(listener) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}
export function usePageContent() {
  return useSyncExternalStore(subscribe, () => pages);
}
export function clearPageContent() {
  pages = {};
  for (const listener of listeners) listener();
}
