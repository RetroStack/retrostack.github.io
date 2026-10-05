"use client";

/**
 * Device showcase page - full-page showcase for device schematics
 *
 * Uses a dropdown selector to pick a device, then displays its showcase
 * schematic using the full available space.
 */

import { useState, useMemo, useEffect } from "react";
import { ToolLayout } from "@/layout/ToolLayout";
import type { ToolbarItem } from "@/core/components/ResponsiveToolbar";
import { SingleSelectDropdown } from "@/core/components/SingleSelectDropdown";
import { ShowcaseSchematicViewer } from "@/tools/logic/components/ShowcaseSchematicViewer";
import { getShowcaseSchematicsByCategory, type ShowcaseSchematic } from "@/tools/logic/lib/devices";
import { CATALOG_SLUGS } from "@/resources/catalog/lib/data/slugs";
import type { DeviceCategory } from "@/tools/logic/lib/types";
import { useShowcaseAgentTools, type ShowcaseChoice } from "@/tools/logic/views/devices/useShowcaseAgentTools";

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

/** A device's Component Catalog page, where it has one. */
function catalogPage(deviceType: string): string | null {
  const slug = deviceType.toLowerCase();
  return CATALOG_SLUGS.has(slug) ? `/resources/components/${slug}` : null;
}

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

  const agentChoices = useMemo<ShowcaseChoice[]>(() => {
    const labels = new Map(deviceTypeOptions.map((option) => [option.value, option.label]));
    return deviceOptions.map((option) => ({
      deviceType: option.deviceType,
      label: labels.get(option.deviceType)!,
      showcase: option.showcase,
      catalogPage: catalogPage(option.deviceType),
    }));
  }, [deviceOptions, deviceTypeOptions]);
  useShowcaseAgentTools({ choices: agentChoices, selected: selectedDeviceType, select: setSelectedDeviceType });

  /*
   * The header's controls become the toolbar; the shared `ToolLayout` supplies
   * the site header, the tool name and the viewport locking this full-height
   * viewer needs.
   *
   * The description and the catalogue link stay in a strip below rather than in
   * the toolbar: they wrap, and a previous fix exists precisely because this row
   * used not to - on a phone the caption and the link pushed 66px past the right
   * edge and took the page with them.
   */
  const toolbarItems: ToolbarItem[] = [
    {
      type: "custom",
      id: "device",
      label: "Device",
      width: 280,
      priority: 3,
      content: (
        <div style={{ minWidth: 0, width: 260 }}>
          <SingleSelectDropdown
            value={selectedDeviceType}
            onChange={setSelectedDeviceType}
            options={deviceTypeOptions}
            preserveOrder
            ariaLabel="Device"
          />
        </div>
      ),
    },
  ];

  return (
    <ToolLayout
      title="Device Showcase"
      toolName="Device Showcase"
      toolNameShort="Devices"
      toolbar={toolbarItems}
    >
      <div className="h-full flex flex-col min-h-0">
        {(selectedDevice) && (
          <div className="flex flex-wrap items-center gap-4 px-6 py-3 border-b border-retro-grid/50 bg-retro-navy/50 shrink-0">
            <span className="text-sm text-text-muted min-w-0 flex-[1_1_240px]">
              {selectedDevice.showcase.description}
            </span>

            {catalogPage(selectedDevice.deviceType) && (
              <a
                href={catalogPage(selectedDevice.deviceType)!}
                className="ml-auto whitespace-nowrap rounded-md border border-retro-cyan/30 px-2.5 py-1.5 text-[13px] text-retro-cyan no-underline hover:bg-retro-cyan/10 transition-colors"
              >
                View in Component Catalog &rarr;
              </a>
            )}
          </div>
        )}

        {/* Full-page schematic viewer */}
        <div className="flex-1 min-h-0 overflow-auto p-6">
          {selectedDevice ? (
            <FullPageSchematicViewer
              key={selectedDevice.deviceType}
              deviceType={selectedDevice.deviceType}
              showcase={selectedDevice.showcase}
              agentTools
            />
          ) : (
            <div className="h-full flex items-center justify-center text-text-muted">
              No device selected
            </div>
          )}
        </div>
      </div>
    </ToolLayout>
  );
}

/**
 * Full-page schematic viewer that expands to use available space
 */
function FullPageSchematicViewer({
  deviceType,
  showcase,
  agentTools,
}: {
  deviceType: string;
  showcase: ShowcaseSchematic;
  agentTools?: boolean;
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
            color: "var(--text-muted)",
            fontFamily: "monospace",
            backgroundColor: "var(--surface-secondary)",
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
            color: "var(--text-primary)",
          }}
        >
          {showcase.title}
        </h2>
      </div>

      {/* Schematic - uses remaining space */}
      <div
        style={{
          flex: 1,
          backgroundColor: "var(--surface-secondary)",
          borderRadius: 8,
          border: "1px solid var(--border-default)",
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
          agentTools={agentTools}
        />
      </div>
    </div>
  );
}
