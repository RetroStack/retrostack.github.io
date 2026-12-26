/**
 * JSON machine configuration schema.
 * Each target machine is fully described by one of these configs.
 */

import type { SyntaxVariant } from "./assembler";

export interface ComponentConfig {
  /** Registry type key */
  type: string;
  /** Unique instance identifier */
  id: string;
  /** Type-specific configuration */
  config: Record<string, unknown>;
}

export interface RomSource {
  /** Which ROM component to load into */
  componentId: string;
  /** Shown in UI (e.g. "Woz Monitor (256B)") */
  description: string;
  /** System can run without it? */
  optional?: boolean;
  /** Inline ROM data as BASE64 */
  base64?: string;
  /** Path in public/roms/ */
  file?: string;
  /** Alternative ROMs that can be swapped in for this component */
  alternatives?: RomSource[];
}

export interface ProgramLoadConfig {
  /** Load address (hex string, e.g. "0x4000") */
  address: string;
  /** Max program size (hex string) */
  maxSize?: string;
  /** Write load address to reset vector on load (6502/6800) */
  resetVector?: string;
  /** For systems without reset vector, JP/JMP to this address */
  jumpAddress?: string;
}

export interface DisplayConfig {
  type: "terminal" | "seven-segment" | "front-panel" | "video-ram" | "vic-ii";
  componentId: string;
  cols?: number;
  rows?: number;
  colors?: number;
  /** TRS-80: enable lowercase mod (passes bit 6 through to character ROM) */
  lowercaseMod?: boolean;
  /** Character generator ROM bank (multiple 1KB character sets concatenated).
   *  Each 1KB = 128 chars × 8 rows. Slot index selects which 1KB to use. */
  characterRomBank?: {
    /** Full ROM data as BASE64 (e.g. 32KB = 32 slots) */
    base64?: string;
    /** Path in public/roms/ for character ROM bank data */
    file?: string;
    /** Size of each character set in bytes (default 1024) */
    slotSize?: number;
    /** Combination mode: independent feature toggles, each doubles the slot count */
    toggles?: { bit: number; label: string }[];
    /** Sequential named character sets (selected by dropdown) */
    named?: { slot: number; description: string }[];
  };
}

export interface KeyboardConfig {
  type: "keyboard-matrix" | "pia" | "serial" | "hex-keypad" | "front-panel";
  componentId: string;
  /** For matrix keyboards: mapping from browser key -> {row, bit/col} */
  keyMap?: Record<string, { row: number; bit?: number; col?: number }>;
  /** For matrix keyboards: shifted symbol -> base key mapping */
  shiftMap?: Record<string, string>;
  /** Encoding hint: "row-col" for C64-style col-based matrix */
  encoding?: string;
}

/** The files a built program can be downloaded as: `lib/program-formats.ts` writes them. */
export type ProgramFormat = "bin" | "prg" | "cmd" | "hex" | "s19";

export const CPU_TYPES = ["z80", "i8080", "i8085", "m6502", "m6510", "m6800"] as const;
export type CpuType = (typeof CPU_TYPES)[number];

/** Stored and shared ids are untrusted; this is the runtime half of CpuType. */
export function isCpuType(v: unknown): v is CpuType {
  return typeof v === "string" && (CPU_TYPES as readonly string[]).includes(v);
}

export interface MemoryRegionConfig {
  /** Human-readable label for the region */
  label: string;
  /** Start address (hex string or number) */
  start: string | number;
  /** Size in bytes (hex string or number) */
  size: string | number;
  /** Region kind — drives the colour of the memory-map strip in the config panel */
  type?: "rom" | "ram" | "io" | "video" | "other";
}

export interface ExampleProgram {
  title: string;
  description?: string;
  /** Assembly source — either a single string or an array of lines (joined with newlines) */
  source: string | string[];
}

export interface MachineConfig {
  id: string;
  name: string;
  description: string;
  cpu: CpuType;
  /** Short CPU label for display in UI (e.g. "Z80", "6502", "8080") */
  cpuLabel: string;
  /** Default assembler syntax variant for this machine */
  defaultSyntax: SyntaxVariant;
  clockSpeedHz: number;
  /** Display refresh rate in Hz (default 60). PAL machines use ~50. */
  displayFrequencyHz?: number;
  interruptMode?: number;
  interruptFrequencyHz?: number;
  haltTriggersNmi?: boolean;
  /** A key press raises NMI: the TRS-80 with its Expansion Interface. No other machine's keyboard does. */
  keyTriggersNmi?: boolean;
  /**
   * What the reset button does: "nmi" (default; the TRS-80's is wired to it)
   * or "cpu-reset", the processor's own (Apple I, KIM-1, MPF-1, C64). On a
   * KIM-1 or an MPF-1 the NMI is another key, ST or MONI, and on a C64 it is
   * RESTORE, which alone does nothing.
   */
  resetType?: "nmi" | "cpu-reset";

  components: ComponentConfig[];
  roms: RomSource[];
  programLoad: ProgramLoadConfig;
  /**
   * The kind of file this machine's programs are, where it has one of its
   * own: what a built program is downloaded as unless another is asked for.
   * Without it, the bytes alone.
   */
  programFormat?: ProgramFormat;

  display?: DisplayConfig;
  keyboard?: KeyboardConfig;

  /** Named memory regions for quick navigation in the debugger */
  memoryRegions?: MemoryRegionConfig[];

  /** Example programs shown in the Examples modal */
  examples?: ExampleProgram[];

  /** Initial memory values applied after ROM load (e.g. interrupt stubs) */
  initMemory?: { address: string; data: number[] }[];

  /** Default peripheral port connections (e.g. UART ↔ terminal) */
  connections?: { portA: string; portB: string }[];

  /** BASIC dialect ID for this machine (e.g. "trs80-l2") — enables BASIC editor mode */
  basicDialect?: string;

  /** Example BASIC programs (shown when in BASIC mode) */
  basicExamples?: ExampleProgram[];
}
