/*
 * @author Sathis Kumar Chandran <sathiskumarc0304@gmail.com>
 * GitHub: sathiskumar-c
 */
import { useEffect, useState } from "react";
import { getHomeContent } from "../../services/getHomeContent.js";

export function useHomeContent() {
  const [content, setContent] = useState(null);

  useEffect(() => {
    const controller = new AbortController();
    getHomeContent({ signal: controller.signal }).then(
      (result) => {
        if (!controller.signal.aborted) setContent(result);
      },
      () => {
        // The request was cancelled when Home unmounted.
      },
    );
    return () => controller.abort();
  }, []);

  return content;
}
