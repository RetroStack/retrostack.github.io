/**
 * GENERATED FILE - do not edit by hand.
 *
 * Seeded by scripts/catalog/generateCatalog.ts from
 * research/WebGAL/lists/unified_ic_catalog.json; provenance confirmations
 * are stamped by scripts/catalog/confirmComponent.ts. Regenerating overwrites
 * everything except sections whose provenance an operator confirmed.
 */
import type { ComponentEntry } from "@/resources/catalog/lib/types";

export const DRAM_COMPONENTS: ComponentEntry[] = [
  {
    "slug": "1103",
    "id": "1103",
    "kind": "part",
    "category": "dram",
    "subcategory": "1K DRAM",
    "technology": "DRAM",
    "description": "Famous early DRAM used in 1970s systems",
    "partNumbers": [
      {
        "part": "1103",
        "manufacturer": "Generic"
      },
      {
        "part": "MK1103",
        "manufacturer": "Mostek"
      },
      {
        "part": "MK1103",
        "manufacturer": "SGS-Thomson"
      },
      {
        "part": "MK1103",
        "manufacturer": "STMicroelectronics"
      },
      {
        "part": "TMS1103",
        "manufacturer": "Texas Instruments"
      },
      {
        "part": "MCM1103",
        "manufacturer": "Motorola"
      },
      {
        "part": "MCM1103",
        "manufacturer": "ON Semiconductor"
      },
      {
        "part": "UPD1103",
        "manufacturer": "NEC"
      },
      {
        "part": "UPD1103",
        "manufacturer": "Renesas"
      },
      {
        "part": "HM1103",
        "manufacturer": "Hitachi"
      },
      {
        "part": "HM1103",
        "manufacturer": "Renesas"
      },
      {
        "part": "MB1103",
        "manufacturer": "Fujitsu"
      },
      {
        "part": "MB1103",
        "manufacturer": "Spansion"
      },
      {
        "part": "KM1103",
        "manufacturer": "Samsung"
      },
      {
        "part": "MT1103",
        "manufacturer": "Micron"
      },
      {
        "part": "HY1103",
        "manufacturer": "Hyundai"
      },
      {
        "part": "HY1103",
        "manufacturer": "Hynix"
      },
      {
        "part": "HY1103",
        "manufacturer": "SK Hynix"
      },
      {
        "part": "TC1103",
        "manufacturer": "Toshiba"
      },
      {
        "part": "AM1103",
        "manufacturer": "AMD"
      },
      {
        "part": "AM1103",
        "manufacturer": "Spansion"
      },
      {
        "part": "M5K1103",
        "manufacturer": "Mitsubishi"
      },
      {
        "part": "M5K1103",
        "manufacturer": "Renesas"
      },
      {
        "part": "GM1103",
        "manufacturer": "Goldstar"
      },
      {
        "part": "GM1103",
        "manufacturer": "LG Semicon"
      },
      {
        "part": "GM1103",
        "manufacturer": "Hynix"
      }
    ],
    "era": "1970–1974",
    "organization": "1Kx1",
    "capacityBits": 1024,
    "pinCount": 18,
    "packages": [
      "DIP-18"
    ],
    "datasheets": [
      {
        "url": "https://www.alldatasheet.com/view.jsp?Searchword=1103"
      },
      {
        "url": "https://www.datasheetarchive.com/1103-datasheet.html"
      },
      {
        "url": "https://archive.org/search?query=1103%20datasheet"
      }
    ],
    "replacements": [
      {
        "part": "1103A",
        "kind": "drop-in",
        "note": "improved grade, relaxed timing"
      },
      {
        "part": "MK4027-class + redesign",
        "kind": "functional",
        "note": "any later DRAM needs interface redesign"
      }
    ],
    "provenance": {
      "description": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "unified_ic_catalog.json"
      },
      "pinout": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "unified_ic_catalog.json"
      },
      "specs": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "unified_ic_catalog.json"
      },
      "datasheets": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "download-report.json"
      },
      "howItWorks": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "hand-authored memory reference (verify against datasheet)"
      },
      "replacements": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "hand-authored replacement guidance"
      }
    },
    "pinout": [
      "VDD",
      "CENABLE",
      "R/W",
      "VCC",
      "DOUT",
      "A0",
      "A1",
      "A2",
      "VSS",
      "A3",
      "A4",
      "PRECHARGE",
      "A5",
      "A6",
      "A7",
      "A8",
      "A9",
      "DIN"
    ],
    "specs": [
      {
        "label": "Supply voltage",
        "value": "multi-rail (early DRAM era)"
      },
      {
        "label": "Speed",
        "value": "~300–500ns"
      },
      {
        "label": "Era",
        "value": "1970–1974"
      },
      {
        "label": "Packages",
        "value": "DIP-18"
      }
    ],
    "howItWorks": "The chip that killed core memory: Intel's 1K×1 PMOS DRAM (1970), the first commercially successful dynamic RAM. Three-ish supply arrangement, sub-milliwatt-per-bit storage on leaky capacitors, and an unforgiving interface - level-shifted clocks, precharge discipline and 2 ms refresh - that made early 1103 boards a black art.\n\nMainframe and minicomputer memory boards carried them by the hundred. Restoration means period-correct support circuitry; there is no drop-in modern part."
  },
  {
    "slug": "1103a",
    "id": "1103A",
    "kind": "part",
    "category": "dram",
    "subcategory": "1K DRAM",
    "technology": "DRAM",
    "description": "Improved version of 1103 with better refresh",
    "partNumbers": [
      {
        "part": "1103A",
        "manufacturer": "Generic"
      },
      {
        "part": "MK1103A",
        "manufacturer": "Mostek"
      },
      {
        "part": "MK1103A",
        "manufacturer": "SGS-Thomson"
      },
      {
        "part": "MK1103A",
        "manufacturer": "STMicroelectronics"
      },
      {
        "part": "TMS1103A",
        "manufacturer": "Texas Instruments"
      },
      {
        "part": "MCM1103A",
        "manufacturer": "Motorola"
      },
      {
        "part": "MCM1103A",
        "manufacturer": "ON Semiconductor"
      },
      {
        "part": "UPD1103A",
        "manufacturer": "NEC"
      },
      {
        "part": "UPD1103A",
        "manufacturer": "Renesas"
      },
      {
        "part": "HM1103A",
        "manufacturer": "Hitachi"
      },
      {
        "part": "HM1103A",
        "manufacturer": "Renesas"
      },
      {
        "part": "MB1103A",
        "manufacturer": "Fujitsu"
      },
      {
        "part": "MB1103A",
        "manufacturer": "Spansion"
      },
      {
        "part": "KM1103A",
        "manufacturer": "Samsung"
      },
      {
        "part": "MT1103A",
        "manufacturer": "Micron"
      },
      {
        "part": "HY1103A",
        "manufacturer": "Hyundai"
      },
      {
        "part": "HY1103A",
        "manufacturer": "Hynix"
      },
      {
        "part": "HY1103A",
        "manufacturer": "SK Hynix"
      },
      {
        "part": "TC1103A",
        "manufacturer": "Toshiba"
      },
      {
        "part": "AM1103A",
        "manufacturer": "AMD"
      },
      {
        "part": "AM1103A",
        "manufacturer": "Spansion"
      },
      {
        "part": "M5K1103A",
        "manufacturer": "Mitsubishi"
      },
      {
        "part": "M5K1103A",
        "manufacturer": "Renesas"
      },
      {
        "part": "GM1103A",
        "manufacturer": "Goldstar"
      },
      {
        "part": "GM1103A",
        "manufacturer": "LG Semicon"
      },
      {
        "part": "GM1103A",
        "manufacturer": "Hynix"
      }
    ],
    "era": "1971–1975",
    "organization": "1Kx1",
    "capacityBits": 1024,
    "pinCount": 18,
    "packages": [
      "DIP-18"
    ],
    "datasheets": [
      {
        "url": "https://www.alldatasheet.com/view.jsp?Searchword=1103A"
      },
      {
        "url": "https://www.datasheetarchive.com/1103A-datasheet.html"
      },
      {
        "url": "https://archive.org/search?query=1103A%20datasheet"
      }
    ],
    "replacements": [
      {
        "part": "1103",
        "kind": "drop-in",
        "note": "original grade, tighter margins"
      }
    ],
    "provenance": {
      "description": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "unified_ic_catalog.json"
      },
      "pinout": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "unified_ic_catalog.json"
      },
      "specs": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "unified_ic_catalog.json"
      },
      "datasheets": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "download-report.json"
      },
      "howItWorks": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "hand-authored memory reference (verify against datasheet)"
      },
      "replacements": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "hand-authored replacement guidance"
      }
    },
    "pinout": [
      "VDD",
      "CENABLE",
      "R/W",
      "VCC",
      "DOUT",
      "A0",
      "A1",
      "A2",
      "VSS",
      "A3",
      "A4",
      "PRECHARGE",
      "A5",
      "A6",
      "A7",
      "A8",
      "A9",
      "DIN"
    ],
    "specs": [
      {
        "label": "Supply voltage",
        "value": "multi-rail (+16V/-9V)"
      },
      {
        "label": "Speed",
        "value": "~300–500ns"
      },
      {
        "label": "Era",
        "value": "1971–1975"
      },
      {
        "label": "Packages",
        "value": "DIP-18"
      }
    ],
    "howItWorks": "The improved 1103: same 1K×1 PMOS design with better margins and refresh behaviour - what most surviving 1103 boards actually carry.\n\nSee the 1103 entry; the A grade eased the timing pain without changing the interface."
  },
  {
    "slug": "mk4027",
    "id": "MK4027",
    "kind": "part",
    "category": "dram",
    "subcategory": "4K DRAM",
    "technology": "DRAM",
    "description": "Early 4K generation (varies by vendor)",
    "partNumbers": [
      {
        "part": "MK4027",
        "manufacturer": "Mostek"
      },
      {
        "part": "MK4027",
        "manufacturer": "SGS-Thomson"
      },
      {
        "part": "MK4027",
        "manufacturer": "STMicroelectronics"
      }
    ],
    "era": "mid-1970s",
    "organization": "4Kx1",
    "capacityBits": 4096,
    "pinCount": 18,
    "packages": [
      "DIP-18"
    ],
    "datasheets": [
      {
        "url": "https://www.alldatasheet.com/view.jsp?Searchword=MK4027"
      },
      {
        "url": "https://www.datasheetarchive.com/MK4027-datasheet.html"
      },
      {
        "url": "https://archive.org/search?query=MK4027%20datasheet"
      }
    ],
    "replacements": [
      {
        "part": "MK4096",
        "kind": "functional",
        "note": "Mostek sibling generation"
      },
      {
        "part": "4116 + rail check",
        "kind": "functional",
        "note": "next generation, same rails, 4× density"
      }
    ],
    "provenance": {
      "description": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "unified_ic_catalog.json"
      },
      "pinout": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "unified_ic_catalog.json"
      },
      "specs": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "unified_ic_catalog.json"
      },
      "datasheets": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "download-report.json"
      },
      "howItWorks": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "hand-authored memory reference (verify against datasheet)"
      },
      "replacements": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "hand-authored replacement guidance"
      }
    },
    "pinout": [
      "A5",
      "DIN",
      "WE",
      "RAS",
      "A0",
      "A2",
      "A1",
      "VDD",
      "VCC",
      "VBB",
      "A4",
      "A3",
      "A6",
      "DOUT",
      "CAS",
      "VSS",
      "REFRESH",
      "A7"
    ],
    "specs": [
      {
        "label": "Supply voltage",
        "value": "often multi-rail / early variants"
      },
      {
        "label": "Speed",
        "value": "~250–450ns"
      },
      {
        "label": "Era",
        "value": "mid-1970s"
      },
      {
        "label": "Packages",
        "value": "DIP-18"
      }
    ],
    "howItWorks": "4K×1 DRAM of the first NMOS generation (Mostek's 16-pin design): the part that established the multiplexed RAS/CAS address scheme every later DRAM copied - 12 address bits through 6 pins.\n\nLike all classic DRAMs it multiplexes its address: the row half is latched by /RAS falling, the column half by /CAS, halving the address pins. Each bit is a capacitor that leaks, so every row must be refreshed within the retention window (2 ms on early parts, 4 ms later) - by normal accesses, /RAS-only refresh cycles from the system's refresh logic, or (on later generations) CAS-before-RAS refresh with the on-chip row counter. Runs on the era's three rails (+12/+5/-5).\n\nThe 4K generation fed mid-70s minis and the first memory-rich micros."
  },
  {
    "slug": "mk4006",
    "id": "MK4006",
    "kind": "part",
    "category": "dram",
    "subcategory": "4K DRAM",
    "technology": "DRAM",
    "description": "Early Mostek 4K DRAM with separate I/O",
    "notes": "Non-multiplexed 22-pin 4K DRAM. Uses 12 address lines (A0-A11), separate DIN/DOUT, CE, WE, and multi-rail power. Consult Mostek databook for exact pinout.",
    "partNumbers": [
      {
        "part": "MK4006",
        "manufacturer": "Mostek"
      },
      {
        "part": "MK4006",
        "manufacturer": "SGS-Thomson"
      },
      {
        "part": "MK4006",
        "manufacturer": "STMicroelectronics"
      }
    ],
    "era": "mid-1970s",
    "organization": "4Kx1",
    "capacityBits": 4096,
    "pinCount": 22,
    "packages": [
      "DIP-22"
    ],
    "datasheets": [
      {
        "url": "https://www.alldatasheet.com/view.jsp?Searchword=MK4006"
      },
      {
        "url": "https://www.datasheetarchive.com/MK4006-datasheet.html"
      },
      {
        "url": "https://archive.org/search?query=MK4006%20datasheet"
      }
    ],
    "replacements": [
      {
        "part": "MK4027",
        "kind": "functional",
        "note": "the multiplexed successor"
      }
    ],
    "provenance": {
      "description": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "unified_ic_catalog.json"
      },
      "specs": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "unified_ic_catalog.json"
      },
      "datasheets": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "download-report.json"
      },
      "howItWorks": {
        "status": "unconfirmed",
        "confidence": "low",
        "source": "hand-authored memory reference (verify against datasheet)"
      },
      "replacements": {
        "status": "unconfirmed",
        "confidence": "low",
        "source": "hand-authored replacement guidance"
      }
    },
    "specs": [
      {
        "label": "Supply voltage",
        "value": "multi-rail"
      },
      {
        "label": "Speed",
        "value": "~300–400ns"
      },
      {
        "label": "Era",
        "value": "mid-1970s"
      },
      {
        "label": "Packages",
        "value": "DIP-22"
      }
    ],
    "howItWorks": "Early Mostek 4K DRAM with separate data in/out and pre-multiplex addressing lineage - the generation before the 4027's multiplexed scheme settled the standard.\n\nMet on the earliest DRAM boards; interface details per datasheet."
  },
  {
    "slug": "mm5260",
    "id": "MM5260",
    "kind": "part",
    "category": "dram",
    "subcategory": "4K DRAM",
    "technology": "DRAM",
    "description": "National Semi 4K DRAM, used in early microcomputers",
    "notes": "Non-multiplexed 22-pin 4K DRAM. Pin-compatible with Intel 2107. Uses 12 address lines, separate DIN/DOUT, CE, WE, and 3-rail power.",
    "partNumbers": [
      {
        "part": "MM5260",
        "manufacturer": "National Semiconductor"
      },
      {
        "part": "MM5260",
        "manufacturer": "Texas Instruments"
      }
    ],
    "era": "mid-1970s",
    "organization": "4Kx1",
    "capacityBits": 4096,
    "pinCount": 22,
    "packages": [
      "DIP-22"
    ],
    "datasheets": [
      {
        "url": "https://archive.org/stream/1980NationalMemoryDataBook/1980_National_Memory_Data_Book_djvu.txt"
      },
      {
        "url": "https://www.alldatasheet.com/view.jsp?Searchword=MM5260"
      },
      {
        "url": "https://www.datasheetarchive.com/MM5260-datasheet.html"
      },
      {
        "url": "https://archive.org/search?query=MM5260%20datasheet"
      }
    ],
    "replacements": [
      {
        "part": "MM5270",
        "kind": "functional",
        "note": "National's improved 4K"
      }
    ],
    "provenance": {
      "description": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "unified_ic_catalog.json"
      },
      "specs": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "unified_ic_catalog.json"
      },
      "datasheets": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "download-report.json"
      },
      "howItWorks": {
        "status": "unconfirmed",
        "confidence": "low",
        "source": "hand-authored memory reference (verify against datasheet)"
      },
      "replacements": {
        "status": "unconfirmed",
        "confidence": "low",
        "source": "hand-authored replacement guidance"
      }
    },
    "specs": [
      {
        "label": "Supply voltage",
        "value": "+5V/+12V/-5V"
      },
      {
        "label": "Speed",
        "value": "~250–400ns"
      },
      {
        "label": "Era",
        "value": "mid-1970s"
      },
      {
        "label": "Packages",
        "value": "DIP-22"
      }
    ],
    "howItWorks": "National Semiconductor 4K×1 DRAM of the early generation, present in first-wave microcomputer and terminal memory.\n\nLike all classic DRAMs it multiplexes its address: the row half is latched by /RAS falling, the column half by /CAS, halving the address pins. Each bit is a capacitor that leaks, so every row must be refreshed within the retention window (2 ms on early parts, 4 ms later) - by normal accesses, /RAS-only refresh cycles from the system's refresh logic, or (on later generations) CAS-before-RAS refresh with the on-chip row counter."
  },
  {
    "slug": "mm5270",
    "id": "MM5270",
    "kind": "part",
    "category": "dram",
    "subcategory": "4K DRAM",
    "technology": "DRAM",
    "description": "Improved National Semi 4K DRAM",
    "notes": "Non-multiplexed 22-pin 4K DRAM, improved version of MM5260. Pin-compatible with Intel 2107 family.",
    "partNumbers": [
      {
        "part": "MM5270",
        "manufacturer": "National Semiconductor"
      },
      {
        "part": "MM5270",
        "manufacturer": "Texas Instruments"
      }
    ],
    "era": "mid-1970s",
    "organization": "4Kx1",
    "capacityBits": 4096,
    "pinCount": 22,
    "packages": [
      "DIP-22"
    ],
    "datasheets": [
      {
        "url": "https://archive.org/stream/1980NationalMemoryDataBook/1980_National_Memory_Data_Book_djvu.txt"
      },
      {
        "url": "https://www.alldatasheet.com/view.jsp?Searchword=MM5270"
      },
      {
        "url": "https://www.datasheetarchive.com/MM5270-datasheet.html"
      },
      {
        "url": "https://archive.org/search?query=MM5270%20datasheet"
      }
    ],
    "replacements": [
      {
        "part": "4K-generation class",
        "kind": "functional",
        "note": "per board interface"
      }
    ],
    "provenance": {
      "description": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "unified_ic_catalog.json"
      },
      "specs": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "unified_ic_catalog.json"
      },
      "datasheets": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "download-report.json"
      },
      "howItWorks": {
        "status": "unconfirmed",
        "confidence": "low",
        "source": "hand-authored memory reference (verify against datasheet)"
      },
      "replacements": {
        "status": "unconfirmed",
        "confidence": "low",
        "source": "hand-authored replacement guidance"
      }
    },
    "specs": [
      {
        "label": "Supply voltage",
        "value": "+5V/+12V/-5V"
      },
      {
        "label": "Speed",
        "value": "~250–350ns"
      },
      {
        "label": "Era",
        "value": "mid-1970s"
      },
      {
        "label": "Packages",
        "value": "DIP-22"
      }
    ],
    "howItWorks": "National's improved 4K×1 DRAM generation.\n\nLike all classic DRAMs it multiplexes its address: the row half is latched by /RAS falling, the column half by /CAS, halving the address pins. Each bit is a capacitor that leaks, so every row must be refreshed within the retention window (2 ms on early parts, 4 ms later) - by normal accesses, /RAS-only refresh cycles from the system's refresh logic, or (on later generations) CAS-before-RAS refresh with the on-chip row counter."
  },
  {
    "slug": "2107-i2107",
    "id": "2107 / i2107",
    "kind": "family",
    "category": "dram",
    "subcategory": "2107 (4K DRAM)",
    "technology": "DRAM",
    "description": "Common '2107' footprint in 70s boards",
    "partNumbers": [
      {
        "part": "2107 / i2107",
        "manufacturer": "Generic"
      }
    ],
    "era": "mid-1970s",
    "organization": "4Kx1",
    "capacityBits": 4096,
    "pinCount": 18,
    "packages": [
      "DIP-18"
    ],
    "datasheets": [
      {
        "url": "https://www.alldatasheet.com/view.jsp?Searchword=2107 / I2107"
      },
      {
        "url": "https://archive.org/search?query=2107 / I2107%20datasheet"
      }
    ],
    "replacements": [
      {
        "part": "AM2107",
        "kind": "drop-in",
        "note": "AMD second source"
      },
      {
        "part": "MK4027 + redesign",
        "kind": "functional",
        "note": "the other school needs board changes"
      }
    ],
    "provenance": {
      "description": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "unified_ic_catalog.json"
      },
      "pinout": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "unified_ic_catalog.json"
      },
      "specs": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "unified_ic_catalog.json"
      },
      "datasheets": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "download-report.json"
      },
      "howItWorks": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "hand-authored memory reference (verify against datasheet)"
      },
      "replacements": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "hand-authored replacement guidance"
      }
    },
    "pinout": [
      "A5",
      "DIN",
      "WE",
      "RAS",
      "A0",
      "A2",
      "A1",
      "VDD",
      "VCC",
      "VBB",
      "A4",
      "A3",
      "A6",
      "DOUT",
      "CAS",
      "VSS",
      "REFRESH",
      "A7"
    ],
    "specs": [
      {
        "label": "Supply voltage",
        "value": "typically +5V (many 2107s)"
      },
      {
        "label": "Speed",
        "value": "~200–350ns"
      },
      {
        "label": "Era",
        "value": "mid-1970s"
      },
      {
        "label": "Packages",
        "value": "DIP-18"
      }
    ],
    "howItWorks": "Family bucket: Intel's 2107 4K×1 DRAM (22-pin, unmultiplexed addresses - unlike the Mostek 16-pin school) - the other major 4K design, common on S-100 and Intel-reference boards.\n\nRefresh and three-rail supplies as with the generation; the two 4K pinout schools do not interchange."
  },
  {
    "slug": "am2107",
    "id": "AM2107",
    "kind": "part",
    "category": "dram",
    "subcategory": "2107 (4K DRAM)",
    "technology": "DRAM",
    "description": "AMD second-source style part",
    "partNumbers": [
      {
        "part": "AM2107",
        "manufacturer": "AMD"
      },
      {
        "part": "AM2107",
        "manufacturer": "Spansion"
      }
    ],
    "era": "mid/late-1970s",
    "organization": "4Kx1",
    "capacityBits": 4096,
    "pinCount": 18,
    "packages": [
      "DIP-18"
    ],
    "datasheets": [
      {
        "url": "https://www.alldatasheet.com/view.jsp?Searchword=AM2107"
      },
      {
        "url": "https://www.datasheetarchive.com/AM2107-datasheet.html"
      },
      {
        "url": "https://archive.org/search?query=AM2107%20datasheet"
      }
    ],
    "replacements": [
      {
        "part": "2107 4K×1 class, matching speed",
        "kind": "drop-in"
      }
    ],
    "provenance": {
      "description": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "unified_ic_catalog.json"
      },
      "pinout": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "unified_ic_catalog.json"
      },
      "specs": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "unified_ic_catalog.json"
      },
      "datasheets": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "download-report.json"
      },
      "howItWorks": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "hand-authored memory reference (verify against datasheet)"
      },
      "replacements": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "hand-authored replacement guidance"
      }
    },
    "pinout": [
      "A5",
      "DIN",
      "WE",
      "RAS",
      "A0",
      "A2",
      "A1",
      "VDD",
      "VCC",
      "VBB",
      "A4",
      "A3",
      "A6",
      "DOUT",
      "CAS",
      "VSS",
      "REFRESH",
      "A7"
    ],
    "specs": [
      {
        "label": "Supply voltage",
        "value": "typically +5V"
      },
      {
        "label": "Speed",
        "value": "~200–350ns"
      },
      {
        "label": "Era",
        "value": "mid/late-1970s"
      },
      {
        "label": "Packages",
        "value": "DIP-18"
      }
    ],
    "howItWorks": "AMD's marking of the 2107 4K×1 class.\n\nSee the 2107-i2107 family entry for the generation's behaviour; parts interchange within speed grades."
  },
  {
    "slug": "tms40xx-4k-family",
    "id": "TMS40xx (4K family)",
    "kind": "family",
    "category": "dram",
    "subcategory": "4K DRAM family",
    "technology": "DRAM",
    "description": "TI had multiple 4K DRAM families; check datasheet for pin/supply",
    "notes": "TI 4K DRAM family. TMS4030 uses 18-pin multiplexed addressing. Pinout varies by variant (TMS4030, TMS4060, etc.). Consult specific TI datasheet.",
    "partNumbers": [
      {
        "part": "TMS40xx (4K family)",
        "manufacturer": "Texas Instruments"
      }
    ],
    "era": "1970s",
    "organization": "4Kx1",
    "capacityBits": 4096,
    "pinCount": 18,
    "packages": [
      "DIP-18"
    ],
    "datasheets": [
      {
        "url": "https://www.alldatasheet.com/view.jsp?Searchword=TMS40XX (4K FAMILY)"
      },
      {
        "url": "https://www.datasheetarchive.com/TMS40XX (4K FAMILY)-datasheet.html"
      },
      {
        "url": "https://archive.org/search?query=TMS40XX (4K FAMILY)%20datasheet"
      }
    ],
    "replacements": [
      {
        "part": "exact TMS part per datasheet",
        "kind": "drop-in"
      }
    ],
    "provenance": {
      "description": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "unified_ic_catalog.json"
      },
      "specs": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "unified_ic_catalog.json"
      },
      "datasheets": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "download-report.json"
      },
      "howItWorks": {
        "status": "unconfirmed",
        "confidence": "low",
        "source": "hand-authored memory reference (verify against datasheet)"
      },
      "replacements": {
        "status": "unconfirmed",
        "confidence": "low",
        "source": "hand-authored replacement guidance"
      }
    },
    "specs": [
      {
        "label": "Supply voltage",
        "value": "varies"
      },
      {
        "label": "Speed",
        "value": "varies"
      },
      {
        "label": "Era",
        "value": "1970s"
      },
      {
        "label": "Packages",
        "value": "DIP-18"
      }
    ],
    "howItWorks": "Family bucket: TI's several 4K DRAM lines (TMS4030/4050/4060 among them) with differing pinouts and supplies - the seed's own warning stands: identify the exact part from the datasheet before touching supply rails.\n\nLike all classic DRAMs it multiplexes its address: the row half is latched by /RAS falling, the column half by /CAS, halving the address pins. Each bit is a capacitor that leaks, so every row must be refreshed within the retention window (2 ms on early parts, 4 ms later) - by normal accesses, /RAS-only refresh cycles from the system's refresh logic, or (on later generations) CAS-before-RAS refresh with the on-chip row counter."
  },
  {
    "slug": "s2605",
    "id": "S2605",
    "kind": "part",
    "category": "dram",
    "subcategory": "4K DRAM",
    "technology": "DRAM",
    "description": "Signetics 4K DRAM, less common than Mostek/Intel",
    "notes": "Non-multiplexed 22-pin 4K DRAM. Datasheet not publicly available online; consult Signetics Memory Data Manual if available.",
    "partNumbers": [
      {
        "part": "S2605",
        "manufacturer": "Signetics"
      },
      {
        "part": "S2605",
        "manufacturer": "Philips"
      },
      {
        "part": "S2605",
        "manufacturer": "NXP"
      }
    ],
    "era": "mid-1970s",
    "organization": "4Kx1",
    "capacityBits": 4096,
    "pinCount": 22,
    "packages": [
      "DIP-22"
    ],
    "datasheets": [
      {
        "url": "https://www.alldatasheet.com/view.jsp?Searchword=S2605"
      },
      {
        "url": "https://www.datasheetarchive.com/S2605-datasheet.html"
      },
      {
        "url": "https://archive.org/search?query=S2605%20datasheet"
      }
    ],
    "replacements": [
      {
        "part": "S2606",
        "kind": "functional",
        "note": "improved sibling"
      }
    ],
    "provenance": {
      "description": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "unified_ic_catalog.json"
      },
      "specs": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "unified_ic_catalog.json"
      },
      "datasheets": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "download-report.json"
      },
      "howItWorks": {
        "status": "unconfirmed",
        "confidence": "low",
        "source": "hand-authored memory reference (verify against datasheet)"
      },
      "replacements": {
        "status": "unconfirmed",
        "confidence": "low",
        "source": "hand-authored replacement guidance"
      }
    },
    "specs": [
      {
        "label": "Supply voltage",
        "value": "+12V/+5V/-5V"
      },
      {
        "label": "Speed",
        "value": "~250–400ns"
      },
      {
        "label": "Era",
        "value": "mid-1970s"
      },
      {
        "label": "Packages",
        "value": "DIP-22"
      }
    ],
    "howItWorks": "Signetics 4K×1 DRAM - a minor player in the 4K generation.\n\nLike all classic DRAMs it multiplexes its address: the row half is latched by /RAS falling, the column half by /CAS, halving the address pins. Each bit is a capacitor that leaks, so every row must be refreshed within the retention window (2 ms on early parts, 4 ms later) - by normal accesses, /RAS-only refresh cycles from the system's refresh logic, or (on later generations) CAS-before-RAS refresh with the on-chip row counter."
  },
  {
    "slug": "s2606",
    "id": "S2606",
    "kind": "part",
    "category": "dram",
    "subcategory": "4K DRAM",
    "technology": "DRAM",
    "description": "Signetics improved 4K DRAM variant",
    "notes": "Non-multiplexed 22-pin 4K DRAM, improved version of S2605. Datasheet not publicly available online.",
    "partNumbers": [
      {
        "part": "S2606",
        "manufacturer": "Signetics"
      },
      {
        "part": "S2606",
        "manufacturer": "Philips"
      },
      {
        "part": "S2606",
        "manufacturer": "NXP"
      }
    ],
    "era": "mid-1970s",
    "organization": "4Kx1",
    "capacityBits": 4096,
    "pinCount": 22,
    "packages": [
      "DIP-22"
    ],
    "datasheets": [
      {
        "url": "https://www.alldatasheet.com/view.jsp?Searchword=S2606"
      },
      {
        "url": "https://www.datasheetarchive.com/S2606-datasheet.html"
      },
      {
        "url": "https://archive.org/search?query=S2606%20datasheet"
      }
    ],
    "replacements": [
      {
        "part": "4K-generation class",
        "kind": "functional"
      }
    ],
    "provenance": {
      "description": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "unified_ic_catalog.json"
      },
      "specs": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "unified_ic_catalog.json"
      },
      "datasheets": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "download-report.json"
      },
      "howItWorks": {
        "status": "unconfirmed",
        "confidence": "low",
        "source": "hand-authored memory reference (verify against datasheet)"
      },
      "replacements": {
        "status": "unconfirmed",
        "confidence": "low",
        "source": "hand-authored replacement guidance"
      }
    },
    "specs": [
      {
        "label": "Supply voltage",
        "value": "+12V/+5V/-5V"
      },
      {
        "label": "Speed",
        "value": "~200–350ns"
      },
      {
        "label": "Era",
        "value": "mid-1970s"
      },
      {
        "label": "Packages",
        "value": "DIP-22"
      }
    ],
    "howItWorks": "Signetics' improved 4K×1 DRAM variant.\n\nLike all classic DRAMs it multiplexes its address: the row half is latched by /RAS falling, the column half by /CAS, halving the address pins. Each bit is a capacitor that leaks, so every row must be refreshed within the retention window (2 ms on early parts, 4 ms later) - by normal accesses, /RAS-only refresh cycles from the system's refresh logic, or (on later generations) CAS-before-RAS refresh with the on-chip row counter."
  },
  {
    "slug": "mk4116",
    "id": "MK4116",
    "kind": "part",
    "category": "dram",
    "subcategory": "4116",
    "technology": "DRAM",
    "description": "Classic three-rail DRAM",
    "partNumbers": [
      {
        "part": "MK4116",
        "manufacturer": "Mostek"
      },
      {
        "part": "MK4116",
        "manufacturer": "SGS-Thomson"
      },
      {
        "part": "MK4116",
        "manufacturer": "STMicroelectronics"
      }
    ],
    "era": "late-1970s",
    "organization": "16Kx1",
    "capacityBits": 16384,
    "pinCount": 16,
    "packages": [
      "DIP-16"
    ],
    "datasheets": [
      {
        "url": "https://console5.com/techwiki/images/8/85/MK4116.pdf"
      },
      {
        "url": "https://www.alldatasheet.com/view.jsp?Searchword=MK4116"
      },
      {
        "url": "https://www.datasheetarchive.com/MK4116-datasheet.html"
      },
      {
        "url": "https://archive.org/search?query=MK4116%20datasheet"
      }
    ],
    "replacements": [
      {
        "part": "TMS4116 / uPD416 / MB8116...",
        "kind": "drop-in",
        "note": "the many second sources, matching speed"
      },
      {
        "part": "4164 + adapter",
        "kind": "modern",
        "note": "single-rail part on adapter, rails unused"
      }
    ],
    "provenance": {
      "description": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "unified_ic_catalog.json"
      },
      "pinout": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "unified_ic_catalog.json"
      },
      "specs": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "unified_ic_catalog.json"
      },
      "datasheets": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "download-report.json"
      },
      "howItWorks": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "hand-authored memory reference (verify against datasheet)"
      },
      "replacements": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "hand-authored replacement guidance"
      }
    },
    "pinout": [
      "VBB",
      "DIN",
      "WE",
      "RAS",
      "A0",
      "A2",
      "A1",
      "VDD",
      "VCC",
      "A5",
      "A4",
      "A3",
      "A6",
      "DOUT",
      "CAS",
      "VSS"
    ],
    "specs": [
      {
        "label": "Supply voltage",
        "value": "+5 / +12 / −5 (common)"
      },
      {
        "label": "Speed",
        "value": "120–250ns"
      },
      {
        "label": "Era",
        "value": "late-1970s"
      },
      {
        "label": "Packages",
        "value": "DIP-16"
      }
    ],
    "howItWorks": "THE 16K×1 DRAM: Mostek's MK4116 defined the generation - 16-pin package, multiplexed 7-bit address, and the infamous THREE RAILS (+12 V, +5 V, -5 V) whose sequencing requirements killed chips when supplies misbehaved. Eight of them made 16K bytes: the memory of the TRS-80, Apple II (16K rows), early arcade boards and countless S-100 cards.\n\nLike all classic DRAMs it multiplexes its address: the row half is latched by /RAS falling, the column half by /CAS, halving the address pins. Each bit is a capacitor that leaks, so every row must be refreshed within the retention window (2 ms on early parts, 4 ms later) - by normal accesses, /RAS-only refresh cycles from the system's refresh logic, or (on later generations) CAS-before-RAS refresh with the on-chip row counter.\n\nHeat and the -5 V bias supply are the classic failure axes; piggy-backing a known-good part over a suspect one remains folk diagnosis. Modern one-chip replacements (4116 adapter boards deriving the odd rails or substituting 4164 halves) are a cottage industry."
  },
  {
    "slug": "mkb4116",
    "id": "MKB4116",
    "kind": "part",
    "category": "dram",
    "subcategory": "4116",
    "technology": "DRAM",
    "description": "Frequently seen in European-built machines",
    "partNumbers": [
      {
        "part": "MKB4116",
        "manufacturer": "Mostek"
      },
      {
        "part": "MKB4116",
        "manufacturer": "SGS-Thomson"
      },
      {
        "part": "MKB4116",
        "manufacturer": "STMicroelectronics"
      }
    ],
    "era": "late-1970s",
    "organization": "16Kx1",
    "capacityBits": 16384,
    "pinCount": 16,
    "packages": [
      "DIP-16"
    ],
    "datasheets": [
      {
        "url": "https://console5.com/techwiki/images/8/85/MK4116.pdf"
      },
      {
        "url": "https://www.alldatasheet.com/view.jsp?Searchword=MKB4116"
      },
      {
        "url": "https://www.datasheetarchive.com/MKB4116-datasheet.html"
      },
      {
        "url": "https://archive.org/search?query=MKB4116%20datasheet"
      }
    ],
    "replacements": [
      {
        "part": "4116 16K×1 class, matching speed",
        "kind": "drop-in"
      }
    ],
    "provenance": {
      "description": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "unified_ic_catalog.json"
      },
      "pinout": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "unified_ic_catalog.json"
      },
      "specs": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "unified_ic_catalog.json"
      },
      "datasheets": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "download-report.json"
      },
      "howItWorks": {
        "status": "unconfirmed",
        "confidence": "low",
        "source": "hand-authored memory reference (verify against datasheet)"
      },
      "replacements": {
        "status": "unconfirmed",
        "confidence": "low",
        "source": "hand-authored replacement guidance"
      }
    },
    "pinout": [
      "VBB",
      "DIN",
      "WE",
      "RAS",
      "A0",
      "A2",
      "A1",
      "VDD",
      "VCC",
      "A5",
      "A4",
      "A3",
      "A6",
      "DOUT",
      "CAS",
      "VSS"
    ],
    "specs": [
      {
        "label": "Supply voltage",
        "value": "+5 / +12 / −5 (common)"
      },
      {
        "label": "Speed",
        "value": "150–250ns"
      },
      {
        "label": "Era",
        "value": "late-1970s"
      },
      {
        "label": "Packages",
        "value": "DIP-16"
      }
    ],
    "howItWorks": "Mostek's European-lineage's marking of the 4116 16K×1 class.\n\nSee the MK4116 entry for the generation's behaviour; parts interchange within speed grades."
  },
  {
    "slug": "tms4116",
    "id": "TMS4116",
    "kind": "part",
    "category": "dram",
    "subcategory": "4116",
    "technology": "DRAM",
    "description": "4116-compatible part",
    "partNumbers": [
      {
        "part": "TMS4116",
        "manufacturer": "Texas Instruments"
      }
    ],
    "era": "late-1970s",
    "organization": "16Kx1",
    "capacityBits": 16384,
    "pinCount": 16,
    "packages": [
      "DIP-16"
    ],
    "datasheets": [
      {
        "url": "https://www.alldatasheet.com/view.jsp?Searchword=TMS4116"
      },
      {
        "url": "https://www.datasheetarchive.com/TMS4116-datasheet.html"
      },
      {
        "url": "https://archive.org/search?query=TMS4116%20datasheet"
      }
    ],
    "replacements": [
      {
        "part": "4116 16K×1 class, matching speed",
        "kind": "drop-in"
      }
    ],
    "provenance": {
      "description": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "unified_ic_catalog.json"
      },
      "pinout": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "unified_ic_catalog.json"
      },
      "specs": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "unified_ic_catalog.json"
      },
      "datasheets": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "download-report.json"
      },
      "howItWorks": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "hand-authored memory reference (verify against datasheet)"
      },
      "replacements": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "hand-authored replacement guidance"
      }
    },
    "pinout": [
      "VBB",
      "DIN",
      "WE",
      "RAS",
      "A0",
      "A2",
      "A1",
      "VDD",
      "VCC",
      "A5",
      "A4",
      "A3",
      "A6",
      "DOUT",
      "CAS",
      "VSS"
    ],
    "specs": [
      {
        "label": "Supply voltage",
        "value": "+5 / +12 / −5 (common)"
      },
      {
        "label": "Speed",
        "value": "150–250ns"
      },
      {
        "label": "Era",
        "value": "late-1970s"
      },
      {
        "label": "Packages",
        "value": "DIP-16"
      }
    ],
    "howItWorks": "TI's marking of the 4116 16K×1 class.\n\nSee the MK4116 entry for the generation's behaviour; parts interchange within speed grades."
  },
  {
    "slug": "upd4116",
    "id": "uPD4116",
    "kind": "part",
    "category": "dram",
    "subcategory": "4116",
    "technology": "DRAM",
    "description": "Common in Japanese boards",
    "partNumbers": [
      {
        "part": "uPD4116",
        "manufacturer": "NEC"
      },
      {
        "part": "uPD4116",
        "manufacturer": "Renesas"
      }
    ],
    "era": "late-1970s",
    "organization": "16Kx1",
    "capacityBits": 16384,
    "pinCount": 16,
    "packages": [
      "DIP-16"
    ],
    "datasheets": [
      {
        "url": "https://www.alldatasheet.com/view.jsp?Searchword=UPD4116"
      },
      {
        "url": "https://archive.org/search?query=UPD4116%20datasheet"
      }
    ],
    "replacements": [
      {
        "part": "4116 16K×1 class, matching speed",
        "kind": "drop-in"
      }
    ],
    "provenance": {
      "description": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "unified_ic_catalog.json"
      },
      "pinout": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "unified_ic_catalog.json"
      },
      "specs": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "unified_ic_catalog.json"
      },
      "datasheets": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "download-report.json"
      },
      "howItWorks": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "hand-authored memory reference (verify against datasheet)"
      },
      "replacements": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "hand-authored replacement guidance"
      }
    },
    "pinout": [
      "VBB",
      "DIN",
      "WE",
      "RAS",
      "A0",
      "A2",
      "A1",
      "VDD",
      "VCC",
      "A5",
      "A4",
      "A3",
      "A6",
      "DOUT",
      "CAS",
      "VSS"
    ],
    "specs": [
      {
        "label": "Supply voltage",
        "value": "+5 / +12 / −5 (common)"
      },
      {
        "label": "Speed",
        "value": "150–250ns"
      },
      {
        "label": "Era",
        "value": "late-1970s"
      },
      {
        "label": "Packages",
        "value": "DIP-16"
      }
    ],
    "howItWorks": "NEC's marking of the 4116 16K×1 class.\n\nSee the MK4116 entry for the generation's behaviour; parts interchange within speed grades."
  },
  {
    "slug": "hm4116",
    "id": "HM4116",
    "kind": "part",
    "category": "dram",
    "subcategory": "4116",
    "technology": "DRAM",
    "description": "Seen in many 8-bit micros",
    "partNumbers": [
      {
        "part": "HM4116",
        "manufacturer": "Hitachi"
      },
      {
        "part": "HM4116",
        "manufacturer": "Renesas"
      }
    ],
    "era": "late-1970s",
    "organization": "16Kx1",
    "capacityBits": 16384,
    "pinCount": 16,
    "packages": [
      "DIP-16"
    ],
    "datasheets": [
      {
        "url": "https://www.alldatasheet.com/view.jsp?Searchword=HM4116"
      },
      {
        "url": "https://archive.org/search?query=HM4116%20datasheet"
      }
    ],
    "replacements": [
      {
        "part": "4116 16K×1 class, matching speed",
        "kind": "drop-in"
      }
    ],
    "provenance": {
      "description": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "unified_ic_catalog.json"
      },
      "pinout": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "unified_ic_catalog.json"
      },
      "specs": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "unified_ic_catalog.json"
      },
      "datasheets": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "download-report.json"
      },
      "howItWorks": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "hand-authored memory reference (verify against datasheet)"
      },
      "replacements": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "hand-authored replacement guidance"
      }
    },
    "pinout": [
      "VBB",
      "DIN",
      "WE",
      "RAS",
      "A0",
      "A2",
      "A1",
      "VDD",
      "VCC",
      "A5",
      "A4",
      "A3",
      "A6",
      "DOUT",
      "CAS",
      "VSS"
    ],
    "specs": [
      {
        "label": "Supply voltage",
        "value": "+5 / +12 / −5 (common)"
      },
      {
        "label": "Speed",
        "value": "150–250ns"
      },
      {
        "label": "Era",
        "value": "late-1970s"
      },
      {
        "label": "Packages",
        "value": "DIP-16"
      }
    ],
    "howItWorks": "Hitachi's marking of the 4116 16K×1 class.\n\nSee the MK4116 entry for the generation's behaviour; parts interchange within speed grades."
  },
  {
    "slug": "mb8116",
    "id": "MB8116",
    "kind": "part",
    "category": "dram",
    "subcategory": "4116",
    "technology": "DRAM",
    "description": "Common second-source",
    "partNumbers": [
      {
        "part": "MB8116",
        "manufacturer": "Fujitsu"
      },
      {
        "part": "MB8116",
        "manufacturer": "Spansion"
      }
    ],
    "era": "late-1970s",
    "organization": "16Kx1",
    "capacityBits": 16384,
    "pinCount": 16,
    "packages": [
      "DIP-16"
    ],
    "datasheets": [
      {
        "url": "https://www.alldatasheet.com/view.jsp?Searchword=MB8116"
      },
      {
        "url": "https://www.datasheetarchive.com/MB8116-datasheet.html"
      },
      {
        "url": "https://archive.org/search?query=MB8116%20datasheet"
      }
    ],
    "replacements": [
      {
        "part": "4116 16K×1 class, matching speed",
        "kind": "drop-in"
      }
    ],
    "provenance": {
      "description": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "unified_ic_catalog.json"
      },
      "pinout": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "unified_ic_catalog.json"
      },
      "specs": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "unified_ic_catalog.json"
      },
      "datasheets": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "download-report.json"
      },
      "howItWorks": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "hand-authored memory reference (verify against datasheet)"
      },
      "replacements": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "hand-authored replacement guidance"
      }
    },
    "pinout": [
      "VBB",
      "DIN",
      "WE",
      "RAS",
      "A0",
      "A2",
      "A1",
      "VDD",
      "VCC",
      "A5",
      "A4",
      "A3",
      "A6",
      "DOUT",
      "CAS",
      "VSS"
    ],
    "specs": [
      {
        "label": "Supply voltage",
        "value": "+5 / +12 / −5 (common)"
      },
      {
        "label": "Speed",
        "value": "150–250ns"
      },
      {
        "label": "Era",
        "value": "late-1970s"
      },
      {
        "label": "Packages",
        "value": "DIP-16"
      }
    ],
    "howItWorks": "Fujitsu's marking of the 4116 16K×1 class.\n\nSee the MK4116 entry for the generation's behaviour; parts interchange within speed grades."
  },
  {
    "slug": "msm4116",
    "id": "MSM4116",
    "kind": "part",
    "category": "dram",
    "subcategory": "4116",
    "technology": "DRAM",
    "description": "Often in arcade boards",
    "notes": "OKI 4116-compatible DRAM. Pin-compatible with all 4116 family parts.",
    "partNumbers": [
      {
        "part": "MSM4116",
        "manufacturer": "OKI"
      }
    ],
    "era": "late-1970s",
    "organization": "16Kx1",
    "capacityBits": 16384,
    "pinCount": 16,
    "packages": [
      "DIP-16"
    ],
    "datasheets": [
      {
        "url": "https://www.alldatasheet.com/view.jsp?Searchword=MSM4116"
      },
      {
        "url": "https://www.datasheetarchive.com/MSM4116-datasheet.html"
      },
      {
        "url": "https://archive.org/search?query=MSM4116%20datasheet"
      }
    ],
    "replacements": [
      {
        "part": "4116 16K×1 class, matching speed",
        "kind": "drop-in"
      }
    ],
    "provenance": {
      "description": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "unified_ic_catalog.json"
      },
      "pinout": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "unified_ic_catalog.json"
      },
      "specs": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "unified_ic_catalog.json"
      },
      "datasheets": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "download-report.json"
      },
      "howItWorks": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "hand-authored memory reference (verify against datasheet)"
      },
      "replacements": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "hand-authored replacement guidance"
      }
    },
    "pinout": [
      "VBB",
      "DIN",
      "WE",
      "RAS",
      "A0",
      "A2",
      "A1",
      "VDD",
      "VCC",
      "A5",
      "A4",
      "A3",
      "A6",
      "DOUT",
      "CAS",
      "VSS"
    ],
    "specs": [
      {
        "label": "Supply voltage",
        "value": "+5 / +12 / −5 (common)"
      },
      {
        "label": "Speed",
        "value": "150–250ns"
      },
      {
        "label": "Era",
        "value": "late-1970s"
      },
      {
        "label": "Packages",
        "value": "DIP-16"
      }
    ],
    "howItWorks": "OKI's marking of the 4116 16K×1 class.\n\nSee the MK4116 entry for the generation's behaviour; parts interchange within speed grades."
  },
  {
    "slug": "am4116",
    "id": "AM4116",
    "kind": "part",
    "category": "dram",
    "subcategory": "4116",
    "technology": "DRAM",
    "description": "AMD second-source 4116",
    "partNumbers": [
      {
        "part": "AM4116",
        "manufacturer": "AMD"
      },
      {
        "part": "AM4116",
        "manufacturer": "Spansion"
      }
    ],
    "era": "late-1970s",
    "organization": "16Kx1",
    "capacityBits": 16384,
    "pinCount": 16,
    "packages": [
      "DIP-16"
    ],
    "datasheets": [
      {
        "url": "https://www.alldatasheet.com/view.jsp?Searchword=AM4116"
      },
      {
        "url": "https://archive.org/search?query=AM4116%20datasheet"
      }
    ],
    "replacements": [
      {
        "part": "4116 16K×1 class, matching speed",
        "kind": "drop-in"
      }
    ],
    "provenance": {
      "description": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "unified_ic_catalog.json"
      },
      "pinout": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "unified_ic_catalog.json"
      },
      "specs": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "unified_ic_catalog.json"
      },
      "datasheets": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "download-report.json"
      },
      "howItWorks": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "hand-authored memory reference (verify against datasheet)"
      },
      "replacements": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "hand-authored replacement guidance"
      }
    },
    "pinout": [
      "VBB",
      "DIN",
      "WE",
      "RAS",
      "A0",
      "A2",
      "A1",
      "VDD",
      "VCC",
      "A5",
      "A4",
      "A3",
      "A6",
      "DOUT",
      "CAS",
      "VSS"
    ],
    "specs": [
      {
        "label": "Supply voltage",
        "value": "+5 / +12 / −5 (common)"
      },
      {
        "label": "Speed",
        "value": "150–250ns"
      },
      {
        "label": "Era",
        "value": "late-1970s"
      },
      {
        "label": "Packages",
        "value": "DIP-16"
      }
    ],
    "howItWorks": "AMD's marking of the 4116 16K×1 class.\n\nSee the MK4116 entry for the generation's behaviour; parts interchange within speed grades."
  },
  {
    "slug": "mm2116",
    "id": "MM2116",
    "kind": "part",
    "category": "dram",
    "subcategory": "4116",
    "technology": "DRAM",
    "description": "National Semi 4116-compatible",
    "partNumbers": [
      {
        "part": "MM2116",
        "manufacturer": "National Semiconductor"
      },
      {
        "part": "MM2116",
        "manufacturer": "Texas Instruments"
      }
    ],
    "era": "late-1970s",
    "organization": "16Kx1",
    "capacityBits": 16384,
    "pinCount": 16,
    "packages": [
      "DIP-16"
    ],
    "datasheets": [
      {
        "url": "https://www.alldatasheet.com/view.jsp?Searchword=MM2116"
      },
      {
        "url": "https://www.datasheetarchive.com/MM2116-datasheet.html"
      },
      {
        "url": "https://archive.org/search?query=MM2116%20datasheet"
      }
    ],
    "replacements": [
      {
        "part": "4116 16K×1 class, matching speed",
        "kind": "drop-in"
      }
    ],
    "provenance": {
      "description": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "unified_ic_catalog.json"
      },
      "pinout": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "unified_ic_catalog.json"
      },
      "specs": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "unified_ic_catalog.json"
      },
      "datasheets": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "download-report.json"
      },
      "howItWorks": {
        "status": "unconfirmed",
        "confidence": "low",
        "source": "hand-authored memory reference (verify against datasheet)"
      },
      "replacements": {
        "status": "unconfirmed",
        "confidence": "low",
        "source": "hand-authored replacement guidance"
      }
    },
    "pinout": [
      "VBB",
      "DIN",
      "WE",
      "RAS",
      "A0",
      "A2",
      "A1",
      "VDD",
      "VCC",
      "A5",
      "A4",
      "A3",
      "A6",
      "DOUT",
      "CAS",
      "VSS"
    ],
    "specs": [
      {
        "label": "Supply voltage",
        "value": "+5 / +12 / −5 (common)"
      },
      {
        "label": "Speed",
        "value": "150–250ns"
      },
      {
        "label": "Era",
        "value": "late-1970s"
      },
      {
        "label": "Packages",
        "value": "DIP-16"
      }
    ],
    "howItWorks": "National Semiconductor's marking of the 4116 16K×1 class.\n\nSee the MK4116 entry for the generation's behaviour; parts interchange within speed grades."
  },
  {
    "slug": "mcm4116",
    "id": "MCM4116",
    "kind": "part",
    "category": "dram",
    "subcategory": "4116",
    "technology": "DRAM",
    "description": "Motorola 4116-compatible",
    "partNumbers": [
      {
        "part": "MCM4116",
        "manufacturer": "Motorola"
      },
      {
        "part": "MCM4116",
        "manufacturer": "ON Semiconductor"
      }
    ],
    "era": "late-1970s",
    "organization": "16Kx1",
    "capacityBits": 16384,
    "pinCount": 16,
    "packages": [
      "DIP-16"
    ],
    "datasheets": [
      {
        "url": "https://www.alldatasheet.com/view.jsp?Searchword=MCM4116"
      },
      {
        "url": "https://www.datasheetarchive.com/MCM4116-datasheet.html"
      },
      {
        "url": "https://archive.org/search?query=MCM4116%20datasheet"
      }
    ],
    "replacements": [
      {
        "part": "4116 16K×1 class, matching speed",
        "kind": "drop-in"
      }
    ],
    "provenance": {
      "description": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "unified_ic_catalog.json"
      },
      "pinout": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "unified_ic_catalog.json"
      },
      "specs": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "unified_ic_catalog.json"
      },
      "datasheets": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "download-report.json"
      },
      "howItWorks": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "hand-authored memory reference (verify against datasheet)"
      },
      "replacements": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "hand-authored replacement guidance"
      }
    },
    "pinout": [
      "VBB",
      "DIN",
      "WE",
      "RAS",
      "A0",
      "A2",
      "A1",
      "VDD",
      "VCC",
      "A5",
      "A4",
      "A3",
      "A6",
      "DOUT",
      "CAS",
      "VSS"
    ],
    "specs": [
      {
        "label": "Supply voltage",
        "value": "+5 / +12 / −5 (common)"
      },
      {
        "label": "Speed",
        "value": "150–250ns"
      },
      {
        "label": "Era",
        "value": "late-1970s"
      },
      {
        "label": "Packages",
        "value": "DIP-16"
      }
    ],
    "howItWorks": "Motorola's marking of the 4116 16K×1 class.\n\nSee the MK4116 entry for the generation's behaviour; parts interchange within speed grades."
  },
  {
    "slug": "4532-various-markings",
    "id": "4532 (various markings)",
    "kind": "family",
    "category": "dram",
    "subcategory": "4532",
    "technology": "DRAM",
    "description": "Bridge density seen in some designs",
    "notes": "Rare 32Kx1 DRAM. Pinout similar to 4164 but with one more address line (A7/A8 on pin 1). Vendor-specific; consult specific datasheet.",
    "partNumbers": [
      {
        "part": "4532 (various markings)",
        "manufacturer": "Generic"
      }
    ],
    "era": "early-1980s",
    "organization": "32Kx1",
    "capacityBits": 32768,
    "pinCount": 16,
    "packages": [
      "DIP-16"
    ],
    "datasheets": [
      {
        "url": "https://www.alldatasheet.com/view.jsp?Searchword=4532 (VARIOUS MARKINGS)"
      },
      {
        "url": "https://www.datasheetarchive.com/4532 (VARIOUS MARKINGS)-datasheet.html"
      },
      {
        "url": "https://archive.org/search?query=4532 (VARIOUS MARKINGS)%20datasheet"
      }
    ],
    "replacements": [
      {
        "part": "4164",
        "kind": "drop-in",
        "note": "full part works in either half-select"
      }
    ],
    "provenance": {
      "description": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "unified_ic_catalog.json"
      },
      "specs": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "unified_ic_catalog.json"
      },
      "datasheets": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "download-report.json"
      },
      "howItWorks": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "hand-authored memory reference (verify against datasheet)"
      },
      "replacements": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "hand-authored replacement guidance"
      }
    },
    "specs": [
      {
        "label": "Supply voltage",
        "value": "usually single +5V"
      },
      {
        "label": "Speed",
        "value": "150–250ns"
      },
      {
        "label": "Era",
        "value": "early-1980s"
      },
      {
        "label": "Packages",
        "value": "DIP-16"
      }
    ],
    "howItWorks": "Family bucket: the 4532 is a 4164 die with one half disabled - sold as 32K×1 with a pin selecting which half works (TI's TMS4532 famously fed the C64's early boards as two devices covering 64K).\n\nSingle 5 V rail, 4164-generation behaviour otherwise. Like all classic DRAMs it multiplexes its address: the row half is latched by /RAS falling, the column half by /CAS, halving the address pins. Each bit is a capacitor that leaks, so every row must be refreshed within the retention window (2 ms on early parts, 4 ms later) - by normal accesses, /RAS-only refresh cycles from the system's refresh logic, or (on later generations) CAS-before-RAS refresh with the on-chip row counter."
  },
  {
    "slug": "mk4164",
    "id": "MK4164",
    "kind": "part",
    "category": "dram",
    "subcategory": "4164",
    "technology": "DRAM",
    "description": "Classic 64Kx1 DRAM",
    "partNumbers": [
      {
        "part": "MK4164",
        "manufacturer": "Mostek"
      },
      {
        "part": "MK4164",
        "manufacturer": "SGS-Thomson"
      },
      {
        "part": "MK4164",
        "manufacturer": "STMicroelectronics"
      }
    ],
    "era": "early-1980s",
    "organization": "64Kx1",
    "capacityBits": 65536,
    "pinCount": 16,
    "packages": [
      "DIP-16"
    ],
    "datasheets": [
      {
        "url": "https://www.alldatasheet.com/view.jsp?Searchword=MK4164"
      },
      {
        "url": "https://www.datasheetarchive.com/MK4164-datasheet.html"
      },
      {
        "url": "https://archive.org/search?query=MK4164%20datasheet"
      }
    ],
    "replacements": [
      {
        "part": "TMS4164 / uPD4164 / HM4864...",
        "kind": "drop-in",
        "note": "any vendor, matching speed"
      },
      {
        "part": "41256",
        "kind": "functional",
        "note": "quarter-populated boards often accept it with A8 tied"
      }
    ],
    "provenance": {
      "description": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "unified_ic_catalog.json"
      },
      "pinout": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "unified_ic_catalog.json"
      },
      "specs": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "unified_ic_catalog.json"
      },
      "datasheets": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "download-report.json"
      },
      "howItWorks": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "hand-authored memory reference (verify against datasheet)"
      },
      "replacements": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "hand-authored replacement guidance"
      }
    },
    "pinout": [
      "NC",
      "DIN",
      "WE",
      "RAS",
      "A0",
      "A2",
      "A1",
      "VCC",
      "A7",
      "A5",
      "A4",
      "A3",
      "A6",
      "DOUT",
      "CAS",
      "VSS"
    ],
    "specs": [
      {
        "label": "Supply voltage",
        "value": "single +5V"
      },
      {
        "label": "Speed",
        "value": "120–200ns"
      },
      {
        "label": "Era",
        "value": "early-1980s"
      },
      {
        "label": "Packages",
        "value": "DIP-16"
      }
    ],
    "howItWorks": "The 64K×1 generation anchor: single +5 V supply at last (on-chip substrate bias), 16-pin, 8-bit multiplexed address, 4 ms refresh over 128 or 256 rows. Eight chips per 64K bank - the C64, ZX Spectrum issue boards, IBM PC planars and the whole 1982-85 home-computer wave ran on 4164s.\n\nLike all classic DRAMs it multiplexes its address: the row half is latched by /RAS falling, the column half by /CAS, halving the address pins. Each bit is a capacitor that leaks, so every row must be refreshed within the retention window (2 ms on early parts, 4 ms later) - by normal accesses, /RAS-only refresh cycles from the system's refresh logic, or (on later generations) CAS-before-RAS refresh with the on-chip row counter.\n\nInterchange across vendors is near-total within speed grades (150/200 ns typical); the pin-1 no-connect gave later parts a refresh option slot. Piggyback testing and per-bit fault isolation (one chip per data bit!) make 4164 banks pleasantly debuggable."
  },
  {
    "slug": "tms4164",
    "id": "TMS4164",
    "kind": "part",
    "category": "dram",
    "subcategory": "4164",
    "technology": "DRAM",
    "description": "Canonical TI 64Kx1 DRAM",
    "partNumbers": [
      {
        "part": "TMS4164",
        "manufacturer": "Texas Instruments"
      }
    ],
    "era": "early/mid-1980s",
    "organization": "64Kx1",
    "capacityBits": 65536,
    "pinCount": 16,
    "packages": [
      "DIP-16"
    ],
    "datasheets": [
      {
        "url": "https://www.silicon-ark.co.uk/datasheets/TMS4164-datasheet-texas-instruments.pdf"
      },
      {
        "url": "https://www.alldatasheet.com/view.jsp?Searchword=TMS4164"
      },
      {
        "url": "https://www.datasheetarchive.com/TMS4164-datasheet.html"
      },
      {
        "url": "https://archive.org/search?query=TMS4164%20datasheet"
      }
    ],
    "replacements": [
      {
        "part": "4164 64K×1 class, matching speed",
        "kind": "drop-in"
      }
    ],
    "provenance": {
      "description": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "unified_ic_catalog.json"
      },
      "pinout": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "unified_ic_catalog.json"
      },
      "specs": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "unified_ic_catalog.json"
      },
      "datasheets": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "download-report.json"
      },
      "howItWorks": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "hand-authored memory reference (verify against datasheet)"
      },
      "replacements": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "hand-authored replacement guidance"
      }
    },
    "pinout": [
      "NC",
      "DIN",
      "WE",
      "RAS",
      "A0",
      "A2",
      "A1",
      "VCC",
      "A7",
      "A5",
      "A4",
      "A3",
      "A6",
      "DOUT",
      "CAS",
      "VSS"
    ],
    "specs": [
      {
        "label": "Supply voltage",
        "value": "single +5V"
      },
      {
        "label": "Speed",
        "value": "120/150/200ns"
      },
      {
        "label": "Era",
        "value": "early/mid-1980s"
      },
      {
        "label": "Packages",
        "value": "DIP-16"
      }
    ],
    "howItWorks": "TI's marking of the 4164 64K×1 class.\n\nSee the MK4164 entry for the generation's behaviour; parts interchange within speed grades."
  },
  {
    "slug": "upd4164",
    "id": "uPD4164",
    "kind": "part",
    "category": "dram",
    "subcategory": "4164",
    "technology": "DRAM",
    "description": "Very common in 80s micros",
    "partNumbers": [
      {
        "part": "uPD4164",
        "manufacturer": "NEC"
      },
      {
        "part": "uPD4164",
        "manufacturer": "Renesas"
      }
    ],
    "era": "1980s",
    "organization": "64Kx1",
    "capacityBits": 65536,
    "pinCount": 16,
    "packages": [
      "DIP-16"
    ],
    "datasheets": [
      {
        "url": "https://www.alldatasheet.com/view.jsp?Searchword=UPD4164"
      },
      {
        "url": "https://www.datasheetarchive.com/UPD4164-datasheet.html"
      },
      {
        "url": "https://archive.org/search?query=UPD4164%20datasheet"
      }
    ],
    "replacements": [
      {
        "part": "4164 64K×1 class, matching speed",
        "kind": "drop-in"
      }
    ],
    "provenance": {
      "description": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "unified_ic_catalog.json"
      },
      "pinout": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "unified_ic_catalog.json"
      },
      "specs": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "unified_ic_catalog.json"
      },
      "datasheets": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "download-report.json"
      },
      "howItWorks": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "hand-authored memory reference (verify against datasheet)"
      },
      "replacements": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "hand-authored replacement guidance"
      }
    },
    "pinout": [
      "NC",
      "DIN",
      "WE",
      "RAS",
      "A0",
      "A2",
      "A1",
      "VCC",
      "A7",
      "A5",
      "A4",
      "A3",
      "A6",
      "DOUT",
      "CAS",
      "VSS"
    ],
    "specs": [
      {
        "label": "Supply voltage",
        "value": "single +5V"
      },
      {
        "label": "Speed",
        "value": "120–200ns"
      },
      {
        "label": "Era",
        "value": "1980s"
      },
      {
        "label": "Packages",
        "value": "DIP-16"
      }
    ],
    "howItWorks": "NEC's marking of the 4164 64K×1 class.\n\nSee the MK4164 entry for the generation's behaviour; parts interchange within speed grades."
  },
  {
    "slug": "hm4864",
    "id": "HM4864",
    "kind": "part",
    "category": "dram",
    "subcategory": "4164",
    "technology": "DRAM",
    "description": "Common in home computers",
    "partNumbers": [
      {
        "part": "HM4864",
        "manufacturer": "Hitachi"
      },
      {
        "part": "HM4864",
        "manufacturer": "Renesas"
      }
    ],
    "era": "1980s",
    "organization": "64Kx1",
    "capacityBits": 65536,
    "pinCount": 16,
    "packages": [
      "DIP-16"
    ],
    "datasheets": [
      {
        "url": "https://www.alldatasheet.com/view.jsp?Searchword=HM4864"
      },
      {
        "url": "https://www.datasheetarchive.com/HM4864-datasheet.html"
      },
      {
        "url": "https://archive.org/search?query=HM4864%20datasheet"
      }
    ],
    "replacements": [
      {
        "part": "4164 64K×1 class, matching speed",
        "kind": "drop-in"
      }
    ],
    "provenance": {
      "description": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "unified_ic_catalog.json"
      },
      "pinout": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "unified_ic_catalog.json"
      },
      "specs": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "unified_ic_catalog.json"
      },
      "datasheets": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "download-report.json"
      },
      "howItWorks": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "hand-authored memory reference (verify against datasheet)"
      },
      "replacements": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "hand-authored replacement guidance"
      }
    },
    "pinout": [
      "NC",
      "DIN",
      "WE",
      "RAS",
      "A0",
      "A2",
      "A1",
      "VCC",
      "A7",
      "A5",
      "A4",
      "A3",
      "A6",
      "DOUT",
      "CAS",
      "VSS"
    ],
    "specs": [
      {
        "label": "Supply voltage",
        "value": "single +5V"
      },
      {
        "label": "Speed",
        "value": "120–200ns"
      },
      {
        "label": "Era",
        "value": "1980s"
      },
      {
        "label": "Packages",
        "value": "DIP-16"
      }
    ],
    "howItWorks": "Hitachi (HM4864 numbering)'s marking of the 4164 64K×1 class.\n\nSee the MK4164 entry for the generation's behaviour; parts interchange within speed grades."
  },
  {
    "slug": "mb8264-mb8464",
    "id": "MB8264 / MB8464",
    "kind": "family",
    "category": "dram",
    "subcategory": "4164",
    "technology": "DRAM",
    "description": "Very common markings",
    "partNumbers": [
      {
        "part": "MB8264 / MB8464",
        "manufacturer": "Fujitsu"
      },
      {
        "part": "MB8264 / MB8464",
        "manufacturer": "Spansion"
      }
    ],
    "era": "1980s",
    "organization": "64Kx1",
    "capacityBits": 65536,
    "pinCount": 16,
    "packages": [
      "DIP-16"
    ],
    "datasheets": [
      {
        "url": "https://www.alldatasheet.com/view.jsp?Searchword=MB8264 / MB8464"
      },
      {
        "url": "https://archive.org/search?query=MB8264 / MB8464%20datasheet"
      }
    ],
    "replacements": [
      {
        "part": "4164 class, matching speed",
        "kind": "drop-in"
      }
    ],
    "provenance": {
      "description": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "unified_ic_catalog.json"
      },
      "pinout": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "unified_ic_catalog.json"
      },
      "specs": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "unified_ic_catalog.json"
      },
      "datasheets": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "download-report.json"
      },
      "howItWorks": {
        "status": "unconfirmed",
        "confidence": "low",
        "source": "hand-authored memory reference (verify against datasheet)"
      },
      "replacements": {
        "status": "unconfirmed",
        "confidence": "low",
        "source": "hand-authored replacement guidance"
      }
    },
    "pinout": [
      "NC",
      "DIN",
      "WE",
      "RAS",
      "A0",
      "A2",
      "A1",
      "VCC",
      "A7",
      "A5",
      "A4",
      "A3",
      "A6",
      "DOUT",
      "CAS",
      "VSS"
    ],
    "specs": [
      {
        "label": "Supply voltage",
        "value": "single +5V"
      },
      {
        "label": "Speed",
        "value": "120–200ns"
      },
      {
        "label": "Era",
        "value": "1980s"
      },
      {
        "label": "Packages",
        "value": "DIP-16"
      }
    ],
    "howItWorks": "Family bucket: Fujitsu's 64K×1 DRAM markings (MB8264; the MB8464 marking also appears on DRAM lists though it collides with Fujitsu's 8K×8 SRAM number - identify by board context).\n\nSee the MK4164 entry for generation behaviour."
  },
  {
    "slug": "m5m4164",
    "id": "M5M4164",
    "kind": "part",
    "category": "dram",
    "subcategory": "4164",
    "technology": "DRAM",
    "description": "Common Japanese second-source",
    "partNumbers": [
      {
        "part": "M5M4164",
        "manufacturer": "Mitsubishi"
      },
      {
        "part": "M5M4164",
        "manufacturer": "Renesas"
      }
    ],
    "era": "1980s",
    "organization": "64Kx1",
    "capacityBits": 65536,
    "pinCount": 16,
    "packages": [
      "DIP-16"
    ],
    "datasheets": [
      {
        "url": "https://www.alldatasheet.com/view.jsp?Searchword=M5M4164"
      },
      {
        "url": "https://www.datasheetarchive.com/M5M4164-datasheet.html"
      },
      {
        "url": "https://archive.org/search?query=M5M4164%20datasheet"
      }
    ],
    "replacements": [
      {
        "part": "4164 64K×1 class, matching speed",
        "kind": "drop-in"
      }
    ],
    "provenance": {
      "description": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "unified_ic_catalog.json"
      },
      "pinout": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "unified_ic_catalog.json"
      },
      "specs": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "unified_ic_catalog.json"
      },
      "datasheets": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "download-report.json"
      },
      "howItWorks": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "hand-authored memory reference (verify against datasheet)"
      },
      "replacements": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "hand-authored replacement guidance"
      }
    },
    "pinout": [
      "NC",
      "DIN",
      "WE",
      "RAS",
      "A0",
      "A2",
      "A1",
      "VCC",
      "A7",
      "A5",
      "A4",
      "A3",
      "A6",
      "DOUT",
      "CAS",
      "VSS"
    ],
    "specs": [
      {
        "label": "Supply voltage",
        "value": "single +5V"
      },
      {
        "label": "Speed",
        "value": "120–200ns"
      },
      {
        "label": "Era",
        "value": "1980s"
      },
      {
        "label": "Packages",
        "value": "DIP-16"
      }
    ],
    "howItWorks": "Mitsubishi's marking of the 4164 64K×1 class.\n\nSee the MK4164 entry for the generation's behaviour; parts interchange within speed grades."
  },
  {
    "slug": "msm3764",
    "id": "MSM3764",
    "kind": "part",
    "category": "dram",
    "subcategory": "4164",
    "technology": "DRAM",
    "description": "Seen in arcade/industrial",
    "partNumbers": [
      {
        "part": "MSM3764",
        "manufacturer": "OKI"
      }
    ],
    "era": "1980s",
    "organization": "64Kx1",
    "capacityBits": 65536,
    "pinCount": 16,
    "packages": [
      "DIP-16"
    ],
    "datasheets": [
      {
        "url": "https://www.alldatasheet.com/view.jsp?Searchword=MSM3764"
      },
      {
        "url": "https://www.datasheetarchive.com/MSM3764-datasheet.html"
      },
      {
        "url": "https://archive.org/search?query=MSM3764%20datasheet"
      }
    ],
    "replacements": [
      {
        "part": "4164 64K×1 class, matching speed",
        "kind": "drop-in"
      }
    ],
    "provenance": {
      "description": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "unified_ic_catalog.json"
      },
      "pinout": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "unified_ic_catalog.json"
      },
      "specs": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "unified_ic_catalog.json"
      },
      "datasheets": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "download-report.json"
      },
      "howItWorks": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "hand-authored memory reference (verify against datasheet)"
      },
      "replacements": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "hand-authored replacement guidance"
      }
    },
    "pinout": [
      "NC",
      "DIN",
      "WE",
      "RAS",
      "A0",
      "A2",
      "A1",
      "VCC",
      "A7",
      "A5",
      "A4",
      "A3",
      "A6",
      "DOUT",
      "CAS",
      "VSS"
    ],
    "specs": [
      {
        "label": "Supply voltage",
        "value": "single +5V"
      },
      {
        "label": "Speed",
        "value": "120–200ns"
      },
      {
        "label": "Era",
        "value": "1980s"
      },
      {
        "label": "Packages",
        "value": "DIP-16"
      }
    ],
    "howItWorks": "OKI (3764 numbering)'s marking of the 4164 64K×1 class.\n\nSee the MK4164 entry for the generation's behaviour; parts interchange within speed grades."
  },
  {
    "slug": "tc5565",
    "id": "TC5565",
    "kind": "part",
    "category": "dram",
    "subcategory": "4164-ish",
    "technology": "DRAM",
    "description": "Toshiba often used TC55xx numbers instead of '4164'",
    "partNumbers": [
      {
        "part": "TC5565",
        "manufacturer": "Toshiba"
      }
    ],
    "era": "1980s",
    "organization": "64Kx1",
    "capacityBits": 65536,
    "pinCount": 16,
    "packages": [
      "DIP-16"
    ],
    "datasheets": [
      {
        "url": "https://www.alldatasheet.com/view.jsp?Searchword=TC5565"
      },
      {
        "url": "https://www.datasheetarchive.com/TC5565-datasheet.html"
      },
      {
        "url": "https://archive.org/search?query=TC5565%20datasheet"
      }
    ],
    "replacements": [
      {
        "part": "TMM4164",
        "kind": "functional",
        "note": "if the position is truly 64K×1 DRAM"
      },
      {
        "part": "6264",
        "kind": "functional",
        "note": "if the part is actually the 8K×8 SRAM"
      }
    ],
    "provenance": {
      "description": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "unified_ic_catalog.json"
      },
      "pinout": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "unified_ic_catalog.json"
      },
      "specs": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "unified_ic_catalog.json"
      },
      "datasheets": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "download-report.json"
      },
      "howItWorks": {
        "status": "unconfirmed",
        "confidence": "low",
        "source": "hand-authored memory reference (verify against datasheet)"
      },
      "replacements": {
        "status": "unconfirmed",
        "confidence": "low",
        "source": "hand-authored replacement guidance"
      }
    },
    "pinout": [
      "NC",
      "DIN",
      "WE",
      "RAS",
      "A0",
      "A2",
      "A1",
      "VCC",
      "A7",
      "A5",
      "A4",
      "A3",
      "A6",
      "DOUT",
      "CAS",
      "VSS"
    ],
    "specs": [
      {
        "label": "Supply voltage",
        "value": "single +5V"
      },
      {
        "label": "Speed",
        "value": "120–200ns"
      },
      {
        "label": "Era",
        "value": "1980s"
      },
      {
        "label": "Packages",
        "value": "DIP-16"
      }
    ],
    "howItWorks": "Caution: the seed's claim (Toshiba 64K×1 DRAM naming) collides with the better-documented TC5565 = 8K×8 CMOS SRAM (6264 class). Boards and lists mixing the two exist; identify from the package context (16-pin DRAM bank vs 28-pin byte-wide) before ordering anything.\n\nToshiba's actual 4164-class DRAM markings are TMM4164/TC511- lineage parts."
  },
  {
    "slug": "km4164",
    "id": "KM4164",
    "kind": "part",
    "category": "dram",
    "subcategory": "4164",
    "technology": "DRAM",
    "description": "Late-80s crossover supply",
    "partNumbers": [
      {
        "part": "KM4164",
        "manufacturer": "Samsung"
      }
    ],
    "era": "mid/late-1980s",
    "organization": "64Kx1",
    "capacityBits": 65536,
    "pinCount": 16,
    "packages": [
      "DIP-16"
    ],
    "datasheets": [
      {
        "url": "https://www.alldatasheet.com/view.jsp?Searchword=KM4164"
      },
      {
        "url": "https://www.datasheetarchive.com/KM4164-datasheet.html"
      },
      {
        "url": "https://archive.org/search?query=KM4164%20datasheet"
      }
    ],
    "replacements": [
      {
        "part": "4164 64K×1 class, matching speed",
        "kind": "drop-in"
      }
    ],
    "provenance": {
      "description": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "unified_ic_catalog.json"
      },
      "pinout": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "unified_ic_catalog.json"
      },
      "specs": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "unified_ic_catalog.json"
      },
      "datasheets": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "download-report.json"
      },
      "howItWorks": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "hand-authored memory reference (verify against datasheet)"
      },
      "replacements": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "hand-authored replacement guidance"
      }
    },
    "pinout": [
      "NC",
      "DIN",
      "WE",
      "RAS",
      "A0",
      "A2",
      "A1",
      "VCC",
      "A7",
      "A5",
      "A4",
      "A3",
      "A6",
      "DOUT",
      "CAS",
      "VSS"
    ],
    "specs": [
      {
        "label": "Supply voltage",
        "value": "single +5V"
      },
      {
        "label": "Speed",
        "value": "100–200ns"
      },
      {
        "label": "Era",
        "value": "mid/late-1980s"
      },
      {
        "label": "Packages",
        "value": "DIP-16"
      }
    ],
    "howItWorks": "Samsung's marking of the 4164 64K×1 class. Late-80s supply that kept old boards serviceable.\n\nSee the MK4164 entry for the generation's behaviour; parts interchange within speed grades."
  },
  {
    "slug": "mt4264",
    "id": "MT4264",
    "kind": "part",
    "category": "dram",
    "subcategory": "4164",
    "technology": "DRAM",
    "description": "US-made second-source",
    "partNumbers": [
      {
        "part": "MT4264",
        "manufacturer": "Micron"
      }
    ],
    "era": "1980s",
    "organization": "64Kx1",
    "capacityBits": 65536,
    "pinCount": 16,
    "packages": [
      "DIP-16"
    ],
    "datasheets": [
      {
        "url": "https://www.alldatasheet.com/view.jsp?Searchword=MT4264"
      },
      {
        "url": "https://www.datasheetarchive.com/MT4264-datasheet.html"
      },
      {
        "url": "https://archive.org/search?query=MT4264%20datasheet"
      }
    ],
    "replacements": [
      {
        "part": "4164 64K×1 class, matching speed",
        "kind": "drop-in"
      }
    ],
    "provenance": {
      "description": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "unified_ic_catalog.json"
      },
      "pinout": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "unified_ic_catalog.json"
      },
      "specs": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "unified_ic_catalog.json"
      },
      "datasheets": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "download-report.json"
      },
      "howItWorks": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "hand-authored memory reference (verify against datasheet)"
      },
      "replacements": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "hand-authored replacement guidance"
      }
    },
    "pinout": [
      "NC",
      "DIN",
      "WE",
      "RAS",
      "A0",
      "A2",
      "A1",
      "VCC",
      "A7",
      "A5",
      "A4",
      "A3",
      "A6",
      "DOUT",
      "CAS",
      "VSS"
    ],
    "specs": [
      {
        "label": "Supply voltage",
        "value": "single +5V"
      },
      {
        "label": "Speed",
        "value": "100–200ns"
      },
      {
        "label": "Era",
        "value": "1980s"
      },
      {
        "label": "Packages",
        "value": "DIP-16"
      }
    ],
    "howItWorks": "Micron (MT4264 numbering)'s marking of the 4164 64K×1 class.\n\nSee the MK4164 entry for the generation's behaviour; parts interchange within speed grades."
  },
  {
    "slug": "2164",
    "id": "2164",
    "kind": "part",
    "category": "dram",
    "subcategory": "4164",
    "technology": "DRAM",
    "description": "Intel 64Kx1 DRAM",
    "partNumbers": [
      {
        "part": "2164",
        "manufacturer": "Generic"
      },
      {
        "part": "MK2164",
        "manufacturer": "Mostek"
      },
      {
        "part": "MK2164",
        "manufacturer": "SGS-Thomson"
      },
      {
        "part": "MK2164",
        "manufacturer": "STMicroelectronics"
      },
      {
        "part": "TMS2164",
        "manufacturer": "Texas Instruments"
      },
      {
        "part": "MCM2164",
        "manufacturer": "Motorola"
      },
      {
        "part": "MCM2164",
        "manufacturer": "ON Semiconductor"
      },
      {
        "part": "UPD2164",
        "manufacturer": "NEC"
      },
      {
        "part": "UPD2164",
        "manufacturer": "Renesas"
      },
      {
        "part": "HM2164",
        "manufacturer": "Hitachi"
      },
      {
        "part": "HM2164",
        "manufacturer": "Renesas"
      },
      {
        "part": "MB2164",
        "manufacturer": "Fujitsu"
      },
      {
        "part": "MB2164",
        "manufacturer": "Spansion"
      },
      {
        "part": "KM2164",
        "manufacturer": "Samsung"
      },
      {
        "part": "MT2164",
        "manufacturer": "Micron"
      },
      {
        "part": "HY2164",
        "manufacturer": "Hyundai"
      },
      {
        "part": "HY2164",
        "manufacturer": "Hynix"
      },
      {
        "part": "HY2164",
        "manufacturer": "SK Hynix"
      },
      {
        "part": "TC2164",
        "manufacturer": "Toshiba"
      },
      {
        "part": "AM2164",
        "manufacturer": "AMD"
      },
      {
        "part": "AM2164",
        "manufacturer": "Spansion"
      },
      {
        "part": "M5K2164",
        "manufacturer": "Mitsubishi"
      },
      {
        "part": "M5K2164",
        "manufacturer": "Renesas"
      },
      {
        "part": "GM2164",
        "manufacturer": "Goldstar"
      },
      {
        "part": "GM2164",
        "manufacturer": "LG Semicon"
      },
      {
        "part": "GM2164",
        "manufacturer": "Hynix"
      }
    ],
    "era": "early-1980s",
    "organization": "64Kx1",
    "capacityBits": 65536,
    "pinCount": 16,
    "packages": [
      "DIP-16"
    ],
    "datasheets": [
      {
        "url": "https://www.alldatasheet.com/view.jsp?Searchword=2164"
      },
      {
        "url": "https://www.datasheetarchive.com/2164-datasheet.html"
      },
      {
        "url": "https://archive.org/search?query=2164%20datasheet"
      }
    ],
    "replacements": [
      {
        "part": "4164 64K×1 class, matching speed",
        "kind": "drop-in"
      }
    ],
    "provenance": {
      "description": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "unified_ic_catalog.json"
      },
      "pinout": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "unified_ic_catalog.json"
      },
      "specs": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "unified_ic_catalog.json"
      },
      "datasheets": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "download-report.json"
      },
      "howItWorks": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "hand-authored memory reference (verify against datasheet)"
      },
      "replacements": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "hand-authored replacement guidance"
      }
    },
    "pinout": [
      "NC",
      "DIN",
      "WE",
      "RAS",
      "A0",
      "A2",
      "A1",
      "VCC",
      "A7",
      "A5",
      "A4",
      "A3",
      "A6",
      "DOUT",
      "CAS",
      "VSS"
    ],
    "specs": [
      {
        "label": "Supply voltage",
        "value": "single +5V"
      },
      {
        "label": "Speed",
        "value": "150–200ns"
      },
      {
        "label": "Era",
        "value": "early-1980s"
      },
      {
        "label": "Packages",
        "value": "DIP-16"
      }
    ],
    "howItWorks": "Intel's marking of the 4164 64K×1 class.\n\nSee the MK4164 entry for the generation's behaviour; parts interchange within speed grades."
  },
  {
    "slug": "am4164",
    "id": "AM4164",
    "kind": "part",
    "category": "dram",
    "subcategory": "4164",
    "technology": "DRAM",
    "description": "AMD 64Kx1 second-source",
    "partNumbers": [
      {
        "part": "AM4164",
        "manufacturer": "AMD"
      },
      {
        "part": "AM4164",
        "manufacturer": "Spansion"
      }
    ],
    "era": "1980s",
    "organization": "64Kx1",
    "capacityBits": 65536,
    "pinCount": 16,
    "packages": [
      "DIP-16"
    ],
    "datasheets": [
      {
        "url": "https://www.alldatasheet.com/view.jsp?Searchword=AM4164"
      },
      {
        "url": "https://www.datasheetarchive.com/AM4164-datasheet.html"
      },
      {
        "url": "https://archive.org/search?query=AM4164%20datasheet"
      }
    ],
    "replacements": [
      {
        "part": "4164 64K×1 class, matching speed",
        "kind": "drop-in"
      }
    ],
    "provenance": {
      "description": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "unified_ic_catalog.json"
      },
      "pinout": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "unified_ic_catalog.json"
      },
      "specs": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "unified_ic_catalog.json"
      },
      "datasheets": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "download-report.json"
      },
      "howItWorks": {
        "status": "unconfirmed",
        "confidence": "low",
        "source": "hand-authored memory reference (verify against datasheet)"
      },
      "replacements": {
        "status": "unconfirmed",
        "confidence": "low",
        "source": "hand-authored replacement guidance"
      }
    },
    "pinout": [
      "NC",
      "DIN",
      "WE",
      "RAS",
      "A0",
      "A2",
      "A1",
      "VCC",
      "A7",
      "A5",
      "A4",
      "A3",
      "A6",
      "DOUT",
      "CAS",
      "VSS"
    ],
    "specs": [
      {
        "label": "Supply voltage",
        "value": "single +5V"
      },
      {
        "label": "Speed",
        "value": "120–200ns"
      },
      {
        "label": "Era",
        "value": "1980s"
      },
      {
        "label": "Packages",
        "value": "DIP-16"
      }
    ],
    "howItWorks": "AMD's marking of the 4164 64K×1 class.\n\nSee the MK4164 entry for the generation's behaviour; parts interchange within speed grades."
  },
  {
    "slug": "mcm4164",
    "id": "MCM4164",
    "kind": "part",
    "category": "dram",
    "subcategory": "4164",
    "technology": "DRAM",
    "description": "Motorola 64Kx1 DRAM",
    "partNumbers": [
      {
        "part": "MCM4164",
        "manufacturer": "Motorola"
      },
      {
        "part": "MCM4164",
        "manufacturer": "ON Semiconductor"
      }
    ],
    "era": "1980s",
    "organization": "64Kx1",
    "capacityBits": 65536,
    "pinCount": 16,
    "packages": [
      "DIP-16"
    ],
    "datasheets": [
      {
        "url": "https://www.alldatasheet.com/view.jsp?Searchword=MCM4164"
      },
      {
        "url": "https://www.datasheetarchive.com/MCM4164-datasheet.html"
      },
      {
        "url": "https://archive.org/search?query=MCM4164%20datasheet"
      }
    ],
    "replacements": [
      {
        "part": "4164 64K×1 class, matching speed",
        "kind": "drop-in"
      }
    ],
    "provenance": {
      "description": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "unified_ic_catalog.json"
      },
      "pinout": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "unified_ic_catalog.json"
      },
      "specs": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "unified_ic_catalog.json"
      },
      "datasheets": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "download-report.json"
      },
      "howItWorks": {
        "status": "unconfirmed",
        "confidence": "low",
        "source": "hand-authored memory reference (verify against datasheet)"
      },
      "replacements": {
        "status": "unconfirmed",
        "confidence": "low",
        "source": "hand-authored replacement guidance"
      }
    },
    "pinout": [
      "NC",
      "DIN",
      "WE",
      "RAS",
      "A0",
      "A2",
      "A1",
      "VCC",
      "A7",
      "A5",
      "A4",
      "A3",
      "A6",
      "DOUT",
      "CAS",
      "VSS"
    ],
    "specs": [
      {
        "label": "Supply voltage",
        "value": "single +5V"
      },
      {
        "label": "Speed",
        "value": "120–200ns"
      },
      {
        "label": "Era",
        "value": "1980s"
      },
      {
        "label": "Packages",
        "value": "DIP-16"
      }
    ],
    "howItWorks": "Motorola (MCM6665-adjacent numbering)'s marking of the 4164 64K×1 class.\n\nSee the MK4164 entry for the generation's behaviour; parts interchange within speed grades."
  },
  {
    "slug": "hyb4164",
    "id": "HYB4164",
    "kind": "part",
    "category": "dram",
    "subcategory": "4164",
    "technology": "DRAM",
    "description": "Siemens 64Kx1 DRAM, common in European systems",
    "partNumbers": [
      {
        "part": "HYB4164",
        "manufacturer": "Hyundai"
      },
      {
        "part": "HYB4164",
        "manufacturer": "Hynix"
      },
      {
        "part": "HYB4164",
        "manufacturer": "SK Hynix"
      }
    ],
    "era": "1980s",
    "organization": "64Kx1",
    "capacityBits": 65536,
    "pinCount": 16,
    "packages": [
      "DIP-16"
    ],
    "datasheets": [
      {
        "url": "https://www.alldatasheet.com/view.jsp?Searchword=HYB4164"
      },
      {
        "url": "https://www.datasheetarchive.com/HYB4164-datasheet.html"
      },
      {
        "url": "https://archive.org/search?query=HYB4164%20datasheet"
      }
    ],
    "replacements": [
      {
        "part": "4164 64K×1 class, matching speed",
        "kind": "drop-in"
      }
    ],
    "provenance": {
      "description": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "unified_ic_catalog.json"
      },
      "pinout": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "unified_ic_catalog.json"
      },
      "specs": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "unified_ic_catalog.json"
      },
      "datasheets": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "download-report.json"
      },
      "howItWorks": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "hand-authored memory reference (verify against datasheet)"
      },
      "replacements": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "hand-authored replacement guidance"
      }
    },
    "pinout": [
      "NC",
      "DIN",
      "WE",
      "RAS",
      "A0",
      "A2",
      "A1",
      "VCC",
      "A7",
      "A5",
      "A4",
      "A3",
      "A6",
      "DOUT",
      "CAS",
      "VSS"
    ],
    "specs": [
      {
        "label": "Supply voltage",
        "value": "single +5V"
      },
      {
        "label": "Speed",
        "value": "120–200ns"
      },
      {
        "label": "Era",
        "value": "1980s"
      },
      {
        "label": "Packages",
        "value": "DIP-16"
      }
    ],
    "howItWorks": "Siemens (HYB prefix)'s marking of the 4164 64K×1 class. Common in European machines.\n\nSee the MK4164 entry for the generation's behaviour; parts interchange within speed grades."
  },
  {
    "slug": "lh2164",
    "id": "LH2164",
    "kind": "part",
    "category": "dram",
    "subcategory": "4164",
    "technology": "DRAM",
    "description": "Sharp 64Kx1 DRAM",
    "partNumbers": [
      {
        "part": "LH2164",
        "manufacturer": "Sharp"
      }
    ],
    "era": "1980s",
    "organization": "64Kx1",
    "capacityBits": 65536,
    "pinCount": 16,
    "packages": [
      "DIP-16"
    ],
    "datasheets": [
      {
        "url": "https://www.alldatasheet.com/view.jsp?Searchword=LH2164"
      },
      {
        "url": "https://www.datasheetarchive.com/LH2164-datasheet.html"
      },
      {
        "url": "https://archive.org/search?query=LH2164%20datasheet"
      }
    ],
    "replacements": [
      {
        "part": "4164 64K×1 class, matching speed",
        "kind": "drop-in"
      }
    ],
    "provenance": {
      "description": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "unified_ic_catalog.json"
      },
      "pinout": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "unified_ic_catalog.json"
      },
      "specs": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "unified_ic_catalog.json"
      },
      "datasheets": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "download-report.json"
      },
      "howItWorks": {
        "status": "unconfirmed",
        "confidence": "low",
        "source": "hand-authored memory reference (verify against datasheet)"
      },
      "replacements": {
        "status": "unconfirmed",
        "confidence": "low",
        "source": "hand-authored replacement guidance"
      }
    },
    "pinout": [
      "NC",
      "DIN",
      "WE",
      "RAS",
      "A0",
      "A2",
      "A1",
      "VCC",
      "A7",
      "A5",
      "A4",
      "A3",
      "A6",
      "DOUT",
      "CAS",
      "VSS"
    ],
    "specs": [
      {
        "label": "Supply voltage",
        "value": "single +5V"
      },
      {
        "label": "Speed",
        "value": "120–200ns"
      },
      {
        "label": "Era",
        "value": "1980s"
      },
      {
        "label": "Packages",
        "value": "DIP-16"
      }
    ],
    "howItWorks": "Sharp (LH prefix)'s marking of the 4164 64K×1 class.\n\nSee the MK4164 entry for the generation's behaviour; parts interchange within speed grades."
  },
  {
    "slug": "tms4416",
    "id": "TMS4416",
    "kind": "part",
    "category": "dram",
    "subcategory": "4416",
    "technology": "DRAM",
    "description": "TI 16Kx4 nibble-wide DRAM",
    "partNumbers": [
      {
        "part": "TMS4416",
        "manufacturer": "Texas Instruments"
      }
    ],
    "era": "early-1980s",
    "organization": "16Kx4",
    "capacityBits": 65536,
    "pinCount": 18,
    "packages": [
      "DIP-18"
    ],
    "datasheets": [
      {
        "url": "https://www.alldatasheet.com/view.jsp?Searchword=TMS4416"
      },
      {
        "url": "https://www.datasheetarchive.com/TMS4416-datasheet.html"
      },
      {
        "url": "https://archive.org/search?query=TMS4416%20datasheet"
      }
    ],
    "replacements": [
      {
        "part": "uPD4416 / MB81416...",
        "kind": "drop-in",
        "note": "vendor equivalents, matching speed"
      },
      {
        "part": "4464",
        "kind": "functional",
        "note": "4× density; boards designed for both exist"
      }
    ],
    "provenance": {
      "description": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "unified_ic_catalog.json"
      },
      "pinout": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "unified_ic_catalog.json"
      },
      "specs": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "unified_ic_catalog.json"
      },
      "datasheets": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "download-report.json"
      },
      "howItWorks": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "hand-authored memory reference (verify against datasheet)"
      },
      "replacements": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "hand-authored replacement guidance"
      }
    },
    "pinout": [
      "OE",
      "D0",
      "D1",
      "WE",
      "RAS",
      "NC",
      "A5",
      "A4",
      "VCC",
      "A3",
      "A2",
      "A1",
      "A0",
      "D2",
      "CAS",
      "D3",
      "A6",
      "VSS"
    ],
    "specs": [
      {
        "label": "Supply voltage",
        "value": "single +5V"
      },
      {
        "label": "Speed",
        "value": "~150–200ns"
      },
      {
        "label": "Era",
        "value": "early-1980s"
      },
      {
        "label": "Packages",
        "value": "DIP-18"
      }
    ],
    "howItWorks": "The 16K×4 anchor: a 64Kbit die organised nibble-wide, so TWO chips make an 8-bit bank instead of eight - the memory of the TI-99/4A (fittingly), MSX machines, Atari 8-bit XL/XE and arcade boards that wanted compact banks. 18-pin, single 5 V, /G output enable joins the usual RAS/CAS/W.\n\nLike all classic DRAMs it multiplexes its address: the row half is latched by /RAS falling, the column half by /CAS, halving the address pins. Each bit is a capacitor that leaks, so every row must be refreshed within the retention window (2 ms on early parts, 4 ms later) - by normal accesses, /RAS-only refresh cycles from the system's refresh logic, or (on later generations) CAS-before-RAS refresh with the on-chip row counter."
  },
  {
    "slug": "4416-generic",
    "id": "4416 (generic)",
    "kind": "family",
    "category": "dram",
    "subcategory": "4416",
    "technology": "DRAM",
    "description": "4-bit wide parts used for nibble-wide arrays",
    "partNumbers": [
      {
        "part": "4416 (generic)",
        "manufacturer": "Generic"
      }
    ],
    "era": "early-1980s",
    "organization": "16Kx4",
    "capacityBits": 65536,
    "pinCount": 18,
    "packages": [
      "DIP-18"
    ],
    "datasheets": [
      {
        "url": "https://www.alldatasheet.com/view.jsp?Searchword=4416 (GENERIC)"
      },
      {
        "url": "https://www.datasheetarchive.com/4416 (GENERIC)-datasheet.html"
      },
      {
        "url": "https://archive.org/search?query=4416 (GENERIC)%20datasheet"
      }
    ],
    "replacements": [
      {
        "part": "TMS4416-class",
        "kind": "drop-in"
      }
    ],
    "provenance": {
      "description": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "unified_ic_catalog.json"
      },
      "pinout": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "unified_ic_catalog.json"
      },
      "specs": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "unified_ic_catalog.json"
      },
      "datasheets": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "download-report.json"
      },
      "howItWorks": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "hand-authored memory reference (verify against datasheet)"
      },
      "replacements": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "hand-authored replacement guidance"
      }
    },
    "pinout": [
      "OE",
      "D0",
      "D1",
      "WE",
      "RAS",
      "NC",
      "A5",
      "A4",
      "VCC",
      "A3",
      "A2",
      "A1",
      "A0",
      "D2",
      "CAS",
      "D3",
      "A6",
      "VSS"
    ],
    "specs": [
      {
        "label": "Supply voltage",
        "value": "single +5V"
      },
      {
        "label": "Speed",
        "value": "~150–250ns"
      },
      {
        "label": "Era",
        "value": "early-1980s"
      },
      {
        "label": "Packages",
        "value": "DIP-18"
      }
    ],
    "howItWorks": "Family bucket for the 16K×4 class - see the TMS4416 anchor entry; vendor markings interchange within speed grades."
  },
  {
    "slug": "upd4416",
    "id": "uPD4416",
    "kind": "part",
    "category": "dram",
    "subcategory": "4416",
    "technology": "DRAM",
    "description": "Common 4-bit DRAM",
    "partNumbers": [
      {
        "part": "uPD4416",
        "manufacturer": "NEC"
      },
      {
        "part": "uPD4416",
        "manufacturer": "Renesas"
      }
    ],
    "era": "early-1980s",
    "organization": "16Kx4",
    "capacityBits": 65536,
    "pinCount": 18,
    "packages": [
      "DIP-18"
    ],
    "datasheets": [
      {
        "url": "https://www.alldatasheet.com/view.jsp?Searchword=UPD4416"
      },
      {
        "url": "https://www.datasheetarchive.com/UPD4416-datasheet.html"
      },
      {
        "url": "https://archive.org/search?query=UPD4416%20datasheet"
      }
    ],
    "replacements": [
      {
        "part": "4416 16K×4 class, matching speed",
        "kind": "drop-in"
      }
    ],
    "provenance": {
      "description": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "unified_ic_catalog.json"
      },
      "pinout": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "unified_ic_catalog.json"
      },
      "specs": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "unified_ic_catalog.json"
      },
      "datasheets": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "download-report.json"
      },
      "howItWorks": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "hand-authored memory reference (verify against datasheet)"
      },
      "replacements": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "hand-authored replacement guidance"
      }
    },
    "pinout": [
      "OE",
      "D0",
      "D1",
      "WE",
      "RAS",
      "NC",
      "A5",
      "A4",
      "VCC",
      "A3",
      "A2",
      "A1",
      "A0",
      "D2",
      "CAS",
      "D3",
      "A6",
      "VSS"
    ],
    "specs": [
      {
        "label": "Supply voltage",
        "value": "single +5V"
      },
      {
        "label": "Speed",
        "value": "~150–200ns"
      },
      {
        "label": "Era",
        "value": "early-1980s"
      },
      {
        "label": "Packages",
        "value": "DIP-18"
      }
    ],
    "howItWorks": "NEC's marking of the 4416 16K×4 class.\n\nSee the TMS4416 entry for the generation's behaviour; parts interchange within speed grades."
  },
  {
    "slug": "mb81416",
    "id": "MB81416",
    "kind": "part",
    "category": "dram",
    "subcategory": "4416",
    "technology": "DRAM",
    "description": "Common 4416 marking",
    "partNumbers": [
      {
        "part": "MB81416",
        "manufacturer": "Fujitsu"
      },
      {
        "part": "MB81416",
        "manufacturer": "Spansion"
      }
    ],
    "era": "early-1980s",
    "organization": "16Kx4",
    "capacityBits": 65536,
    "pinCount": 18,
    "packages": [
      "DIP-18"
    ],
    "datasheets": [
      {
        "url": "https://www.alldatasheet.com/view.jsp?Searchword=MB81416"
      },
      {
        "url": "https://www.datasheetarchive.com/MB81416-datasheet.html"
      },
      {
        "url": "https://archive.org/search?query=MB81416%20datasheet"
      }
    ],
    "replacements": [
      {
        "part": "4416 16K×4 class, matching speed",
        "kind": "drop-in"
      }
    ],
    "provenance": {
      "description": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "unified_ic_catalog.json"
      },
      "pinout": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "unified_ic_catalog.json"
      },
      "specs": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "unified_ic_catalog.json"
      },
      "datasheets": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "download-report.json"
      },
      "howItWorks": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "hand-authored memory reference (verify against datasheet)"
      },
      "replacements": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "hand-authored replacement guidance"
      }
    },
    "pinout": [
      "OE",
      "D0",
      "D1",
      "WE",
      "RAS",
      "NC",
      "A5",
      "A4",
      "VCC",
      "A3",
      "A2",
      "A1",
      "A0",
      "D2",
      "CAS",
      "D3",
      "A6",
      "VSS"
    ],
    "specs": [
      {
        "label": "Supply voltage",
        "value": "single +5V"
      },
      {
        "label": "Speed",
        "value": "~150–200ns"
      },
      {
        "label": "Era",
        "value": "early-1980s"
      },
      {
        "label": "Packages",
        "value": "DIP-18"
      }
    ],
    "howItWorks": "Fujitsu's marking of the 4416 16K×4 class.\n\nSee the TMS4416 entry for the generation's behaviour; parts interchange within speed grades."
  },
  {
    "slug": "tms4464",
    "id": "TMS4464",
    "kind": "part",
    "category": "dram",
    "subcategory": "4464",
    "technology": "DRAM",
    "description": "TI 64Kx4 nibble-wide DRAM",
    "partNumbers": [
      {
        "part": "TMS4464",
        "manufacturer": "Texas Instruments"
      }
    ],
    "era": "mid-1980s",
    "organization": "64Kx4",
    "capacityBits": 262144,
    "pinCount": 18,
    "packages": [
      "DIP-18"
    ],
    "datasheets": [
      {
        "url": "https://www.silicon-ark.co.uk/datasheets/tms4464-datasheet-texas-instruments.pdf"
      },
      {
        "url": "https://www.alldatasheet.com/view.jsp?Searchword=TMS4464"
      },
      {
        "url": "https://www.datasheetarchive.com/TMS4464-datasheet.html"
      },
      {
        "url": "https://archive.org/search?query=TMS4464%20datasheet"
      }
    ],
    "replacements": [
      {
        "part": "uPD4464 / MB81464 / KM41464...",
        "kind": "drop-in",
        "note": "vendor equivalents, matching speed"
      }
    ],
    "provenance": {
      "description": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "unified_ic_catalog.json"
      },
      "pinout": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "unified_ic_catalog.json"
      },
      "specs": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "unified_ic_catalog.json"
      },
      "datasheets": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "download-report.json"
      },
      "howItWorks": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "hand-authored memory reference (verify against datasheet)"
      },
      "replacements": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "hand-authored replacement guidance"
      }
    },
    "pinout": [
      "OE",
      "D0",
      "D1",
      "WE",
      "RAS",
      "A6",
      "A5",
      "A4",
      "VCC",
      "A7",
      "A3",
      "A2",
      "A1",
      "A0",
      "D2",
      "CAS",
      "D3",
      "VSS"
    ],
    "specs": [
      {
        "label": "Supply voltage",
        "value": "single +5V"
      },
      {
        "label": "Speed",
        "value": "~80–150ns"
      },
      {
        "label": "Era",
        "value": "mid-1980s"
      },
      {
        "label": "Packages",
        "value": "DIP-18"
      }
    ],
    "howItWorks": "The 64K×4 anchor: 256Kbit nibble-wide - two chips per 64K byte bank. The late Atari XE, C64C/C128 variants, Sega and Nintendo console boards and mid-80s arcade all lean on 4464s. 18-pin, /OE-equipped, page-mode capable.\n\nLike all classic DRAMs it multiplexes its address: the row half is latched by /RAS falling, the column half by /CAS, halving the address pins. Each bit is a capacitor that leaks, so every row must be refreshed within the retention window (2 ms on early parts, 4 ms later) - by normal accesses, /RAS-only refresh cycles from the system's refresh logic, or (on later generations) CAS-before-RAS refresh with the on-chip row counter."
  },
  {
    "slug": "4464-generic",
    "id": "4464 (generic)",
    "kind": "family",
    "category": "dram",
    "subcategory": "4464",
    "technology": "DRAM",
    "description": "256Kbit total; used in many 16-bit machines",
    "partNumbers": [
      {
        "part": "4464 (generic)",
        "manufacturer": "Generic"
      }
    ],
    "era": "mid-1980s",
    "organization": "64Kx4",
    "capacityBits": 262144,
    "pinCount": 18,
    "packages": [
      "DIP-18"
    ],
    "datasheets": [
      {
        "url": "https://www.alldatasheet.com/view.jsp?Searchword=4464 (GENERIC)"
      },
      {
        "url": "https://www.datasheetarchive.com/4464 (GENERIC)-datasheet.html"
      },
      {
        "url": "https://archive.org/search?query=4464 (GENERIC)%20datasheet"
      }
    ],
    "replacements": [
      {
        "part": "TMS4464-class",
        "kind": "drop-in"
      }
    ],
    "provenance": {
      "description": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "unified_ic_catalog.json"
      },
      "pinout": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "unified_ic_catalog.json"
      },
      "specs": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "unified_ic_catalog.json"
      },
      "datasheets": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "download-report.json"
      },
      "howItWorks": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "hand-authored memory reference (verify against datasheet)"
      },
      "replacements": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "hand-authored replacement guidance"
      }
    },
    "pinout": [
      "OE",
      "D0",
      "D1",
      "WE",
      "RAS",
      "A6",
      "A5",
      "A4",
      "VCC",
      "A7",
      "A3",
      "A2",
      "A1",
      "A0",
      "D2",
      "CAS",
      "D3",
      "VSS"
    ],
    "specs": [
      {
        "label": "Supply voltage",
        "value": "single +5V"
      },
      {
        "label": "Speed",
        "value": "~80–150ns"
      },
      {
        "label": "Era",
        "value": "mid-1980s"
      },
      {
        "label": "Packages",
        "value": "DIP-18"
      }
    ],
    "howItWorks": "Family bucket for the 64K×4 class - see the TMS4464 anchor; vendors interchange within speed grades."
  },
  {
    "slug": "upd4464",
    "id": "uPD4464",
    "kind": "part",
    "category": "dram",
    "subcategory": "4464",
    "technology": "DRAM",
    "description": "Very common 4-bit bank chip",
    "partNumbers": [
      {
        "part": "uPD4464",
        "manufacturer": "NEC"
      },
      {
        "part": "uPD4464",
        "manufacturer": "Renesas"
      }
    ],
    "era": "mid-1980s",
    "organization": "64Kx4",
    "capacityBits": 262144,
    "pinCount": 18,
    "packages": [
      "DIP-18"
    ],
    "datasheets": [
      {
        "url": "https://www.alldatasheet.com/view.jsp?Searchword=UPD4464"
      },
      {
        "url": "https://www.datasheetarchive.com/UPD4464-datasheet.html"
      },
      {
        "url": "https://archive.org/search?query=UPD4464%20datasheet"
      }
    ],
    "replacements": [
      {
        "part": "4464 64K×4 class, matching speed",
        "kind": "drop-in"
      }
    ],
    "provenance": {
      "description": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "unified_ic_catalog.json"
      },
      "pinout": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "unified_ic_catalog.json"
      },
      "specs": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "unified_ic_catalog.json"
      },
      "datasheets": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "download-report.json"
      },
      "howItWorks": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "hand-authored memory reference (verify against datasheet)"
      },
      "replacements": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "hand-authored replacement guidance"
      }
    },
    "pinout": [
      "OE",
      "D0",
      "D1",
      "WE",
      "RAS",
      "A6",
      "A5",
      "A4",
      "VCC",
      "A7",
      "A3",
      "A2",
      "A1",
      "A0",
      "D2",
      "CAS",
      "D3",
      "VSS"
    ],
    "specs": [
      {
        "label": "Supply voltage",
        "value": "single +5V"
      },
      {
        "label": "Speed",
        "value": "~80–150ns"
      },
      {
        "label": "Era",
        "value": "mid-1980s"
      },
      {
        "label": "Packages",
        "value": "DIP-18"
      }
    ],
    "howItWorks": "NEC's marking of the 4464 64K×4 class.\n\nSee the TMS4464 entry for the generation's behaviour; parts interchange within speed grades."
  },
  {
    "slug": "hm50464",
    "id": "HM50464",
    "kind": "part",
    "category": "dram",
    "subcategory": "4464",
    "technology": "DRAM",
    "description": "Hitachi 64Kx4 DRAM",
    "partNumbers": [
      {
        "part": "HM50464",
        "manufacturer": "Hitachi"
      },
      {
        "part": "HM50464",
        "manufacturer": "Renesas"
      }
    ],
    "era": "mid-1980s",
    "organization": "64Kx4",
    "capacityBits": 262144,
    "pinCount": 18,
    "packages": [
      "DIP-18"
    ],
    "datasheets": [
      {
        "url": "https://www.alldatasheet.com/view.jsp?Searchword=HM50464"
      },
      {
        "url": "https://www.datasheetarchive.com/HM50464-datasheet.html"
      },
      {
        "url": "https://archive.org/search?query=HM50464%20datasheet"
      }
    ],
    "replacements": [
      {
        "part": "4464 64K×4 class, matching speed",
        "kind": "drop-in"
      }
    ],
    "provenance": {
      "description": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "unified_ic_catalog.json"
      },
      "pinout": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "unified_ic_catalog.json"
      },
      "specs": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "unified_ic_catalog.json"
      },
      "datasheets": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "download-report.json"
      },
      "howItWorks": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "hand-authored memory reference (verify against datasheet)"
      },
      "replacements": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "hand-authored replacement guidance"
      }
    },
    "pinout": [
      "OE",
      "D0",
      "D1",
      "WE",
      "RAS",
      "A6",
      "A5",
      "A4",
      "VCC",
      "A7",
      "A3",
      "A2",
      "A1",
      "A0",
      "D2",
      "CAS",
      "D3",
      "VSS"
    ],
    "specs": [
      {
        "label": "Supply voltage",
        "value": "single +5V"
      },
      {
        "label": "Speed",
        "value": "~80–150ns"
      },
      {
        "label": "Era",
        "value": "mid-1980s"
      },
      {
        "label": "Packages",
        "value": "DIP-18"
      }
    ],
    "howItWorks": "Hitachi (HM50464 numbering)'s marking of the 4464 64K×4 class.\n\nSee the TMS4464 entry for the generation's behaviour; parts interchange within speed grades."
  },
  {
    "slug": "hm51464",
    "id": "HM51464",
    "kind": "part",
    "category": "dram",
    "subcategory": "4464",
    "technology": "DRAM",
    "description": "Common in Japanese-built boards",
    "partNumbers": [
      {
        "part": "HM51464",
        "manufacturer": "Hitachi"
      },
      {
        "part": "HM51464",
        "manufacturer": "Renesas"
      }
    ],
    "era": "mid-1980s",
    "organization": "64Kx4",
    "capacityBits": 262144,
    "pinCount": 18,
    "packages": [
      "DIP-18"
    ],
    "datasheets": [
      {
        "url": "https://www.alldatasheet.com/view.jsp?Searchword=HM51464"
      },
      {
        "url": "https://archive.org/search?query=HM51464%20datasheet"
      }
    ],
    "replacements": [
      {
        "part": "4464 64K×4 class, matching speed",
        "kind": "drop-in"
      }
    ],
    "provenance": {
      "description": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "unified_ic_catalog.json"
      },
      "pinout": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "unified_ic_catalog.json"
      },
      "specs": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "unified_ic_catalog.json"
      },
      "datasheets": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "download-report.json"
      },
      "howItWorks": {
        "status": "unconfirmed",
        "confidence": "low",
        "source": "hand-authored memory reference (verify against datasheet)"
      },
      "replacements": {
        "status": "unconfirmed",
        "confidence": "low",
        "source": "hand-authored replacement guidance"
      }
    },
    "pinout": [
      "OE",
      "D0",
      "D1",
      "WE",
      "RAS",
      "A6",
      "A5",
      "A4",
      "VCC",
      "A7",
      "A3",
      "A2",
      "A1",
      "A0",
      "D2",
      "CAS",
      "D3",
      "VSS"
    ],
    "specs": [
      {
        "label": "Supply voltage",
        "value": "single +5V"
      },
      {
        "label": "Speed",
        "value": "~80–150ns"
      },
      {
        "label": "Era",
        "value": "mid-1980s"
      },
      {
        "label": "Packages",
        "value": "DIP-18"
      }
    ],
    "howItWorks": "Hitachi (HM51464 numbering)'s marking of the 4464 64K×4 class.\n\nSee the TMS4464 entry for the generation's behaviour; parts interchange within speed grades."
  },
  {
    "slug": "mb81464",
    "id": "MB81464",
    "kind": "part",
    "category": "dram",
    "subcategory": "4464",
    "technology": "DRAM",
    "description": "Staple second-source",
    "partNumbers": [
      {
        "part": "MB81464",
        "manufacturer": "Fujitsu"
      },
      {
        "part": "MB81464",
        "manufacturer": "Spansion"
      }
    ],
    "era": "mid-1980s",
    "organization": "64Kx4",
    "capacityBits": 262144,
    "pinCount": 18,
    "packages": [
      "DIP-18"
    ],
    "datasheets": [
      {
        "url": "https://www.alldatasheet.com/view.jsp?Searchword=MB81464"
      },
      {
        "url": "https://www.datasheetarchive.com/MB81464-datasheet.html"
      },
      {
        "url": "https://archive.org/search?query=MB81464%20datasheet"
      }
    ],
    "replacements": [
      {
        "part": "4464 64K×4 class, matching speed",
        "kind": "drop-in"
      }
    ],
    "provenance": {
      "description": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "unified_ic_catalog.json"
      },
      "pinout": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "unified_ic_catalog.json"
      },
      "specs": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "unified_ic_catalog.json"
      },
      "datasheets": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "download-report.json"
      },
      "howItWorks": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "hand-authored memory reference (verify against datasheet)"
      },
      "replacements": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "hand-authored replacement guidance"
      }
    },
    "pinout": [
      "OE",
      "D0",
      "D1",
      "WE",
      "RAS",
      "A6",
      "A5",
      "A4",
      "VCC",
      "A7",
      "A3",
      "A2",
      "A1",
      "A0",
      "D2",
      "CAS",
      "D3",
      "VSS"
    ],
    "specs": [
      {
        "label": "Supply voltage",
        "value": "single +5V"
      },
      {
        "label": "Speed",
        "value": "~80–150ns"
      },
      {
        "label": "Era",
        "value": "mid-1980s"
      },
      {
        "label": "Packages",
        "value": "DIP-18"
      }
    ],
    "howItWorks": "Fujitsu's marking of the 4464 64K×4 class.\n\nSee the TMS4464 entry for the generation's behaviour; parts interchange within speed grades."
  },
  {
    "slug": "m5m4464",
    "id": "M5M4464",
    "kind": "part",
    "category": "dram",
    "subcategory": "4464",
    "technology": "DRAM",
    "description": "Common late-80s chip",
    "partNumbers": [
      {
        "part": "M5M4464",
        "manufacturer": "Mitsubishi"
      },
      {
        "part": "M5M4464",
        "manufacturer": "Renesas"
      }
    ],
    "era": "mid-1980s",
    "organization": "64Kx4",
    "capacityBits": 262144,
    "pinCount": 18,
    "packages": [
      "DIP-18"
    ],
    "datasheets": [
      {
        "url": "https://www.alldatasheet.com/view.jsp?Searchword=M5M4464"
      },
      {
        "url": "https://www.datasheetarchive.com/M5M4464-datasheet.html"
      },
      {
        "url": "https://archive.org/search?query=M5M4464%20datasheet"
      }
    ],
    "replacements": [
      {
        "part": "4464 64K×4 class, matching speed",
        "kind": "drop-in"
      }
    ],
    "provenance": {
      "description": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "unified_ic_catalog.json"
      },
      "pinout": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "unified_ic_catalog.json"
      },
      "specs": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "unified_ic_catalog.json"
      },
      "datasheets": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "download-report.json"
      },
      "howItWorks": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "hand-authored memory reference (verify against datasheet)"
      },
      "replacements": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "hand-authored replacement guidance"
      }
    },
    "pinout": [
      "OE",
      "D0",
      "D1",
      "WE",
      "RAS",
      "A6",
      "A5",
      "A4",
      "VCC",
      "A7",
      "A3",
      "A2",
      "A1",
      "A0",
      "D2",
      "CAS",
      "D3",
      "VSS"
    ],
    "specs": [
      {
        "label": "Supply voltage",
        "value": "single +5V"
      },
      {
        "label": "Speed",
        "value": "~80–150ns"
      },
      {
        "label": "Era",
        "value": "mid-1980s"
      },
      {
        "label": "Packages",
        "value": "DIP-18"
      }
    ],
    "howItWorks": "Mitsubishi's marking of the 4464 64K×4 class.\n\nSee the TMS4464 entry for the generation's behaviour; parts interchange within speed grades."
  },
  {
    "slug": "tc51464",
    "id": "TC51464",
    "kind": "part",
    "category": "dram",
    "subcategory": "4464-ish",
    "technology": "DRAM",
    "description": "Toshiba TC51xxx family",
    "partNumbers": [
      {
        "part": "TC51464",
        "manufacturer": "Toshiba"
      }
    ],
    "era": "mid-1980s",
    "organization": "64Kx4",
    "capacityBits": 262144,
    "pinCount": 18,
    "packages": [
      "DIP-18"
    ],
    "datasheets": [
      {
        "url": "https://www.alldatasheet.com/view.jsp?Searchword=TC51464"
      },
      {
        "url": "https://www.datasheetarchive.com/TC51464-datasheet.html"
      },
      {
        "url": "https://archive.org/search?query=TC51464%20datasheet"
      }
    ],
    "replacements": [
      {
        "part": "4464 64K×4 class, matching speed",
        "kind": "drop-in"
      }
    ],
    "provenance": {
      "description": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "unified_ic_catalog.json"
      },
      "pinout": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "unified_ic_catalog.json"
      },
      "specs": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "unified_ic_catalog.json"
      },
      "datasheets": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "download-report.json"
      },
      "howItWorks": {
        "status": "unconfirmed",
        "confidence": "low",
        "source": "hand-authored memory reference (verify against datasheet)"
      },
      "replacements": {
        "status": "unconfirmed",
        "confidence": "low",
        "source": "hand-authored replacement guidance"
      }
    },
    "pinout": [
      "OE",
      "D0",
      "D1",
      "WE",
      "RAS",
      "A6",
      "A5",
      "A4",
      "VCC",
      "A7",
      "A3",
      "A2",
      "A1",
      "A0",
      "D2",
      "CAS",
      "D3",
      "VSS"
    ],
    "specs": [
      {
        "label": "Supply voltage",
        "value": "single +5V"
      },
      {
        "label": "Speed",
        "value": "~80–150ns"
      },
      {
        "label": "Era",
        "value": "mid-1980s"
      },
      {
        "label": "Packages",
        "value": "DIP-18"
      }
    ],
    "howItWorks": "Toshiba (TC51464 numbering)'s marking of the 4464 64K×4 class.\n\nSee the TMS4464 entry for the generation's behaviour; parts interchange within speed grades."
  },
  {
    "slug": "km41464",
    "id": "KM41464",
    "kind": "part",
    "category": "dram",
    "subcategory": "4464",
    "technology": "DRAM",
    "description": "Samsung 64Kx4 DRAM",
    "partNumbers": [
      {
        "part": "KM41464",
        "manufacturer": "Samsung"
      },
      {
        "part": "µPD41464",
        "manufacturer": "NEC",
        "attested": true
      },
      {
        "part": "MSM41464",
        "manufacturer": "OKI",
        "attested": true
      }
    ],
    "era": "mid-1980s",
    "organization": "64Kx4",
    "capacityBits": 262144,
    "pinCount": 18,
    "packages": [
      "DIP-18"
    ],
    "datasheets": [
      {
        "url": "https://www.alldatasheet.com/view.jsp?Searchword=KM41464"
      },
      {
        "url": "https://www.datasheetarchive.com/KM41464-datasheet.html"
      },
      {
        "url": "https://archive.org/search?query=KM41464%20datasheet"
      }
    ],
    "replacements": [
      {
        "part": "4464 64K×4 class, matching speed",
        "kind": "drop-in"
      }
    ],
    "provenance": {
      "description": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "unified_ic_catalog.json"
      },
      "pinout": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "unified_ic_catalog.json"
      },
      "specs": {
        "status": "unconfirmed",
        "confidence": "high",
        "source": "ic_database: NEC Memory Products Volume 1 DRAM DRAM Modules Video RAMs (1993); OKI Memory Data Book (1990)"
      },
      "datasheets": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "download-report.json"
      },
      "howItWorks": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "hand-authored memory reference (verify against datasheet)"
      },
      "replacements": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "hand-authored replacement guidance"
      },
      "citations": {
        "status": "unconfirmed",
        "confidence": "high",
        "source": "ic_database: NEC Memory Products Volume 1 DRAM DRAM Modules Video RAMs (1993); OKI Memory Data Book (1990)"
      }
    },
    "pinout": [
      "OE",
      "D0",
      "D1",
      "WE",
      "RAS",
      "A6",
      "A5",
      "A4",
      "VCC",
      "A7",
      "A3",
      "A2",
      "A1",
      "A0",
      "D2",
      "CAS",
      "D3",
      "VSS"
    ],
    "specs": [
      {
        "label": "Supply voltage",
        "value": "4.5–5.5 V"
      },
      {
        "label": "Speed",
        "value": "~80–150ns"
      },
      {
        "label": "Era",
        "value": "mid-1980s"
      },
      {
        "label": "Packages",
        "value": "DIP-18"
      }
    ],
    "howItWorks": "Samsung's marking of the 4464 64K×4 class.\n\nSee the TMS4464 entry for the generation's behaviour; parts interchange within speed grades.",
    "corpusKey": "41464",
    "citations": [
      {
        "id": "1990_OKI_Memory_Data_Book",
        "title": "OKI Memory Data Book",
        "publisher": "OKI",
        "year": 1990,
        "part": "MSM41464"
      },
      {
        "id": "1993_NEC_Memory_Products_Volume_1_DRAM_DRAM_Modules_Video_RAMs",
        "title": "NEC Memory Products Volume 1 DRAM DRAM Modules Video RAMs",
        "publisher": "NEC",
        "year": 1993,
        "part": "µPD41464"
      }
    ]
  },
  {
    "slug": "41256-generic",
    "id": "41256 (generic)",
    "kind": "family",
    "category": "dram",
    "subcategory": "41256",
    "technology": "DRAM",
    "description": "Common 256Kx1 DRAM in 80s upgrades",
    "partNumbers": [
      {
        "part": "41256 (generic)",
        "manufacturer": "Generic"
      }
    ],
    "era": "mid-1980s",
    "organization": "256Kx1",
    "capacityBits": 262144,
    "pinCount": 16,
    "packages": [
      "DIP-16"
    ],
    "datasheets": [
      {
        "url": "https://www.alldatasheet.com/view.jsp?Searchword=41256 (GENERIC)"
      },
      {
        "url": "https://www.datasheetarchive.com/41256 (GENERIC)-datasheet.html"
      },
      {
        "url": "https://archive.org/search?query=41256 (GENERIC)%20datasheet"
      }
    ],
    "replacements": [
      {
        "part": "any vendor 41256, matching speed",
        "kind": "drop-in"
      },
      {
        "part": "4164",
        "kind": "functional",
        "note": "only on boards strapped for 64K parts"
      }
    ],
    "provenance": {
      "description": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "unified_ic_catalog.json"
      },
      "pinout": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "unified_ic_catalog.json"
      },
      "specs": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "unified_ic_catalog.json"
      },
      "datasheets": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "download-report.json"
      },
      "howItWorks": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "hand-authored memory reference (verify against datasheet)"
      },
      "replacements": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "hand-authored replacement guidance"
      }
    },
    "pinout": [
      "A8",
      "DIN",
      "WE",
      "RAS",
      "A0",
      "A2",
      "A1",
      "VCC",
      "A7",
      "A5",
      "A4",
      "A3",
      "A6",
      "DOUT",
      "CAS",
      "VSS"
    ],
    "specs": [
      {
        "label": "Supply voltage",
        "value": "single +5V"
      },
      {
        "label": "Speed",
        "value": "~80–150ns"
      },
      {
        "label": "Era",
        "value": "mid-1980s"
      },
      {
        "label": "Packages",
        "value": "DIP-16"
      }
    ],
    "howItWorks": "Family bucket anchor for the 256K×1 generation: the 4164's pinout with A8 on the old no-connect - which is why so many boards jumper between the two. Single 5 V, 16-pin, CAS-before-RAS refresh arrives as standard equipment. The PC/AT era's memory (nine per bank with parity), Amiga expansions, Mac Pluses, and every '256K' upgrade of the mid 80s.\n\nLike all classic DRAMs it multiplexes its address: the row half is latched by /RAS falling, the column half by /CAS, halving the address pins. Each bit is a capacitor that leaks, so every row must be refreshed within the retention window (2 ms on early parts, 4 ms later) - by normal accesses, /RAS-only refresh cycles from the system's refresh logic, or (on later generations) CAS-before-RAS refresh with the on-chip row counter."
  },
  {
    "slug": "mk41256",
    "id": "MK41256",
    "kind": "part",
    "category": "dram",
    "subcategory": "41256",
    "technology": "DRAM",
    "description": "Seen in expanded 8/16-bit systems",
    "partNumbers": [
      {
        "part": "MK41256",
        "manufacturer": "Mostek"
      },
      {
        "part": "MK41256",
        "manufacturer": "SGS-Thomson"
      },
      {
        "part": "MK41256",
        "manufacturer": "STMicroelectronics"
      },
      {
        "part": "µPD41256",
        "manufacturer": "NEC",
        "attested": true
      }
    ],
    "era": "mid-1980s",
    "organization": "256Kx1",
    "capacityBits": 262144,
    "pinCount": 16,
    "packages": [
      "DIP-16"
    ],
    "datasheets": [
      {
        "url": "https://www.alldatasheet.com/view.jsp?Searchword=MK41256"
      },
      {
        "url": "https://archive.org/search?query=MK41256%20datasheet"
      }
    ],
    "replacements": [
      {
        "part": "41256 256K×1 class, matching speed",
        "kind": "drop-in"
      }
    ],
    "provenance": {
      "description": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "unified_ic_catalog.json"
      },
      "pinout": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "ic_database: NEC Memory Products Volume 1 DRAM DRAM Modules Video RAMs (1993)"
      },
      "specs": {
        "status": "unconfirmed",
        "confidence": "high",
        "source": "ic_database: NEC Memory Products Volume 1 DRAM DRAM Modules Video RAMs (1993)"
      },
      "datasheets": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "download-report.json"
      },
      "howItWorks": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "hand-authored memory reference (verify against datasheet)"
      },
      "replacements": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "hand-authored replacement guidance"
      },
      "citations": {
        "status": "unconfirmed",
        "confidence": "high",
        "source": "ic_database: NEC Memory Products Volume 1 DRAM DRAM Modules Video RAMs (1993)"
      }
    },
    "pinout": [
      "A8",
      "DIN",
      "WE",
      "RAS",
      "A0",
      "A2",
      "A1",
      "VCC",
      "A7",
      "A5",
      "A4",
      "A3",
      "A6",
      "DOUT",
      "CAS",
      "VSS"
    ],
    "specs": [
      {
        "label": "Supply voltage",
        "value": "4.5–5.5 V"
      },
      {
        "label": "Speed",
        "value": "~80–150ns"
      },
      {
        "label": "Era",
        "value": "mid-1980s"
      },
      {
        "label": "Packages",
        "value": "DIP-16"
      }
    ],
    "howItWorks": "Mostek's marking of the 41256 256K×1 class.\n\nSee the 41256-generic family entry for the generation's behaviour; parts interchange within speed grades.",
    "corpusKey": "41256",
    "citations": [
      {
        "id": "1993_NEC_Memory_Products_Volume_1_DRAM_DRAM_Modules_Video_RAMs",
        "title": "NEC Memory Products Volume 1 DRAM DRAM Modules Video RAMs",
        "publisher": "NEC",
        "year": 1993,
        "part": "µPD41256"
      }
    ]
  },
  {
    "slug": "tms4256",
    "id": "TMS4256",
    "kind": "part",
    "category": "dram",
    "subcategory": "41256-ish",
    "technology": "DRAM",
    "description": "TI naming style for 256Kx1",
    "partNumbers": [
      {
        "part": "TMS4256",
        "manufacturer": "Texas Instruments"
      }
    ],
    "era": "mid-1980s",
    "organization": "256Kx1",
    "capacityBits": 262144,
    "pinCount": 16,
    "packages": [
      "DIP-16"
    ],
    "datasheets": [
      {
        "url": "https://www.alldatasheet.com/view.jsp?Searchword=TMS4256"
      },
      {
        "url": "https://www.datasheetarchive.com/TMS4256-datasheet.html"
      },
      {
        "url": "https://archive.org/search?query=TMS4256%20datasheet"
      }
    ],
    "replacements": [
      {
        "part": "41256 256K×1 class, matching speed",
        "kind": "drop-in"
      }
    ],
    "provenance": {
      "description": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "unified_ic_catalog.json"
      },
      "pinout": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "unified_ic_catalog.json"
      },
      "specs": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "unified_ic_catalog.json"
      },
      "datasheets": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "download-report.json"
      },
      "howItWorks": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "hand-authored memory reference (verify against datasheet)"
      },
      "replacements": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "hand-authored replacement guidance"
      }
    },
    "pinout": [
      "A8",
      "DIN",
      "WE",
      "RAS",
      "A0",
      "A2",
      "A1",
      "VCC",
      "A7",
      "A5",
      "A4",
      "A3",
      "A6",
      "DOUT",
      "CAS",
      "VSS"
    ],
    "specs": [
      {
        "label": "Supply voltage",
        "value": "single +5V"
      },
      {
        "label": "Speed",
        "value": "~80–150ns"
      },
      {
        "label": "Era",
        "value": "mid-1980s"
      },
      {
        "label": "Packages",
        "value": "DIP-16"
      }
    ],
    "howItWorks": "TI (TMS4256 numbering)'s marking of the 41256 256K×1 class.\n\nSee the 41256-generic family entry for the generation's behaviour; parts interchange within speed grades."
  },
  {
    "slug": "upd41256",
    "id": "uPD41256",
    "kind": "part",
    "category": "dram",
    "subcategory": "41256",
    "technology": "DRAM",
    "description": "Very common Japanese 256Kx1",
    "partNumbers": [
      {
        "part": "uPD41256",
        "manufacturer": "NEC"
      },
      {
        "part": "uPD41256",
        "manufacturer": "Renesas"
      }
    ],
    "era": "mid-1980s",
    "organization": "256Kx1",
    "capacityBits": 262144,
    "pinCount": 16,
    "packages": [
      "DIP-16"
    ],
    "datasheets": [
      {
        "url": "https://www.alldatasheet.com/view.jsp?Searchword=UPD41256"
      },
      {
        "url": "https://www.datasheetarchive.com/UPD41256-datasheet.html"
      },
      {
        "url": "https://archive.org/search?query=UPD41256%20datasheet"
      }
    ],
    "replacements": [
      {
        "part": "41256 256K×1 class, matching speed",
        "kind": "drop-in"
      }
    ],
    "provenance": {
      "description": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "unified_ic_catalog.json"
      },
      "pinout": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "ic_database: NEC Memory Products Volume 1 DRAM DRAM Modules Video RAMs (1993)"
      },
      "specs": {
        "status": "unconfirmed",
        "confidence": "high",
        "source": "ic_database: NEC Memory Products Volume 1 DRAM DRAM Modules Video RAMs (1993)"
      },
      "datasheets": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "download-report.json"
      },
      "howItWorks": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "hand-authored memory reference (verify against datasheet)"
      },
      "replacements": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "hand-authored replacement guidance"
      },
      "citations": {
        "status": "unconfirmed",
        "confidence": "high",
        "source": "ic_database: NEC Memory Products Volume 1 DRAM DRAM Modules Video RAMs (1993)"
      }
    },
    "pinout": [
      "A8",
      "DIN",
      "WE",
      "RAS",
      "A0",
      "A2",
      "A1",
      "VCC",
      "A7",
      "A5",
      "A4",
      "A3",
      "A6",
      "DOUT",
      "CAS",
      "VSS"
    ],
    "specs": [
      {
        "label": "Supply voltage",
        "value": "4.5–5.5 V"
      },
      {
        "label": "Speed",
        "value": "~80–150ns"
      },
      {
        "label": "Era",
        "value": "mid-1980s"
      },
      {
        "label": "Packages",
        "value": "DIP-16"
      }
    ],
    "howItWorks": "NEC's marking of the 41256 256K×1 class.\n\nSee the 41256-generic family entry for the generation's behaviour; parts interchange within speed grades.",
    "corpusKey": "41256",
    "citations": [
      {
        "id": "1993_NEC_Memory_Products_Volume_1_DRAM_DRAM_Modules_Video_RAMs",
        "title": "NEC Memory Products Volume 1 DRAM DRAM Modules Video RAMs",
        "publisher": "NEC",
        "year": 1993,
        "part": "µPD41256"
      }
    ]
  },
  {
    "slug": "hm50256-hm51256",
    "id": "HM50256 / HM51256",
    "kind": "family",
    "category": "dram",
    "subcategory": "41256",
    "technology": "DRAM",
    "description": "Common on memory cards/expansions",
    "partNumbers": [
      {
        "part": "HM50256 / HM51256",
        "manufacturer": "Hitachi"
      },
      {
        "part": "HM50256 / HM51256",
        "manufacturer": "Renesas"
      }
    ],
    "era": "mid-1980s",
    "organization": "256Kx1",
    "capacityBits": 262144,
    "pinCount": 16,
    "packages": [
      "DIP-16"
    ],
    "datasheets": [
      {
        "url": "https://www.alldatasheet.com/view.jsp?Searchword=HM50256 / HM51256"
      },
      {
        "url": "https://archive.org/search?query=HM50256 / HM51256%20datasheet"
      }
    ],
    "replacements": [
      {
        "part": "41256 class, matching speed",
        "kind": "drop-in"
      }
    ],
    "provenance": {
      "description": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "unified_ic_catalog.json"
      },
      "pinout": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "unified_ic_catalog.json"
      },
      "specs": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "unified_ic_catalog.json"
      },
      "datasheets": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "download-report.json"
      },
      "howItWorks": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "hand-authored memory reference (verify against datasheet)"
      },
      "replacements": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "hand-authored replacement guidance"
      }
    },
    "pinout": [
      "A8",
      "DIN",
      "WE",
      "RAS",
      "A0",
      "A2",
      "A1",
      "VCC",
      "A7",
      "A5",
      "A4",
      "A3",
      "A6",
      "DOUT",
      "CAS",
      "VSS"
    ],
    "specs": [
      {
        "label": "Supply voltage",
        "value": "single +5V"
      },
      {
        "label": "Speed",
        "value": "~80–150ns"
      },
      {
        "label": "Era",
        "value": "mid-1980s"
      },
      {
        "label": "Packages",
        "value": "DIP-16"
      }
    ],
    "howItWorks": "Family bucket: Hitachi's 256K×1 markings (HM50256, HM51256 generations).\n\nSee the 41256 family anchor."
  },
  {
    "slug": "mb81256",
    "id": "MB81256",
    "kind": "part",
    "category": "dram",
    "subcategory": "41256",
    "technology": "DRAM",
    "description": "Very common marking",
    "partNumbers": [
      {
        "part": "MB81256",
        "manufacturer": "Fujitsu"
      },
      {
        "part": "MB81256",
        "manufacturer": "Spansion"
      }
    ],
    "era": "mid-1980s",
    "organization": "256Kx1",
    "capacityBits": 262144,
    "pinCount": 16,
    "packages": [
      "DIP-16"
    ],
    "datasheets": [
      {
        "url": "https://www.alldatasheet.com/view.jsp?Searchword=MB81256"
      },
      {
        "url": "https://www.datasheetarchive.com/MB81256-datasheet.html"
      },
      {
        "url": "https://archive.org/search?query=MB81256%20datasheet"
      }
    ],
    "replacements": [
      {
        "part": "41256 256K×1 class, matching speed",
        "kind": "drop-in"
      }
    ],
    "provenance": {
      "description": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "unified_ic_catalog.json"
      },
      "pinout": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "unified_ic_catalog.json"
      },
      "specs": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "unified_ic_catalog.json"
      },
      "datasheets": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "download-report.json"
      },
      "howItWorks": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "hand-authored memory reference (verify against datasheet)"
      },
      "replacements": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "hand-authored replacement guidance"
      }
    },
    "pinout": [
      "A8",
      "DIN",
      "WE",
      "RAS",
      "A0",
      "A2",
      "A1",
      "VCC",
      "A7",
      "A5",
      "A4",
      "A3",
      "A6",
      "DOUT",
      "CAS",
      "VSS"
    ],
    "specs": [
      {
        "label": "Supply voltage",
        "value": "single +5V"
      },
      {
        "label": "Speed",
        "value": "~80–150ns"
      },
      {
        "label": "Era",
        "value": "mid-1980s"
      },
      {
        "label": "Packages",
        "value": "DIP-16"
      }
    ],
    "howItWorks": "Fujitsu's marking of the 41256 256K×1 class.\n\nSee the 41256-generic family entry for the generation's behaviour; parts interchange within speed grades."
  },
  {
    "slug": "m5m4256",
    "id": "M5M4256",
    "kind": "part",
    "category": "dram",
    "subcategory": "41256-ish",
    "technology": "DRAM",
    "description": "Common variant",
    "partNumbers": [
      {
        "part": "M5M4256",
        "manufacturer": "Mitsubishi"
      },
      {
        "part": "M5M4256",
        "manufacturer": "Renesas"
      }
    ],
    "era": "mid-1980s",
    "organization": "256Kx1",
    "capacityBits": 262144,
    "pinCount": 16,
    "packages": [
      "DIP-16"
    ],
    "datasheets": [
      {
        "url": "https://www.alldatasheet.com/view.jsp?Searchword=M5M4256"
      },
      {
        "url": "https://www.datasheetarchive.com/M5M4256-datasheet.html"
      },
      {
        "url": "https://archive.org/search?query=M5M4256%20datasheet"
      }
    ],
    "replacements": [
      {
        "part": "41256 256K×1 class, matching speed",
        "kind": "drop-in"
      }
    ],
    "provenance": {
      "description": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "unified_ic_catalog.json"
      },
      "pinout": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "unified_ic_catalog.json"
      },
      "specs": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "unified_ic_catalog.json"
      },
      "datasheets": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "download-report.json"
      },
      "howItWorks": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "hand-authored memory reference (verify against datasheet)"
      },
      "replacements": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "hand-authored replacement guidance"
      }
    },
    "pinout": [
      "A8",
      "DIN",
      "WE",
      "RAS",
      "A0",
      "A2",
      "A1",
      "VCC",
      "A7",
      "A5",
      "A4",
      "A3",
      "A6",
      "DOUT",
      "CAS",
      "VSS"
    ],
    "specs": [
      {
        "label": "Supply voltage",
        "value": "single +5V"
      },
      {
        "label": "Speed",
        "value": "~80–150ns"
      },
      {
        "label": "Era",
        "value": "mid-1980s"
      },
      {
        "label": "Packages",
        "value": "DIP-16"
      }
    ],
    "howItWorks": "Mitsubishi's marking of the 41256 256K×1 class.\n\nSee the 41256-generic family entry for the generation's behaviour; parts interchange within speed grades."
  },
  {
    "slug": "msm51256",
    "id": "MSM51256",
    "kind": "part",
    "category": "dram",
    "subcategory": "41256-ish",
    "technology": "DRAM",
    "description": "Seen in industrial/arcade",
    "partNumbers": [
      {
        "part": "MSM51256",
        "manufacturer": "OKI"
      }
    ],
    "era": "mid-1980s",
    "organization": "256Kx1",
    "capacityBits": 262144,
    "pinCount": 16,
    "packages": [
      "DIP-16"
    ],
    "datasheets": [
      {
        "url": "https://www.alldatasheet.com/view.jsp?Searchword=MSM51256"
      },
      {
        "url": "https://www.datasheetarchive.com/MSM51256-datasheet.html"
      },
      {
        "url": "https://archive.org/search?query=MSM51256%20datasheet"
      }
    ],
    "replacements": [
      {
        "part": "41256 256K×1 class, matching speed",
        "kind": "drop-in"
      }
    ],
    "provenance": {
      "description": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "unified_ic_catalog.json"
      },
      "pinout": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "unified_ic_catalog.json"
      },
      "specs": {
        "status": "unconfirmed",
        "confidence": "high",
        "source": "ic_database: OKI Memory Data Book (1990)"
      },
      "datasheets": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "download-report.json"
      },
      "howItWorks": {
        "status": "unconfirmed",
        "confidence": "low",
        "source": "hand-authored memory reference (verify against datasheet)"
      },
      "replacements": {
        "status": "unconfirmed",
        "confidence": "low",
        "source": "hand-authored replacement guidance"
      },
      "citations": {
        "status": "unconfirmed",
        "confidence": "high",
        "source": "ic_database: OKI Memory Data Book (1990)"
      }
    },
    "pinout": [
      "A8",
      "DIN",
      "WE",
      "RAS",
      "A0",
      "A2",
      "A1",
      "VCC",
      "A7",
      "A5",
      "A4",
      "A3",
      "A6",
      "DOUT",
      "CAS",
      "VSS"
    ],
    "specs": [
      {
        "label": "Supply voltage",
        "value": "4.5–5.5 V"
      },
      {
        "label": "Speed",
        "value": "~80–150ns"
      },
      {
        "label": "Era",
        "value": "mid-1980s"
      },
      {
        "label": "Packages",
        "value": "DIP-16"
      }
    ],
    "howItWorks": "OKI's marking of the 41256 256K×1 class.\n\nSee the 41256-generic family entry for the generation's behaviour; parts interchange within speed grades.",
    "corpusKey": "51256",
    "citations": [
      {
        "id": "1990_OKI_Memory_Data_Book",
        "title": "OKI Memory Data Book",
        "publisher": "OKI",
        "year": 1990,
        "part": "MSM51256"
      }
    ]
  },
  {
    "slug": "tc55257",
    "id": "TC55257",
    "kind": "part",
    "category": "dram",
    "subcategory": "41256-ish",
    "technology": "DRAM",
    "description": "Toshiba TC55xxx naming",
    "partNumbers": [
      {
        "part": "TC55257",
        "manufacturer": "Toshiba"
      }
    ],
    "era": "mid-1980s",
    "organization": "256Kx1",
    "capacityBits": 262144,
    "pinCount": 16,
    "packages": [
      "DIP-16"
    ],
    "datasheets": [
      {
        "url": "https://www.alldatasheet.com/view.jsp?Searchword=TC55257"
      },
      {
        "url": "https://www.datasheetarchive.com/TC55257-datasheet.html"
      },
      {
        "url": "https://archive.org/search?query=TC55257%20datasheet"
      }
    ],
    "replacements": [
      {
        "part": "41256 class",
        "kind": "functional",
        "note": "if truly a DRAM position"
      },
      {
        "part": "62256",
        "kind": "functional",
        "note": "if actually the SRAM"
      }
    ],
    "provenance": {
      "description": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "unified_ic_catalog.json"
      },
      "pinout": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "unified_ic_catalog.json"
      },
      "specs": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "unified_ic_catalog.json"
      },
      "datasheets": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "download-report.json"
      },
      "howItWorks": {
        "status": "unconfirmed",
        "confidence": "low",
        "source": "hand-authored memory reference (verify against datasheet)"
      },
      "replacements": {
        "status": "unconfirmed",
        "confidence": "low",
        "source": "hand-authored replacement guidance"
      }
    },
    "pinout": [
      "A8",
      "DIN",
      "WE",
      "RAS",
      "A0",
      "A2",
      "A1",
      "VCC",
      "A7",
      "A5",
      "A4",
      "A3",
      "A6",
      "DOUT",
      "CAS",
      "VSS"
    ],
    "specs": [
      {
        "label": "Supply voltage",
        "value": "single +5V"
      },
      {
        "label": "Speed",
        "value": "~80–150ns"
      },
      {
        "label": "Era",
        "value": "mid-1980s"
      },
      {
        "label": "Packages",
        "value": "DIP-16"
      }
    ],
    "howItWorks": "Caution: as with the TC5565, this Toshiba number is better documented as a 32K×8 CMOS SRAM (62256 class) than as the seed's 256K×1 DRAM claim. Identify from the board: 16-pin bank chip = DRAM class (Toshiba's TC511256 lineage); 28-pin byte-wide = the SRAM.\n\nOrder by what the position actually is."
  },
  {
    "slug": "51256",
    "id": "51256",
    "kind": "part",
    "category": "dram",
    "subcategory": "41256",
    "technology": "DRAM",
    "description": "Intel 256Kx1 DRAM",
    "partNumbers": [
      {
        "part": "51256",
        "manufacturer": "Generic"
      },
      {
        "part": "MK51256",
        "manufacturer": "Mostek"
      },
      {
        "part": "MK51256",
        "manufacturer": "SGS-Thomson"
      },
      {
        "part": "MK51256",
        "manufacturer": "STMicroelectronics"
      },
      {
        "part": "TMS51256",
        "manufacturer": "Texas Instruments"
      },
      {
        "part": "MCM51256",
        "manufacturer": "Motorola"
      },
      {
        "part": "MCM51256",
        "manufacturer": "ON Semiconductor"
      },
      {
        "part": "UPD51256",
        "manufacturer": "NEC"
      },
      {
        "part": "UPD51256",
        "manufacturer": "Renesas"
      },
      {
        "part": "HM51256",
        "manufacturer": "Hitachi"
      },
      {
        "part": "HM51256",
        "manufacturer": "Renesas"
      },
      {
        "part": "MB51256",
        "manufacturer": "Fujitsu"
      },
      {
        "part": "MB51256",
        "manufacturer": "Spansion"
      },
      {
        "part": "KM51256",
        "manufacturer": "Samsung"
      },
      {
        "part": "MT51256",
        "manufacturer": "Micron"
      },
      {
        "part": "HY51256",
        "manufacturer": "Hyundai"
      },
      {
        "part": "HY51256",
        "manufacturer": "Hynix"
      },
      {
        "part": "HY51256",
        "manufacturer": "SK Hynix"
      },
      {
        "part": "TC51256",
        "manufacturer": "Toshiba"
      },
      {
        "part": "AM51256",
        "manufacturer": "AMD"
      },
      {
        "part": "AM51256",
        "manufacturer": "Spansion"
      },
      {
        "part": "M5K51256",
        "manufacturer": "Mitsubishi"
      },
      {
        "part": "M5K51256",
        "manufacturer": "Renesas"
      },
      {
        "part": "GM51256",
        "manufacturer": "Goldstar"
      },
      {
        "part": "GM51256",
        "manufacturer": "LG Semicon"
      },
      {
        "part": "GM51256",
        "manufacturer": "Hynix"
      },
      {
        "part": "MSM51256",
        "manufacturer": "OKI",
        "attested": true
      }
    ],
    "era": "mid-1980s",
    "organization": "256Kx1",
    "capacityBits": 262144,
    "pinCount": 16,
    "packages": [
      "DIP-16"
    ],
    "datasheets": [
      {
        "url": "https://www.alldatasheet.com/view.jsp?Searchword=51256"
      },
      {
        "url": "https://www.datasheetarchive.com/51256-datasheet.html"
      },
      {
        "url": "https://archive.org/search?query=51256%20datasheet"
      }
    ],
    "replacements": [
      {
        "part": "41256 256K×1 class, matching speed",
        "kind": "drop-in"
      }
    ],
    "provenance": {
      "description": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "unified_ic_catalog.json"
      },
      "pinout": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "unified_ic_catalog.json"
      },
      "specs": {
        "status": "unconfirmed",
        "confidence": "high",
        "source": "ic_database: OKI Memory Data Book (1990)"
      },
      "datasheets": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "download-report.json"
      },
      "howItWorks": {
        "status": "unconfirmed",
        "confidence": "low",
        "source": "hand-authored memory reference (verify against datasheet)"
      },
      "replacements": {
        "status": "unconfirmed",
        "confidence": "low",
        "source": "hand-authored replacement guidance"
      },
      "citations": {
        "status": "unconfirmed",
        "confidence": "high",
        "source": "ic_database: OKI Memory Data Book (1990)"
      }
    },
    "pinout": [
      "A8",
      "DIN",
      "WE",
      "RAS",
      "A0",
      "A2",
      "A1",
      "VCC",
      "A7",
      "A5",
      "A4",
      "A3",
      "A6",
      "DOUT",
      "CAS",
      "VSS"
    ],
    "specs": [
      {
        "label": "Supply voltage",
        "value": "4.5–5.5 V"
      },
      {
        "label": "Speed",
        "value": "~80–150ns"
      },
      {
        "label": "Era",
        "value": "mid-1980s"
      },
      {
        "label": "Packages",
        "value": "DIP-16"
      }
    ],
    "howItWorks": "Intel (51256 numbering)'s marking of the 41256 256K×1 class.\n\nSee the 41256-generic family entry for the generation's behaviour; parts interchange within speed grades.",
    "corpusKey": "51256",
    "citations": [
      {
        "id": "1990_OKI_Memory_Data_Book",
        "title": "OKI Memory Data Book",
        "publisher": "OKI",
        "year": 1990,
        "part": "MSM51256"
      }
    ]
  },
  {
    "slug": "am41256",
    "id": "AM41256",
    "kind": "part",
    "category": "dram",
    "subcategory": "41256",
    "technology": "DRAM",
    "description": "AMD 256Kx1 DRAM",
    "partNumbers": [
      {
        "part": "AM41256",
        "manufacturer": "AMD"
      },
      {
        "part": "AM41256",
        "manufacturer": "Spansion"
      },
      {
        "part": "µPD41256",
        "manufacturer": "NEC",
        "attested": true
      }
    ],
    "era": "mid-1980s",
    "organization": "256Kx1",
    "capacityBits": 262144,
    "pinCount": 16,
    "packages": [
      "DIP-16"
    ],
    "datasheets": [
      {
        "url": "https://www.alldatasheet.com/view.jsp?Searchword=AM41256"
      },
      {
        "url": "https://archive.org/search?query=AM41256%20datasheet"
      }
    ],
    "replacements": [
      {
        "part": "41256 256K×1 class, matching speed",
        "kind": "drop-in"
      }
    ],
    "provenance": {
      "description": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "unified_ic_catalog.json"
      },
      "pinout": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "ic_database: NEC Memory Products Volume 1 DRAM DRAM Modules Video RAMs (1993)"
      },
      "specs": {
        "status": "unconfirmed",
        "confidence": "high",
        "source": "ic_database: NEC Memory Products Volume 1 DRAM DRAM Modules Video RAMs (1993)"
      },
      "datasheets": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "download-report.json"
      },
      "howItWorks": {
        "status": "unconfirmed",
        "confidence": "low",
        "source": "hand-authored memory reference (verify against datasheet)"
      },
      "replacements": {
        "status": "unconfirmed",
        "confidence": "low",
        "source": "hand-authored replacement guidance"
      },
      "citations": {
        "status": "unconfirmed",
        "confidence": "high",
        "source": "ic_database: NEC Memory Products Volume 1 DRAM DRAM Modules Video RAMs (1993)"
      }
    },
    "pinout": [
      "A8",
      "DIN",
      "WE",
      "RAS",
      "A0",
      "A2",
      "A1",
      "VCC",
      "A7",
      "A5",
      "A4",
      "A3",
      "A6",
      "DOUT",
      "CAS",
      "VSS"
    ],
    "specs": [
      {
        "label": "Supply voltage",
        "value": "4.5–5.5 V"
      },
      {
        "label": "Speed",
        "value": "~80–150ns"
      },
      {
        "label": "Era",
        "value": "mid-1980s"
      },
      {
        "label": "Packages",
        "value": "DIP-16"
      }
    ],
    "howItWorks": "AMD's marking of the 41256 256K×1 class.\n\nSee the 41256-generic family entry for the generation's behaviour; parts interchange within speed grades.",
    "corpusKey": "41256",
    "citations": [
      {
        "id": "1993_NEC_Memory_Products_Volume_1_DRAM_DRAM_Modules_Video_RAMs",
        "title": "NEC Memory Products Volume 1 DRAM DRAM Modules Video RAMs",
        "publisher": "NEC",
        "year": 1993,
        "part": "µPD41256"
      }
    ]
  },
  {
    "slug": "mcm41256",
    "id": "MCM41256",
    "kind": "part",
    "category": "dram",
    "subcategory": "41256",
    "technology": "DRAM",
    "description": "Motorola 256Kx1 DRAM",
    "partNumbers": [
      {
        "part": "MCM41256",
        "manufacturer": "Motorola"
      },
      {
        "part": "MCM41256",
        "manufacturer": "ON Semiconductor"
      },
      {
        "part": "µPD41256",
        "manufacturer": "NEC",
        "attested": true
      }
    ],
    "era": "mid-1980s",
    "organization": "256Kx1",
    "capacityBits": 262144,
    "pinCount": 16,
    "packages": [
      "DIP-16"
    ],
    "datasheets": [
      {
        "url": "https://www.alldatasheet.com/view.jsp?Searchword=MCM41256"
      },
      {
        "url": "https://www.datasheetarchive.com/MCM41256-datasheet.html"
      },
      {
        "url": "https://archive.org/search?query=MCM41256%20datasheet"
      }
    ],
    "replacements": [
      {
        "part": "41256 256K×1 class, matching speed",
        "kind": "drop-in"
      }
    ],
    "provenance": {
      "description": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "unified_ic_catalog.json"
      },
      "pinout": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "ic_database: NEC Memory Products Volume 1 DRAM DRAM Modules Video RAMs (1993)"
      },
      "specs": {
        "status": "unconfirmed",
        "confidence": "high",
        "source": "ic_database: NEC Memory Products Volume 1 DRAM DRAM Modules Video RAMs (1993)"
      },
      "datasheets": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "download-report.json"
      },
      "howItWorks": {
        "status": "unconfirmed",
        "confidence": "low",
        "source": "hand-authored memory reference (verify against datasheet)"
      },
      "replacements": {
        "status": "unconfirmed",
        "confidence": "low",
        "source": "hand-authored replacement guidance"
      },
      "citations": {
        "status": "unconfirmed",
        "confidence": "high",
        "source": "ic_database: NEC Memory Products Volume 1 DRAM DRAM Modules Video RAMs (1993)"
      }
    },
    "pinout": [
      "A8",
      "DIN",
      "WE",
      "RAS",
      "A0",
      "A2",
      "A1",
      "VCC",
      "A7",
      "A5",
      "A4",
      "A3",
      "A6",
      "DOUT",
      "CAS",
      "VSS"
    ],
    "specs": [
      {
        "label": "Supply voltage",
        "value": "4.5–5.5 V"
      },
      {
        "label": "Speed",
        "value": "~80–150ns"
      },
      {
        "label": "Era",
        "value": "mid-1980s"
      },
      {
        "label": "Packages",
        "value": "DIP-16"
      }
    ],
    "howItWorks": "Motorola's marking of the 41256 256K×1 class.\n\nSee the 41256-generic family entry for the generation's behaviour; parts interchange within speed grades.",
    "corpusKey": "41256",
    "citations": [
      {
        "id": "1993_NEC_Memory_Products_Volume_1_DRAM_DRAM_Modules_Video_RAMs",
        "title": "NEC Memory Products Volume 1 DRAM DRAM Modules Video RAMs",
        "publisher": "NEC",
        "year": 1993,
        "part": "µPD41256"
      }
    ]
  },
  {
    "slug": "hyb41256",
    "id": "HYB41256",
    "kind": "part",
    "category": "dram",
    "subcategory": "41256",
    "technology": "DRAM",
    "description": "Siemens 256Kx1 DRAM",
    "partNumbers": [
      {
        "part": "HYB41256",
        "manufacturer": "Hyundai"
      },
      {
        "part": "HYB41256",
        "manufacturer": "Hynix"
      },
      {
        "part": "HYB41256",
        "manufacturer": "SK Hynix"
      }
    ],
    "era": "mid-1980s",
    "organization": "256Kx1",
    "capacityBits": 262144,
    "pinCount": 16,
    "packages": [
      "DIP-16"
    ],
    "datasheets": [
      {
        "url": "https://www.alldatasheet.com/view.jsp?Searchword=HYB41256"
      },
      {
        "url": "https://www.datasheetarchive.com/HYB41256-datasheet.html"
      },
      {
        "url": "https://archive.org/search?query=HYB41256%20datasheet"
      }
    ],
    "replacements": [
      {
        "part": "41256 256K×1 class, matching speed",
        "kind": "drop-in"
      }
    ],
    "provenance": {
      "description": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "unified_ic_catalog.json"
      },
      "pinout": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "unified_ic_catalog.json"
      },
      "specs": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "unified_ic_catalog.json"
      },
      "datasheets": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "download-report.json"
      },
      "howItWorks": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "hand-authored memory reference (verify against datasheet)"
      },
      "replacements": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "hand-authored replacement guidance"
      }
    },
    "pinout": [
      "A8",
      "DIN",
      "WE",
      "RAS",
      "A0",
      "A2",
      "A1",
      "VCC",
      "A7",
      "A5",
      "A4",
      "A3",
      "A6",
      "DOUT",
      "CAS",
      "VSS"
    ],
    "specs": [
      {
        "label": "Supply voltage",
        "value": "single +5V"
      },
      {
        "label": "Speed",
        "value": "~80–150ns"
      },
      {
        "label": "Era",
        "value": "mid-1980s"
      },
      {
        "label": "Packages",
        "value": "DIP-16"
      }
    ],
    "howItWorks": "Siemens's marking of the 41256 256K×1 class. Common in European PCs.\n\nSee the 41256-generic family entry for the generation's behaviour; parts interchange within speed grades."
  },
  {
    "slug": "lh41256",
    "id": "LH41256",
    "kind": "part",
    "category": "dram",
    "subcategory": "41256",
    "technology": "DRAM",
    "description": "Sharp 256Kx1 DRAM",
    "partNumbers": [
      {
        "part": "LH41256",
        "manufacturer": "Sharp"
      }
    ],
    "era": "mid-1980s",
    "organization": "256Kx1",
    "capacityBits": 262144,
    "pinCount": 16,
    "packages": [
      "DIP-16"
    ],
    "datasheets": [
      {
        "url": "https://www.alldatasheet.com/view.jsp?Searchword=LH41256"
      },
      {
        "url": "https://archive.org/search?query=LH41256%20datasheet"
      }
    ],
    "replacements": [
      {
        "part": "41256 256K×1 class, matching speed",
        "kind": "drop-in"
      }
    ],
    "provenance": {
      "description": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "unified_ic_catalog.json"
      },
      "pinout": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "unified_ic_catalog.json"
      },
      "specs": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "unified_ic_catalog.json"
      },
      "datasheets": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "download-report.json"
      },
      "howItWorks": {
        "status": "unconfirmed",
        "confidence": "low",
        "source": "hand-authored memory reference (verify against datasheet)"
      },
      "replacements": {
        "status": "unconfirmed",
        "confidence": "low",
        "source": "hand-authored replacement guidance"
      }
    },
    "pinout": [
      "A8",
      "DIN",
      "WE",
      "RAS",
      "A0",
      "A2",
      "A1",
      "VCC",
      "A7",
      "A5",
      "A4",
      "A3",
      "A6",
      "DOUT",
      "CAS",
      "VSS"
    ],
    "specs": [
      {
        "label": "Supply voltage",
        "value": "single +5V"
      },
      {
        "label": "Speed",
        "value": "~80–150ns"
      },
      {
        "label": "Era",
        "value": "mid-1980s"
      },
      {
        "label": "Packages",
        "value": "DIP-16"
      }
    ],
    "howItWorks": "Sharp's marking of the 41256 256K×1 class.\n\nSee the 41256-generic family entry for the generation's behaviour; parts interchange within speed grades."
  },
  {
    "slug": "gm41256",
    "id": "GM41256",
    "kind": "part",
    "category": "dram",
    "subcategory": "41256",
    "technology": "DRAM",
    "description": "Goldstar (LG) 256Kx1 DRAM",
    "partNumbers": [
      {
        "part": "GM41256",
        "manufacturer": "Goldstar"
      },
      {
        "part": "GM41256",
        "manufacturer": "LG Semicon"
      },
      {
        "part": "GM41256",
        "manufacturer": "Hynix"
      },
      {
        "part": "µPD41256",
        "manufacturer": "NEC",
        "attested": true
      }
    ],
    "era": "mid-1980s",
    "organization": "256Kx1",
    "capacityBits": 262144,
    "pinCount": 16,
    "packages": [
      "DIP-16"
    ],
    "datasheets": [
      {
        "url": "https://www.alldatasheet.com/view.jsp?Searchword=GM41256"
      },
      {
        "url": "https://archive.org/search?query=GM41256%20datasheet"
      }
    ],
    "replacements": [
      {
        "part": "41256 256K×1 class, matching speed",
        "kind": "drop-in"
      }
    ],
    "provenance": {
      "description": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "unified_ic_catalog.json"
      },
      "pinout": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "ic_database: NEC Memory Products Volume 1 DRAM DRAM Modules Video RAMs (1993)"
      },
      "specs": {
        "status": "unconfirmed",
        "confidence": "high",
        "source": "ic_database: NEC Memory Products Volume 1 DRAM DRAM Modules Video RAMs (1993)"
      },
      "datasheets": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "download-report.json"
      },
      "howItWorks": {
        "status": "unconfirmed",
        "confidence": "low",
        "source": "hand-authored memory reference (verify against datasheet)"
      },
      "replacements": {
        "status": "unconfirmed",
        "confidence": "low",
        "source": "hand-authored replacement guidance"
      },
      "citations": {
        "status": "unconfirmed",
        "confidence": "high",
        "source": "ic_database: NEC Memory Products Volume 1 DRAM DRAM Modules Video RAMs (1993)"
      }
    },
    "pinout": [
      "A8",
      "DIN",
      "WE",
      "RAS",
      "A0",
      "A2",
      "A1",
      "VCC",
      "A7",
      "A5",
      "A4",
      "A3",
      "A6",
      "DOUT",
      "CAS",
      "VSS"
    ],
    "specs": [
      {
        "label": "Supply voltage",
        "value": "4.5–5.5 V"
      },
      {
        "label": "Speed",
        "value": "~80–150ns"
      },
      {
        "label": "Era",
        "value": "mid-1980s"
      },
      {
        "label": "Packages",
        "value": "DIP-16"
      }
    ],
    "howItWorks": "Goldstar (LG)'s marking of the 41256 256K×1 class.\n\nSee the 41256-generic family entry for the generation's behaviour; parts interchange within speed grades.",
    "corpusKey": "41256",
    "citations": [
      {
        "id": "1993_NEC_Memory_Products_Volume_1_DRAM_DRAM_Modules_Video_RAMs",
        "title": "NEC Memory Products Volume 1 DRAM DRAM Modules Video RAMs",
        "publisher": "NEC",
        "year": 1993,
        "part": "µPD41256"
      }
    ]
  },
  {
    "slug": "41464-generic",
    "id": "41464 (generic)",
    "kind": "family",
    "category": "dram",
    "subcategory": "41464",
    "technology": "DRAM",
    "description": "1Mbit total, ×4 wide",
    "partNumbers": [
      {
        "part": "41464 (generic)",
        "manufacturer": "Generic"
      }
    ],
    "era": "late-1980s",
    "organization": "256Kx4",
    "capacityBits": 1048576,
    "pinCount": 20,
    "packages": [
      "DIP-20"
    ],
    "datasheets": [
      {
        "url": "https://www.alldatasheet.com/view.jsp?Searchword=41464 (GENERIC)"
      },
      {
        "url": "https://www.datasheetarchive.com/41464 (GENERIC)-datasheet.html"
      },
      {
        "url": "https://archive.org/search?query=41464 (GENERIC)%20datasheet"
      }
    ],
    "replacements": [
      {
        "part": "uPD41464 / HM514256-class kin",
        "kind": "drop-in",
        "note": "within the ×4 1Mbit class, matching speed"
      }
    ],
    "provenance": {
      "description": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "unified_ic_catalog.json"
      },
      "pinout": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "unified_ic_catalog.json"
      },
      "specs": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "unified_ic_catalog.json"
      },
      "datasheets": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "download-report.json"
      },
      "howItWorks": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "hand-authored memory reference (verify against datasheet)"
      },
      "replacements": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "hand-authored replacement guidance"
      }
    },
    "pinout": [
      "D0",
      "D1",
      "WE",
      "RAS",
      "NC",
      "A0",
      "A1",
      "A2",
      "A3",
      "VCC",
      "A4",
      "A5",
      "A6",
      "A7",
      "A8",
      "OE",
      "CAS",
      "D2",
      "D3",
      "VSS"
    ],
    "specs": [
      {
        "label": "Supply voltage",
        "value": "single +5V"
      },
      {
        "label": "Speed",
        "value": "~70–120ns"
      },
      {
        "label": "Era",
        "value": "late-1980s"
      },
      {
        "label": "Packages",
        "value": "DIP-20"
      }
    ],
    "howItWorks": "Family bucket: 256K×4 in the 41464 numbering - 1Mbit nibble-wide, two chips per 256K byte bank; late-80s home computers (Amiga 500 rev boards, ST variants) and VGA cards.\n\nLike all classic DRAMs it multiplexes its address: the row half is latched by /RAS falling, the column half by /CAS, halving the address pins. Each bit is a capacitor that leaks, so every row must be refreshed within the retention window (2 ms on early parts, 4 ms later) - by normal accesses, /RAS-only refresh cycles from the system's refresh logic, or (on later generations) CAS-before-RAS refresh with the on-chip row counter."
  },
  {
    "slug": "upd41464",
    "id": "uPD41464",
    "kind": "part",
    "category": "dram",
    "subcategory": "41464",
    "technology": "DRAM",
    "description": "Common late-80s part",
    "partNumbers": [
      {
        "part": "uPD41464",
        "manufacturer": "NEC"
      },
      {
        "part": "uPD41464",
        "manufacturer": "Renesas"
      },
      {
        "part": "MSM41464",
        "manufacturer": "OKI",
        "attested": true
      }
    ],
    "era": "late-1980s",
    "organization": "256Kx4",
    "capacityBits": 1048576,
    "pinCount": 20,
    "packages": [
      "DIP-20"
    ],
    "datasheets": [
      {
        "url": "https://www.alldatasheet.com/view.jsp?Searchword=UPD41464"
      },
      {
        "url": "https://www.datasheetarchive.com/UPD41464-datasheet.html"
      },
      {
        "url": "https://archive.org/search?query=UPD41464%20datasheet"
      }
    ],
    "replacements": [
      {
        "part": "41464 256K×4 class, matching speed",
        "kind": "drop-in"
      }
    ],
    "provenance": {
      "description": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "unified_ic_catalog.json"
      },
      "pinout": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "unified_ic_catalog.json"
      },
      "specs": {
        "status": "unconfirmed",
        "confidence": "high",
        "source": "ic_database: NEC Memory Products Volume 1 DRAM DRAM Modules Video RAMs (1993); OKI Memory Data Book (1990)"
      },
      "datasheets": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "download-report.json"
      },
      "howItWorks": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "hand-authored memory reference (verify against datasheet)"
      },
      "replacements": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "hand-authored replacement guidance"
      },
      "citations": {
        "status": "unconfirmed",
        "confidence": "high",
        "source": "ic_database: NEC Memory Products Volume 1 DRAM DRAM Modules Video RAMs (1993); OKI Memory Data Book (1990)"
      }
    },
    "pinout": [
      "D0",
      "D1",
      "WE",
      "RAS",
      "NC",
      "A0",
      "A1",
      "A2",
      "A3",
      "VCC",
      "A4",
      "A5",
      "A6",
      "A7",
      "A8",
      "OE",
      "CAS",
      "D2",
      "D3",
      "VSS"
    ],
    "specs": [
      {
        "label": "Supply voltage",
        "value": "4.5–5.5 V"
      },
      {
        "label": "Speed",
        "value": "~70–120ns"
      },
      {
        "label": "Era",
        "value": "late-1980s"
      },
      {
        "label": "Packages",
        "value": "DIP-20"
      }
    ],
    "howItWorks": "NEC's marking of the 41464 256K×4 class.\n\nSee the 41464-generic family entry for the generation's behaviour; parts interchange within speed grades.",
    "corpusKey": "41464",
    "citations": [
      {
        "id": "1990_OKI_Memory_Data_Book",
        "title": "OKI Memory Data Book",
        "publisher": "OKI",
        "year": 1990,
        "part": "MSM41464"
      },
      {
        "id": "1993_NEC_Memory_Products_Volume_1_DRAM_DRAM_Modules_Video_RAMs",
        "title": "NEC Memory Products Volume 1 DRAM DRAM Modules Video RAMs",
        "publisher": "NEC",
        "year": 1993,
        "part": "µPD41464"
      }
    ]
  },
  {
    "slug": "tms44256",
    "id": "TMS44256",
    "kind": "part",
    "category": "dram",
    "subcategory": "44256",
    "technology": "DRAM",
    "description": "TI 256Kx4 DRAM for SIMMs",
    "partNumbers": [
      {
        "part": "TMS44256",
        "manufacturer": "Texas Instruments"
      }
    ],
    "era": "late-1980s",
    "organization": "256Kx4",
    "capacityBits": 1048576,
    "pinCount": 20,
    "packages": [
      "DIP-20"
    ],
    "datasheets": [
      {
        "url": "https://www.alldatasheet.com/view.jsp?Searchword=TMS44256"
      },
      {
        "url": "https://archive.org/search?query=TMS44256%20datasheet"
      }
    ],
    "replacements": [
      {
        "part": "44256 256K×4 class, matching speed",
        "kind": "drop-in"
      }
    ],
    "provenance": {
      "description": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "unified_ic_catalog.json"
      },
      "pinout": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "unified_ic_catalog.json"
      },
      "specs": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "unified_ic_catalog.json"
      },
      "datasheets": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "download-report.json"
      },
      "howItWorks": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "hand-authored memory reference (verify against datasheet)"
      },
      "replacements": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "hand-authored replacement guidance"
      }
    },
    "pinout": [
      "D0",
      "D1",
      "WE",
      "RAS",
      "NC",
      "A0",
      "A1",
      "A2",
      "A3",
      "VCC",
      "A4",
      "A5",
      "A6",
      "A7",
      "A8",
      "OE",
      "CAS",
      "D2",
      "D3",
      "VSS"
    ],
    "specs": [
      {
        "label": "Supply voltage",
        "value": "single +5V"
      },
      {
        "label": "Speed",
        "value": "~70–120ns"
      },
      {
        "label": "Era",
        "value": "late-1980s"
      },
      {
        "label": "Packages",
        "value": "DIP-20"
      }
    ],
    "howItWorks": "TI (TMS44256 numbering)'s marking of the 44256 256K×4 class.\n\nSee the 44256-generic family entry for the generation's behaviour; parts interchange within speed grades."
  },
  {
    "slug": "44256-generic",
    "id": "44256 (generic)",
    "kind": "family",
    "category": "dram",
    "subcategory": "44256",
    "technology": "DRAM",
    "description": "Extremely common in 30-pin SIMMs",
    "partNumbers": [
      {
        "part": "44256 (generic)",
        "manufacturer": "Generic"
      }
    ],
    "era": "late-1980s",
    "organization": "256Kx4",
    "capacityBits": 1048576,
    "pinCount": 20,
    "packages": [
      "DIP-20"
    ],
    "datasheets": [
      {
        "url": "https://www.alldatasheet.com/view.jsp?Searchword=44256 (GENERIC)"
      },
      {
        "url": "https://www.datasheetarchive.com/44256 (GENERIC)-datasheet.html"
      },
      {
        "url": "https://archive.org/search?query=44256 (GENERIC)%20datasheet"
      }
    ],
    "replacements": [
      {
        "part": "any vendor 44256, matching speed",
        "kind": "drop-in"
      }
    ],
    "provenance": {
      "description": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "unified_ic_catalog.json"
      },
      "pinout": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "unified_ic_catalog.json"
      },
      "specs": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "unified_ic_catalog.json"
      },
      "datasheets": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "download-report.json"
      },
      "howItWorks": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "hand-authored memory reference (verify against datasheet)"
      },
      "replacements": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "hand-authored replacement guidance"
      }
    },
    "pinout": [
      "D0",
      "D1",
      "WE",
      "RAS",
      "NC",
      "A0",
      "A1",
      "A2",
      "A3",
      "VCC",
      "A4",
      "A5",
      "A6",
      "A7",
      "A8",
      "OE",
      "CAS",
      "D2",
      "D3",
      "VSS"
    ],
    "specs": [
      {
        "label": "Supply voltage",
        "value": "single +5V"
      },
      {
        "label": "Speed",
        "value": "~70–120ns"
      },
      {
        "label": "Era",
        "value": "late-1980s"
      },
      {
        "label": "Packages",
        "value": "DIP-20"
      }
    ],
    "howItWorks": "Family bucket anchor: 256K×4 DRAM as the 30-pin SIMM workhorse - two per 1MB nine-bit SIMM alongside a ×1 parity chip, filling PCs, Amigas and Mac IIs at the decade's turn. 20-pin ZIP/DIP/SOJ packages; fast-page-mode standard.\n\nLike all classic DRAMs it multiplexes its address: the row half is latched by /RAS falling, the column half by /CAS, halving the address pins. Each bit is a capacitor that leaks, so every row must be refreshed within the retention window (2 ms on early parts, 4 ms later) - by normal accesses, /RAS-only refresh cycles from the system's refresh logic, or (on later generations) CAS-before-RAS refresh with the on-chip row counter."
  },
  {
    "slug": "upd44256",
    "id": "uPD44256",
    "kind": "part",
    "category": "dram",
    "subcategory": "44256",
    "technology": "DRAM",
    "description": "Very common SIMM chip",
    "partNumbers": [
      {
        "part": "uPD44256",
        "manufacturer": "NEC"
      },
      {
        "part": "uPD44256",
        "manufacturer": "Renesas"
      }
    ],
    "era": "late-1980s",
    "organization": "256Kx4",
    "capacityBits": 1048576,
    "pinCount": 20,
    "packages": [
      "DIP-20"
    ],
    "datasheets": [
      {
        "url": "https://www.alldatasheet.com/view.jsp?Searchword=UPD44256"
      },
      {
        "url": "https://archive.org/search?query=UPD44256%20datasheet"
      }
    ],
    "replacements": [
      {
        "part": "44256 256K×4 class, matching speed",
        "kind": "drop-in"
      }
    ],
    "provenance": {
      "description": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "unified_ic_catalog.json"
      },
      "pinout": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "unified_ic_catalog.json"
      },
      "specs": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "unified_ic_catalog.json"
      },
      "datasheets": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "download-report.json"
      },
      "howItWorks": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "hand-authored memory reference (verify against datasheet)"
      },
      "replacements": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "hand-authored replacement guidance"
      }
    },
    "pinout": [
      "D0",
      "D1",
      "WE",
      "RAS",
      "NC",
      "A0",
      "A1",
      "A2",
      "A3",
      "VCC",
      "A4",
      "A5",
      "A6",
      "A7",
      "A8",
      "OE",
      "CAS",
      "D2",
      "D3",
      "VSS"
    ],
    "specs": [
      {
        "label": "Supply voltage",
        "value": "single +5V"
      },
      {
        "label": "Speed",
        "value": "~70–120ns"
      },
      {
        "label": "Era",
        "value": "late-1980s"
      },
      {
        "label": "Packages",
        "value": "DIP-20"
      }
    ],
    "howItWorks": "NEC's marking of the 44256 256K×4 class.\n\nSee the 44256-generic family entry for the generation's behaviour; parts interchange within speed grades."
  },
  {
    "slug": "hm514256",
    "id": "HM514256",
    "kind": "part",
    "category": "dram",
    "subcategory": "44256",
    "technology": "DRAM",
    "description": "Common late-80s memory",
    "partNumbers": [
      {
        "part": "HM514256",
        "manufacturer": "Hitachi"
      },
      {
        "part": "HM514256",
        "manufacturer": "Renesas"
      }
    ],
    "era": "late-1980s",
    "organization": "256Kx4",
    "capacityBits": 1048576,
    "pinCount": 20,
    "packages": [
      "DIP-20"
    ],
    "datasheets": [
      {
        "url": "https://www.alldatasheet.com/view.jsp?Searchword=HM514256"
      },
      {
        "url": "https://www.datasheetarchive.com/HM514256-datasheet.html"
      },
      {
        "url": "https://archive.org/search?query=HM514256%20datasheet"
      }
    ],
    "replacements": [
      {
        "part": "44256 256K×4 class, matching speed",
        "kind": "drop-in"
      }
    ],
    "provenance": {
      "description": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "unified_ic_catalog.json"
      },
      "pinout": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "unified_ic_catalog.json"
      },
      "specs": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "unified_ic_catalog.json"
      },
      "datasheets": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "download-report.json"
      },
      "howItWorks": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "hand-authored memory reference (verify against datasheet)"
      },
      "replacements": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "hand-authored replacement guidance"
      }
    },
    "pinout": [
      "D0",
      "D1",
      "WE",
      "RAS",
      "NC",
      "A0",
      "A1",
      "A2",
      "A3",
      "VCC",
      "A4",
      "A5",
      "A6",
      "A7",
      "A8",
      "OE",
      "CAS",
      "D2",
      "D3",
      "VSS"
    ],
    "specs": [
      {
        "label": "Supply voltage",
        "value": "single +5V"
      },
      {
        "label": "Speed",
        "value": "~70–120ns"
      },
      {
        "label": "Era",
        "value": "late-1980s"
      },
      {
        "label": "Packages",
        "value": "DIP-20"
      }
    ],
    "howItWorks": "Hitachi (HM514256 numbering)'s marking of the 44256 256K×4 class.\n\nSee the 44256-generic family entry for the generation's behaviour; parts interchange within speed grades."
  },
  {
    "slug": "mb814256",
    "id": "MB814256",
    "kind": "part",
    "category": "dram",
    "subcategory": "44256",
    "technology": "DRAM",
    "description": "Common in SIMMs/embedded",
    "partNumbers": [
      {
        "part": "MB814256",
        "manufacturer": "Fujitsu"
      },
      {
        "part": "MB814256",
        "manufacturer": "Spansion"
      }
    ],
    "era": "late-1980s",
    "organization": "256Kx4",
    "capacityBits": 1048576,
    "pinCount": 20,
    "packages": [
      "DIP-20"
    ],
    "datasheets": [
      {
        "url": "https://www.alldatasheet.com/view.jsp?Searchword=MB814256"
      },
      {
        "url": "https://www.datasheetarchive.com/MB814256-datasheet.html"
      },
      {
        "url": "https://archive.org/search?query=MB814256%20datasheet"
      }
    ],
    "replacements": [
      {
        "part": "44256 256K×4 class, matching speed",
        "kind": "drop-in"
      }
    ],
    "provenance": {
      "description": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "unified_ic_catalog.json"
      },
      "pinout": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "unified_ic_catalog.json"
      },
      "specs": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "unified_ic_catalog.json"
      },
      "datasheets": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "download-report.json"
      },
      "howItWorks": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "hand-authored memory reference (verify against datasheet)"
      },
      "replacements": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "hand-authored replacement guidance"
      }
    },
    "pinout": [
      "D0",
      "D1",
      "WE",
      "RAS",
      "NC",
      "A0",
      "A1",
      "A2",
      "A3",
      "VCC",
      "A4",
      "A5",
      "A6",
      "A7",
      "A8",
      "OE",
      "CAS",
      "D2",
      "D3",
      "VSS"
    ],
    "specs": [
      {
        "label": "Supply voltage",
        "value": "single +5V"
      },
      {
        "label": "Speed",
        "value": "~70–120ns"
      },
      {
        "label": "Era",
        "value": "late-1980s"
      },
      {
        "label": "Packages",
        "value": "DIP-20"
      }
    ],
    "howItWorks": "Fujitsu's marking of the 44256 256K×4 class.\n\nSee the 44256-generic family entry for the generation's behaviour; parts interchange within speed grades."
  },
  {
    "slug": "m5m44256",
    "id": "M5M44256",
    "kind": "part",
    "category": "dram",
    "subcategory": "44256",
    "technology": "DRAM",
    "description": "Frequent SIMM chip",
    "partNumbers": [
      {
        "part": "M5M44256",
        "manufacturer": "Mitsubishi"
      },
      {
        "part": "M5M44256",
        "manufacturer": "Renesas"
      }
    ],
    "era": "late-1980s",
    "organization": "256Kx4",
    "capacityBits": 1048576,
    "pinCount": 20,
    "packages": [
      "DIP-20"
    ],
    "datasheets": [
      {
        "url": "https://www.alldatasheet.com/view.jsp?Searchword=M5M44256"
      },
      {
        "url": "https://www.datasheetarchive.com/M5M44256-datasheet.html"
      },
      {
        "url": "https://archive.org/search?query=M5M44256%20datasheet"
      }
    ],
    "replacements": [
      {
        "part": "44256 256K×4 class, matching speed",
        "kind": "drop-in"
      }
    ],
    "provenance": {
      "description": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "unified_ic_catalog.json"
      },
      "pinout": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "unified_ic_catalog.json"
      },
      "specs": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "unified_ic_catalog.json"
      },
      "datasheets": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "download-report.json"
      },
      "howItWorks": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "hand-authored memory reference (verify against datasheet)"
      },
      "replacements": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "hand-authored replacement guidance"
      }
    },
    "pinout": [
      "D0",
      "D1",
      "WE",
      "RAS",
      "NC",
      "A0",
      "A1",
      "A2",
      "A3",
      "VCC",
      "A4",
      "A5",
      "A6",
      "A7",
      "A8",
      "OE",
      "CAS",
      "D2",
      "D3",
      "VSS"
    ],
    "specs": [
      {
        "label": "Supply voltage",
        "value": "single +5V"
      },
      {
        "label": "Speed",
        "value": "~70–120ns"
      },
      {
        "label": "Era",
        "value": "late-1980s"
      },
      {
        "label": "Packages",
        "value": "DIP-20"
      }
    ],
    "howItWorks": "Mitsubishi's marking of the 44256 256K×4 class.\n\nSee the 44256-generic family entry for the generation's behaviour; parts interchange within speed grades."
  },
  {
    "slug": "msm514256",
    "id": "MSM514256",
    "kind": "part",
    "category": "dram",
    "subcategory": "44256-ish",
    "technology": "DRAM",
    "description": "Seen in many generic SIMMs",
    "partNumbers": [
      {
        "part": "MSM514256",
        "manufacturer": "OKI"
      }
    ],
    "era": "late-1980s",
    "organization": "256Kx4",
    "capacityBits": 1048576,
    "pinCount": 20,
    "packages": [
      "DIP-20"
    ],
    "datasheets": [
      {
        "url": "https://www.alldatasheet.com/view.jsp?Searchword=MSM514256"
      },
      {
        "url": "https://www.datasheetarchive.com/MSM514256-datasheet.html"
      },
      {
        "url": "https://archive.org/search?query=MSM514256%20datasheet"
      }
    ],
    "replacements": [
      {
        "part": "44256 256K×4 class, matching speed",
        "kind": "drop-in"
      }
    ],
    "provenance": {
      "description": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "unified_ic_catalog.json"
      },
      "pinout": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "unified_ic_catalog.json"
      },
      "specs": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "unified_ic_catalog.json"
      },
      "datasheets": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "download-report.json"
      },
      "howItWorks": {
        "status": "unconfirmed",
        "confidence": "low",
        "source": "hand-authored memory reference (verify against datasheet)"
      },
      "replacements": {
        "status": "unconfirmed",
        "confidence": "low",
        "source": "hand-authored replacement guidance"
      }
    },
    "pinout": [
      "D0",
      "D1",
      "WE",
      "RAS",
      "NC",
      "A0",
      "A1",
      "A2",
      "A3",
      "VCC",
      "A4",
      "A5",
      "A6",
      "A7",
      "A8",
      "OE",
      "CAS",
      "D2",
      "D3",
      "VSS"
    ],
    "specs": [
      {
        "label": "Supply voltage",
        "value": "single +5V"
      },
      {
        "label": "Speed",
        "value": "~70–120ns"
      },
      {
        "label": "Era",
        "value": "late-1980s"
      },
      {
        "label": "Packages",
        "value": "DIP-20"
      }
    ],
    "howItWorks": "OKI's marking of the 44256 256K×4 class.\n\nSee the 44256-generic family entry for the generation's behaviour; parts interchange within speed grades."
  },
  {
    "slug": "tc514256",
    "id": "TC514256",
    "kind": "part",
    "category": "dram",
    "subcategory": "44256-ish",
    "technology": "DRAM",
    "description": "Toshiba TC51xxx",
    "partNumbers": [
      {
        "part": "TC514256",
        "manufacturer": "Toshiba"
      }
    ],
    "era": "late-1980s",
    "organization": "256Kx4",
    "capacityBits": 1048576,
    "pinCount": 20,
    "packages": [
      "DIP-20"
    ],
    "datasheets": [
      {
        "url": "https://www.alldatasheet.com/view.jsp?Searchword=TC514256"
      },
      {
        "url": "https://www.datasheetarchive.com/TC514256-datasheet.html"
      },
      {
        "url": "https://archive.org/search?query=TC514256%20datasheet"
      }
    ],
    "replacements": [
      {
        "part": "44256 256K×4 class, matching speed",
        "kind": "drop-in"
      }
    ],
    "provenance": {
      "description": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "unified_ic_catalog.json"
      },
      "pinout": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "unified_ic_catalog.json"
      },
      "specs": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "unified_ic_catalog.json"
      },
      "datasheets": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "download-report.json"
      },
      "howItWorks": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "hand-authored memory reference (verify against datasheet)"
      },
      "replacements": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "hand-authored replacement guidance"
      }
    },
    "pinout": [
      "D0",
      "D1",
      "WE",
      "RAS",
      "NC",
      "A0",
      "A1",
      "A2",
      "A3",
      "VCC",
      "A4",
      "A5",
      "A6",
      "A7",
      "A8",
      "OE",
      "CAS",
      "D2",
      "D3",
      "VSS"
    ],
    "specs": [
      {
        "label": "Supply voltage",
        "value": "single +5V"
      },
      {
        "label": "Speed",
        "value": "~70–120ns"
      },
      {
        "label": "Era",
        "value": "late-1980s"
      },
      {
        "label": "Packages",
        "value": "DIP-20"
      }
    ],
    "howItWorks": "Toshiba's marking of the 44256 256K×4 class.\n\nSee the 44256-generic family entry for the generation's behaviour; parts interchange within speed grades."
  },
  {
    "slug": "km44256",
    "id": "KM44256",
    "kind": "part",
    "category": "dram",
    "subcategory": "44256",
    "technology": "DRAM",
    "description": "Samsung 256Kx4 for SIMMs",
    "partNumbers": [
      {
        "part": "KM44256",
        "manufacturer": "Samsung"
      }
    ],
    "era": "late-1980s",
    "organization": "256Kx4",
    "capacityBits": 1048576,
    "pinCount": 20,
    "packages": [
      "DIP-20"
    ],
    "datasheets": [
      {
        "url": "https://www.alldatasheet.com/view.jsp?Searchword=KM44256"
      },
      {
        "url": "https://archive.org/search?query=KM44256%20datasheet"
      }
    ],
    "replacements": [
      {
        "part": "44256 256K×4 class, matching speed",
        "kind": "drop-in"
      }
    ],
    "provenance": {
      "description": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "unified_ic_catalog.json"
      },
      "pinout": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "unified_ic_catalog.json"
      },
      "specs": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "unified_ic_catalog.json"
      },
      "datasheets": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "download-report.json"
      },
      "howItWorks": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "hand-authored memory reference (verify against datasheet)"
      },
      "replacements": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "hand-authored replacement guidance"
      }
    },
    "pinout": [
      "D0",
      "D1",
      "WE",
      "RAS",
      "NC",
      "A0",
      "A1",
      "A2",
      "A3",
      "VCC",
      "A4",
      "A5",
      "A6",
      "A7",
      "A8",
      "OE",
      "CAS",
      "D2",
      "D3",
      "VSS"
    ],
    "specs": [
      {
        "label": "Supply voltage",
        "value": "single +5V"
      },
      {
        "label": "Speed",
        "value": "~70–120ns"
      },
      {
        "label": "Era",
        "value": "late-1980s"
      },
      {
        "label": "Packages",
        "value": "DIP-20"
      }
    ],
    "howItWorks": "Samsung's marking of the 44256 256K×4 class.\n\nSee the 44256-generic family entry for the generation's behaviour; parts interchange within speed grades."
  },
  {
    "slug": "411000-generic",
    "id": "411000 (generic)",
    "kind": "family",
    "category": "dram",
    "subcategory": "411000",
    "technology": "DRAM",
    "description": "1Mbit ×1 part in late-80s expansions",
    "partNumbers": [
      {
        "part": "411000 (generic)",
        "manufacturer": "Generic"
      }
    ],
    "era": "late-1980s",
    "organization": "1Mx1",
    "capacityBits": 1048576,
    "pinCount": 18,
    "packages": [
      "DIP-18"
    ],
    "datasheets": [
      {
        "url": "https://www.alldatasheet.com/view.jsp?Searchword=411000 (GENERIC)"
      },
      {
        "url": "https://www.datasheetarchive.com/411000 (GENERIC)-datasheet.html"
      },
      {
        "url": "https://archive.org/search?query=411000 (GENERIC)%20datasheet"
      }
    ],
    "replacements": [
      {
        "part": "any vendor 1M×1, matching speed",
        "kind": "drop-in"
      }
    ],
    "provenance": {
      "description": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "unified_ic_catalog.json"
      },
      "pinout": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "unified_ic_catalog.json"
      },
      "specs": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "unified_ic_catalog.json"
      },
      "datasheets": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "download-report.json"
      },
      "howItWorks": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "hand-authored memory reference (verify against datasheet)"
      },
      "replacements": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "hand-authored replacement guidance"
      }
    },
    "pinout": [
      "A9",
      "DIN",
      "WE",
      "RAS",
      "A0",
      "A2",
      "A1",
      "VCC",
      "A8",
      "A7",
      "A5",
      "A4",
      "A3",
      "A6",
      "DOUT",
      "CAS",
      "NC",
      "VSS"
    ],
    "specs": [
      {
        "label": "Supply voltage",
        "value": "single +5V"
      },
      {
        "label": "Speed",
        "value": "~70–120ns"
      },
      {
        "label": "Era",
        "value": "late-1980s"
      },
      {
        "label": "Packages",
        "value": "DIP-18"
      }
    ],
    "howItWorks": "Family bucket anchor: the 1M×1 generation (18-pin) - nine per 1MB parity bank on PS/2-era boards and big SIMMs, the ×1 school's last mainstream stand before ×4/×16 widths took over.\n\nLike all classic DRAMs it multiplexes its address: the row half is latched by /RAS falling, the column half by /CAS, halving the address pins. Each bit is a capacitor that leaks, so every row must be refreshed within the retention window (2 ms on early parts, 4 ms later) - by normal accesses, /RAS-only refresh cycles from the system's refresh logic, or (on later generations) CAS-before-RAS refresh with the on-chip row counter. Fast-page-mode; CAS-before-RAS standard."
  },
  {
    "slug": "upd411000",
    "id": "uPD411000",
    "kind": "part",
    "category": "dram",
    "subcategory": "411000",
    "technology": "DRAM",
    "description": "Common 1Mx1 part",
    "partNumbers": [
      {
        "part": "uPD411000",
        "manufacturer": "NEC"
      },
      {
        "part": "uPD411000",
        "manufacturer": "Renesas"
      }
    ],
    "era": "late-1980s",
    "organization": "1Mx1",
    "capacityBits": 1048576,
    "pinCount": 18,
    "packages": [
      "DIP-18",
      "SOJ"
    ],
    "datasheets": [
      {
        "url": "https://www.alldatasheet.com/view.jsp?Searchword=UPD411000"
      },
      {
        "url": "https://www.datasheetarchive.com/UPD411000-datasheet.html"
      },
      {
        "url": "https://archive.org/search?query=UPD411000%20datasheet"
      }
    ],
    "replacements": [
      {
        "part": "411000 1M×1 class, matching speed",
        "kind": "drop-in"
      }
    ],
    "provenance": {
      "description": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "unified_ic_catalog.json"
      },
      "pinout": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "unified_ic_catalog.json"
      },
      "specs": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "unified_ic_catalog.json"
      },
      "datasheets": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "download-report.json"
      },
      "howItWorks": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "hand-authored memory reference (verify against datasheet)"
      },
      "replacements": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "hand-authored replacement guidance"
      }
    },
    "pinout": [
      "A9",
      "DIN",
      "WE",
      "RAS",
      "A0",
      "A2",
      "A1",
      "VCC",
      "A8",
      "A7",
      "A5",
      "A4",
      "A3",
      "A6",
      "DOUT",
      "CAS",
      "NC",
      "VSS"
    ],
    "specs": [
      {
        "label": "Supply voltage",
        "value": "single +5V"
      },
      {
        "label": "Speed",
        "value": "~70–120ns"
      },
      {
        "label": "Era",
        "value": "late-1980s"
      },
      {
        "label": "Packages",
        "value": "DIP-18, SOJ"
      }
    ],
    "howItWorks": "NEC's marking of the 411000 1M×1 class.\n\nSee the 411000-generic family entry for the generation's behaviour; parts interchange within speed grades."
  },
  {
    "slug": "hm511000",
    "id": "HM511000",
    "kind": "part",
    "category": "dram",
    "subcategory": "411000-ish",
    "technology": "DRAM",
    "description": "Common late-80s/early-90s crossover",
    "partNumbers": [
      {
        "part": "HM511000",
        "manufacturer": "Hitachi"
      },
      {
        "part": "HM511000",
        "manufacturer": "Renesas"
      }
    ],
    "era": "late-1980s",
    "organization": "1Mx1",
    "capacityBits": 1048576,
    "pinCount": 18,
    "packages": [
      "DIP-18",
      "SOJ"
    ],
    "datasheets": [
      {
        "url": "https://www.alldatasheet.com/view.jsp?Searchword=HM511000"
      },
      {
        "url": "https://www.datasheetarchive.com/HM511000-datasheet.html"
      },
      {
        "url": "https://archive.org/search?query=HM511000%20datasheet"
      }
    ],
    "replacements": [
      {
        "part": "411000 1M×1 class, matching speed",
        "kind": "drop-in"
      }
    ],
    "provenance": {
      "description": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "unified_ic_catalog.json"
      },
      "pinout": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "unified_ic_catalog.json"
      },
      "specs": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "unified_ic_catalog.json"
      },
      "datasheets": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "download-report.json"
      },
      "howItWorks": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "hand-authored memory reference (verify against datasheet)"
      },
      "replacements": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "hand-authored replacement guidance"
      }
    },
    "pinout": [
      "A9",
      "DIN",
      "WE",
      "RAS",
      "A0",
      "A2",
      "A1",
      "VCC",
      "A8",
      "A7",
      "A5",
      "A4",
      "A3",
      "A6",
      "DOUT",
      "CAS",
      "NC",
      "VSS"
    ],
    "specs": [
      {
        "label": "Supply voltage",
        "value": "single +5V"
      },
      {
        "label": "Speed",
        "value": "~70–120ns"
      },
      {
        "label": "Era",
        "value": "late-1980s"
      },
      {
        "label": "Packages",
        "value": "DIP-18, SOJ"
      }
    ],
    "howItWorks": "Hitachi's marking of the 411000 1M×1 class.\n\nSee the 411000-generic family entry for the generation's behaviour; parts interchange within speed grades."
  },
  {
    "slug": "mb811000",
    "id": "MB811000",
    "kind": "part",
    "category": "dram",
    "subcategory": "411000-ish",
    "technology": "DRAM",
    "description": "Found on memory boards",
    "partNumbers": [
      {
        "part": "MB811000",
        "manufacturer": "Fujitsu"
      },
      {
        "part": "MB811000",
        "manufacturer": "Spansion"
      }
    ],
    "era": "late-1980s",
    "organization": "1Mx1",
    "capacityBits": 1048576,
    "pinCount": 18,
    "packages": [
      "DIP-18",
      "SOJ"
    ],
    "datasheets": [
      {
        "url": "https://www.alldatasheet.com/view.jsp?Searchword=MB811000"
      },
      {
        "url": "https://www.datasheetarchive.com/MB811000-datasheet.html"
      },
      {
        "url": "https://archive.org/search?query=MB811000%20datasheet"
      }
    ],
    "replacements": [
      {
        "part": "411000 1M×1 class, matching speed",
        "kind": "drop-in"
      }
    ],
    "provenance": {
      "description": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "unified_ic_catalog.json"
      },
      "pinout": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "unified_ic_catalog.json"
      },
      "specs": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "unified_ic_catalog.json"
      },
      "datasheets": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "download-report.json"
      },
      "howItWorks": {
        "status": "unconfirmed",
        "confidence": "low",
        "source": "hand-authored memory reference (verify against datasheet)"
      },
      "replacements": {
        "status": "unconfirmed",
        "confidence": "low",
        "source": "hand-authored replacement guidance"
      }
    },
    "pinout": [
      "A9",
      "DIN",
      "WE",
      "RAS",
      "A0",
      "A2",
      "A1",
      "VCC",
      "A8",
      "A7",
      "A5",
      "A4",
      "A3",
      "A6",
      "DOUT",
      "CAS",
      "NC",
      "VSS"
    ],
    "specs": [
      {
        "label": "Supply voltage",
        "value": "single +5V"
      },
      {
        "label": "Speed",
        "value": "~70–120ns"
      },
      {
        "label": "Era",
        "value": "late-1980s"
      },
      {
        "label": "Packages",
        "value": "DIP-18, SOJ"
      }
    ],
    "howItWorks": "Fujitsu's marking of the 411000 1M×1 class.\n\nSee the 411000-generic family entry for the generation's behaviour; parts interchange within speed grades."
  },
  {
    "slug": "tc511000",
    "id": "TC511000",
    "kind": "part",
    "category": "dram",
    "subcategory": "411000-ish",
    "technology": "DRAM",
    "description": "Common Toshiba marking",
    "partNumbers": [
      {
        "part": "TC511000",
        "manufacturer": "Toshiba"
      }
    ],
    "era": "late-1980s",
    "organization": "1Mx1",
    "capacityBits": 1048576,
    "pinCount": 18,
    "packages": [
      "DIP-18",
      "SOJ"
    ],
    "datasheets": [
      {
        "url": "https://www.alldatasheet.com/view.jsp?Searchword=TC511000"
      },
      {
        "url": "https://www.datasheetarchive.com/TC511000-datasheet.html"
      },
      {
        "url": "https://archive.org/search?query=TC511000%20datasheet"
      }
    ],
    "replacements": [
      {
        "part": "411000 1M×1 class, matching speed",
        "kind": "drop-in"
      }
    ],
    "provenance": {
      "description": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "unified_ic_catalog.json"
      },
      "pinout": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "unified_ic_catalog.json"
      },
      "specs": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "unified_ic_catalog.json"
      },
      "datasheets": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "download-report.json"
      },
      "howItWorks": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "hand-authored memory reference (verify against datasheet)"
      },
      "replacements": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "hand-authored replacement guidance"
      }
    },
    "pinout": [
      "A9",
      "DIN",
      "WE",
      "RAS",
      "A0",
      "A2",
      "A1",
      "VCC",
      "A8",
      "A7",
      "A5",
      "A4",
      "A3",
      "A6",
      "DOUT",
      "CAS",
      "NC",
      "VSS"
    ],
    "specs": [
      {
        "label": "Supply voltage",
        "value": "single +5V"
      },
      {
        "label": "Speed",
        "value": "~70–120ns"
      },
      {
        "label": "Era",
        "value": "late-1980s"
      },
      {
        "label": "Packages",
        "value": "DIP-18, SOJ"
      }
    ],
    "howItWorks": "Toshiba's marking of the 411000 1M×1 class.\n\nSee the 411000-generic family entry for the generation's behaviour; parts interchange within speed grades."
  },
  {
    "slug": "mt4c1024",
    "id": "MT4C1024",
    "kind": "part",
    "category": "dram",
    "subcategory": "411000-ish",
    "technology": "DRAM",
    "description": "Common US 1Mx1 marking",
    "partNumbers": [
      {
        "part": "MT4C1024",
        "manufacturer": "Micron"
      }
    ],
    "era": "late-1980s",
    "organization": "1Mx1",
    "capacityBits": 1048576,
    "pinCount": 18,
    "packages": [
      "SOJ"
    ],
    "datasheets": [
      {
        "url": "https://www.alldatasheet.com/view.jsp?Searchword=MT4C1024"
      },
      {
        "url": "https://www.datasheetarchive.com/MT4C1024-datasheet.html"
      },
      {
        "url": "https://archive.org/search?query=MT4C1024%20datasheet"
      }
    ],
    "replacements": [
      {
        "part": "411000 1M×1 class, matching speed",
        "kind": "drop-in"
      }
    ],
    "provenance": {
      "description": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "unified_ic_catalog.json"
      },
      "pinout": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "unified_ic_catalog.json"
      },
      "specs": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "unified_ic_catalog.json"
      },
      "datasheets": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "download-report.json"
      },
      "howItWorks": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "hand-authored memory reference (verify against datasheet)"
      },
      "replacements": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "hand-authored replacement guidance"
      }
    },
    "pinout": [
      "A9",
      "DIN",
      "WE",
      "RAS",
      "A0",
      "A2",
      "A1",
      "VCC",
      "A8",
      "A7",
      "A5",
      "A4",
      "A3",
      "A6",
      "DOUT",
      "CAS",
      "NC",
      "VSS"
    ],
    "specs": [
      {
        "label": "Supply voltage",
        "value": "single +5V"
      },
      {
        "label": "Speed",
        "value": "~70–120ns"
      },
      {
        "label": "Era",
        "value": "late-1980s"
      },
      {
        "label": "Packages",
        "value": "SOJ"
      }
    ],
    "howItWorks": "Micron's marking of the 411000 1M×1 class.\n\nSee the 411000-generic family entry for the generation's behaviour; parts interchange within speed grades."
  },
  {
    "slug": "km41c1000",
    "id": "KM41C1000",
    "kind": "part",
    "category": "dram",
    "subcategory": "411000-ish",
    "technology": "DRAM",
    "description": "Late-80s/early-90s crossover",
    "partNumbers": [
      {
        "part": "KM41C1000",
        "manufacturer": "Samsung"
      }
    ],
    "era": "late-1980s",
    "organization": "1Mx1",
    "capacityBits": 1048576,
    "pinCount": 18,
    "packages": [
      "SOJ"
    ],
    "datasheets": [
      {
        "url": "https://www.alldatasheet.com/view.jsp?Searchword=KM41C1000"
      },
      {
        "url": "https://www.datasheetarchive.com/KM41C1000-datasheet.html"
      },
      {
        "url": "https://archive.org/search?query=KM41C1000%20datasheet"
      }
    ],
    "replacements": [
      {
        "part": "411000 1M×1 class, matching speed",
        "kind": "drop-in"
      }
    ],
    "provenance": {
      "description": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "unified_ic_catalog.json"
      },
      "pinout": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "unified_ic_catalog.json"
      },
      "specs": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "unified_ic_catalog.json"
      },
      "datasheets": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "download-report.json"
      },
      "howItWorks": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "hand-authored memory reference (verify against datasheet)"
      },
      "replacements": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "hand-authored replacement guidance"
      }
    },
    "pinout": [
      "A9",
      "DIN",
      "WE",
      "RAS",
      "A0",
      "A2",
      "A1",
      "VCC",
      "A8",
      "A7",
      "A5",
      "A4",
      "A3",
      "A6",
      "DOUT",
      "CAS",
      "NC",
      "VSS"
    ],
    "specs": [
      {
        "label": "Supply voltage",
        "value": "single +5V"
      },
      {
        "label": "Speed",
        "value": "~70–120ns"
      },
      {
        "label": "Era",
        "value": "late-1980s"
      },
      {
        "label": "Packages",
        "value": "SOJ"
      }
    ],
    "howItWorks": "Samsung's marking of the 411000 1M×1 class.\n\nSee the 411000-generic family entry for the generation's behaviour; parts interchange within speed grades."
  },
  {
    "slug": "hm514400",
    "id": "HM514400",
    "kind": "part",
    "category": "dram",
    "subcategory": "4M DRAM",
    "technology": "DRAM",
    "description": "Typical 4Mbit naming style",
    "partNumbers": [
      {
        "part": "HM514400",
        "manufacturer": "Hitachi"
      },
      {
        "part": "HM514400",
        "manufacturer": "Renesas"
      },
      {
        "part": "MSM514400",
        "manufacturer": "OKI",
        "attested": true
      }
    ],
    "era": "late-1980s",
    "organization": "1Mx4",
    "capacityBits": 4194304,
    "pinCount": 20,
    "packages": [
      "SOJ",
      "ZIP"
    ],
    "datasheets": [
      {
        "url": "https://www.alldatasheet.com/view.jsp?Searchword=HM514400"
      },
      {
        "url": "https://www.datasheetarchive.com/HM514400-datasheet.html"
      },
      {
        "url": "https://archive.org/search?query=HM514400%20datasheet"
      }
    ],
    "replacements": [
      {
        "part": "uPD414400 / MB814400 / TC514400",
        "kind": "drop-in",
        "note": "vendor equivalents, matching speed"
      }
    ],
    "provenance": {
      "description": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "unified_ic_catalog.json"
      },
      "pinout": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "unified_ic_catalog.json"
      },
      "specs": {
        "status": "unconfirmed",
        "confidence": "high",
        "source": "ic_database: OKI Memory Data Book (1990)"
      },
      "datasheets": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "download-report.json"
      },
      "howItWorks": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "hand-authored memory reference (verify against datasheet)"
      },
      "replacements": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "hand-authored replacement guidance"
      },
      "citations": {
        "status": "unconfirmed",
        "confidence": "high",
        "source": "ic_database: OKI Memory Data Book (1990)"
      }
    },
    "pinout": [
      "D0",
      "D1",
      "WE",
      "RAS",
      "A9",
      "A0",
      "A1",
      "A2",
      "A3",
      "VCC",
      "A4",
      "A5",
      "A6",
      "A7",
      "A8",
      "OE",
      "CAS",
      "D2",
      "D3",
      "VSS"
    ],
    "specs": [
      {
        "label": "Supply voltage",
        "value": "4.5–5.5 V"
      },
      {
        "label": "Speed",
        "value": "~60–100ns"
      },
      {
        "label": "Era",
        "value": "late-1980s"
      },
      {
        "label": "Packages",
        "value": "SOJ, ZIP"
      }
    ],
    "howItWorks": "Hitachi's 1M×4 (4Mbit) fast-page DRAM - the 44256's successor width filling 4MB 30-pin and early 72-pin SIMMs at the 80s/90s boundary.\n\nLike all classic DRAMs it multiplexes its address: the row half is latched by /RAS falling, the column half by /CAS, halving the address pins. Each bit is a capacitor that leaks, so every row must be refreshed within the retention window (2 ms on early parts, 4 ms later) - by normal accesses, /RAS-only refresh cycles from the system's refresh logic, or (on later generations) CAS-before-RAS refresh with the on-chip row counter. The class marks the practical end of this catalog's era.",
    "corpusKey": "514400",
    "citations": [
      {
        "id": "1990_OKI_Memory_Data_Book",
        "title": "OKI Memory Data Book",
        "publisher": "OKI",
        "year": 1990,
        "part": "MSM514400"
      }
    ]
  },
  {
    "slug": "upd414400",
    "id": "uPD414400",
    "kind": "part",
    "category": "dram",
    "subcategory": "4M DRAM",
    "technology": "DRAM",
    "description": "Late-80s into early-90s",
    "partNumbers": [
      {
        "part": "uPD414400",
        "manufacturer": "NEC"
      },
      {
        "part": "uPD414400",
        "manufacturer": "Renesas"
      }
    ],
    "era": "late-1980s",
    "organization": "1Mx4",
    "capacityBits": 4194304,
    "pinCount": 20,
    "packages": [
      "SOJ",
      "ZIP"
    ],
    "datasheets": [
      {
        "url": "https://www.alldatasheet.com/view.jsp?Searchword=UPD414400"
      },
      {
        "url": "https://archive.org/search?query=UPD414400%20datasheet"
      }
    ],
    "replacements": [
      {
        "part": "514400 1M×4 class, matching speed",
        "kind": "drop-in"
      }
    ],
    "provenance": {
      "description": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "unified_ic_catalog.json"
      },
      "pinout": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "unified_ic_catalog.json"
      },
      "specs": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "unified_ic_catalog.json"
      },
      "datasheets": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "download-report.json"
      },
      "howItWorks": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "hand-authored memory reference (verify against datasheet)"
      },
      "replacements": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "hand-authored replacement guidance"
      }
    },
    "pinout": [
      "D0",
      "D1",
      "WE",
      "RAS",
      "A9",
      "A0",
      "A1",
      "A2",
      "A3",
      "VCC",
      "A4",
      "A5",
      "A6",
      "A7",
      "A8",
      "OE",
      "CAS",
      "D2",
      "D3",
      "VSS"
    ],
    "specs": [
      {
        "label": "Supply voltage",
        "value": "+5V"
      },
      {
        "label": "Speed",
        "value": "~60–100ns"
      },
      {
        "label": "Era",
        "value": "late-1980s"
      },
      {
        "label": "Packages",
        "value": "SOJ, ZIP"
      }
    ],
    "howItWorks": "NEC's marking of the 514400 1M×4 class.\n\nSee the HM514400 entry for the generation's behaviour; parts interchange within speed grades."
  },
  {
    "slug": "mb814400",
    "id": "MB814400",
    "kind": "part",
    "category": "dram",
    "subcategory": "4M DRAM",
    "technology": "DRAM",
    "description": "Late-80s into early-90s",
    "partNumbers": [
      {
        "part": "MB814400",
        "manufacturer": "Fujitsu"
      },
      {
        "part": "MB814400",
        "manufacturer": "Spansion"
      }
    ],
    "era": "late-1980s",
    "organization": "1Mx4",
    "capacityBits": 4194304,
    "pinCount": 20,
    "packages": [
      "SOJ",
      "ZIP"
    ],
    "datasheets": [
      {
        "url": "https://www.alldatasheet.com/view.jsp?Searchword=MB814400"
      },
      {
        "url": "https://www.datasheetarchive.com/MB814400-datasheet.html"
      },
      {
        "url": "https://archive.org/search?query=MB814400%20datasheet"
      }
    ],
    "replacements": [
      {
        "part": "514400 1M×4 class, matching speed",
        "kind": "drop-in"
      }
    ],
    "provenance": {
      "description": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "unified_ic_catalog.json"
      },
      "pinout": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "unified_ic_catalog.json"
      },
      "specs": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "unified_ic_catalog.json"
      },
      "datasheets": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "download-report.json"
      },
      "howItWorks": {
        "status": "unconfirmed",
        "confidence": "low",
        "source": "hand-authored memory reference (verify against datasheet)"
      },
      "replacements": {
        "status": "unconfirmed",
        "confidence": "low",
        "source": "hand-authored replacement guidance"
      }
    },
    "pinout": [
      "D0",
      "D1",
      "WE",
      "RAS",
      "A9",
      "A0",
      "A1",
      "A2",
      "A3",
      "VCC",
      "A4",
      "A5",
      "A6",
      "A7",
      "A8",
      "OE",
      "CAS",
      "D2",
      "D3",
      "VSS"
    ],
    "specs": [
      {
        "label": "Supply voltage",
        "value": "+5V"
      },
      {
        "label": "Speed",
        "value": "~60–100ns"
      },
      {
        "label": "Era",
        "value": "late-1980s"
      },
      {
        "label": "Packages",
        "value": "SOJ, ZIP"
      }
    ],
    "howItWorks": "Fujitsu's marking of the 514400 1M×4 class.\n\nSee the HM514400 entry for the generation's behaviour; parts interchange within speed grades."
  },
  {
    "slug": "tc514400",
    "id": "TC514400",
    "kind": "part",
    "category": "dram",
    "subcategory": "4M DRAM",
    "technology": "DRAM",
    "description": "Common Toshiba 4Mbit marking",
    "partNumbers": [
      {
        "part": "TC514400",
        "manufacturer": "Toshiba"
      },
      {
        "part": "MSM514400",
        "manufacturer": "OKI",
        "attested": true
      }
    ],
    "era": "late-1980s",
    "organization": "1Mx4",
    "capacityBits": 4194304,
    "pinCount": 20,
    "packages": [
      "SOJ",
      "ZIP"
    ],
    "datasheets": [
      {
        "url": "https://www.alldatasheet.com/view.jsp?Searchword=TC514400"
      },
      {
        "url": "https://www.datasheetarchive.com/TC514400-datasheet.html"
      },
      {
        "url": "https://archive.org/search?query=TC514400%20datasheet"
      }
    ],
    "replacements": [
      {
        "part": "514400 1M×4 class, matching speed",
        "kind": "drop-in"
      }
    ],
    "provenance": {
      "description": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "unified_ic_catalog.json"
      },
      "pinout": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "unified_ic_catalog.json"
      },
      "specs": {
        "status": "unconfirmed",
        "confidence": "high",
        "source": "ic_database: OKI Memory Data Book (1990)"
      },
      "datasheets": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "download-report.json"
      },
      "howItWorks": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "hand-authored memory reference (verify against datasheet)"
      },
      "replacements": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "hand-authored replacement guidance"
      },
      "citations": {
        "status": "unconfirmed",
        "confidence": "high",
        "source": "ic_database: OKI Memory Data Book (1990)"
      }
    },
    "pinout": [
      "D0",
      "D1",
      "WE",
      "RAS",
      "A9",
      "A0",
      "A1",
      "A2",
      "A3",
      "VCC",
      "A4",
      "A5",
      "A6",
      "A7",
      "A8",
      "OE",
      "CAS",
      "D2",
      "D3",
      "VSS"
    ],
    "specs": [
      {
        "label": "Supply voltage",
        "value": "4.5–5.5 V"
      },
      {
        "label": "Speed",
        "value": "~60–100ns"
      },
      {
        "label": "Era",
        "value": "late-1980s"
      },
      {
        "label": "Packages",
        "value": "SOJ, ZIP"
      }
    ],
    "howItWorks": "Toshiba's marking of the 514400 1M×4 class.\n\nSee the HM514400 entry for the generation's behaviour; parts interchange within speed grades.",
    "corpusKey": "514400",
    "citations": [
      {
        "id": "1990_OKI_Memory_Data_Book",
        "title": "OKI Memory Data Book",
        "publisher": "OKI",
        "year": 1990,
        "part": "MSM514400"
      }
    ]
  }
];
