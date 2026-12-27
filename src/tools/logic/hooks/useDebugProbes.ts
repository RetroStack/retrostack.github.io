"use client";

/**
 * useDebugProbes
 *
 * Owns the debug-mode instrumentation of a schematic: sniffers (signal probes
 * on a pin, with their sampled history) and the tick log (the compute entries
 * the runtime reported, grouped per completed tick). Needs the runtime API
 * for values and the compute logger, and the component mode to know when
 * debug instrumentation is live.
 */

import { useState, useCallback, useMemo, useRef, useEffect } from "react";
import type {
  ComponentMode,
  CompositePin,
  ComputeLogEntry,
  SavedSniffer,
  Sniffer,
  SnifferColor,
  SnifferData,
  SnifferId,
  TickLogData,
} from "@/tools/logic/lib/types";
import { SNIFFER_COLORS } from "@/tools/logic/lib/types";
import { formatId } from "@/tools/logic/lib/id-generators";
import { readPinValue } from "@/tools/logic/lib/utils";
import type { UseLogicRuntimeReturn } from "@/tools/logic/hooks/useLogicRuntime";

/** Samples kept per sniffer; older ones are dropped from the front. */
export const MAX_SNIFFER_SAMPLES = 500;

/** Completed ticks kept in the tick log; older ones are dropped from the end. */
const MAX_TICK_LOGS = 10;

export interface UseDebugProbesReturn {
  sniffers: Map<SnifferId, Sniffer>;
  snifferData: Map<SnifferId, SnifferData>;
  selectedSniffer: SnifferId | null;
  setSelectedSniffer: (snifferId: SnifferId | null) => void;
  addSniffer: (target: CompositePin, name?: string) => SnifferId;
  removeSniffer: (snifferId: SnifferId) => void;
  renameSniffer: (snifferId: SnifferId, name: string) => void;
  recordSnifferValues: () => void;
  clearSnifferHistory: () => void;
  tickLogs: TickLogData[];
  clearTickLogs: () => void;
}

