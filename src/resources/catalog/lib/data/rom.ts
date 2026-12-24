/**
 * GENERATED FILE - do not edit by hand.
 *
 * Seeded by scripts/catalog/generateCatalog.ts from
 * research/WebGAL/lists/unified_ic_catalog.json; provenance confirmations
 * are stamped by scripts/catalog/confirmComponent.ts. Regenerating overwrites
 * everything except sections whose provenance an operator confirmed.
 */
import type { ComponentEntry } from "@/resources/catalog/lib/types";

export const ROM_COMPONENTS: ComponentEntry[] = [
  {
    "slug": "1702",
    "id": "1702",
    "kind": "part",
    "category": "rom",
    "subcategory": "EPROM",
    "technology": "UV EPROM",
    "description": "One of the earliest EPROMs; unusual programming requirements.",
    "partNumbers": [
      {
        "part": "1702",
        "manufacturer": "Generic"
      },
      {
        "part": "i1702",
        "manufacturer": "Intel"
      },
      {
        "part": "D1702",
        "manufacturer": "Intel"
      },
      {
        "part": "C1702",
        "manufacturer": "Intel"
      },
      {
        "part": "P1702",
        "manufacturer": "Intel"
      },
      {
        "part": "AM1702",
        "manufacturer": "AMD"
      },
      {
        "part": "AM1702",
        "manufacturer": "Spansion"
      },
      {
        "part": "MBM1702",
        "manufacturer": "Fujitsu"
      },
      {
        "part": "MBM1702",
        "manufacturer": "Spansion"
      },
      {
        "part": "HN1702",
        "manufacturer": "Hitachi"
      },
      {
        "part": "HN1702",
        "manufacturer": "Renesas"
      },
      {
        "part": "UPD1702",
        "manufacturer": "NEC"
      },
      {
        "part": "UPD1702",
        "manufacturer": "Renesas"
      },
      {
        "part": "M1702",
        "manufacturer": "SGS-Thomson"
      },
      {
        "part": "M1702",
        "manufacturer": "STMicroelectronics"
      },
      {
        "part": "TMS1702",
        "manufacturer": "Texas Instruments"
      },
      {
        "part": "TMM1702",
        "manufacturer": "Toshiba"
      },
      {
        "part": "NMC1702",
        "manufacturer": "National Semiconductor"
      },
      {
        "part": "NMC1702",
        "manufacturer": "Texas Instruments"
      },
      {
        "part": "M5L1702",
        "manufacturer": "Mitsubishi"
      },
      {
        "part": "M5L1702",
        "manufacturer": "Renesas"
      },
      {
        "part": "1702A",
        "manufacturer": "Generic"
      },
      {
        "part": "i1702A",
        "manufacturer": "Intel"
      },
      {
        "part": "D1702A",
        "manufacturer": "Intel"
      },
      {
        "part": "C1702A",
        "manufacturer": "Intel"
      },
      {
        "part": "P1702A",
        "manufacturer": "Intel"
      },
      {
        "part": "AM1702A",
        "manufacturer": "AMD"
      },
      {
        "part": "AM1702A",
        "manufacturer": "Spansion"
      },
      {
        "part": "MBM1702A",
        "manufacturer": "Fujitsu"
      },
      {
        "part": "MBM1702A",
        "manufacturer": "Spansion"
      },
      {
        "part": "HN1702A",
        "manufacturer": "Hitachi"
      },
      {
        "part": "HN1702A",
        "manufacturer": "Renesas"
      },
      {
        "part": "UPD1702A",
        "manufacturer": "NEC"
      },
      {
        "part": "UPD1702A",
        "manufacturer": "Renesas"
      },
      {
        "part": "M1702A",
        "manufacturer": "SGS-Thomson"
      },
      {
        "part": "M1702A",
        "manufacturer": "STMicroelectronics"
      },
      {
        "part": "TMS1702A",
        "manufacturer": "Texas Instruments"
      },
      {
        "part": "TMM1702A",
        "manufacturer": "Toshiba"
      },
      {
        "part": "NMC1702A",
        "manufacturer": "National Semiconductor"
      },
      {
        "part": "NMC1702A",
        "manufacturer": "Texas Instruments"
      },
      {
        "part": "M5L1702A",
        "manufacturer": "Mitsubishi"
      },
      {
        "part": "M5L1702A",
        "manufacturer": "Renesas"
      }
    ],
    "era": "1971–mid 1970s",
    "organization": "256×8",
    "capacityBits": 2048,
    "pinCount": 24,
    "packages": [
      "DIP-24"
    ],
    "datasheets": [
      {
        "url": "https://www.alldatasheet.com/view.jsp?Searchword=1702"
      },
      {
        "url": "https://www.datasheetarchive.com/1702-datasheet.html"
      },
      {
        "url": "https://archive.org/search?query=1702%20datasheet"
      }
    ],
    "replacements": [
      {
        "part": "2708",
        "kind": "functional",
        "note": "next-generation part; different supplies and pinout"
      },
      {
        "part": "27C16 + adapter",
        "kind": "modern",
        "note": "carry the image on a modern part with interface glue"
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
      "A4",
      "A5",
      "A6",
      "A7",
      "VCC",
      "D7",
      "D6",
      "D5",
      "D4",
      "VDD",
      "VBB",
      "VGG",
      "VGG",
      "/CS",
      "/CS",
      "D3",
      "D2",
      "D1",
      "D0",
      "GND",
      "A0",
      "A1",
      "A2",
      "A3"
    ],
    "specs": [
      {
        "label": "Supply voltage",
        "value": "5V"
      },
      {
        "label": "Programming voltage",
        "value": "≈25V"
      },
      {
        "label": "Speed",
        "value": "≈1000ns+"
      },
      {
        "label": "Era",
        "value": "1971–mid 1970s"
      },
      {
        "label": "Packages",
        "value": "DIP-24"
      }
    ],
    "howItWorks": "The first commercially successful EPROM (Intel, 1971): 256×8 bits in PMOS, read with -9 V-era supply arrangements and programmed with high-voltage pulses on a dedicated programmer - nothing about it matches later 27-series conventions.\n\nHistorically vital (it made microprocessor development practical), practically a museum piece: programming requires period equipment or a purpose-built adapter, and its negative-supply interface needs level shifting beside 5 V logic."
  },
  {
    "slug": "2704",
    "id": "2704",
    "kind": "part",
    "category": "rom",
    "subcategory": "EPROM",
    "technology": "UV EPROM",
    "description": "Early 27xx generation; details vary by maker/suffix.",
    "partNumbers": [
      {
        "part": "2704",
        "manufacturer": "Generic"
      },
      {
        "part": "i2704",
        "manufacturer": "Intel"
      },
      {
        "part": "D2704",
        "manufacturer": "Intel"
      },
      {
        "part": "AM2704",
        "manufacturer": "AMD"
      },
      {
        "part": "AM2704",
        "manufacturer": "Spansion"
      },
      {
        "part": "MBM2704",
        "manufacturer": "Fujitsu"
      },
      {
        "part": "MBM2704",
        "manufacturer": "Spansion"
      },
      {
        "part": "HN2704",
        "manufacturer": "Hitachi"
      },
      {
        "part": "HN2704",
        "manufacturer": "Renesas"
      },
      {
        "part": "UPD2704",
        "manufacturer": "NEC"
      },
      {
        "part": "UPD2704",
        "manufacturer": "Renesas"
      },
      {
        "part": "M2704",
        "manufacturer": "SGS-Thomson"
      },
      {
        "part": "M2704",
        "manufacturer": "STMicroelectronics"
      },
      {
        "part": "TMS2704",
        "manufacturer": "Texas Instruments"
      },
      {
        "part": "NMC2704",
        "manufacturer": "National Semiconductor"
      },
      {
        "part": "NMC2704",
        "manufacturer": "Texas Instruments"
      },
      {
        "part": "AT2704",
        "manufacturer": "Atmel"
      },
      {
        "part": "AT2704",
        "manufacturer": "Microchip"
      },
      {
        "part": "W2704",
        "manufacturer": "Winbond"
      },
      {
        "part": "MX2704",
        "manufacturer": "Macronix"
      },
      {
        "part": "TMM2704",
        "manufacturer": "Toshiba"
      },
      {
        "part": "M5L2704",
        "manufacturer": "Mitsubishi"
      },
      {
        "part": "M5L2704",
        "manufacturer": "Renesas"
      }
    ],
    "era": "mid/late 1970s",
    "organization": "512×8",
    "capacityBits": 4096,
    "pinCount": 24,
    "packages": [
      "DIP-24"
    ],
    "datasheets": [
      {
        "url": "https://www.alldatasheet.com/view.jsp?Searchword=2704"
      },
      {
        "url": "https://www.datasheetarchive.com/2704-datasheet.html"
      },
      {
        "url": "https://archive.org/search?query=2704%20datasheet"
      }
    ],
    "replacements": [
      {
        "part": "2708",
        "kind": "functional",
        "note": "same generation, double density"
      },
      {
        "part": "2716 + adapter",
        "kind": "modern",
        "note": "single-supply part carrying the image"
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
      "A7",
      "A6",
      "A5",
      "A4",
      "A3",
      "A2",
      "A1",
      "A0",
      "D0",
      "D1",
      "D2",
      "GND",
      "D3",
      "D4",
      "D5",
      "D6",
      "D7",
      "/CE",
      "A8",
      "VCC",
      "VPP",
      "VDD",
      "VBB",
      "VCC"
    ],
    "specs": [
      {
        "label": "Supply voltage",
        "value": "5V"
      },
      {
        "label": "Programming voltage",
        "value": "≈25V"
      },
      {
        "label": "Speed",
        "value": "450–1000ns"
      },
      {
        "label": "Era",
        "value": "mid/late 1970s"
      },
      {
        "label": "Packages",
        "value": "DIP-24"
      }
    ],
    "howItWorks": "512×8 EPROM of the 2708's generation: the same three-supply (+12/+5/-5) NMOS design at half the density.\n\nRare - most designs jumped straight to the 2708. Programming needs the multi-supply pulse protocol of its sibling. Reading is standard EPROM protocol: address the cell, assert /CE (power/select) and /OE (drive the bus), data appears after the access time. Erasure floods the die with UV through the quartz window (20-30 minutes under a proper eraser) restoring all bits to 1; programming pulses selected bits to 0 with a raised VPP voltage - bits only go one way between erasures."
  },
  {
    "slug": "2708",
    "id": "2708",
    "kind": "part",
    "category": "rom",
    "subcategory": "EPROM",
    "technology": "UV EPROM",
    "description": "Three-supply EPROM; common in very early microcomputer designs.",
    "partNumbers": [
      {
        "part": "2708",
        "manufacturer": "Generic"
      },
      {
        "part": "i2708",
        "manufacturer": "Intel"
      },
      {
        "part": "D2708",
        "manufacturer": "Intel"
      },
      {
        "part": "AM2708",
        "manufacturer": "AMD"
      },
      {
        "part": "AM2708",
        "manufacturer": "Spansion"
      },
      {
        "part": "MBM2708",
        "manufacturer": "Fujitsu"
      },
      {
        "part": "MBM2708",
        "manufacturer": "Spansion"
      },
      {
        "part": "HN2708",
        "manufacturer": "Hitachi"
      },
      {
        "part": "HN2708",
        "manufacturer": "Renesas"
      },
      {
        "part": "UPD2708",
        "manufacturer": "NEC"
      },
      {
        "part": "UPD2708",
        "manufacturer": "Renesas"
      },
      {
        "part": "M2708",
        "manufacturer": "SGS-Thomson"
      },
      {
        "part": "M2708",
        "manufacturer": "STMicroelectronics"
      },
      {
        "part": "TMS2708",
        "manufacturer": "Texas Instruments"
      },
      {
        "part": "NMC2708",
        "manufacturer": "National Semiconductor"
      },
      {
        "part": "NMC2708",
        "manufacturer": "Texas Instruments"
      },
      {
        "part": "AT2708",
        "manufacturer": "Atmel"
      },
      {
        "part": "AT2708",
        "manufacturer": "Microchip"
      },
      {
        "part": "W2708",
        "manufacturer": "Winbond"
      },
      {
        "part": "MX2708",
        "manufacturer": "Macronix"
      },
      {
        "part": "TMM2708",
        "manufacturer": "Toshiba"
      },
      {
        "part": "M5L2708",
        "manufacturer": "Mitsubishi"
      },
      {
        "part": "M5L2708",
        "manufacturer": "Renesas"
      }
    ],
    "era": "mid 1970s",
    "organization": "1K×8",
    "capacityBits": 8192,
    "pinCount": 24,
    "packages": [
      "DIP-24"
    ],
    "datasheets": [
      {
        "url": "https://www.alldatasheet.com/view.jsp?Searchword=2708"
      },
      {
        "url": "https://www.datasheetarchive.com/2708-datasheet.html"
      },
      {
        "url": "https://archive.org/search?query=2708%20datasheet"
      }
    ],
    "replacements": [
      {
        "part": "2716 + adapter",
        "kind": "modern",
        "note": "the standard single-supply substitution"
      },
      {
        "part": "TMS2708",
        "kind": "drop-in",
        "note": "second-source equivalents (TI, others)"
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
      "A7",
      "A6",
      "A5",
      "A4",
      "A3",
      "A2",
      "A1",
      "A0",
      "D0",
      "D1",
      "D2",
      "GND",
      "D3",
      "D4",
      "D5",
      "D6",
      "D7",
      "/CE",
      "VDD",
      "/CS",
      "VBB",
      "A9",
      "A8",
      "VCC"
    ],
    "specs": [
      {
        "label": "Supply voltage",
        "value": "multiple supplies (e.g., +5/+12/−5)"
      },
      {
        "label": "Programming voltage",
        "value": "≈25V"
      },
      {
        "label": "Speed",
        "value": "450–1000ns"
      },
      {
        "label": "Era",
        "value": "mid 1970s"
      },
      {
        "label": "Packages",
        "value": "DIP-24"
      }
    ],
    "howItWorks": "1K×8 EPROM requiring THREE supplies (+12 V, +5 V, -5 V) and a multi-pulse programming loop - the firmware chip of the earliest micro era (Altair/IMSAI boards, first-generation arcade games).\n\nReading is standard EPROM protocol: address the cell, assert /CE (power/select) and /OE (drive the bus), data appears after the access time. Erasure floods the die with UV through the quartz window (20-30 minutes under a proper eraser) restoring all bits to 1; programming pulses selected bits to 0 with a raised VPP voltage - bits only go one way between erasures.\n\nIts supply rails are the restoration headache: boards built for 2708s carry ±12/-5 regulators that single-supply replacements do not need. Adapters that map a 2716 into a 2708 socket (ignoring the extra rails) are a standard fix."
  },
  {
    "slug": "2716",
    "id": "2716",
    "kind": "part",
    "category": "rom",
    "subcategory": "EPROM",
    "technology": "UV EPROM",
    "description": "Classic small firmware EPROM footprint.",
    "partNumbers": [
      {
        "part": "2716",
        "manufacturer": "Generic"
      },
      {
        "part": "i2716",
        "manufacturer": "Intel"
      },
      {
        "part": "D2716",
        "manufacturer": "Intel"
      },
      {
        "part": "AM2716",
        "manufacturer": "AMD"
      },
      {
        "part": "AM2716",
        "manufacturer": "Spansion"
      },
      {
        "part": "MBM2716",
        "manufacturer": "Fujitsu"
      },
      {
        "part": "MBM2716",
        "manufacturer": "Spansion"
      },
      {
        "part": "HN2716",
        "manufacturer": "Hitachi"
      },
      {
        "part": "HN2716",
        "manufacturer": "Renesas"
      },
      {
        "part": "UPD2716",
        "manufacturer": "NEC"
      },
      {
        "part": "UPD2716",
        "manufacturer": "Renesas"
      },
      {
        "part": "M2716",
        "manufacturer": "SGS-Thomson"
      },
      {
        "part": "M2716",
        "manufacturer": "STMicroelectronics"
      },
      {
        "part": "TMS2716",
        "manufacturer": "Texas Instruments"
      },
      {
        "part": "NMC2716",
        "manufacturer": "National Semiconductor"
      },
      {
        "part": "NMC2716",
        "manufacturer": "Texas Instruments"
      },
      {
        "part": "AT2716",
        "manufacturer": "Atmel"
      },
      {
        "part": "AT2716",
        "manufacturer": "Microchip"
      },
      {
        "part": "W2716",
        "manufacturer": "Winbond"
      },
      {
        "part": "MX2716",
        "manufacturer": "Macronix"
      },
      {
        "part": "TMM2716",
        "manufacturer": "Toshiba"
      },
      {
        "part": "M5L2716",
        "manufacturer": "Mitsubishi"
      },
      {
        "part": "M5L2716",
        "manufacturer": "Renesas"
      }
    ],
    "era": "late 1970s",
    "organization": "2K×8",
    "capacityBits": 16384,
    "pinCount": 24,
    "packages": [
      "DIP-24"
    ],
    "datasheets": [
      {
        "url": "https://www.alldatasheet.com/view.jsp?Searchword=2716"
      },
      {
        "url": "https://www.datasheetarchive.com/2716-datasheet.html"
      },
      {
        "url": "https://archive.org/search?query=2716%20datasheet"
      }
    ],
    "replacements": [
      {
        "part": "27C16",
        "kind": "drop-in",
        "note": "CMOS version, lower power"
      },
      {
        "part": "28C16",
        "kind": "modern",
        "note": "EEPROM - reprogram in place, same socket for reads"
      },
      {
        "part": "2532 + adapter",
        "kind": "functional",
        "note": "TI-pinout sibling via adapter"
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
      },
      "citations": {
        "status": "unconfirmed",
        "confidence": "high",
        "source": "ic_database: SGS-THOMSON Memory Products 2nd Ed (1992)"
      }
    },
    "pinout": [
      "A7",
      "A6",
      "A5",
      "A4",
      "A3",
      "A2",
      "A1",
      "A0",
      "D0",
      "D1",
      "D2",
      "GND",
      "D3",
      "D4",
      "D5",
      "D6",
      "D7",
      "/OE",
      "A10",
      "/CE",
      "VPP",
      "A9",
      "A8",
      "VCC"
    ],
    "specs": [
      {
        "label": "Supply voltage",
        "value": "5V"
      },
      {
        "label": "Programming voltage",
        "value": "≈25V"
      },
      {
        "label": "Speed",
        "value": "250–450ns"
      },
      {
        "label": "Era",
        "value": "late 1970s"
      },
      {
        "label": "Packages",
        "value": "DIP-24"
      }
    ],
    "howItWorks": "The 2K×8 EPROM that set the standard: single +5 V read supply, +25 V VPP only when programming, 24-pin pinout that the whole 27-series ladder and the 6116 SRAM echo. 450 ns typical access.\n\nReading is standard EPROM protocol: address the cell, assert /CE (power/select) and /OE (drive the bus), data appears after the access time. Erasure floods the die with UV through the quartz window (20-30 minutes under a proper eraser) restoring all bits to 1; programming pulses selected bits to 0 with a raised VPP voltage - bits only go one way between erasures.\n\nEverything from Apple II peripheral cards to arcade sound boards used 2716s. Watch for the TI TMS2716 trap: despite the number it is a three-supply 2708-style part - the single-supply TI part is the TMS2516. For modern replacement, the W27C512/W27E257 electrically-erasable parts and SST39SF flash (with adapter wiring for the top pins) cover most 27-series sockets; genuine NOS EPROMs remain plentiful for the common sizes.",
    "corpusKey": "M2716",
    "citations": [
      {
        "id": "1992_SGS-THOMSON_Memory_Products_2nd_Ed",
        "title": "SGS-THOMSON Memory Products 2nd Ed",
        "publisher": "SGS-THOMSON",
        "year": 1992,
        "part": "M2716"
      }
    ]
  },
  {
    "slug": "2732",
    "id": "2732",
    "kind": "part",
    "category": "rom",
    "subcategory": "EPROM",
    "technology": "UV EPROM",
    "description": "Very common in 8-bit computers/peripherals; B revisions sometimes reduce Vpp.",
    "partNumbers": [
      {
        "part": "2732",
        "manufacturer": "Generic"
      },
      {
        "part": "i2732",
        "manufacturer": "Intel"
      },
      {
        "part": "D2732",
        "manufacturer": "Intel"
      },
      {
        "part": "AM2732",
        "manufacturer": "AMD"
      },
      {
        "part": "AM2732",
        "manufacturer": "Spansion"
      },
      {
        "part": "MBM2732",
        "manufacturer": "Fujitsu"
      },
      {
        "part": "MBM2732",
        "manufacturer": "Spansion"
      },
      {
        "part": "HN2732",
        "manufacturer": "Hitachi"
      },
      {
        "part": "HN2732",
        "manufacturer": "Renesas"
      },
      {
        "part": "UPD2732",
        "manufacturer": "NEC"
      },
      {
        "part": "UPD2732",
        "manufacturer": "Renesas"
      },
      {
        "part": "M2732",
        "manufacturer": "SGS-Thomson"
      },
      {
        "part": "M2732",
        "manufacturer": "STMicroelectronics"
      },
      {
        "part": "TMS2732",
        "manufacturer": "Texas Instruments"
      },
      {
        "part": "NMC2732",
        "manufacturer": "National Semiconductor"
      },
      {
        "part": "NMC2732",
        "manufacturer": "Texas Instruments"
      },
      {
        "part": "AT2732",
        "manufacturer": "Atmel"
      },
      {
        "part": "AT2732",
        "manufacturer": "Microchip"
      },
      {
        "part": "W2732",
        "manufacturer": "Winbond"
      },
      {
        "part": "MX2732",
        "manufacturer": "Macronix"
      },
      {
        "part": "TMM2732",
        "manufacturer": "Toshiba"
      },
      {
        "part": "M5L2732",
        "manufacturer": "Mitsubishi"
      },
      {
        "part": "M5L2732",
        "manufacturer": "Renesas"
      },
      {
        "part": "2732A",
        "manufacturer": "Generic"
      },
      {
        "part": "i2732A",
        "manufacturer": "Intel"
      },
      {
        "part": "D2732A",
        "manufacturer": "Intel"
      },
      {
        "part": "AM2732A",
        "manufacturer": "AMD"
      },
      {
        "part": "AM2732A",
        "manufacturer": "Spansion"
      },
      {
        "part": "MBM2732A",
        "manufacturer": "Fujitsu"
      },
      {
        "part": "MBM2732A",
        "manufacturer": "Spansion"
      },
      {
        "part": "HN2732A",
        "manufacturer": "Hitachi"
      },
      {
        "part": "HN2732A",
        "manufacturer": "Renesas"
      },
      {
        "part": "UPD2732A",
        "manufacturer": "NEC"
      },
      {
        "part": "UPD2732A",
        "manufacturer": "Renesas"
      },
      {
        "part": "M2732A",
        "manufacturer": "SGS-Thomson"
      },
      {
        "part": "M2732A",
        "manufacturer": "STMicroelectronics"
      },
      {
        "part": "TMS2732A",
        "manufacturer": "Texas Instruments"
      },
      {
        "part": "NMC2732A",
        "manufacturer": "National Semiconductor"
      },
      {
        "part": "NMC2732A",
        "manufacturer": "Texas Instruments"
      },
      {
        "part": "AT2732A",
        "manufacturer": "Atmel"
      },
      {
        "part": "AT2732A",
        "manufacturer": "Microchip"
      },
      {
        "part": "W2732A",
        "manufacturer": "Winbond"
      },
      {
        "part": "MX2732A",
        "manufacturer": "Macronix"
      },
      {
        "part": "TMM2732A",
        "manufacturer": "Toshiba"
      },
      {
        "part": "M5L2732A",
        "manufacturer": "Mitsubishi"
      },
      {
        "part": "M5L2732A",
        "manufacturer": "Renesas"
      },
      {
        "part": "2732B",
        "manufacturer": "Generic"
      },
      {
        "part": "i2732B",
        "manufacturer": "Intel"
      },
      {
        "part": "D2732B",
        "manufacturer": "Intel"
      },
      {
        "part": "AM2732B",
        "manufacturer": "AMD"
      },
      {
        "part": "AM2732B",
        "manufacturer": "Spansion"
      },
      {
        "part": "MBM2732B",
        "manufacturer": "Fujitsu"
      },
      {
        "part": "MBM2732B",
        "manufacturer": "Spansion"
      },
      {
        "part": "HN2732B",
        "manufacturer": "Hitachi"
      },
      {
        "part": "HN2732B",
        "manufacturer": "Renesas"
      },
      {
        "part": "UPD2732B",
        "manufacturer": "NEC"
      },
      {
        "part": "UPD2732B",
        "manufacturer": "Renesas"
      },
      {
        "part": "M2732B",
        "manufacturer": "SGS-Thomson"
      },
      {
        "part": "M2732B",
        "manufacturer": "STMicroelectronics"
      },
      {
        "part": "TMS2732B",
        "manufacturer": "Texas Instruments"
      },
      {
        "part": "NMC2732B",
        "manufacturer": "National Semiconductor"
      },
      {
        "part": "NMC2732B",
        "manufacturer": "Texas Instruments"
      },
      {
        "part": "AT2732B",
        "manufacturer": "Atmel"
      },
      {
        "part": "AT2732B",
        "manufacturer": "Microchip"
      },
      {
        "part": "W2732B",
        "manufacturer": "Winbond"
      },
      {
        "part": "MX2732B",
        "manufacturer": "Macronix"
      },
      {
        "part": "TMM2732B",
        "manufacturer": "Toshiba"
      },
      {
        "part": "M5L2732B",
        "manufacturer": "Mitsubishi"
      },
      {
        "part": "M5L2732B",
        "manufacturer": "Renesas"
      },
      {
        "part": "P2732A",
        "manufacturer": "INTEL",
        "attested": true
      }
    ],
    "era": "late 1970s–mid 1980s",
    "organization": "4K×8",
    "capacityBits": 32768,
    "pinCount": 24,
    "packages": [
      "DIP-24"
    ],
    "datasheets": [
      {
        "url": "https://www.alldatasheet.com/view.jsp?Searchword=2732"
      },
      {
        "url": "https://www.datasheetarchive.com/2732-datasheet.html"
      },
      {
        "url": "https://archive.org/search?query=2732%20datasheet"
      }
    ],
    "replacements": [
      {
        "part": "27C32",
        "kind": "drop-in",
        "note": "CMOS version"
      },
      {
        "part": "2532 + adapter",
        "kind": "functional",
        "note": "TI pin arrangement differs - adapter needed both ways"
      },
      {
        "part": "28C32",
        "kind": "modern",
        "note": "EEPROM equivalent where available"
      },
      {
        "part": "8051",
        "kind": "functional",
        "note": "functional equivalent, stated by Intel Memory Components Handbook (1984)",
        "attested": true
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
        "confidence": "high",
        "source": "ic_database: Intel Memory Components Handbook (1984); SGS-THOMSON Memory Products Databook Jun88; SGS-THOMSON Memory Products 2nd Ed (1992)"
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
      },
      "citations": {
        "status": "unconfirmed",
        "confidence": "high",
        "source": "ic_database: Intel Memory Components Handbook (1984); SGS-THOMSON Memory Products Databook Jun88"
      }
    },
    "pinout": [
      "A7",
      "A6",
      "A5",
      "A4",
      "A3",
      "A2",
      "A1",
      "A0",
      "D0",
      "D1",
      "D2",
      "GND",
      "D3",
      "D4",
      "D5",
      "D6",
      "D7",
      "/CE",
      "A10",
      "/VPP",
      "A11",
      "A9",
      "A8",
      "VCC"
    ],
    "specs": [
      {
        "label": "Supply voltage",
        "value": "5V"
      },
      {
        "label": "Programming voltage",
        "value": "≈21–25V (varies)"
      },
      {
        "label": "Speed",
        "value": "150–450ns"
      },
      {
        "label": "Era",
        "value": "late 1970s–mid 1980s"
      },
      {
        "label": "Packages",
        "value": "DIP-24"
      }
    ],
    "howItWorks": "4K×8 EPROM in the same 24-pin outline as the 2716 - A11 takes the pin the '16 used for VPP, and VPP shares the /OE pin (raised to 21-25 V during programming; the 'A' parts program at 21 V, earlier at 25 V - programming at the wrong voltage kills parts).\n\nReading is standard EPROM protocol: address the cell, assert /CE (power/select) and /OE (drive the bus), data appears after the access time. Erasure floods the die with UV through the quartz window (20-30 minutes under a proper eraser) restoring all bits to 1; programming pulses selected bits to 0 with a raised VPP voltage - bits only go one way between erasures.\n\nUbiquitous in 8-bit computers and arcade boards (Galaga-era ROM sets are 2732 farms). For modern replacement, the W27C512/W27E257 electrically-erasable parts and SST39SF flash (with adapter wiring for the top pins) cover most 27-series sockets; genuine NOS EPROMs remain plentiful for the common sizes.",
    "corpusKey": "2732A",
    "citations": [
      {
        "id": "Memory_Products_Databook_Jun88",
        "title": "Memory Products Databook Jun88",
        "publisher": "SGS-THOMSON",
        "part": "M2732A"
      },
      {
        "id": "1984_Intel_Memory_Components_Handbook",
        "title": "Intel Memory Components Handbook",
        "publisher": "INTEL",
        "year": 1984,
        "part": "P2732A"
      }
    ]
  },
  {
    "slug": "2764",
    "id": "2764",
    "kind": "part",
    "category": "rom",
    "subcategory": "EPROM",
    "technology": "UV EPROM",
    "description": "Workhorse EPROM for 1980s hardware.",
    "partNumbers": [
      {
        "part": "2764",
        "manufacturer": "Generic"
      },
      {
        "part": "i2764",
        "manufacturer": "Intel"
      },
      {
        "part": "D2764",
        "manufacturer": "Intel"
      },
      {
        "part": "AM2764",
        "manufacturer": "AMD"
      },
      {
        "part": "AM2764",
        "manufacturer": "Spansion"
      },
      {
        "part": "MBM2764",
        "manufacturer": "Fujitsu"
      },
      {
        "part": "MBM2764",
        "manufacturer": "Spansion"
      },
      {
        "part": "HN2764",
        "manufacturer": "Hitachi"
      },
      {
        "part": "HN2764",
        "manufacturer": "Renesas"
      },
      {
        "part": "UPD2764",
        "manufacturer": "NEC"
      },
      {
        "part": "UPD2764",
        "manufacturer": "Renesas"
      },
      {
        "part": "M2764",
        "manufacturer": "SGS-Thomson"
      },
      {
        "part": "M2764",
        "manufacturer": "STMicroelectronics"
      },
      {
        "part": "TMS2764",
        "manufacturer": "Texas Instruments"
      },
      {
        "part": "NMC2764",
        "manufacturer": "National Semiconductor"
      },
      {
        "part": "NMC2764",
        "manufacturer": "Texas Instruments"
      },
      {
        "part": "AT2764",
        "manufacturer": "Atmel"
      },
      {
        "part": "AT2764",
        "manufacturer": "Microchip"
      },
      {
        "part": "W2764",
        "manufacturer": "Winbond"
      },
      {
        "part": "MX2764",
        "manufacturer": "Macronix"
      },
      {
        "part": "TMM2764",
        "manufacturer": "Toshiba"
      },
      {
        "part": "M5L2764",
        "manufacturer": "Mitsubishi"
      },
      {
        "part": "M5L2764",
        "manufacturer": "Renesas"
      },
      {
        "part": "2764A",
        "manufacturer": "Generic"
      },
      {
        "part": "i2764A",
        "manufacturer": "Intel"
      },
      {
        "part": "D2764A",
        "manufacturer": "Intel"
      },
      {
        "part": "AM2764A",
        "manufacturer": "AMD"
      },
      {
        "part": "AM2764A",
        "manufacturer": "Spansion"
      },
      {
        "part": "MBM2764A",
        "manufacturer": "Fujitsu"
      },
      {
        "part": "MBM2764A",
        "manufacturer": "Spansion"
      },
      {
        "part": "HN2764A",
        "manufacturer": "Hitachi"
      },
      {
        "part": "HN2764A",
        "manufacturer": "Renesas"
      },
      {
        "part": "UPD2764A",
        "manufacturer": "NEC"
      },
      {
        "part": "UPD2764A",
        "manufacturer": "Renesas"
      },
      {
        "part": "M2764A",
        "manufacturer": "SGS-Thomson"
      },
      {
        "part": "M2764A",
        "manufacturer": "STMicroelectronics"
      },
      {
        "part": "TMS2764A",
        "manufacturer": "Texas Instruments"
      },
      {
        "part": "NMC2764A",
        "manufacturer": "National Semiconductor"
      },
      {
        "part": "NMC2764A",
        "manufacturer": "Texas Instruments"
      },
      {
        "part": "AT2764A",
        "manufacturer": "Atmel"
      },
      {
        "part": "AT2764A",
        "manufacturer": "Microchip"
      },
      {
        "part": "W2764A",
        "manufacturer": "Winbond"
      },
      {
        "part": "MX2764A",
        "manufacturer": "Macronix"
      },
      {
        "part": "TMM2764A",
        "manufacturer": "Toshiba"
      },
      {
        "part": "M5L2764A",
        "manufacturer": "Mitsubishi"
      },
      {
        "part": "M5L2764A",
        "manufacturer": "Renesas"
      },
      {
        "part": "2764B",
        "manufacturer": "Generic"
      },
      {
        "part": "i2764B",
        "manufacturer": "Intel"
      },
      {
        "part": "D2764B",
        "manufacturer": "Intel"
      },
      {
        "part": "AM2764B",
        "manufacturer": "AMD"
      },
      {
        "part": "AM2764B",
        "manufacturer": "Spansion"
      },
      {
        "part": "MBM2764B",
        "manufacturer": "Fujitsu"
      },
      {
        "part": "MBM2764B",
        "manufacturer": "Spansion"
      },
      {
        "part": "HN2764B",
        "manufacturer": "Hitachi"
      },
      {
        "part": "HN2764B",
        "manufacturer": "Renesas"
      },
      {
        "part": "UPD2764B",
        "manufacturer": "NEC"
      },
      {
        "part": "UPD2764B",
        "manufacturer": "Renesas"
      },
      {
        "part": "M2764B",
        "manufacturer": "SGS-Thomson"
      },
      {
        "part": "M2764B",
        "manufacturer": "STMicroelectronics"
      },
      {
        "part": "TMS2764B",
        "manufacturer": "Texas Instruments"
      },
      {
        "part": "NMC2764B",
        "manufacturer": "National Semiconductor"
      },
      {
        "part": "NMC2764B",
        "manufacturer": "Texas Instruments"
      },
      {
        "part": "AT2764B",
        "manufacturer": "Atmel"
      },
      {
        "part": "AT2764B",
        "manufacturer": "Microchip"
      },
      {
        "part": "W2764B",
        "manufacturer": "Winbond"
      },
      {
        "part": "MX2764B",
        "manufacturer": "Macronix"
      },
      {
        "part": "TMM2764B",
        "manufacturer": "Toshiba"
      },
      {
        "part": "M5L2764B",
        "manufacturer": "Mitsubishi"
      },
      {
        "part": "M5L2764B",
        "manufacturer": "Renesas"
      },
      {
        "part": "P2764",
        "manufacturer": "INTEL",
        "attested": true
      },
      {
        "part": "MSM2764A",
        "manufacturer": "OKI",
        "attested": true
      }
    ],
    "era": "early–mid 1980s",
    "organization": "8K×8",
    "capacityBits": 65536,
    "pinCount": 28,
    "packages": [
      "DIP-28",
      "PLCC"
    ],
    "datasheets": [
      {
        "url": "https://www.alldatasheet.com/view.jsp?Searchword=2764"
      },
      {
        "url": "https://www.datasheetarchive.com/2764-datasheet.html"
      },
      {
        "url": "https://archive.org/search?query=2764%20datasheet"
      }
    ],
    "replacements": [
      {
        "part": "27C64",
        "kind": "drop-in",
        "note": "CMOS version"
      },
      {
        "part": "28C64",
        "kind": "modern",
        "note": "EEPROM - in-circuit reprogrammable"
      },
      {
        "part": "27128",
        "kind": "functional",
        "note": "double density in the same socket (A13 jumper)"
      },
      {
        "part": "8051",
        "kind": "functional",
        "note": "functional equivalent, stated by Intel Memory Components Handbook (1984)",
        "attested": true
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
        "confidence": "high",
        "source": "ic_database: Intel Memory Components Handbook (1984); SEEQ Data Book (1990); OKI Memory Data Book (1990) and 2 more"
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
      },
      "citations": {
        "status": "unconfirmed",
        "confidence": "high",
        "source": "ic_database: Intel Memory Components Handbook (1984); SEEQ Data Book (1990); OKI Memory Data Book (1990) and 1 more"
      }
    },
    "pinout": [
      "VPP",
      "A12",
      "A7",
      "A6",
      "A5",
      "A4",
      "A3",
      "A2",
      "A1",
      "A0",
      "D0",
      "D1",
      "D2",
      "GND",
      "D3",
      "D4",
      "D5",
      "D6",
      "D7",
      "/CE",
      "A10",
      "/OE",
      "A11",
      "A9",
      "A8",
      "NC",
      "/PGM",
      "VCC"
    ],
    "specs": [
      {
        "label": "Supply voltage",
        "value": "5V"
      },
      {
        "label": "Programming voltage",
        "value": "≈12.5–21V (varies)"
      },
      {
        "label": "Speed",
        "value": "120–300ns"
      },
      {
        "label": "Era",
        "value": "early–mid 1980s"
      },
      {
        "label": "Packages",
        "value": "DIP-28, PLCC"
      }
    ],
    "howItWorks": "8K×8 EPROM, first of the 28-pin ladder: dedicated VPP and /PGM pins return, A12 joins the bus, and the pinout becomes the template every larger 27-series part extends - which is why 2764 sockets accept bigger parts with only a jumper or two.\n\nReading is standard EPROM protocol: address the cell, assert /CE (power/select) and /OE (drive the bus), data appears after the access time. Erasure floods the die with UV through the quartz window (20-30 minutes under a proper eraser) restoring all bits to 1; programming pulses selected bits to 0 with a raised VPP voltage - bits only go one way between erasures. Programming uses 50 ms pulses (or fast algorithms on later parts) at 21 V (12.5 V for 'A' parts - check the suffix before programming).\n\nTHE workhorse: C64 cartridges, arcade sets, printer firmware, BIOS chips. For modern replacement, the W27C512/W27E257 electrically-erasable parts and SST39SF flash (with adapter wiring for the top pins) cover most 27-series sockets; genuine NOS EPROMs remain plentiful for the common sizes.",
    "corpusKey": "2764",
    "citations": [
      {
        "id": "Memory_Products_Databook_Jun88",
        "title": "Memory Products Databook Jun88",
        "publisher": "SGS-THOMSON",
        "part": "M2764A"
      },
      {
        "id": "1984_Intel_Memory_Components_Handbook",
        "title": "Intel Memory Components Handbook",
        "publisher": "INTEL",
        "year": 1984,
        "part": "P2764"
      },
      {
        "id": "1984_Intel_Memory_Components_Handbook",
        "title": "Intel Memory Components Handbook",
        "publisher": "INTEL",
        "year": 1984,
        "part": "2764A"
      },
      {
        "id": "1990_OKI_Memory_Data_Book",
        "title": "OKI Memory Data Book",
        "publisher": "OKI",
        "year": 1990,
        "part": "MSM2764A"
      },
      {
        "id": "1990_SEEQ_Data_Book",
        "title": "SEEQ Data Book",
        "publisher": "SEEQ",
        "year": 1990,
        "part": "2764"
      }
    ]
  },
  {
    "slug": "27128",
    "id": "27128",
    "kind": "part",
    "category": "rom",
    "subcategory": "EPROM",
    "technology": "UV EPROM",
    "description": "Often used for larger firmware images; banked ROMs.",
    "partNumbers": [
      {
        "part": "27128",
        "manufacturer": "Generic"
      },
      {
        "part": "i27128",
        "manufacturer": "Intel"
      },
      {
        "part": "D27128",
        "manufacturer": "Intel"
      },
      {
        "part": "AM27128",
        "manufacturer": "AMD"
      },
      {
        "part": "AM27128",
        "manufacturer": "Spansion"
      },
      {
        "part": "MBM27128",
        "manufacturer": "Fujitsu"
      },
      {
        "part": "MBM27128",
        "manufacturer": "Spansion"
      },
      {
        "part": "HN27128",
        "manufacturer": "Hitachi"
      },
      {
        "part": "HN27128",
        "manufacturer": "Renesas"
      },
      {
        "part": "UPD27128",
        "manufacturer": "NEC"
      },
      {
        "part": "UPD27128",
        "manufacturer": "Renesas"
      },
      {
        "part": "M27128",
        "manufacturer": "SGS-Thomson"
      },
      {
        "part": "M27128",
        "manufacturer": "STMicroelectronics"
      },
      {
        "part": "TMS27128",
        "manufacturer": "Texas Instruments"
      },
      {
        "part": "NMC27128",
        "manufacturer": "National Semiconductor"
      },
      {
        "part": "NMC27128",
        "manufacturer": "Texas Instruments"
      },
      {
        "part": "AT27128",
        "manufacturer": "Atmel"
      },
      {
        "part": "AT27128",
        "manufacturer": "Microchip"
      },
      {
        "part": "W27128",
        "manufacturer": "Winbond"
      },
      {
        "part": "MX27128",
        "manufacturer": "Macronix"
      },
      {
        "part": "TMM27128",
        "manufacturer": "Toshiba"
      },
      {
        "part": "M5L27128",
        "manufacturer": "Mitsubishi"
      },
      {
        "part": "M5L27128",
        "manufacturer": "Renesas"
      }
    ],
    "era": "early/mid 1980s",
    "organization": "16K×8",
    "capacityBits": 131072,
    "pinCount": 28,
    "packages": [
      "DIP-28",
      "PLCC"
    ],
    "datasheets": [
      {
        "url": "https://www.alldatasheet.com/view.jsp?Searchword=27128"
      },
      {
        "url": "https://www.datasheetarchive.com/27128-datasheet.html"
      },
      {
        "url": "https://archive.org/search?query=27128%20datasheet"
      }
    ],
    "replacements": [
      {
        "part": "27C128",
        "kind": "drop-in",
        "note": "CMOS version"
      },
      {
        "part": "28C128",
        "kind": "modern",
        "note": "EEPROM equivalent"
      },
      {
        "part": "27256",
        "kind": "functional",
        "note": "next size up, same socket with A14 jumper"
      },
      {
        "part": "2764",
        "kind": "drop-in",
        "note": "pin compatible, stated by Intel Memory Components Handbook (1984)",
        "attested": true
      },
      {
        "part": "8051",
        "kind": "functional",
        "note": "functional equivalent, stated by Intel Memory Components Handbook (1984)",
        "attested": true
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
        "source": "ic_database: Intel Memory Components Handbook (1984)"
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
      },
      "citations": {
        "status": "unconfirmed",
        "confidence": "high",
        "source": "ic_database: Intel Memory Components Handbook (1984)"
      }
    },
    "pinout": [
      "VPP",
      "A12",
      "A7",
      "A6",
      "A5",
      "A4",
      "A3",
      "A2",
      "A1",
      "A0",
      "D0",
      "D1",
      "D2",
      "GND",
      "D3",
      "D4",
      "D5",
      "D6",
      "D7",
      "/CE",
      "A10",
      "/OE",
      "A11",
      "A9",
      "A8",
      "A13",
      "/PGM",
      "VCC"
    ],
    "specs": [
      {
        "label": "Supply voltage",
        "value": "5V"
      },
      {
        "label": "Programming voltage",
        "value": "≈12.5–21V"
      },
      {
        "label": "Speed",
        "value": "150–300ns"
      },
      {
        "label": "Era",
        "value": "early/mid 1980s"
      },
      {
        "label": "Packages",
        "value": "DIP-28, PLCC"
      }
    ],
    "howItWorks": "16K×8 EPROM extending the 2764 pinout with A13. Everything else - read protocol, programming style, package - follows the 28-pin family recipe.\n\nReading is standard EPROM protocol: address the cell, assert /CE (power/select) and /OE (drive the bus), data appears after the access time. Erasure floods the die with UV through the quartz window (20-30 minutes under a proper eraser) restoring all bits to 1; programming pulses selected bits to 0 with a raised VPP voltage - bits only go one way between erasures.\n\nCommon for mid-80s firmware and banked ROM schemes where 8K pages switched into a CPU window. For modern replacement, the W27C512/W27E257 electrically-erasable parts and SST39SF flash (with adapter wiring for the top pins) cover most 27-series sockets; genuine NOS EPROMs remain plentiful for the common sizes.",
    "corpusKey": "27128",
    "citations": [
      {
        "id": "1984_Intel_Memory_Components_Handbook",
        "title": "Intel Memory Components Handbook",
        "publisher": "INTEL",
        "year": 1984,
        "part": "27128"
      }
    ]
  },
  {
    "slug": "27256",
    "id": "27256",
    "kind": "part",
    "category": "rom",
    "subcategory": "EPROM",
    "technology": "UV EPROM",
    "description": "Extremely common late-80s ROM/firmware size.",
    "partNumbers": [
      {
        "part": "27256",
        "manufacturer": "Generic"
      },
      {
        "part": "i27256",
        "manufacturer": "Intel"
      },
      {
        "part": "D27256",
        "manufacturer": "Intel"
      },
      {
        "part": "AM27256",
        "manufacturer": "AMD"
      },
      {
        "part": "AM27256",
        "manufacturer": "Spansion"
      },
      {
        "part": "MBM27256",
        "manufacturer": "Fujitsu"
      },
      {
        "part": "MBM27256",
        "manufacturer": "Spansion"
      },
      {
        "part": "HN27256",
        "manufacturer": "Hitachi"
      },
      {
        "part": "HN27256",
        "manufacturer": "Renesas"
      },
      {
        "part": "UPD27256",
        "manufacturer": "NEC"
      },
      {
        "part": "UPD27256",
        "manufacturer": "Renesas"
      },
      {
        "part": "M27256",
        "manufacturer": "SGS-Thomson"
      },
      {
        "part": "M27256",
        "manufacturer": "STMicroelectronics"
      },
      {
        "part": "TMS27256",
        "manufacturer": "Texas Instruments"
      },
      {
        "part": "NMC27256",
        "manufacturer": "National Semiconductor"
      },
      {
        "part": "NMC27256",
        "manufacturer": "Texas Instruments"
      },
      {
        "part": "AT27256",
        "manufacturer": "Atmel"
      },
      {
        "part": "AT27256",
        "manufacturer": "Microchip"
      },
      {
        "part": "W27256",
        "manufacturer": "Winbond"
      },
      {
        "part": "MX27256",
        "manufacturer": "Macronix"
      },
      {
        "part": "TMM27256",
        "manufacturer": "Toshiba"
      },
      {
        "part": "M5L27256",
        "manufacturer": "Mitsubishi"
      },
      {
        "part": "M5L27256",
        "manufacturer": "Renesas"
      },
      {
        "part": "MSM27256",
        "manufacturer": "OKI",
        "attested": true
      }
    ],
    "era": "mid 1980s",
    "organization": "32K×8",
    "capacityBits": 262144,
    "pinCount": 28,
    "packages": [
      "DIP-28",
      "PLCC"
    ],
    "datasheets": [
      {
        "url": "https://www.alldatasheet.com/view.jsp?Searchword=27256"
      },
      {
        "url": "https://www.datasheetarchive.com/27256-datasheet.html"
      },
      {
        "url": "https://archive.org/search?query=27256%20datasheet"
      }
    ],
    "replacements": [
      {
        "part": "27C256",
        "kind": "drop-in",
        "note": "CMOS version - interchangeable in nearly all sockets"
      },
      {
        "part": "28C256",
        "kind": "modern",
        "note": "EEPROM - the favourite development substitute"
      },
      {
        "part": "W27C512",
        "kind": "modern",
        "note": "electrically erasable, double density (tie A15)"
      },
      {
        "part": "8051",
        "kind": "functional",
        "note": "functional equivalent, stated by Intel Memory Components Handbook (1984)",
        "attested": true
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
        "confidence": "high",
        "source": "ic_database: Intel Memory Components Handbook (1984); OKI Memory Data Book (1990); SGS-THOMSON Memory Products Databook Jun88 and 1 more"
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
      },
      "citations": {
        "status": "unconfirmed",
        "confidence": "high",
        "source": "ic_database: Intel Memory Components Handbook (1984); OKI Memory Data Book (1990); SGS-THOMSON Memory Products Databook Jun88"
      }
    },
    "pinout": [
      "VPP",
      "A12",
      "A7",
      "A6",
      "A5",
      "A4",
      "A3",
      "A2",
      "A1",
      "A0",
      "D0",
      "D1",
      "D2",
      "GND",
      "D3",
      "D4",
      "D5",
      "D6",
      "D7",
      "/CE",
      "A10",
      "/OE",
      "A11",
      "A9",
      "A8",
      "A13",
      "A14",
      "VCC"
    ],
    "specs": [
      {
        "label": "Supply voltage",
        "value": "5V"
      },
      {
        "label": "Programming voltage",
        "value": "≈12.5V (common)"
      },
      {
        "label": "Speed",
        "value": "100–200ns"
      },
      {
        "label": "Era",
        "value": "mid 1980s"
      },
      {
        "label": "Packages",
        "value": "DIP-28, PLCC"
      }
    ],
    "howItWorks": "32K×8 EPROM - the late-80s default firmware size, filling half a 64K address space. 28-pin family pinout with A14; VPP 12.5 V programming.\n\nReading is standard EPROM protocol: address the cell, assert /CE (power/select) and /OE (drive the bus), data appears after the access time. Erasure floods the die with UV through the quartz window (20-30 minutes under a proper eraser) restoring all bits to 1; programming pulses selected bits to 0 with a raised VPP voltage - bits only go one way between erasures.\n\nBIOS chips, arcade conversions, synth firmware - if a late-80s board has one EPROM, odds are it is a 27256. For modern replacement, the W27C512/W27E257 electrically-erasable parts and SST39SF flash (with adapter wiring for the top pins) cover most 27-series sockets; genuine NOS EPROMs remain plentiful for the common sizes.",
    "corpusKey": "27256",
    "citations": [
      {
        "id": "Memory_Products_Databook_Jun88",
        "title": "Memory Products Databook Jun88",
        "publisher": "SGS-THOMSON",
        "part": "M27256"
      },
      {
        "id": "1984_Intel_Memory_Components_Handbook",
        "title": "Intel Memory Components Handbook",
        "publisher": "INTEL",
        "year": 1984,
        "part": "27256"
      },
      {
        "id": "1990_OKI_Memory_Data_Book",
        "title": "OKI Memory Data Book",
        "publisher": "OKI",
        "year": 1990,
        "part": "MSM27256"
      }
    ]
  },
  {
    "slug": "27512",
    "id": "27512",
    "kind": "part",
    "category": "rom",
    "subcategory": "EPROM",
    "technology": "UV EPROM",
    "description": "Common for BIOS/option ROMs and big firmware images.",
    "partNumbers": [
      {
        "part": "27512",
        "manufacturer": "Generic"
      },
      {
        "part": "i27512",
        "manufacturer": "Intel"
      },
      {
        "part": "D27512",
        "manufacturer": "Intel"
      },
      {
        "part": "AM27512",
        "manufacturer": "AMD"
      },
      {
        "part": "AM27512",
        "manufacturer": "Spansion"
      },
      {
        "part": "MBM27512",
        "manufacturer": "Fujitsu"
      },
      {
        "part": "MBM27512",
        "manufacturer": "Spansion"
      },
      {
        "part": "HN27512",
        "manufacturer": "Hitachi"
      },
      {
        "part": "HN27512",
        "manufacturer": "Renesas"
      },
      {
        "part": "UPD27512",
        "manufacturer": "NEC"
      },
      {
        "part": "UPD27512",
        "manufacturer": "Renesas"
      },
      {
        "part": "M27512",
        "manufacturer": "SGS-Thomson"
      },
      {
        "part": "M27512",
        "manufacturer": "STMicroelectronics"
      },
      {
        "part": "TMS27512",
        "manufacturer": "Texas Instruments"
      },
      {
        "part": "NMC27512",
        "manufacturer": "National Semiconductor"
      },
      {
        "part": "NMC27512",
        "manufacturer": "Texas Instruments"
      },
      {
        "part": "AT27512",
        "manufacturer": "Atmel"
      },
      {
        "part": "AT27512",
        "manufacturer": "Microchip"
      },
      {
        "part": "W27512",
        "manufacturer": "Winbond"
      },
      {
        "part": "MX27512",
        "manufacturer": "Macronix"
      },
      {
        "part": "TMM27512",
        "manufacturer": "Toshiba"
      },
      {
        "part": "M5L27512",
        "manufacturer": "Mitsubishi"
      },
      {
        "part": "M5L27512",
        "manufacturer": "Renesas"
      },
      {
        "part": "MSM27512",
        "manufacturer": "OKI",
        "attested": true
      }
    ],
    "era": "mid/late 1980s",
    "organization": "64K×8",
    "capacityBits": 524288,
    "pinCount": 28,
    "packages": [
      "DIP-28",
      "PLCC"
    ],
    "datasheets": [
      {
        "url": "https://www.alldatasheet.com/view.jsp?Searchword=27512"
      },
      {
        "url": "https://www.datasheetarchive.com/27512-datasheet.html"
      },
      {
        "url": "https://archive.org/search?query=27512%20datasheet"
      }
    ],
    "replacements": [
      {
        "part": "27C512",
        "kind": "drop-in",
        "note": "CMOS version"
      },
      {
        "part": "W27C512",
        "kind": "modern",
        "note": "electrically erasable drop-in - the classic modern swap"
      },
      {
        "part": "28C512",
        "kind": "modern",
        "note": "EEPROM equivalent"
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
        "confidence": "high",
        "source": "ic_database: OKI Memory Data Book (1990); SGS-THOMSON Memory Products Databook Jun88; SGS-THOMSON Memory Products 2nd Ed (1992)"
      },
      "specs": {
        "status": "unconfirmed",
        "confidence": "high",
        "source": "ic_database: OKI Memory Data Book (1990); SGS-THOMSON Memory Products Databook Jun88"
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
        "source": "ic_database: OKI Memory Data Book (1990); SGS-THOMSON Memory Products Databook Jun88"
      }
    },
    "pinout": [
      "A15",
      "A12",
      "A7",
      "A6",
      "A5",
      "A4",
      "A3",
      "A2",
      "A1",
      "A0",
      "D0",
      "D1",
      "D2",
      "GND",
      "D3",
      "D4",
      "D5",
      "D6",
      "D7",
      "/CE",
      "A10",
      "/VPP",
      "A11",
      "A9",
      "A8",
      "A13",
      "A14",
      "VCC"
    ],
    "specs": [
      {
        "label": "Supply voltage",
        "value": "4.75–5.25 V"
      },
      {
        "label": "Programming voltage",
        "value": "≈12.5V"
      },
      {
        "label": "Speed",
        "value": "90–200ns"
      },
      {
        "label": "Era",
        "value": "mid/late 1980s"
      },
      {
        "label": "Packages",
        "value": "DIP-28, PLCC"
      }
    ],
    "howItWorks": "64K×8 EPROM completing the 28-pin ladder: A15 displaces /PGM (programming is gated through /OE/VPP like the 2732 trick, one generation up).\n\nReading is standard EPROM protocol: address the cell, assert /CE (power/select) and /OE (drive the bus), data appears after the access time. Erasure floods the die with UV through the quartz window (20-30 minutes under a proper eraser) restoring all bits to 1; programming pulses selected bits to 0 with a raised VPP voltage - bits only go one way between erasures.\n\nFull-address-space images for 8-bit machines, big option ROMs, multi-game arcade sets. For modern replacement, the W27C512/W27E257 electrically-erasable parts and SST39SF flash (with adapter wiring for the top pins) cover most 27-series sockets; genuine NOS EPROMs remain plentiful for the common sizes.",
    "corpusKey": "27512",
    "citations": [
      {
        "id": "Memory_Products_Databook_Jun88",
        "title": "Memory Products Databook Jun88",
        "publisher": "SGS-THOMSON",
        "part": "M27512"
      },
      {
        "id": "1990_OKI_Memory_Data_Book",
        "title": "OKI Memory Data Book",
        "publisher": "OKI",
        "year": 1990,
        "part": "MSM27512"
      }
    ]
  },
  {
    "slug": "27010",
    "id": "27010",
    "kind": "part",
    "category": "rom",
    "subcategory": "EPROM",
    "technology": "UV EPROM",
    "description": "Higher pin-count EPROM used in later 80s systems.",
    "partNumbers": [
      {
        "part": "27010",
        "manufacturer": "Generic"
      },
      {
        "part": "i27010",
        "manufacturer": "Intel"
      },
      {
        "part": "D27010",
        "manufacturer": "Intel"
      },
      {
        "part": "AM27010",
        "manufacturer": "AMD"
      },
      {
        "part": "AM27010",
        "manufacturer": "Spansion"
      },
      {
        "part": "MBM27010",
        "manufacturer": "Fujitsu"
      },
      {
        "part": "MBM27010",
        "manufacturer": "Spansion"
      },
      {
        "part": "HN27010",
        "manufacturer": "Hitachi"
      },
      {
        "part": "HN27010",
        "manufacturer": "Renesas"
      },
      {
        "part": "UPD27010",
        "manufacturer": "NEC"
      },
      {
        "part": "UPD27010",
        "manufacturer": "Renesas"
      },
      {
        "part": "M27010",
        "manufacturer": "SGS-Thomson"
      },
      {
        "part": "M27010",
        "manufacturer": "STMicroelectronics"
      },
      {
        "part": "TMS27010",
        "manufacturer": "Texas Instruments"
      },
      {
        "part": "NMC27010",
        "manufacturer": "National Semiconductor"
      },
      {
        "part": "NMC27010",
        "manufacturer": "Texas Instruments"
      },
      {
        "part": "AT27010",
        "manufacturer": "Atmel"
      },
      {
        "part": "AT27010",
        "manufacturer": "Microchip"
      },
      {
        "part": "W27010",
        "manufacturer": "Winbond"
      },
      {
        "part": "MX27010",
        "manufacturer": "Macronix"
      },
      {
        "part": "TMM27010",
        "manufacturer": "Toshiba"
      },
      {
        "part": "M5L27010",
        "manufacturer": "Mitsubishi"
      },
      {
        "part": "M5L27010",
        "manufacturer": "Renesas"
      },
      {
        "part": "27C010",
        "manufacturer": "Generic"
      },
      {
        "part": "i27C010",
        "manufacturer": "Intel"
      },
      {
        "part": "AM27C010",
        "manufacturer": "AMD"
      },
      {
        "part": "AM27C010",
        "manufacturer": "Spansion"
      },
      {
        "part": "MBM27C010",
        "manufacturer": "Fujitsu"
      },
      {
        "part": "MBM27C010",
        "manufacturer": "Spansion"
      },
      {
        "part": "HN27C010",
        "manufacturer": "Hitachi"
      },
      {
        "part": "HN27C010",
        "manufacturer": "Renesas"
      },
      {
        "part": "UPD27C010",
        "manufacturer": "NEC"
      },
      {
        "part": "UPD27C010",
        "manufacturer": "Renesas"
      },
      {
        "part": "M27C010",
        "manufacturer": "SGS-Thomson"
      },
      {
        "part": "M27C010",
        "manufacturer": "STMicroelectronics"
      },
      {
        "part": "TMS27C010",
        "manufacturer": "Texas Instruments"
      },
      {
        "part": "NMC27C010",
        "manufacturer": "National Semiconductor"
      },
      {
        "part": "NMC27C010",
        "manufacturer": "Texas Instruments"
      },
      {
        "part": "AT27C010",
        "manufacturer": "Atmel"
      },
      {
        "part": "AT27C010",
        "manufacturer": "Microchip"
      },
      {
        "part": "W27C010",
        "manufacturer": "Winbond"
      },
      {
        "part": "SST27C010",
        "manufacturer": "SST"
      },
      {
        "part": "SST27C010",
        "manufacturer": "Microchip"
      },
      {
        "part": "MX27C010",
        "manufacturer": "Macronix"
      },
      {
        "part": "TC27C010",
        "manufacturer": "Toshiba"
      },
      {
        "part": "M5L27C010",
        "manufacturer": "Mitsubishi"
      },
      {
        "part": "M5L27C010",
        "manufacturer": "Renesas"
      }
    ],
    "era": "late 1980s",
    "organization": "128K×8",
    "capacityBits": 1048576,
    "pinCount": 32,
    "packages": [
      "DIP-32",
      "PLCC"
    ],
    "datasheets": [
      {
        "url": "https://www.alldatasheet.com/view.jsp?Searchword=27010"
      },
      {
        "url": "https://www.datasheetarchive.com/27010-datasheet.html"
      },
      {
        "url": "https://archive.org/search?query=27010%20datasheet"
      }
    ],
    "replacements": [
      {
        "part": "27C010",
        "kind": "drop-in",
        "note": "the common CMOS marking of the same part"
      },
      {
        "part": "29F010 / SST39SF010",
        "kind": "modern",
        "note": "flash with adapter-level wiring differences - check /WE handling"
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
        "source": "ic_database: NATIONAL SEMICONDUCTOR Memory Databook (1990)"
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
      },
      "citations": {
        "status": "unconfirmed",
        "confidence": "high",
        "source": "ic_database: NATIONAL SEMICONDUCTOR Memory Databook (1990)"
      }
    },
    "pinout": [
      "VPP",
      "A16",
      "A15",
      "A12",
      "A7",
      "A6",
      "A5",
      "A4",
      "A3",
      "A2",
      "A1",
      "A0",
      "D0",
      "D1",
      "D2",
      "GND",
      "D3",
      "D4",
      "D5",
      "D6",
      "D7",
      "/CE",
      "A10",
      "/OE",
      "A11",
      "A9",
      "A8",
      "A13",
      "A14",
      "NC",
      "/PGM",
      "VCC"
    ],
    "specs": [
      {
        "label": "Supply voltage",
        "value": "5V"
      },
      {
        "label": "Programming voltage",
        "value": "≈12.5V"
      },
      {
        "label": "Speed",
        "value": "90–200ns"
      },
      {
        "label": "Era",
        "value": "late 1980s"
      },
      {
        "label": "Packages",
        "value": "DIP-32, PLCC"
      }
    ],
    "howItWorks": "1 Mbit (128K×8) EPROM moving to 32 pins: the 28-pin family's signals plus A16, VPP and /PGM regain dedicated pins.\n\nReading is standard EPROM protocol: address the cell, assert /CE (power/select) and /OE (drive the bus), data appears after the access time. Erasure floods the die with UV through the quartz window (20-30 minutes under a proper eraser) restoring all bits to 1; programming pulses selected bits to 0 with a raised VPP voltage - bits only go one way between erasures.\n\n386-era BIOS chips, laser-printer firmware, later arcade platforms. The 32-pin pinout previews the 27C020/040/080 ladder. For modern replacement, the W27C512/W27E257 electrically-erasable parts and SST39SF flash (with adapter wiring for the top pins) cover most 27-series sockets; genuine NOS EPROMs remain plentiful for the common sizes.",
    "corpusKey": "NMC27C010",
    "citations": [
      {
        "id": "1990_Memory_Databook",
        "title": "Memory Databook",
        "publisher": "NATIONAL SEMICONDUCTOR",
        "year": 1990,
        "part": "NMC27C010"
      }
    ]
  },
  {
    "slug": "27c64",
    "id": "27C64",
    "kind": "part",
    "category": "rom",
    "subcategory": "EPROM",
    "technology": "UV EPROM (CMOS)",
    "description": "'C' typically indicates CMOS/low power.",
    "partNumbers": [
      {
        "part": "27C64",
        "manufacturer": "Generic"
      },
      {
        "part": "i27C64",
        "manufacturer": "Intel"
      },
      {
        "part": "AM27C64",
        "manufacturer": "AMD"
      },
      {
        "part": "AM27C64",
        "manufacturer": "Spansion"
      },
      {
        "part": "MBM27C64",
        "manufacturer": "Fujitsu"
      },
      {
        "part": "MBM27C64",
        "manufacturer": "Spansion"
      },
      {
        "part": "HN27C64",
        "manufacturer": "Hitachi"
      },
      {
        "part": "HN27C64",
        "manufacturer": "Renesas"
      },
      {
        "part": "UPD27C64",
        "manufacturer": "NEC"
      },
      {
        "part": "UPD27C64",
        "manufacturer": "Renesas"
      },
      {
        "part": "M27C64",
        "manufacturer": "SGS-Thomson"
      },
      {
        "part": "M27C64",
        "manufacturer": "STMicroelectronics"
      },
      {
        "part": "TMS27C64",
        "manufacturer": "Texas Instruments"
      },
      {
        "part": "NMC27C64",
        "manufacturer": "National Semiconductor"
      },
      {
        "part": "NMC27C64",
        "manufacturer": "Texas Instruments"
      },
      {
        "part": "AT27C64",
        "manufacturer": "Atmel"
      },
      {
        "part": "AT27C64",
        "manufacturer": "Microchip"
      },
      {
        "part": "W27C64",
        "manufacturer": "Winbond"
      },
      {
        "part": "SST27C64",
        "manufacturer": "SST"
      },
      {
        "part": "SST27C64",
        "manufacturer": "Microchip"
      },
      {
        "part": "MX27C64",
        "manufacturer": "Macronix"
      },
      {
        "part": "TC27C64",
        "manufacturer": "Toshiba"
      },
      {
        "part": "M5L27C64",
        "manufacturer": "Mitsubishi"
      },
      {
        "part": "M5L27C64",
        "manufacturer": "Renesas"
      }
    ],
    "era": "mid/late 1980s",
    "organization": "8K×8",
    "capacityBits": 65536,
    "pinCount": 28,
    "packages": [
      "DIP-28",
      "PLCC"
    ],
    "datasheets": [
      {
        "url": "https://www.alldatasheet.com/view.jsp?Searchword=27C64"
      },
      {
        "url": "https://www.datasheetarchive.com/27C64-datasheet.html"
      }
    ],
    "replacements": [
      {
        "part": "2764",
        "kind": "drop-in",
        "note": "NMOS original (higher power)"
      },
      {
        "part": "28C64",
        "kind": "modern",
        "note": "EEPROM equivalent"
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
        "source": "ic_database: NATIONAL SEMICONDUCTOR Memory Databook (1990)"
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
      },
      "citations": {
        "status": "unconfirmed",
        "confidence": "high",
        "source": "ic_database: NATIONAL SEMICONDUCTOR Memory Databook (1990)"
      }
    },
    "pinout": [
      "VPP",
      "A12",
      "A7",
      "A6",
      "A5",
      "A4",
      "A3",
      "A2",
      "A1",
      "A0",
      "D0",
      "D1",
      "D2",
      "GND",
      "D3",
      "D4",
      "D5",
      "D6",
      "D7",
      "/CE",
      "A10",
      "/OE",
      "A11",
      "A9",
      "A8",
      "NC",
      "/PGM",
      "VCC"
    ],
    "specs": [
      {
        "label": "Supply voltage",
        "value": "5V"
      },
      {
        "label": "Programming voltage",
        "value": "≈12.5V"
      },
      {
        "label": "Speed",
        "value": "90–200ns"
      },
      {
        "label": "Era",
        "value": "mid/late 1980s"
      },
      {
        "label": "Packages",
        "value": "DIP-28, PLCC"
      }
    ],
    "howItWorks": "CMOS 8K×8 EPROM: the 2764's function at a fraction of the power (micro-amp standby), usually faster bins, same 28-pin pinout and programming style (12.5 V VPP).\n\nReading is standard EPROM protocol: address the cell, assert /CE (power/select) and /OE (drive the bus), data appears after the access time. Erasure floods the die with UV through the quartz window (20-30 minutes under a proper eraser) restoring all bits to 1; programming pulses selected bits to 0 with a raised VPP voltage - bits only go one way between erasures. In restorations 27C64 and 2764 interchange freely for reads; programmers treat them as distinct parts for voltage selection.",
    "corpusKey": "NMC27C64",
    "citations": [
      {
        "id": "1990_Memory_Databook",
        "title": "Memory Databook",
        "publisher": "NATIONAL SEMICONDUCTOR",
        "year": 1990,
        "part": "NMC27C64"
      }
    ]
  },
  {
    "slug": "27c128",
    "id": "27C128",
    "kind": "part",
    "category": "rom",
    "subcategory": "EPROM",
    "technology": "UV EPROM (CMOS)",
    "description": "CMOS variant of 27128 class.",
    "partNumbers": [
      {
        "part": "27C128",
        "manufacturer": "Generic"
      },
      {
        "part": "i27C128",
        "manufacturer": "Intel"
      },
      {
        "part": "AM27C128",
        "manufacturer": "AMD"
      },
      {
        "part": "AM27C128",
        "manufacturer": "Spansion"
      },
      {
        "part": "MBM27C128",
        "manufacturer": "Fujitsu"
      },
      {
        "part": "MBM27C128",
        "manufacturer": "Spansion"
      },
      {
        "part": "HN27C128",
        "manufacturer": "Hitachi"
      },
      {
        "part": "HN27C128",
        "manufacturer": "Renesas"
      },
      {
        "part": "UPD27C128",
        "manufacturer": "NEC"
      },
      {
        "part": "UPD27C128",
        "manufacturer": "Renesas"
      },
      {
        "part": "M27C128",
        "manufacturer": "SGS-Thomson"
      },
      {
        "part": "M27C128",
        "manufacturer": "STMicroelectronics"
      },
      {
        "part": "TMS27C128",
        "manufacturer": "Texas Instruments"
      },
      {
        "part": "NMC27C128",
        "manufacturer": "National Semiconductor"
      },
      {
        "part": "NMC27C128",
        "manufacturer": "Texas Instruments"
      },
      {
        "part": "AT27C128",
        "manufacturer": "Atmel"
      },
      {
        "part": "AT27C128",
        "manufacturer": "Microchip"
      },
      {
        "part": "W27C128",
        "manufacturer": "Winbond"
      },
      {
        "part": "SST27C128",
        "manufacturer": "SST"
      },
      {
        "part": "SST27C128",
        "manufacturer": "Microchip"
      },
      {
        "part": "MX27C128",
        "manufacturer": "Macronix"
      },
      {
        "part": "TC27C128",
        "manufacturer": "Toshiba"
      },
      {
        "part": "M5L27C128",
        "manufacturer": "Mitsubishi"
      },
      {
        "part": "M5L27C128",
        "manufacturer": "Renesas"
      }
    ],
    "era": "late 1980s",
    "organization": "16K×8",
    "capacityBits": 131072,
    "pinCount": 28,
    "packages": [
      "DIP-28",
      "PLCC"
    ],
    "datasheets": [
      {
        "url": "https://www.alldatasheet.com/view.jsp?Searchword=27C128"
      },
      {
        "url": "https://www.datasheetarchive.com/27C128-datasheet.html"
      }
    ],
    "replacements": [
      {
        "part": "27128",
        "kind": "drop-in",
        "note": "NMOS original"
      },
      {
        "part": "28C128",
        "kind": "modern",
        "note": "EEPROM equivalent"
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
      "VPP",
      "A12",
      "A7",
      "A6",
      "A5",
      "A4",
      "A3",
      "A2",
      "A1",
      "A0",
      "D0",
      "D1",
      "D2",
      "GND",
      "D3",
      "D4",
      "D5",
      "D6",
      "D7",
      "/CE",
      "A10",
      "/OE",
      "A11",
      "A9",
      "A8",
      "A13",
      "/PGM",
      "VCC"
    ],
    "specs": [
      {
        "label": "Supply voltage",
        "value": "5V"
      },
      {
        "label": "Programming voltage",
        "value": "≈12.5V"
      },
      {
        "label": "Speed",
        "value": "90–200ns"
      },
      {
        "label": "Era",
        "value": "late 1980s"
      },
      {
        "label": "Packages",
        "value": "DIP-28, PLCC"
      }
    ],
    "howItWorks": "CMOS 16K×8 EPROM - the 27128 in low-power CMOS, same pinout and behaviour.\n\nReading is standard EPROM protocol: address the cell, assert /CE (power/select) and /OE (drive the bus), data appears after the access time. Erasure floods the die with UV through the quartz window (20-30 minutes under a proper eraser) restoring all bits to 1; programming pulses selected bits to 0 with a raised VPP voltage - bits only go one way between erasures."
  },
  {
    "slug": "27c256",
    "id": "27C256",
    "kind": "part",
    "category": "rom",
    "subcategory": "EPROM",
    "technology": "UV EPROM (CMOS)",
    "description": "Common in later 80s boards (often with speed suffix).",
    "partNumbers": [
      {
        "part": "27C256",
        "manufacturer": "Generic"
      },
      {
        "part": "i27C256",
        "manufacturer": "Intel"
      },
      {
        "part": "AM27C256",
        "manufacturer": "AMD"
      },
      {
        "part": "AM27C256",
        "manufacturer": "Spansion"
      },
      {
        "part": "MBM27C256",
        "manufacturer": "Fujitsu"
      },
      {
        "part": "MBM27C256",
        "manufacturer": "Spansion"
      },
      {
        "part": "HN27C256",
        "manufacturer": "Hitachi"
      },
      {
        "part": "HN27C256",
        "manufacturer": "Renesas"
      },
      {
        "part": "UPD27C256",
        "manufacturer": "NEC"
      },
      {
        "part": "UPD27C256",
        "manufacturer": "Renesas"
      },
      {
        "part": "M27C256",
        "manufacturer": "SGS-Thomson"
      },
      {
        "part": "M27C256",
        "manufacturer": "STMicroelectronics"
      },
      {
        "part": "TMS27C256",
        "manufacturer": "Texas Instruments"
      },
      {
        "part": "NMC27C256",
        "manufacturer": "National Semiconductor"
      },
      {
        "part": "NMC27C256",
        "manufacturer": "Texas Instruments"
      },
      {
        "part": "AT27C256",
        "manufacturer": "Atmel"
      },
      {
        "part": "AT27C256",
        "manufacturer": "Microchip"
      },
      {
        "part": "W27C256",
        "manufacturer": "Winbond"
      },
      {
        "part": "SST27C256",
        "manufacturer": "SST"
      },
      {
        "part": "SST27C256",
        "manufacturer": "Microchip"
      },
      {
        "part": "MX27C256",
        "manufacturer": "Macronix"
      },
      {
        "part": "TC27C256",
        "manufacturer": "Toshiba"
      },
      {
        "part": "M5L27C256",
        "manufacturer": "Mitsubishi"
      },
      {
        "part": "M5L27C256",
        "manufacturer": "Renesas"
      }
    ],
    "era": "late 1980s",
    "organization": "32K×8",
    "capacityBits": 262144,
    "pinCount": 28,
    "packages": [
      "DIP-28",
      "PLCC"
    ],
    "datasheets": [
      {
        "url": "https://www.alldatasheet.com/view.jsp?Searchword=27C256"
      },
      {
        "url": "https://www.datasheetarchive.com/27C256-datasheet.html"
      }
    ],
    "replacements": [
      {
        "part": "27256",
        "kind": "drop-in",
        "note": "NMOS original"
      },
      {
        "part": "28C256",
        "kind": "modern",
        "note": "EEPROM - reflash without UV"
      },
      {
        "part": "W27C512",
        "kind": "modern",
        "note": "electrically erasable, tie A15 high or double the image"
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
        "confidence": "high",
        "source": "ic_database: SEEQ Data Book (1990); NATIONAL SEMICONDUCTOR Memory Databook (1990); Macronix Memory Data Book (1993)"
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
      },
      "citations": {
        "status": "unconfirmed",
        "confidence": "high",
        "source": "ic_database: SEEQ Data Book (1990); NATIONAL SEMICONDUCTOR Memory Databook (1990); Macronix Memory Data Book (1993)"
      }
    },
    "pinout": [
      "VPP",
      "A12",
      "A7",
      "A6",
      "A5",
      "A4",
      "A3",
      "A2",
      "A1",
      "A0",
      "D0",
      "D1",
      "D2",
      "GND",
      "D3",
      "D4",
      "D5",
      "D6",
      "D7",
      "/CE",
      "A10",
      "/OE",
      "A11",
      "A9",
      "A8",
      "A13",
      "A14",
      "VCC"
    ],
    "specs": [
      {
        "label": "Supply voltage",
        "value": "5V"
      },
      {
        "label": "Programming voltage",
        "value": "≈12.5V"
      },
      {
        "label": "Speed",
        "value": "70–150ns"
      },
      {
        "label": "Era",
        "value": "late 1980s"
      },
      {
        "label": "Packages",
        "value": "DIP-28, PLCC"
      }
    ],
    "howItWorks": "CMOS 32K×8 EPROM - the definitive late-80s firmware chip: 27256 pinout, CMOS power, speed grades to 90 ns.\n\nReading is standard EPROM protocol: address the cell, assert /CE (power/select) and /OE (drive the bus), data appears after the access time. Erasure floods the die with UV through the quartz window (20-30 minutes under a proper eraser) restoring all bits to 1; programming pulses selected bits to 0 with a raised VPP voltage - bits only go one way between erasures. The part modern programmers and NOS stock support best in the whole family.",
    "corpusKey": "27C256",
    "citations": [
      {
        "id": "1990_Memory_Databook",
        "title": "Memory Databook",
        "publisher": "NATIONAL SEMICONDUCTOR",
        "year": 1990,
        "part": "NMC27C256"
      },
      {
        "id": "1990_SEEQ_Data_Book",
        "title": "SEEQ Data Book",
        "publisher": "SEEQ",
        "year": 1990,
        "part": "27C256"
      },
      {
        "id": "1993_Macronix_Memory_Data_Book",
        "title": "Macronix Memory Data Book",
        "publisher": "MACRONIX",
        "year": 1993,
        "part": "MX27C256"
      }
    ]
  },
  {
    "slug": "27c512",
    "id": "27C512",
    "kind": "part",
    "category": "rom",
    "subcategory": "EPROM",
    "technology": "UV EPROM (CMOS)",
    "description": "Common for late-80s BIOS/firmware.",
    "partNumbers": [
      {
        "part": "27C512",
        "manufacturer": "Generic"
      },
      {
        "part": "i27C512",
        "manufacturer": "Intel"
      },
      {
        "part": "AM27C512",
        "manufacturer": "AMD"
      },
      {
        "part": "AM27C512",
        "manufacturer": "Spansion"
      },
      {
        "part": "MBM27C512",
        "manufacturer": "Fujitsu"
      },
      {
        "part": "MBM27C512",
        "manufacturer": "Spansion"
      },
      {
        "part": "HN27C512",
        "manufacturer": "Hitachi"
      },
      {
        "part": "HN27C512",
        "manufacturer": "Renesas"
      },
      {
        "part": "UPD27C512",
        "manufacturer": "NEC"
      },
      {
        "part": "UPD27C512",
        "manufacturer": "Renesas"
      },
      {
        "part": "M27C512",
        "manufacturer": "SGS-Thomson"
      },
      {
        "part": "M27C512",
        "manufacturer": "STMicroelectronics"
      },
      {
        "part": "TMS27C512",
        "manufacturer": "Texas Instruments"
      },
      {
        "part": "NMC27C512",
        "manufacturer": "National Semiconductor"
      },
      {
        "part": "NMC27C512",
        "manufacturer": "Texas Instruments"
      },
      {
        "part": "AT27C512",
        "manufacturer": "Atmel"
      },
      {
        "part": "AT27C512",
        "manufacturer": "Microchip"
      },
      {
        "part": "W27C512",
        "manufacturer": "Winbond"
      },
      {
        "part": "SST27C512",
        "manufacturer": "SST"
      },
      {
        "part": "SST27C512",
        "manufacturer": "Microchip"
      },
      {
        "part": "MX27C512",
        "manufacturer": "Macronix"
      },
      {
        "part": "TC27C512",
        "manufacturer": "Toshiba"
      },
      {
        "part": "M5L27C512",
        "manufacturer": "Mitsubishi"
      },
      {
        "part": "M5L27C512",
        "manufacturer": "Renesas"
      }
    ],
    "era": "late 1980s",
    "organization": "64K×8",
    "capacityBits": 524288,
    "pinCount": 28,
    "packages": [
      "DIP-28",
      "PLCC"
    ],
    "datasheets": [
      {
        "url": "https://www.alldatasheet.com/view.jsp?Searchword=27C512"
      },
      {
        "url": "https://www.datasheetarchive.com/27C512-datasheet.html"
      }
    ],
    "replacements": [
      {
        "part": "W27C512",
        "kind": "drop-in",
        "note": "electrically erasable modern equivalent"
      },
      {
        "part": "27512",
        "kind": "drop-in",
        "note": "NMOS original"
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
        "confidence": "high",
        "source": "ic_database: SGS-THOMSON Memory Products 2nd Ed (1992); Macronix Memory Data Book (1993)"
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
      },
      "citations": {
        "status": "unconfirmed",
        "confidence": "high",
        "source": "ic_database: SGS-THOMSON Memory Products 2nd Ed (1992); Macronix Memory Data Book (1993)"
      }
    },
    "pinout": [
      "A15",
      "A12",
      "A7",
      "A6",
      "A5",
      "A4",
      "A3",
      "A2",
      "A1",
      "A0",
      "D0",
      "D1",
      "D2",
      "GND",
      "D3",
      "D4",
      "D5",
      "D6",
      "D7",
      "/CE",
      "A10",
      "/VPP",
      "A11",
      "A9",
      "A8",
      "A13",
      "A14",
      "VCC"
    ],
    "specs": [
      {
        "label": "Supply voltage",
        "value": "5V"
      },
      {
        "label": "Programming voltage",
        "value": "≈12.5V"
      },
      {
        "label": "Speed",
        "value": "70–150ns"
      },
      {
        "label": "Era",
        "value": "late 1980s"
      },
      {
        "label": "Packages",
        "value": "DIP-28, PLCC"
      }
    ],
    "howItWorks": "CMOS 64K×8 EPROM: the 27512's function in CMOS, the biggest of the 28-pin ladder.\n\nReading is standard EPROM protocol: address the cell, assert /CE (power/select) and /OE (drive the bus), data appears after the access time. Erasure floods the die with UV through the quartz window (20-30 minutes under a proper eraser) restoring all bits to 1; programming pulses selected bits to 0 with a raised VPP voltage - bits only go one way between erasures. The Winbond W27C512 (electrically erasable, no window) is its de-facto modern incarnation and programs in seconds.",
    "corpusKey": "M27C512",
    "citations": [
      {
        "id": "1992_SGS-THOMSON_Memory_Products_2nd_Ed",
        "title": "SGS-THOMSON Memory Products 2nd Ed",
        "publisher": "SGS-THOMSON",
        "year": 1992,
        "part": "M27C512"
      },
      {
        "id": "1993_Macronix_Memory_Data_Book",
        "title": "Macronix Memory Data Book",
        "publisher": "MACRONIX",
        "year": 1993,
        "part": "MX27C512"
      }
    ]
  },
  {
    "slug": "27c020",
    "id": "27C020",
    "kind": "part",
    "category": "rom",
    "subcategory": "EPROM",
    "technology": "UV EPROM (CMOS)",
    "description": "2Mbit EPROM for larger firmware images.",
    "partNumbers": [
      {
        "part": "27C020",
        "manufacturer": "Generic"
      },
      {
        "part": "i27C020",
        "manufacturer": "Intel"
      },
      {
        "part": "AM27C020",
        "manufacturer": "AMD"
      },
      {
        "part": "AM27C020",
        "manufacturer": "Spansion"
      },
      {
        "part": "MBM27C020",
        "manufacturer": "Fujitsu"
      },
      {
        "part": "MBM27C020",
        "manufacturer": "Spansion"
      },
      {
        "part": "HN27C020",
        "manufacturer": "Hitachi"
      },
      {
        "part": "HN27C020",
        "manufacturer": "Renesas"
      },
      {
        "part": "UPD27C020",
        "manufacturer": "NEC"
      },
      {
        "part": "UPD27C020",
        "manufacturer": "Renesas"
      },
      {
        "part": "M27C020",
        "manufacturer": "SGS-Thomson"
      },
      {
        "part": "M27C020",
        "manufacturer": "STMicroelectronics"
      },
      {
        "part": "TMS27C020",
        "manufacturer": "Texas Instruments"
      },
      {
        "part": "NMC27C020",
        "manufacturer": "National Semiconductor"
      },
      {
        "part": "NMC27C020",
        "manufacturer": "Texas Instruments"
      },
      {
        "part": "AT27C020",
        "manufacturer": "Atmel"
      },
      {
        "part": "AT27C020",
        "manufacturer": "Microchip"
      },
      {
        "part": "W27C020",
        "manufacturer": "Winbond"
      },
      {
        "part": "SST27C020",
        "manufacturer": "SST"
      },
      {
        "part": "SST27C020",
        "manufacturer": "Microchip"
      },
      {
        "part": "MX27C020",
        "manufacturer": "Macronix"
      },
      {
        "part": "TC27C020",
        "manufacturer": "Toshiba"
      },
      {
        "part": "M5L27C020",
        "manufacturer": "Mitsubishi"
      },
      {
        "part": "M5L27C020",
        "manufacturer": "Renesas"
      }
    ],
    "era": "late 1980s",
    "organization": "256K×8",
    "capacityBits": 2097152,
    "pinCount": 32,
    "packages": [
      "DIP-32",
      "PLCC"
    ],
    "datasheets": [
      {
        "url": "https://www.alldatasheet.com/view.jsp?Searchword=27C020"
      },
      {
        "url": "https://www.datasheetarchive.com/27C020-datasheet.html"
      },
      {
        "url": "https://archive.org/search?query=27C020%20datasheet"
      }
    ],
    "replacements": [
      {
        "part": "SST39SF020",
        "kind": "modern",
        "note": "flash equivalent; /WE pin differences need attention"
      },
      {
        "part": "27C010",
        "kind": "functional",
        "note": "half density, same family"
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
      "VPP",
      "A16",
      "A15",
      "A12",
      "A7",
      "A6",
      "A5",
      "A4",
      "A3",
      "A2",
      "A1",
      "A0",
      "D0",
      "D1",
      "D2",
      "GND",
      "D3",
      "D4",
      "D5",
      "D6",
      "D7",
      "/CE",
      "A10",
      "/OE",
      "A11",
      "A9",
      "A8",
      "A13",
      "A14",
      "A17",
      "/PGM",
      "VCC"
    ],
    "specs": [
      {
        "label": "Supply voltage",
        "value": "5V"
      },
      {
        "label": "Programming voltage",
        "value": "≈12.5V"
      },
      {
        "label": "Speed",
        "value": "70–150ns"
      },
      {
        "label": "Era",
        "value": "late 1980s"
      },
      {
        "label": "Packages",
        "value": "DIP-32, PLCC"
      }
    ],
    "howItWorks": "2 Mbit (256K×8) CMOS EPROM in the 32-pin ladder (adds A17 over the '010).\n\nReading is standard EPROM protocol: address the cell, assert /CE (power/select) and /OE (drive the bus), data appears after the access time. Erasure floods the die with UV through the quartz window (20-30 minutes under a proper eraser) restoring all bits to 1; programming pulses selected bits to 0 with a raised VPP voltage - bits only go one way between erasures. Late-era BIOS and embedded firmware; flash parts replaced the family shortly after."
  },
  {
    "slug": "27c040",
    "id": "27C040",
    "kind": "part",
    "category": "rom",
    "subcategory": "EPROM",
    "technology": "UV EPROM (CMOS)",
    "description": "4Mbit EPROM for BIOS and large firmware.",
    "partNumbers": [
      {
        "part": "27C040",
        "manufacturer": "Generic"
      },
      {
        "part": "i27C040",
        "manufacturer": "Intel"
      },
      {
        "part": "AM27C040",
        "manufacturer": "AMD"
      },
      {
        "part": "AM27C040",
        "manufacturer": "Spansion"
      },
      {
        "part": "MBM27C040",
        "manufacturer": "Fujitsu"
      },
      {
        "part": "MBM27C040",
        "manufacturer": "Spansion"
      },
      {
        "part": "HN27C040",
        "manufacturer": "Hitachi"
      },
      {
        "part": "HN27C040",
        "manufacturer": "Renesas"
      },
      {
        "part": "UPD27C040",
        "manufacturer": "NEC"
      },
      {
        "part": "UPD27C040",
        "manufacturer": "Renesas"
      },
      {
        "part": "M27C040",
        "manufacturer": "SGS-Thomson"
      },
      {
        "part": "M27C040",
        "manufacturer": "STMicroelectronics"
      },
      {
        "part": "TMS27C040",
        "manufacturer": "Texas Instruments"
      },
      {
        "part": "NMC27C040",
        "manufacturer": "National Semiconductor"
      },
      {
        "part": "NMC27C040",
        "manufacturer": "Texas Instruments"
      },
      {
        "part": "AT27C040",
        "manufacturer": "Atmel"
      },
      {
        "part": "AT27C040",
        "manufacturer": "Microchip"
      },
      {
        "part": "W27C040",
        "manufacturer": "Winbond"
      },
      {
        "part": "SST27C040",
        "manufacturer": "SST"
      },
      {
        "part": "SST27C040",
        "manufacturer": "Microchip"
      },
      {
        "part": "MX27C040",
        "manufacturer": "Macronix"
      },
      {
        "part": "TC27C040",
        "manufacturer": "Toshiba"
      },
      {
        "part": "M5L27C040",
        "manufacturer": "Mitsubishi"
      },
      {
        "part": "M5L27C040",
        "manufacturer": "Renesas"
      }
    ],
    "era": "late 1980s–early 1990s",
    "organization": "512K×8",
    "capacityBits": 4194304,
    "pinCount": 32,
    "packages": [
      "DIP-32",
      "PLCC"
    ],
    "datasheets": [
      {
        "url": "https://www.alldatasheet.com/view.jsp?Searchword=27C040"
      },
      {
        "url": "https://www.datasheetarchive.com/27C040-datasheet.html"
      },
      {
        "url": "https://archive.org/search?query=27C040%20datasheet"
      }
    ],
    "replacements": [
      {
        "part": "SST39SF040",
        "kind": "modern",
        "note": "the standard flash substitute"
      },
      {
        "part": "29F040",
        "kind": "modern",
        "note": "flash alternative"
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
      "VPP",
      "A16",
      "A15",
      "A12",
      "A7",
      "A6",
      "A5",
      "A4",
      "A3",
      "A2",
      "A1",
      "A0",
      "D0",
      "D1",
      "D2",
      "GND",
      "D3",
      "D4",
      "D5",
      "D6",
      "D7",
      "/CE",
      "A10",
      "/OE",
      "A11",
      "A9",
      "A8",
      "A13",
      "A14",
      "A17",
      "A18",
      "VCC"
    ],
    "specs": [
      {
        "label": "Supply voltage",
        "value": "5V"
      },
      {
        "label": "Programming voltage",
        "value": "≈12.5V"
      },
      {
        "label": "Speed",
        "value": "70–150ns"
      },
      {
        "label": "Era",
        "value": "late 1980s–early 1990s"
      },
      {
        "label": "Packages",
        "value": "DIP-32, PLCC"
      }
    ],
    "howItWorks": "4 Mbit (512K×8) CMOS EPROM (A18 joins the 32-pin ladder).\n\nReading is standard EPROM protocol: address the cell, assert /CE (power/select) and /OE (drive the bus), data appears after the access time. Erasure floods the die with UV through the quartz window (20-30 minutes under a proper eraser) restoring all bits to 1; programming pulses selected bits to 0 with a raised VPP voltage - bits only go one way between erasures. BIOS and game-console-adjacent uses at the EPROM era's end."
  },
  {
    "slug": "27c080",
    "id": "27C080",
    "kind": "part",
    "category": "rom",
    "subcategory": "EPROM",
    "technology": "UV EPROM (CMOS)",
    "description": "8Mbit EPROM for very large firmware.",
    "partNumbers": [
      {
        "part": "27C080",
        "manufacturer": "Generic"
      },
      {
        "part": "i27C080",
        "manufacturer": "Intel"
      },
      {
        "part": "AM27C080",
        "manufacturer": "AMD"
      },
      {
        "part": "AM27C080",
        "manufacturer": "Spansion"
      },
      {
        "part": "MBM27C080",
        "manufacturer": "Fujitsu"
      },
      {
        "part": "MBM27C080",
        "manufacturer": "Spansion"
      },
      {
        "part": "HN27C080",
        "manufacturer": "Hitachi"
      },
      {
        "part": "HN27C080",
        "manufacturer": "Renesas"
      },
      {
        "part": "UPD27C080",
        "manufacturer": "NEC"
      },
      {
        "part": "UPD27C080",
        "manufacturer": "Renesas"
      },
      {
        "part": "M27C080",
        "manufacturer": "SGS-Thomson"
      },
      {
        "part": "M27C080",
        "manufacturer": "STMicroelectronics"
      },
      {
        "part": "TMS27C080",
        "manufacturer": "Texas Instruments"
      },
      {
        "part": "NMC27C080",
        "manufacturer": "National Semiconductor"
      },
      {
        "part": "NMC27C080",
        "manufacturer": "Texas Instruments"
      },
      {
        "part": "AT27C080",
        "manufacturer": "Atmel"
      },
      {
        "part": "AT27C080",
        "manufacturer": "Microchip"
      },
      {
        "part": "W27C080",
        "manufacturer": "Winbond"
      },
      {
        "part": "SST27C080",
        "manufacturer": "SST"
      },
      {
        "part": "SST27C080",
        "manufacturer": "Microchip"
      },
      {
        "part": "MX27C080",
        "manufacturer": "Macronix"
      },
      {
        "part": "TC27C080",
        "manufacturer": "Toshiba"
      },
      {
        "part": "M5L27C080",
        "manufacturer": "Mitsubishi"
      },
      {
        "part": "M5L27C080",
        "manufacturer": "Renesas"
      }
    ],
    "era": "late 1980s–early 1990s",
    "organization": "1M×8",
    "capacityBits": 8388608,
    "pinCount": 32,
    "packages": [
      "DIP-32",
      "PLCC"
    ],
    "datasheets": [
      {
        "url": "https://www.alldatasheet.com/view.jsp?Searchword=27C080"
      },
      {
        "url": "https://www.datasheetarchive.com/27C080-datasheet.html"
      },
      {
        "url": "https://archive.org/search?query=27C080%20datasheet"
      }
    ],
    "replacements": [
      {
        "part": "29F080-class flash",
        "kind": "modern",
        "note": "with adapter wiring"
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
      "A19",
      "A16",
      "A15",
      "A12",
      "A7",
      "A6",
      "A5",
      "A4",
      "A3",
      "A2",
      "A1",
      "A0",
      "D0",
      "D1",
      "D2",
      "GND",
      "D3",
      "D4",
      "D5",
      "D6",
      "D7",
      "/CE",
      "A10",
      "/OE",
      "A11",
      "A9",
      "A8",
      "A13",
      "A14",
      "A17",
      "A18",
      "VCC"
    ],
    "specs": [
      {
        "label": "Supply voltage",
        "value": "5V"
      },
      {
        "label": "Programming voltage",
        "value": "≈12.5V"
      },
      {
        "label": "Speed",
        "value": "70–150ns"
      },
      {
        "label": "Era",
        "value": "late 1980s–early 1990s"
      },
      {
        "label": "Packages",
        "value": "DIP-32, PLCC"
      }
    ],
    "howItWorks": "8 Mbit (1M×8) CMOS EPROM - the family's terminus, 32 pins fully spent on address.\n\nReading is standard EPROM protocol: address the cell, assert /CE (power/select) and /OE (drive the bus), data appears after the access time. Erasure floods the die with UV through the quartz window (20-30 minutes under a proper eraser) restoring all bits to 1; programming pulses selected bits to 0 with a raised VPP voltage - bits only go one way between erasures. Rare in the wild; flash had won by its heyday."
  },
  {
    "slug": "27c1024",
    "id": "27C1024",
    "kind": "part",
    "category": "rom",
    "subcategory": "EPROM",
    "technology": "UV EPROM (CMOS)",
    "description": "1Mbit 16-bit wide EPROM for 16-bit systems.",
    "partNumbers": [
      {
        "part": "27C1024",
        "manufacturer": "Generic"
      },
      {
        "part": "i27C1024",
        "manufacturer": "Intel"
      },
      {
        "part": "AM27C1024",
        "manufacturer": "AMD"
      },
      {
        "part": "AM27C1024",
        "manufacturer": "Spansion"
      },
      {
        "part": "MBM27C1024",
        "manufacturer": "Fujitsu"
      },
      {
        "part": "MBM27C1024",
        "manufacturer": "Spansion"
      },
      {
        "part": "HN27C1024",
        "manufacturer": "Hitachi"
      },
      {
        "part": "HN27C1024",
        "manufacturer": "Renesas"
      },
      {
        "part": "UPD27C1024",
        "manufacturer": "NEC"
      },
      {
        "part": "UPD27C1024",
        "manufacturer": "Renesas"
      },
      {
        "part": "M27C1024",
        "manufacturer": "SGS-Thomson"
      },
      {
        "part": "M27C1024",
        "manufacturer": "STMicroelectronics"
      },
      {
        "part": "TMS27C1024",
        "manufacturer": "Texas Instruments"
      },
      {
        "part": "NMC27C1024",
        "manufacturer": "National Semiconductor"
      },
      {
        "part": "NMC27C1024",
        "manufacturer": "Texas Instruments"
      },
      {
        "part": "AT27C1024",
        "manufacturer": "Atmel"
      },
      {
        "part": "AT27C1024",
        "manufacturer": "Microchip"
      },
      {
        "part": "W27C1024",
        "manufacturer": "Winbond"
      },
      {
        "part": "SST27C1024",
        "manufacturer": "SST"
      },
      {
        "part": "SST27C1024",
        "manufacturer": "Microchip"
      },
      {
        "part": "MX27C1024",
        "manufacturer": "Macronix"
      },
      {
        "part": "TC27C1024",
        "manufacturer": "Toshiba"
      },
      {
        "part": "M5L27C1024",
        "manufacturer": "Mitsubishi"
      },
      {
        "part": "M5L27C1024",
        "manufacturer": "Renesas"
      },
      {
        "part": "MSM27C1024",
        "manufacturer": "OKI",
        "attested": true
      }
    ],
    "era": "late 1980s",
    "organization": "64K×16",
    "capacityBits": 1048576,
    "pinCount": 40,
    "packages": [
      "DIP-40",
      "PLCC"
    ],
    "datasheets": [
      {
        "url": "https://www.alldatasheet.com/view.jsp?Searchword=27C1024"
      },
      {
        "url": "https://www.datasheetarchive.com/27C1024-datasheet.html"
      },
      {
        "url": "https://archive.org/search?query=27C1024%20datasheet"
      }
    ],
    "replacements": [
      {
        "part": "27C2048",
        "kind": "functional",
        "note": "double density, same width"
      },
      {
        "part": "Two 27C512",
        "kind": "functional",
        "note": "byte-paired equivalent on split-bus boards"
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
        "confidence": "high",
        "source": "ic_database: OKI Memory Data Book (1990); SGS-THOMSON Memory Products Databook Jun88; NATIONAL SEMICONDUCTOR Memory Databook (1990)"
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
      },
      "citations": {
        "status": "unconfirmed",
        "confidence": "high",
        "source": "ic_database: OKI Memory Data Book (1990); SGS-THOMSON Memory Products Databook Jun88; NATIONAL SEMICONDUCTOR Memory Databook (1990)"
      }
    },
    "pinout": [
      "VPP",
      "/CE",
      "Q15",
      "Q14",
      "Q13",
      "Q12",
      "Q11",
      "Q10",
      "Q9",
      "Q8",
      "VSS",
      "Q7",
      "Q6",
      "Q5",
      "Q4",
      "Q3",
      "Q2",
      "Q1",
      "Q0",
      "/OE",
      "A0",
      "A1",
      "A2",
      "A3",
      "A4",
      "A5",
      "A6",
      "A7",
      "A8",
      "VSS",
      "A9",
      "A10",
      "A11",
      "A12",
      "A13",
      "A14",
      "A15",
      "NC",
      "/PGM",
      "VCC"
    ],
    "specs": [
      {
        "label": "Supply voltage",
        "value": "5V"
      },
      {
        "label": "Programming voltage",
        "value": "≈12.5V"
      },
      {
        "label": "Speed",
        "value": "70–150ns"
      },
      {
        "label": "Era",
        "value": "late 1980s"
      },
      {
        "label": "Packages",
        "value": "DIP-40, PLCC"
      }
    ],
    "howItWorks": "1 Mbit EPROM organised 64K×16 in a 40-pin package - the 16-bit-wide branch of the family for 68000/80186-class systems that wanted firmware without byte-lane pairs.\n\nReading is standard EPROM protocol: address the cell, assert /CE (power/select) and /OE (drive the bus), data appears after the access time. Erasure floods the die with UV through the quartz window (20-30 minutes under a proper eraser) restoring all bits to 1; programming pulses selected bits to 0 with a raised VPP voltage - bits only go one way between erasures. (16 data pins; /CE//OE/VPP as usual).",
    "corpusKey": "27C1024",
    "citations": [
      {
        "id": "Memory_Products_Databook_Jun88",
        "title": "Memory Products Databook Jun88",
        "publisher": "SGS-THOMSON",
        "part": "M27C1024"
      },
      {
        "id": "1990_Memory_Databook",
        "title": "Memory Databook",
        "publisher": "NATIONAL SEMICONDUCTOR",
        "year": 1990,
        "part": "NMC27C1024"
      },
      {
        "id": "1990_OKI_Memory_Data_Book",
        "title": "OKI Memory Data Book",
        "publisher": "OKI",
        "year": 1990,
        "part": "MSM27C1024"
      }
    ]
  },
  {
    "slug": "27c2048",
    "id": "27C2048",
    "kind": "part",
    "category": "rom",
    "subcategory": "EPROM",
    "technology": "UV EPROM (CMOS)",
    "description": "2Mbit 16-bit wide EPROM.",
    "partNumbers": [
      {
        "part": "27C2048",
        "manufacturer": "Generic"
      },
      {
        "part": "i27C2048",
        "manufacturer": "Intel"
      },
      {
        "part": "AM27C2048",
        "manufacturer": "AMD"
      },
      {
        "part": "AM27C2048",
        "manufacturer": "Spansion"
      },
      {
        "part": "MBM27C2048",
        "manufacturer": "Fujitsu"
      },
      {
        "part": "MBM27C2048",
        "manufacturer": "Spansion"
      },
      {
        "part": "HN27C2048",
        "manufacturer": "Hitachi"
      },
      {
        "part": "HN27C2048",
        "manufacturer": "Renesas"
      },
      {
        "part": "UPD27C2048",
        "manufacturer": "NEC"
      },
      {
        "part": "UPD27C2048",
        "manufacturer": "Renesas"
      },
      {
        "part": "M27C2048",
        "manufacturer": "SGS-Thomson"
      },
      {
        "part": "M27C2048",
        "manufacturer": "STMicroelectronics"
      },
      {
        "part": "TMS27C2048",
        "manufacturer": "Texas Instruments"
      },
      {
        "part": "NMC27C2048",
        "manufacturer": "National Semiconductor"
      },
      {
        "part": "NMC27C2048",
        "manufacturer": "Texas Instruments"
      },
      {
        "part": "AT27C2048",
        "manufacturer": "Atmel"
      },
      {
        "part": "AT27C2048",
        "manufacturer": "Microchip"
      },
      {
        "part": "W27C2048",
        "manufacturer": "Winbond"
      },
      {
        "part": "SST27C2048",
        "manufacturer": "SST"
      },
      {
        "part": "SST27C2048",
        "manufacturer": "Microchip"
      },
      {
        "part": "MX27C2048",
        "manufacturer": "Macronix"
      },
      {
        "part": "TC27C2048",
        "manufacturer": "Toshiba"
      },
      {
        "part": "M5L27C2048",
        "manufacturer": "Mitsubishi"
      },
      {
        "part": "M5L27C2048",
        "manufacturer": "Renesas"
      }
    ],
    "era": "late 1980s–early 1990s",
    "organization": "128K×16",
    "capacityBits": 2097152,
    "pinCount": 40,
    "packages": [
      "DIP-40",
      "PLCC"
    ],
    "datasheets": [
      {
        "url": "https://www.alldatasheet.com/view.jsp?Searchword=27C2048"
      },
      {
        "url": "https://www.datasheetarchive.com/27C2048-datasheet.html"
      },
      {
        "url": "https://archive.org/search?query=27C2048%20datasheet"
      }
    ],
    "replacements": [
      {
        "part": "27C1024",
        "kind": "functional",
        "note": "half density"
      },
      {
        "part": "27C4096",
        "kind": "functional",
        "note": "double density"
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
      "A16",
      "A14",
      "A13",
      "A12",
      "A11",
      "A10",
      "A9",
      "A8",
      "A7",
      "A6",
      "A5",
      "A4",
      "A3",
      "A2",
      "A1",
      "A0",
      "/CE",
      "GND",
      "/OE",
      "D0",
      "D8",
      "D1",
      "D9",
      "D2",
      "D10",
      "D3",
      "D11",
      "D4",
      "D12",
      "D5",
      "D13",
      "D6",
      "D14",
      "D7",
      "D15",
      "GND",
      "/BYTE",
      "VPP",
      "A15",
      "VCC"
    ],
    "specs": [
      {
        "label": "Supply voltage",
        "value": "5V"
      },
      {
        "label": "Programming voltage",
        "value": "≈12.5V"
      },
      {
        "label": "Speed",
        "value": "70–150ns"
      },
      {
        "label": "Era",
        "value": "late 1980s–early 1990s"
      },
      {
        "label": "Packages",
        "value": "DIP-40, PLCC"
      }
    ],
    "howItWorks": "2 Mbit ×16 EPROM (128K×16), the middle of the 16-bit ladder.\n\nReading is standard EPROM protocol: address the cell, assert /CE (power/select) and /OE (drive the bus), data appears after the access time. Erasure floods the die with UV through the quartz window (20-30 minutes under a proper eraser) restoring all bits to 1; programming pulses selected bits to 0 with a raised VPP voltage - bits only go one way between erasures."
  },
  {
    "slug": "27c4096",
    "id": "27C4096",
    "kind": "part",
    "category": "rom",
    "subcategory": "EPROM",
    "technology": "UV EPROM (CMOS)",
    "description": "4Mbit 16-bit wide EPROM.",
    "partNumbers": [
      {
        "part": "27C4096",
        "manufacturer": "Generic"
      },
      {
        "part": "i27C4096",
        "manufacturer": "Intel"
      },
      {
        "part": "AM27C4096",
        "manufacturer": "AMD"
      },
      {
        "part": "AM27C4096",
        "manufacturer": "Spansion"
      },
      {
        "part": "MBM27C4096",
        "manufacturer": "Fujitsu"
      },
      {
        "part": "MBM27C4096",
        "manufacturer": "Spansion"
      },
      {
        "part": "HN27C4096",
        "manufacturer": "Hitachi"
      },
      {
        "part": "HN27C4096",
        "manufacturer": "Renesas"
      },
      {
        "part": "UPD27C4096",
        "manufacturer": "NEC"
      },
      {
        "part": "UPD27C4096",
        "manufacturer": "Renesas"
      },
      {
        "part": "M27C4096",
        "manufacturer": "SGS-Thomson"
      },
      {
        "part": "M27C4096",
        "manufacturer": "STMicroelectronics"
      },
      {
        "part": "TMS27C4096",
        "manufacturer": "Texas Instruments"
      },
      {
        "part": "NMC27C4096",
        "manufacturer": "National Semiconductor"
      },
      {
        "part": "NMC27C4096",
        "manufacturer": "Texas Instruments"
      },
      {
        "part": "AT27C4096",
        "manufacturer": "Atmel"
      },
      {
        "part": "AT27C4096",
        "manufacturer": "Microchip"
      },
      {
        "part": "W27C4096",
        "manufacturer": "Winbond"
      },
      {
        "part": "SST27C4096",
        "manufacturer": "SST"
      },
      {
        "part": "SST27C4096",
        "manufacturer": "Microchip"
      },
      {
        "part": "MX27C4096",
        "manufacturer": "Macronix"
      },
      {
        "part": "TC27C4096",
        "manufacturer": "Toshiba"
      },
      {
        "part": "M5L27C4096",
        "manufacturer": "Mitsubishi"
      },
      {
        "part": "M5L27C4096",
        "manufacturer": "Renesas"
      }
    ],
    "era": "late 1980s–early 1990s",
    "organization": "256K×16",
    "capacityBits": 4194304,
    "pinCount": 40,
    "packages": [
      "DIP-40",
      "PLCC"
    ],
    "datasheets": [
      {
        "url": "https://www.alldatasheet.com/view.jsp?Searchword=27C4096"
      },
      {
        "url": "https://www.datasheetarchive.com/27C4096-datasheet.html"
      },
      {
        "url": "https://archive.org/search?query=27C4096%20datasheet"
      }
    ],
    "replacements": [
      {
        "part": "27C2048",
        "kind": "functional",
        "note": "half density"
      },
      {
        "part": "M27C4002",
        "kind": "drop-in",
        "note": "ST marking of the class"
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
      },
      "citations": {
        "status": "unconfirmed",
        "confidence": "high",
        "source": "ic_database: Macronix Memory Data Book (1993)"
      }
    },
    "pinout": [
      "A16",
      "A14",
      "A13",
      "A12",
      "A11",
      "A10",
      "A9",
      "A8",
      "A7",
      "A6",
      "A5",
      "A4",
      "A3",
      "A2",
      "A1",
      "A0",
      "/CE",
      "GND",
      "/OE",
      "D0",
      "D8",
      "D1",
      "D9",
      "D2",
      "D10",
      "D3",
      "D11",
      "D4",
      "D12",
      "D5",
      "D13",
      "D6",
      "D14",
      "D7",
      "D15",
      "GND",
      "/BYTE",
      "VPP",
      "A15",
      "VCC"
    ],
    "specs": [
      {
        "label": "Supply voltage",
        "value": "5V"
      },
      {
        "label": "Programming voltage",
        "value": "≈12.5V"
      },
      {
        "label": "Speed",
        "value": "70–150ns"
      },
      {
        "label": "Era",
        "value": "late 1980s–early 1990s"
      },
      {
        "label": "Packages",
        "value": "DIP-40, PLCC"
      }
    ],
    "howItWorks": "4 Mbit ×16 EPROM (256K×16) - common as arcade program ROM for 68000 platforms (Neo-Geo-adjacent boards and many 90s fighters).\n\nReading is standard EPROM protocol: address the cell, assert /CE (power/select) and /OE (drive the bus), data appears after the access time. Erasure floods the die with UV through the quartz window (20-30 minutes under a proper eraser) restoring all bits to 1; programming pulses selected bits to 0 with a raised VPP voltage - bits only go one way between erasures.",
    "corpusKey": "MX27C4096",
    "citations": [
      {
        "id": "1993_Macronix_Memory_Data_Book",
        "title": "Macronix Memory Data Book",
        "publisher": "MACRONIX",
        "year": 1993,
        "part": "MX27C4096"
      }
    ]
  },
  {
    "slug": "tms2716",
    "id": "TMS2716",
    "kind": "part",
    "category": "rom",
    "subcategory": "EPROM",
    "technology": "UV EPROM",
    "description": "Vendor-prefixed 2716.",
    "partNumbers": [
      {
        "part": "TMS2716",
        "manufacturer": "Texas Instruments"
      }
    ],
    "era": "late 1970s–1980s",
    "organization": "2K×8",
    "capacityBits": 16384,
    "pinCount": 24,
    "packages": [
      "DIP-24"
    ],
    "datasheets": [
      {
        "url": "https://www.alldatasheet.com/view.jsp?Searchword=TMS2716"
      },
      {
        "url": "https://www.datasheetarchive.com/TMS2716-datasheet.html"
      }
    ],
    "replacements": [
      {
        "part": "TMS2516",
        "kind": "functional",
        "note": "TI's actual single-supply 2K×8"
      },
      {
        "part": "2716",
        "kind": "functional",
        "note": "industry part - only where the board truly follows Intel pinout"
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
      "A7",
      "A6",
      "A5",
      "A4",
      "A3",
      "A2",
      "A1",
      "A0",
      "D0",
      "D1",
      "D2",
      "GND",
      "D3",
      "D4",
      "D5",
      "D6",
      "D7",
      "/OE",
      "A10",
      "/CE",
      "VPP",
      "A9",
      "A8",
      "VCC"
    ],
    "specs": [
      {
        "label": "Supply voltage",
        "value": "5V"
      },
      {
        "label": "Programming voltage",
        "value": "≈25V"
      },
      {
        "label": "Speed",
        "value": "250–450ns"
      },
      {
        "label": "Era",
        "value": "late 1970s–1980s"
      },
      {
        "label": "Packages",
        "value": "DIP-24"
      }
    ],
    "howItWorks": "THE trap part: despite the marking, TI's TMS2716 is a THREE-SUPPLY (+12/+5/-5) 2708-generation design - NOT interchangeable with the industry 2716. TI's single-supply 2K×8 part is the TMS2516.\n\nAlways check the actual rails before socketing anything marked 2716 from TI-lineage boards."
  },
  {
    "slug": "mbm2764",
    "id": "MBM2764",
    "kind": "part",
    "category": "rom",
    "subcategory": "EPROM",
    "technology": "UV EPROM",
    "description": "Common Japanese second-source marking.",
    "partNumbers": [
      {
        "part": "MBM2764",
        "manufacturer": "Fujitsu"
      },
      {
        "part": "MBM2764",
        "manufacturer": "Spansion"
      }
    ],
    "era": "1980s",
    "organization": "8K×8",
    "capacityBits": 65536,
    "pinCount": 28,
    "packages": [
      "DIP-28"
    ],
    "datasheets": [
      {
        "url": "https://www.alldatasheet.com/view.jsp?Searchword=MBM2764"
      },
      {
        "url": "https://www.datasheetarchive.com/MBM2764-datasheet.html"
      }
    ],
    "replacements": [
      {
        "part": "2764",
        "kind": "drop-in",
        "note": "any standard 2764-class part"
      },
      {
        "part": "27C64",
        "kind": "drop-in",
        "note": "CMOS class"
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
      "VPP",
      "A12",
      "A7",
      "A6",
      "A5",
      "A4",
      "A3",
      "A2",
      "A1",
      "A0",
      "D0",
      "D1",
      "D2",
      "GND",
      "D3",
      "D4",
      "D5",
      "D6",
      "D7",
      "/CE",
      "A10",
      "/OE",
      "A11",
      "A9",
      "A8",
      "NC",
      "/PGM",
      "VCC"
    ],
    "specs": [
      {
        "label": "Supply voltage",
        "value": "5V"
      },
      {
        "label": "Programming voltage",
        "value": "≈12.5–21V (varies)"
      },
      {
        "label": "Speed",
        "value": "150–250ns"
      },
      {
        "label": "Era",
        "value": "1980s"
      },
      {
        "label": "Packages",
        "value": "DIP-28"
      }
    ],
    "howItWorks": "Fujitsu's second-source 2764: standard 28-pin family behaviour under an MBM prefix, common in Japanese consumer and computer hardware.\n\nSee the 2764 entry for behaviour; programming algorithms match the standard part (verify the VPP grade from the datasheet suffix)."
  },
  {
    "slug": "hn46256",
    "id": "HN46256",
    "kind": "part",
    "category": "rom",
    "subcategory": "EPROM",
    "technology": "UV EPROM",
    "description": "Hitachi-marked 27256 class parts.",
    "partNumbers": [
      {
        "part": "HN46256",
        "manufacturer": "Hitachi"
      },
      {
        "part": "HN46256",
        "manufacturer": "Renesas"
      },
      {
        "part": "HN27256",
        "manufacturer": "Hitachi"
      },
      {
        "part": "HN27256",
        "manufacturer": "Renesas"
      },
      {
        "part": "27256",
        "manufacturer": "INTEL",
        "attested": true
      },
      {
        "part": "MSM27256",
        "manufacturer": "OKI",
        "attested": true
      }
    ],
    "era": "1980s",
    "organization": "32K×8",
    "capacityBits": 262144,
    "pinCount": 28,
    "packages": [
      "DIP-28"
    ],
    "datasheets": [
      {
        "url": "https://www.alldatasheet.com/view.jsp?Searchword=HN46256"
      }
    ],
    "replacements": [
      {
        "part": "27C256 + adapter",
        "kind": "modern",
        "note": "image on EPROM; check /CE//OE polarity straps"
      },
      {
        "part": "8051",
        "kind": "functional",
        "note": "functional equivalent, stated by Intel Memory Components Handbook (1984)",
        "attested": true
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
        "confidence": "high",
        "source": "ic_database: Intel Memory Components Handbook (1984); OKI Memory Data Book (1990)"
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
      },
      "citations": {
        "status": "unconfirmed",
        "confidence": "high",
        "source": "ic_database: Intel Memory Components Handbook (1984); OKI Memory Data Book (1990)"
      }
    },
    "pinout": [
      "VPP",
      "A12",
      "A7",
      "A6",
      "A5",
      "A4",
      "A3",
      "A2",
      "A1",
      "A0",
      "D0",
      "D1",
      "D2",
      "GND",
      "D3",
      "D4",
      "D5",
      "D6",
      "D7",
      "/CE",
      "A10",
      "/OE",
      "A11",
      "A9",
      "A8",
      "A13",
      "A14",
      "VCC"
    ],
    "specs": [
      {
        "label": "Supply voltage",
        "value": "5V"
      },
      {
        "label": "Programming voltage",
        "value": "≈12.5V"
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
        "value": "DIP-28"
      }
    ],
    "howItWorks": "Hitachi mask-ROM/EPROM-class marking in the 27256 footprint: HN46xxx parts are usually MASK ROMs programmed at the factory for a specific product, sitting in EPROM-compatible pinouts (chip-select polarity may be customer-configured).\n\nMask ROMs are factory-programmed - the contents are fixed at manufacture - so 'replacement' means an EPROM or EEPROM carrying the original image, usually on a small adapter that reconciles the chip-select polarities and the pinout differences.",
    "corpusKey": "27256",
    "citations": [
      {
        "id": "1984_Intel_Memory_Components_Handbook",
        "title": "Intel Memory Components Handbook",
        "publisher": "INTEL",
        "year": 1984,
        "part": "27256"
      },
      {
        "id": "1990_OKI_Memory_Data_Book",
        "title": "OKI Memory Data Book",
        "publisher": "OKI",
        "year": 1990,
        "part": "MSM27256"
      }
    ]
  },
  {
    "slug": "d2764",
    "id": "D2764",
    "kind": "part",
    "category": "rom",
    "subcategory": "EPROM",
    "technology": "UV EPROM",
    "description": "Often found in arcade/consumer gear.",
    "partNumbers": [
      {
        "part": "D2764",
        "manufacturer": "Intel"
      }
    ],
    "era": "1980s",
    "organization": "8K×8",
    "capacityBits": 65536,
    "pinCount": 28,
    "packages": [
      "DIP-28"
    ],
    "datasheets": [
      {
        "url": "https://www.alldatasheet.com/view.jsp?Searchword=D2764"
      },
      {
        "url": "https://www.datasheetarchive.com/D2764-datasheet.html"
      }
    ],
    "replacements": [
      {
        "part": "2764",
        "kind": "drop-in"
      },
      {
        "part": "27C64",
        "kind": "drop-in",
        "note": "CMOS class"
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
      "VPP",
      "A12",
      "A7",
      "A6",
      "A5",
      "A4",
      "A3",
      "A2",
      "A1",
      "A0",
      "D0",
      "D1",
      "D2",
      "GND",
      "D3",
      "D4",
      "D5",
      "D6",
      "D7",
      "/CE",
      "A10",
      "/OE",
      "A11",
      "A9",
      "A8",
      "NC",
      "/PGM",
      "VCC"
    ],
    "specs": [
      {
        "label": "Supply voltage",
        "value": "5V"
      },
      {
        "label": "Programming voltage",
        "value": "≈12.5–21V (varies)"
      },
      {
        "label": "Speed",
        "value": "150–250ns"
      },
      {
        "label": "Era",
        "value": "1980s"
      },
      {
        "label": "Packages",
        "value": "DIP-28"
      }
    ],
    "howItWorks": "NEC's 2764 (D-prefix): standard 28-pin EPROM family behaviour, frequent in arcade and consumer gear of Japanese manufacture.\n\nSee the 2764 entry; the uPD2764's programming matches the standard algorithms."
  },
  {
    "slug": "m2732",
    "id": "M2732",
    "kind": "part",
    "category": "rom",
    "subcategory": "EPROM",
    "technology": "UV EPROM / UV EPROM (CMOS)",
    "description": "Many 'M27xx' branded parts; very common second-source family.",
    "notes": "M2732 is 24-pin (Intel 2732 compatible), M2764/M27C64 are 28-pin (Intel 2764 compatible), M27C256 is 28-pin (27256 compatible). M2732 pinout shown.",
    "partNumbers": [
      {
        "part": "M2732",
        "manufacturer": "Generic"
      },
      {
        "part": "M2764",
        "manufacturer": "Generic"
      },
      {
        "part": "M27C64",
        "manufacturer": "Generic"
      },
      {
        "part": "M27C256",
        "manufacturer": "Generic"
      }
    ],
    "era": "1980s",
    "organization": "4K×8 / 8K×8 / 32K×8",
    "capacityBits": "32 Kb–256 Kb",
    "pinCount": 24,
    "packages": [
      "DIP-24",
      "DIP-28",
      "PLCC"
    ],
    "datasheets": [
      {
        "url": "https://www.alldatasheet.com/view.jsp?Searchword=M2732"
      },
      {
        "url": "https://www.datasheetarchive.com/M2732-datasheet.html"
      }
    ],
    "replacements": [
      {
        "part": "27C-series of matching size",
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
      "A7",
      "A6",
      "A5",
      "A4",
      "A3",
      "A2",
      "A1",
      "A0",
      "D0",
      "D1",
      "D2",
      "GND",
      "D3",
      "D4",
      "D5",
      "D6",
      "D7",
      "/CE",
      "A10",
      "/OE",
      "A11",
      "A9",
      "A8",
      "VCC"
    ],
    "specs": [
      {
        "label": "Supply voltage",
        "value": "5V"
      },
      {
        "label": "Programming voltage",
        "value": "varies"
      },
      {
        "label": "Speed",
        "value": "70–300ns"
      },
      {
        "label": "Era",
        "value": "1980s"
      },
      {
        "label": "Packages",
        "value": "DIP-24, DIP-28, PLCC"
      }
    ],
    "howItWorks": "The M27xx family covers SGS/ST-marked second-source EPROMs across the ladder (M2732, M2764, M27256...): standard behaviour per size class, extremely common in European hardware.\n\nTreat each part by its size class; ST's M27C parts remained in production longest, making them frequent NOS finds."
  },
  {
    "slug": "2316",
    "id": "2316",
    "kind": "part",
    "category": "rom",
    "subcategory": "Mask ROM",
    "technology": "Mask ROM",
    "description": "Early ROM family with many vendor variants.",
    "partNumbers": [
      {
        "part": "2316",
        "manufacturer": "Generic"
      },
      {
        "part": "i2316",
        "manufacturer": "Intel"
      },
      {
        "part": "D2316",
        "manufacturer": "Intel"
      },
      {
        "part": "C2316",
        "manufacturer": "Intel"
      },
      {
        "part": "P2316",
        "manufacturer": "Intel"
      },
      {
        "part": "AM2316",
        "manufacturer": "AMD"
      },
      {
        "part": "AM2316",
        "manufacturer": "Spansion"
      },
      {
        "part": "MBM2316",
        "manufacturer": "Fujitsu"
      },
      {
        "part": "MBM2316",
        "manufacturer": "Spansion"
      },
      {
        "part": "HN2316",
        "manufacturer": "Hitachi"
      },
      {
        "part": "HN2316",
        "manufacturer": "Renesas"
      },
      {
        "part": "UPD2316",
        "manufacturer": "NEC"
      },
      {
        "part": "UPD2316",
        "manufacturer": "Renesas"
      },
      {
        "part": "M2316",
        "manufacturer": "SGS-Thomson"
      },
      {
        "part": "M2316",
        "manufacturer": "STMicroelectronics"
      },
      {
        "part": "TMS2316",
        "manufacturer": "Texas Instruments"
      },
      {
        "part": "TMM2316",
        "manufacturer": "Toshiba"
      },
      {
        "part": "NMC2316",
        "manufacturer": "National Semiconductor"
      },
      {
        "part": "NMC2316",
        "manufacturer": "Texas Instruments"
      },
      {
        "part": "M5L2316",
        "manufacturer": "Mitsubishi"
      },
      {
        "part": "M5L2316",
        "manufacturer": "Renesas"
      }
    ],
    "era": "mid/late 1970s",
    "organization": "2K×8",
    "capacityBits": 16384,
    "pinCount": 24,
    "packages": [
      "DIP-24"
    ],
    "datasheets": [
      {
        "url": "https://www.alldatasheet.com/view.jsp?Searchword=2316"
      },
      {
        "url": "https://www.datasheetarchive.com/2316-datasheet.html"
      }
    ],
    "replacements": [
      {
        "part": "2716 + adapter",
        "kind": "modern",
        "note": "match the select polarities in the adapter"
      },
      {
        "part": "28C16 + adapter",
        "kind": "modern",
        "note": "reflashable variant"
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
      "A7",
      "A6",
      "A5",
      "A4",
      "A3",
      "A2",
      "A1",
      "A0",
      "D0",
      "D1",
      "D2",
      "GND",
      "D3",
      "D4",
      "D5",
      "D6",
      "D7",
      "/CS2",
      "A10",
      "/CS1",
      "/CS3",
      "A9",
      "A8",
      "VCC"
    ],
    "specs": [
      {
        "label": "Supply voltage",
        "value": "5V"
      },
      {
        "label": "Speed",
        "value": "200–450ns"
      },
      {
        "label": "Era",
        "value": "mid/late 1970s"
      },
      {
        "label": "Packages",
        "value": "DIP-24"
      }
    ],
    "howItWorks": "2K×8 MASK ROM family (the '2316B' and kin): the factory-programmed sibling of the 2716 era with customer-selectable chip-select polarities - each of its three selects could be ordered active-high or active-low, which is why identical-looking 2316s from different machines refuse to interchange.\n\nMask ROMs are factory-programmed - the contents are fixed at manufacture - so 'replacement' means an EPROM or EEPROM carrying the original image, usually on a small adapter that reconciles the chip-select polarities and the pinout differences. The 2716-on-adapter (rewiring the selects) is the standard revival path."
  },
  {
    "slug": "2332",
    "id": "2332",
    "kind": "part",
    "category": "rom",
    "subcategory": "Mask ROM",
    "technology": "Mask ROM",
    "description": "Famous in Commodore PET ROM sets.",
    "partNumbers": [
      {
        "part": "2332",
        "manufacturer": "Generic"
      },
      {
        "part": "i2332",
        "manufacturer": "Intel"
      },
      {
        "part": "D2332",
        "manufacturer": "Intel"
      },
      {
        "part": "C2332",
        "manufacturer": "Intel"
      },
      {
        "part": "P2332",
        "manufacturer": "Intel"
      },
      {
        "part": "AM2332",
        "manufacturer": "AMD"
      },
      {
        "part": "AM2332",
        "manufacturer": "Spansion"
      },
      {
        "part": "MBM2332",
        "manufacturer": "Fujitsu"
      },
      {
        "part": "MBM2332",
        "manufacturer": "Spansion"
      },
      {
        "part": "HN2332",
        "manufacturer": "Hitachi"
      },
      {
        "part": "HN2332",
        "manufacturer": "Renesas"
      },
      {
        "part": "UPD2332",
        "manufacturer": "NEC"
      },
      {
        "part": "UPD2332",
        "manufacturer": "Renesas"
      },
      {
        "part": "M2332",
        "manufacturer": "SGS-Thomson"
      },
      {
        "part": "M2332",
        "manufacturer": "STMicroelectronics"
      },
      {
        "part": "TMS2332",
        "manufacturer": "Texas Instruments"
      },
      {
        "part": "TMM2332",
        "manufacturer": "Toshiba"
      },
      {
        "part": "NMC2332",
        "manufacturer": "National Semiconductor"
      },
      {
        "part": "NMC2332",
        "manufacturer": "Texas Instruments"
      },
      {
        "part": "M5L2332",
        "manufacturer": "Mitsubishi"
      },
      {
        "part": "M5L2332",
        "manufacturer": "Renesas"
      }
    ],
    "era": "late 1970s",
    "organization": "4K×8",
    "capacityBits": 32768,
    "pinCount": 24,
    "packages": [
      "DIP-24"
    ],
    "datasheets": [
      {
        "url": "https://www.alldatasheet.com/view.jsp?Searchword=2332"
      },
      {
        "url": "https://www.datasheetarchive.com/2332-datasheet.html"
      }
    ],
    "replacements": [
      {
        "part": "2732 + adapter",
        "kind": "modern",
        "note": "the standard substitution"
      },
      {
        "part": "2532 + adapter",
        "kind": "functional",
        "note": "TI arrangement is nearer for some boards"
      },
      {
        "part": "2532",
        "kind": "drop-in",
        "note": "pin compatible, stated by SGS-THOMSON Memory Products Databook Jun88",
        "attested": true
      },
      {
        "part": "2732",
        "kind": "drop-in",
        "note": "pin compatible, stated by SGS-THOMSON Memory Products Databook Jun88",
        "attested": true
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
      },
      "citations": {
        "status": "unconfirmed",
        "confidence": "high",
        "source": "ic_database: SGS-THOMSON Memory Products Databook Jun88"
      }
    },
    "pinout": [
      "A7",
      "A6",
      "A5",
      "A4",
      "A3",
      "A2",
      "A1",
      "A0",
      "D0",
      "D1",
      "D2",
      "GND",
      "D3",
      "D4",
      "D5",
      "D6",
      "D7",
      "/CS2",
      "A10",
      "/CS1",
      "A11",
      "A9",
      "A8",
      "VCC"
    ],
    "specs": [
      {
        "label": "Supply voltage",
        "value": "5V"
      },
      {
        "label": "Speed",
        "value": "200–450ns"
      },
      {
        "label": "Era",
        "value": "late 1970s"
      },
      {
        "label": "Packages",
        "value": "DIP-24"
      }
    ],
    "howItWorks": "4K×8 mask ROM, famous in Commodore PET and 8-bit family ROM sets: 24 pins, TWO chip selects with per-machine polarity options.\n\nMask ROMs are factory-programmed - the contents are fixed at manufacture - so 'replacement' means an EPROM or EEPROM carrying the original image, usually on a small adapter that reconciles the chip-select polarities and the pinout differences. The 2732 EPROM's pinout differs (selects vs address lines) - adapters or careful jumper mods bridge it; purpose-made '2332 adapter' boards are a retro-community staple.",
    "corpusKey": "M2332",
    "citations": [
      {
        "id": "Memory_Products_Databook_Jun88",
        "title": "Memory Products Databook Jun88",
        "publisher": "SGS-THOMSON",
        "part": "M2332"
      }
    ]
  },
  {
    "slug": "2364",
    "id": "2364",
    "kind": "part",
    "category": "rom",
    "subcategory": "Mask ROM",
    "technology": "Mask ROM",
    "description": "Used heavily by Commodore (C64 etc.) and compatibles.",
    "partNumbers": [
      {
        "part": "2364",
        "manufacturer": "Generic"
      },
      {
        "part": "i2364",
        "manufacturer": "Intel"
      },
      {
        "part": "D2364",
        "manufacturer": "Intel"
      },
      {
        "part": "C2364",
        "manufacturer": "Intel"
      },
      {
        "part": "P2364",
        "manufacturer": "Intel"
      },
      {
        "part": "AM2364",
        "manufacturer": "AMD"
      },
      {
        "part": "AM2364",
        "manufacturer": "Spansion"
      },
      {
        "part": "MBM2364",
        "manufacturer": "Fujitsu"
      },
      {
        "part": "MBM2364",
        "manufacturer": "Spansion"
      },
      {
        "part": "HN2364",
        "manufacturer": "Hitachi"
      },
      {
        "part": "HN2364",
        "manufacturer": "Renesas"
      },
      {
        "part": "UPD2364",
        "manufacturer": "NEC"
      },
      {
        "part": "UPD2364",
        "manufacturer": "Renesas"
      },
      {
        "part": "M2364",
        "manufacturer": "SGS-Thomson"
      },
      {
        "part": "M2364",
        "manufacturer": "STMicroelectronics"
      },
      {
        "part": "TMS2364",
        "manufacturer": "Texas Instruments"
      },
      {
        "part": "TMM2364",
        "manufacturer": "Toshiba"
      },
      {
        "part": "NMC2364",
        "manufacturer": "National Semiconductor"
      },
      {
        "part": "NMC2364",
        "manufacturer": "Texas Instruments"
      },
      {
        "part": "M5L2364",
        "manufacturer": "Mitsubishi"
      },
      {
        "part": "M5L2364",
        "manufacturer": "Renesas"
      }
    ],
    "era": "late 1970s–1980s",
    "organization": "8K×8",
    "capacityBits": 65536,
    "pinCount": 24,
    "packages": [
      "DIP-24"
    ],
    "datasheets": [
      {
        "url": "https://www.alldatasheet.com/view.jsp?Searchword=2364"
      },
      {
        "url": "https://www.datasheetarchive.com/2364-datasheet.html"
      }
    ],
    "replacements": [
      {
        "part": "2764 + adapter",
        "kind": "modern",
        "note": "the canonical fix for dead Commodore ROMs"
      },
      {
        "part": "27C64 + adapter",
        "kind": "modern"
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
      },
      "citations": {
        "status": "unconfirmed",
        "confidence": "high",
        "source": "ic_database: SGS-THOMSON Memory Products Databook Jun88"
      }
    },
    "pinout": [
      "A7",
      "A6",
      "A5",
      "A4",
      "A3",
      "A2",
      "A1",
      "A0",
      "D0",
      "D1",
      "D2",
      "GND",
      "D3",
      "D4",
      "D5",
      "D6",
      "D7",
      "A12",
      "A10",
      "/CS1",
      "A11",
      "A9",
      "A8",
      "VCC"
    ],
    "specs": [
      {
        "label": "Supply voltage",
        "value": "5V"
      },
      {
        "label": "Speed",
        "value": "200–450ns"
      },
      {
        "label": "Era",
        "value": "late 1970s–1980s"
      },
      {
        "label": "Packages",
        "value": "DIP-24"
      }
    ],
    "howItWorks": "8K×8 mask ROM - the C64's BASIC/KERNAL/character ROMs and countless Commodore siblings: 24 pins (one select), which is the catch - the 2764 EPROM is 28 pins, so substitution always needs an adapter dropping the four extra pins' worth of signals.\n\nMask ROMs are factory-programmed - the contents are fixed at manufacture - so 'replacement' means an EPROM or EEPROM carrying the original image, usually on a small adapter that reconciles the chip-select polarities and the pinout differences. Modern replacement boards (2364 adapters carrying 2764/27C64/28C64) are ubiquitous in the Commodore world.",
    "corpusKey": "M2364",
    "citations": [
      {
        "id": "Memory_Products_Databook_Jun88",
        "title": "Memory Products Databook Jun88",
        "publisher": "SGS-THOMSON",
        "part": "M2364"
      }
    ]
  },
  {
    "slug": "2516",
    "id": "2516",
    "kind": "part",
    "category": "rom",
    "subcategory": "Mask ROM",
    "technology": "Mask ROM",
    "description": "Often seen on S-100 and early microcomputer boards.",
    "partNumbers": [
      {
        "part": "2516",
        "manufacturer": "Generic"
      },
      {
        "part": "i2516",
        "manufacturer": "Intel"
      },
      {
        "part": "D2516",
        "manufacturer": "Intel"
      },
      {
        "part": "C2516",
        "manufacturer": "Intel"
      },
      {
        "part": "P2516",
        "manufacturer": "Intel"
      },
      {
        "part": "AM2516",
        "manufacturer": "AMD"
      },
      {
        "part": "AM2516",
        "manufacturer": "Spansion"
      },
      {
        "part": "MBM2516",
        "manufacturer": "Fujitsu"
      },
      {
        "part": "MBM2516",
        "manufacturer": "Spansion"
      },
      {
        "part": "HN2516",
        "manufacturer": "Hitachi"
      },
      {
        "part": "HN2516",
        "manufacturer": "Renesas"
      },
      {
        "part": "UPD2516",
        "manufacturer": "NEC"
      },
      {
        "part": "UPD2516",
        "manufacturer": "Renesas"
      },
      {
        "part": "M2516",
        "manufacturer": "SGS-Thomson"
      },
      {
        "part": "M2516",
        "manufacturer": "STMicroelectronics"
      },
      {
        "part": "TMS2516",
        "manufacturer": "Texas Instruments"
      },
      {
        "part": "TMM2516",
        "manufacturer": "Toshiba"
      },
      {
        "part": "NMC2516",
        "manufacturer": "National Semiconductor"
      },
      {
        "part": "NMC2516",
        "manufacturer": "Texas Instruments"
      },
      {
        "part": "M5L2516",
        "manufacturer": "Mitsubishi"
      },
      {
        "part": "M5L2516",
        "manufacturer": "Renesas"
      }
    ],
    "era": "late 1970s",
    "organization": "2K×8",
    "capacityBits": 16384,
    "pinCount": 24,
    "packages": [
      "DIP-24"
    ],
    "datasheets": [
      {
        "url": "https://www.alldatasheet.com/view.jsp?Searchword=2516"
      },
      {
        "url": "https://www.datasheetarchive.com/2516-datasheet.html"
      }
    ],
    "replacements": [
      {
        "part": "2716",
        "kind": "drop-in",
        "note": "industry equivalent"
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
      "A7",
      "A6",
      "A5",
      "A4",
      "A3",
      "A2",
      "A1",
      "A0",
      "D0",
      "D1",
      "D2",
      "GND",
      "D3",
      "D4",
      "D5",
      "D6",
      "D7",
      "/CE",
      "A10",
      "/OE",
      "VPP",
      "A9",
      "A8",
      "VCC"
    ],
    "specs": [
      {
        "label": "Supply voltage",
        "value": "5V"
      },
      {
        "label": "Speed",
        "value": "250–450ns"
      },
      {
        "label": "Era",
        "value": "late 1970s"
      },
      {
        "label": "Packages",
        "value": "DIP-24"
      }
    ],
    "howItWorks": "TI's single-supply 2K×8 EPROM - the TMS2516, TI's answer to the industry 2716 with matching pinout for practical purposes.\n\nOn S-100 and early micro boards a '2516' socket takes a standard 2716 in nearly all cases; the reverse also holds. (Contrast the TMS2716 trap - see that entry.)"
  },
  {
    "slug": "2532",
    "id": "2532",
    "kind": "part",
    "category": "rom",
    "subcategory": "Mask ROM / EPROM footprint family",
    "technology": "Mask ROM (also EPROM variant exists)",
    "description": "Some systems used mask 2532; EPROM '2532' also exists with different programming.",
    "partNumbers": [
      {
        "part": "2532",
        "manufacturer": "Generic"
      },
      {
        "part": "i2532",
        "manufacturer": "Intel"
      },
      {
        "part": "D2532",
        "manufacturer": "Intel"
      },
      {
        "part": "C2532",
        "manufacturer": "Intel"
      },
      {
        "part": "P2532",
        "manufacturer": "Intel"
      },
      {
        "part": "AM2532",
        "manufacturer": "AMD"
      },
      {
        "part": "AM2532",
        "manufacturer": "Spansion"
      },
      {
        "part": "MBM2532",
        "manufacturer": "Fujitsu"
      },
      {
        "part": "MBM2532",
        "manufacturer": "Spansion"
      },
      {
        "part": "HN2532",
        "manufacturer": "Hitachi"
      },
      {
        "part": "HN2532",
        "manufacturer": "Renesas"
      },
      {
        "part": "UPD2532",
        "manufacturer": "NEC"
      },
      {
        "part": "UPD2532",
        "manufacturer": "Renesas"
      },
      {
        "part": "M2532",
        "manufacturer": "SGS-Thomson"
      },
      {
        "part": "M2532",
        "manufacturer": "STMicroelectronics"
      },
      {
        "part": "TMS2532",
        "manufacturer": "Texas Instruments"
      },
      {
        "part": "TMM2532",
        "manufacturer": "Toshiba"
      },
      {
        "part": "NMC2532",
        "manufacturer": "National Semiconductor"
      },
      {
        "part": "NMC2532",
        "manufacturer": "Texas Instruments"
      },
      {
        "part": "M5L2532",
        "manufacturer": "Mitsubishi"
      },
      {
        "part": "M5L2532",
        "manufacturer": "Renesas"
      }
    ],
    "era": "late 1970s–early 1980s",
    "organization": "4K×8",
    "capacityBits": 32768,
    "pinCount": 24,
    "packages": [
      "DIP-24"
    ],
    "datasheets": [
      {
        "url": "https://www.alldatasheet.com/view.jsp?Searchword=2532"
      },
      {
        "url": "https://www.datasheetarchive.com/2532-datasheet.html"
      }
    ],
    "replacements": [
      {
        "part": "2732 + adapter",
        "kind": "functional",
        "note": "industry-pinout sibling"
      },
      {
        "part": "TMS2532A",
        "kind": "drop-in",
        "note": "later revision, lower VPP"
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
      "A7",
      "A6",
      "A5",
      "A4",
      "A3",
      "A2",
      "A1",
      "A0",
      "D0",
      "D1",
      "D2",
      "GND",
      "D3",
      "D4",
      "D5",
      "D6",
      "D7",
      "/OE",
      "A10",
      "/CE",
      "A11",
      "A9",
      "A8",
      "VCC"
    ],
    "specs": [
      {
        "label": "Supply voltage",
        "value": "5V"
      },
      {
        "label": "Programming voltage",
        "value": "— (mask); varies (EPROM)"
      },
      {
        "label": "Speed",
        "value": "200–450ns"
      },
      {
        "label": "Era",
        "value": "late 1970s–early 1980s"
      },
      {
        "label": "Packages",
        "value": "DIP-24"
      }
    ],
    "howItWorks": "TI's 4K×8 EPROM (TMS2532): same capacity as the 2732 but a DIFFERENT 24-pin arrangement (address/select pins swapped) - the two do not interchange without an adapter. Mask-ROM 2532s also exist with their own select options.\n\nCommon in TI hardware and some arcade boards; always identify which 4K×8 arrangement a socket expects before programming a replacement."
  },
  {
    "slug": "hn62301",
    "id": "HN62301",
    "kind": "part",
    "category": "rom",
    "subcategory": "Mask ROM",
    "technology": "Mask ROM",
    "description": "Custom mask ROM families in consumer electronics.",
    "notes": "Hitachi custom mask ROMs. Pinout varies by capacity and application. Consult specific Hitachi datasheet.",
    "partNumbers": [
      {
        "part": "HN62301",
        "manufacturer": "Hitachi"
      },
      {
        "part": "HN62301",
        "manufacturer": "Renesas"
      },
      {
        "part": "HN62302",
        "manufacturer": "Hitachi"
      },
      {
        "part": "HN62302",
        "manufacturer": "Renesas"
      }
    ],
    "era": "1980s",
    "organization": "often ×8",
    "capacityBits": "varies",
    "packages": [
      "DIP",
      "QFP (varies)"
    ],
    "datasheets": [
      {
        "url": "https://www.alldatasheet.com/view.jsp?Searchword=HN62301"
      },
      {
        "url": "https://www.datasheetarchive.com/HN62301-datasheet.html"
      }
    ],
    "replacements": [
      {
        "part": "27C-series + adapter",
        "kind": "modern",
        "note": "size- and pinout-matched EPROM"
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
        "value": "5V"
      },
      {
        "label": "Speed",
        "value": "varies"
      },
      {
        "label": "Era",
        "value": "1980s"
      },
      {
        "label": "Packages",
        "value": "DIP, QFP (varies)"
      }
    ],
    "howItWorks": "Hitachi consumer mask-ROM family (HN623xx): high-density factory ROMs in products from keyboards to printers, byte-wide as a rule, pinouts per product.\n\nMask ROMs are factory-programmed - the contents are fixed at manufacture - so 'replacement' means an EPROM or EEPROM carrying the original image, usually on a small adapter that reconciles the chip-select polarities and the pinout differences."
  },
  {
    "slug": "82s123",
    "id": "82S123",
    "kind": "part",
    "category": "rom",
    "subcategory": "PROM",
    "technology": "Bipolar PROM",
    "description": "Early bipolar PROM used for lookup tables/microcode.",
    "partNumbers": [
      {
        "part": "82S123",
        "manufacturer": "Generic"
      }
    ],
    "era": "1970s",
    "organization": "32×8",
    "capacityBits": 256,
    "pinCount": 16,
    "packages": [
      "DIP-16"
    ],
    "datasheets": [
      {
        "url": "https://www.alldatasheet.com/view.jsp?Searchword=82S123"
      },
      {
        "url": "https://www.datasheetarchive.com/82S123-datasheet.html"
      }
    ],
    "replacements": [
      {
        "part": "82S23",
        "kind": "drop-in",
        "note": "open-collector sibling (123 is 3-state)"
      },
      {
        "part": "GAL16V8",
        "kind": "modern",
        "note": "absorbs small decode tables"
      },
      {
        "part": "TBP18S030",
        "kind": "drop-in",
        "note": "TI marking of the same 32×8 class"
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
      "A4",
      "A3",
      "A2",
      "A1",
      "A0",
      "D0",
      "D1",
      "GND",
      "D2",
      "D3",
      "D4",
      "D5",
      "D6",
      "D7",
      "/CE",
      "VCC"
    ],
    "specs": [
      {
        "label": "Supply voltage",
        "value": "5V"
      },
      {
        "label": "Speed",
        "value": "45ns"
      },
      {
        "label": "Era",
        "value": "1970s"
      },
      {
        "label": "Packages",
        "value": "DIP-16"
      }
    ],
    "howItWorks": "32×8 bipolar PROM (Signetics numbering): fusible-link one-time-programmable, nanosecond-fast, open-collector or 3-state depending on suffix.\n\nThe classic tiny-table part: arcade colour palettes, address decoders, state-machine microcode. Programming literally blows nickel-chromium fuses - unprogrammed bits read one way, blown bits the other, and there is no undo. Dumping and re-burning to NOS stock (or replacing with a small GAL) is standard preservation practice."
  },
  {
    "slug": "82s129",
    "id": "82S129",
    "kind": "part",
    "category": "rom",
    "subcategory": "PROM",
    "technology": "Bipolar PROM",
    "description": "Very common small PROM used for patch ROMs and lookup tables.",
    "partNumbers": [
      {
        "part": "82S129",
        "manufacturer": "Generic"
      },
      {
        "part": "N82S129",
        "manufacturer": "Generic"
      }
    ],
    "era": "late 1970s–1980s",
    "organization": "256×4",
    "capacityBits": 1024,
    "pinCount": 16,
    "packages": [
      "DIP-16"
    ],
    "datasheets": [
      {
        "url": "https://www.alldatasheet.com/view.jsp?Searchword=82S129"
      },
      {
        "url": "https://www.datasheetarchive.com/82S129-datasheet.html"
      }
    ],
    "replacements": [
      {
        "part": "82S126",
        "kind": "drop-in",
        "note": "open-collector sibling"
      },
      {
        "part": "TBP24S10",
        "kind": "drop-in",
        "note": "TI equivalent class"
      },
      {
        "part": "GAL16V8",
        "kind": "modern",
        "note": "for decode-style contents"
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
      "A0",
      "A1",
      "A2",
      "A3",
      "A4",
      "A5",
      "A6",
      "GND",
      "A7",
      "D0",
      "D1",
      "D2",
      "D3",
      "/CE2",
      "/CE1",
      "VCC"
    ],
    "specs": [
      {
        "label": "Supply voltage",
        "value": "5V"
      },
      {
        "label": "Speed",
        "value": "50ns"
      },
      {
        "label": "Era",
        "value": "late 1970s–1980s"
      },
      {
        "label": "Packages",
        "value": "DIP-16"
      }
    ],
    "howItWorks": "256×4 bipolar PROM: the other ubiquitous arcade PROM (palettes, sprite lookup, timing tables), fusible-link OTP, very fast.\n\nSame preservation story as the 82S123: dump, verify, re-burn to NOS or absorb into programmable logic. The 82S126 is its open-collector twin."
  },
  {
    "slug": "74s188",
    "id": "74S188",
    "kind": "part",
    "category": "rom",
    "subcategory": "PROM",
    "technology": "Bipolar PROM",
    "description": "Often used for microcode, glue logic, address decoding, character maps.",
    "notes": "74S188 is 32×8 (256-bit), 74S287 is 256×4 (1024-bit, different pinout). Pinout shown is for 74S188.",
    "partNumbers": [
      {
        "part": "74S188",
        "manufacturer": "Generic"
      },
      {
        "part": "74S287",
        "manufacturer": "Generic"
      },
      {
        "part": "DM54S188",
        "manufacturer": "NATIONAL SEMICONDUCTOR",
        "attested": true
      },
      {
        "part": "DM54S287",
        "manufacturer": "NATIONAL SEMICONDUCTOR",
        "attested": true
      }
    ],
    "era": "1970s–1980s",
    "organization": "32×8 / 256×4",
    "capacityBits": "256–1024",
    "pinCount": 16,
    "packages": [
      "DIP-16"
    ],
    "datasheets": [
      {
        "url": "https://www.alldatasheet.com/view.jsp?Searchword=74S188"
      },
      {
        "url": "https://www.datasheetarchive.com/74S188-datasheet.html"
      }
    ],
    "replacements": [
      {
        "part": "74S288",
        "kind": "drop-in",
        "note": "3-state sibling"
      },
      {
        "part": "82S123",
        "kind": "drop-in",
        "note": "Signetics equivalent (3-state)"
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
        "source": "ic_database: NATIONAL SEMICONDUCTOR Memory Databook (1990)"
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
        "source": "ic_database: NATIONAL SEMICONDUCTOR Memory Databook (1990)"
      }
    },
    "pinout": [
      "Q0",
      "Q1",
      "Q2",
      "Q3",
      "Q4",
      "Q5",
      "Q6",
      "GND",
      "Q7",
      "A0",
      "A1",
      "A2",
      "A3",
      "A4",
      "/G",
      "VCC"
    ],
    "specs": [
      {
        "label": "Supply voltage",
        "value": "4.5–5.5 V"
      },
      {
        "label": "Speed",
        "value": "35–50ns"
      },
      {
        "label": "Era",
        "value": "1970s–1980s"
      },
      {
        "label": "Packages",
        "value": "DIP-16"
      }
    ],
    "howItWorks": "32×8 bipolar PROM in the 74-series numbering (open-collector; the 74S288 is its 3-state twin) - electrically the 82S23/82S123 class under another name.\n\nMicrocode, character snippets, decode tables in TTL-era designs; fusible-link OTP with all the same handling rules.",
    "corpusKey": "74S188",
    "citations": [
      {
        "id": "1990_Memory_Databook",
        "title": "Memory Databook",
        "publisher": "NATIONAL SEMICONDUCTOR",
        "year": 1990,
        "part": "DM54S188"
      },
      {
        "id": "1990_Memory_Databook",
        "title": "Memory Databook",
        "publisher": "NATIONAL SEMICONDUCTOR",
        "year": 1990,
        "part": "DM54S287"
      }
    ]
  },
  {
    "slug": "74s471",
    "id": "74S471",
    "kind": "part",
    "category": "rom",
    "subcategory": "PROM",
    "technology": "Bipolar PROM",
    "description": "Often used in glue-logic roles.",
    "partNumbers": [
      {
        "part": "74S471",
        "manufacturer": "Generic"
      }
    ],
    "era": "1970s–1980s",
    "organization": "256×8",
    "capacityBits": 2048,
    "pinCount": 20,
    "packages": [
      "DIP-20"
    ],
    "datasheets": [
      {
        "url": "https://www.alldatasheet.com/view.jsp?Searchword=74S471"
      },
      {
        "url": "https://www.datasheetarchive.com/74S471-datasheet.html"
      }
    ],
    "replacements": [
      {
        "part": "82S135",
        "kind": "functional",
        "note": "256×8 class equivalent"
      },
      {
        "part": "GAL16V8",
        "kind": "modern",
        "note": "for logic-shaped contents"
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
      "A7",
      "A6",
      "A5",
      "A4",
      "A3",
      "A2",
      "A1",
      "A0",
      "D0",
      "GND",
      "D1",
      "D2",
      "D3",
      "D4",
      "D5",
      "D6",
      "D7",
      "/CE1",
      "/CE2",
      "VCC"
    ],
    "specs": [
      {
        "label": "Supply voltage",
        "value": "5V"
      },
      {
        "label": "Speed",
        "value": "45ns"
      },
      {
        "label": "Era",
        "value": "1970s–1980s"
      },
      {
        "label": "Packages",
        "value": "DIP-20"
      }
    ],
    "howItWorks": "256×8 bipolar PROM, 3-state outputs - a byte-wide fast table for microcode and glue mapping in the 74-numbering PROM line.\n\nOTP fusible-link; dump-and-preserve as with all bipolar PROMs."
  },
  {
    "slug": "mb7052",
    "id": "MB7052",
    "kind": "part",
    "category": "rom",
    "subcategory": "PROM",
    "technology": "PROM",
    "description": "PROM families commonly found in terminals/industrial hardware.",
    "notes": "Fujitsu bipolar PROMs. MB7052 is 256×4, MB7053 is 512×4. Similar to 82S129/82S131.",
    "partNumbers": [
      {
        "part": "MB7052",
        "manufacturer": "Fujitsu"
      },
      {
        "part": "MB7052",
        "manufacturer": "Spansion"
      },
      {
        "part": "MB7053",
        "manufacturer": "Fujitsu"
      },
      {
        "part": "MB7053",
        "manufacturer": "Spansion"
      }
    ],
    "era": "1970s–1980s",
    "organization": "varies",
    "capacityBits": "256–1024",
    "pinCount": 16,
    "packages": [
      "DIP-16"
    ],
    "datasheets": [
      {
        "url": "https://www.alldatasheet.com/view.jsp?Searchword=MB7052"
      },
      {
        "url": "https://www.datasheetarchive.com/MB7052-datasheet.html"
      }
    ],
    "replacements": [
      {
        "part": "82S129",
        "kind": "functional",
        "note": "for the 256×4 class"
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
        "value": "5V"
      },
      {
        "label": "Speed",
        "value": "45–60ns"
      },
      {
        "label": "Era",
        "value": "1970s–1980s"
      },
      {
        "label": "Packages",
        "value": "DIP-16"
      }
    ],
    "howItWorks": "Fujitsu bipolar PROM family (MB70xx): vendor numbering over the standard small-PROM classes (MB7052 ≈ 256×4 class), found across terminals, industrial boards and Japanese arcade hardware.\n\nIdentify the organisation from the datasheet, then treat as the corresponding 82S-class part."
  },
  {
    "slug": "2816",
    "id": "2816",
    "kind": "part",
    "category": "rom",
    "subcategory": "EEPROM",
    "technology": "EEPROM",
    "description": "Early byte/page erasable EEPROMs; useful for config/NVRAM roles.",
    "partNumbers": [
      {
        "part": "2816",
        "manufacturer": "Generic"
      },
      {
        "part": "i2816",
        "manufacturer": "Intel"
      },
      {
        "part": "D2816",
        "manufacturer": "Intel"
      },
      {
        "part": "C2816",
        "manufacturer": "Intel"
      },
      {
        "part": "P2816",
        "manufacturer": "Intel"
      },
      {
        "part": "AM2816",
        "manufacturer": "AMD"
      },
      {
        "part": "AM2816",
        "manufacturer": "Spansion"
      },
      {
        "part": "MBM2816",
        "manufacturer": "Fujitsu"
      },
      {
        "part": "MBM2816",
        "manufacturer": "Spansion"
      },
      {
        "part": "HN2816",
        "manufacturer": "Hitachi"
      },
      {
        "part": "HN2816",
        "manufacturer": "Renesas"
      },
      {
        "part": "UPD2816",
        "manufacturer": "NEC"
      },
      {
        "part": "UPD2816",
        "manufacturer": "Renesas"
      },
      {
        "part": "M2816",
        "manufacturer": "SGS-Thomson"
      },
      {
        "part": "M2816",
        "manufacturer": "STMicroelectronics"
      },
      {
        "part": "TMS2816",
        "manufacturer": "Texas Instruments"
      },
      {
        "part": "TMM2816",
        "manufacturer": "Toshiba"
      },
      {
        "part": "NMC2816",
        "manufacturer": "National Semiconductor"
      },
      {
        "part": "NMC2816",
        "manufacturer": "Texas Instruments"
      },
      {
        "part": "M5L2816",
        "manufacturer": "Mitsubishi"
      },
      {
        "part": "M5L2816",
        "manufacturer": "Renesas"
      },
      {
        "part": "X2816",
        "manufacturer": "Generic"
      },
      {
        "part": "28C16",
        "manufacturer": "Generic"
      },
      {
        "part": "AT28C16",
        "manufacturer": "Atmel"
      },
      {
        "part": "AT28C16",
        "manufacturer": "Microchip"
      },
      {
        "part": "X28C16",
        "manufacturer": "Xicor"
      },
      {
        "part": "X28C16",
        "manufacturer": "Intersil"
      },
      {
        "part": "X28C16",
        "manufacturer": "Renesas"
      },
      {
        "part": "CAT28C16",
        "manufacturer": "Catalyst"
      },
      {
        "part": "CAT28C16",
        "manufacturer": "ON Semiconductor"
      },
      {
        "part": "W28C16",
        "manufacturer": "Winbond"
      },
      {
        "part": "SST28C16",
        "manufacturer": "SST"
      },
      {
        "part": "SST28C16",
        "manufacturer": "Microchip"
      },
      {
        "part": "MX28C16",
        "manufacturer": "Macronix"
      },
      {
        "part": "M28C16",
        "manufacturer": "SGS-Thomson"
      },
      {
        "part": "M28C16",
        "manufacturer": "STMicroelectronics"
      },
      {
        "part": "HN28C16",
        "manufacturer": "Hitachi"
      },
      {
        "part": "HN28C16",
        "manufacturer": "Renesas"
      }
    ],
    "era": "early–late 1980s",
    "organization": "2K×8",
    "capacityBits": 16384,
    "pinCount": 24,
    "packages": [
      "DIP-24"
    ],
    "datasheets": [
      {
        "url": "https://www.alldatasheet.com/view.jsp?Searchword=2816"
      },
      {
        "url": "https://www.datasheetarchive.com/2816-datasheet.html"
      }
    ],
    "replacements": [
      {
        "part": "28C16",
        "kind": "drop-in",
        "note": "the modern single-supply part"
      },
      {
        "part": "2716",
        "kind": "functional",
        "note": "read-only stand-in"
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
      "A7",
      "A6",
      "A5",
      "A4",
      "A3",
      "A2",
      "A1",
      "A0",
      "D0",
      "D1",
      "D2",
      "GND",
      "D3",
      "D4",
      "D5",
      "D6",
      "D7",
      "/OE",
      "A10",
      "/CE",
      "/WE",
      "A9",
      "A8",
      "VCC"
    ],
    "specs": [
      {
        "label": "Supply voltage",
        "value": "5V"
      },
      {
        "label": "Programming voltage",
        "value": "none (in-system writes)"
      },
      {
        "label": "Speed",
        "value": "100–300ns"
      },
      {
        "label": "Era",
        "value": "early–late 1980s"
      },
      {
        "label": "Packages",
        "value": "DIP-24"
      }
    ],
    "howItWorks": "2K×8 EEPROM - the electrically-erasable 2716: same read pinout, but writes happen in-circuit at 5 V (early parts wanted a 21 V write rail; the 2816A went single-supply).\n\nAs an EEPROM it erases and writes in-circuit at 5 V: byte writes (and page writes on most parts) take a few milliseconds each, with /WE-controlled cycles and polling (DATA toggle or /DATA7) to detect completion. Later parts add software data protection - a magic address sequence - to guard against accidental writes at power-up.\n\nConfig storage and patchable firmware in industrial gear; today mostly displaced by the 28C16."
  },
  {
    "slug": "2864",
    "id": "2864",
    "kind": "part",
    "category": "rom",
    "subcategory": "EEPROM",
    "technology": "EEPROM",
    "description": "Popular as ROM replacement for 2764 class; page-write behavior varies.",
    "partNumbers": [
      {
        "part": "2864",
        "manufacturer": "Generic"
      },
      {
        "part": "i2864",
        "manufacturer": "Intel"
      },
      {
        "part": "D2864",
        "manufacturer": "Intel"
      },
      {
        "part": "C2864",
        "manufacturer": "Intel"
      },
      {
        "part": "P2864",
        "manufacturer": "Intel"
      },
      {
        "part": "AM2864",
        "manufacturer": "AMD"
      },
      {
        "part": "AM2864",
        "manufacturer": "Spansion"
      },
      {
        "part": "MBM2864",
        "manufacturer": "Fujitsu"
      },
      {
        "part": "MBM2864",
        "manufacturer": "Spansion"
      },
      {
        "part": "HN2864",
        "manufacturer": "Hitachi"
      },
      {
        "part": "HN2864",
        "manufacturer": "Renesas"
      },
      {
        "part": "UPD2864",
        "manufacturer": "NEC"
      },
      {
        "part": "UPD2864",
        "manufacturer": "Renesas"
      },
      {
        "part": "M2864",
        "manufacturer": "SGS-Thomson"
      },
      {
        "part": "M2864",
        "manufacturer": "STMicroelectronics"
      },
      {
        "part": "TMS2864",
        "manufacturer": "Texas Instruments"
      },
      {
        "part": "TMM2864",
        "manufacturer": "Toshiba"
      },
      {
        "part": "NMC2864",
        "manufacturer": "National Semiconductor"
      },
      {
        "part": "NMC2864",
        "manufacturer": "Texas Instruments"
      },
      {
        "part": "M5L2864",
        "manufacturer": "Mitsubishi"
      },
      {
        "part": "M5L2864",
        "manufacturer": "Renesas"
      },
      {
        "part": "X2864",
        "manufacturer": "Generic"
      },
      {
        "part": "28C64",
        "manufacturer": "Generic"
      },
      {
        "part": "AT28C64",
        "manufacturer": "Atmel"
      },
      {
        "part": "AT28C64",
        "manufacturer": "Microchip"
      },
      {
        "part": "X28C64",
        "manufacturer": "Xicor"
      },
      {
        "part": "X28C64",
        "manufacturer": "Intersil"
      },
      {
        "part": "X28C64",
        "manufacturer": "Renesas"
      },
      {
        "part": "CAT28C64",
        "manufacturer": "Catalyst"
      },
      {
        "part": "CAT28C64",
        "manufacturer": "ON Semiconductor"
      },
      {
        "part": "W28C64",
        "manufacturer": "Winbond"
      },
      {
        "part": "SST28C64",
        "manufacturer": "SST"
      },
      {
        "part": "SST28C64",
        "manufacturer": "Microchip"
      },
      {
        "part": "MX28C64",
        "manufacturer": "Macronix"
      },
      {
        "part": "M28C64",
        "manufacturer": "SGS-Thomson"
      },
      {
        "part": "M28C64",
        "manufacturer": "STMicroelectronics"
      },
      {
        "part": "HN28C64",
        "manufacturer": "Hitachi"
      },
      {
        "part": "HN28C64",
        "manufacturer": "Renesas"
      },
      {
        "part": "µPD28C64",
        "manufacturer": "NEC",
        "attested": true
      }
    ],
    "era": "mid–late 1980s",
    "organization": "8K×8",
    "capacityBits": 65536,
    "pinCount": 28,
    "packages": [
      "DIP-28",
      "PLCC"
    ],
    "datasheets": [
      {
        "url": "https://www.alldatasheet.com/view.jsp?Searchword=2864"
      },
      {
        "url": "https://www.datasheetarchive.com/2864-datasheet.html"
      }
    ],
    "replacements": [
      {
        "part": "28C64",
        "kind": "drop-in",
        "note": "the common modern marking"
      },
      {
        "part": "AT28HC64",
        "kind": "drop-in",
        "note": "fast variant"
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
        "source": "ic_database: NEC Memory Products Volume 2 SRAMs ASMs EEPROMs (1993); SEEQ Data Book (1990)"
      },
      "specs": {
        "status": "unconfirmed",
        "confidence": "high",
        "source": "ic_database: SEEQ Data Book (1990); NEC Memory Products Volume 2 SRAMs ASMs EEPROMs (1993)"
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
        "source": "ic_database: SEEQ Data Book (1990); NEC Memory Products Volume 2 SRAMs ASMs EEPROMs (1993)"
      }
    },
    "pinout": [
      "NC",
      "A12",
      "A7",
      "A6",
      "A5",
      "A4",
      "A3",
      "A2",
      "A1",
      "A0",
      "D0",
      "D1",
      "D2",
      "GND",
      "D3",
      "D4",
      "D5",
      "D6",
      "D7",
      "/CE",
      "A10",
      "/OE",
      "A11",
      "A9",
      "A8",
      "NC",
      "/WE",
      "VCC"
    ],
    "specs": [
      {
        "label": "Supply voltage",
        "value": "4.5–5.5 V"
      },
      {
        "label": "Programming voltage",
        "value": "none (in-system writes)"
      },
      {
        "label": "Speed",
        "value": "100–300ns"
      },
      {
        "label": "Era",
        "value": "mid–late 1980s"
      },
      {
        "label": "Packages",
        "value": "DIP-28, PLCC"
      }
    ],
    "howItWorks": "8K×8 EEPROM in the 2764 socket: reads like the EPROM, writes in-circuit.\n\nAs an EEPROM it erases and writes in-circuit at 5 V: byte writes (and page writes on most parts) take a few milliseconds each, with /WE-controlled cycles and polling (DATA toggle or /DATA7) to detect completion. Later parts add software data protection - a magic address sequence - to guard against accidental writes at power-up. Page-write details vary by vendor generation - some early 2864s emulate byte-write only.\n\nThe classic 'ROM you can update in the field' for 2764-class sockets.",
    "corpusKey": "2864",
    "citations": [
      {
        "id": "1990_SEEQ_Data_Book",
        "title": "SEEQ Data Book",
        "publisher": "SEEQ",
        "year": 1990,
        "part": "2864"
      },
      {
        "id": "1990_SEEQ_Data_Book",
        "title": "SEEQ Data Book",
        "publisher": "SEEQ",
        "year": 1990,
        "part": "28C64"
      },
      {
        "id": "1993_NEC_Memory_Products_Volume_2_SRAMs_ASMs_EEPROMs",
        "title": "NEC Memory Products Volume 2 SRAMs ASMs EEPROMs",
        "publisher": "NEC",
        "year": 1993,
        "part": "µPD28C64"
      }
    ]
  },
  {
    "slug": "28c128",
    "id": "28C128",
    "kind": "part",
    "category": "rom",
    "subcategory": "EEPROM",
    "technology": "EEPROM",
    "description": "Writable firmware; pin-compatible family for many designs.",
    "partNumbers": [
      {
        "part": "28C128",
        "manufacturer": "Generic"
      },
      {
        "part": "AT28C128",
        "manufacturer": "Atmel"
      },
      {
        "part": "AT28C128",
        "manufacturer": "Microchip"
      },
      {
        "part": "X28C128",
        "manufacturer": "Xicor"
      },
      {
        "part": "X28C128",
        "manufacturer": "Intersil"
      },
      {
        "part": "X28C128",
        "manufacturer": "Renesas"
      },
      {
        "part": "CAT28C128",
        "manufacturer": "Catalyst"
      },
      {
        "part": "CAT28C128",
        "manufacturer": "ON Semiconductor"
      },
      {
        "part": "W28C128",
        "manufacturer": "Winbond"
      },
      {
        "part": "SST28C128",
        "manufacturer": "SST"
      },
      {
        "part": "SST28C128",
        "manufacturer": "Microchip"
      },
      {
        "part": "MX28C128",
        "manufacturer": "Macronix"
      },
      {
        "part": "M28C128",
        "manufacturer": "SGS-Thomson"
      },
      {
        "part": "M28C128",
        "manufacturer": "STMicroelectronics"
      },
      {
        "part": "HN28C128",
        "manufacturer": "Hitachi"
      },
      {
        "part": "HN28C128",
        "manufacturer": "Renesas"
      }
    ],
    "era": "late 1980s",
    "organization": "16K×8",
    "capacityBits": 131072,
    "pinCount": 28,
    "packages": [
      "DIP-28",
      "PLCC"
    ],
    "datasheets": [
      {
        "url": "https://www.alldatasheet.com/view.jsp?Searchword=28C128"
      },
      {
        "url": "https://www.datasheetarchive.com/28C128-datasheet.html"
      }
    ],
    "replacements": [
      {
        "part": "28C256",
        "kind": "functional",
        "note": "the far more common size, often jumperable into the socket"
      },
      {
        "part": "27C128",
        "kind": "functional",
        "note": "read-only stand-in"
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
      "A12",
      "A7",
      "A6",
      "A5",
      "A4",
      "A3",
      "A2",
      "A1",
      "A0",
      "D0",
      "D1",
      "D2",
      "GND",
      "D3",
      "D4",
      "D5",
      "D6",
      "D7",
      "/CE",
      "A10",
      "/OE",
      "A11",
      "A9",
      "A8",
      "A13",
      "/WE",
      "VCC"
    ],
    "specs": [
      {
        "label": "Supply voltage",
        "value": "5V"
      },
      {
        "label": "Programming voltage",
        "value": "none (in-system writes)"
      },
      {
        "label": "Speed",
        "value": "100–200ns"
      },
      {
        "label": "Era",
        "value": "late 1980s"
      },
      {
        "label": "Packages",
        "value": "DIP-28, PLCC"
      }
    ],
    "howItWorks": "16K×8 EEPROM in the 27128 footprint: field-writable firmware with the standard EEPROM write protocol.\n\nAs an EEPROM it erases and writes in-circuit at 5 V: byte writes (and page writes on most parts) take a few milliseconds each, with /WE-controlled cycles and polling (DATA toggle or /DATA7) to detect completion. Later parts add software data protection - a magic address sequence - to guard against accidental writes at power-up."
  },
  {
    "slug": "28c256",
    "id": "28C256",
    "kind": "part",
    "category": "rom",
    "subcategory": "EEPROM",
    "technology": "EEPROM",
    "description": "Often used as reflashable ROM; typically page-write.",
    "partNumbers": [
      {
        "part": "28C256",
        "manufacturer": "Generic"
      },
      {
        "part": "AT28C256",
        "manufacturer": "Atmel"
      },
      {
        "part": "AT28C256",
        "manufacturer": "Microchip"
      },
      {
        "part": "X28C256",
        "manufacturer": "Xicor"
      },
      {
        "part": "X28C256",
        "manufacturer": "Intersil"
      },
      {
        "part": "X28C256",
        "manufacturer": "Renesas"
      },
      {
        "part": "CAT28C256",
        "manufacturer": "Catalyst"
      },
      {
        "part": "CAT28C256",
        "manufacturer": "ON Semiconductor"
      },
      {
        "part": "W28C256",
        "manufacturer": "Winbond"
      },
      {
        "part": "SST28C256",
        "manufacturer": "SST"
      },
      {
        "part": "SST28C256",
        "manufacturer": "Microchip"
      },
      {
        "part": "MX28C256",
        "manufacturer": "Macronix"
      },
      {
        "part": "M28C256",
        "manufacturer": "SGS-Thomson"
      },
      {
        "part": "M28C256",
        "manufacturer": "STMicroelectronics"
      },
      {
        "part": "HN28C256",
        "manufacturer": "Hitachi"
      },
      {
        "part": "HN28C256",
        "manufacturer": "Renesas"
      },
      {
        "part": "µPD28C256",
        "manufacturer": "NEC",
        "attested": true
      },
      {
        "part": "KM28C256",
        "manufacturer": "SAMSUNG",
        "attested": true
      }
    ],
    "era": "late 1980s",
    "organization": "32K×8",
    "capacityBits": 262144,
    "pinCount": 28,
    "packages": [
      "DIP-28",
      "PLCC"
    ],
    "datasheets": [
      {
        "url": "https://ww1.microchip.com/downloads/en/DeviceDoc/doc0006.pdf"
      },
      {
        "url": "https://www.alldatasheet.com/view.jsp?Searchword=28C256"
      },
      {
        "url": "https://www.datasheetarchive.com/28C256-datasheet.html"
      }
    ],
    "replacements": [
      {
        "part": "AT28C256",
        "kind": "drop-in",
        "note": "the canonical manufacturer part"
      },
      {
        "part": "27C256",
        "kind": "functional",
        "note": "read-only equivalent"
      },
      {
        "part": "SST39SF010 + adapter",
        "kind": "modern",
        "note": "flash alternative with sector-erase discipline"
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
        "confidence": "high",
        "source": "ic_database: NEC Memory Products Volume 2 SRAMs ASMs EEPROMs (1993); SEEQ Data Book (1990); Samsung MOS Memory EEPROM Mask ROM (1993)"
      },
      "specs": {
        "status": "unconfirmed",
        "confidence": "high",
        "source": "ic_database: NEC Memory Products Volume 2 SRAMs ASMs EEPROMs (1993); SEEQ Data Book (1990); Samsung MOS Memory EEPROM Mask ROM (1993)"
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
        "source": "ic_database: NEC Memory Products Volume 2 SRAMs ASMs EEPROMs (1993); SEEQ Data Book (1990); Samsung MOS Memory EEPROM Mask ROM (1993)"
      }
    },
    "pinout": [
      "A14",
      "A12",
      "A7",
      "A6",
      "A5",
      "A4",
      "A3",
      "A2",
      "A1",
      "A0",
      "D0",
      "D1",
      "D2",
      "GND",
      "D3",
      "D4",
      "D5",
      "D6",
      "D7",
      "/CE",
      "A10",
      "/OE",
      "A11",
      "A9",
      "A8",
      "A13",
      "/WE",
      "VCC"
    ],
    "specs": [
      {
        "label": "Supply voltage",
        "value": "4.5–5.5 V"
      },
      {
        "label": "Programming voltage",
        "value": "none (in-system writes)"
      },
      {
        "label": "Speed",
        "value": "100–200ns"
      },
      {
        "label": "Era",
        "value": "late 1980s"
      },
      {
        "label": "Packages",
        "value": "DIP-28, PLCC"
      }
    ],
    "howItWorks": "32K×8 EEPROM - the beloved development ROM: 27256-compatible reads, in-circuit 5 V writes with 64-byte page mode, software data protection, ~10k-100k write endurance.\n\nAs an EEPROM it erases and writes in-circuit at 5 V: byte writes (and page writes on most parts) take a few milliseconds each, with /WE-controlled cycles and polling (DATA toggle or /DATA7) to detect completion. Later parts add software data protection - a magic address sequence - to guard against accidental writes at power-up.\n\nThe homebrew-computer community's default 'ROM' (Ben Eater-style builds included): burn, test, re-burn in seconds without UV. Atmel's AT28C256 is the canonical part.",
    "corpusKey": "28C256",
    "citations": [
      {
        "id": "1990_SEEQ_Data_Book",
        "title": "SEEQ Data Book",
        "publisher": "SEEQ",
        "year": 1990,
        "part": "28C256"
      },
      {
        "id": "1993_NEC_Memory_Products_Volume_2_SRAMs_ASMs_EEPROMs",
        "title": "NEC Memory Products Volume 2 SRAMs ASMs EEPROMs",
        "publisher": "NEC",
        "year": 1993,
        "part": "µPD28C256"
      },
      {
        "id": "1993_Samsung_MOS_Memory_EEPROM_Mask_ROM",
        "title": "Samsung MOS Memory EEPROM Mask ROM",
        "publisher": "SAMSUNG",
        "year": 1993,
        "part": "KM28C256"
      }
    ]
  },
  {
    "slug": "28c512",
    "id": "28C512",
    "kind": "part",
    "category": "rom",
    "subcategory": "EEPROM",
    "technology": "EEPROM",
    "description": "Larger writable storage; page-write handling often required.",
    "partNumbers": [
      {
        "part": "28C512",
        "manufacturer": "Generic"
      },
      {
        "part": "AT28C512",
        "manufacturer": "Atmel"
      },
      {
        "part": "AT28C512",
        "manufacturer": "Microchip"
      },
      {
        "part": "X28C512",
        "manufacturer": "Xicor"
      },
      {
        "part": "X28C512",
        "manufacturer": "Intersil"
      },
      {
        "part": "X28C512",
        "manufacturer": "Renesas"
      },
      {
        "part": "CAT28C512",
        "manufacturer": "Catalyst"
      },
      {
        "part": "CAT28C512",
        "manufacturer": "ON Semiconductor"
      },
      {
        "part": "W28C512",
        "manufacturer": "Winbond"
      },
      {
        "part": "SST28C512",
        "manufacturer": "SST"
      },
      {
        "part": "SST28C512",
        "manufacturer": "Microchip"
      },
      {
        "part": "MX28C512",
        "manufacturer": "Macronix"
      },
      {
        "part": "M28C512",
        "manufacturer": "SGS-Thomson"
      },
      {
        "part": "M28C512",
        "manufacturer": "STMicroelectronics"
      },
      {
        "part": "HN28C512",
        "manufacturer": "Hitachi"
      },
      {
        "part": "HN28C512",
        "manufacturer": "Renesas"
      }
    ],
    "era": "late 1980s",
    "organization": "64K×8",
    "capacityBits": 524288,
    "pinCount": 28,
    "packages": [
      "DIP-28",
      "PLCC"
    ],
    "datasheets": [
      {
        "url": "https://www.alldatasheet.com/view.jsp?Searchword=28C512"
      },
      {
        "url": "https://www.datasheetarchive.com/28C512-datasheet.html"
      }
    ],
    "replacements": [
      {
        "part": "28C256",
        "kind": "functional",
        "note": "half density, far more available"
      },
      {
        "part": "SST39SF-class flash",
        "kind": "modern",
        "note": "with write-protocol differences"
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
      "A15",
      "A12",
      "A7",
      "A6",
      "A5",
      "A4",
      "A3",
      "A2",
      "A1",
      "A0",
      "D0",
      "D1",
      "D2",
      "GND",
      "D3",
      "D4",
      "D5",
      "D6",
      "D7",
      "/CE",
      "A10",
      "/OE",
      "A11",
      "A9",
      "A8",
      "A13",
      "A14",
      "VCC"
    ],
    "specs": [
      {
        "label": "Supply voltage",
        "value": "5V"
      },
      {
        "label": "Programming voltage",
        "value": "none (in-system writes)"
      },
      {
        "label": "Speed",
        "value": "100–200ns"
      },
      {
        "label": "Era",
        "value": "late 1980s"
      },
      {
        "label": "Packages",
        "value": "DIP-28, PLCC"
      }
    ],
    "howItWorks": "64K×8 EEPROM in the 27512-class footprint: page-write, data polling, software protection.\n\nAs an EEPROM it erases and writes in-circuit at 5 V: byte writes (and page writes on most parts) take a few milliseconds each, with /WE-controlled cycles and polling (DATA toggle or /DATA7) to detect completion. Later parts add software data protection - a magic address sequence - to guard against accidental writes at power-up."
  },
  {
    "slug": "28c010",
    "id": "28C010",
    "kind": "part",
    "category": "rom",
    "subcategory": "EEPROM",
    "technology": "EEPROM",
    "description": "1Mbit EEPROM for larger firmware storage.",
    "partNumbers": [
      {
        "part": "28C010",
        "manufacturer": "Generic"
      },
      {
        "part": "AT28C010",
        "manufacturer": "Atmel"
      },
      {
        "part": "AT28C010",
        "manufacturer": "Microchip"
      },
      {
        "part": "X28C010",
        "manufacturer": "Xicor"
      },
      {
        "part": "X28C010",
        "manufacturer": "Intersil"
      },
      {
        "part": "X28C010",
        "manufacturer": "Renesas"
      },
      {
        "part": "CAT28C010",
        "manufacturer": "Catalyst"
      },
      {
        "part": "CAT28C010",
        "manufacturer": "ON Semiconductor"
      },
      {
        "part": "W28C010",
        "manufacturer": "Winbond"
      },
      {
        "part": "SST28C010",
        "manufacturer": "SST"
      },
      {
        "part": "SST28C010",
        "manufacturer": "Microchip"
      },
      {
        "part": "MX28C010",
        "manufacturer": "Macronix"
      },
      {
        "part": "M28C010",
        "manufacturer": "SGS-Thomson"
      },
      {
        "part": "M28C010",
        "manufacturer": "STMicroelectronics"
      },
      {
        "part": "HN28C010",
        "manufacturer": "Hitachi"
      },
      {
        "part": "HN28C010",
        "manufacturer": "Renesas"
      }
    ],
    "era": "late 1980s–early 1990s",
    "organization": "128K×8",
    "capacityBits": 1048576,
    "pinCount": 32,
    "packages": [
      "DIP-32",
      "PLCC"
    ],
    "datasheets": [
      {
        "url": "https://www.alldatasheet.com/view.jsp?Searchword=28C010"
      },
      {
        "url": "https://www.datasheetarchive.com/28C010-datasheet.html"
      }
    ],
    "replacements": [
      {
        "part": "AT28C010",
        "kind": "drop-in",
        "note": "canonical marking"
      },
      {
        "part": "SST39SF010",
        "kind": "modern",
        "note": "flash; different erase model"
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
      "A16",
      "A15",
      "A12",
      "A7",
      "A6",
      "A5",
      "A4",
      "A3",
      "A2",
      "A1",
      "A0",
      "D0",
      "D1",
      "D2",
      "GND",
      "D3",
      "D4",
      "D5",
      "D6",
      "D7",
      "/CE",
      "A10",
      "/OE",
      "A11",
      "A9",
      "A8",
      "A13",
      "A14",
      "NC",
      "/WE",
      "VCC"
    ],
    "specs": [
      {
        "label": "Supply voltage",
        "value": "5V"
      },
      {
        "label": "Programming voltage",
        "value": "none (in-system writes)"
      },
      {
        "label": "Speed",
        "value": "100–200ns"
      },
      {
        "label": "Era",
        "value": "late 1980s–early 1990s"
      },
      {
        "label": "Packages",
        "value": "DIP-32, PLCC"
      }
    ],
    "howItWorks": "1 Mbit (128K×8) EEPROM: 32-pin, page-write with polling, the field-updatable sibling of the 27C010.\n\nAs an EEPROM it erases and writes in-circuit at 5 V: byte writes (and page writes on most parts) take a few milliseconds each, with /WE-controlled cycles and polling (DATA toggle or /DATA7) to detect completion. Later parts add software data protection - a magic address sequence - to guard against accidental writes at power-up."
  },
  {
    "slug": "28c020",
    "id": "28C020",
    "kind": "part",
    "category": "rom",
    "subcategory": "EEPROM",
    "technology": "EEPROM",
    "description": "2Mbit EEPROM for larger firmware applications.",
    "partNumbers": [
      {
        "part": "28C020",
        "manufacturer": "Generic"
      },
      {
        "part": "AT28C020",
        "manufacturer": "Atmel"
      },
      {
        "part": "AT28C020",
        "manufacturer": "Microchip"
      },
      {
        "part": "X28C020",
        "manufacturer": "Xicor"
      },
      {
        "part": "X28C020",
        "manufacturer": "Intersil"
      },
      {
        "part": "X28C020",
        "manufacturer": "Renesas"
      },
      {
        "part": "CAT28C020",
        "manufacturer": "Catalyst"
      },
      {
        "part": "CAT28C020",
        "manufacturer": "ON Semiconductor"
      },
      {
        "part": "W28C020",
        "manufacturer": "Winbond"
      },
      {
        "part": "SST28C020",
        "manufacturer": "SST"
      },
      {
        "part": "SST28C020",
        "manufacturer": "Microchip"
      },
      {
        "part": "MX28C020",
        "manufacturer": "Macronix"
      },
      {
        "part": "M28C020",
        "manufacturer": "SGS-Thomson"
      },
      {
        "part": "M28C020",
        "manufacturer": "STMicroelectronics"
      },
      {
        "part": "HN28C020",
        "manufacturer": "Hitachi"
      },
      {
        "part": "HN28C020",
        "manufacturer": "Renesas"
      }
    ],
    "era": "late 1980s–early 1990s",
    "organization": "256K×8",
    "capacityBits": 2097152,
    "pinCount": 32,
    "packages": [
      "DIP-32",
      "PLCC"
    ],
    "datasheets": [
      {
        "url": "https://www.alldatasheet.com/view.jsp?Searchword=28C020"
      },
      {
        "url": "https://www.datasheetarchive.com/28C020-datasheet.html"
      }
    ],
    "replacements": [
      {
        "part": "SST39SF020",
        "kind": "modern",
        "note": "flash equivalent capacity"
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
      "A16",
      "A15",
      "A12",
      "A7",
      "A6",
      "A5",
      "A4",
      "A3",
      "A2",
      "A1",
      "A0",
      "D0",
      "D1",
      "D2",
      "GND",
      "D3",
      "D4",
      "D5",
      "D6",
      "D7",
      "/CE",
      "A10",
      "/OE",
      "A11",
      "A9",
      "A8",
      "A13",
      "A14",
      "A17",
      "/WE",
      "VCC"
    ],
    "specs": [
      {
        "label": "Supply voltage",
        "value": "5V"
      },
      {
        "label": "Programming voltage",
        "value": "none (in-system writes)"
      },
      {
        "label": "Speed",
        "value": "100–200ns"
      },
      {
        "label": "Era",
        "value": "late 1980s–early 1990s"
      },
      {
        "label": "Packages",
        "value": "DIP-32, PLCC"
      }
    ],
    "howItWorks": "2 Mbit (256K×8) EEPROM continuing the 32-pin ladder.\n\nAs an EEPROM it erases and writes in-circuit at 5 V: byte writes (and page writes on most parts) take a few milliseconds each, with /WE-controlled cycles and polling (DATA toggle or /DATA7) to detect completion. Later parts add software data protection - a magic address sequence - to guard against accidental writes at power-up."
  },
  {
    "slug": "at28c040",
    "id": "AT28C040",
    "kind": "part",
    "category": "rom",
    "subcategory": "EEPROM",
    "technology": "EEPROM",
    "description": "4Mbit EEPROM for BIOS and large firmware storage.",
    "partNumbers": [
      {
        "part": "AT28C040",
        "manufacturer": "Atmel"
      },
      {
        "part": "AT28C040",
        "manufacturer": "Microchip"
      }
    ],
    "era": "early 1990s",
    "organization": "512K×8",
    "capacityBits": 4194304,
    "pinCount": 32,
    "packages": [
      "DIP-32",
      "PLCC"
    ],
    "datasheets": [
      {
        "url": "https://www.alldatasheet.com/view.jsp?Searchword=AT28C040"
      },
      {
        "url": "https://www.datasheetarchive.com/AT28C040-datasheet.html"
      }
    ],
    "replacements": [
      {
        "part": "SST39SF040",
        "kind": "modern",
        "note": "flash; sector-erase instead of byte-rewrite"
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
      "A16",
      "A15",
      "A12",
      "A7",
      "A6",
      "A5",
      "A4",
      "A3",
      "A2",
      "A1",
      "A0",
      "D0",
      "D1",
      "D2",
      "GND",
      "D3",
      "D4",
      "D5",
      "D6",
      "D7",
      "/CE",
      "A10",
      "/OE",
      "A11",
      "A9",
      "A8",
      "A13",
      "A14",
      "A17",
      "A18",
      "VCC"
    ],
    "specs": [
      {
        "label": "Supply voltage",
        "value": "5V"
      },
      {
        "label": "Programming voltage",
        "value": "none (in-system writes)"
      },
      {
        "label": "Speed",
        "value": "100–200ns"
      },
      {
        "label": "Era",
        "value": "early 1990s"
      },
      {
        "label": "Packages",
        "value": "DIP-32, PLCC"
      }
    ],
    "howItWorks": "Atmel's 4 Mbit (512K×8) EEPROM - the top of the parallel-EEPROM line before flash took over entirely.\n\nAs an EEPROM it erases and writes in-circuit at 5 V: byte writes (and page writes on most parts) take a few milliseconds each, with /WE-controlled cycles and polling (DATA toggle or /DATA7) to detect completion. Later parts add software data protection - a magic address sequence - to guard against accidental writes at power-up."
  },
  {
    "slug": "at28hc64",
    "id": "AT28HC64",
    "kind": "part",
    "category": "rom",
    "subcategory": "EEPROM",
    "technology": "EEPROM (high-speed)",
    "description": "High-speed variant of 28C64.",
    "partNumbers": [
      {
        "part": "AT28HC64",
        "manufacturer": "Atmel"
      },
      {
        "part": "AT28HC64",
        "manufacturer": "Microchip"
      }
    ],
    "era": "late 1980s",
    "organization": "8K×8",
    "capacityBits": 65536,
    "pinCount": 28,
    "packages": [
      "DIP-28",
      "PLCC"
    ],
    "datasheets": [
      {
        "url": "https://www.alldatasheet.com/view.jsp?Searchword=AT28HC64"
      },
      {
        "url": "https://www.datasheetarchive.com/AT28HC64-datasheet.html"
      }
    ],
    "replacements": [
      {
        "part": "28C64",
        "kind": "drop-in",
        "note": "standard-speed sibling"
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
      "A12",
      "A7",
      "A6",
      "A5",
      "A4",
      "A3",
      "A2",
      "A1",
      "A0",
      "D0",
      "D1",
      "D2",
      "GND",
      "D3",
      "D4",
      "D5",
      "D6",
      "D7",
      "/CE",
      "A10",
      "/OE",
      "A11",
      "A9",
      "A8",
      "NC",
      "/WE",
      "VCC"
    ],
    "specs": [
      {
        "label": "Supply voltage",
        "value": "5V"
      },
      {
        "label": "Programming voltage",
        "value": "none (in-system writes)"
      },
      {
        "label": "Speed",
        "value": "70–150ns"
      },
      {
        "label": "Era",
        "value": "late 1980s"
      },
      {
        "label": "Packages",
        "value": "DIP-28, PLCC"
      }
    ],
    "howItWorks": "High-speed CMOS 8K×8 EEPROM (Atmel HC series): 28C64 behaviour at sub-100 ns access - fast enough for no-wait-state buses that plain EEPROMs stall.\n\nAs an EEPROM it erases and writes in-circuit at 5 V: byte writes (and page writes on most parts) take a few milliseconds each, with /WE-controlled cycles and polling (DATA toggle or /DATA7) to detect completion. Later parts add software data protection - a magic address sequence - to guard against accidental writes at power-up."
  },
  {
    "slug": "at28hc256",
    "id": "AT28HC256",
    "kind": "part",
    "category": "rom",
    "subcategory": "EEPROM",
    "technology": "EEPROM (high-speed)",
    "description": "High-speed variant of 28C256.",
    "partNumbers": [
      {
        "part": "AT28HC256",
        "manufacturer": "Atmel"
      },
      {
        "part": "AT28HC256",
        "manufacturer": "Microchip"
      }
    ],
    "era": "late 1980s",
    "organization": "32K×8",
    "capacityBits": 262144,
    "pinCount": 28,
    "packages": [
      "DIP-28",
      "PLCC"
    ],
    "datasheets": [
      {
        "url": "https://ww1.microchip.com/downloads/en/DeviceDoc/doc0546.pdf"
      },
      {
        "url": "https://www.alldatasheet.com/view.jsp?Searchword=AT28HC256"
      },
      {
        "url": "https://www.datasheetarchive.com/AT28HC256-datasheet.html"
      }
    ],
    "replacements": [
      {
        "part": "AT28C256",
        "kind": "drop-in",
        "note": "standard-speed sibling"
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
      "A14",
      "A12",
      "A7",
      "A6",
      "A5",
      "A4",
      "A3",
      "A2",
      "A1",
      "A0",
      "D0",
      "D1",
      "D2",
      "GND",
      "D3",
      "D4",
      "D5",
      "D6",
      "D7",
      "/CE",
      "A10",
      "/OE",
      "A11",
      "A9",
      "A8",
      "A13",
      "/WE",
      "VCC"
    ],
    "specs": [
      {
        "label": "Supply voltage",
        "value": "5V"
      },
      {
        "label": "Programming voltage",
        "value": "none (in-system writes)"
      },
      {
        "label": "Speed",
        "value": "70–150ns"
      },
      {
        "label": "Era",
        "value": "late 1980s"
      },
      {
        "label": "Packages",
        "value": "DIP-28, PLCC"
      }
    ],
    "howItWorks": "High-speed 32K×8 EEPROM: the 28C256 at ~70-90 ns for fast 8-bit and 16-bit buses.\n\nAs an EEPROM it erases and writes in-circuit at 5 V: byte writes (and page writes on most parts) take a few milliseconds each, with /WE-controlled cycles and polling (DATA toggle or /DATA7) to detect completion. Later parts add software data protection - a magic address sequence - to guard against accidental writes at power-up."
  },
  {
    "slug": "87c64",
    "id": "87C64",
    "kind": "part",
    "category": "rom",
    "subcategory": "EPROM",
    "technology": "OTP EPROM",
    "description": "One-time-programmable (no quartz window).",
    "notes": "OTP versions of 27C64/27C256. Pin-compatible with UV EPROM equivalents. 87C64 is 28-pin.",
    "partNumbers": [
      {
        "part": "87C64",
        "manufacturer": "Generic"
      },
      {
        "part": "87C256",
        "manufacturer": "Generic"
      }
    ],
    "era": "late 1980s",
    "organization": "8K×8 / 32K×8",
    "capacityBits": "64 Kb–256 Kb",
    "pinCount": 28,
    "packages": [
      "DIP-28",
      "PLCC"
    ],
    "datasheets": [
      {
        "url": "https://www.alldatasheet.com/view.jsp?Searchword=87C64"
      },
      {
        "url": "https://www.datasheetarchive.com/87C64-datasheet.html"
      }
    ],
    "replacements": [
      {
        "part": "27C64",
        "kind": "drop-in",
        "note": "windowed, erasable version"
      },
      {
        "part": "28C64",
        "kind": "modern",
        "note": "reprogrammable EEPROM"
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
      "VPP",
      "A12",
      "A7",
      "A6",
      "A5",
      "A4",
      "A3",
      "A2",
      "A1",
      "A0",
      "D0",
      "D1",
      "D2",
      "GND",
      "D3",
      "D4",
      "D5",
      "D6",
      "D7",
      "/CE",
      "A10",
      "/OE",
      "A11",
      "A9",
      "A8",
      "NC",
      "/PGM",
      "VCC"
    ],
    "specs": [
      {
        "label": "Supply voltage",
        "value": "5V"
      },
      {
        "label": "Programming voltage",
        "value": "≈12.5V"
      },
      {
        "label": "Speed",
        "value": "90–200ns"
      },
      {
        "label": "Era",
        "value": "late 1980s"
      },
      {
        "label": "Packages",
        "value": "DIP-28, PLCC"
      }
    ],
    "howItWorks": "One-time-programmable EPROM: the 27C64 die in a windowless plastic package - program once on a standard EPROM programmer, never erase. The 87C prefix (and 27C parts marked OTP) traded the ceramic window for pennies of cost.\n\nElectrically a 27C64 in every other respect; production firmware's favourite once code stabilised."
  },
  {
    "slug": "2513",
    "id": "2513",
    "kind": "part",
    "category": "rom",
    "subcategory": "Character ROM / generator",
    "technology": "Character generator ROM",
    "description": "Classic terminal/video character generator ROM.",
    "partNumbers": [
      {
        "part": "2513",
        "manufacturer": "Generic"
      },
      {
        "part": "i2513",
        "manufacturer": "Intel"
      },
      {
        "part": "D2513",
        "manufacturer": "Intel"
      },
      {
        "part": "C2513",
        "manufacturer": "Intel"
      },
      {
        "part": "P2513",
        "manufacturer": "Intel"
      },
      {
        "part": "AM2513",
        "manufacturer": "AMD"
      },
      {
        "part": "AM2513",
        "manufacturer": "Spansion"
      },
      {
        "part": "MBM2513",
        "manufacturer": "Fujitsu"
      },
      {
        "part": "MBM2513",
        "manufacturer": "Spansion"
      },
      {
        "part": "HN2513",
        "manufacturer": "Hitachi"
      },
      {
        "part": "HN2513",
        "manufacturer": "Renesas"
      },
      {
        "part": "UPD2513",
        "manufacturer": "NEC"
      },
      {
        "part": "UPD2513",
        "manufacturer": "Renesas"
      },
      {
        "part": "M2513",
        "manufacturer": "SGS-Thomson"
      },
      {
        "part": "M2513",
        "manufacturer": "STMicroelectronics"
      },
      {
        "part": "TMS2513",
        "manufacturer": "Texas Instruments"
      },
      {
        "part": "TMM2513",
        "manufacturer": "Toshiba"
      },
      {
        "part": "NMC2513",
        "manufacturer": "National Semiconductor"
      },
      {
        "part": "NMC2513",
        "manufacturer": "Texas Instruments"
      },
      {
        "part": "M5L2513",
        "manufacturer": "Mitsubishi"
      },
      {
        "part": "M5L2513",
        "manufacturer": "Renesas"
      }
    ],
    "era": "1970s",
    "organization": "64×5×8 (64 chars, 5×8 matrix)",
    "capacityBits": 2560,
    "pinCount": 24,
    "packages": [
      "DIP-24"
    ],
    "datasheets": [
      {
        "url": "https://www.alldatasheet.com/view.jsp?Searchword=2513"
      },
      {
        "url": "https://www.datasheetarchive.com/2513-datasheet.html"
      }
    ],
    "replacements": [
      {
        "part": "2716 + adapter",
        "kind": "modern",
        "note": "font image on EPROM with row-address wiring"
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
      "A0",
      "A1",
      "A2",
      "NC",
      "A3",
      "A4",
      "A5",
      "D0",
      "D1",
      "D2",
      "D3",
      "GND",
      "D4",
      "NC",
      "A9",
      "A6",
      "A8",
      "A7",
      "/CS",
      "NC",
      "NC",
      "NC",
      "NC",
      "VCC"
    ],
    "specs": [
      {
        "label": "Supply voltage",
        "value": "5V"
      },
      {
        "label": "Speed",
        "value": "250–450ns"
      },
      {
        "label": "Era",
        "value": "1970s"
      },
      {
        "label": "Packages",
        "value": "DIP-24"
      }
    ],
    "howItWorks": "The classic character-generator ROM: 64 glyphs of 5×8 dots, addressed by ASCII subset plus row-scan lines, streaming one row of pixels per video line - the chip that drew the text on Apple I/II-era and terminal screens.\n\nMask-programmed; upper/lower-case variants (2513N vs CM2140-style follow-ons) and regional glyph sets exist. Replacement means an EPROM adapter carrying the dumped font, or the RetroStack-style reproduction boards this catalog's editor tooling exists to support."
  },
  {
    "slug": "6573",
    "id": "6573",
    "kind": "part",
    "category": "rom",
    "subcategory": "Character ROM",
    "technology": "Mask ROM (character)",
    "description": "PET-era character ROM family (vendor/system specific).",
    "notes": "Commodore/MOS vendor-specific character ROM. Pinout varies; consult PET schematics or specific datasheet.",
    "partNumbers": [
      {
        "part": "6573",
        "manufacturer": "Generic"
      },
      {
        "part": "i6573",
        "manufacturer": "Intel"
      },
      {
        "part": "D6573",
        "manufacturer": "Intel"
      },
      {
        "part": "C6573",
        "manufacturer": "Intel"
      },
      {
        "part": "P6573",
        "manufacturer": "Intel"
      },
      {
        "part": "AM6573",
        "manufacturer": "AMD"
      },
      {
        "part": "AM6573",
        "manufacturer": "Spansion"
      },
      {
        "part": "MBM6573",
        "manufacturer": "Fujitsu"
      },
      {
        "part": "MBM6573",
        "manufacturer": "Spansion"
      },
      {
        "part": "HN6573",
        "manufacturer": "Hitachi"
      },
      {
        "part": "HN6573",
        "manufacturer": "Renesas"
      },
      {
        "part": "UPD6573",
        "manufacturer": "NEC"
      },
      {
        "part": "UPD6573",
        "manufacturer": "Renesas"
      },
      {
        "part": "M6573",
        "manufacturer": "SGS-Thomson"
      },
      {
        "part": "M6573",
        "manufacturer": "STMicroelectronics"
      },
      {
        "part": "TMS6573",
        "manufacturer": "Texas Instruments"
      },
      {
        "part": "TMM6573",
        "manufacturer": "Toshiba"
      },
      {
        "part": "NMC6573",
        "manufacturer": "National Semiconductor"
      },
      {
        "part": "NMC6573",
        "manufacturer": "Texas Instruments"
      },
      {
        "part": "M5L6573",
        "manufacturer": "Mitsubishi"
      },
      {
        "part": "M5L6573",
        "manufacturer": "Renesas"
      },
      {
        "part": "6574",
        "manufacturer": "Generic"
      },
      {
        "part": "i6574",
        "manufacturer": "Intel"
      },
      {
        "part": "D6574",
        "manufacturer": "Intel"
      },
      {
        "part": "C6574",
        "manufacturer": "Intel"
      },
      {
        "part": "P6574",
        "manufacturer": "Intel"
      },
      {
        "part": "AM6574",
        "manufacturer": "AMD"
      },
      {
        "part": "AM6574",
        "manufacturer": "Spansion"
      },
      {
        "part": "MBM6574",
        "manufacturer": "Fujitsu"
      },
      {
        "part": "MBM6574",
        "manufacturer": "Spansion"
      },
      {
        "part": "HN6574",
        "manufacturer": "Hitachi"
      },
      {
        "part": "HN6574",
        "manufacturer": "Renesas"
      },
      {
        "part": "UPD6574",
        "manufacturer": "NEC"
      },
      {
        "part": "UPD6574",
        "manufacturer": "Renesas"
      },
      {
        "part": "M6574",
        "manufacturer": "SGS-Thomson"
      },
      {
        "part": "M6574",
        "manufacturer": "STMicroelectronics"
      },
      {
        "part": "TMS6574",
        "manufacturer": "Texas Instruments"
      },
      {
        "part": "TMM6574",
        "manufacturer": "Toshiba"
      },
      {
        "part": "NMC6574",
        "manufacturer": "National Semiconductor"
      },
      {
        "part": "NMC6574",
        "manufacturer": "Texas Instruments"
      },
      {
        "part": "M5L6574",
        "manufacturer": "Mitsubishi"
      },
      {
        "part": "M5L6574",
        "manufacturer": "Renesas"
      }
    ],
    "era": "late 1970s",
    "organization": "512×8",
    "capacityBits": 4096,
    "pinCount": 24,
    "packages": [
      "DIP-24"
    ],
    "datasheets": [
      {
        "url": "https://www.alldatasheet.com/view.jsp?Searchword=6573"
      },
      {
        "url": "https://www.datasheetarchive.com/6573-datasheet.html"
      }
    ],
    "replacements": [
      {
        "part": "2716 + adapter",
        "kind": "modern",
        "note": "carry the dumped character set"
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
        "value": "5V"
      },
      {
        "label": "Speed",
        "value": "200–450ns"
      },
      {
        "label": "Era",
        "value": "late 1970s"
      },
      {
        "label": "Packages",
        "value": "DIP-24"
      }
    ],
    "howItWorks": "PET-era character ROM class (Commodore/MOS numbering families): mask ROM holding the machine's glyph matrix, addressed by character code and scan row like all char-gens of the line.\n\nMask ROMs are factory-programmed - the contents are fixed at manufacture - so 'replacement' means an EPROM or EEPROM carrying the original image, usually on a small adapter that reconciles the chip-select polarities and the pinout differences. Dumps for the common sets circulate; EPROM adapters restore dead originals."
  },
  {
    "slug": "901225-xx",
    "id": "901225-xx",
    "kind": "part",
    "category": "rom",
    "subcategory": "Character ROM",
    "technology": "Mask ROM (character)",
    "description": "C64 character ROM family (Commodore numbering).",
    "notes": "Commodore proprietary numbering. Typically 2332/2364 compatible pinout. Consult C64 schematics.",
    "partNumbers": [
      {
        "part": "901225-xx",
        "manufacturer": "Generic"
      }
    ],
    "era": "early 1980s",
    "organization": "4K×8",
    "capacityBits": 32768,
    "pinCount": 24,
    "packages": [
      "DIP-24"
    ],
    "datasheets": [
      {
        "url": "https://www.alldatasheet.com/view.jsp?Searchword=901225-XX"
      }
    ],
    "replacements": [
      {
        "part": "2732 + adapter",
        "kind": "modern",
        "note": "the standard substitution for dead 2332-class ROMs"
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
        "value": "5V"
      },
      {
        "label": "Speed",
        "value": "200–450ns"
      },
      {
        "label": "Era",
        "value": "early 1980s"
      },
      {
        "label": "Packages",
        "value": "DIP-24"
      }
    ],
    "howItWorks": "The C64 character ROM by its Commodore part number (901225-01): a 4K×8 mask ROM holding both character sets (upper/graphics and upper/lower) as 8×8 glyphs - physically a 2332-class ROM with Commodore select polarities.\n\nOne of the most-dumped ROMs in existence; 2732-on-adapter replacements are routine, and the image is the reference character set for C64 font work."
  },
  {
    "slug": "tbp18s030",
    "id": "TBP18S030",
    "kind": "part",
    "category": "rom",
    "subcategory": "PROM/ROM",
    "technology": "PROM/ROM (lookup)",
    "description": "Often used for small lookup tables.",
    "notes": "TI 32×8 bipolar PROM, pin-compatible with 74S188/82S23.",
    "partNumbers": [
      {
        "part": "TBP18S030",
        "manufacturer": "Generic"
      }
    ],
    "era": "1980s",
    "organization": "32×8",
    "capacityBits": 256,
    "pinCount": 16,
    "packages": [
      "DIP-16"
    ],
    "datasheets": [
      {
        "url": "https://www.alldatasheet.com/view.jsp?Searchword=TBP18S030"
      },
      {
        "url": "https://www.datasheetarchive.com/TBP18S030-datasheet.html"
      }
    ],
    "replacements": [
      {
        "part": "82S123",
        "kind": "drop-in",
        "note": "Signetics 3-state equivalent class"
      },
      {
        "part": "74S188",
        "kind": "drop-in",
        "note": "74-numbered same class"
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
        "source": "ic_database: TEXAS INSTRUMENTS TI"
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
        "source": "ic_database: TEXAS INSTRUMENTS TI"
      }
    },
    "pinout": [
      "Q0",
      "Q1",
      "Q2",
      "Q3",
      "Q4",
      "Q5",
      "Q6",
      "GND",
      "Q7",
      "A0",
      "A1",
      "A2",
      "A3",
      "A4",
      "/G",
      "VCC"
    ],
    "specs": [
      {
        "label": "Supply voltage",
        "value": "4.5–5.5 V"
      },
      {
        "label": "Speed",
        "value": "35–50ns"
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
    "howItWorks": "TI's 32×8 bipolar PROM (open-collector; the 18SA030 is 3-state) - the TI marking of the 82S23/123 class.\n\nSmall lookup tables and decode; OTP fusible-link handling as with all bipolar PROMs.",
    "corpusKey": "TBP18S030",
    "citations": [
      {
        "id": "TI",
        "title": "TI",
        "publisher": "TEXAS INSTRUMENTS",
        "part": "TBP18S030"
      }
    ]
  },
  {
    "slug": "tbp24s10",
    "id": "TBP24S10",
    "kind": "part",
    "category": "rom",
    "subcategory": "PROM",
    "technology": "Bipolar PROM",
    "description": "Often seen in video boards/address decode.",
    "partNumbers": [
      {
        "part": "TBP24S10",
        "manufacturer": "Generic"
      }
    ],
    "era": "1980s",
    "organization": "256×8",
    "capacityBits": 2048,
    "pinCount": 20,
    "packages": [
      "DIP-20"
    ],
    "datasheets": [
      {
        "url": "https://www.alldatasheet.com/view.jsp?Searchword=TBP24S10"
      },
      {
        "url": "https://www.datasheetarchive.com/TBP24S10-datasheet.html"
      }
    ],
    "replacements": [
      {
        "part": "82S129",
        "kind": "drop-in",
        "note": "Signetics equivalent"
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
      "A7",
      "A6",
      "A5",
      "A4",
      "A3",
      "A2",
      "A1",
      "A0",
      "D0",
      "GND",
      "D1",
      "D2",
      "D3",
      "D4",
      "D5",
      "D6",
      "D7",
      "/CE1",
      "/CE2",
      "VCC"
    ],
    "specs": [
      {
        "label": "Supply voltage",
        "value": "5V"
      },
      {
        "label": "Speed",
        "value": "35–50ns"
      },
      {
        "label": "Era",
        "value": "1980s"
      },
      {
        "label": "Packages",
        "value": "DIP-20"
      }
    ],
    "howItWorks": "TI's 256×4 bipolar PROM - the TI marking of the 82S129 class, common in video timing and address-decode roles.\n\nOTP fusible-link; dump and preserve."
  },
  {
    "slug": "am27s21",
    "id": "AM27S21",
    "kind": "part",
    "category": "rom",
    "subcategory": "PROM",
    "technology": "Bipolar PROM",
    "description": "Common for palettes/lookup PROMs in arcade hardware.",
    "partNumbers": [
      {
        "part": "27S19",
        "manufacturer": "Generic"
      }
    ],
    "era": "1980s",
    "organization": "256×8",
    "capacityBits": 2048,
    "pinCount": 20,
    "packages": [
      "DIP-20"
    ],
    "datasheets": [
      {
        "url": "https://www.alldatasheet.com/view.jsp?Searchword=AM27S21"
      },
      {
        "url": "https://www.datasheetarchive.com/AM27S21-datasheet.html"
      }
    ],
    "replacements": [
      {
        "part": "82S129",
        "kind": "drop-in"
      },
      {
        "part": "TBP24S10",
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
      "A7",
      "A6",
      "A5",
      "A4",
      "A3",
      "A2",
      "A1",
      "A0",
      "D0",
      "GND",
      "D1",
      "D2",
      "D3",
      "D4",
      "D5",
      "D6",
      "D7",
      "/CE1",
      "/CE2",
      "VCC"
    ],
    "specs": [
      {
        "label": "Supply voltage",
        "value": "5V"
      },
      {
        "label": "Speed",
        "value": "35–50ns"
      },
      {
        "label": "Era",
        "value": "1980s"
      },
      {
        "label": "Packages",
        "value": "DIP-20"
      }
    ],
    "howItWorks": "AMD's 256×4 bipolar PROM (27S21 3-state / 27S20 open-collector) - the AMD marking of the arcade-palette PROM class.\n\nSame preservation practice as the 82S129 family it interchanges with."
  },
  {
    "slug": "68764",
    "id": "68764",
    "kind": "part",
    "category": "rom",
    "subcategory": "EPROM",
    "technology": "UV EPROM",
    "description": "Motorola-labeled 2764-class equivalents exist.",
    "partNumbers": [
      {
        "part": "68764",
        "manufacturer": "Generic"
      },
      {
        "part": "i68764",
        "manufacturer": "Intel"
      },
      {
        "part": "D68764",
        "manufacturer": "Intel"
      },
      {
        "part": "C68764",
        "manufacturer": "Intel"
      },
      {
        "part": "P68764",
        "manufacturer": "Intel"
      },
      {
        "part": "AM68764",
        "manufacturer": "AMD"
      },
      {
        "part": "AM68764",
        "manufacturer": "Spansion"
      },
      {
        "part": "MBM68764",
        "manufacturer": "Fujitsu"
      },
      {
        "part": "MBM68764",
        "manufacturer": "Spansion"
      },
      {
        "part": "HN68764",
        "manufacturer": "Hitachi"
      },
      {
        "part": "HN68764",
        "manufacturer": "Renesas"
      },
      {
        "part": "UPD68764",
        "manufacturer": "NEC"
      },
      {
        "part": "UPD68764",
        "manufacturer": "Renesas"
      },
      {
        "part": "M68764",
        "manufacturer": "SGS-Thomson"
      },
      {
        "part": "M68764",
        "manufacturer": "STMicroelectronics"
      },
      {
        "part": "TMS68764",
        "manufacturer": "Texas Instruments"
      },
      {
        "part": "TMM68764",
        "manufacturer": "Toshiba"
      },
      {
        "part": "NMC68764",
        "manufacturer": "National Semiconductor"
      },
      {
        "part": "NMC68764",
        "manufacturer": "Texas Instruments"
      },
      {
        "part": "M5L68764",
        "manufacturer": "Mitsubishi"
      },
      {
        "part": "M5L68764",
        "manufacturer": "Renesas"
      },
      {
        "part": "68766",
        "manufacturer": "Generic"
      },
      {
        "part": "i68766",
        "manufacturer": "Intel"
      },
      {
        "part": "D68766",
        "manufacturer": "Intel"
      },
      {
        "part": "C68766",
        "manufacturer": "Intel"
      },
      {
        "part": "P68766",
        "manufacturer": "Intel"
      },
      {
        "part": "AM68766",
        "manufacturer": "AMD"
      },
      {
        "part": "AM68766",
        "manufacturer": "Spansion"
      },
      {
        "part": "MBM68766",
        "manufacturer": "Fujitsu"
      },
      {
        "part": "MBM68766",
        "manufacturer": "Spansion"
      },
      {
        "part": "HN68766",
        "manufacturer": "Hitachi"
      },
      {
        "part": "HN68766",
        "manufacturer": "Renesas"
      },
      {
        "part": "UPD68766",
        "manufacturer": "NEC"
      },
      {
        "part": "UPD68766",
        "manufacturer": "Renesas"
      },
      {
        "part": "M68766",
        "manufacturer": "SGS-Thomson"
      },
      {
        "part": "M68766",
        "manufacturer": "STMicroelectronics"
      },
      {
        "part": "TMS68766",
        "manufacturer": "Texas Instruments"
      },
      {
        "part": "TMM68766",
        "manufacturer": "Toshiba"
      },
      {
        "part": "NMC68766",
        "manufacturer": "National Semiconductor"
      },
      {
        "part": "NMC68766",
        "manufacturer": "Texas Instruments"
      },
      {
        "part": "M5L68766",
        "manufacturer": "Mitsubishi"
      },
      {
        "part": "M5L68766",
        "manufacturer": "Renesas"
      }
    ],
    "era": "1980s",
    "organization": "8K×8",
    "capacityBits": 65536,
    "pinCount": 24,
    "packages": [
      "DIP-24"
    ],
    "datasheets": [
      {
        "url": "https://www.alldatasheet.com/view.jsp?Searchword=68764"
      },
      {
        "url": "https://www.datasheetarchive.com/68764-datasheet.html"
      }
    ],
    "replacements": [
      {
        "part": "68766",
        "kind": "drop-in",
        "note": "faster sibling"
      },
      {
        "part": "2764 + adapter",
        "kind": "functional",
        "note": "the common alternative path"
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
      "A7",
      "A6",
      "A5",
      "A4",
      "A3",
      "A2",
      "A1",
      "A0",
      "D0",
      "D1",
      "D2",
      "GND",
      "D3",
      "D4",
      "D5",
      "D6",
      "D7",
      "/E",
      "A10",
      "/G",
      "A11",
      "A9",
      "A8",
      "VCC"
    ],
    "specs": [
      {
        "label": "Supply voltage",
        "value": "5V"
      },
      {
        "label": "Programming voltage",
        "value": "≈21–25V"
      },
      {
        "label": "Speed",
        "value": "150–250ns"
      },
      {
        "label": "Era",
        "value": "1980s"
      },
      {
        "label": "Packages",
        "value": "DIP-24"
      }
    ],
    "howItWorks": "Motorola-numbered 8K×8 EPROM in a 24-PIN pinout matching the 2364 mask ROM - the rare EPROM that drops straight into Commodore-style 2364 sockets without an adapter.\n\nScarce and prized for exactly that trick (the 68766 is its faster sibling); otherwise standard EPROM behaviour."
  },
  {
    "slug": "tmm2764",
    "id": "TMM2764",
    "kind": "part",
    "category": "rom",
    "subcategory": "EPROM",
    "technology": "UV EPROM",
    "description": "Toshiba second-source marking.",
    "partNumbers": [
      {
        "part": "TMM2764",
        "manufacturer": "Toshiba"
      },
      {
        "part": "P2764",
        "manufacturer": "INTEL",
        "attested": true
      },
      {
        "part": "2764",
        "manufacturer": "SEEQ",
        "attested": true
      }
    ],
    "era": "1980s",
    "organization": "8K×8",
    "capacityBits": 65536,
    "pinCount": 28,
    "packages": [
      "DIP-28"
    ],
    "datasheets": [
      {
        "url": "https://www.alldatasheet.com/view.jsp?Searchword=TMM2764"
      },
      {
        "url": "https://www.datasheetarchive.com/TMM2764-datasheet.html"
      }
    ],
    "replacements": [
      {
        "part": "2764",
        "kind": "drop-in"
      },
      {
        "part": "27128",
        "kind": "drop-in",
        "note": "pin compatible, stated by Intel Memory Components Handbook (1984)",
        "attested": true
      },
      {
        "part": "8051",
        "kind": "functional",
        "note": "functional equivalent, stated by Intel Memory Components Handbook (1984)",
        "attested": true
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
        "confidence": "high",
        "source": "ic_database: Intel Memory Components Handbook (1984); SEEQ Data Book (1990)"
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
      },
      "citations": {
        "status": "unconfirmed",
        "confidence": "high",
        "source": "ic_database: Intel Memory Components Handbook (1984); SEEQ Data Book (1990)"
      }
    },
    "pinout": [
      "VPP",
      "A12",
      "A7",
      "A6",
      "A5",
      "A4",
      "A3",
      "A2",
      "A1",
      "A0",
      "D0",
      "D1",
      "D2",
      "GND",
      "D3",
      "D4",
      "D5",
      "D6",
      "D7",
      "/CE",
      "A10",
      "/OE",
      "A11",
      "A9",
      "A8",
      "NC",
      "/PGM",
      "VCC"
    ],
    "specs": [
      {
        "label": "Supply voltage",
        "value": "5V"
      },
      {
        "label": "Programming voltage",
        "value": "≈12.5–21V"
      },
      {
        "label": "Speed",
        "value": "150–250ns"
      },
      {
        "label": "Era",
        "value": "1980s"
      },
      {
        "label": "Packages",
        "value": "DIP-28"
      }
    ],
    "howItWorks": "Toshiba's 2764 second source: standard 28-pin EPROM family behaviour under the TMM prefix.\n\nSee the 2764 entry; verify VPP grade per suffix.",
    "corpusKey": "2764",
    "citations": [
      {
        "id": "1984_Intel_Memory_Components_Handbook",
        "title": "Intel Memory Components Handbook",
        "publisher": "INTEL",
        "year": 1984,
        "part": "P2764"
      },
      {
        "id": "1990_SEEQ_Data_Book",
        "title": "SEEQ Data Book",
        "publisher": "SEEQ",
        "year": 1990,
        "part": "2764"
      }
    ]
  },
  {
    "slug": "msm2764",
    "id": "MSM2764",
    "kind": "part",
    "category": "rom",
    "subcategory": "EPROM",
    "technology": "UV EPROM",
    "description": "OKI markings appear in Japanese hardware.",
    "partNumbers": [
      {
        "part": "MSM2764",
        "manufacturer": "OKI"
      },
      {
        "part": "P2764",
        "manufacturer": "INTEL",
        "attested": true
      },
      {
        "part": "2764",
        "manufacturer": "SEEQ",
        "attested": true
      }
    ],
    "era": "1980s",
    "organization": "8K×8",
    "capacityBits": 65536,
    "pinCount": 28,
    "packages": [
      "DIP-28"
    ],
    "datasheets": [
      {
        "url": "https://www.alldatasheet.com/view.jsp?Searchword=MSM2764"
      },
      {
        "url": "https://www.datasheetarchive.com/MSM2764-datasheet.html"
      }
    ],
    "replacements": [
      {
        "part": "2764",
        "kind": "drop-in"
      },
      {
        "part": "27128",
        "kind": "drop-in",
        "note": "pin compatible, stated by Intel Memory Components Handbook (1984)",
        "attested": true
      },
      {
        "part": "8051",
        "kind": "functional",
        "note": "functional equivalent, stated by Intel Memory Components Handbook (1984)",
        "attested": true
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
        "confidence": "high",
        "source": "ic_database: Intel Memory Components Handbook (1984); SEEQ Data Book (1990)"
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
      },
      "citations": {
        "status": "unconfirmed",
        "confidence": "high",
        "source": "ic_database: Intel Memory Components Handbook (1984); SEEQ Data Book (1990)"
      }
    },
    "pinout": [
      "VPP",
      "A12",
      "A7",
      "A6",
      "A5",
      "A4",
      "A3",
      "A2",
      "A1",
      "A0",
      "D0",
      "D1",
      "D2",
      "GND",
      "D3",
      "D4",
      "D5",
      "D6",
      "D7",
      "/CE",
      "A10",
      "/OE",
      "A11",
      "A9",
      "A8",
      "NC",
      "/PGM",
      "VCC"
    ],
    "specs": [
      {
        "label": "Supply voltage",
        "value": "5V"
      },
      {
        "label": "Programming voltage",
        "value": "≈12.5–21V"
      },
      {
        "label": "Speed",
        "value": "150–250ns"
      },
      {
        "label": "Era",
        "value": "1980s"
      },
      {
        "label": "Packages",
        "value": "DIP-28"
      }
    ],
    "howItWorks": "OKI's 2764 second source (MSM prefix), frequent in Japanese hardware; standard family behaviour.\n\nSee the 2764 entry.",
    "corpusKey": "2764",
    "citations": [
      {
        "id": "1984_Intel_Memory_Components_Handbook",
        "title": "Intel Memory Components Handbook",
        "publisher": "INTEL",
        "year": 1984,
        "part": "P2764"
      },
      {
        "id": "1990_SEEQ_Data_Book",
        "title": "SEEQ Data Book",
        "publisher": "SEEQ",
        "year": 1990,
        "part": "2764"
      }
    ]
  },
  {
    "slug": "hn27xxx-mask-rom-variants",
    "id": "HN27xxx (mask ROM variants)",
    "kind": "family",
    "category": "rom",
    "subcategory": "Mask ROM",
    "technology": "Mask ROM",
    "description": "Vendor-specific mask ROM variants in EPROM-like footprints.",
    "notes": "Hitachi mask ROMs following EPROM numbering (HN27C64, HN27256, etc.). Pin-compatible with corresponding EPROM types.",
    "partNumbers": [
      {
        "part": "HN27xxx (mask ROM variants)",
        "manufacturer": "Hitachi"
      },
      {
        "part": "HN27xxx (mask ROM variants)",
        "manufacturer": "Renesas"
      }
    ],
    "era": "1980s",
    "organization": "×8 (typ.)",
    "capacityBits": "varies",
    "packages": [
      "DIP",
      "PLCC (varies)"
    ],
    "datasheets": [
      {
        "url": "https://www.alldatasheet.com/view.jsp?Searchword=HN27XXX (MASK ROM VARIANTS)"
      },
      {
        "url": "https://www.datasheetarchive.com/HN27XXX (MASK ROM VARIANTS)-datasheet.html"
      }
    ],
    "replacements": [
      {
        "part": "27C-series of matching size",
        "kind": "functional",
        "note": "for EPROM variants"
      },
      {
        "part": "27C-series + adapter",
        "kind": "modern",
        "note": "for mask variants"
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
        "value": "5V"
      },
      {
        "label": "Speed",
        "value": "varies"
      },
      {
        "label": "Era",
        "value": "1980s"
      },
      {
        "label": "Packages",
        "value": "DIP, PLCC (varies)"
      }
    ],
    "howItWorks": "Family bucket: Hitachi HN27-prefixed parts span true EPROMs and factory mask ROMs sharing EPROM-like footprints - a marking alone does not tell you which. Mask variants may have customer-set select polarities.\n\nIdentify by datasheet and board behaviour; then treat as the corresponding 27-series size class or as a mask ROM needing an adapter-borne image."
  },
  {
    "slug": "tc531000",
    "id": "TC531000",
    "kind": "part",
    "category": "rom",
    "subcategory": "Mask ROM",
    "technology": "Mask ROM",
    "description": "Higher-density late-80s mask ROM families.",
    "partNumbers": [
      {
        "part": "TC531000",
        "manufacturer": "Toshiba"
      },
      {
        "part": "TC531001",
        "manufacturer": "Toshiba"
      }
    ],
    "era": "late 1980s",
    "organization": "128K×8",
    "capacityBits": 1048576,
    "pinCount": 32,
    "packages": [
      "DIP-32",
      "TSOP (varies)"
    ],
    "datasheets": [
      {
        "url": "https://www.alldatasheet.com/view.jsp?Searchword=TC531000"
      },
      {
        "url": "https://www.datasheetarchive.com/TC531000-datasheet.html"
      }
    ],
    "replacements": [
      {
        "part": "27C010 + adapter",
        "kind": "modern",
        "note": "image on EPROM, checking select polarity"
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
      "A16",
      "A15",
      "A12",
      "A7",
      "A6",
      "A5",
      "A4",
      "A3",
      "A2",
      "A1",
      "A0",
      "D0",
      "D1",
      "D2",
      "GND",
      "D3",
      "D4",
      "D5",
      "D6",
      "D7",
      "/CE",
      "A10",
      "/OE",
      "A11",
      "A9",
      "A8",
      "A13",
      "A14",
      "NC",
      "NC",
      "VCC"
    ],
    "specs": [
      {
        "label": "Supply voltage",
        "value": "5V"
      },
      {
        "label": "Speed",
        "value": "90–200ns"
      },
      {
        "label": "Era",
        "value": "late 1980s"
      },
      {
        "label": "Packages",
        "value": "DIP-32, TSOP (varies)"
      }
    ],
    "howItWorks": "Toshiba 1 Mbit-class mask ROM family (TC53 prefix): late-80s high-density factory ROMs for consoles, printers and consumer firmware, typically 128K×8 in 28/32-pin EPROM-like footprints.\n\nMask ROMs are factory-programmed - the contents are fixed at manufacture - so 'replacement' means an EPROM or EEPROM carrying the original image, usually on a small adapter that reconciles the chip-select polarities and the pinout differences."
  },
  {
    "slug": "am2716",
    "id": "AM2716",
    "kind": "part",
    "category": "rom",
    "subcategory": "EPROM",
    "technology": "UV EPROM",
    "description": "AMD second-source EPROMs widely used.",
    "notes": "Pin-compatible with Intel 2716/2732. AM2716 shown; AM2732 adds A11 on pin 21.",
    "partNumbers": [
      {
        "part": "AM2716",
        "manufacturer": "AMD"
      },
      {
        "part": "AM2716",
        "manufacturer": "Spansion"
      },
      {
        "part": "AM2732",
        "manufacturer": "AMD"
      },
      {
        "part": "AM2732",
        "manufacturer": "Spansion"
      }
    ],
    "era": "late 1970s–1980s",
    "organization": "2K×8 / 4K×8",
    "capacityBits": "16 Kb–32 Kb",
    "pinCount": 24,
    "packages": [
      "DIP-24"
    ],
    "datasheets": [
      {
        "url": "https://www.alldatasheet.com/view.jsp?Searchword=AM2716"
      },
      {
        "url": "https://www.datasheetarchive.com/AM2716-datasheet.html"
      }
    ],
    "replacements": [
      {
        "part": "2716",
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
      "A7",
      "A6",
      "A5",
      "A4",
      "A3",
      "A2",
      "A1",
      "A0",
      "D0",
      "D1",
      "D2",
      "GND",
      "D3",
      "D4",
      "D5",
      "D6",
      "D7",
      "/CE",
      "A10",
      "/OE",
      "VPP",
      "A9",
      "A8",
      "VCC"
    ],
    "specs": [
      {
        "label": "Supply voltage",
        "value": "5V"
      },
      {
        "label": "Programming voltage",
        "value": "≈21–25V (varies)"
      },
      {
        "label": "Speed",
        "value": "200–450ns"
      },
      {
        "label": "Era",
        "value": "late 1970s–1980s"
      },
      {
        "label": "Packages",
        "value": "DIP-24"
      }
    ],
    "howItWorks": "AMD's second-source EPROMs (AM2716/AM2732 class): standard single-supply family behaviour under AMD marking.\n\nSee the corresponding size-class entries."
  },
  {
    "slug": "nm2764",
    "id": "NM2764",
    "kind": "part",
    "category": "rom",
    "subcategory": "EPROM",
    "technology": "UV EPROM",
    "description": "National Semiconductor second-source parts.",
    "notes": "Pin-compatible with Intel 2764/27256. NM2764 pinout shown (28-pin). NM27256 adds A14 on pin 27.",
    "partNumbers": [
      {
        "part": "NM2764",
        "manufacturer": "Generic"
      },
      {
        "part": "NM27256",
        "manufacturer": "Generic"
      }
    ],
    "era": "1980s",
    "organization": "8K×8 / 32K×8",
    "capacityBits": "64 Kb–256 Kb",
    "pinCount": 28,
    "packages": [
      "DIP-28"
    ],
    "datasheets": [
      {
        "url": "https://www.alldatasheet.com/view.jsp?Searchword=NM2764"
      }
    ],
    "replacements": [
      {
        "part": "2764",
        "kind": "drop-in",
        "note": "or matching size class"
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
      "VPP",
      "A12",
      "A7",
      "A6",
      "A5",
      "A4",
      "A3",
      "A2",
      "A1",
      "A0",
      "D0",
      "D1",
      "D2",
      "GND",
      "D3",
      "D4",
      "D5",
      "D6",
      "D7",
      "/CE",
      "A10",
      "/OE",
      "A11",
      "A9",
      "A8",
      "NC",
      "/PGM",
      "VCC"
    ],
    "specs": [
      {
        "label": "Supply voltage",
        "value": "5V"
      },
      {
        "label": "Programming voltage",
        "value": "≈12.5–21V"
      },
      {
        "label": "Speed",
        "value": "150–250ns"
      },
      {
        "label": "Era",
        "value": "1980s"
      },
      {
        "label": "Packages",
        "value": "DIP-28"
      }
    ],
    "howItWorks": "National Semiconductor second-source EPROM family (NM/NMC markings) across the 2764/27256 classes; standard behaviour per size.\n\nSee the corresponding size-class entries."
  },
  {
    "slug": "km2764",
    "id": "KM2764",
    "kind": "part",
    "category": "rom",
    "subcategory": "EPROM",
    "technology": "UV EPROM",
    "description": "Late-80s vendor-marked 2764 equivalents.",
    "notes": "Pin-compatible with Intel 2764. DIP-28 pinout shown.",
    "partNumbers": [
      {
        "part": "KM2764",
        "manufacturer": "Samsung"
      },
      {
        "part": "P2764",
        "manufacturer": "INTEL",
        "attested": true
      },
      {
        "part": "2764",
        "manufacturer": "SEEQ",
        "attested": true
      }
    ],
    "era": "late 1980s",
    "organization": "8K×8",
    "capacityBits": 65536,
    "pinCount": 28,
    "packages": [
      "DIP-28",
      "PLCC"
    ],
    "datasheets": [
      {
        "url": "https://www.alldatasheet.com/view.jsp?Searchword=KM2764"
      }
    ],
    "replacements": [
      {
        "part": "2764",
        "kind": "drop-in"
      },
      {
        "part": "27128",
        "kind": "drop-in",
        "note": "pin compatible, stated by Intel Memory Components Handbook (1984)",
        "attested": true
      },
      {
        "part": "8051",
        "kind": "functional",
        "note": "functional equivalent, stated by Intel Memory Components Handbook (1984)",
        "attested": true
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
        "confidence": "high",
        "source": "ic_database: Intel Memory Components Handbook (1984); SEEQ Data Book (1990)"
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
      },
      "citations": {
        "status": "unconfirmed",
        "confidence": "high",
        "source": "ic_database: Intel Memory Components Handbook (1984); SEEQ Data Book (1990)"
      }
    },
    "pinout": [
      "VPP",
      "A12",
      "A7",
      "A6",
      "A5",
      "A4",
      "A3",
      "A2",
      "A1",
      "A0",
      "D0",
      "D1",
      "D2",
      "GND",
      "D3",
      "D4",
      "D5",
      "D6",
      "D7",
      "/CE",
      "A10",
      "/OE",
      "A11",
      "A9",
      "A8",
      "NC",
      "/PGM",
      "VCC"
    ],
    "specs": [
      {
        "label": "Supply voltage",
        "value": "5V"
      },
      {
        "label": "Programming voltage",
        "value": "≈12.5V"
      },
      {
        "label": "Speed",
        "value": "120–200ns"
      },
      {
        "label": "Era",
        "value": "late 1980s"
      },
      {
        "label": "Packages",
        "value": "DIP-28, PLCC"
      }
    ],
    "howItWorks": "Samsung-lineage (KM prefix) 2764-class second source from the late-80s wave; standard family behaviour.\n\nSee the 2764 entry.",
    "corpusKey": "2764",
    "citations": [
      {
        "id": "1984_Intel_Memory_Components_Handbook",
        "title": "Intel Memory Components Handbook",
        "publisher": "INTEL",
        "year": 1984,
        "part": "P2764"
      },
      {
        "id": "1990_SEEQ_Data_Book",
        "title": "SEEQ Data Book",
        "publisher": "SEEQ",
        "year": 1990,
        "part": "2764"
      }
    ]
  },
  {
    "slug": "pal16l8-tables-decodes",
    "id": "PAL16L8 (tables/decodes)",
    "kind": "family",
    "category": "rom",
    "subcategory": "Programmable logic (often used like PROM/ROM)",
    "technology": "PLD (used as lookup/decoder)",
    "description": "Not ROM, but frequently replaces small PROM/ROM tables in designs.",
    "partNumbers": [
      {
        "part": "PAL16L8 (tables/decodes)",
        "manufacturer": "Generic"
      },
      {
        "part": "GAL16V8 (later)",
        "manufacturer": "Generic"
      }
    ],
    "era": "1980s",
    "organization": "logic equations",
    "capacityBits": "small (equations)",
    "pinCount": 20,
    "packages": [
      "DIP"
    ],
    "datasheets": [
      {
        "url": "https://www.alldatasheet.com/view.jsp?Searchword=PAL16L8 (TABLES/DECODES)"
      }
    ],
    "replacements": [
      {
        "part": "GAL16V8",
        "kind": "drop-in",
        "note": "electrically erasable, absorbs PAL16L8 equations"
      },
      {
        "part": "ATF16V8",
        "kind": "modern",
        "note": "the in-production GAL equivalent"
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
      "I0/CLK",
      "I1",
      "I2",
      "I3",
      "I4",
      "I5",
      "I6",
      "I7",
      "I8",
      "GND",
      "I9",
      "I/O7",
      "I/O6",
      "I/O5",
      "I/O4",
      "I/O3",
      "I/O2",
      "I/O1",
      "I/O0",
      "VCC"
    ],
    "specs": [
      {
        "label": "Supply voltage",
        "value": "5V"
      },
      {
        "label": "Speed",
        "value": "10–25ns"
      },
      {
        "label": "Era",
        "value": "1980s"
      },
      {
        "label": "Packages",
        "value": "DIP"
      }
    ],
    "howItWorks": "Not a ROM: the PAL16L8 is programmable AND-OR logic that DESIGNS of the era used where a small PROM table might otherwise sit - address decoding, bus control, simple state logic. Ten inputs, eight (six feedback-capable) active-low outputs, fuse-programmed sum-of-products terms.\n\nIn preservation work PALs are the hard case: registered/secured parts resist dumping, and recovering equations may need brute-force analysis. The GAL16V8 reproduces unsecured PAL16L8 designs directly - this site's GAL Assembler exists for exactly that workflow."
  }
];
