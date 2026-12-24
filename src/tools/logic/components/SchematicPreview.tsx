"use client";

/**
 * SchematicPreview Component
 *
 * Lightweight, view-only schematic renderer for previews and embeds.
 * Features:
 * - Static display only (no editing, no selection, no panning or zooming)
 * - Auto-fit to content on load
 * - Minimal overhead - no context providers, toolbars, or panels
 *
 * Use this for:
 * - Device catalog previews
 * - Documentation embeds
 * - Thumbnails
 */

import { memo, useRef, useMemo, useState, useEffect } from "react";
import { fitBoundsToRect } from "@/core/lib/zoomPan/zoomPanMath";
import type { Point, SchematicData, DeviceId } from "@/tools/logic/lib/types";
import { LogicRuntime } from "@/tools/logic/lib/LogicRuntime";
import { generateWirePath, WIRE_STROKE_WIDTH, createOrthogonalPath, getPinAbsolutePosition } from "@/tools/logic/lib/wire-utils";
import { getDeviceBounds } from "@/tools/logic/lib/transform-utils";
import { getDeviceDefinition } from "@/tools/logic/lib/devices/index";
import type { DeviceComponentProps } from "@/tools/logic/lib/devices/device-definition";
import { getSignalValueColor } from "@/tools/logic/lib/utils";

/** A fitted preview is drawn at up to twice life size, and as small as its box asks. */
const FIT_LIMITS = { minScale: 0, maxScale: 2 };

export interface SchematicPreviewProps {
  /** Schematic data to display */
  schematicData: SchematicData;
  /** Width of the preview container */
  width?: number;
  /** Height of the preview container */
  height?: number;
  /** Whether to auto-fit content on load (default: true) */
  autoFit?: boolean;
  /** Padding around content when auto-fitting (default: 20) */
  fitPadding?: number;
  /** Background color (default: var(--retro-dark)) */
  backgroundColor?: string;
  /** Grid size for dots (0 to disable grid, default: 10) */
  gridSize?: number;
}

/**
 * SchematicPreview component
 */
