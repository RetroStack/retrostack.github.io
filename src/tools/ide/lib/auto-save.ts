/**
 * Auto-save hook — persists editor state on change with debounce.
 *
 * This is a sink and nothing more. It never decides *which* document is current; that is
 * `editor-store.switchMachine`'s job. Every effect is gated on `hydrated`, so nothing can
 * be written before persisted state has been read back — which is what used to destroy
 * the user's stored settings on every page load.
 */
import { useEffect, useRef } from "react";
import { saveAssemblyBuffer, useEditorStore } from "@/tools/ide/store/editor-store";
import { saveSettings, saveBasicSource } from "./persistence";
import { reportStorageFailure } from "./storage-report";

const DEBOUNCE_MS = 500;

export function useAutoSave() {
  const source = useEditorStore((s) => s.source);
  const cpu = useEditorStore((s) => s.cpu);
  const syntaxVariant = useEditorStore((s) => s.syntaxVariant);
  const machineId = useEditorStore((s) => s.machineId);
  const dirty = useEditorStore((s) => s.dirty);
  const projectFile = useEditorStore((s) => s.projectFile);
  const basicSource = useEditorStore((s) => s.basicSource);
  const basicDirty = useEditorStore((s) => s.basicDirty);
  const hydrated = useEditorStore((s) => s.hydrated);

  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const basicTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Assembly source, debounced. Where it goes - a project file, or the machine's own
  // program - is captured when the timer is armed rather than read when it fires, so a
  // machine switch or another file opened inside the debounce window cannot retarget an
  // in-flight write. The store's flush is synchronous and already prevents that; this
  // keeps the invariant local and testable.
  useEffect(() => {
    if (!hydrated || !dirty) return;
    const target = { machineId, projectFile };
    const text = source;
    if (timerRef.current) clearTimeout(timerRef.current);
    timerRef.current = setTimeout(() => {
      const result = saveAssemblyBuffer(target, text);
      reportStorageFailure(result, "your program");
      if (result.ok && useEditorStore.getState().source === text) {
        useEditorStore.getState().markSaved();
      }
    }, DEBOUNCE_MS);
    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, [source, machineId, projectFile, dirty, hydrated]);

  // BASIC source, same shape.
  useEffect(() => {
    if (!hydrated || !basicDirty) return;
    const key = machineId;
    const text = basicSource;
    if (basicTimerRef.current) clearTimeout(basicTimerRef.current);
    basicTimerRef.current = setTimeout(() => {
      const result = saveBasicSource(key, text);
      reportStorageFailure(result, "your BASIC program");
      if (result.ok && useEditorStore.getState().basicSource === text) {
        useEditorStore.getState().markBasicSaved();
      }
    }, DEBOUNCE_MS);
    return () => {
      if (basicTimerRef.current) clearTimeout(basicTimerRef.current);
    };
  }, [basicSource, machineId, basicDirty, hydrated]);

  // Closing or hiding the tab inside the debounce window used to discard the last edits —
  // and localStorage is the only copy of the program. Flush synchronously on pagehide and
  // when the page becomes hidden (the mobile/tab-switch equivalent of closing it).
  useEffect(() => {
    if (!hydrated) return;
    const flush = () => {
      const s = useEditorStore.getState();
      if (s.dirty) {
        if (timerRef.current) clearTimeout(timerRef.current);
        const result = saveAssemblyBuffer(s, s.source);
        reportStorageFailure(result, "your program");
        if (result.ok) s.markSaved();
      }
      if (s.basicDirty) {
        if (basicTimerRef.current) clearTimeout(basicTimerRef.current);
        const result = saveBasicSource(s.machineId, s.basicSource);
        reportStorageFailure(result, "your BASIC program");
        if (result.ok) s.markBasicSaved();
      }
    };
    const onVisibilityChange = () => {
      if (document.visibilityState === "hidden") flush();
    };
    window.addEventListener("pagehide", flush);
    document.addEventListener("visibilitychange", onVisibilityChange);
    return () => {
      window.removeEventListener("pagehide", flush);
      document.removeEventListener("visibilitychange", onVisibilityChange);
    };
  }, [hydrated]);

  // Settings, written immediately — but never before hydrate() has read them.
  useEffect(() => {
    if (!hydrated) return;
    reportStorageFailure(
      saveSettings({ cpu, syntaxVariant, machineId }),
      "your machine selection",
    );
  }, [cpu, syntaxVariant, machineId, hydrated]);
}
