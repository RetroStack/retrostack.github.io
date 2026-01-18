/**
 * General ROM Chip Presets
 *
 * This file contains ROM/PROM/EPROM/EEPROM chip information for the binary editor.
 * These are general-purpose memory chips, not character ROM-specific chips.
 *
 * Chips are organized by manufacturer and include common ROM chips
 * used in retro computing, embedded systems, and DIY projects.
 *
 * @module lib/binary-editor/data/romChips
 */

// ============================================================================
// Type Definitions
// ============================================================================

/**
 * ROM chip type
 */
export type RomChipType =
  | "mask-rom" // Factory-programmed, not erasable
  | "prom" // Programmable ROM (one-time programmable)
  | "eprom" // Erasable PROM (UV erasable)
  | "eeprom" // Electrically Erasable PROM
  | "flash" // Flash memory
  | "nvram"; // Non-volatile RAM (battery-backed or FRAM)

/**
 * ROM chip package type
 */
export type PackageType =
  | "dip" // Dual In-line Package
  | "soic" // Small Outline IC
  | "plcc" // Plastic Leaded Chip Carrier
  | "tsop" // Thin Small Outline Package
  | "qfp"; // Quad Flat Package

/**
 * ROM chip information
 */
export interface GeneralRomChip {
  /** Unique identifier */
  id: string;
  /** Part number(s) - primary part number first */
  partNumbers: string[];
  /** Chip manufacturer */
  manufacturer: string;
  /** Chip type */
  type: RomChipType;
  /** Memory size in bytes */
  sizeBytes: number;
  /** Memory size in bits (for display) */
  sizeBits: number;
  /** Organization (e.g., "8K x 8", "2K x 8") */
  organization: string;
  /** Common packages available */
  packages?: PackageType[];
  /** Access time in nanoseconds (typical) */
  accessTimeNs?: number;
  /** Supply voltage (e.g., "5V", "3.3V", "5V/3.3V") */
  voltage?: string;
  /** Description/notes */
  description?: string;
  /** Common uses/applications */
  commonUses?: string[];
  /** Pin-compatible alternatives */
  alternatives?: string[];
  /** Year introduced (approximate) */
  yearIntroduced?: number;
}

/**
 * ROM chip manufacturer
 */
export interface RomChipManufacturer {
  /** Manufacturer ID */
  id: string;
  /** Full name */
  name: string;
  /** Country */
  country: string;
  /** Chips from this manufacturer */
  chips: GeneralRomChip[];
}

// ============================================================================
// ROM Chip Data
// ============================================================================

