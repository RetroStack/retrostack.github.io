/**
 * A machine's example programs, as the Example button offers them.
 *
 * @module tools/ide/lib/examples
 */

import type { EditorMode } from "@/tools/ide/store/editor-store";
import type { MachineConfig } from "@/tools/ide/lib/types/machine-config";

export interface Example {
  title: string;
  description?: string;
  source: string;
}

/** The examples for the editor's mode, each source joined into one text. */
export function examplesFor(config: MachineConfig, mode: EditorMode): Example[] {
  const examples = (mode === "basic" ? config.basicExamples : config.examples) ?? [];
  return examples.map((ex) => ({
    ...ex,
    source: Array.isArray(ex.source) ? ex.source.join("\n") : ex.source,
  }));
}
