"use client";

import { LogicSchematicLoader } from "@/tools/logic/components/LogicSchematicLoader";
import { ToolLayout } from "@/layout/ToolLayout";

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
    <ToolLayout
      title="Logic Simulator"
      toolName="Logic Simulator"
      toolNameShort="Logic"
      /*
       * The schematic editor brings its own toolbars - five of them, three
       * floating over the canvas - so nothing occupies the height `tool-canvas`
       * reserves for one. Without this override there would be a toolbar's worth
       * of dead space below the sheet.
       */
      className="!h-[calc(100dvh-var(--header-height))]"
    >
      <LogicSchematicLoader schematicJson={EMPTY_SCHEMATIC_JSON} width="100%" height="100%" initialMode="edit" agentTools="editor" />
    </ToolLayout>
  );
}