export const ROM_CHIP_MANUFACTURERS: RomChipManufacturer[] = [
  // ============================================================================
  // Intel
  // ============================================================================
  {
    id: "intel",
    name: "Intel",
    country: "USA",
    chips: [
      // EPROM Series
      {
        id: "intel-2716",
        partNumbers: ["2716", "D2716", "i2716"],
        manufacturer: "Intel",
        type: "eprom",
        sizeBytes: 2048,
        sizeBits: 16384,
        organization: "2K x 8",
        packages: ["dip"],
        accessTimeNs: 450,
        voltage: "5V",
        description: "2Kx8 UV EPROM - one of the first widely-used EPROMs",
        commonUses: ["BIOS", "firmware", "character ROMs"],
        alternatives: ["TMS2716", "M2716", "HN462716"],
        yearIntroduced: 1975,
      },
      {
        id: "intel-2732",
        partNumbers: ["2732", "2732A", "D2732", "i2732"],
        manufacturer: "Intel",
        type: "eprom",
        sizeBytes: 4096,
        sizeBits: 32768,
        organization: "4K x 8",
        packages: ["dip"],
        accessTimeNs: 250,
        voltage: "5V",
        description: "4Kx8 UV EPROM",
        commonUses: ["BIOS", "firmware", "Apple II expansion"],
        alternatives: ["TMS2532", "M2732", "HN462732"],
        yearIntroduced: 1979,
      },
      {
        id: "intel-2764",
        partNumbers: ["2764", "2764A", "D2764", "i2764"],
        manufacturer: "Intel",
        type: "eprom",
        sizeBytes: 8192,
        sizeBits: 65536,
        organization: "8K x 8",
        packages: ["dip"],
        accessTimeNs: 200,
        voltage: "5V",
        description: "8Kx8 UV EPROM - very common in 8-bit computers",
        commonUses: ["BIOS", "operating systems", "game cartridges"],
        alternatives: ["TMS2564", "M2764", "HN4827128"],
        yearIntroduced: 1980,
      },
      {
        id: "intel-27128",
        partNumbers: ["27128", "27128A", "D27128", "i27128"],
        manufacturer: "Intel",
        type: "eprom",
        sizeBytes: 16384,
        sizeBits: 131072,
        organization: "16K x 8",
        packages: ["dip"],
        accessTimeNs: 200,
        voltage: "5V",
        description: "16Kx8 UV EPROM",
        commonUses: ["BIOS", "large firmware images"],
        alternatives: ["TMS27128", "M27128", "HN27128"],
        yearIntroduced: 1982,
      },
      {
        id: "intel-27256",
        partNumbers: ["27256", "27C256", "D27256"],
        manufacturer: "Intel",
        type: "eprom",
        sizeBytes: 32768,
        sizeBits: 262144,
        organization: "32K x 8",
        packages: ["dip"],
        accessTimeNs: 150,
        voltage: "5V",
        description: "32Kx8 UV EPROM",
        commonUses: ["BIOS", "large ROM images", "game cartridges"],
        alternatives: ["TMS27256", "M27256", "HN27256"],
        yearIntroduced: 1984,
      },
      {
        id: "intel-27512",
        partNumbers: ["27512", "27C512"],
        manufacturer: "Intel",
        type: "eprom",
        sizeBytes: 65536,
        sizeBits: 524288,
        organization: "64K x 8",
        packages: ["dip"],
        accessTimeNs: 120,
        voltage: "5V",
        description: "64Kx8 UV EPROM",
        commonUses: ["PC BIOS", "large ROM images"],
        alternatives: ["TMS27512", "M27512", "HN27512"],
        yearIntroduced: 1985,
      },
      {
        id: "intel-27010",
        partNumbers: ["27010", "27C010", "27C1001"],
        manufacturer: "Intel",
        type: "eprom",
        sizeBytes: 131072,
        sizeBits: 1048576,
        organization: "128K x 8",
        packages: ["dip", "plcc"],
        accessTimeNs: 100,
        voltage: "5V",
        description: "128Kx8 (1Mbit) UV EPROM",
        commonUses: ["16-bit BIOS", "arcade games", "large firmware"],
        alternatives: ["TMS27C010", "M27C1001"],
        yearIntroduced: 1987,
      },
      // EEPROM Series
      {
        id: "intel-28c16",
        partNumbers: ["28C16", "28C16A"],
        manufacturer: "Intel",
        type: "eeprom",
        sizeBytes: 2048,
        sizeBits: 16384,
        organization: "2K x 8",
        packages: ["dip"],
        accessTimeNs: 150,
        voltage: "5V",
        description: "2Kx8 EEPROM - pin compatible with 2716",
        commonUses: ["configuration storage", "small firmware"],
        alternatives: ["AT28C16", "X28C16"],
        yearIntroduced: 1985,
      },
      {
        id: "intel-28c64",
        partNumbers: ["28C64", "28C64A"],
        manufacturer: "Intel",
        type: "eeprom",
        sizeBytes: 8192,
        sizeBits: 65536,
        organization: "8K x 8",
        packages: ["dip"],
        accessTimeNs: 150,
        voltage: "5V",
        description: "8Kx8 EEPROM - pin compatible with 2764",
        commonUses: ["BIOS storage", "configuration"],
        alternatives: ["AT28C64", "X28C64"],
        yearIntroduced: 1986,
      },
      {
        id: "intel-28c256",
        partNumbers: ["28C256"],
        manufacturer: "Intel",
        type: "eeprom",
        sizeBytes: 32768,
        sizeBits: 262144,
        organization: "32K x 8",
        packages: ["dip"],
        accessTimeNs: 150,
        voltage: "5V",
        description: "32Kx8 EEPROM - pin compatible with 27256",
        commonUses: ["BIOS storage", "in-system programming"],
        alternatives: ["AT28C256", "X28C256"],
        yearIntroduced: 1988,
      },
    ],
  },

  // ============================================================================
  // AMD (Advanced Micro Devices)
  // ============================================================================
  {
    id: "amd",
    name: "AMD",
    country: "USA",
    chips: [
      {
        id: "amd-am2716",
        partNumbers: ["AM2716", "AM2716B"],
        manufacturer: "AMD",
        type: "eprom",
        sizeBytes: 2048,
        sizeBits: 16384,
        organization: "2K x 8",
        packages: ["dip"],
        accessTimeNs: 450,
        voltage: "5V",
        description: "2Kx8 UV EPROM - Intel 2716 compatible",
        alternatives: ["2716", "TMS2716", "M2716"],
        yearIntroduced: 1977,
      },
      {
        id: "amd-am2732",
        partNumbers: ["AM2732", "AM2732A"],
        manufacturer: "AMD",
        type: "eprom",
        sizeBytes: 4096,
        sizeBits: 32768,
        organization: "4K x 8",
        packages: ["dip"],
        accessTimeNs: 250,
        voltage: "5V",
        description: "4Kx8 UV EPROM",
        alternatives: ["2732", "TMS2532", "M2732"],
        yearIntroduced: 1979,
      },
      {
        id: "amd-am2764",
        partNumbers: ["AM2764", "AM2764A"],
        manufacturer: "AMD",
        type: "eprom",
        sizeBytes: 8192,
        sizeBits: 65536,
        organization: "8K x 8",
        packages: ["dip"],
        accessTimeNs: 200,
        voltage: "5V",
        description: "8Kx8 UV EPROM",
        alternatives: ["2764", "TMS2564", "M2764"],
        yearIntroduced: 1980,
      },
      {
        id: "amd-am27128",
        partNumbers: ["AM27128", "AM27C128"],
        manufacturer: "AMD",
        type: "eprom",
        sizeBytes: 16384,
        sizeBits: 131072,
        organization: "16K x 8",
        packages: ["dip"],
        accessTimeNs: 150,
        voltage: "5V",
        description: "16Kx8 UV EPROM",
        alternatives: ["27128", "TMS27128", "M27128"],
        yearIntroduced: 1982,
      },
      {
        id: "amd-am27256",
        partNumbers: ["AM27256", "AM27C256"],
        manufacturer: "AMD",
        type: "eprom",
        sizeBytes: 32768,
        sizeBits: 262144,
        organization: "32K x 8",
        packages: ["dip"],
        accessTimeNs: 120,
        voltage: "5V",
        description: "32Kx8 UV EPROM",
        alternatives: ["27256", "TMS27256", "M27256"],
        yearIntroduced: 1984,
      },
      {
        id: "amd-am27512",
        partNumbers: ["AM27512", "AM27C512"],
        manufacturer: "AMD",
        type: "eprom",
        sizeBytes: 65536,
        sizeBits: 524288,
        organization: "64K x 8",
        packages: ["dip"],
        accessTimeNs: 100,
        voltage: "5V",
        description: "64Kx8 UV EPROM",
        alternatives: ["27512", "TMS27512", "M27512"],
        yearIntroduced: 1986,
      },
      {
        id: "amd-am29f010",
        partNumbers: ["AM29F010", "AM29F010B"],
        manufacturer: "AMD",
        type: "flash",
        sizeBytes: 131072,
        sizeBits: 1048576,
        organization: "128K x 8",
        packages: ["dip", "plcc"],
        accessTimeNs: 70,
        voltage: "5V",
        description: "128Kx8 (1Mbit) Flash memory",
        commonUses: ["BIOS", "firmware updates"],
        yearIntroduced: 1990,
      },
      {
        id: "amd-am29f040",
        partNumbers: ["AM29F040", "AM29F040B"],
        manufacturer: "AMD",
        type: "flash",
        sizeBytes: 524288,
        sizeBits: 4194304,
        organization: "512K x 8",
        packages: ["dip", "plcc"],
        accessTimeNs: 70,
        voltage: "5V",
        description: "512Kx8 (4Mbit) Flash memory",
        commonUses: ["PC BIOS", "large firmware images"],
        yearIntroduced: 1992,
      },
    ],
  },

  // ============================================================================
  // Texas Instruments
  // ============================================================================
  {
    id: "ti",
    name: "Texas Instruments",
    country: "USA",
    chips: [
      {
        id: "ti-tms2716",
        partNumbers: ["TMS2716", "TMS2516"],
        manufacturer: "Texas Instruments",
        type: "eprom",
        sizeBytes: 2048,
        sizeBits: 16384,
        organization: "2K x 8",
        packages: ["dip"],
        accessTimeNs: 450,
        voltage: "5V",
        description: "2Kx8 UV EPROM",
        commonUses: ["TI-99/4A software", "early microcomputer firmware"],
        alternatives: ["2716", "AM2716", "M2716"],
        yearIntroduced: 1976,
      },
      {
        id: "ti-tms2532",
        partNumbers: ["TMS2532", "TMS2532A"],
        manufacturer: "Texas Instruments",
        type: "eprom",
        sizeBytes: 4096,
        sizeBits: 32768,
        organization: "4K x 8",
        packages: ["dip"],
        accessTimeNs: 250,
        voltage: "5V",
        description: "4Kx8 UV EPROM",
        alternatives: ["2732", "AM2732", "M2732"],
        yearIntroduced: 1979,
      },
      {
        id: "ti-tms2564",
        partNumbers: ["TMS2564", "TMS2564A"],
        manufacturer: "Texas Instruments",
        type: "eprom",
        sizeBytes: 8192,
        sizeBits: 65536,
        organization: "8K x 8",
        packages: ["dip"],
        accessTimeNs: 200,
        voltage: "5V",
        description: "8Kx8 UV EPROM",
        alternatives: ["2764", "AM2764", "M2764"],
        yearIntroduced: 1980,
      },
      {
        id: "ti-tms27128",
        partNumbers: ["TMS27128", "TMS27C128"],
        manufacturer: "Texas Instruments",
        type: "eprom",
        sizeBytes: 16384,
        sizeBits: 131072,
        organization: "16K x 8",
        packages: ["dip"],
        accessTimeNs: 150,
        voltage: "5V",
        description: "16Kx8 UV EPROM",
        alternatives: ["27128", "AM27128", "M27128"],
        yearIntroduced: 1982,
      },
      {
        id: "ti-tms27256",
        partNumbers: ["TMS27256", "TMS27C256"],
        manufacturer: "Texas Instruments",
        type: "eprom",
        sizeBytes: 32768,
        sizeBits: 262144,
        organization: "32K x 8",
        packages: ["dip"],
        accessTimeNs: 120,
        voltage: "5V",
        description: "32Kx8 UV EPROM",
        alternatives: ["27256", "AM27256", "M27256"],
        yearIntroduced: 1984,
      },
      {
        id: "ti-tms27512",
        partNumbers: ["TMS27512", "TMS27C512"],
        manufacturer: "Texas Instruments",
        type: "eprom",
        sizeBytes: 65536,
        sizeBits: 524288,
        organization: "64K x 8",
        packages: ["dip"],
        accessTimeNs: 100,
        voltage: "5V",
        description: "64Kx8 UV EPROM",
        alternatives: ["27512", "AM27512", "M27512"],
        yearIntroduced: 1986,
      },
    ],
  },

  // ============================================================================
  // SGS-Thomson / STMicroelectronics
  // ============================================================================
  {
    id: "st",
    name: "STMicroelectronics",
    country: "Switzerland/Italy",
    chips: [
      {
        id: "st-m2716",
        partNumbers: ["M2716", "M2716-1"],
        manufacturer: "STMicroelectronics",
        type: "eprom",
        sizeBytes: 2048,
        sizeBits: 16384,
        organization: "2K x 8",
        packages: ["dip"],
        accessTimeNs: 450,
        voltage: "5V",
        description: "2Kx8 UV EPROM",
        alternatives: ["2716", "AM2716", "TMS2716"],
        yearIntroduced: 1978,
      },
      {
        id: "st-m2732",
        partNumbers: ["M2732", "M2732A"],
        manufacturer: "STMicroelectronics",
        type: "eprom",
        sizeBytes: 4096,
        sizeBits: 32768,
        organization: "4K x 8",
        packages: ["dip"],
        accessTimeNs: 250,
        voltage: "5V",
        description: "4Kx8 UV EPROM",
        alternatives: ["2732", "AM2732", "TMS2532"],
        yearIntroduced: 1980,
      },
      {
        id: "st-m2764",
        partNumbers: ["M2764", "M2764A"],
        manufacturer: "STMicroelectronics",
        type: "eprom",
        sizeBytes: 8192,
        sizeBits: 65536,
        organization: "8K x 8",
        packages: ["dip"],
        accessTimeNs: 200,
        voltage: "5V",
        description: "8Kx8 UV EPROM",
        alternatives: ["2764", "AM2764", "TMS2564"],
        yearIntroduced: 1981,
      },
      {
        id: "st-m27128",
        partNumbers: ["M27128", "M27128A"],
        manufacturer: "STMicroelectronics",
        type: "eprom",
        sizeBytes: 16384,
        sizeBits: 131072,
        organization: "16K x 8",
        packages: ["dip"],
        accessTimeNs: 150,
        voltage: "5V",
        description: "16Kx8 UV EPROM",
        alternatives: ["27128", "AM27128", "TMS27128"],
        yearIntroduced: 1983,
      },
      {
        id: "st-m27256",
        partNumbers: ["M27256", "M27C256"],
        manufacturer: "STMicroelectronics",
        type: "eprom",
        sizeBytes: 32768,
        sizeBits: 262144,
        organization: "32K x 8",
        packages: ["dip"],
        accessTimeNs: 120,
        voltage: "5V",
        description: "32Kx8 UV EPROM",
        alternatives: ["27256", "AM27256", "TMS27256"],
        yearIntroduced: 1985,
      },
      {
        id: "st-m27512",
        partNumbers: ["M27512", "M27C512"],
        manufacturer: "STMicroelectronics",
        type: "eprom",
        sizeBytes: 65536,
        sizeBits: 524288,
        organization: "64K x 8",
        packages: ["dip"],
        accessTimeNs: 100,
        voltage: "5V",
        description: "64Kx8 UV EPROM",
        alternatives: ["27512", "AM27512", "TMS27512"],
        yearIntroduced: 1986,
      },
      {
        id: "st-m27c1001",
        partNumbers: ["M27C1001", "M27C1001A"],
        manufacturer: "STMicroelectronics",
        type: "eprom",
        sizeBytes: 131072,
        sizeBits: 1048576,
        organization: "128K x 8",
        packages: ["dip", "plcc"],
        accessTimeNs: 80,
        voltage: "5V",
        description: "128Kx8 (1Mbit) UV EPROM",
        alternatives: ["27C010", "AM27C010"],
        yearIntroduced: 1988,
      },
      {
        id: "st-m29f010",
        partNumbers: ["M29F010", "M29F010B"],
        manufacturer: "STMicroelectronics",
        type: "flash",
        sizeBytes: 131072,
        sizeBits: 1048576,
        organization: "128K x 8",
        packages: ["dip", "plcc"],
        accessTimeNs: 70,
        voltage: "5V",
        description: "128Kx8 (1Mbit) Flash memory",
        commonUses: ["BIOS", "firmware storage"],
        alternatives: ["AM29F010", "AT29F010"],
        yearIntroduced: 1991,
      },
    ],
  },

  // ============================================================================
  // Atmel (now Microchip)
  // ============================================================================
  {
    id: "atmel",
    name: "Atmel (Microchip)",
    country: "USA",
    chips: [
      {
        id: "atmel-at28c16",
        partNumbers: ["AT28C16", "AT28C16E"],
        manufacturer: "Atmel",
        type: "eeprom",
        sizeBytes: 2048,
        sizeBits: 16384,
        organization: "2K x 8",
        packages: ["dip"],
        accessTimeNs: 150,
        voltage: "5V",
        description: "2Kx8 EEPROM - very popular for DIY projects",
        commonUses: ["Ben Eater 6502 computer", "small firmware"],
        alternatives: ["28C16", "X28C16"],
        yearIntroduced: 1989,
      },
      {
        id: "atmel-at28c64",
        partNumbers: ["AT28C64", "AT28C64B"],
        manufacturer: "Atmel",
        type: "eeprom",
        sizeBytes: 8192,
        sizeBits: 65536,
        organization: "8K x 8",
        packages: ["dip"],
        accessTimeNs: 150,
        voltage: "5V",
        description: "8Kx8 EEPROM - pin compatible with 2764",
        commonUses: ["DIY computers", "embedded systems"],
        alternatives: ["28C64", "X28C64"],
        yearIntroduced: 1990,
      },
      {
        id: "atmel-at28c256",
        partNumbers: ["AT28C256", "AT28C256F"],
        manufacturer: "Atmel",
        type: "eeprom",
        sizeBytes: 32768,
        sizeBits: 262144,
        organization: "32K x 8",
        packages: ["dip"],
        accessTimeNs: 150,
        voltage: "5V",
        description: "32Kx8 EEPROM - commonly used in retro projects",
        commonUses: ["DIY computers", "ROM replacements", "Ben Eater projects"],
        alternatives: ["28C256", "X28C256"],
        yearIntroduced: 1991,
      },
      {
        id: "atmel-at29c256",
        partNumbers: ["AT29C256"],
        manufacturer: "Atmel",
        type: "flash",
        sizeBytes: 32768,
        sizeBits: 262144,
        organization: "32K x 8",
        packages: ["dip"],
        accessTimeNs: 70,
        voltage: "5V",
        description: "32Kx8 Flash memory with page write",
        commonUses: ["ROM replacements", "firmware storage"],
        alternatives: ["SST29EE020"],
        yearIntroduced: 1993,
      },
      {
        id: "atmel-at29c010",
        partNumbers: ["AT29C010", "AT29C010A"],
        manufacturer: "Atmel",
        type: "flash",
        sizeBytes: 131072,
        sizeBits: 1048576,
        organization: "128K x 8",
        packages: ["dip", "plcc"],
        accessTimeNs: 70,
        voltage: "5V",
        description: "128Kx8 (1Mbit) Flash memory with page write",
        commonUses: ["BIOS upgrades", "large firmware"],
        alternatives: ["SST29EE010"],
        yearIntroduced: 1993,
      },
      {
        id: "atmel-at29c020",
        partNumbers: ["AT29C020"],
        manufacturer: "Atmel",
        type: "flash",
        sizeBytes: 262144,
        sizeBits: 2097152,
        organization: "256K x 8",
        packages: ["dip", "plcc"],
        accessTimeNs: 70,
        voltage: "5V",
        description: "256Kx8 (2Mbit) Flash memory",
        commonUses: ["BIOS", "game cartridges"],
        alternatives: ["SST29EE020"],
        yearIntroduced: 1994,
      },
    ],
  },

  // ============================================================================
  // Winbond
  // ============================================================================
  {
    id: "winbond",
    name: "Winbond",
    country: "Taiwan",
    chips: [
      {
        id: "winbond-w27c512",
        partNumbers: ["W27C512", "W27E512"],
        manufacturer: "Winbond",
        type: "eprom",
        sizeBytes: 65536,
        sizeBits: 524288,
        organization: "64K x 8",
        packages: ["dip"],
        accessTimeNs: 100,
        voltage: "5V",
        description: "64Kx8 EPROM/EEPROM - electrically erasable variant available",
        commonUses: ["ROM replacements", "retro computing"],
        alternatives: ["27512", "27C512"],
        yearIntroduced: 1990,
      },
      {
        id: "winbond-w27c010",
        partNumbers: ["W27C010", "W27E010"],
        manufacturer: "Winbond",
        type: "eprom",
        sizeBytes: 131072,
        sizeBits: 1048576,
        organization: "128K x 8",
        packages: ["dip", "plcc"],
        accessTimeNs: 70,
        voltage: "5V",
        description: "128Kx8 (1Mbit) EPROM/EEPROM",
        commonUses: ["BIOS", "large ROM images"],
        alternatives: ["27C010", "M27C1001"],
        yearIntroduced: 1992,
      },
      {
        id: "winbond-w29c020",
        partNumbers: ["W29C020", "W29C020C"],
        manufacturer: "Winbond",
        type: "flash",
        sizeBytes: 262144,
        sizeBits: 2097152,
        organization: "256K x 8",
        packages: ["dip", "plcc"],
        accessTimeNs: 70,
        voltage: "5V",
        description: "256Kx8 (2Mbit) Flash memory - popular in BIOS",
        commonUses: ["PC BIOS", "motherboard firmware"],
        alternatives: ["AT29C020", "SST29EE020"],
        yearIntroduced: 1994,
      },
      {
        id: "winbond-w29c040",
        partNumbers: ["W29C040"],
        manufacturer: "Winbond",
        type: "flash",
        sizeBytes: 524288,
        sizeBits: 4194304,
        organization: "512K x 8",
        packages: ["dip", "plcc"],
        accessTimeNs: 70,
        voltage: "5V",
        description: "512Kx8 (4Mbit) Flash memory",
        commonUses: ["PC BIOS", "large firmware images"],
        alternatives: ["AM29F040", "SST39SF040"],
        yearIntroduced: 1995,
      },
    ],
  },

  // ============================================================================
  // SST (Silicon Storage Technology, now Microchip)
  // ============================================================================
  {
    id: "sst",
    name: "SST (Microchip)",
    country: "USA",
    chips: [
      {
        id: "sst-sst27sf512",
        partNumbers: ["SST27SF512"],
        manufacturer: "SST",
        type: "flash",
        sizeBytes: 65536,
        sizeBits: 524288,
        organization: "64K x 8",
        packages: ["dip", "plcc"],
        accessTimeNs: 70,
        voltage: "5V",
        description: "64Kx8 SuperFlash - very popular in retro computing",
        commonUses: ["ROM replacements", "BIOS upgrades", "game cartridges"],
        alternatives: ["27C512", "W27C512"],
        yearIntroduced: 1995,
      },
      {
        id: "sst-sst39sf010",
        partNumbers: ["SST39SF010", "SST39SF010A"],
        manufacturer: "SST",
        type: "flash",
        sizeBytes: 131072,
        sizeBits: 1048576,
        organization: "128K x 8",
        packages: ["dip", "plcc"],
        accessTimeNs: 70,
        voltage: "5V",
        description: "128Kx8 (1Mbit) SuperFlash - 5V only, sector erase",
        commonUses: ["BIOS", "embedded systems"],
        alternatives: ["AM29F010", "AT29C010"],
        yearIntroduced: 1996,
      },
      {
        id: "sst-sst39sf020",
        partNumbers: ["SST39SF020", "SST39SF020A"],
        manufacturer: "SST",
        type: "flash",
        sizeBytes: 262144,
        sizeBits: 2097152,
        organization: "256K x 8",
        packages: ["dip", "plcc"],
        accessTimeNs: 70,
        voltage: "5V",
        description: "256Kx8 (2Mbit) SuperFlash",
        commonUses: ["BIOS", "firmware storage"],
        alternatives: ["AM29F020", "AT29C020"],
        yearIntroduced: 1996,
      },
      {
        id: "sst-sst39sf040",
        partNumbers: ["SST39SF040"],
        manufacturer: "SST",
        type: "flash",
        sizeBytes: 524288,
        sizeBits: 4194304,
        organization: "512K x 8",
        packages: ["dip", "plcc"],
        accessTimeNs: 70,
        voltage: "5V",
        description: "512Kx8 (4Mbit) SuperFlash",
        commonUses: ["PC BIOS", "large firmware"],
        alternatives: ["AM29F040", "W29C040"],
        yearIntroduced: 1997,
      },
    ],
  },

  // ============================================================================
  // Hitachi (now Renesas)
  // ============================================================================
  {
    id: "hitachi",
    name: "Hitachi (Renesas)",
    country: "Japan",
    chips: [
      {
        id: "hitachi-hn462716",
        partNumbers: ["HN462716", "HN462716G"],
        manufacturer: "Hitachi",
        type: "eprom",
        sizeBytes: 2048,
        sizeBits: 16384,
        organization: "2K x 8",
        packages: ["dip"],
        accessTimeNs: 450,
        voltage: "5V",
        description: "2Kx8 UV EPROM - high quality Japanese production",
        commonUses: ["Japanese computers", "arcade games"],
        alternatives: ["2716", "TMS2716"],
        yearIntroduced: 1978,
      },
      {
        id: "hitachi-hn462732",
        partNumbers: ["HN462732", "HN462732G"],
        manufacturer: "Hitachi",
        type: "eprom",
        sizeBytes: 4096,
        sizeBits: 32768,
        organization: "4K x 8",
        packages: ["dip"],
        accessTimeNs: 250,
        voltage: "5V",
        description: "4Kx8 UV EPROM",
        alternatives: ["2732", "TMS2532"],
        yearIntroduced: 1980,
      },
      {
        id: "hitachi-hn4827128",
        partNumbers: ["HN4827128", "HN4827128G"],
        manufacturer: "Hitachi",
        type: "eprom",
        sizeBytes: 16384,
        sizeBits: 131072,
        organization: "16K x 8",
        packages: ["dip"],
        accessTimeNs: 150,
        voltage: "5V",
        description: "16Kx8 UV EPROM",
        alternatives: ["27128", "TMS27128"],
        yearIntroduced: 1983,
      },
      {
        id: "hitachi-hn27256",
        partNumbers: ["HN27256", "HN27256G"],
        manufacturer: "Hitachi",
        type: "eprom",
        sizeBytes: 32768,
        sizeBits: 262144,
        organization: "32K x 8",
        packages: ["dip"],
        accessTimeNs: 120,
        voltage: "5V",
        description: "32Kx8 UV EPROM",
        commonUses: ["MSX computers", "PC-88/98 series"],
        alternatives: ["27256", "TMS27256"],
        yearIntroduced: 1985,
      },
    ],
  },

  // ============================================================================
  // National Semiconductor
  // ============================================================================
  {
    id: "national",
    name: "National Semiconductor",
    country: "USA",
    chips: [
      {
        id: "national-nm2716",
        partNumbers: ["NM2716", "NMC2716"],
        manufacturer: "National Semiconductor",
        type: "eprom",
        sizeBytes: 2048,
        sizeBits: 16384,
        organization: "2K x 8",
        packages: ["dip"],
        accessTimeNs: 450,
        voltage: "5V",
        description: "2Kx8 UV EPROM",
        alternatives: ["2716", "TMS2716"],
        yearIntroduced: 1977,
      },
      {
        id: "national-nm2732",
        partNumbers: ["NM2732", "NMC2732"],
        manufacturer: "National Semiconductor",
        type: "eprom",
        sizeBytes: 4096,
        sizeBits: 32768,
        organization: "4K x 8",
        packages: ["dip"],
        accessTimeNs: 250,
        voltage: "5V",
        description: "4Kx8 UV EPROM",
        alternatives: ["2732", "TMS2532"],
        yearIntroduced: 1979,
      },
      {
        id: "national-nm27c64",
        partNumbers: ["NM27C64", "NMC27C64"],
        manufacturer: "National Semiconductor",
        type: "eprom",
        sizeBytes: 8192,
        sizeBits: 65536,
        organization: "8K x 8",
        packages: ["dip"],
        accessTimeNs: 200,
        voltage: "5V",
        description: "8Kx8 CMOS UV EPROM",
        alternatives: ["27C64", "M27C64"],
        yearIntroduced: 1982,
      },
    ],
  },

  // ============================================================================
  // Fujitsu
  // ============================================================================
  {
    id: "fujitsu",
    name: "Fujitsu",
    country: "Japan",
    chips: [
      {
        id: "fujitsu-mbm2716",
        partNumbers: ["MBM2716", "MB8516"],
        manufacturer: "Fujitsu",
        type: "eprom",
        sizeBytes: 2048,
        sizeBits: 16384,
        organization: "2K x 8",
        packages: ["dip"],
        accessTimeNs: 450,
        voltage: "5V",
        description: "2Kx8 UV EPROM",
        alternatives: ["2716", "HN462716"],
        yearIntroduced: 1978,
      },
      {
        id: "fujitsu-mbm27128",
        partNumbers: ["MBM27128", "MB27128"],
        manufacturer: "Fujitsu",
        type: "eprom",
        sizeBytes: 16384,
        sizeBits: 131072,
        organization: "16K x 8",
        packages: ["dip"],
        accessTimeNs: 150,
        voltage: "5V",
        description: "16Kx8 UV EPROM",
        alternatives: ["27128", "HN4827128"],
        yearIntroduced: 1983,
      },
      {
        id: "fujitsu-mbm27256",
        partNumbers: ["MBM27256", "MB27C256"],
        manufacturer: "Fujitsu",
        type: "eprom",
        sizeBytes: 32768,
        sizeBits: 262144,
        organization: "32K x 8",
        packages: ["dip"],
        accessTimeNs: 120,
        voltage: "5V",
        description: "32Kx8 UV EPROM",
        commonUses: ["FM-7/77 computers", "Japanese arcade games"],
        alternatives: ["27256", "HN27256"],
        yearIntroduced: 1985,
      },
    ],
  },

  // ============================================================================
  // Microchip
  // ============================================================================
  {
    id: "microchip",
    name: "Microchip",
    country: "USA",
    chips: [
      {
        id: "microchip-27c16",
        partNumbers: ["27C16"],
        manufacturer: "Microchip",
        type: "eprom",
        sizeBytes: 2048,
        sizeBits: 16384,
        organization: "2K x 8",
        packages: ["dip"],
        accessTimeNs: 200,
        voltage: "5V",
        description: "2Kx8 CMOS UV EPROM",
        alternatives: ["2716", "27C16A"],
        yearIntroduced: 1990,
      },
      {
        id: "microchip-27c64",
        partNumbers: ["27C64"],
        manufacturer: "Microchip",
        type: "eprom",
        sizeBytes: 8192,
        sizeBits: 65536,
        organization: "8K x 8",
        packages: ["dip"],
        accessTimeNs: 150,
        voltage: "5V",
        description: "8Kx8 CMOS UV EPROM",
        alternatives: ["2764", "27C64A"],
        yearIntroduced: 1990,
      },
      {
        id: "microchip-27c256",
        partNumbers: ["27C256"],
        manufacturer: "Microchip",
        type: "eprom",
        sizeBytes: 32768,
        sizeBits: 262144,
        organization: "32K x 8",
        packages: ["dip"],
        accessTimeNs: 100,
        voltage: "5V",
        description: "32Kx8 CMOS UV EPROM",
        alternatives: ["27256", "M27C256"],
        yearIntroduced: 1991,
      },
    ],
  },
];

