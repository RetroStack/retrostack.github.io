/**
 * GENERATED FILE - do not edit by hand.
 *
 * Seeded by scripts/generate-component-catalog.ts from
 * research/WebGAL/lists/unified_ic_catalog.json; provenance confirmations
 * are stamped by scripts/confirm-component.ts. Regenerating overwrites
 * everything except sections whose provenance an operator confirmed.
 */
import type { ComponentEntry } from "@/resources/catalog/lib/types";

export const SRAM_COMPONENTS: ComponentEntry[] = [
  {
    "slug": "intel-1101-1101a",
    "id": "Intel 1101 / 1101A",
    "kind": "family",
    "category": "sram",
    "subcategory": "PMOS",
    "technology": "PMOS",
    "description": "Very early SRAM; mostly of historical/collector interest.",
    "partNumbers": [
      {
        "part": "Intel 1101 / 1101A",
        "manufacturer": "Generic"
      }
    ],
    "era": "1969–71",
    "organization": "256×1",
    "capacityBits": 256,
    "pinCount": 16,
    "packages": [
      "DIP-16"
    ],
    "datasheets": [
      {
        "url": "https://www.alldatasheet.com/view.jsp?Searchword=INTEL 1101 / 1101A"
      },
      {
        "url": "https://archive.org/search?query=INTEL 1101 / 1101A%20datasheet"
      }
    ],
    "replacements": [],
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
      }
    },
    "pinout": [
      "GND",
      "A1",
      "A2",
      "A6",
      "A7",
      "CS",
      "A4",
      "A5",
      "VCC",
      "VDD",
      "A3",
      "A0",
      "Dout",
      "Din",
      "WE",
      "VGG"
    ],
    "specs": [
      {
        "label": "Supply voltage",
        "value": "5 V"
      },
      {
        "label": "Speed",
        "value": "100–300ns"
      },
      {
        "label": "Era",
        "value": "1969–71"
      },
      {
        "label": "Packages",
        "value": "DIP-16"
      }
    ]
  },
  {
    "slug": "intel-3101",
    "id": "Intel 3101",
    "kind": "part",
    "category": "sram",
    "subcategory": "Bipolar TTL",
    "technology": "Bipolar TTL",
    "description": "Intel's first commercial product (1969). Very early bipolar SRAM.",
    "partNumbers": [
      {
        "part": "Intel 3101",
        "manufacturer": "Generic"
      }
    ],
    "era": "1969",
    "organization": "16×4",
    "capacityBits": 64,
    "pinCount": 16,
    "packages": [
      "DIP-16"
    ],
    "datasheets": [
      {
        "url": "https://www.alldatasheet.com/view.jsp?Searchword=INTEL 3101"
      },
      {
        "url": "https://www.datasheetarchive.com/INTEL 3101-datasheet.html"
      },
      {
        "url": "https://archive.org/search?query=INTEL 3101%20datasheet"
      }
    ],
    "replacements": [],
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
      }
    },
    "pinout": [
      "A0",
      "A1",
      "A2",
      "A3",
      "WE",
      "CS",
      "GND",
      "Dout4",
      "Dout3",
      "Dout2",
      "Dout1",
      "Din4",
      "Din3",
      "Din2",
      "Din1",
      "VCC"
    ],
    "specs": [
      {
        "label": "Supply voltage",
        "value": "5 V"
      },
      {
        "label": "Speed",
        "value": "60ns"
      },
      {
        "label": "Era",
        "value": "1969"
      },
      {
        "label": "Packages",
        "value": "DIP-16"
      }
    ]
  },
  {
    "slug": "74ls189-74s189",
    "id": "74LS189 / 74S189",
    "kind": "family",
    "category": "sram",
    "subcategory": "TTL",
    "technology": "TTL",
    "description": "TTL RAM with inverted outputs. 74S189 is Schottky (faster), 74LS189 is Low-power Schottky.",
    "partNumbers": [
      {
        "part": "74LS189 / 74S189",
        "manufacturer": "Generic"
      }
    ],
    "era": "1970s",
    "organization": "16×4",
    "capacityBits": 64,
    "pinCount": 16,
    "packages": [
      "DIP-16"
    ],
    "datasheets": [
      {
        "url": "https://www.alldatasheet.com/view.jsp?Searchword=74LS189 / 74S189"
      },
      {
        "url": "https://archive.org/search?query=74LS189 / 74S189%20datasheet"
      }
    ],
    "replacements": [],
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
      }
    },
    "pinout": [
      "A0",
      "CS",
      "WE",
      "D1",
      "D2",
      "D3",
      "D4",
      "GND",
      "O4",
      "O3",
      "O2",
      "O1",
      "A3",
      "A2",
      "A1",
      "VCC"
    ],
    "specs": [
      {
        "label": "Supply voltage",
        "value": "5 V"
      },
      {
        "label": "Speed",
        "value": "35–50ns"
      },
      {
        "label": "Era",
        "value": "1970s"
      },
      {
        "label": "Packages",
        "value": "DIP-16"
      }
    ]
  },
  {
    "slug": "93l422-93422",
    "id": "93L422 / 93422",
    "kind": "family",
    "category": "sram",
    "subcategory": "TTL Bipolar",
    "technology": "TTL Bipolar",
    "description": "Very common in arcade games (color palette RAM, etc). 93L422 is low-power version.",
    "partNumbers": [
      {
        "part": "93L422 / 93422",
        "manufacturer": "Generic"
      }
    ],
    "era": "1970s",
    "organization": "256×4",
    "capacityBits": 1024,
    "pinCount": 16,
    "packages": [
      "DIP-16"
    ],
    "datasheets": [
      {
        "url": "https://www.alldatasheet.com/view.jsp?Searchword=93L422 / 93422"
      },
      {
        "url": "https://archive.org/search?query=93L422 / 93422%20datasheet"
      }
    ],
    "replacements": [],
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
      }
    },
    "pinout": [
      "A5",
      "A4",
      "A3",
      "A0",
      "A1",
      "A2",
      "D1",
      "GND",
      "D2",
      "D3",
      "D4",
      "WE",
      "A6",
      "A7",
      "CS",
      "VCC"
    ],
    "specs": [
      {
        "label": "Supply voltage",
        "value": "5 V"
      },
      {
        "label": "Speed",
        "value": "35–60ns"
      },
      {
        "label": "Era",
        "value": "1970s"
      },
      {
        "label": "Packages",
        "value": "DIP-16"
      }
    ]
  },
  {
    "slug": "93415",
    "id": "93415",
    "kind": "part",
    "category": "sram",
    "subcategory": "TTL Bipolar",
    "technology": "TTL Bipolar",
    "description": "1K×1 bipolar SRAM, used in high-speed applications.",
    "notes": "Compatible with 93425, 2125, 74S189. Used in Pac-Man and other arcade games.",
    "partNumbers": [
      {
        "part": "93415",
        "manufacturer": "Generic"
      },
      {
        "part": "HM93415",
        "manufacturer": "Hitachi"
      },
      {
        "part": "HM93415",
        "manufacturer": "Renesas"
      },
      {
        "part": "UPD93415",
        "manufacturer": "NEC"
      },
      {
        "part": "UPD93415",
        "manufacturer": "Renesas"
      },
      {
        "part": "TC93415",
        "manufacturer": "Toshiba"
      },
      {
        "part": "MB93415",
        "manufacturer": "Fujitsu"
      },
      {
        "part": "MB93415",
        "manufacturer": "Spansion"
      },
      {
        "part": "TMS93415",
        "manufacturer": "Texas Instruments"
      },
      {
        "part": "MCM93415",
        "manufacturer": "Motorola"
      },
      {
        "part": "MCM93415",
        "manufacturer": "ON Semiconductor"
      },
      {
        "part": "KM93415",
        "manufacturer": "Samsung"
      },
      {
        "part": "HY93415",
        "manufacturer": "Hyundai"
      },
      {
        "part": "HY93415",
        "manufacturer": "Hynix"
      },
      {
        "part": "HY93415",
        "manufacturer": "SK Hynix"
      },
      {
        "part": "CY93415",
        "manufacturer": "Cypress"
      },
      {
        "part": "CY93415",
        "manufacturer": "Infineon"
      },
      {
        "part": "IDT93415",
        "manufacturer": "IDT"
      },
      {
        "part": "IDT93415",
        "manufacturer": "Renesas"
      },
      {
        "part": "IS93415",
        "manufacturer": "ISSI"
      },
      {
        "part": "UM93415",
        "manufacturer": "UMC"
      },
      {
        "part": "M5M93415",
        "manufacturer": "Mitsubishi"
      },
      {
        "part": "M5M93415",
        "manufacturer": "Renesas"
      }
    ],
    "era": "1970s",
    "organization": "1024×1",
    "capacityBits": 1024,
    "pinCount": 16,
    "packages": [
      "DIP-16"
    ],
    "datasheets": [
      {
        "url": "https://www.datasheetarchive.com/pdf/download.php?id=93415"
      },
      {
        "url": "https://www.alldatasheet.com/view.jsp?Searchword=93415"
      },
      {
        "url": "https://www.datasheetarchive.com/93415-datasheet.html"
      },
      {
        "url": "https://archive.org/search?query=93415%20datasheet"
      }
    ],
    "replacements": [],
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
      }
    },
    "pinout": [
      "/CS",
      "A0",
      "A1",
      "A2",
      "A3",
      "A4",
      "DOUT",
      "GND",
      "A5",
      "A6",
      "A7",
      "A8",
      "A9",
      "/WE",
      "DIN",
      "VCC"
    ],
    "specs": [
      {
        "label": "Supply voltage",
        "value": "5 V"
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
    ]
  },
  {
    "slug": "intel-2102-2102a",
    "id": "Intel 2102 / 2102A",
    "kind": "family",
    "category": "sram",
    "subcategory": "NMOS",
    "technology": "NMOS",
    "description": "Classic early microcomputer SRAM.",
    "partNumbers": [
      {
        "part": "Intel 2102 / 2102A",
        "manufacturer": "Generic"
      }
    ],
    "era": "~1972+",
    "organization": "1K×1",
    "capacityBits": 1024,
    "pinCount": 16,
    "packages": [
      "DIP-16"
    ],
    "datasheets": [
      {
        "url": "https://www.alldatasheet.com/view.jsp?Searchword=INTEL 2102 / 2102A"
      },
      {
        "url": "https://archive.org/search?query=INTEL 2102 / 2102A%20datasheet"
      }
    ],
    "replacements": [],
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
      }
    },
    "pinout": [
      "A6",
      "A5",
      "WE",
      "A1",
      "A2",
      "A3",
      "A4",
      "A0",
      "GND",
      "VCC",
      "Din",
      "Dout",
      "CS",
      "A9",
      "A8",
      "A7"
    ],
    "specs": [
      {
        "label": "Supply voltage",
        "value": "5 V"
      },
      {
        "label": "Speed",
        "value": "350–500ns"
      },
      {
        "label": "Era",
        "value": "~1972+"
      },
      {
        "label": "Packages",
        "value": "DIP-16"
      }
    ]
  },
  {
    "slug": "intel-2111-and-compatibles",
    "id": "Intel 2111 (and compatibles)",
    "kind": "family",
    "category": "sram",
    "subcategory": "NMOS",
    "technology": "NMOS",
    "description": "Small nibble-wide SRAM used on older logic boards.",
    "notes": "Intel 2111: 256×4 nibble-wide SRAM. Consult Intel Memory Design Handbook for pinout.",
    "partNumbers": [
      {
        "part": "Intel 2111 (and compatibles)",
        "manufacturer": "Generic"
      }
    ],
    "era": "mid‑70s",
    "organization": "256×4",
    "capacityBits": 1024,
    "pinCount": 18,
    "packages": [
      "DIP-18"
    ],
    "datasheets": [
      {
        "url": "https://www.alldatasheet.com/view.jsp?Searchword=INTEL 2111 (AND COMPATIBLES)"
      },
      {
        "url": "https://www.datasheetarchive.com/INTEL 2111 (AND COMPATIBLES)-datasheet.html"
      },
      {
        "url": "https://archive.org/search?query=INTEL 2111 (AND COMPATIBLES)%20datasheet"
      }
    ],
    "replacements": [],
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
      }
    },
    "specs": [
      {
        "label": "Supply voltage",
        "value": "5 V"
      },
      {
        "label": "Speed",
        "value": "200–450ns"
      },
      {
        "label": "Era",
        "value": "mid‑70s"
      },
      {
        "label": "Packages",
        "value": "DIP-18"
      }
    ]
  },
  {
    "slug": "mws5101-5101",
    "id": "MWS5101 / 5101",
    "kind": "family",
    "category": "sram",
    "subcategory": "CMOS",
    "technology": "CMOS",
    "description": "Low-power CMOS SRAM, very common in pinball machines and arcade battery-backed RAM.",
    "partNumbers": [
      {
        "part": "MWS5101 / 5101",
        "manufacturer": "Generic"
      }
    ],
    "era": "1970s",
    "organization": "256×4",
    "capacityBits": 1024,
    "pinCount": 22,
    "packages": [
      "DIP-22"
    ],
    "datasheets": [
      {
        "url": "https://www.alldatasheet.com/view.jsp?Searchword=MWS5101 / 5101"
      },
      {
        "url": "https://archive.org/search?query=MWS5101 / 5101%20datasheet"
      }
    ],
    "replacements": [],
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
      }
    },
    "pinout": [
      "NC",
      "A4",
      "A5",
      "A6",
      "A7",
      "A0",
      "A1",
      "A2",
      "A3",
      "I/O1",
      "GND",
      "I/O2",
      "I/O3",
      "I/O4",
      "CS",
      "WE",
      "OE",
      "NC",
      "VDD",
      "NC",
      "NC",
      "VCC"
    ],
    "specs": [
      {
        "label": "Supply voltage",
        "value": "5 V"
      },
      {
        "label": "Speed",
        "value": "450–650ns"
      },
      {
        "label": "Era",
        "value": "1970s"
      },
      {
        "label": "Packages",
        "value": "DIP-22"
      }
    ]
  },
  {
    "slug": "hm-6508-hm6508",
    "id": "HM-6508 / HM6508",
    "kind": "family",
    "category": "sram",
    "subcategory": "CMOS",
    "technology": "CMOS",
    "description": "Low-power CMOS 1K×1 SRAM, commonly used in battery-backed applications.",
    "notes": "Hitachi CMOS 1K×1 SRAM. 18-pin DIP with 10 address lines. Similar to TC5501.",
    "partNumbers": [
      {
        "part": "HM-6508 / HM6508",
        "manufacturer": "Generic"
      }
    ],
    "era": "1970s–80s",
    "organization": "1024×1",
    "capacityBits": 1024,
    "pinCount": 18,
    "packages": [
      "DIP-18"
    ],
    "datasheets": [
      {
        "url": "https://www.alldatasheet.com/view.jsp?Searchword=HM-6508 / HM6508"
      },
      {
        "url": "https://archive.org/search?query=HM-6508 / HM6508%20datasheet"
      }
    ],
    "replacements": [],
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
      }
    },
    "specs": [
      {
        "label": "Supply voltage",
        "value": "5 V"
      },
      {
        "label": "Speed",
        "value": "250ns"
      },
      {
        "label": "Era",
        "value": "1970s–80s"
      },
      {
        "label": "Packages",
        "value": "DIP-18"
      }
    ]
  },
  {
    "slug": "hm-6504-hm6504",
    "id": "HM-6504 / HM6504",
    "kind": "family",
    "category": "sram",
    "subcategory": "CMOS",
    "technology": "CMOS",
    "description": "Low-power CMOS 4K×1 SRAM.",
    "notes": "Hitachi CMOS 4K×1 SRAM. 18-pin DIP with 12 address lines.",
    "partNumbers": [
      {
        "part": "HM-6504 / HM6504",
        "manufacturer": "Generic"
      }
    ],
    "era": "1980s",
    "organization": "4096×1",
    "capacityBits": 4096,
    "pinCount": 18,
    "packages": [
      "DIP-18"
    ],
    "datasheets": [
      {
        "url": "https://www.alldatasheet.com/view.jsp?Searchword=HM-6504 / HM6504"
      },
      {
        "url": "https://archive.org/search?query=HM-6504 / HM6504%20datasheet"
      }
    ],
    "replacements": [],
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
      }
    },
    "specs": [
      {
        "label": "Supply voltage",
        "value": "5 V"
      },
      {
        "label": "Speed",
        "value": "200–300ns"
      },
      {
        "label": "Era",
        "value": "1980s"
      },
      {
        "label": "Packages",
        "value": "DIP-18"
      }
    ]
  },
  {
    "slug": "cdp1822",
    "id": "CDP1822",
    "kind": "part",
    "category": "sram",
    "subcategory": "CMOS",
    "technology": "CMOS",
    "description": "RCA COSMAC family CMOS SRAM, used with CDP1802 processor systems.",
    "partNumbers": [
      {
        "part": "CDP1822",
        "manufacturer": "Generic"
      }
    ],
    "era": "1970s–80s",
    "organization": "256×4",
    "capacityBits": 1024,
    "pinCount": 18,
    "packages": [
      "DIP-18"
    ],
    "datasheets": [
      {
        "url": "https://www.alldatasheet.com/view.jsp?Searchword=CDP1822"
      },
      {
        "url": "https://www.datasheetarchive.com/CDP1822-datasheet.html"
      },
      {
        "url": "https://archive.org/search?query=CDP1822%20datasheet"
      }
    ],
    "replacements": [],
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
      }
    },
    "pinout": [
      "NC",
      "A1",
      "A2",
      "A3",
      "A4",
      "A5",
      "A6",
      "A7",
      "GND",
      "A0",
      "I/O4",
      "I/O3",
      "I/O2",
      "I/O1",
      "WE",
      "CS",
      "NC",
      "VCC"
    ],
    "specs": [
      {
        "label": "Supply voltage",
        "value": "5 V"
      },
      {
        "label": "Speed",
        "value": "300–600ns"
      },
      {
        "label": "Era",
        "value": "1970s–80s"
      },
      {
        "label": "Packages",
        "value": "DIP-18"
      }
    ]
  },
  {
    "slug": "tc5514",
    "id": "TC5514",
    "kind": "part",
    "category": "sram",
    "subcategory": "CMOS",
    "technology": "CMOS",
    "description": "Low-power CMOS SRAM. Famous for use in Roland TB-303 synthesizer.",
    "partNumbers": [
      {
        "part": "TC5514",
        "manufacturer": "Toshiba"
      }
    ],
    "era": "1980s",
    "organization": "1024×4",
    "capacityBits": 4096,
    "pinCount": 18,
    "packages": [
      "DIP-18"
    ],
    "datasheets": [
      {
        "url": "https://www.datasheetarchive.com/pdf/download.php?id=tc5514"
      },
      {
        "url": "https://www.alldatasheet.com/view.jsp?Searchword=TC5514"
      },
      {
        "url": "https://www.datasheetarchive.com/TC5514-datasheet.html"
      },
      {
        "url": "https://archive.org/search?query=TC5514%20datasheet"
      }
    ],
    "replacements": [],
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
      }
    },
    "pinout": [
      "A6",
      "A5",
      "A4",
      "A3",
      "A0",
      "A1",
      "A2",
      "CS",
      "GND",
      "WE",
      "I/O4",
      "I/O3",
      "I/O2",
      "I/O1",
      "A9",
      "A8",
      "A7",
      "VCC"
    ],
    "specs": [
      {
        "label": "Supply voltage",
        "value": "5 V"
      },
      {
        "label": "Speed",
        "value": "450ns"
      },
      {
        "label": "Era",
        "value": "1980s"
      },
      {
        "label": "Packages",
        "value": "DIP-18"
      }
    ]
  },
  {
    "slug": "mcm6810",
    "id": "MCM6810",
    "kind": "part",
    "category": "sram",
    "subcategory": "NMOS",
    "technology": "NMOS",
    "description": "Motorola's SRAM for 6800 microprocessor systems. Common in early micros.",
    "partNumbers": [
      {
        "part": "MCM6810",
        "manufacturer": "Motorola"
      },
      {
        "part": "MCM6810",
        "manufacturer": "ON Semiconductor"
      }
    ],
    "era": "1970s",
    "organization": "128×8",
    "capacityBits": 1024,
    "pinCount": 24,
    "packages": [
      "DIP-24"
    ],
    "datasheets": [
      {
        "url": "https://www.alldatasheet.com/view.jsp?Searchword=MCM6810"
      },
      {
        "url": "https://www.datasheetarchive.com/MCM6810-datasheet.html"
      },
      {
        "url": "https://archive.org/search?query=MCM6810%20datasheet"
      }
    ],
    "replacements": [],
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
      }
    },
    "pinout": [
      "VCC",
      "D0",
      "D1",
      "D2",
      "D3",
      "D4",
      "D5",
      "D6",
      "D7",
      "A0",
      "A1",
      "GND",
      "A2",
      "A3",
      "A4",
      "A5",
      "A6",
      "RW",
      "CS2",
      "CS1",
      "CS0",
      "CS3",
      "CS4",
      "CS5"
    ],
    "specs": [
      {
        "label": "Supply voltage",
        "value": "5 V"
      },
      {
        "label": "Speed",
        "value": "450–575ns"
      },
      {
        "label": "Era",
        "value": "1970s"
      },
      {
        "label": "Packages",
        "value": "DIP-24"
      }
    ]
  },
  {
    "slug": "2147-family-e-g-am2147",
    "id": "2147 family (e.g., Am2147)",
    "kind": "family",
    "category": "sram",
    "subcategory": "NMOS/HMOS",
    "technology": "NMOS/HMOS",
    "description": "Common bit-slice SRAM for video/logic buffering.",
    "partNumbers": [
      {
        "part": "2147 family (e.g., Am2147)",
        "manufacturer": "Generic"
      }
    ],
    "era": "late‑70s",
    "organization": "4K×1",
    "capacityBits": 4096,
    "pinCount": 18,
    "packages": [
      "DIP-18"
    ],
    "datasheets": [
      {
        "url": "https://www.alldatasheet.com/view.jsp?Searchword=2147 FAMILY (E.G., AM2147)"
      },
      {
        "url": "https://www.datasheetarchive.com/2147 FAMILY (E.G., AM2147)-datasheet.html"
      },
      {
        "url": "https://archive.org/search?query=2147 FAMILY (E.G., AM2147)%20datasheet"
      }
    ],
    "replacements": [],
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
      }
    },
    "pinout": [
      "A0",
      "A1",
      "A2",
      "A3",
      "A4",
      "A5",
      "Dout",
      "WE",
      "GND",
      "CS",
      "Din",
      "A11",
      "A10",
      "A9",
      "A8",
      "A7",
      "A6",
      "VCC"
    ],
    "specs": [
      {
        "label": "Supply voltage",
        "value": "5 V"
      },
      {
        "label": "Speed",
        "value": "55–250ns"
      },
      {
        "label": "Era",
        "value": "late‑70s"
      },
      {
        "label": "Packages",
        "value": "DIP-18"
      }
    ]
  },
  {
    "slug": "2114-family-e-g-mm2114-f2114",
    "id": "2114 family (e.g., MM2114, F2114)",
    "kind": "family",
    "category": "sram",
    "subcategory": "NMOS",
    "technology": "NMOS",
    "description": "One of the most common arcade/micro SRAMs.",
    "partNumbers": [
      {
        "part": "2114 family (e.g., MM2114, F2114)",
        "manufacturer": "Generic"
      }
    ],
    "era": "~1975+",
    "organization": "1K×4",
    "capacityBits": 4096,
    "pinCount": 18,
    "packages": [
      "DIP-18"
    ],
    "datasheets": [
      {
        "url": "https://www.alldatasheet.com/view.jsp?Searchword=2114 FAMILY (E.G., MM2114, F2114)"
      },
      {
        "url": "https://www.datasheetarchive.com/2114 FAMILY (E.G., MM2114, F2114)-datasheet.html"
      },
      {
        "url": "https://archive.org/search?query=2114 FAMILY (E.G., MM2114, F2114)%20datasheet"
      }
    ],
    "replacements": [],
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
      }
    },
    "pinout": [
      "A6",
      "A5",
      "A4",
      "A3",
      "A0",
      "A1",
      "A2",
      "CS",
      "GND",
      "WE",
      "I/O4",
      "I/O3",
      "I/O2",
      "I/O1",
      "A9",
      "A8",
      "A7",
      "VCC"
    ],
    "specs": [
      {
        "label": "Supply voltage",
        "value": "5 V"
      },
      {
        "label": "Speed",
        "value": "200–450ns"
      },
      {
        "label": "Era",
        "value": "~1975+"
      },
      {
        "label": "Packages",
        "value": "DIP-18"
      }
    ]
  },
  {
    "slug": "am2149",
    "id": "AM2149",
    "kind": "part",
    "category": "sram",
    "subcategory": "CMOS",
    "technology": "CMOS",
    "description": "High-speed CMOS replacement for 2114. Pin-compatible but much faster.",
    "partNumbers": [
      {
        "part": "AM2149",
        "manufacturer": "AMD"
      },
      {
        "part": "AM2149",
        "manufacturer": "Spansion"
      }
    ],
    "era": "1980s",
    "organization": "1024×4",
    "capacityBits": 4096,
    "pinCount": 18,
    "packages": [
      "DIP-18"
    ],
    "datasheets": [
      {
        "url": "https://www.datasheetarchive.com/pdf/download.php?id=am2149"
      },
      {
        "url": "https://www.alldatasheet.com/view.jsp?Searchword=AM2149"
      },
      {
        "url": "https://www.datasheetarchive.com/AM2149-datasheet.html"
      },
      {
        "url": "https://archive.org/search?query=AM2149%20datasheet"
      }
    ],
    "replacements": [],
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
      }
    },
    "pinout": [
      "A6",
      "A5",
      "A4",
      "A3",
      "A0",
      "A1",
      "A2",
      "CS",
      "GND",
      "WE",
      "I/O4",
      "I/O3",
      "I/O2",
      "I/O1",
      "A9",
      "A8",
      "A7",
      "VCC"
    ],
    "specs": [
      {
        "label": "Supply voltage",
        "value": "5 V"
      },
      {
        "label": "Speed",
        "value": "35–70ns"
      },
      {
        "label": "Era",
        "value": "1980s"
      },
      {
        "label": "Packages",
        "value": "DIP-18"
      }
    ]
  },
  {
    "slug": "cmos-2114-compatible-often-5114-family",
    "id": "CMOS 2114-compatible (often 5114 family)",
    "kind": "family",
    "category": "sram",
    "subcategory": "CMOS",
    "technology": "CMOS",
    "description": "Lower power drop-in for 2114 in many cases (verify pinout/control pins).",
    "partNumbers": [
      {
        "part": "CMOS 2114-compatible (often 5114 family)",
        "manufacturer": "Generic"
      }
    ],
    "era": "1980s",
    "organization": "1K×4",
    "capacityBits": 4096,
    "pinCount": 18,
    "packages": [
      "DIP-18"
    ],
    "datasheets": [
      {
        "url": "https://www.alldatasheet.com/view.jsp?Searchword=CMOS 2114-COMPATIBLE (OFTEN 5114 FAMILY)"
      },
      {
        "url": "https://www.datasheetarchive.com/CMOS 2114-COMPATIBLE (OFTEN 5114 FAMILY)-datasheet.html"
      },
      {
        "url": "https://archive.org/search?query=CMOS 2114-COMPATIBLE (OFTEN 5114 FAMILY)%20datasheet"
      }
    ],
    "replacements": [],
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
      }
    },
    "pinout": [
      "A6",
      "A5",
      "A4",
      "A3",
      "A0",
      "A1",
      "A2",
      "CS",
      "GND",
      "WE",
      "I/O4",
      "I/O3",
      "I/O2",
      "I/O1",
      "A9",
      "A8",
      "A7",
      "VCC"
    ],
    "specs": [
      {
        "label": "Supply voltage",
        "value": "5 V"
      },
      {
        "label": "Speed",
        "value": "70–200ns"
      },
      {
        "label": "Era",
        "value": "1980s"
      },
      {
        "label": "Packages",
        "value": "DIP-18"
      }
    ]
  },
  {
    "slug": "mk4104",
    "id": "MK4104",
    "kind": "part",
    "category": "sram",
    "subcategory": "NMOS",
    "technology": "NMOS",
    "description": "Mostek 4K×1 SRAM, predecessor to higher-density parts.",
    "notes": "Mostek 4K×1 SRAM, 18-pin DIP. Similar to TMS4044. 12 address lines, separate DIN/DOUT.",
    "partNumbers": [
      {
        "part": "MK4104",
        "manufacturer": "Mostek"
      },
      {
        "part": "MK4104",
        "manufacturer": "SGS-Thomson"
      },
      {
        "part": "MK4104",
        "manufacturer": "STMicroelectronics"
      }
    ],
    "era": "1970s–80s",
    "organization": "4096×1",
    "capacityBits": 4096,
    "pinCount": 18,
    "packages": [
      "DIP-18"
    ],
    "datasheets": [
      {
        "url": "https://www.alldatasheet.com/view.jsp?Searchword=MK4104"
      },
      {
        "url": "https://www.datasheetarchive.com/MK4104-datasheet.html"
      },
      {
        "url": "https://archive.org/search?query=MK4104%20datasheet"
      }
    ],
    "replacements": [],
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
      }
    },
    "specs": [
      {
        "label": "Supply voltage",
        "value": "5 V"
      },
      {
        "label": "Speed",
        "value": "150–200ns"
      },
      {
        "label": "Era",
        "value": "1970s–80s"
      },
      {
        "label": "Packages",
        "value": "DIP-18"
      }
    ]
  },
  {
    "slug": "mk4801",
    "id": "MK4801",
    "kind": "part",
    "category": "sram",
    "subcategory": "NMOS",
    "technology": "NMOS",
    "description": "Early 1K×8 SRAM from Mostek.",
    "notes": "Mostek 1K×8 SRAM, 24-pin DIP. Similar pinout to 6116 (2K×8) without A10.",
    "partNumbers": [
      {
        "part": "MK4801",
        "manufacturer": "Mostek"
      },
      {
        "part": "MK4801",
        "manufacturer": "SGS-Thomson"
      },
      {
        "part": "MK4801",
        "manufacturer": "STMicroelectronics"
      }
    ],
    "era": "late‑70s–80s",
    "organization": "1024×8",
    "capacityBits": 8192,
    "pinCount": 24,
    "packages": [
      "DIP-24"
    ],
    "datasheets": [
      {
        "url": "https://www.alldatasheet.com/view.jsp?Searchword=MK4801"
      },
      {
        "url": "https://www.datasheetarchive.com/MK4801-datasheet.html"
      },
      {
        "url": "https://archive.org/search?query=MK4801%20datasheet"
      }
    ],
    "replacements": [],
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
      }
    },
    "specs": [
      {
        "label": "Supply voltage",
        "value": "5 V"
      },
      {
        "label": "Speed",
        "value": "55–90ns"
      },
      {
        "label": "Era",
        "value": "late‑70s–80s"
      },
      {
        "label": "Packages",
        "value": "DIP-24"
      }
    ]
  },
  {
    "slug": "mostek-mk4118-and-compatibles",
    "id": "Mostek MK4118 (and compatibles)",
    "kind": "family",
    "category": "sram",
    "subcategory": "NMOS",
    "technology": "NMOS",
    "description": "Popular 8-bit wide SRAM before 2K×8 became dominant.",
    "notes": "Mostek 1K×8 SRAM, 24-pin DIP. Predecessor to 6116 family. Consult Mostek databook for pinout.",
    "partNumbers": [
      {
        "part": "Mostek MK4118 (and compatibles)",
        "manufacturer": "Generic"
      }
    ],
    "era": "late‑70s",
    "organization": "1K×8",
    "capacityBits": 8192,
    "pinCount": 24,
    "packages": [
      "DIP-24"
    ],
    "datasheets": [
      {
        "url": "https://www.alldatasheet.com/view.jsp?Searchword=MOSTEK MK4118 (AND COMPATIBLES)"
      },
      {
        "url": "https://www.datasheetarchive.com/MOSTEK MK4118 (AND COMPATIBLES)-datasheet.html"
      },
      {
        "url": "https://archive.org/search?query=MOSTEK MK4118 (AND COMPATIBLES)%20datasheet"
      }
    ],
    "replacements": [],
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
      }
    },
    "specs": [
      {
        "label": "Supply voltage",
        "value": "5 V"
      },
      {
        "label": "Speed",
        "value": "150–450ns"
      },
      {
        "label": "Era",
        "value": "late‑70s"
      },
      {
        "label": "Packages",
        "value": "DIP-24"
      }
    ]
  },
  {
    "slug": "tms4016",
    "id": "TMS4016",
    "kind": "part",
    "category": "sram",
    "subcategory": "NMOS",
    "technology": "NMOS",
    "description": "TI's 2K×8 SRAM, pin-compatible with 6116. Used in TI-99/4A and other systems.",
    "partNumbers": [
      {
        "part": "TMS4016",
        "manufacturer": "Texas Instruments"
      }
    ],
    "era": "late‑70s–80s",
    "organization": "2048×8",
    "capacityBits": 16384,
    "pinCount": 24,
    "packages": [
      "DIP-24"
    ],
    "datasheets": [
      {
        "url": "https://www.alldatasheet.com/view.jsp?Searchword=TMS4016"
      },
      {
        "url": "https://www.datasheetarchive.com/TMS4016-datasheet.html"
      },
      {
        "url": "https://archive.org/search?query=TMS4016%20datasheet"
      }
    ],
    "replacements": [],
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
      "I/O0",
      "I/O1",
      "I/O2",
      "GND",
      "I/O3",
      "I/O4",
      "I/O5",
      "I/O6",
      "I/O7",
      "CS",
      "A10",
      "OE",
      "WE",
      "A9",
      "A8",
      "VCC"
    ],
    "specs": [
      {
        "label": "Supply voltage",
        "value": "5 V"
      },
      {
        "label": "Speed",
        "value": "200–250ns"
      },
      {
        "label": "Era",
        "value": "late‑70s–80s"
      },
      {
        "label": "Packages",
        "value": "DIP-24"
      }
    ]
  },
  {
    "slug": "tms4044",
    "id": "TMS4044",
    "kind": "part",
    "category": "sram",
    "subcategory": "NMOS",
    "technology": "NMOS",
    "description": "TI's 4K×1 SRAM, common in various microcomputer designs.",
    "notes": "TI 4K×1 SRAM, 18-pin DIP. Similar to MK4104. 12 address lines (A0-A11), separate DIN/DOUT, /CS, /WE.",
    "partNumbers": [
      {
        "part": "TMS4044",
        "manufacturer": "Texas Instruments"
      }
    ],
    "era": "1970s–80s",
    "organization": "4096×1",
    "capacityBits": 4096,
    "pinCount": 18,
    "packages": [
      "DIP-18"
    ],
    "datasheets": [
      {
        "url": "https://www.alldatasheet.com/view.jsp?Searchword=TMS4044"
      },
      {
        "url": "https://www.datasheetarchive.com/TMS4044-datasheet.html"
      },
      {
        "url": "https://archive.org/search?query=TMS4044%20datasheet"
      }
    ],
    "replacements": [],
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
      }
    },
    "specs": [
      {
        "label": "Supply voltage",
        "value": "5 V"
      },
      {
        "label": "Speed",
        "value": "120–450ns"
      },
      {
        "label": "Era",
        "value": "1970s–80s"
      },
      {
        "label": "Packages",
        "value": "DIP-18"
      }
    ]
  },
  {
    "slug": "am9128",
    "id": "AM9128",
    "kind": "part",
    "category": "sram",
    "subcategory": "NMOS",
    "technology": "NMOS",
    "description": "AMD's 2K×8 SRAM, 6116-compatible pinout.",
    "partNumbers": [
      {
        "part": "AM9128",
        "manufacturer": "AMD"
      },
      {
        "part": "AM9128",
        "manufacturer": "Spansion"
      }
    ],
    "era": "1980s",
    "organization": "2048×8",
    "capacityBits": 16384,
    "pinCount": 24,
    "packages": [
      "DIP-24"
    ],
    "datasheets": [
      {
        "url": "https://www.datasheetarchive.com/pdf/download.php?id=am9128"
      },
      {
        "url": "https://www.alldatasheet.com/view.jsp?Searchword=AM9128"
      },
      {
        "url": "https://www.datasheetarchive.com/AM9128-datasheet.html"
      },
      {
        "url": "https://archive.org/search?query=AM9128%20datasheet"
      }
    ],
    "replacements": [],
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
      "I/O0",
      "I/O1",
      "I/O2",
      "GND",
      "I/O3",
      "I/O4",
      "I/O5",
      "I/O6",
      "I/O7",
      "CS",
      "A10",
      "OE",
      "WE",
      "A9",
      "A8",
      "VCC"
    ],
    "specs": [
      {
        "label": "Supply voltage",
        "value": "5 V"
      },
      {
        "label": "Speed",
        "value": "70–200ns"
      },
      {
        "label": "Era",
        "value": "1980s"
      },
      {
        "label": "Packages",
        "value": "DIP-24"
      }
    ]
  },
  {
    "slug": "2016-generic-family",
    "id": "2016 generic family",
    "kind": "family",
    "category": "sram",
    "subcategory": "NMOS/CMOS",
    "technology": "NMOS/CMOS",
    "description": "Common early 2K×8 footprint; often replaced by 6116-class parts.",
    "partNumbers": [
      {
        "part": "2016 generic family",
        "manufacturer": "Generic"
      }
    ],
    "era": "late‑70s/80s",
    "organization": "2K×8",
    "capacityBits": 16384,
    "pinCount": 24,
    "packages": [
      "DIP-24"
    ],
    "datasheets": [
      {
        "url": "https://www.alldatasheet.com/view.jsp?Searchword=2016 GENERIC FAMILY"
      },
      {
        "url": "https://www.datasheetarchive.com/2016 GENERIC FAMILY-datasheet.html"
      },
      {
        "url": "https://archive.org/search?query=2016 GENERIC FAMILY%20datasheet"
      }
    ],
    "replacements": [],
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
      "I/O0",
      "I/O1",
      "I/O2",
      "GND",
      "I/O3",
      "I/O4",
      "I/O5",
      "I/O6",
      "I/O7",
      "CS",
      "A10",
      "OE",
      "WE",
      "A9",
      "A8",
      "VCC"
    ],
    "specs": [
      {
        "label": "Supply voltage",
        "value": "5 V"
      },
      {
        "label": "Speed",
        "value": "70–250ns"
      },
      {
        "label": "Era",
        "value": "late‑70s/80s"
      },
      {
        "label": "Packages",
        "value": "DIP-24"
      }
    ]
  },
  {
    "slug": "6116-generic-family",
    "id": "6116 generic family",
    "kind": "family",
    "category": "sram",
    "subcategory": "CMOS",
    "technology": "CMOS",
    "description": "Workhorse SRAM in many 8-bit systems.",
    "partNumbers": [
      {
        "part": "6116 generic family",
        "manufacturer": "Generic"
      }
    ],
    "era": "1980s",
    "organization": "2K×8",
    "capacityBits": 16384,
    "pinCount": 24,
    "packages": [
      "DIP-24",
      "SOIC-24"
    ],
    "datasheets": [
      {
        "url": "https://www.alldatasheet.com/datasheet-pdf/pdf/66019/HITACHI/HM6116.html"
      },
      {
        "url": "https://www.alldatasheet.com/view.jsp?Searchword=6116 GENERIC FAMILY"
      },
      {
        "url": "https://www.datasheetarchive.com/6116 GENERIC FAMILY-datasheet.html"
      },
      {
        "url": "https://archive.org/search?query=6116 GENERIC FAMILY%20datasheet"
      }
    ],
    "replacements": [],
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
      "I/O0",
      "I/O1",
      "I/O2",
      "GND",
      "I/O3",
      "I/O4",
      "I/O5",
      "I/O6",
      "I/O7",
      "CS",
      "A10",
      "OE",
      "WE",
      "A9",
      "A8",
      "VCC"
    ],
    "specs": [
      {
        "label": "Supply voltage",
        "value": "5 V"
      },
      {
        "label": "Speed",
        "value": "15–200ns"
      },
      {
        "label": "Era",
        "value": "1980s"
      },
      {
        "label": "Packages",
        "value": "DIP-24, SOIC-24"
      }
    ]
  },
  {
    "slug": "6116-low-power-variants-l-lp",
    "id": "6116 low-power variants (-L/-LP)",
    "kind": "family",
    "category": "sram",
    "subcategory": "Low-power CMOS",
    "technology": "Low-power CMOS",
    "description": "Battery-backed / standby-current-sensitive variants.",
    "partNumbers": [
      {
        "part": "6116 low-power variants (-L/-LP)",
        "manufacturer": "Generic"
      }
    ],
    "era": "1980s",
    "organization": "2K×8",
    "capacityBits": 16384,
    "pinCount": 24,
    "packages": [
      "DIP-24",
      "SOIC-24"
    ],
    "datasheets": [
      {
        "url": "https://www.alldatasheet.com/view.jsp?Searchword=6116 LOW-POWER VARIANTS (-L/-LP)"
      },
      {
        "url": "https://archive.org/search?query=6116 LOW-POWER VARIANTS (-L/-LP)%20datasheet"
      }
    ],
    "replacements": [],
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
      "I/O0",
      "I/O1",
      "I/O2",
      "GND",
      "I/O3",
      "I/O4",
      "I/O5",
      "I/O6",
      "I/O7",
      "CS",
      "A10",
      "OE",
      "WE",
      "A9",
      "A8",
      "VCC"
    ],
    "specs": [
      {
        "label": "Supply voltage",
        "value": "5 V"
      },
      {
        "label": "Speed",
        "value": "70–200ns"
      },
      {
        "label": "Era",
        "value": "1980s"
      },
      {
        "label": "Packages",
        "value": "DIP-24, SOIC-24"
      }
    ]
  },
  {
    "slug": "cxk5816",
    "id": "CXK5816",
    "kind": "part",
    "category": "sram",
    "subcategory": "CMOS",
    "technology": "CMOS",
    "description": "Sony's 2K×8 SRAM, 6116-compatible. Used in various Sony and third-party products.",
    "partNumbers": [
      {
        "part": "CXK5816",
        "manufacturer": "Sony"
      }
    ],
    "era": "1980s",
    "organization": "2048×8",
    "capacityBits": 16384,
    "pinCount": 24,
    "packages": [
      "DIP-24"
    ],
    "datasheets": [
      {
        "url": "https://www.datasheetarchive.com/pdf/download.php?id=cxk5816"
      },
      {
        "url": "https://www.alldatasheet.com/view.jsp?Searchword=CXK5816"
      },
      {
        "url": "https://www.datasheetarchive.com/CXK5816-datasheet.html"
      },
      {
        "url": "https://archive.org/search?query=CXK5816%20datasheet"
      }
    ],
    "replacements": [],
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
      "I/O0",
      "I/O1",
      "I/O2",
      "GND",
      "I/O3",
      "I/O4",
      "I/O5",
      "I/O6",
      "I/O7",
      "CS",
      "A10",
      "OE",
      "WE",
      "A9",
      "A8",
      "VCC"
    ],
    "specs": [
      {
        "label": "Supply voltage",
        "value": "5 V"
      },
      {
        "label": "Speed",
        "value": "120ns"
      },
      {
        "label": "Era",
        "value": "1980s"
      },
      {
        "label": "Packages",
        "value": "DIP-24"
      }
    ]
  },
  {
    "slug": "mb8416",
    "id": "MB8416",
    "kind": "part",
    "category": "sram",
    "subcategory": "CMOS",
    "technology": "CMOS",
    "description": "Fujitsu's 2K×8 SRAM, 6116-compatible pinout.",
    "partNumbers": [
      {
        "part": "MB8416",
        "manufacturer": "Fujitsu"
      },
      {
        "part": "MB8416",
        "manufacturer": "Spansion"
      }
    ],
    "era": "1980s",
    "organization": "2048×8",
    "capacityBits": 16384,
    "pinCount": 24,
    "packages": [
      "DIP-24"
    ],
    "datasheets": [
      {
        "url": "https://www.datasheetarchive.com/pdf/download.php?id=mb8416"
      },
      {
        "url": "https://www.alldatasheet.com/view.jsp?Searchword=MB8416"
      },
      {
        "url": "https://www.datasheetarchive.com/MB8416-datasheet.html"
      },
      {
        "url": "https://archive.org/search?query=MB8416%20datasheet"
      }
    ],
    "replacements": [],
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
      "I/O0",
      "I/O1",
      "I/O2",
      "GND",
      "I/O3",
      "I/O4",
      "I/O5",
      "I/O6",
      "I/O7",
      "CS",
      "A10",
      "OE",
      "WE",
      "A9",
      "A8",
      "VCC"
    ],
    "specs": [
      {
        "label": "Supply voltage",
        "value": "5 V"
      },
      {
        "label": "Speed",
        "value": "200–250ns"
      },
      {
        "label": "Era",
        "value": "1980s"
      },
      {
        "label": "Packages",
        "value": "DIP-24"
      }
    ]
  },
  {
    "slug": "lc3517",
    "id": "LC3517",
    "kind": "part",
    "category": "sram",
    "subcategory": "CMOS",
    "technology": "CMOS",
    "description": "Sanyo's 2K×8 SRAM, 6116-compatible. Found in Game Boy cartridges and other consumer electronics.",
    "partNumbers": [
      {
        "part": "LC3517",
        "manufacturer": "Sanyo"
      },
      {
        "part": "LC3517",
        "manufacturer": "ON Semiconductor"
      }
    ],
    "era": "1980s",
    "organization": "2048×8",
    "capacityBits": 16384,
    "pinCount": 24,
    "packages": [
      "DIP-24"
    ],
    "datasheets": [
      {
        "url": "https://www.datasheetarchive.com/pdf/download.php?id=lc3517"
      },
      {
        "url": "https://www.alldatasheet.com/view.jsp?Searchword=LC3517"
      },
      {
        "url": "https://www.datasheetarchive.com/LC3517-datasheet.html"
      },
      {
        "url": "https://archive.org/search?query=LC3517%20datasheet"
      }
    ],
    "replacements": [],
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
      "I/O0",
      "I/O1",
      "I/O2",
      "GND",
      "I/O3",
      "I/O4",
      "I/O5",
      "I/O6",
      "I/O7",
      "CS",
      "A10",
      "OE",
      "WE",
      "A9",
      "A8",
      "VCC"
    ],
    "specs": [
      {
        "label": "Supply voltage",
        "value": "5 V"
      },
      {
        "label": "Speed",
        "value": "120–150ns"
      },
      {
        "label": "Era",
        "value": "1980s"
      },
      {
        "label": "Packages",
        "value": "DIP-24"
      }
    ]
  },
  {
    "slug": "msm5128",
    "id": "MSM5128",
    "kind": "part",
    "category": "sram",
    "subcategory": "MOS",
    "technology": "MOS",
    "description": "Oki's 2K×8 SRAM, 6116-compatible pinout.",
    "partNumbers": [
      {
        "part": "MSM5128",
        "manufacturer": "OKI"
      }
    ],
    "era": "1980s",
    "organization": "2048×8",
    "capacityBits": 16384,
    "pinCount": 24,
    "packages": [
      "DIP-24"
    ],
    "datasheets": [
      {
        "url": "https://www.datasheetarchive.com/pdf/download.php?id=msm5128"
      },
      {
        "url": "https://www.alldatasheet.com/view.jsp?Searchword=MSM5128"
      },
      {
        "url": "https://www.datasheetarchive.com/MSM5128-datasheet.html"
      },
      {
        "url": "https://archive.org/search?query=MSM5128%20datasheet"
      }
    ],
    "replacements": [],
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
      "I/O0",
      "I/O1",
      "I/O2",
      "GND",
      "I/O3",
      "I/O4",
      "I/O5",
      "I/O6",
      "I/O7",
      "CS",
      "A10",
      "OE",
      "WE",
      "A9",
      "A8",
      "VCC"
    ],
    "specs": [
      {
        "label": "Supply voltage",
        "value": "5 V"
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
        "value": "DIP-24"
      }
    ]
  },
  {
    "slug": "4016-4516-style-srams-older-naming-families",
    "id": "4016/4516-style SRAMs (older naming families)",
    "kind": "family",
    "category": "sram",
    "subcategory": "NMOS/CMOS",
    "technology": "NMOS/CMOS",
    "description": "Often appear as house-numbered parts on arcade/industrial boards; verify pinout.",
    "notes": "Generic 2K×8 SRAM family names. Usually 6116-compatible pinout. 4016/4516 numbering predates 6116 standard. Verify vendor-specific pinout.",
    "partNumbers": [
      {
        "part": "4016/4516-style SRAMs (older naming families)",
        "manufacturer": "Generic"
      }
    ],
    "era": "1970s/80s",
    "organization": "2K×8",
    "capacityBits": 16384,
    "pinCount": 24,
    "packages": [
      "DIP-24"
    ],
    "datasheets": [
      {
        "url": "https://www.alldatasheet.com/view.jsp?Searchword=4016/4516-STYLE SRAMS (OLDER NAMING FAMILIES)"
      },
      {
        "url": "https://archive.org/search?query=4016/4516-STYLE SRAMS (OLDER NAMING FAMILIES)%20datasheet"
      }
    ],
    "replacements": [],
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
      "/CS",
      "A10",
      "/OE",
      "/WE",
      "A9",
      "A8",
      "VCC"
    ],
    "specs": [
      {
        "label": "Supply voltage",
        "value": "5 V"
      },
      {
        "label": "Speed",
        "value": "100–300ns"
      },
      {
        "label": "Era",
        "value": "1970s/80s"
      },
      {
        "label": "Packages",
        "value": "DIP-24"
      }
    ]
  },
  {
    "slug": "hm6116-hitachi-example",
    "id": "HM6116 (Hitachi example)",
    "kind": "part",
    "category": "sram",
    "subcategory": "CMOS (often low power)",
    "technology": "CMOS (often low power)",
    "description": "Commonly encountered HM-marked 6116 family part.",
    "partNumbers": [
      {
        "part": "HM6116 (Hitachi example)",
        "manufacturer": "Hitachi"
      },
      {
        "part": "HM6116 (Hitachi example)",
        "manufacturer": "Renesas"
      }
    ],
    "era": "1980s",
    "organization": "2K×8",
    "capacityBits": 16384,
    "pinCount": 24,
    "packages": [
      "DIP-24"
    ],
    "datasheets": [
      {
        "url": "https://www.alldatasheet.com/datasheet-pdf/pdf/66019/HITACHI/HM6116.html"
      },
      {
        "url": "https://www.alldatasheet.com/view.jsp?Searchword=HM6116 (HITACHI EXAMPLE)"
      },
      {
        "url": "https://www.datasheetarchive.com/HM6116 (HITACHI EXAMPLE)-datasheet.html"
      },
      {
        "url": "https://archive.org/search?query=HM6116 (HITACHI EXAMPLE)%20datasheet"
      }
    ],
    "replacements": [],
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
      "I/O0",
      "I/O1",
      "I/O2",
      "GND",
      "I/O3",
      "I/O4",
      "I/O5",
      "I/O6",
      "I/O7",
      "CS",
      "A10",
      "OE",
      "WE",
      "A9",
      "A8",
      "VCC"
    ],
    "specs": [
      {
        "label": "Supply voltage",
        "value": "5 V"
      },
      {
        "label": "Speed",
        "value": "70–200ns"
      },
      {
        "label": "Era",
        "value": "1980s"
      },
      {
        "label": "Packages",
        "value": "DIP-24"
      }
    ]
  },
  {
    "slug": "idt6116-idt-example",
    "id": "IDT6116 (IDT example)",
    "kind": "part",
    "category": "sram",
    "subcategory": "CMOS",
    "technology": "CMOS",
    "description": "Fast variants exist (often far faster than CPUs of the era).",
    "partNumbers": [
      {
        "part": "IDT6116 (IDT example)",
        "manufacturer": "IDT"
      },
      {
        "part": "IDT6116 (IDT example)",
        "manufacturer": "Renesas"
      }
    ],
    "era": "1980s",
    "organization": "2K×8",
    "capacityBits": 16384,
    "pinCount": 24,
    "packages": [
      "DIP-24",
      "SOIC-24"
    ],
    "datasheets": [
      {
        "url": "https://www.idt.com/document/dst/6116sasa-data-sheet"
      },
      {
        "url": "https://www.alldatasheet.com/view.jsp?Searchword=IDT6116 (IDT EXAMPLE)"
      },
      {
        "url": "https://www.datasheetarchive.com/IDT6116 (IDT EXAMPLE)-datasheet.html"
      },
      {
        "url": "https://archive.org/search?query=IDT6116 (IDT EXAMPLE)%20datasheet"
      }
    ],
    "replacements": [],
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
      "I/O0",
      "I/O1",
      "I/O2",
      "GND",
      "I/O3",
      "I/O4",
      "I/O5",
      "I/O6",
      "I/O7",
      "CS",
      "A10",
      "OE",
      "WE",
      "A9",
      "A8",
      "VCC"
    ],
    "specs": [
      {
        "label": "Supply voltage",
        "value": "5 V"
      },
      {
        "label": "Speed",
        "value": "15–200ns"
      },
      {
        "label": "Era",
        "value": "1980s"
      },
      {
        "label": "Packages",
        "value": "DIP-24, SOIC-24"
      }
    ]
  },
  {
    "slug": "6264-generic-family-8kx8",
    "id": "6264 generic family (8K×8)",
    "kind": "family",
    "category": "sram",
    "subcategory": "CMOS",
    "technology": "CMOS",
    "description": "Standard 28-pin 8K×8 SRAM footprint.",
    "partNumbers": [
      {
        "part": "6264 generic family (8K×8)",
        "manufacturer": "Generic"
      }
    ],
    "era": "1980s",
    "organization": "8K×8",
    "capacityBits": 65536,
    "pinCount": 28,
    "packages": [
      "DIP-28",
      "SOIC-28"
    ],
    "datasheets": [
      {
        "url": "https://www.alldatasheet.com/datasheet-pdf/pdf/66021/HITACHI/HM6264.html"
      },
      {
        "url": "https://www.alldatasheet.com/view.jsp?Searchword=6264 GENERIC FAMILY (8K×8)"
      },
      {
        "url": "https://www.datasheetarchive.com/6264 GENERIC FAMILY (8K×8)-datasheet.html"
      },
      {
        "url": "https://archive.org/search?query=6264 GENERIC FAMILY (8K×8)%20datasheet"
      }
    ],
    "replacements": [],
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
      "I/O0",
      "I/O1",
      "I/O2",
      "GND",
      "I/O3",
      "I/O4",
      "I/O5",
      "I/O6",
      "I/O7",
      "CS",
      "A10",
      "OE",
      "A11",
      "A9",
      "A8",
      "CS2",
      "WE",
      "VCC"
    ],
    "specs": [
      {
        "label": "Supply voltage",
        "value": "5 V"
      },
      {
        "label": "Speed",
        "value": "55–200ns"
      },
      {
        "label": "Era",
        "value": "1980s"
      },
      {
        "label": "Packages",
        "value": "DIP-28, SOIC-28"
      }
    ]
  },
  {
    "slug": "6264-low-power-variants-6264lp-l",
    "id": "6264 low-power variants (6264LP/-L)",
    "kind": "family",
    "category": "sram",
    "subcategory": "Low-power CMOS",
    "technology": "Low-power CMOS",
    "description": "Common in battery-backed SRAM+RTC modules.",
    "partNumbers": [
      {
        "part": "6264 low-power variants (6264LP/-L)",
        "manufacturer": "Generic"
      }
    ],
    "era": "1980s",
    "organization": "8K×8",
    "capacityBits": 65536,
    "pinCount": 28,
    "packages": [
      "DIP-28",
      "SOIC-28"
    ],
    "datasheets": [
      {
        "url": "https://www.alldatasheet.com/view.jsp?Searchword=6264 LOW-POWER VARIANTS (6264LP/-L)"
      },
      {
        "url": "https://archive.org/search?query=6264 LOW-POWER VARIANTS (6264LP/-L)%20datasheet"
      }
    ],
    "replacements": [],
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
      "I/O0",
      "I/O1",
      "I/O2",
      "GND",
      "I/O3",
      "I/O4",
      "I/O5",
      "I/O6",
      "I/O7",
      "CS",
      "A10",
      "OE",
      "A11",
      "A9",
      "A8",
      "CS2",
      "WE",
      "VCC"
    ],
    "specs": [
      {
        "label": "Supply voltage",
        "value": "5 V"
      },
      {
        "label": "Speed",
        "value": "70–200ns"
      },
      {
        "label": "Era",
        "value": "1980s"
      },
      {
        "label": "Packages",
        "value": "DIP-28, SOIC-28"
      }
    ]
  },
  {
    "slug": "6164-vendor-naming-for-8kx8-class",
    "id": "6164 (vendor naming for 8K×8 class)",
    "kind": "part",
    "category": "sram",
    "subcategory": "CMOS",
    "technology": "CMOS",
    "description": "Part numbering varies by vendor; verify pinout/suffix.",
    "partNumbers": [
      {
        "part": "6164 (vendor naming for 8K×8 class)",
        "manufacturer": "Generic"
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
        "url": "https://www.alldatasheet.com/view.jsp?Searchword=6164 (VENDOR NAMING FOR 8K×8 CLASS)"
      },
      {
        "url": "https://www.datasheetarchive.com/6164 (VENDOR NAMING FOR 8K×8 CLASS)-datasheet.html"
      },
      {
        "url": "https://archive.org/search?query=6164 (VENDOR NAMING FOR 8K×8 CLASS)%20datasheet"
      }
    ],
    "replacements": [],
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
      "I/O0",
      "I/O1",
      "I/O2",
      "GND",
      "I/O3",
      "I/O4",
      "I/O5",
      "I/O6",
      "I/O7",
      "CS",
      "A10",
      "OE",
      "A11",
      "A9",
      "A8",
      "CS2",
      "WE",
      "VCC"
    ],
    "specs": [
      {
        "label": "Supply voltage",
        "value": "5 V"
      },
      {
        "label": "Speed",
        "value": "70–200ns"
      },
      {
        "label": "Era",
        "value": "1980s"
      },
      {
        "label": "Packages",
        "value": "DIP-28"
      }
    ]
  },
  {
    "slug": "56xx-8kx8-sram-families-vendor-specific",
    "id": "56xx 8K×8 SRAM families (vendor-specific)",
    "kind": "part",
    "category": "sram",
    "subcategory": "NMOS/CMOS",
    "technology": "NMOS/CMOS",
    "description": "Often found in industrial/telecom boards; vendor-specific numbering.",
    "notes": "Generic 8K×8 SRAM family with vendor-specific part numbers. Usually 6264-compatible 28-pin pinout. Consult vendor-specific datasheet.",
    "partNumbers": [
      {
        "part": "56xx 8K×8 SRAM families (vendor-specific)",
        "manufacturer": "Generic"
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
        "url": "https://www.alldatasheet.com/view.jsp?Searchword=56XX 8K×8 SRAM FAMILIES (VENDOR-SPECIFIC)"
      },
      {
        "url": "https://www.datasheetarchive.com/56XX 8K×8 SRAM FAMILIES (VENDOR-SPECIFIC)-datasheet.html"
      },
      {
        "url": "https://archive.org/search?query=56XX 8K×8 SRAM FAMILIES (VENDOR-SPECIFIC)%20datasheet"
      }
    ],
    "replacements": [],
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
      }
    },
    "specs": [
      {
        "label": "Supply voltage",
        "value": "5 V"
      },
      {
        "label": "Speed",
        "value": "70–250ns"
      },
      {
        "label": "Era",
        "value": "1980s"
      },
      {
        "label": "Packages",
        "value": "DIP-28"
      }
    ]
  },
  {
    "slug": "cxk5864",
    "id": "CXK5864",
    "kind": "part",
    "category": "sram",
    "subcategory": "CMOS",
    "technology": "CMOS",
    "description": "Sony's 8K×8 SRAM, 6264-compatible. Common in game consoles and arcade boards.",
    "partNumbers": [
      {
        "part": "CXK5864",
        "manufacturer": "Sony"
      }
    ],
    "era": "1980s",
    "organization": "8192×8",
    "capacityBits": 65536,
    "pinCount": 28,
    "packages": [
      "DIP-28"
    ],
    "datasheets": [
      {
        "url": "https://www.datasheetarchive.com/pdf/download.php?id=cxk5864"
      },
      {
        "url": "https://www.alldatasheet.com/view.jsp?Searchword=CXK5864"
      },
      {
        "url": "https://www.datasheetarchive.com/CXK5864-datasheet.html"
      },
      {
        "url": "https://archive.org/search?query=CXK5864%20datasheet"
      }
    ],
    "replacements": [],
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
      "I/O0",
      "I/O1",
      "I/O2",
      "GND",
      "I/O3",
      "I/O4",
      "I/O5",
      "I/O6",
      "I/O7",
      "CS",
      "A10",
      "OE",
      "A11",
      "A9",
      "A8",
      "CS2",
      "WE",
      "VCC"
    ],
    "specs": [
      {
        "label": "Supply voltage",
        "value": "5 V"
      },
      {
        "label": "Speed",
        "value": "70–120ns"
      },
      {
        "label": "Era",
        "value": "1980s"
      },
      {
        "label": "Packages",
        "value": "DIP-28"
      }
    ]
  },
  {
    "slug": "mb8464",
    "id": "MB8464",
    "kind": "part",
    "category": "sram",
    "subcategory": "CMOS",
    "technology": "CMOS",
    "description": "Fujitsu's 8K×8 SRAM, 6264-compatible pinout.",
    "partNumbers": [
      {
        "part": "MB8464",
        "manufacturer": "Fujitsu"
      },
      {
        "part": "MB8464",
        "manufacturer": "Spansion"
      }
    ],
    "era": "1980s",
    "organization": "8192×8",
    "capacityBits": 65536,
    "pinCount": 28,
    "packages": [
      "DIP-28"
    ],
    "datasheets": [
      {
        "url": "https://www.datasheetarchive.com/pdf/download.php?id=mb8464"
      },
      {
        "url": "https://www.alldatasheet.com/view.jsp?Searchword=MB8464"
      },
      {
        "url": "https://www.datasheetarchive.com/MB8464-datasheet.html"
      },
      {
        "url": "https://archive.org/search?query=MB8464%20datasheet"
      }
    ],
    "replacements": [],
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
      "I/O0",
      "I/O1",
      "I/O2",
      "GND",
      "I/O3",
      "I/O4",
      "I/O5",
      "I/O6",
      "I/O7",
      "CS",
      "A10",
      "OE",
      "A11",
      "A9",
      "A8",
      "CS2",
      "WE",
      "VCC"
    ],
    "specs": [
      {
        "label": "Supply voltage",
        "value": "5 V"
      },
      {
        "label": "Speed",
        "value": "120–150ns"
      },
      {
        "label": "Era",
        "value": "1980s"
      },
      {
        "label": "Packages",
        "value": "DIP-28"
      }
    ]
  },
  {
    "slug": "idt7164",
    "id": "IDT7164",
    "kind": "part",
    "category": "sram",
    "subcategory": "CMOS",
    "technology": "CMOS",
    "description": "High-speed IDT 8K×8 SRAM. Very fast variants available.",
    "partNumbers": [
      {
        "part": "IDT7164",
        "manufacturer": "IDT"
      },
      {
        "part": "IDT7164",
        "manufacturer": "Renesas"
      }
    ],
    "era": "1980s",
    "organization": "8192×8",
    "capacityBits": 65536,
    "pinCount": 28,
    "packages": [
      "DIP-28",
      "SOIC-28"
    ],
    "datasheets": [
      {
        "url": "https://www.idt.com/document/dst/7164-data-sheet"
      },
      {
        "url": "https://www.alldatasheet.com/view.jsp?Searchword=IDT7164"
      },
      {
        "url": "https://www.datasheetarchive.com/IDT7164-datasheet.html"
      },
      {
        "url": "https://archive.org/search?query=IDT7164%20datasheet"
      }
    ],
    "replacements": [],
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
      "I/O0",
      "I/O1",
      "I/O2",
      "GND",
      "I/O3",
      "I/O4",
      "I/O5",
      "I/O6",
      "I/O7",
      "CS",
      "A10",
      "OE",
      "A11",
      "A9",
      "A8",
      "CS2",
      "WE",
      "VCC"
    ],
    "specs": [
      {
        "label": "Supply voltage",
        "value": "5 V"
      },
      {
        "label": "Speed",
        "value": "20–55ns"
      },
      {
        "label": "Era",
        "value": "1980s"
      },
      {
        "label": "Packages",
        "value": "DIP-28, SOIC-28"
      }
    ]
  },
  {
    "slug": "cy6264-cypress-example",
    "id": "CY6264 (Cypress example)",
    "kind": "part",
    "category": "sram",
    "subcategory": "CMOS",
    "technology": "CMOS",
    "description": "Representative 6264-family datasheet part.",
    "partNumbers": [
      {
        "part": "CY6264 (Cypress example)",
        "manufacturer": "Cypress"
      },
      {
        "part": "CY6264 (Cypress example)",
        "manufacturer": "Infineon"
      }
    ],
    "era": "1980s",
    "organization": "8K×8",
    "capacityBits": 65536,
    "pinCount": 28,
    "packages": [
      "DIP-28",
      "SOIC-28"
    ],
    "datasheets": [
      {
        "url": "https://www.cypress.com/file/42636/download"
      },
      {
        "url": "https://www.alldatasheet.com/view.jsp?Searchword=CY6264 (CYPRESS EXAMPLE)"
      },
      {
        "url": "https://www.datasheetarchive.com/CY6264 (CYPRESS EXAMPLE)-datasheet.html"
      },
      {
        "url": "https://archive.org/search?query=CY6264 (CYPRESS EXAMPLE)%20datasheet"
      }
    ],
    "replacements": [],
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
      "I/O0",
      "I/O1",
      "I/O2",
      "GND",
      "I/O3",
      "I/O4",
      "I/O5",
      "I/O6",
      "I/O7",
      "CS",
      "A10",
      "OE",
      "A11",
      "A9",
      "A8",
      "CS2",
      "WE",
      "VCC"
    ],
    "specs": [
      {
        "label": "Supply voltage",
        "value": "5 V"
      },
      {
        "label": "Speed",
        "value": "55–150ns"
      },
      {
        "label": "Era",
        "value": "1980s"
      },
      {
        "label": "Packages",
        "value": "DIP-28, SOIC-28"
      }
    ]
  },
  {
    "slug": "6117-6118-small-sram-families-vendor-specific",
    "id": "6117/6118 small SRAM families (vendor-specific)",
    "kind": "family",
    "category": "sram",
    "subcategory": "NMOS/CMOS",
    "technology": "NMOS/CMOS",
    "description": "Names vary by vendor; confirm exact organization in datasheet.",
    "notes": "Vendor-specific part numbers. 6117 often 1K×4 (18-pin), 6118 often 1K×8 (24-pin). Verify exact pinout from vendor datasheet.",
    "partNumbers": [
      {
        "part": "6117/6118 small SRAM families (vendor-specific)",
        "manufacturer": "Generic"
      }
    ],
    "era": "1970s/80s",
    "organization": "1K×4 or 1K×8",
    "capacityBits": 4096,
    "pinCount": 18,
    "packages": [
      "DIP-18",
      "DIP-24"
    ],
    "datasheets": [
      {
        "url": "https://www.alldatasheet.com/view.jsp?Searchword=6117/6118 SMALL SRAM FAMILIES (VENDOR-SPECIFIC)"
      },
      {
        "url": "https://archive.org/search?query=6117/6118 SMALL SRAM FAMILIES (VENDOR-SPECIFIC)%20datasheet"
      }
    ],
    "replacements": [],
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
      }
    },
    "specs": [
      {
        "label": "Supply voltage",
        "value": "5 V"
      },
      {
        "label": "Speed",
        "value": "70–450ns"
      },
      {
        "label": "Era",
        "value": "1970s/80s"
      },
      {
        "label": "Packages",
        "value": "DIP-18, DIP-24"
      }
    ]
  },
  {
    "slug": "6264a-b-speed-bin-families",
    "id": "6264A/B speed-bin families",
    "kind": "family",
    "category": "sram",
    "subcategory": "CMOS",
    "technology": "CMOS",
    "description": "Suffix letters indicate revision/speed bins depending on vendor.",
    "partNumbers": [
      {
        "part": "6264A/B speed-bin families",
        "manufacturer": "Generic"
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
        "url": "https://www.alldatasheet.com/view.jsp?Searchword=6264A/B SPEED-BIN FAMILIES"
      },
      {
        "url": "https://archive.org/search?query=6264A/B SPEED-BIN FAMILIES%20datasheet"
      }
    ],
    "replacements": [],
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
      "I/O0",
      "I/O1",
      "I/O2",
      "GND",
      "I/O3",
      "I/O4",
      "I/O5",
      "I/O6",
      "I/O7",
      "CS",
      "A10",
      "OE",
      "A11",
      "A9",
      "A8",
      "CS2",
      "WE",
      "VCC"
    ],
    "specs": [
      {
        "label": "Supply voltage",
        "value": "5 V"
      },
      {
        "label": "Speed",
        "value": "45–200ns"
      },
      {
        "label": "Era",
        "value": "1980s"
      },
      {
        "label": "Packages",
        "value": "DIP-28"
      }
    ]
  },
  {
    "slug": "cy7c185",
    "id": "CY7C185",
    "kind": "part",
    "category": "sram",
    "subcategory": "CMOS",
    "technology": "CMOS",
    "description": "Very high-speed 8K×8 SRAM from Cypress. Among the fastest of its era.",
    "partNumbers": [
      {
        "part": "CY7C185",
        "manufacturer": "Cypress"
      },
      {
        "part": "CY7C185",
        "manufacturer": "Infineon"
      }
    ],
    "era": "late‑80s",
    "organization": "8192×8",
    "capacityBits": 65536,
    "pinCount": 28,
    "packages": [
      "DIP-28",
      "SOIC-28"
    ],
    "datasheets": [
      {
        "url": "https://www.alldatasheet.com/view.jsp?Searchword=CY7C185"
      },
      {
        "url": "https://www.datasheetarchive.com/CY7C185-datasheet.html"
      },
      {
        "url": "https://archive.org/search?query=CY7C185%20datasheet"
      }
    ],
    "replacements": [],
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
      "I/O0",
      "I/O1",
      "I/O2",
      "GND",
      "I/O3",
      "I/O4",
      "I/O5",
      "I/O6",
      "I/O7",
      "CS",
      "A10",
      "OE",
      "A11",
      "A9",
      "A8",
      "CS2",
      "WE",
      "VCC"
    ],
    "specs": [
      {
        "label": "Supply voltage",
        "value": "5 V"
      },
      {
        "label": "Speed",
        "value": "15–35ns"
      },
      {
        "label": "Era",
        "value": "late‑80s"
      },
      {
        "label": "Packages",
        "value": "DIP-28, SOIC-28"
      }
    ]
  },
  {
    "slug": "62256-62c256-generic-family-32kx8",
    "id": "62256 / 62C256 generic family (32K×8)",
    "kind": "family",
    "category": "sram",
    "subcategory": "CMOS",
    "technology": "CMOS",
    "description": "Iconic 32K×8 SRAM widely used in later 8-bit systems and peripherals.",
    "partNumbers": [
      {
        "part": "62256 / 62C256 generic family (32K×8)",
        "manufacturer": "Generic"
      }
    ],
    "era": "mid/late‑80s",
    "organization": "32K×8",
    "capacityBits": 262144,
    "pinCount": 28,
    "packages": [
      "DIP-28",
      "SOIC-28",
      "TSOP-28"
    ],
    "datasheets": [
      {
        "url": "https://www.alldatasheet.com/datasheet-pdf/pdf/66055/HITACHI/HM62256.html"
      },
      {
        "url": "https://www.alldatasheet.com/view.jsp?Searchword=62256 / 62C256 GENERIC FAMILY (32K×8)"
      },
      {
        "url": "https://archive.org/search?query=62256 / 62C256 GENERIC FAMILY (32K×8)%20datasheet"
      }
    ],
    "replacements": [],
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
      "I/O0",
      "I/O1",
      "I/O2",
      "GND",
      "I/O3",
      "I/O4",
      "I/O5",
      "I/O6",
      "I/O7",
      "CS",
      "A10",
      "OE",
      "A11",
      "A9",
      "A8",
      "A13",
      "WE",
      "VCC"
    ],
    "specs": [
      {
        "label": "Supply voltage",
        "value": "5 V (some 3.3–5)"
      },
      {
        "label": "Speed",
        "value": "45–200ns"
      },
      {
        "label": "Era",
        "value": "mid/late‑80s"
      },
      {
        "label": "Packages",
        "value": "DIP-28, SOIC-28, TSOP-28"
      }
    ]
  },
  {
    "slug": "62256-low-power-variants-lp-l",
    "id": "62256 low-power variants (-LP/-L)",
    "kind": "family",
    "category": "sram",
    "subcategory": "Low-power CMOS",
    "technology": "Low-power CMOS",
    "description": "Great for NVRAM-style battery backup use cases.",
    "partNumbers": [
      {
        "part": "62256 low-power variants (-LP/-L)",
        "manufacturer": "Generic"
      }
    ],
    "era": "late‑80s",
    "organization": "32K×8",
    "capacityBits": 262144,
    "pinCount": 28,
    "packages": [
      "DIP-28",
      "SOIC-28",
      "TSOP-28"
    ],
    "datasheets": [
      {
        "url": "https://www.alldatasheet.com/view.jsp?Searchword=62256 LOW-POWER VARIANTS (-LP/-L)"
      },
      {
        "url": "https://archive.org/search?query=62256 LOW-POWER VARIANTS (-LP/-L)%20datasheet"
      }
    ],
    "replacements": [],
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
      "I/O0",
      "I/O1",
      "I/O2",
      "GND",
      "I/O3",
      "I/O4",
      "I/O5",
      "I/O6",
      "I/O7",
      "CS",
      "A10",
      "OE",
      "A11",
      "A9",
      "A8",
      "A13",
      "WE",
      "VCC"
    ],
    "specs": [
      {
        "label": "Supply voltage",
        "value": "5 V"
      },
      {
        "label": "Speed",
        "value": "55–200ns"
      },
      {
        "label": "Era",
        "value": "late‑80s"
      },
      {
        "label": "Packages",
        "value": "DIP-28, SOIC-28, TSOP-28"
      }
    ]
  },
  {
    "slug": "61256-alternate-naming-for-32kx8",
    "id": "61256 (alternate naming for 32K×8)",
    "kind": "part",
    "category": "sram",
    "subcategory": "CMOS",
    "technology": "CMOS",
    "description": "Vendor naming differs; often pin-compatible with 62256—verify.",
    "partNumbers": [
      {
        "part": "61256 (alternate naming for 32K×8)",
        "manufacturer": "Generic"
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
        "url": "https://www.alldatasheet.com/view.jsp?Searchword=61256 (ALTERNATE NAMING FOR 32K×8)"
      },
      {
        "url": "https://www.datasheetarchive.com/61256 (ALTERNATE NAMING FOR 32K×8)-datasheet.html"
      },
      {
        "url": "https://archive.org/search?query=61256 (ALTERNATE NAMING FOR 32K×8)%20datasheet"
      }
    ],
    "replacements": [],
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
      "I/O0",
      "I/O1",
      "I/O2",
      "GND",
      "I/O3",
      "I/O4",
      "I/O5",
      "I/O6",
      "I/O7",
      "CS",
      "A10",
      "OE",
      "A11",
      "A9",
      "A8",
      "A13",
      "WE",
      "VCC"
    ],
    "specs": [
      {
        "label": "Supply voltage",
        "value": "5 V"
      },
      {
        "label": "Speed",
        "value": "55–200ns"
      },
      {
        "label": "Era",
        "value": "1980s"
      },
      {
        "label": "Packages",
        "value": "DIP-28"
      }
    ]
  },
  {
    "slug": "m5m5165",
    "id": "M5M5165",
    "kind": "part",
    "category": "sram",
    "subcategory": "CMOS",
    "technology": "CMOS",
    "description": "Mitsubishi's 8K×8 SRAM, 6264-compatible pinout.",
    "partNumbers": [
      {
        "part": "M5M5165",
        "manufacturer": "Mitsubishi"
      },
      {
        "part": "M5M5165",
        "manufacturer": "Renesas"
      }
    ],
    "era": "1980s",
    "organization": "8192×8",
    "capacityBits": 65536,
    "pinCount": 28,
    "packages": [
      "DIP-28"
    ],
    "datasheets": [
      {
        "url": "https://www.datasheetarchive.com/pdf/download.php?id=m5m5165"
      },
      {
        "url": "https://www.alldatasheet.com/view.jsp?Searchword=M5M5165"
      },
      {
        "url": "https://www.datasheetarchive.com/M5M5165-datasheet.html"
      },
      {
        "url": "https://archive.org/search?query=M5M5165%20datasheet"
      }
    ],
    "replacements": [],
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
      "I/O0",
      "I/O1",
      "I/O2",
      "GND",
      "I/O3",
      "I/O4",
      "I/O5",
      "I/O6",
      "I/O7",
      "CS",
      "A10",
      "OE",
      "A11",
      "A9",
      "A8",
      "CS2",
      "WE",
      "VCC"
    ],
    "specs": [
      {
        "label": "Supply voltage",
        "value": "5 V"
      },
      {
        "label": "Speed",
        "value": "100–150ns"
      },
      {
        "label": "Era",
        "value": "1980s"
      },
      {
        "label": "Packages",
        "value": "DIP-28"
      }
    ]
  },
  {
    "slug": "m5m5256",
    "id": "M5M5256",
    "kind": "part",
    "category": "sram",
    "subcategory": "CMOS",
    "technology": "CMOS",
    "description": "Mitsubishi's 32K×8 SRAM, 62256-compatible pinout.",
    "partNumbers": [
      {
        "part": "M5M5256",
        "manufacturer": "Mitsubishi"
      },
      {
        "part": "M5M5256",
        "manufacturer": "Renesas"
      }
    ],
    "era": "late‑80s",
    "organization": "32768×8",
    "capacityBits": 262144,
    "pinCount": 28,
    "packages": [
      "DIP-28"
    ],
    "datasheets": [
      {
        "url": "https://www.datasheetarchive.com/pdf/download.php?id=m5m5256"
      },
      {
        "url": "https://www.alldatasheet.com/view.jsp?Searchword=M5M5256"
      },
      {
        "url": "https://www.datasheetarchive.com/M5M5256-datasheet.html"
      },
      {
        "url": "https://archive.org/search?query=M5M5256%20datasheet"
      }
    ],
    "replacements": [],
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
      "I/O0",
      "I/O1",
      "I/O2",
      "GND",
      "I/O3",
      "I/O4",
      "I/O5",
      "I/O6",
      "I/O7",
      "CS",
      "A10",
      "OE",
      "A11",
      "A9",
      "A8",
      "A13",
      "WE",
      "VCC"
    ],
    "specs": [
      {
        "label": "Supply voltage",
        "value": "5 V"
      },
      {
        "label": "Speed",
        "value": "100–150ns"
      },
      {
        "label": "Era",
        "value": "late‑80s"
      },
      {
        "label": "Packages",
        "value": "DIP-28"
      }
    ]
  },
  {
    "slug": "43256-vendor-family-naming",
    "id": "43256 (vendor family naming)",
    "kind": "family",
    "category": "sram",
    "subcategory": "CMOS",
    "technology": "CMOS",
    "description": "Some vendors used 4-prefix families; verify pinout.",
    "partNumbers": [
      {
        "part": "43256 (vendor family naming)",
        "manufacturer": "Generic"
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
        "url": "https://www.alldatasheet.com/view.jsp?Searchword=43256 (VENDOR FAMILY NAMING)"
      },
      {
        "url": "https://www.datasheetarchive.com/43256 (VENDOR FAMILY NAMING)-datasheet.html"
      },
      {
        "url": "https://archive.org/search?query=43256 (VENDOR FAMILY NAMING)%20datasheet"
      }
    ],
    "replacements": [],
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
      "I/O0",
      "I/O1",
      "I/O2",
      "GND",
      "I/O3",
      "I/O4",
      "I/O5",
      "I/O6",
      "I/O7",
      "CS",
      "A10",
      "OE",
      "A11",
      "A9",
      "A8",
      "A13",
      "WE",
      "VCC"
    ],
    "specs": [
      {
        "label": "Supply voltage",
        "value": "5 V"
      },
      {
        "label": "Speed",
        "value": "55–200ns"
      },
      {
        "label": "Era",
        "value": "1980s"
      },
      {
        "label": "Packages",
        "value": "DIP-28"
      }
    ]
  },
  {
    "slug": "21256-vendor-family-naming",
    "id": "21256 (vendor family naming)",
    "kind": "family",
    "category": "sram",
    "subcategory": "CMOS",
    "technology": "CMOS",
    "description": "Numbering can be confusing with DRAM-era schemes; verify datasheet.",
    "partNumbers": [
      {
        "part": "21256 (vendor family naming)",
        "manufacturer": "Generic"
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
        "url": "https://www.alldatasheet.com/view.jsp?Searchword=21256 (VENDOR FAMILY NAMING)"
      },
      {
        "url": "https://www.datasheetarchive.com/21256 (VENDOR FAMILY NAMING)-datasheet.html"
      },
      {
        "url": "https://archive.org/search?query=21256 (VENDOR FAMILY NAMING)%20datasheet"
      }
    ],
    "replacements": [],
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
      "I/O0",
      "I/O1",
      "I/O2",
      "GND",
      "I/O3",
      "I/O4",
      "I/O5",
      "I/O6",
      "I/O7",
      "CS",
      "A10",
      "OE",
      "A11",
      "A9",
      "A8",
      "A13",
      "WE",
      "VCC"
    ],
    "specs": [
      {
        "label": "Supply voltage",
        "value": "5 V"
      },
      {
        "label": "Speed",
        "value": "55–200ns"
      },
      {
        "label": "Era",
        "value": "1980s"
      },
      {
        "label": "Packages",
        "value": "DIP-28"
      }
    ]
  },
  {
    "slug": "cy62256-cypress-example",
    "id": "CY62256 (Cypress example)",
    "kind": "part",
    "category": "sram",
    "subcategory": "CMOS",
    "technology": "CMOS",
    "description": "Representative 62256-family datasheet part.",
    "partNumbers": [
      {
        "part": "CY62256 (Cypress example)",
        "manufacturer": "Cypress"
      },
      {
        "part": "CY62256 (Cypress example)",
        "manufacturer": "Infineon"
      }
    ],
    "era": "1980s",
    "organization": "32K×8",
    "capacityBits": 262144,
    "pinCount": 28,
    "packages": [
      "DIP-28",
      "SOIC-28"
    ],
    "datasheets": [
      {
        "url": "https://www.cypress.com/file/42666/download"
      },
      {
        "url": "https://www.alldatasheet.com/view.jsp?Searchword=CY62256 (CYPRESS EXAMPLE)"
      },
      {
        "url": "https://www.datasheetarchive.com/CY62256 (CYPRESS EXAMPLE)-datasheet.html"
      },
      {
        "url": "https://archive.org/search?query=CY62256 (CYPRESS EXAMPLE)%20datasheet"
      }
    ],
    "replacements": [],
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
      "I/O0",
      "I/O1",
      "I/O2",
      "GND",
      "I/O3",
      "I/O4",
      "I/O5",
      "I/O6",
      "I/O7",
      "CS",
      "A10",
      "OE",
      "A11",
      "A9",
      "A8",
      "A13",
      "WE",
      "VCC"
    ],
    "specs": [
      {
        "label": "Supply voltage",
        "value": "5 V"
      },
      {
        "label": "Speed",
        "value": "45–150ns"
      },
      {
        "label": "Era",
        "value": "1980s"
      },
      {
        "label": "Packages",
        "value": "DIP-28, SOIC-28"
      }
    ]
  },
  {
    "slug": "62256a-b-speed-bin-families",
    "id": "62256A/B speed-bin families",
    "kind": "family",
    "category": "sram",
    "subcategory": "CMOS",
    "technology": "CMOS",
    "description": "Suffix letters indicate revision/speed bins depending on vendor.",
    "partNumbers": [
      {
        "part": "62256A/B speed-bin families",
        "manufacturer": "Generic"
      }
    ],
    "era": "late‑80s",
    "organization": "32K×8",
    "capacityBits": 262144,
    "pinCount": 28,
    "packages": [
      "DIP-28"
    ],
    "datasheets": [
      {
        "url": "https://www.alldatasheet.com/view.jsp?Searchword=62256A/B SPEED-BIN FAMILIES"
      },
      {
        "url": "https://archive.org/search?query=62256A/B SPEED-BIN FAMILIES%20datasheet"
      }
    ],
    "replacements": [],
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
      "I/O0",
      "I/O1",
      "I/O2",
      "GND",
      "I/O3",
      "I/O4",
      "I/O5",
      "I/O6",
      "I/O7",
      "CS",
      "A10",
      "OE",
      "A11",
      "A9",
      "A8",
      "A13",
      "WE",
      "VCC"
    ],
    "specs": [
      {
        "label": "Supply voltage",
        "value": "5 V"
      },
      {
        "label": "Speed",
        "value": "45–200ns"
      },
      {
        "label": "Era",
        "value": "late‑80s"
      },
      {
        "label": "Packages",
        "value": "DIP-28"
      }
    ]
  },
  {
    "slug": "intel-2147h-intel-example",
    "id": "Intel 2147H (Intel example)",
    "kind": "part",
    "category": "sram",
    "subcategory": "HMOS",
    "technology": "HMOS",
    "description": "HMOS-era speed/power improvements within 2147 family.",
    "partNumbers": [
      {
        "part": "Intel 2147H (Intel example)",
        "manufacturer": "Generic"
      }
    ],
    "era": "late‑70s",
    "organization": "4K×1",
    "capacityBits": 4096,
    "pinCount": 18,
    "packages": [
      "DIP-18"
    ],
    "datasheets": [
      {
        "url": "https://www.alldatasheet.com/view.jsp?Searchword=INTEL 2147H (INTEL EXAMPLE)"
      },
      {
        "url": "https://www.datasheetarchive.com/INTEL 2147H (INTEL EXAMPLE)-datasheet.html"
      },
      {
        "url": "https://archive.org/search?query=INTEL 2147H (INTEL EXAMPLE)%20datasheet"
      }
    ],
    "replacements": [],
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
      }
    },
    "pinout": [
      "A0",
      "A1",
      "A2",
      "A3",
      "A4",
      "A5",
      "Dout",
      "WE",
      "GND",
      "CS",
      "Din",
      "A11",
      "A10",
      "A9",
      "A8",
      "A7",
      "A6",
      "VCC"
    ],
    "specs": [
      {
        "label": "Supply voltage",
        "value": "5 V"
      },
      {
        "label": "Speed",
        "value": "55–250ns"
      },
      {
        "label": "Era",
        "value": "late‑70s"
      },
      {
        "label": "Packages",
        "value": "DIP-18"
      }
    ]
  },
  {
    "slug": "sram-4kx4-families-vendor-specific",
    "id": "SRAM 4K×4 families (vendor-specific)",
    "kind": "part",
    "category": "sram",
    "subcategory": "NMOS/CMOS",
    "technology": "NMOS/CMOS",
    "description": "Used where nibble-wide buses were convenient.",
    "notes": "Generic 4K×4 nibble-wide SRAM. Pinout varies by vendor. Typical: 18-pin DIP with 12 address lines.",
    "partNumbers": [
      {
        "part": "SRAM 4K×4 families (vendor-specific)",
        "manufacturer": "Generic"
      }
    ],
    "era": "1970s/80s",
    "organization": "4K×4",
    "capacityBits": 16384,
    "pinCount": 18,
    "packages": [
      "DIP-18",
      "DIP-24"
    ],
    "datasheets": [
      {
        "url": "https://www.alldatasheet.com/view.jsp?Searchword=SRAM 4K×4 FAMILIES (VENDOR-SPECIFIC)"
      },
      {
        "url": "https://www.datasheetarchive.com/SRAM 4K×4 FAMILIES (VENDOR-SPECIFIC)-datasheet.html"
      },
      {
        "url": "https://archive.org/search?query=SRAM 4K×4 FAMILIES (VENDOR-SPECIFIC)%20datasheet"
      }
    ],
    "replacements": [],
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
      }
    },
    "specs": [
      {
        "label": "Supply voltage",
        "value": "5 V"
      },
      {
        "label": "Speed",
        "value": "100–350ns"
      },
      {
        "label": "Era",
        "value": "1970s/80s"
      },
      {
        "label": "Packages",
        "value": "DIP-18, DIP-24"
      }
    ]
  },
  {
    "slug": "sram-8kx4-families-vendor-specific",
    "id": "SRAM 8K×4 families (vendor-specific)",
    "kind": "part",
    "category": "sram",
    "subcategory": "CMOS",
    "technology": "CMOS",
    "description": "Less common than 8K×8 but appears on some boards.",
    "notes": "Generic 8K×4 nibble-wide SRAM. Pinout varies by vendor. Usually 24-28 pin DIP with 13 address lines.",
    "partNumbers": [
      {
        "part": "SRAM 8K×4 families (vendor-specific)",
        "manufacturer": "Generic"
      }
    ],
    "era": "1980s",
    "organization": "8K×4",
    "capacityBits": 32768,
    "pinCount": 24,
    "packages": [
      "DIP-24",
      "DIP-28"
    ],
    "datasheets": [
      {
        "url": "https://www.alldatasheet.com/view.jsp?Searchword=SRAM 8K×4 FAMILIES (VENDOR-SPECIFIC)"
      },
      {
        "url": "https://www.datasheetarchive.com/SRAM 8K×4 FAMILIES (VENDOR-SPECIFIC)-datasheet.html"
      },
      {
        "url": "https://archive.org/search?query=SRAM 8K×4 FAMILIES (VENDOR-SPECIFIC)%20datasheet"
      }
    ],
    "replacements": [],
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
      }
    },
    "specs": [
      {
        "label": "Supply voltage",
        "value": "5 V"
      },
      {
        "label": "Speed",
        "value": "70–250ns"
      },
      {
        "label": "Era",
        "value": "1980s"
      },
      {
        "label": "Packages",
        "value": "DIP-24, DIP-28"
      }
    ]
  },
  {
    "slug": "sram-16kx1-families",
    "id": "SRAM 16K×1 families",
    "kind": "part",
    "category": "sram",
    "subcategory": "NMOS/CMOS",
    "technology": "NMOS/CMOS",
    "description": "Bit-slice SRAMs used in timing/video/PLC designs.",
    "notes": "Generic 16K×1 bit-wide SRAM. Pinout varies by vendor. Typically 18-22 pin DIP with 14 address lines.",
    "partNumbers": [
      {
        "part": "SRAM 16K×1 families",
        "manufacturer": "Generic"
      }
    ],
    "era": "1980s",
    "organization": "16K×1",
    "capacityBits": 16384,
    "pinCount": 18,
    "packages": [
      "DIP-18",
      "DIP-22"
    ],
    "datasheets": [
      {
        "url": "https://www.alldatasheet.com/view.jsp?Searchword=SRAM 16K×1 FAMILIES"
      },
      {
        "url": "https://www.datasheetarchive.com/SRAM 16K×1 FAMILIES-datasheet.html"
      },
      {
        "url": "https://archive.org/search?query=SRAM 16K×1 FAMILIES%20datasheet"
      }
    ],
    "replacements": [],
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
      }
    },
    "specs": [
      {
        "label": "Supply voltage",
        "value": "5 V"
      },
      {
        "label": "Speed",
        "value": "70–250ns"
      },
      {
        "label": "Era",
        "value": "1980s"
      },
      {
        "label": "Packages",
        "value": "DIP-18, DIP-22"
      }
    ]
  },
  {
    "slug": "sram-16kx4-families",
    "id": "SRAM 16K×4 families",
    "kind": "part",
    "category": "sram",
    "subcategory": "CMOS",
    "technology": "CMOS",
    "description": "Often paired to form 8-bit paths.",
    "notes": "Generic 16K×4 nibble-wide SRAM. Pinout varies by vendor. Typically 24-28 pin DIP with 14 address lines.",
    "partNumbers": [
      {
        "part": "SRAM 16K×4 families",
        "manufacturer": "Generic"
      }
    ],
    "era": "1980s",
    "organization": "16K×4",
    "capacityBits": 65536,
    "pinCount": 24,
    "packages": [
      "DIP-24",
      "DIP-28"
    ],
    "datasheets": [
      {
        "url": "https://www.alldatasheet.com/view.jsp?Searchword=SRAM 16K×4 FAMILIES"
      },
      {
        "url": "https://www.datasheetarchive.com/SRAM 16K×4 FAMILIES-datasheet.html"
      },
      {
        "url": "https://archive.org/search?query=SRAM 16K×4 FAMILIES%20datasheet"
      }
    ],
    "replacements": [],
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
      }
    },
    "specs": [
      {
        "label": "Supply voltage",
        "value": "5 V"
      },
      {
        "label": "Speed",
        "value": "70–200ns"
      },
      {
        "label": "Era",
        "value": "1980s"
      },
      {
        "label": "Packages",
        "value": "DIP-24, DIP-28"
      }
    ]
  },
  {
    "slug": "sram-8kx1-families",
    "id": "SRAM 8K×1 families",
    "kind": "part",
    "category": "sram",
    "subcategory": "NMOS/CMOS",
    "technology": "NMOS/CMOS",
    "description": "Older video/logic buffering use cases.",
    "notes": "Generic 8K×1 bit-wide SRAM. Pinout varies by vendor. Typically 18-22 pin DIP with 13 address lines.",
    "partNumbers": [
      {
        "part": "SRAM 8K×1 families",
        "manufacturer": "Generic"
      }
    ],
    "era": "1970s/80s",
    "organization": "8K×1",
    "capacityBits": 8192,
    "pinCount": 18,
    "packages": [
      "DIP-18",
      "DIP-22"
    ],
    "datasheets": [
      {
        "url": "https://www.alldatasheet.com/view.jsp?Searchword=SRAM 8K×1 FAMILIES"
      },
      {
        "url": "https://www.datasheetarchive.com/SRAM 8K×1 FAMILIES-datasheet.html"
      },
      {
        "url": "https://archive.org/search?query=SRAM 8K×1 FAMILIES%20datasheet"
      }
    ],
    "replacements": [],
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
      }
    },
    "specs": [
      {
        "label": "Supply voltage",
        "value": "5 V"
      },
      {
        "label": "Speed",
        "value": "100–350ns"
      },
      {
        "label": "Era",
        "value": "1970s/80s"
      },
      {
        "label": "Packages",
        "value": "DIP-18, DIP-22"
      }
    ]
  },
  {
    "slug": "sram-2kx4-families",
    "id": "SRAM 2K×4 families",
    "kind": "part",
    "category": "sram",
    "subcategory": "NMOS/CMOS",
    "technology": "NMOS/CMOS",
    "description": "Transitional density between 2114 and later SRAMs.",
    "notes": "Generic 2K×4 nibble-wide SRAM. Often 2142 or similar. Typically 18-20 pin DIP with 11 address lines.",
    "partNumbers": [
      {
        "part": "SRAM 2K×4 families",
        "manufacturer": "Generic"
      }
    ],
    "era": "1970s/80s",
    "organization": "2K×4",
    "capacityBits": 8192,
    "pinCount": 18,
    "packages": [
      "DIP-18",
      "DIP-20"
    ],
    "datasheets": [
      {
        "url": "https://www.alldatasheet.com/view.jsp?Searchword=SRAM 2K×4 FAMILIES"
      },
      {
        "url": "https://www.datasheetarchive.com/SRAM 2K×4 FAMILIES-datasheet.html"
      },
      {
        "url": "https://archive.org/search?query=SRAM 2K×4 FAMILIES%20datasheet"
      }
    ],
    "replacements": [],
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
      }
    },
    "specs": [
      {
        "label": "Supply voltage",
        "value": "5 V"
      },
      {
        "label": "Speed",
        "value": "100–350ns"
      },
      {
        "label": "Era",
        "value": "1970s/80s"
      },
      {
        "label": "Packages",
        "value": "DIP-18, DIP-20"
      }
    ]
  },
  {
    "slug": "sram-1kx8-families-e-g-mk4118-class",
    "id": "SRAM 1K×8 families (e.g., MK4118 class)",
    "kind": "family",
    "category": "sram",
    "subcategory": "NMOS/CMOS",
    "technology": "NMOS/CMOS",
    "description": "8-bit-wide SRAM footprint used on many 1970s designs.",
    "notes": "Generic 1K×8 byte-wide SRAM class. Includes MK4118, 2128, TC5517. Usually 24-pin DIP with 10 address lines.",
    "partNumbers": [
      {
        "part": "SRAM 1K×8 families (e.g., MK4118 class)",
        "manufacturer": "Generic"
      }
    ],
    "era": "late‑70s/80s",
    "organization": "1K×8",
    "capacityBits": 8192,
    "pinCount": 24,
    "packages": [
      "DIP-24"
    ],
    "datasheets": [
      {
        "url": "https://www.alldatasheet.com/view.jsp?Searchword=SRAM 1K×8 FAMILIES (E.G., MK4118 CLASS)"
      },
      {
        "url": "https://www.datasheetarchive.com/SRAM 1K×8 FAMILIES (E.G., MK4118 CLASS)-datasheet.html"
      },
      {
        "url": "https://archive.org/search?query=SRAM 1K×8 FAMILIES (E.G., MK4118 CLASS)%20datasheet"
      }
    ],
    "replacements": [],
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
      }
    },
    "specs": [
      {
        "label": "Supply voltage",
        "value": "5 V"
      },
      {
        "label": "Speed",
        "value": "70–450ns"
      },
      {
        "label": "Era",
        "value": "late‑70s/80s"
      },
      {
        "label": "Packages",
        "value": "DIP-24"
      }
    ]
  },
  {
    "slug": "sram-4kx8-families",
    "id": "SRAM 4K×8 families",
    "kind": "part",
    "category": "sram",
    "subcategory": "CMOS",
    "technology": "CMOS",
    "description": "Appears on some mid-80s boards.",
    "notes": "Generic 4K×8 byte-wide SRAM class. Usually 24-28 pin DIP with 12 address lines.",
    "partNumbers": [
      {
        "part": "SRAM 4K×8 families",
        "manufacturer": "Generic"
      }
    ],
    "era": "1980s",
    "organization": "4K×8",
    "capacityBits": 32768,
    "pinCount": 24,
    "packages": [
      "DIP-24",
      "DIP-28"
    ],
    "datasheets": [
      {
        "url": "https://www.alldatasheet.com/view.jsp?Searchword=SRAM 4K×8 FAMILIES"
      },
      {
        "url": "https://www.datasheetarchive.com/SRAM 4K×8 FAMILIES-datasheet.html"
      },
      {
        "url": "https://archive.org/search?query=SRAM 4K×8 FAMILIES%20datasheet"
      }
    ],
    "replacements": [],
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
      }
    },
    "specs": [
      {
        "label": "Supply voltage",
        "value": "5 V"
      },
      {
        "label": "Speed",
        "value": "70–250ns"
      },
      {
        "label": "Era",
        "value": "1980s"
      },
      {
        "label": "Packages",
        "value": "DIP-24, DIP-28"
      }
    ]
  },
  {
    "slug": "sram-with-dual-chip-enable-variants-ce1-ce2",
    "id": "SRAM with dual chip-enable variants (CE1/CE2)",
    "kind": "family",
    "category": "sram",
    "subcategory": "CMOS",
    "technology": "CMOS",
    "description": "Common in 6264-family pinouts (CE1/CE2 + OE/WE).",
    "notes": "Generic placeholder for SRAMs with dual chip-enable pins (CE1 active-low, CE2 active-high). See 6264 for typical pinout.",
    "partNumbers": [
      {
        "part": "SRAM with dual chip-enable variants (CE1/CE2)",
        "manufacturer": "Generic"
      }
    ],
    "era": "1980s",
    "organization": "varies",
    "packages": [
      "DIP",
      "SOIC"
    ],
    "datasheets": [
      {
        "url": "https://www.alldatasheet.com/view.jsp?Searchword=SRAM WITH DUAL CHIP-ENABLE VARIANTS (CE1/CE2)"
      },
      {
        "url": "https://archive.org/search?query=SRAM WITH DUAL CHIP-ENABLE VARIANTS (CE1/CE2)%20datasheet"
      }
    ],
    "replacements": [],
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
      }
    },
    "specs": [
      {
        "label": "Supply voltage",
        "value": "5 V"
      },
      {
        "label": "Speed",
        "value": "variesns"
      },
      {
        "label": "Era",
        "value": "1980s"
      },
      {
        "label": "Packages",
        "value": "DIP, SOIC"
      }
    ]
  },
  {
    "slug": "sram-with-single-chip-enable-variants-ce",
    "id": "SRAM with single chip-enable variants (CE)",
    "kind": "family",
    "category": "sram",
    "subcategory": "CMOS",
    "technology": "CMOS",
    "description": "Common in 62256-family pinouts (CE + OE/WE).",
    "notes": "Generic placeholder for SRAMs with single chip-enable pin (/CE active-low). See 62256 for typical pinout.",
    "partNumbers": [
      {
        "part": "SRAM with single chip-enable variants (CE)",
        "manufacturer": "Generic"
      }
    ],
    "era": "1980s",
    "organization": "varies",
    "packages": [
      "DIP",
      "SOIC"
    ],
    "datasheets": [
      {
        "url": "https://www.alldatasheet.com/view.jsp?Searchword=SRAM WITH SINGLE CHIP-ENABLE VARIANTS (CE)"
      },
      {
        "url": "https://www.datasheetarchive.com/SRAM WITH SINGLE CHIP-ENABLE VARIANTS (CE)-datasheet.html"
      },
      {
        "url": "https://archive.org/search?query=SRAM WITH SINGLE CHIP-ENABLE VARIANTS (CE)%20datasheet"
      }
    ],
    "replacements": [],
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
      }
    },
    "specs": [
      {
        "label": "Supply voltage",
        "value": "5 V"
      },
      {
        "label": "Speed",
        "value": "variesns"
      },
      {
        "label": "Era",
        "value": "1980s"
      },
      {
        "label": "Packages",
        "value": "DIP, SOIC"
      }
    ]
  },
  {
    "slug": "arcade-video-ram-footprints-2114-2147-class",
    "id": "Arcade video RAM footprints (2114/2147 class)",
    "kind": "family",
    "category": "sram",
    "subcategory": "NMOS",
    "technology": "NMOS",
    "description": "Extremely common for tile/sprite buffering on arcade boards.",
    "notes": "Generic placeholder for arcade video RAM. 2114 is 1K×4 (18-pin), 2147 is 4K×1 (18-pin). See respective entries for pinouts.",
    "partNumbers": [
      {
        "part": "Arcade video RAM footprints (2114/2147 class)",
        "manufacturer": "Generic"
      }
    ],
    "era": "1970s/80s",
    "organization": "1K×4 / 4K×1",
    "capacityBits": 4096,
    "pinCount": 18,
    "packages": [
      "DIP-18"
    ],
    "datasheets": [
      {
        "url": "https://www.alldatasheet.com/view.jsp?Searchword=ARCADE VIDEO RAM FOOTPRINTS (2114/2147 CLASS)"
      },
      {
        "url": "https://archive.org/search?query=ARCADE VIDEO RAM FOOTPRINTS (2114/2147 CLASS)%20datasheet"
      }
    ],
    "replacements": [],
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
      }
    },
    "specs": [
      {
        "label": "Supply voltage",
        "value": "5 V"
      },
      {
        "label": "Speed",
        "value": "200–450ns"
      },
      {
        "label": "Era",
        "value": "1970s/80s"
      },
      {
        "label": "Packages",
        "value": "DIP-18"
      }
    ]
  }
];
