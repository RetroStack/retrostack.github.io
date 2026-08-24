/**
 * Unified Systems Data - Central Source of Truth
 *
 * This file is the single source of truth for all system/manufacturer data.
 * Import from this file, NOT from systemsData.ts.
 *
 * Features:
 * - Inheritance resolution: Chips define binary format defaults, systems can override
 * - Derived presets: BINARY_EXPORT_SYSTEM_PRESETS computed from systems
 * - Flat arrays for easy iteration
 */

import type { PaddingDirection, BitDirection, ByteOrder } from "@/core/lib/rom/types";

import {
  DATA,
  type ComputerManufacturer,
  type ChipManufacturer,
  type SystemInfo,
  type ChipInfo,
  type BinaryFormat,
  type CharacterDimensions,
  type CharacterRomSpec,
  type CharacterRomDirect,
} from "./systemsData";

// ============================================================================
// Re-export Types (the module's public type surface - kept to the types that
// appear in exported values' signatures or are imported elsewhere)
// ============================================================================

export type { ChipManufacturer, SystemInfo, ChipInfo, BinaryFormat, CharacterDimensions };

// ============================================================================
// CharacterRom Type Guards and Helpers (internal)
// ============================================================================

function isCharacterRomDirect(spec: CharacterRomSpec | undefined): spec is CharacterRomDirect {
  if (!spec) return false;
  return "width" in spec && "height" in spec && "characterCount" in spec;
}

/** Get the chip ID(s) from a CharacterRomSpec reference */
function getCharacterRomChipIds(spec: CharacterRomSpec | undefined): string[] {
  if (!spec) return [];
  if ("id" in spec && spec.id) return [spec.id];
  if ("ids" in spec && spec.ids) return spec.ids;
  return [];
}

// ============================================================================
// Flattened Arrays (for easy iteration)
// ============================================================================

/** All computer manufacturers */
const COMPUTER_MANUFACTURERS: ComputerManufacturer[] = DATA.computerManufacturers;

/** All chip manufacturers */
export const CHIP_MANUFACTURERS: ChipManufacturer[] = DATA.chipManufacturers;

/** All systems (flattened from all manufacturers) */
export const SYSTEMS: SystemInfo[] = DATA.computerManufacturers.flatMap((m) => m.systems);

/** All chips (flattened from all chip manufacturers) */
export const CHIPS: ChipInfo[] = DATA.chipManufacturers.flatMap((m) => m.chips);

/** Map for fast chip lookup by ID */
const chipById = new Map(CHIPS.map((c) => [c.id, c]));

// ============================================================================
// Lookup Functions
// ============================================================================

/**
 * Get system by name (case-insensitive)
 */
export function getSystemByName(name: string): SystemInfo | undefined {
  const lowerName = name.toLowerCase();
  return SYSTEMS.find(
    (s) => s.name.toLowerCase() === lowerName || s.alternateNames?.some((n) => n.toLowerCase() === lowerName),
  );
}

/**
 * Get all chips used by a system (from characterRom reference)
 */
function getChipsForSystem(system: SystemInfo): ChipInfo[] {
  const chips: ChipInfo[] = [];
  const chipIds = getCharacterRomChipIds(system.characterRom);

  for (const chipId of chipIds) {
    const chip = chipById.get(chipId);
    if (chip && !chips.includes(chip)) {
      chips.push(chip);
    }
  }

  return chips;
}

// ============================================================================
// Inheritance Resolution
// ============================================================================

/** Default binary format (right padding, MSB first - most common) */
const DEFAULT_BINARY_FORMAT: BinaryFormat = {
  padding: "right",
  bitOrder: "msb",
};

/**
 * Get the resolved binary format for a system.
 *
 * Resolution order:
 * 1. System's own binaryFormat (if defined) -> use it
 * 2. First chip's binaryFormat (from characterRom reference) -> inherit it
 * 3. Default fallback -> { padding: "right", bitOrder: "msb" }
 */
function getSystemBinaryFormat(system: SystemInfo): BinaryFormat {
  if (system.binaryFormat) {
    return system.binaryFormat;
  }

  const chipIds = getCharacterRomChipIds(system.characterRom);
  if (chipIds.length > 0) {
    const chip = chipById.get(chipIds[0]);
    if (chip?.binaryFormat) {
      return chip.binaryFormat;
    }
  }

  return DEFAULT_BINARY_FORMAT;
}