// ============================================================================
// Flattened Arrays and Lookup Functions
// ============================================================================

/** All ROM chips (flattened from all manufacturers) */
export const GENERAL_ROM_CHIPS: GeneralRomChip[] = ROM_CHIP_MANUFACTURERS.flatMap(
  (m) => m.chips
);

/** Map for fast chip lookup by ID */
const chipById = new Map(GENERAL_ROM_CHIPS.map((c) => [c.id, c]));

/**
 * Get chip by ID
 */
export function getGeneralRomChipById(id: string): GeneralRomChip | undefined {
  return chipById.get(id);
}

/**
 * Get all ROM chip manufacturer names
 */
export function getAllGeneralRomChipManufacturers(): string[] {
  return ROM_CHIP_MANUFACTURERS.map((m) => m.name).sort();
}

/**
 * Get chips grouped by manufacturer
 */
export function getGeneralRomChipsByManufacturer(): Record<
  string,
  GeneralRomChip[]
> {
  const grouped: Record<string, GeneralRomChip[]> = {};
  for (const manufacturer of ROM_CHIP_MANUFACTURERS) {
    grouped[manufacturer.name] = manufacturer.chips;
  }
  return grouped;
}

/**
 * Get chips by type
 */
export function getGeneralRomChipsByType(type: RomChipType): GeneralRomChip[] {
  return GENERAL_ROM_CHIPS.filter((c) => c.type === type);
}

