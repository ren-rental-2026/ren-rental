/*
 * @author Sathis Kumar Chandran <sathiskumarc0304@gmail.com>
 * GitHub: sathiskumar-c
 */
import { useEffect, useState } from "react";
import { getHomeContent } from "../../services/getHomeContent.js";

export function useHomeContent() {
  const [result, setResult] = useState({ content: null, error: null });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    getHomeContent({ signal: controller.signal }).then(
      (result) => {
        if (!controller.signal.aborted)
          setResult({ content: result, error: null });
      },
      (error) => {
        if (!controller.signal.aborted) setResult({ content: null, error });
      },
    );
    return () => controller.abort();
  }, [attempt]);

  return {
    ...result,
    retry() {
      setResult({ content: null, error: null });
      setAttempt((value) => value + 1);
    },
  };
}