/**
 * Resolved character ROM dimensions.
 */
interface ResolvedCharacterRom {
  width: number;
  height: number;
  characterCount: number;
}

/**
 * Resolve a CharacterRomSpec to actual dimensions.
 * If the spec is a reference, looks up the chip to get dimensions.
 */
function resolveCharacterRom(spec: CharacterRomSpec | undefined): ResolvedCharacterRom | undefined {
  if (!spec) return undefined;

  if (isCharacterRomDirect(spec)) {
    return {
      width: spec.width,
      height: spec.height,
      characterCount: spec.characterCount,
    };
  }

  const chipIds = getCharacterRomChipIds(spec);
  if (chipIds.length > 0) {
    const chip = chipById.get(chipIds[0]);
    if (chip) {
      return {
        width: chip.glyph.width,
        height: chip.glyph.height,
        characterCount: chip.glyphCount,
      };
    }
  }

  return undefined;
}

function getSystemCharacterRom(system: SystemInfo): ResolvedCharacterRom | undefined {
  return resolveCharacterRom(system.characterRom);
}

function hasCharacterRom(system: SystemInfo): boolean {
  return resolveCharacterRom(system.characterRom) !== undefined;
}

// ============================================================================
// Shared Grouping Helpers
// ============================================================================

/** Sort comparator every manufacturer-grouped list uses. */
const byManufacturer = (a: { manufacturer: string }, b: { manufacturer: string }) =>
  a.manufacturer.localeCompare(b.manufacturer);

/**
 * Group preset-like items by their manufacturer field, preserving item order.
 * The one reducer behind every *ByManufacturer helper in this module.
 */
function groupByManufacturer<T extends { manufacturer: string }>(items: readonly T[]): Record<string, T[]> {
  const result: Record<string, T[]> = {};
  for (const item of items) {
    (result[item.manufacturer] ??= []).push(item);
  }
  return result;
}

// ============================================================================
// Derived Data: Manufacturer Systems
// ============================================================================

/**
 * Manufacturer with their systems
 */
interface ManufacturerSystems {
  name: string;
  systems: string[];
}

/**
 * Known manufacturers with their systems (only those with character ROM).
 * Systems are sorted by release year (oldest first).
 */
export const KNOWN_MANUFACTURERS: ManufacturerSystems[] = COMPUTER_MANUFACTURERS.map((m) => ({
  name: m.name,
  systems: m.systems
    .filter((s) => hasCharacterRom(s))
    .sort((a, b) => (a.year ?? 9999) - (b.year ?? 9999) || a.name.localeCompare(b.name))
    .map((s) => s.name),
}))
  .filter((m) => m.systems.length > 0)
  .sort((a, b) => a.name.localeCompare(b.name));

/**
 * Get systems for a manufacturer
 */
export function getSystemsForManufacturer(manufacturer: string): string[] {
  const found = KNOWN_MANUFACTURERS.find((m) => m.name === manufacturer);
  return found ? found.systems : [];
}

// ============================================================================
// Derived Data: System Dimension Presets
// ============================================================================

/**
 * System dimension preset
 */
interface SystemDimensionPreset {
  manufacturer: string;
  system: string;
  year?: number;
  width: number;
  height: number;
  /** Display label (e.g., "8x8") */
  label: string;
}

/**
 * System presets for character dimensions.
 * Sorted by manufacturer name, then by release year (oldest first).
 */
export const SYSTEM_PRESETS: SystemDimensionPreset[] = COMPUTER_MANUFACTURERS.flatMap((m) =>
  m.systems
    .filter((s) => hasCharacterRom(s))
    .map((s) => {
      const resolved = getSystemCharacterRom(s)!;
      return {
        manufacturer: m.name,
        system: s.name,
        year: s.year,
        width: resolved.width,
        height: resolved.height,
        label: `${resolved.width}x${resolved.height}`,
      };
    }),
).sort(
  (a, b) =>
    byManufacturer(a, b) || (a.year ?? 9999) - (b.year ?? 9999) || a.system.localeCompare(b.system),
);

/**
 * Get system presets grouped by manufacturer
 */
export function getSystemPresetsByManufacturer(): Record<string, SystemDimensionPreset[]> {
  return groupByManufacturer(SYSTEM_PRESETS);
}

