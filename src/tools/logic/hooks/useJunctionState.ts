"use client";

/**
 * useJunctionState
 *
 * Owns the junctions - the points where three or more wires meet - and the
 * runtime connections that fan out through them: creating and deleting
 * junctions (merging the two wires of a deleted one), attaching wires,
 * rebuilding the pin-to-pin connections behind a junction, and the batched
 * "rebuild or clean up" operations that wire edits queue for the next tick;
 * also splitting a wire to put a junction on it (createJunctionOnWire).
 * Needs the wire map and its setter, the runtime API, the wire id generator,
 * the schematic version bump and the notice sink.
 */

import { useState, useCallback, useMemo, useRef, useEffect, type Dispatch, type SetStateAction } from "react";
import type { CompositePin, EditorNotice, Junction, JunctionId, Point, WireId, WireSegment } from "@/tools/logic/lib/types";
import type { UseLogicRuntimeReturn } from "@/tools/logic/hooks/useLogicRuntime";
import type { PendingJunctionOp } from "@/tools/logic/lib/junction-utils";
import { findNearestPointOnWire, generateJunctionId, mergeWiresAtJunction, snapPointToGrid, splitWireAtPointForJunction, PIN_HIT_RADIUS } from "@/tools/logic/lib/wire-utils";
import { connectionFailureNotice } from "@/tools/logic/lib/notices";

export interface UseJunctionStateReturn {
  junctions: Map<JunctionId, Junction>;
  nextJunctionId: number;
  addJunction: (position: Point, initialWireIds?: WireId[]) => JunctionId;
  removeJunction: (junctionId: JunctionId) => void;
  /**
   * Take a junction away. Two wires that met at it are joined into one when
   * `mergeWires` is not false; otherwise each wire is left where it is drawn
   * with that end loose. `alsoRemoved` names wires that the same action is
   * deleting: they do not count as meeting here any more.
   */
  deleteJunction: (junctionId: JunctionId, mergeWires?: boolean, alsoRemoved?: ReadonlySet<WireId>) => void;
  addWireToJunction: (junctionId: JunctionId, wireId: WireId) => void;
  removeWireFromJunction: (junctionId: JunctionId, wireId: WireId) => void;
  createJunctionOnWire: (clickPoint: Point, targetWireId: WireId) => { junctionId: JunctionId; position: Point } | null;
  getJunctionAtPoint: (point: Point) => Junction | null;
  rebuildConnectionsForJunction: (junctionId: JunctionId) => void;
  /** Whether junction rebuilds are still queued for the next tick, so the runtime's connections are not final yet. */
  junctionOpsPending: () => boolean;
}

export interface UseJunctionStateDeps {
  wires: Map<WireId, WireSegment>;
  setWires: Dispatch<SetStateAction<Map<WireId, WireSegment>>>;
  runtime: UseLogicRuntimeReturn;
  generateNextWireId: () => WireId;
  incrementSchematicVersion: () => void;
  showNotice: (notice: EditorNotice) => void;
}