/**
 * Get chips by size (in bytes)
 */
export function getGeneralRomChipsBySize(sizeBytes: number): GeneralRomChip[] {
  return GENERAL_ROM_CHIPS.filter((c) => c.sizeBytes === sizeBytes);
}

/**
 * Get common chip sizes
 */
export function getCommonChipSizes(): { bytes: number; label: string }[] {
  return [
    { bytes: 2048, label: "2KB (16Kbit)" },
    { bytes: 4096, label: "4KB (32Kbit)" },
    { bytes: 8192, label: "8KB (64Kbit)" },
    { bytes: 16384, label: "16KB (128Kbit)" },
    { bytes: 32768, label: "32KB (256Kbit)" },
    { bytes: 65536, label: "64KB (512Kbit)" },
    { bytes: 131072, label: "128KB (1Mbit)" },
    { bytes: 262144, label: "256KB (2Mbit)" },
    { bytes: 524288, label: "512KB (4Mbit)" },
  ];
}

/**
 * Find chips that match a given file size
 */
export function findChipsMatchingSize(fileSize: number): GeneralRomChip[] {
  return GENERAL_ROM_CHIPS.filter((c) => c.sizeBytes === fileSize);
}

/**
 * Format chip size for display
 */
export function formatChipSize(sizeBytes: number): string {
  if (sizeBytes < 1024) {
    return `${sizeBytes} bytes`;
  } else if (sizeBytes < 1024 * 1024) {
    return `${sizeBytes / 1024}KB`;
  } else {
    return `${sizeBytes / (1024 * 1024)}MB`;
  }
}

/**
 * Get chip type display name
 */
export function getChipTypeName(type: RomChipType): string {
  switch (type) {
    case "mask-rom":
      return "Mask ROM";
    case "prom":
      return "PROM";
    case "eprom":
      return "EPROM";
    case "eeprom":
      return "EEPROM";
    case "flash":
      return "Flash";
    case "nvram":
      return "NVRAM";
    default:
      return type;
  }
}
