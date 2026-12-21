"use client";

/**
 * useSchematicHistory
 *
 * Undo and redo for the schematic editor.
 *
 * The editor had neither, which mattered more here than it would in most tools:
 * Align and Distribute moved devices without re-routing their wires, Rotate left
 * diagonal wires behind, and changing a device's pin count stranded the wires on
 * the old pin positions. Every one of those is a single click that visibly
 * mangles a drawing, and there was no way back short of rebuilding by hand.
 *
 * ## Why this observes rather than being called
 *
 * Document state is spread across roughly ten `useState` slices plus the runtime
 * object, and the mutations live in seven different hooks. The obvious hook —
 * `incrementSchematicVersion()` — only fires on connectivity changes, nine call
 * sites in all, and `setDevicePosition` is not one of them. Driving history from
 * it would have missed every move, align, rotate and decoration edit, which is
 * precisely the set of operations that made undo worth having.
 *
 * So this watches a signature of the document instead. Anything that changes the
 * drawing changes the signature, whichever hook did it, which means new
 * mutations get undo support without anyone remembering to add a call.
 *
 * ## Why it settles first
 *
 * A drag reports a new position on every pointer move. Committing each one would
 * fill the stack with a hundred one-pixel steps, so a change is only recorded
 * once the signature has held still for `SETTLE_MS` — one drag becomes one undo
 * step, as a person would expect.
 */

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { SavedSchematic } from "@/tools/logic/lib/types";

/** How long the document must hold still before a change becomes an undo step. */
const SETTLE_MS = 350;

/** Steps kept in each direction. Matches the shared editor convention. */
const MAX_HISTORY = 50;

export interface UseSchematicHistoryOptions {
  /** The current document as a value. */
  captureDocument: () => SavedSchematic;
  /** Put a captured document back, runtime included. */
  applyDocument: (saved: SavedSchematic) => void;
  /**
   * Changes whenever anything in the document does. Cheap to compute and cheap
   * to compare — it is recomputed on every render.
   */
  signature: string;
  /** Off in run and debug mode: simulating is not editing. */
  enabled?: boolean;
}

export interface UseSchematicHistoryReturn {
  undo: () => void;
  redo: () => void;
  canUndo: boolean;
  canRedo: boolean;
  /** Drop every step. Used when the document is replaced wholesale. */
  reset: () => void;
}

export function useSchematicHistory({
  captureDocument,
  applyDocument,
  signature,
  enabled = true,
}: UseSchematicHistoryOptions): UseSchematicHistoryReturn {
  const past = useRef<SavedSchematic[]>([]);
  const future = useRef<SavedSchematic[]>([]);

  /** The document as it stood at the last committed step. */
  const present = useRef<SavedSchematic | null>(null);
  const presentSignature = useRef(signature);

  /** The signature of a change waiting out the settle window, if any. */
  const pendingSignature = useRef<string | null>(null);

  /**
   * Set while undo/redo is applying, so the resulting signature change is not
   * mistaken for a fresh edit and pushed back onto the stack.
   */
  const applying = useRef(false);

  // Counts rather than booleans: refs do not trigger a render, and the toolbar
  // has to re-render when a step becomes available.
  const [depth, setDepth] = useState({ past: 0, future: 0 });

  // Updated in an effect rather than during render: writing a ref while
  // rendering is not safe under concurrent rendering. Both are only ever called
  // from an event handler or a timer, which is after the effect has run.
  const captureRef = useRef(captureDocument);
  const applyRef = useRef(applyDocument);
  useEffect(() => {
    captureRef.current = captureDocument;
    applyRef.current = applyDocument;
  });

  // Seed the present with the document as first rendered, so the very first
  // edit has something to go back to.
  useEffect(() => {
    if (present.current === null) {
      present.current = captureRef.current();
      presentSignature.current = signature;
    }
    // Deliberately once: this is the initial document, not a subscription.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  /**
   * Turn the change that is waiting out the settle window into a real step.
   *
   * Called by the timer, and by undo/redo before they touch the stacks — an
   * uncommitted change is still the user's most recent edit and has to be
   * reversible like any other.
   */
  const commitPending = useCallback(() => {
    if (pendingSignature.current === null) return;
    if (pendingSignature.current === presentSignature.current) return;

    if (present.current !== null) {
      past.current = [...past.current, present.current].slice(-MAX_HISTORY);
    }
    present.current = captureRef.current();
    presentSignature.current = pendingSignature.current;
    pendingSignature.current = null;
    // A new edit invalidates anything that was undone.
    future.current = [];
    setDepth({ past: past.current.length, future: 0 });
  }, []);

  /** Set while history is off (the sheet is running), so what changed meanwhile can be told from an edit. */
  const suspended = useRef(false);

  useEffect(() => {
    if (!enabled) {
      // An edit still inside the settle window is an edit, and a step.
      commitPending();
      suspended.current = true;
      return;
    }
    if (suspended.current) {
      // Back from running. What the simulation set, a switch that was
      // clicked or the inputs of a truth-table run, is the document now and
      // not an edit: it is taken as the present, and makes no step.
      suspended.current = false;
      if (signature !== presentSignature.current) {
        present.current = captureRef.current();
        presentSignature.current = signature;
        pendingSignature.current = null;
      }
      return;
    }
    if (signature === presentSignature.current) return;

    if (applying.current) {
      // The change came from undo/redo. Adopt it as the present without
      // recording a step.
      applying.current = false;
      presentSignature.current = signature;
      pendingSignature.current = null;
      return;
    }

    pendingSignature.current = signature;
    const timer = setTimeout(commitPending, SETTLE_MS);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [signature, enabled]);

  const undo = useCallback(() => {
    // Commit anything still inside the settle window first.
    //
    // Without this, undoing quickly after an edit skipped it: `present` still
    // held the state from *before* that edit, so popping `past` went back two
    // steps at once — place a device, paste, undo, and both were gone.
    commitPending();

    const previous = past.current[past.current.length - 1];
    if (previous === undefined) return;

    future.current = [captureRef.current(), ...future.current].slice(0, MAX_HISTORY);
    past.current = past.current.slice(0, -1);

    applying.current = true;
    present.current = previous;
    applyRef.current(previous);
    setDepth({ past: past.current.length, future: future.current.length });
  }, [commitPending]);

  const redo = useCallback(() => {
    // Redo cannot meaningfully follow an uncommitted edit — that edit clears the
    // future — but committing first keeps the two paths identical rather than
    // relying on that being true.
    commitPending();

    const next = future.current[0];
    if (next === undefined) return;

    past.current = [...past.current, captureRef.current()].slice(-MAX_HISTORY);
    future.current = future.current.slice(1);

    applying.current = true;
    present.current = next;
    applyRef.current(next);
    setDepth({ past: past.current.length, future: future.current.length });
  }, [commitPending]);

  const reset = useCallback(() => {
    past.current = [];
    future.current = [];
    present.current = captureRef.current();
    pendingSignature.current = null;
    setDepth({ past: 0, future: 0 });
  }, []);

  return useMemo(
    () => ({ undo, redo, canUndo: depth.past > 0, canRedo: depth.future > 0, reset }),
    [undo, redo, reset, depth],
  );
}
