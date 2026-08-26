"use client";

/**
 * Device showcase page - full-page showcase for device schematics
 *
 * Uses a dropdown selector to pick a device, then displays its showcase
 * schematic using the full available space.
 */

import { useState, useMemo, useEffect } from "react";
import { SingleSelectDropdown } from "@/core/components/SingleSelectDropdown";
import { ShowcaseSchematicViewer } from "@/tools/logic/components/ShowcaseSchematicViewer";
import { getShowcaseSchematicsByCategory, type ShowcaseSchematic } from "@/tools/logic/lib/devices";
import { CATALOG_SLUGS } from "@/resources/catalog/lib/data/slugs";
import type { DeviceCategory } from "@/tools/logic/lib/types";

/** Display names for device categories */
const CATEGORY_DISPLAY_NAMES: Record<DeviceCategory, string> = {
  buffers: "Buffers",
  gates: "Logic Gates",
  sources: "Power Sources",
  generators: "Signal Generators",
  indicators: "Indicators",
  "flip-flops": "Flip-Flops & Latches",
  mux: "Multiplexers",
  passive: "Passive Components",
  switches: "Switches",
  sheet: "Sheet I/O",
  bus: "Bus",
  counters: "Counters",
  registers: "Registers",
  arithmetic: "Arithmetic",
  encoders: "Encoders/Decoders",
  memory: "Memory",
  timing: "Timing",
  displays: "Displays",
  inputs: "Inputs",
  debug: "Debug",
  "74xx": "74xx Series",
  "74xx-gates": "74xx Gates",
  "74xx-buffers": "74xx Buffers & Drivers",
  "74xx-flip-flops": "74xx Flip-Flops",
  "74xx-latches": "74xx Latches",
  "74xx-counters": "74xx Counters",
  "74xx-registers": "74xx Registers",
  "74xx-mux": "74xx Multiplexers",
  "74xx-encoders": "74xx Encoders/Decoders",
  "74xx-arithmetic": "74xx Arithmetic",
  "74xx-memory": "74xx Memory",
  "74xx-special": "74xx Special Functions",
};

/** Preferred order of categories in the dropdown */
const CATEGORY_ORDER: DeviceCategory[] = [
  "gates",
  "buffers",
  "sources",
  "generators",
  "indicators",
  "flip-flops",
  "mux",
  "passive",
  "switches",
  "sheet",
  "bus",
  "counters",
  "registers",
  "arithmetic",
  "encoders",
  "memory",
  "timing",
  "displays",
  "inputs",
  "debug",
  "74xx",
  "74xx-gates",
  "74xx-buffers",
  "74xx-flip-flops",
  "74xx-latches",
  "74xx-counters",
  "74xx-registers",
  "74xx-mux",
  "74xx-encoders",
  "74xx-arithmetic",
  "74xx-memory",
  "74xx-special",
];

type DeviceOption = {
  deviceType: string;
  displayName: string;
  category: DeviceCategory;
  showcase: ShowcaseSchematic;
};

