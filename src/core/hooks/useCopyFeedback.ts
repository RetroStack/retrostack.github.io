/**
 * useCopyFeedback
 *
 * A copy button's "Copied", shown only for a copy that was made and taken
 * away again after a moment. A failed copy is a state of its own, with the
 * reason, so the button can say that instead.
 *
 * ```tsx
 * const { state, copy } = useCopyFeedback();
 * <button onClick={() => void copy(text)}>{state === "copied" ? "Copied" : state === "failed" ? "Copy failed" : "Copy"}</button>
 * ```
 *
 * @module core/hooks/useCopyFeedback
 */
import { useCallback, useEffect, useRef, useState } from "react";
import { copyText } from "@/core/lib/clipboard";

export type CopyFeedback = "idle" | "copied" | "failed";

export interface UseCopyFeedbackReturn {
  state: CopyFeedback;
  /** Why the last copy failed, while `state` is "failed". */
  message: string | null;
  /** Copy the text. Resolves to whether it reached the clipboard. */
  copy: (text: string) => Promise<boolean>;
}

/** @param resetMs how long "copied" or "failed" stays before the button is itself again (default 2000). */
export function useCopyFeedback(resetMs: number = 2000): UseCopyFeedbackReturn {
  const [state, setState] = useState<CopyFeedback>("idle");
  const [message, setMessage] = useState<string | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const mounted = useRef(true);

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
      if (timer.current) clearTimeout(timer.current);
    };
  }, []);

  const copy = useCallback(
    async (text: string): Promise<boolean> => {
      const result = await copyText(text);
      // The dialog the button was in may have closed while the browser answered.
      if (!mounted.current) return result.ok;
      setState(result.ok ? "copied" : "failed");
      setMessage(result.ok ? null : result.message);
      if (timer.current) clearTimeout(timer.current);
      timer.current = setTimeout(() => {
        setState("idle");
        setMessage(null);
      }, resetMs);
      return result.ok;
    },
    [resetMs],
  );

  return { state, message, copy };
}
