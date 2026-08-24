/**
 * Single-set source-code export through the wizard's combined exporters.
 *
 * The wizard exports one or many sets with `exportToCombinedCHeader` and
 * `exportToCombinedAssembly`; the option-level and import round-trip tests are
 * written against one set at a time, which these wrap.
 */
import type { Character, CharacterSetConfig } from "@/tools/character-editor/lib/types";
import type { CHeaderOptions, AssemblyOptions } from "@/tools/character-editor/lib/exports/types";
import { getDefaultCHeaderOptions, getDefaultAssemblyOptions } from "@/tools/character-editor/lib/exports/types";
import type { SourceCodeFormatOptions } from "@/tools/character-editor/lib/exports/wizardTypes";
import { exportToCombinedCHeader, exportToCombinedAssembly } from "@/tools/character-editor/lib/exports/sourceCodeMulti";
import { createMockCharacterSet } from "@/tools/character-editor/lib/__tests__/testUtils";

function sourceCodeOptions(
  config: CharacterSetConfig,
  overrides: Partial<Pick<SourceCodeFormatOptions, "cHeaderOptions" | "assemblyOptions">>,
): SourceCodeFormatOptions {
  return {
    format: "source-code",
    language: "c-header",
    padding: config.padding,
    bitDirection: config.bitDirection,
    byteOrder: config.byteOrder ?? "big",
    cHeaderOptions: getDefaultCHeaderOptions("test"),
    assemblyOptions: getDefaultAssemblyOptions("test"),
    multiRomOutput: "combined",
    ...overrides,
  };
}

/** C header for one set, laid out by `config`. */
export function exportSetToCHeader(characters: Character[], config: CharacterSetConfig, cHeaderOptions: CHeaderOptions): string {
  return exportToCombinedCHeader([createMockCharacterSet({ characters, config })], sourceCodeOptions(config, { cHeaderOptions }));
}

/** Assembly include for one set, laid out by `config`. */
export function exportSetToAssembly(characters: Character[], config: CharacterSetConfig, assemblyOptions: AssemblyOptions): string {
  return exportToCombinedAssembly([createMockCharacterSet({ characters, config })], sourceCodeOptions(config, { assemblyOptions }));
}
