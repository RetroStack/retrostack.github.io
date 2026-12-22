/**
 * useLogicRuntime Hook
 *
 * React hook wrapping LogicRuntime for simulation control.
 * Manages tick intervals and exposes control methods.
 *
 * Rule: the returned API object is created once per runtime and its identity
 * never changes - not per tick, not on load or clear. The volatile fields
 * (tick count, queue size, running/step state, interval, measured Hz, config
 * and diagnostics versions) live in `status`, a RuntimeStatusStore, and are
 * read through useRuntimeStatus so that only the components rendering them
 * re-render when they move. This hook holds no React state at all.
 */

import { useState, useCallback, useRef, useEffect, useMemo } from "react";
import { LogicRuntime } from "@/tools/logic/lib/LogicRuntime";
import type {
  SerializedRuntime,
  DeviceId,
  PinName,
  LogicValue,
  CompositePin,
  ConnectResult,
  ValidationResult,
  PinConfigOptions,
} from "@/tools/logic/lib/types";
import type { QueueDebugInfo } from "@/tools/logic/lib/LogicRuntime";
import {
  createRuntimeStatusStore,
  type RuntimeStatusStore,
} from "@/tools/logic/lib/runtime-status-store";

/** Default tick interval in milliseconds */
const DEFAULT_TICK_INTERVAL = 16; // ~60 fps

/** How often the measured Hz is republished while the loop runs */
const HZ_UPDATE_INTERVAL = 200;

export interface UseLogicRuntimeOptions {
  /** Initial tick interval in milliseconds */
  tickInterval?: number;
  /** Auto-start simulation when runtime is created */
  autoStart?: boolean;
}

export interface UseLogicRuntimeReturn {
  /** The underlying LogicRuntime instance */
  runtime: LogicRuntime;
  /**
   * Tick count, queue size, run state, interval, measured Hz and the
   * config/diagnostics versions. Read them with useRuntimeStatus.
   */
  status: RuntimeStatusStore;

  // Control methods
  /** Start the simulation loop */
  start: () => void;
  /** Stop the simulation loop */
  stop: () => void;
  /** Reset the runtime to initial state */
  reset: () => void;
  /**
   * Replace the circuit with a serialized one, in place.
   * Throws if the data names an unknown device type, leaving the current
   * circuit untouched.
   */
  loadRuntime: (data: SerializedRuntime) => void;
  /** Remove every device and connection. */
  clearRuntime: () => void;
  /** Execute a single tick (for step mode) */
  step: () => void;
  /** Set the tick interval */
  setTickInterval: (interval: number) => void;
  /** Toggle step mode */
  setStepMode: (enabled: boolean) => void;

  // Device management
  /** Add a device to the runtime */
  addDevice: (type: string) => DeviceId;
  /** Remove a device from the runtime */
  removeDevice: (deviceId: DeviceId) => void;
  /** Add a connection between pins */
  addConnection: (from: CompositePin, to: CompositePin) => ConnectResult;
  /** Remove a connection between pins */
  removeConnection: (from: CompositePin, to: CompositePin) => void;

  // Config methods
  /** Get config value for a device */
  getConfig: <T = unknown>(deviceId: DeviceId, key: string) => T | undefined;
  /** Set config value for a device */
  setConfig: (deviceId: DeviceId, key: string, value: unknown) => void;
  /** Get pin config for a device */
  getPinConfig: (deviceId: DeviceId, pinName: PinName) => PinConfigOptions | undefined;
  /** Set pin config for a device */
  setPinConfig: (deviceId: DeviceId, pinName: PinName, options: PinConfigOptions) => void;
  /** Set a single pin config option for a device */
  setPinConfigOption: (deviceId: DeviceId, pinName: PinName, option: keyof PinConfigOptions, value: boolean) => void;

  // Input trigger
  /** Trigger an external input change */
  triggerInput: (deviceId: DeviceId, pinName: PinName, value: LogicValue) => void;
  /** Trigger a virtual click on a device (for run-mode interactions) */
  triggerClick: (deviceId: DeviceId, clickId?: string) => void;

  // Validation
  /** Validate the current runtime state */
  validate: () => ValidationResult;

