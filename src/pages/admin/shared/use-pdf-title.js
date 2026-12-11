/*
 * @author Sathis Kumar Chandran <sathiskumarc0304@gmail.com>
 * GitHub: sathiskumar-c
 */
import { useEffect } from "react";
import { useAdminContent } from "./admin-content-context.js";
import { formatContentMessage } from "./admin-form-utils.js";

// The browser uses the document title as the suggested Save as PDF filename.
export default function usePdfTitle(isPreviewOpen, label, pickupDate) {
  const { pdfFile } = useAdminContent().shared.formControls;
  useEffect(() => {
    if (!isPreviewOpen) return undefined;
    const previousTitle = document.title;
    const date = /^\d{4}-\d{2}-\d{2}$/.test(pickupDate)
      ? pickupDate
      : pdfFile.missingDate;
    document.title = formatContentMessage(pdfFile.title, {
      documentTitle: label,
      date,
    });
    return () => {
      document.title = previousTitle;
    };
  }, [isPreviewOpen, label, pickupDate, pdfFile]);
}