/** The device catalogue: every device with a runnable showcase schematic. */
export function Page() {
  const showcasesByCategory = useMemo(() => getShowcaseSchematicsByCategory(), []);

  // Build flat list of device options grouped by category
  const deviceOptions = useMemo(() => {
    const options: DeviceOption[] = [];

    for (const category of CATEGORY_ORDER) {
      const showcases = showcasesByCategory.get(category);
      if (!showcases || showcases.length === 0) continue;

      for (const { deviceType, definition, showcase } of showcases) {
        options.push({
          deviceType,
          displayName: definition.displayName,
          category,
          showcase,
        });
      }
    }

    return options;
  }, [showcasesByCategory]);

  // Default to first device (AND gate)
  const [selectedDeviceType, setSelectedDeviceType] = useState<string>(
    deviceOptions[0]?.deviceType ?? ""
  );

  // Deep link from the component catalog: ?device=74LS00 preselects a device.
  useEffect(() => {
    const requested = new URLSearchParams(window.location.search).get("device");
    if (requested && deviceOptions.some((d) => d.deviceType === requested)) {
      setSelectedDeviceType(requested);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- initial load only
  }, []);

  const selectedDevice = useMemo(
    () => deviceOptions.find((d) => d.deviceType === selectedDeviceType) ?? null,
    [deviceOptions, selectedDeviceType]
  );

  /**
   * Options grouped by category, flattened into one list.
   *
   * The native select used `<optgroup>`, which the shared dropdown has no
   * equivalent for — so the category travels in the label instead. That keeps
   * the grouping visible, keeps the devices in category order, and makes the
   * category searchable: "Gates" now narrows 246 devices to the gates, which
   * `<optgroup>` could not do at all.
   */
  const deviceTypeOptions = useMemo(() => {
    const groups: Map<DeviceCategory, DeviceOption[]> = new Map();

    for (const option of deviceOptions) {
      if (!groups.has(option.category)) {
        groups.set(option.category, []);
      }
      groups.get(option.category)!.push(option);
    }

    return [...groups.entries()].flatMap(([category, options]) =>
      options.map((option) => ({
        value: option.deviceType,
        label: `${CATEGORY_DISPLAY_NAMES[category]} \u2014 ${option.displayName}`,
      })),
    );
  }, [deviceOptions]);

  return (
    <div
      className="force-dark"
      style={{
        display: "flex",
        flexDirection: "column",
        height: "100vh",
        backgroundColor: "#0a0a14",
      }}
    >
      {/*
        Header with dropdown selector.

        `flexWrap` and a minimum-width of zero on the description: this was a
        single non-wrapping row, so on a phone the caption and the catalogue link
        pushed 66px past the right edge and took the page with them.
      */}
      <div
        style={{
          padding: "16px 24px",
          borderBottom: "1px solid #333",
          backgroundColor: "#1a1a2e",
          display: "flex",
          flexWrap: "wrap",
          alignItems: "center",
          gap: 16,
          flexShrink: 0,
        }}
      >
        <h1 style={{ color: "white", fontSize: 20, margin: 0, fontWeight: 600 }}>
          Device Showcase
        </h1>

        <div style={{ minWidth: 0, flex: "1 1 260px", maxWidth: "100%" }}>
          <SingleSelectDropdown
            value={selectedDeviceType}
            onChange={setSelectedDeviceType}
            options={deviceTypeOptions}
            preserveOrder
            ariaLabel="Device"
          />
        </div>

        {selectedDevice && (
          <span style={{ color: "#888", fontSize: 14, minWidth: 0, flex: "1 1 240px" }}>
            {selectedDevice.showcase.description}
          </span>
        )}

        {selectedDevice && CATALOG_SLUGS.has(selectedDevice.deviceType.toLowerCase()) && (
          <a
            href={`/resources/components/${selectedDevice.deviceType.toLowerCase()}`}
            style={{
              marginLeft: "auto",
              color: "#00f5ff",
              fontSize: 13,
              textDecoration: "none",
              border: "1px solid #00f5ff44",
              borderRadius: 6,
              padding: "6px 10px",
              whiteSpace: "nowrap",
            }}
          >
            View in Component Catalog →
          </a>
        )}
      </div>

      {/* Full-page schematic viewer */}
      <div
        style={{
          flex: 1,
          padding: 24,
          overflow: "auto",
        }}
      >
        {selectedDevice ? (
          <FullPageSchematicViewer
            key={selectedDevice.deviceType}
            deviceType={selectedDevice.deviceType}
            showcase={selectedDevice.showcase}
          />
        ) : (
          <div
            style={{
              height: "100%",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              color: "#666",
            }}
          >
            No device selected
          </div>
        )}
      </div>
    </div>
  );
}

/**
 * Full-page schematic viewer that expands to use available space
 */
function FullPageSchematicViewer({
  deviceType,
  showcase,
}: {
  deviceType: string;
  showcase: ShowcaseSchematic;
}) {
  return (
    <div
      style={{
        height: "100%",
        display: "flex",
        flexDirection: "column",
      }}
    >
      {/* Title */}
      <div
        style={{
          marginBottom: 16,
          display: "flex",
          alignItems: "center",
          gap: 12,
        }}
      >
        <span
          style={{
            fontSize: 12,
            color: "#666",
            fontFamily: "monospace",
            backgroundColor: "#252530",
            padding: "4px 8px",
            borderRadius: 4,
          }}
        >
          {deviceType}
        </span>
        <h2
          style={{
            margin: 0,
            fontSize: 18,
            fontWeight: 600,
            color: "#fff",
          }}
        >
          {showcase.title}
        </h2>
      </div>

      {/* Schematic - uses remaining space */}
      <div
        style={{
          flex: 1,
          backgroundColor: "#1a1a2e",
          borderRadius: 8,
          border: "1px solid #333",
          overflow: "hidden",
          minHeight: 400,
        }}
      >
        <ShowcaseSchematicViewer
          deviceType={deviceType}
          showcase={{
            ...showcase,
            // Use larger dimensions for full-page view
            width: Math.max(showcase.width, 800),
            height: Math.max(showcase.height, 500),
          }}
          hideHeader
        />
      </div>
    </div>
  );
}