// ============================================================================
// Derived Data: System Character Count Presets
// ============================================================================

/**
 * System character count preset
 */
export interface SystemCharacterCountPreset {
  manufacturer: string;
  system: string;
  year?: number;
  characterCount: number;
  /** Alias for characterCount (for backwards compatibility) */
  count: number;
  label: string;
}

/**
 * System presets for character counts.
 * Sorted by manufacturer name, then by release year (oldest first).
 */
const SYSTEM_CHARACTER_COUNT_PRESETS: SystemCharacterCountPreset[] = COMPUTER_MANUFACTURERS.flatMap((m) =>
  m.systems
    .filter((s) => hasCharacterRom(s))
    .map((s) => {
      const resolved = getSystemCharacterRom(s)!;
      return {
        manufacturer: m.name,
        system: s.name,
        year: s.year,
        characterCount: resolved.characterCount,
        count: resolved.characterCount,
        label: String(resolved.characterCount),
      };
    }),
).sort(
  (a, b) =>
    byManufacturer(a, b) || (a.year ?? 9999) - (b.year ?? 9999) || a.system.localeCompare(b.system),
);

/**
 * Get system character count presets grouped by manufacturer
 */
export function getSystemCharacterCountPresetsByManufacturer(): Record<string, SystemCharacterCountPreset[]> {
  return groupByManufacturer(SYSTEM_CHARACTER_COUNT_PRESETS);
}

// ============================================================================
// Derived Data: Binary Export Presets
// ============================================================================

/**
 * Binary export system preset with padding and bit direction.
 */
export interface BinaryExportSystemPreset {
  id: string;
  name: string;
  manufacturer: string;
  year?: number;
  padding: PaddingDirection;
  /** Bit order within bytes (msb = leftmost pixel is bit 7, lsb = leftmost pixel is bit 0) */
  bitDirection: BitDirection;
  /** Byte order for multi-byte rows (width > 8). Defaults to "big". */
  byteOrder?: ByteOrder;
}

/**
 * Binary export manufacturer group
 */
export interface BinaryExportManufacturerGroup {
  manufacturer: string;
  systems: BinaryExportSystemPreset[];
}

/**
 * Binary export system presets derived from systems with resolved inheritance.
 * Only includes systems that have character ROM definitions.
 * Sorted by manufacturer name, then by release year (oldest first).
 */
export const BINARY_EXPORT_SYSTEM_PRESETS: BinaryExportSystemPreset[] = COMPUTER_MANUFACTURERS.flatMap((m) =>
  m.systems
    .filter((s) => hasCharacterRom(s))
    .map((s) => {
      const format = getSystemBinaryFormat(s);
      return {
        id: s.id,
        name: s.name,
        manufacturer: m.name,
        year: s.year,
        padding: format.padding,
        bitDirection: format.bitOrder,
        byteOrder: format.byteOrder,
      };
    }),
).sort(
  (a, b) => byManufacturer(a, b) || (a.year ?? 9999) - (b.year ?? 9999) || a.name.localeCompare(b.name),
);

/**
 * Get binary export presets grouped by manufacturer
 */
export function getBinaryExportPresetsByManufacturer(): BinaryExportManufacturerGroup[] {
  return Object.entries(groupByManufacturer(BINARY_EXPORT_SYSTEM_PRESETS))
    .map(([manufacturer, systems]) => ({ manufacturer, systems }))
    .sort(byManufacturer);
}

// ============================================================================
// Derived Data: Chip Presets
// ============================================================================

/**
 * Chip dimension preset
 */
interface ChipDimensionPreset {
  id: string;
  partNumber: string;
  manufacturer: string;
  width: number;
  height: number;
  /** Display label (e.g., "8x8") */
  label: string;
  /** Systems that use this chip */
  usedIn: string[];
}

/**
 * Chip character count preset
 */
export interface ChipCharacterCountPreset {
  id: string;
  partNumber: string;
  manufacturer: string;
  glyphCount: number;
  /** Alias for glyphCount (for backwards compatibility) */
  count: number;
  label: string;
  /** Systems that use this chip */
  usedIn: string[];
}