  // Debug
  /** Get queue debug info for visualization */
  getQueueDebugInfo: () => QueueDebugInfo;
}

/**
 * Hook for managing a LogicRuntime instance
 */
export function useLogicRuntime(
  initialData?: SerializedRuntime,
  options?: UseLogicRuntimeOptions
): UseLogicRuntimeReturn {
  const { tickInterval: initialTickInterval = DEFAULT_TICK_INTERVAL, autoStart = false } = options ?? {};

  // Create runtime instance (stable reference)
  const runtimeRef = useRef<LogicRuntime | null>(null);
  if (!runtimeRef.current) {
    runtimeRef.current = initialData ? LogicRuntime.fromSerialized(initialData) : new LogicRuntime();
  }

  // Volatile status lives here, not in React state, so ticks never re-render
  // the component that owns the runtime.
  const [store] = useState(() =>
    createRuntimeStatusStore({
      tickCount: runtimeRef.current?.getTickCount() ?? 0,
      queueSize: runtimeRef.current?.getQueueSize() ?? 0,
      isRunning: autoStart,
      isStepMode: false,
      tickInterval: initialTickInterval,
      actualHz: 0,
      configVersion: 0,
      diagnosticsVersion: runtimeRef.current?.getDiagnosticsVersion() ?? 0,
    })
  );

  // Interval ref for cleanup
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
  // Timeout ref for max speed mode
  const timeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  // Interval that republishes the measured Hz while the loop runs
  const hzIntervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
  // Track tick timestamps for calculating actual Hz (sliding window of last 1 second)
  const tickTimestampsRef = useRef<number[]>([]);
  // Ref to track if we're in max speed mode loop
  const maxSpeedRunningRef = useRef(false);
  // Ref to track step mode synchronously (for immediate checks in start/stop)
  const isStepModeRef = useRef(false);
  /**
   * Mirror of isRunning for the timer logic. Unlike the published status it
   * stays false when start() is called in step mode, so leaving step mode
   * only restarts a loop that was actually running.
   */
  const isRunningRef = useRef(autoStart);
  // Ref to track tick interval synchronously
  const tickIntervalRef = useRef(initialTickInterval);

  // Publish the runtime's counters after anything that may have moved them
  const updateState = useCallback(() => {
    const runtime = runtimeRef.current;
    if (!runtime) return;
    store.set({
      tickCount: runtime.getTickCount(),
      queueSize: runtime.getQueueSize(),
      diagnosticsVersion: runtime.getDiagnosticsVersion(),
    });
  }, [store]);

  const bumpConfigVersion = useCallback(() => {
    store.set({ configVersion: store.getSnapshot().configVersion + 1 });
  }, [store]);

  // Process one tick and record timestamp for Hz calculation
  const processTick = useCallback(() => {
    if (runtimeRef.current) {
      runtimeRef.current.loop();
      updateState();

      // Record timestamp for Hz calculation
      const now = performance.now();
      tickTimestampsRef.current.push(now);
      // Keep only timestamps from last 1 second
      const oneSecondAgo = now - 1000;
      while (tickTimestampsRef.current.length > 0 && tickTimestampsRef.current[0] < oneSecondAgo) {
        tickTimestampsRef.current.shift();
      }
    }
  }, [updateState]);

  // Publish actual Hz from recorded timestamps
  const publishActualHz = useCallback(() => {
    const timestamps = tickTimestampsRef.current;
    if (timestamps.length < 2) {
      store.set({ actualHz: 0 });
      return;
    }
    // Count ticks in the last second
    const oneSecondAgo = performance.now() - 1000;
    store.set({ actualHz: timestamps.filter((t) => t >= oneSecondAgo).length });
  }, [store]);

  // Max speed loop using recursive setTimeout
  const runMaxSpeedLoop = useCallback(() => {
    if (!maxSpeedRunningRef.current) return;

    processTick();

    // Schedule next tick immediately
    if (maxSpeedRunningRef.current) {
      timeoutRef.current = setTimeout(runMaxSpeedLoop, 0);
    }
  }, [processTick]);

  /** Stop whichever timer is live and zero the measured Hz. Safe to call when none is. */
  const clearTimers = useCallback(() => {
    maxSpeedRunningRef.current = false;
    if (timeoutRef.current) {
      clearTimeout(timeoutRef.current);
      timeoutRef.current = null;
    }
    if (intervalRef.current) {
      clearInterval(intervalRef.current);
      intervalRef.current = null;
    }
    if (hzIntervalRef.current) {
      clearInterval(hzIntervalRef.current);
      hzIntervalRef.current = null;
    }
    tickTimestampsRef.current = [];
    store.set({ actualHz: 0 });
  }, [store]);

  /** Start ticking, clearing any existing timer first so none is orphaned. */
  const startTimers = useCallback(
    (interval: number) => {
      clearTimers();
      if (interval === 0) {
        maxSpeedRunningRef.current = true;
        runMaxSpeedLoop();
      } else {
        intervalRef.current = setInterval(processTick, interval);
      }
      hzIntervalRef.current = setInterval(publishActualHz, HZ_UPDATE_INTERVAL);
    },
    [clearTimers, processTick, runMaxSpeedLoop, publishActualHz]
  );

  // Start simulation
  const start = useCallback(() => {
    // Use ref for synchronous check
    if (isStepModeRef.current) {
      // In step mode, just mark as running but don't start interval
      store.set({ isRunning: true });
      return;
    }

    startTimers(tickIntervalRef.current);
    isRunningRef.current = true;
    store.set({ isRunning: true });
  }, [startTimers, store]);

  // Stop simulation
  const stop = useCallback(() => {
    clearTimers();
    isRunningRef.current = false;
    store.set({ isRunning: false });
  }, [clearTimers, store]);

  // Reset runtime
  const reset = useCallback(() => {
    runtimeRef.current?.reset();
    updateState();
  }, [updateState]);

  // Loading and clearing both change the device set rather than just pin
  // values, so they bump configVersion as well as refreshing tick state.
  // updateState alone only moves tickCount/queueSize, which consumers that
  // render devices do not watch.
  const loadRuntime = useCallback(
    (data: SerializedRuntime) => {
      runtimeRef.current?.loadSerialized(data);
      updateState();
      bumpConfigVersion();
    },
    [updateState, bumpConfigVersion]
  );

  const clearRuntime = useCallback(() => {
    runtimeRef.current?.clear();
    updateState();
    bumpConfigVersion();
  }, [updateState, bumpConfigVersion]);

  // Single step: one propagation level. The runtime completes the tick
  // (clocks, tick counter) only once the level drained the ready queue.
  const step = useCallback(() => {
    if (runtimeRef.current) {
      runtimeRef.current.loop({ maxPasses: 1 });
      updateState();
    }
  }, [updateState]);

  // Set tick interval
  const setTickInterval = useCallback(
    (interval: number) => {
      tickIntervalRef.current = interval; // Update ref synchronously
      store.set({ tickInterval: interval });
      if (isRunningRef.current && !isStepModeRef.current) {
        startTimers(interval);
      }
    },
    [startTimers, store]
  );

  // Set step mode
  const setStepModeCallback = useCallback(
    (enabled: boolean) => {
      isStepModeRef.current = enabled; // Update ref synchronously
      store.set({ isStepMode: enabled });
      if (enabled) {
        clearTimers();
      } else if (isRunningRef.current) {
        // isRunningRef, not the published status: callers invoke this right
        // after stop(), and the ref is what stop() cleared, so Run -> Edit
        // never restarts the loop that stop() had just cleared.
        startTimers(tickIntervalRef.current);
      }
    },
    [clearTimers, startTimers, store]
  );

  // Device management
  const addDevice = useCallback(
    (type: string): DeviceId => {
      const deviceId = runtimeRef.current!.addDevice(type);
      updateState();
      return deviceId;
    },
    [updateState]
  );

  const removeDevice = useCallback(
    (deviceId: DeviceId) => {
      runtimeRef.current?.removeDevice(deviceId);
      updateState();
    },
    [updateState]
  );

  const addConnection = useCallback(
    (from: CompositePin, to: CompositePin): ConnectResult => {
      const result = runtimeRef.current?.addConnection(from, to) ?? {
        ok: false,
        reason: "unavailable",
        message: "The runtime is not initialised",
      };
      updateState();
      return result;
    },
    [updateState]
  );

  const removeConnection = useCallback(
    (from: CompositePin, to: CompositePin) => {
      runtimeRef.current?.removeConnection(from, to);
      updateState();
    },
    [updateState]
  );

  // Config methods
  const getConfig = useCallback(<T = unknown>(deviceId: DeviceId, key: string): T | undefined => {
    return runtimeRef.current?.getConfig<T>(deviceId, key);
  }, []);

  const setConfig = useCallback(
    (deviceId: DeviceId, key: string, value: unknown) => {
      runtimeRef.current?.setConfig(deviceId, key, value);
      updateState();
      bumpConfigVersion();
    },
    [updateState, bumpConfigVersion]
  );

  const getPinConfig = useCallback((deviceId: DeviceId, pinName: PinName) => {
    return runtimeRef.current?.getPinConfig(deviceId, pinName);
  }, []);

  const setPinConfig = useCallback(
    (deviceId: DeviceId, pinName: PinName, options: PinConfigOptions) => {
      runtimeRef.current?.setPinConfig(deviceId, pinName, options);
      updateState();
      bumpConfigVersion();
    },
    [updateState, bumpConfigVersion]
  );

  const setPinConfigOption = useCallback(
    (deviceId: DeviceId, pinName: PinName, option: keyof PinConfigOptions, value: boolean) => {
      runtimeRef.current?.setPinConfigOption(deviceId, pinName, option, value);
      // This is the edit of one option, from the panel or an agent's call:
      // the device is run again under it. (A copy's options are written
      // whole, through setPinConfig, before the copy has run at all.)
      runtimeRef.current?.refreshDevice(deviceId);
      updateState();
      bumpConfigVersion();
    },
    [updateState, bumpConfigVersion]
  );

  // Trigger input
  const triggerInput = useCallback(
    (deviceId: DeviceId, pinName: PinName, value: LogicValue) => {
      runtimeRef.current?.triggerInput(deviceId, pinName, value);
      updateState();
    },
    [updateState]
  );

  // Trigger click (for run-mode device interactions)
  const triggerClick = useCallback(
    (deviceId: DeviceId, clickId?: string) => {
      runtimeRef.current?.triggerClick(deviceId, clickId);
      updateState();
    },
    [updateState]
  );

  // Validation
  const validate = useCallback((): ValidationResult => {
    return (
      runtimeRef.current?.validate() ?? {
        valid: true,
        errors: [],
        warnings: [],
      }
    );
  }, []);

  // Debug
  const getQueueDebugInfo = useCallback((): QueueDebugInfo => {
    return (
      runtimeRef.current?.getQueueDebugInfo() ?? {
        items: [],
        currentTickItems: [],
        pendingItems: [],
      }
    );
  }, []);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      clearTimers();
    };
  }, [clearTimers]);

  // Auto-start if configured
  useEffect(() => {
    if (autoStart && !isStepModeRef.current) {
      start();
    }
    // Only run on mount
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Every dependency is stable, so this object is built once per runtime.
  return useMemo(
    () => ({
      runtime: runtimeRef.current!,
      status: store,
      loadRuntime,
      clearRuntime,
      start,
      stop,
      reset,
      step,
      setTickInterval,
      setStepMode: setStepModeCallback,
      addDevice,
      removeDevice,
      addConnection,
      removeConnection,
      getConfig,
      setConfig,
      getPinConfig,
      setPinConfig,
      setPinConfigOption,
      triggerInput,
      triggerClick,
      validate,
      getQueueDebugInfo,
    }),
    [
      store,
      loadRuntime,
      clearRuntime,
      start,
      stop,
      reset,
      step,
      setTickInterval,
      setStepModeCallback,
      addDevice,
      removeDevice,
      addConnection,
      removeConnection,
      getConfig,
      setConfig,
      getPinConfig,
      setPinConfig,
      setPinConfigOption,
      triggerInput,
      triggerClick,
      validate,
      getQueueDebugInfo,
    ]
  );
}