function SchematicPreviewComponent({
  schematicData,
  width = 400,
  height = 300,
  autoFit = true,
  fitPadding = 20,
  backgroundColor = "var(--retro-dark)",
  gridSize = 10,
}: SchematicPreviewProps) {
  const containerRef = useRef<HTMLDivElement>(null);

  // Create runtime from schematic data
  const runtime = useMemo(() => {
    const rt = LogicRuntime.fromSerialized(schematicData.runtime);
    // Run a few ticks to stabilize signal values (even if not running simulation)
    for (let i = 0; i < 10; i++) {
      rt.loop();
    }
    return rt;
  }, [schematicData.runtime]);

  // Device positions
  const positions = useMemo(
    () => new Map(schematicData.positions),
    [schematicData.positions]
  );

  // Generate wire paths from connections
  const wirePaths = useMemo(() => {
    const paths: Array<{ points: Point[]; color: string }> = [];

    for (const conn of runtime.getConnections()) {
      const fromDevice = runtime.getDevice(conn.from.deviceId as DeviceId);
      const fromLayout = runtime.getDeviceLayout(conn.from.deviceId as DeviceId);
      const toLayout = runtime.getDeviceLayout(conn.to.deviceId as DeviceId);
      const fromPos = positions.get(conn.from.deviceId as DeviceId);
      const toPos = positions.get(conn.to.deviceId as DeviceId);

      if (!fromDevice || !fromLayout || !toLayout || !fromPos || !toPos) continue;

      const fromPinPos = getPinAbsolutePosition(fromPos, fromLayout.pins, conn.from.pinName);
      const toPinPos = getPinAbsolutePosition(toPos, toLayout.pins, conn.to.pinName);

      if (!fromPinPos || !toPinPos) continue;

      // Get signal value from the output pin
      const signalValue = fromDevice.context.output.get(conn.from.pinName);
      const color = getSignalValueColor(signalValue ?? null);

      paths.push({
        points: createOrthogonalPath(fromPinPos, toPinPos),
        color,
      });
    }

    return paths;
  }, [runtime, positions]);

  // Where the fit puts the content
  const [scale, setScale] = useState(1);
  const [translate, setTranslate] = useState({ x: 0, y: 0 });

  // Calculate content bounds (including pin extensions, using same logic as selection highlight)
  const contentBounds = useMemo(() => {
    let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;

    for (const [deviceId, position] of positions.entries()) {
      const layout = runtime.getDeviceLayout(deviceId);
      if (!layout) continue;

      const bounds = getDeviceBounds(position, layout, position.transform);

      minX = Math.min(minX, bounds.minX);
      minY = Math.min(minY, bounds.minY);
      maxX = Math.max(maxX, bounds.maxX);
      maxY = Math.max(maxY, bounds.maxY);
    }

    if (minX === Infinity) {
      return { minX: 0, minY: 0, maxX: 100, maxY: 100 };
    }

    return { minX, minY, maxX, maxY };
  }, [positions, runtime]);

  // Auto-fit using ResizeObserver to handle container sizing
  useEffect(() => {
    if (!autoFit) return;

    const container = containerRef.current;
    if (!container) return;

    const fitContent = () => {
      const viewport = { width: container.clientWidth, height: container.clientHeight };
      if (viewport.width <= 0 || viewport.height <= 0) return;

      const fit = fitBoundsToRect(contentBounds, viewport, FIT_LIMITS, fitPadding);
      if (!fit) return;

      setScale(fit.scale);
      setTranslate({ x: fit.translateX, y: fit.translateY });
    };

    // Use ResizeObserver to detect when container is properly sized
    const resizeObserver = new ResizeObserver(() => {
      fitContent();
    });

    resizeObserver.observe(container);

    // Also run immediately in case container is already sized
    fitContent();

    return () => resizeObserver.disconnect();
  }, [autoFit, contentBounds, fitPadding]);

  // Render devices
  const renderedDevices = useMemo(() => {
    const devices: React.ReactElement[] = [];

    for (const deviceId of runtime.getAllDevices()) {
      const device = runtime.getDevice(deviceId);
      if (!device) continue;

      const position = positions.get(deviceId);
      if (!position) continue;

      const definition = getDeviceDefinition(device.type);
      if (!definition) continue;

      const Component = definition.Component as React.ComponentType<DeviceComponentProps>;

      devices.push(
        <g key={deviceId} style={{ pointerEvents: "none" }}>
          <Component
            x={position.x}
            y={position.y}
            mode="run"
            deviceId={deviceId}
            context={device.context}
            onConfigChange={() => {}}
            onClick={() => {}}
          />
        </g>
      );
    }

    return devices;
  }, [runtime, positions]);

  // Grid pattern
  const gridPattern = useMemo(() => {
    if (gridSize <= 0) return null;
    return (
      <defs>
        <pattern
          id="preview-grid"
          width={gridSize}
          height={gridSize}
          patternUnits="userSpaceOnUse"
        >
          <circle cx={gridSize / 2} cy={gridSize / 2} r={0.5} fill="var(--border-default)" />
        </pattern>
      </defs>
    );
  }, [gridSize]);

  const transform = `translate(${translate.x}, ${translate.y}) scale(${scale})`;

  return (
    <div
      ref={containerRef}
      style={{
        width: "100%",
        height: "100%",
        overflow: "hidden",
        backgroundColor,
        cursor: "default",
        borderRadius: 4,
      }}
    >
      <svg width="100%" height="100%" style={{ display: "block" }}>
        {gridPattern}

        <g transform={transform}>
          {/* Grid background */}
          {gridSize > 0 && (
            <rect
              x={-10000}
              y={-10000}
              width={20000}
              height={20000}
              fill="url(#preview-grid)"
              style={{ pointerEvents: "none" }}
            />
          )}

          {/* Wires */}
          {wirePaths.map((wire, index) => (
            <path
              key={index}
              d={generateWirePath(wire.points)}
              fill="none"
              stroke={wire.color}
              strokeWidth={WIRE_STROKE_WIDTH}
              strokeLinecap="round"
              strokeLinejoin="round"
              style={{ pointerEvents: "none" }}
            />
          ))}

          {/* Devices */}
          {renderedDevices}
        </g>
      </svg>
    </div>
  );
}

export const SchematicPreview = memo(SchematicPreviewComponent);
SchematicPreview.displayName = "SchematicPreview";
