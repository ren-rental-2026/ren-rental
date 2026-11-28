import { useEffect } from "react";

// The browser uses the document title as the suggested Save as PDF filename.
export default function usePdfTitle(isPreviewOpen, label, pickupDate) {
  useEffect(() => {
    if (!isPreviewOpen) return undefined;
    const previousTitle = document.title;
    const date = /^\d{4}-\d{2}-\d{2}$/.test(pickupDate)
      ? pickupDate
      : "Date not selected";
    document.title = `${label} - ren rental - ${date}`;
    return () => {
      document.title = previousTitle;
    };
  }, [isPreviewOpen, label, pickupDate]);
}
