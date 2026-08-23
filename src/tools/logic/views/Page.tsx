"use client";

import { LogicSchematicLoader } from "@/tools/logic/components/LogicSchematicLoader";

/**
 * A blank document in the serialized schematic format (schematic-parser.ts):
 * no devices, no connections, the first device id still unused. Module-scope so
 * the loader's parse memo and the editor's initial state see one stable input.
 */
const EMPTY_SCHEMATIC_JSON = JSON.stringify({
  version: 4,
  nextDeviceId: 0,
  devices: [],
  connections: [],
});

/**
 * The schematic editor: LogicSchematic with its toolbars, side and bottom panels,
 * export and file open/save, opened on a blank sheet in edit mode.
 */
export function Page() {
  return (
    <div
      className="force-dark"
      style={{ position: "fixed", inset: 0, display: "flex", flexDirection: "column", backgroundColor: "#0a0a14" }}
    >
      <LogicSchematicLoader schematicJson={EMPTY_SCHEMATIC_JSON} width="100%" height="100%" initialMode="edit" />
    </div>
  );
}