const CHIP_DIMENSION_PRESETS: ChipDimensionPreset[] = CHIP_MANUFACTURERS.flatMap((m) =>
  m.chips.map((chip) => ({
    id: chip.id,
    partNumber: chip.partNumber,
    manufacturer: m.name,
    width: chip.glyph.width,
    height: chip.glyph.height,
    label: `${chip.glyph.width}x${chip.glyph.height}`,
    usedIn: chip.usedIn ?? [],
  })),
);

const CHIP_CHARACTER_COUNT_PRESETS: ChipCharacterCountPreset[] = CHIP_MANUFACTURERS.flatMap((m) =>
  m.chips.map((chip) => ({
    id: chip.id,
    partNumber: chip.partNumber,
    manufacturer: m.name,
    glyphCount: chip.glyphCount,
    count: chip.glyphCount,
    label: String(chip.glyphCount),
    usedIn: chip.usedIn ?? [],
  })),
);

/**
 * Chip binary export preset with padding and bit direction.
 */
export interface ChipBinaryExportPreset {
  id: string;
  partNumber: string;
  manufacturer: string;
  padding: PaddingDirection;
  bitDirection: BitDirection;
  /** Byte order for multi-byte rows (width > 8). Defaults to "big". */
  byteOrder?: ByteOrder;
}

/**
 * Chip binary export manufacturer group
 */
export interface ChipBinaryExportManufacturerGroup {
  manufacturer: string;
  chips: ChipBinaryExportPreset[];
}

/**
 * Chip binary export presets derived from chips with binaryFormat defined.
 * Sorted by manufacturer name, then by part number.
 */
export const CHIP_BINARY_EXPORT_PRESETS: ChipBinaryExportPreset[] = CHIP_MANUFACTURERS.flatMap((m) =>
  m.chips
    .filter((chip) => chip.binaryFormat !== undefined)
    .map((chip) => ({
      id: chip.id,
      partNumber: chip.partNumber,
      manufacturer: m.name,
      padding: chip.binaryFormat!.padding,
      bitDirection: chip.binaryFormat!.bitOrder,
      byteOrder: chip.binaryFormat!.byteOrder,
    })),
).sort((a, b) => byManufacturer(a, b) || a.partNumber.localeCompare(b.partNumber));

/**
 * Get chip binary export presets grouped by manufacturer
 */
export function getChipBinaryExportPresetsByManufacturer(): ChipBinaryExportManufacturerGroup[] {
  return Object.entries(groupByManufacturer(CHIP_BINARY_EXPORT_PRESETS))
    .map(([manufacturer, chips]) => ({ manufacturer, chips }))
    .sort(byManufacturer);
}

// ============================================================================
// ROM Chip Views (chips with the manufacturer flattened in)
// ============================================================================

/**
 * ROM chip info with manufacturer field.
 * This extends ChipInfo to include the manufacturer name directly.
 */
export interface RomChipInfo extends ChipInfo {
  /** Manufacturer name (flattened from parent) */
  manufacturer: string;
}

/**
 * ROM_CHIPS with manufacturer field included.
 * Components can access chip.manufacturer directly.
 */
export const ROM_CHIPS: RomChipInfo[] = CHIP_MANUFACTURERS.flatMap((m) =>
  m.chips.map((chip) => ({
    ...chip,
    manufacturer: m.name,
  })),
);

/**
 * Get chip dimension presets grouped by manufacturer
 */
export function getRomChipPresetsByManufacturer(): Record<string, ChipDimensionPreset[]> {
  return groupByManufacturer(CHIP_DIMENSION_PRESETS);
}

/**
 * Get chip character count presets grouped by manufacturer
 */
export function getRomChipCharacterCountPresetsByManufacturer(): Record<string, ChipCharacterCountPreset[]> {
  return groupByManufacturer(CHIP_CHARACTER_COUNT_PRESETS);
}

/**
 * Get all chips used by a system, with manufacturer info
 */
export function getRomChipsForSystem(system: string): RomChipInfo[] {
  const systemInfo = getSystemByName(system);
  if (!systemInfo) return [];
  const chips = getChipsForSystem(systemInfo);
  return chips.map((chip) => {
    const mfr = CHIP_MANUFACTURERS.find((m) => m.chips.some((c) => c.id === chip.id));
    return {
      ...chip,
      manufacturer: mfr?.name ?? "Unknown",
    };
  });
}
