/**
 * Ask before the page is left with a schematic that is in no file.
 *
 * For the editor only. A showcase demo opens on a circuit the site holds, and
 * leaving one loses nothing worth asking about.
 */
"use client";

import { useEffect } from "react";
import { useAgentLeaveGuard } from "@/core/agent/hooks/useAgentLeaveGuard";
import { LEAVE_UNSAVED_SCHEMATIC } from "@/tools/logic/lib/unsaved-work";

export function useUnsavedSchematicGuard(isDirty: boolean): void {
  // An agent call that navigates puts the question to the user first.
  useAgentLeaveGuard(isDirty, LEAVE_UNSAVED_SCHEMATIC);

  // A reload or a closed tab gets the browser's own warning.
  useEffect(() => {
    if (!isDirty) return;
    const warn = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = "";
    };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [isDirty]);
}