export function useJunctionState({ wires, setWires, runtime, generateNextWireId, incrementSchematicVersion, showNotice }: UseJunctionStateDeps): {
  junctionState: UseJunctionStateReturn;
  /** Queue a rebuild or clean-up for a junction; queued operations run together on the next tick. */
  schedulePendingJunctionOp: (junctionId: JunctionId, operation: PendingJunctionOp) => void;
  /** Replace every junction and the id counter (open, new). */
  replaceJunctions: (junctions: Map<JunctionId, Junction>, nextId: number) => void;
} {
  // Junctions state (wire connection points)
  const [junctions, setJunctions] = useState<Map<JunctionId, Junction>>(() => new Map());
  const [nextJunctionId, setNextJunctionId] = useState(0);

  // Ref for pending junction rebuilds (avoids stale closure issues with setTimeout)
  // Stores junction IDs and whether they need cleanup (<=1 wire) or rebuild (>1 wire)
  const pendingJunctionOpsRef = useRef<Map<JunctionId, PendingJunctionOp>>(new Map());
  // The one timer that drains the map; cancelled on unmount
  const pendingJunctionTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Junction management
  const addJunction = useCallback(
    (position: Point, initialWireIds: WireId[] = []): JunctionId => {
      const id = generateJunctionId(nextJunctionId);
      const junction: Junction = {
        id,
        position: snapPointToGrid(position),
        wireIds: initialWireIds,
      };
      setJunctions((prev) => {
        const next = new Map(prev);
        next.set(id, junction);
        return next;
      });
      setNextJunctionId((prev) => prev + 1);
      return id;
    },
    [nextJunctionId]
  );

  const removeJunction = useCallback((junctionId: JunctionId) => {
    setJunctions((prev) => {
      const next = new Map(prev);
      next.delete(junctionId);
      return next;
    });
  }, []);

  const addWireToJunction = useCallback((junctionId: JunctionId, wireId: WireId) => {
    setJunctions((prev) => {
      const junction = prev.get(junctionId);
      if (!junction) return prev;
      if (junction.wireIds.includes(wireId)) return prev;
      const next = new Map(prev);
      next.set(junctionId, {
        ...junction,
        wireIds: [...junction.wireIds, wireId],
      });
      return next;
    });
  }, []);

  const removeWireFromJunction = useCallback((junctionId: JunctionId, wireId: WireId) => {
    setJunctions((prev) => {
      const junction = prev.get(junctionId);
      if (!junction) return prev;
      const next = new Map(prev);
      next.set(junctionId, {
        ...junction,
        wireIds: junction.wireIds.filter((id) => id !== wireId),
      });
      return next;
    });
  }, []);

  const setJunctionWires = useCallback((junctionId: JunctionId, wireIds: WireId[]) => {
    setJunctions((prev) => {
      const junction = prev.get(junctionId);
      if (!junction) return prev;
      const next = new Map(prev);
      next.set(junctionId, { ...junction, wireIds });
      return next;
    });
  }, []);

  const replaceJunctions = useCallback((next: Map<JunctionId, Junction>, nextId: number) => {
    setJunctions(next);
    setNextJunctionId(nextId);
  }, []);

  // Clean up an orphan junction (0-1 wires connected)
  // If 0 wires: remove junction completely
  // If 1 wire: remove junction and clear the wire's junction reference
  // Note: For 2-wire junctions that should be merged, use deleteJunction() explicitly
  const cleanupOrphanJunction = useCallback(
    (junctionId: JunctionId) => {
      const junction = junctions.get(junctionId);
      if (!junction) return;

      if (junction.wireIds.length === 0) {
        // No wires - just remove the junction
        removeJunction(junctionId);
      } else if (junction.wireIds.length === 1) {
        // One wire remaining - clear its junction reference and remove junction
        const wireId = junction.wireIds[0];
        const wire = wires.get(wireId);
        if (wire) {
          setWires((prev) => {
            const next = new Map(prev);
            const updatedWire = { ...wire };
            if (updatedWire.fromJunction === junctionId) {
              delete updatedWire.fromJunction;
            }
            if (updatedWire.toJunction === junctionId) {
              delete updatedWire.toJunction;
            }
            next.set(wireId, updatedWire);
            return next;
          });
        }
        removeJunction(junctionId);
      }
    },
    [junctions, wires, setWires, removeJunction]
  );

  // Delete a junction with option to merge connected wires
  // If mergeWires is true and exactly 2 wires are connected, they will be merged into one
  // If mergeWires is false or more/fewer than 2 wires, wires will be left floating
  const deleteJunction = useCallback(
    (junctionId: JunctionId, mergeWires: boolean = true, alsoRemoved?: ReadonlySet<WireId>) => {
      const junction = junctions.get(junctionId);
      if (!junction) return;
      const remaining = junction.wireIds.filter((wireId) => !alsoRemoved?.has(wireId));

      // First, remove all LogicRuntime connections that go through this junction
      // Collect all pins connected through this junction
      const connectedPins: CompositePin[] = [];
      for (const wireId of junction.wireIds) {
        const wire = wires.get(wireId);
        if (!wire) continue;
        if (wire.fromJunction === junctionId && wire.toPin) {
          connectedPins.push(wire.toPin);
        }
        if (wire.toJunction === junctionId && wire.fromPin) {
          connectedPins.push(wire.fromPin);
        }
      }

      // Remove all connections between junction pins
      for (let i = 0; i < connectedPins.length; i++) {
        for (let j = i + 1; j < connectedPins.length; j++) {
          runtime.removeConnection(connectedPins[i], connectedPins[j]);
          runtime.removeConnection(connectedPins[j], connectedPins[i]);
        }
      }

      // Handle wire merging or floating
      if (mergeWires && remaining.length === 2) {
        // Exactly 2 wires - merge them into one
        const [wireId1, wireId2] = remaining;
        const wire1 = wires.get(wireId1);
        const wire2 = wires.get(wireId2);

        if (wire1 && wire2) {
          const newWireId = generateNextWireId();
          const mergedWire = mergeWiresAtJunction(wire1, wire2, junctionId, newWireId);

          if (mergedWire) {
            // Remove old wires and add merged wire
            setWires((prev) => {
              const next = new Map(prev);
              next.delete(wireId1);
              next.delete(wireId2);
              next.set(newWireId, mergedWire);
              return next;
            });

            // Re-establish runtime connection if merged wire has both pins
            if (mergedWire.fromPin && mergedWire.toPin) {
              const connected = runtime.addConnection(mergedWire.fromPin, mergedWire.toPin);
              const failure = connectionFailureNotice(connected);
              if (failure) showNotice(failure);
            }
          } else {
            // Merge failed - fall back to leaving wires floating
            setWires((prev) => {
              const next = new Map(prev);
              for (const wireId of junction.wireIds) {
                const wire = prev.get(wireId);
                if (wire) {
                  const updatedWire = { ...wire };
                  if (updatedWire.fromJunction === junctionId) {
                    delete updatedWire.fromJunction;
                  }
                  if (updatedWire.toJunction === junctionId) {
                    delete updatedWire.toJunction;
                  }
                  next.set(wireId, updatedWire);
                }
              }
              return next;
            });
          }
        }
      } else {
        // Not merging - clear junction references from all wires
        setWires((prev) => {
          const next = new Map(prev);
          for (const wireId of junction.wireIds) {
            const wire = prev.get(wireId);
            if (wire) {
              const updatedWire = { ...wire };
              if (updatedWire.fromJunction === junctionId) {
                delete updatedWire.fromJunction;
              }
              if (updatedWire.toJunction === junctionId) {
                delete updatedWire.toJunction;
              }
              next.set(wireId, updatedWire);
            }
          }
          return next;
        });
      }

      // Remove the junction
      removeJunction(junctionId);
      incrementSchematicVersion();
    },
    [junctions, wires, setWires, runtime, generateNextWireId, removeJunction, incrementSchematicVersion, showNotice]
  );

  // Find a junction at a given point
  const getJunctionAtPoint = useCallback(
    (point: Point): Junction | null => {
      const snapped = snapPointToGrid(point);
      for (const junction of junctions.values()) {
        const dx = Math.abs(junction.position.x - snapped.x);
        const dy = Math.abs(junction.position.y - snapped.y);
        if (dx <= PIN_HIT_RADIUS && dy <= PIN_HIT_RADIUS) {
          return junction;
        }
      }
      return null;
    },
    [junctions]
  );

  // Rebuild LogicRuntime connections for all wires meeting at a junction
  // This creates fan-out: one output pin connects to all input pins through the junction
  const rebuildConnectionsForJunction = useCallback(
    (junctionId: JunctionId) => {
      const junction = junctions.get(junctionId);
      if (!junction) return;

      // Collect all pins connected through this junction
      const connectedPins: CompositePin[] = [];

      for (const wireId of junction.wireIds) {
        const wire = wires.get(wireId);
        if (!wire) continue;

        // Check which end of the wire is connected to this junction
        if (wire.fromJunction === junctionId && wire.toPin) {
          connectedPins.push(wire.toPin);
        }
        if (wire.toJunction === junctionId && wire.fromPin) {
          connectedPins.push(wire.fromPin);
        }
      }

      // Classify pins as inputs, outputs, or bidirectional based on device definitions
      const outputPins: CompositePin[] = [];
      const inputPins: CompositePin[] = [];
      const bidirectionalPins: CompositePin[] = [];

      for (const pin of connectedPins) {
        const layout = runtime.runtime.getDeviceLayout(pin.deviceId);
        if (!layout) continue;

        const pinDef = layout.pins[pin.pinName];
        if (!pinDef) continue;

        if (pinDef.direction === "output") {
          outputPins.push(pin);
        } else if (pinDef.direction === "input") {
          inputPins.push(pin);
        } else if (pinDef.direction === "bidirectional") {
          bidirectionalPins.push(pin);
        }
      }

      // The runtime refuses a pair whose bus widths differ; the first refusal is reported once.
      let refused: EditorNotice | null = null;
      const connect = (from: CompositePin, to: CompositePin) => {
        const failure = connectionFailureNotice(runtime.addConnection(from, to));
        if (failure && !refused) refused = failure;
      };

      // Create connections: each output -> each input (fan-out)
      for (const outputPin of outputPins) {
        for (const inputPin of inputPins) {
          connect(outputPin, inputPin);
        }
      }

      // Handle bidirectional pins:
      // - Connect outputs to bidirectional pins
      // - Connect bidirectional pins to inputs
      // - Connect bidirectional pins to each other
      for (const biPin of bidirectionalPins) {
        // Bidirectional pins can receive from outputs
        for (const outputPin of outputPins) {
          connect(outputPin, biPin);
        }
        // Bidirectional pins can drive inputs
        for (const inputPin of inputPins) {
          connect(biPin, inputPin);
        }
        // Bidirectional pins can communicate with each other
        for (const otherBiPin of bidirectionalPins) {
          if (biPin !== otherBiPin) {
            connect(biPin, otherBiPin);
          }
        }
      }

      if (refused) showNotice(refused);
      incrementSchematicVersion();
    },
    [junctions, wires, runtime, incrementSchematicVersion, showNotice]
  );

  // Process pending junction operations - use ref to get latest functions
  // to avoid stale closure issues
  const cleanupOrphanJunctionRef = useRef(cleanupOrphanJunction);
  const rebuildConnectionsForJunctionRef = useRef(rebuildConnectionsForJunction);
  useEffect(() => {
    cleanupOrphanJunctionRef.current = cleanupOrphanJunction;
  }, [cleanupOrphanJunction]);
  useEffect(() => {
    rebuildConnectionsForJunctionRef.current = rebuildConnectionsForJunction;
  }, [rebuildConnectionsForJunction]);

  // Helper to schedule a pending junction operation and trigger processing
  // This queues the operation and schedules processing on the next tick
  const schedulePendingJunctionOp = useCallback((junctionId: JunctionId, operation: PendingJunctionOp) => {
    pendingJunctionOpsRef.current.set(junctionId, operation);

    // Schedule processing on next tick to batch multiple operations; one
    // timer drains everything queued before it fires
    if (pendingJunctionTimerRef.current !== null) return;
    pendingJunctionTimerRef.current = setTimeout(() => {
      pendingJunctionTimerRef.current = null;
      const ops = Array.from(pendingJunctionOpsRef.current.entries());
      pendingJunctionOpsRef.current.clear();

      for (const [jId, op] of ops) {
        if (op === "cleanup") {
          cleanupOrphanJunctionRef.current(jId);
        } else {
          rebuildConnectionsForJunctionRef.current(jId);
        }
      }
    }, 0);
  }, []);

  // A drain that fires after unmount would call state setters on a dead hook
  useEffect(() => {
    const pendingOps = pendingJunctionOpsRef.current;
    return () => {
      if (pendingJunctionTimerRef.current !== null) {
        clearTimeout(pendingJunctionTimerRef.current);
        pendingJunctionTimerRef.current = null;
      }
      pendingOps.clear();
    };
  }, []);

  // Create a junction on an existing wire (for T-connections)
  // Returns both the junction ID and position so callers don't need to look up from state
  const createJunctionOnWire = useCallback(
    (clickPoint: Point, targetWireId: WireId): { junctionId: JunctionId; position: Point } | null => {
      const targetWire = wires.get(targetWireId);
      if (!targetWire) return null;

      // Find the nearest point on the wire to the click
      const nearest = findNearestPointOnWire(clickPoint, targetWire);
      if (!nearest || nearest.distance > PIN_HIT_RADIUS) return null;

      const junctionPoint = nearest.point;

      // Create the junction
      const junctionId = addJunction(junctionPoint, []);

      // Split the target wire at the junction point
      const newId1 = generateNextWireId();
      const newId2 = generateNextWireId();
      const splitResult = splitWireAtPointForJunction(
        targetWire,
        junctionPoint,
        junctionId,
        newId1,
        newId2
      );

      if (splitResult === null) {
        // Point was not on the wire - remove the junction we created
        removeJunction(junctionId);
        return null;
      }

      if (splitResult.type === "split") {
        const [firstHalf, secondHalf] = splitResult.wires;

        // Remove the original wire
        setWires((prev) => {
          const next = new Map(prev);
          next.delete(targetWireId);
          next.set(newId1, firstHalf);
          next.set(newId2, secondHalf);
          return next;
        });

        // Update junction with the two new wire IDs
        setJunctionWires(junctionId, [newId1, newId2]);

        // Remove old runtime connection if it existed
        if (targetWire.fromPin && targetWire.toPin) {
          runtime.removeConnection(targetWire.fromPin, targetWire.toPin);
        }

        // Schedule rebuild connections for the new junction
        schedulePendingJunctionOp(junctionId, "rebuild");
      } else if (splitResult.type === "vertex") {
        // Point was at an existing vertex - update the wire to reference the junction
        const { isWireStart, isWireEnd, vertexIndex } = splitResult;

        if (isWireStart) {
          // Junction at wire start - set fromJunction
          // Only if there's no existing fromPin or fromJunction
          if (targetWire.fromPin || targetWire.fromJunction) {
            // Already connected at this end - remove the new junction
            removeJunction(junctionId);
            return null;
          }

          setWires((prev) => {
            const next = new Map(prev);
            next.set(targetWireId, { ...targetWire, fromJunction: junctionId });
            return next;
          });

          // Update the junction with this wire
          setJunctionWires(junctionId, [targetWireId]);

          // Schedule rebuild connections for the junction
          schedulePendingJunctionOp(junctionId, "rebuild");
        } else if (isWireEnd) {
          // Junction at wire end - set toJunction
          // Only if there's no existing toPin or toJunction
          if (targetWire.toPin || targetWire.toJunction) {
            // Already connected at this end - remove the new junction
            removeJunction(junctionId);
            return null;
          }

          setWires((prev) => {
            const next = new Map(prev);
            next.set(targetWireId, { ...targetWire, toJunction: junctionId });
            return next;
          });

          // Update the junction with this wire
          setJunctionWires(junctionId, [targetWireId]);

          // Schedule rebuild connections for the junction
          schedulePendingJunctionOp(junctionId, "rebuild");
        } else {
          // Vertex is at a bend point (middle of wire) - split the wire at this vertex
          const vertexPoint = targetWire.points[vertexIndex];

          // Build first half: from original start to the vertex
          const firstHalfPoints = targetWire.points.slice(0, vertexIndex + 1);
          const firstHalf: WireSegment = {
            id: newId1,
            points: firstHalfPoints,
            fromPin: targetWire.fromPin,
            fromJunction: targetWire.fromJunction,
            toJunction: junctionId,
          };

          // Build second half: from the vertex to original end
          const secondHalfPoints = targetWire.points.slice(vertexIndex);
          const secondHalf: WireSegment = {
            id: newId2,
            points: secondHalfPoints,
            fromJunction: junctionId,
            toPin: targetWire.toPin,
            toJunction: targetWire.toJunction,
          };

          // Remove the original wire and add the two new wires
          setWires((prev) => {
            const next = new Map(prev);
            next.delete(targetWireId);
            next.set(newId1, firstHalf);
            next.set(newId2, secondHalf);
            return next;
          });

          // Update junction with the two new wire IDs
          setJunctionWires(junctionId, [newId1, newId2]);

          // Remove old runtime connection if it existed
          if (targetWire.fromPin && targetWire.toPin) {
            runtime.removeConnection(targetWire.fromPin, targetWire.toPin);
          }

          // Schedule rebuild connections for the new junction
          schedulePendingJunctionOp(junctionId, "rebuild");
        }
      }

      return { junctionId, position: junctionPoint };
    },
    [wires, setWires, generateNextWireId, addJunction, removeJunction, runtime, schedulePendingJunctionOp, setJunctionWires]
  );

  const junctionOpsPending = useCallback(() => pendingJunctionOpsRef.current.size > 0, []);

  const junctionState = useMemo<UseJunctionStateReturn>(
    () => ({
      junctions,
      nextJunctionId,
      addJunction,
      removeJunction,
      deleteJunction,
      addWireToJunction,
      removeWireFromJunction,
      createJunctionOnWire,
      getJunctionAtPoint,
      rebuildConnectionsForJunction,
      junctionOpsPending,
    }),
    [junctions, nextJunctionId, addJunction, removeJunction, deleteJunction, addWireToJunction, removeWireFromJunction, createJunctionOnWire, getJunctionAtPoint, rebuildConnectionsForJunction, junctionOpsPending]
  );

  return { junctionState, schedulePendingJunctionOp, replaceJunctions };
}