export function useDebugProbes(
  runtime: UseLogicRuntimeReturn,
  mode: ComponentMode
): {
  probes: UseDebugProbesReturn;
  resetProbes: () => void;
  keepProbes: (has: (target: CompositePin) => boolean) => void;
  restoreSniffers: (saved: readonly SavedSniffer[]) => void;
} {
  // Sniffer state (debug mode signal probes)
  const [sniffers, setSniffers] = useState<Map<SnifferId, Sniffer>>(() => new Map());
  const [snifferData, setSnifferData] = useState<Map<SnifferId, SnifferData>>(() => new Map());
  const [selectedSniffer, setSelectedSniffer] = useState<SnifferId | null>(null);
  const [nextSnifferId, setNextSnifferId] = useState(0);

  // Tick log state (debug mode compute history)
  const [tickLogs, setTickLogs] = useState<TickLogData[]>([]);
  const currentTickEntriesRef = useRef<ComputeLogEntry[]>([]);
  const lastTickCountRef = useRef<number>(-1);

  // Install the compute logger while in debug mode. The log itself is
  // cleared by the mode-change handler (clearTickLogs) when debug mode is
  // left, not here: state is not set from effects.
  useEffect(() => {
    if (mode !== "debug") {
      runtime.runtime.setComputeLogger(undefined);
      return;
    }
    runtime.runtime.setComputeLogger((entry: ComputeLogEntry) => {
      currentTickEntriesRef.current.push(entry);
    });
    return () => {
      runtime.runtime.setComputeLogger(undefined);
    };
  }, [mode, runtime.runtime]);

  // Finalize the tick log when a tick completes (in debug mode). The tick
  // count is read from the status store rather than React state so the tick
  // loop never re-renders the provider.
  useEffect(() => {
    if (mode !== "debug") return;

    const status = runtime.status;
    lastTickCountRef.current = status.getSnapshot().tickCount;
    return status.subscribe(() => {
      const currentTickCount = status.getSnapshot().tickCount;
      if (currentTickCount === lastTickCountRef.current) return;

      if (lastTickCountRef.current !== -1 && currentTickCount > lastTickCountRef.current) {
        // A tick has completed, finalize the entries
        if (currentTickEntriesRef.current.length > 0) {
          const newTickLog: TickLogData = {
            tickNumber: lastTickCountRef.current,
            entries: [...currentTickEntriesRef.current],
          };

          setTickLogs((prev) => {
            const updated = [newTickLog, ...prev];
            // Keep only the last MAX_TICK_LOGS
            if (updated.length > MAX_TICK_LOGS) {
              return updated.slice(0, MAX_TICK_LOGS);
            }
            return updated;
          });

          currentTickEntriesRef.current = [];
        }
      }
      lastTickCountRef.current = currentTickCount;
    });
  }, [mode, runtime.status]);

  // Sniffer management
  const addSniffer = useCallback(
    (target: CompositePin, name?: string): SnifferId => {
      const id: SnifferId = formatId("S", nextSnifferId);
      const colorIndex = nextSnifferId % SNIFFER_COLORS.length;
      const color: SnifferColor = SNIFFER_COLORS[colorIndex];
      const defaultName = name ?? `${target.deviceId}-${target.pinName}`;

      const sniffer: Sniffer = {
        id,
        target,
        name: defaultName,
        color,
      };

      setSniffers((prev) => {
        const next = new Map(prev);
        next.set(id, sniffer);
        return next;
      });

      // Initialize sniffer data with empty samples
      setSnifferData((prev) => {
        const next = new Map(prev);
        next.set(id, { sniffer, samples: [] });
        return next;
      });

      setNextSnifferId((prev) => prev + 1);
      setSelectedSniffer(id);
      return id;
    },
    [nextSnifferId]
  );

  const removeSniffer = useCallback((snifferId: SnifferId) => {
    setSniffers((prev) => {
      const next = new Map(prev);
      next.delete(snifferId);
      return next;
    });
    setSnifferData((prev) => {
      const next = new Map(prev);
      next.delete(snifferId);
      return next;
    });
    setSelectedSniffer((prev) => (prev === snifferId ? null : prev));
  }, []);

  const renameSniffer = useCallback((snifferId: SnifferId, name: string) => {
    setSniffers((prev) => {
      const sniffer = prev.get(snifferId);
      if (!sniffer) return prev;
      const next = new Map(prev);
      next.set(snifferId, { ...sniffer, name });
      return next;
    });
    // Also update the sniffer reference in snifferData
    setSnifferData((prev) => {
      const data = prev.get(snifferId);
      if (!data) return prev;
      const next = new Map(prev);
      next.set(snifferId, {
        ...data,
        sniffer: { ...data.sniffer, name },
      });
      return next;
    });
  }, []);

  // Record current values for all sniffers (call this after each step in debug mode)
  const recordSnifferValues = useCallback(() => {
    const currentTick = runtime.runtime.getTickCount();

    setSnifferData((prev) => {
      const next = new Map(prev);

      for (const [snifferId, data] of prev) {
        const { target } = data.sniffer;
        const device = runtime.runtime.getDevice(target.deviceId);
        const layout = runtime.runtime.getDeviceLayout(target.deviceId);
        if (!device || !layout) continue;

        const value = readPinValue(device.context, layout.pins[target.pinName]?.direction, target.pinName);

        // Add sample
        // slice from the END, not the start: tick logs prepend and keep
        // slice(0, N), but samples append, so keeping the first N here would
        // discard everything the user just captured.
        const appended = [...data.samples, { tick: currentTick, value }];
        const newSamples =
          appended.length > MAX_SNIFFER_SAMPLES
            ? appended.slice(-MAX_SNIFFER_SAMPLES)
            : appended;
        next.set(snifferId, { ...data, samples: newSamples });
      }

      return next;
    });
  }, [runtime]);

  const clearSnifferHistory = useCallback(() => {
    setSnifferData((prev) => {
      const next = new Map(prev);
      for (const [snifferId, data] of prev) {
        next.set(snifferId, { ...data, samples: [] });
      }
      return next;
    });
  }, []);

  // Clear tick logs
  const clearTickLogs = useCallback(() => {
    setTickLogs([]);
    currentTickEntriesRef.current = [];
  }, []);

  /** Drop every probe and log: they point at devices of a circuit being replaced. */
  const resetProbes = useCallback(() => {
    setSniffers(new Map());
    setSnifferData(new Map());
    setSelectedSniffer(null);
    setNextSnifferId(0);
    setTickLogs([]);
    currentTickEntriesRef.current = [];
  }, []);

  /**
   * Keep the probes on pins the circuit still has, and drop what they
   * recorded. Undo and Redo put a document back with its circuit at power-on,
   * as Reset leaves it: the probes are still the user's, and their samples
   * and the tick log are of a run that is over.
   */
  const keepProbes = useCallback(
    (has: (target: CompositePin) => boolean) => {
      const kept = new Map([...sniffers].filter(([, sniffer]) => has(sniffer.target)));
      setSniffers(kept);
      setSnifferData(new Map([...kept].map(([id, sniffer]) => [id, { sniffer, samples: [] }])));
      setSelectedSniffer((selected) => (selected !== null && kept.has(selected) ? selected : null));
      setTickLogs([]);
      currentTickEntriesRef.current = [];
    },
    [sniffers],
  );

  /**
   * The sniffers of a file that has just been opened, in place of whatever
   * was there: numbered as they come, with nothing recorded and none selected.
   */
  const restoreSniffers = useCallback((saved: readonly SavedSniffer[]) => {
    const restored = saved.map((sniffer, index): Sniffer => ({ id: formatId("S", index), ...sniffer }));
    setSniffers(new Map(restored.map((sniffer) => [sniffer.id, sniffer])));
    setSnifferData(new Map(restored.map((sniffer) => [sniffer.id, { sniffer, samples: [] }])));
    setSelectedSniffer(null);
    setNextSnifferId(restored.length);
    setTickLogs([]);
    currentTickEntriesRef.current = [];
  }, []);

  const probes = useMemo<UseDebugProbesReturn>(
    () => ({
      sniffers,
      snifferData,
      selectedSniffer,
      setSelectedSniffer,
      addSniffer,
      removeSniffer,
      renameSniffer,
      recordSnifferValues,
      clearSnifferHistory,
      tickLogs,
      clearTickLogs,
    }),
    [sniffers, snifferData, selectedSniffer, addSniffer, removeSniffer, renameSniffer, recordSnifferValues, clearSnifferHistory, tickLogs, clearTickLogs]
  );

  return { probes, resetProbes, keepProbes, restoreSniffers };
}
