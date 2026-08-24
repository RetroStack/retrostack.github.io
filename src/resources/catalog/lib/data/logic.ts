/**
 * GENERATED FILE - do not edit by hand.
 *
 * Seeded by scripts/generate-component-catalog.ts from
 * research/WebGAL/lists/unified_ic_catalog.json; provenance confirmations
 * are stamped by scripts/confirm-component.ts. Regenerating overwrites
 * everything except sections whose provenance an operator confirmed.
 */
import type { ComponentEntry } from "@/resources/catalog/lib/types";

export const LOGIC_COMPONENTS: ComponentEntry[] = [
  {
    "slug": "74ls00",
    "id": "74LS00",
    "kind": "part",
    "category": "logic",
    "subcategory": "Logic gate",
    "technology": "TTL (Low-power Schottky)",
    "description": "Quad 2‑input NAND gate",
    "partNumbers": [
      {
        "part": "74LS00",
        "manufacturer": "Generic"
      },
      {
        "part": "SN74LS00",
        "manufacturer": "Texas Instruments"
      },
      {
        "part": "DM74LS00",
        "manufacturer": "Fairchild"
      },
      {
        "part": "DM74LS00",
        "manufacturer": "National Semiconductor"
      },
      {
        "part": "F74LS00",
        "manufacturer": "Fairchild"
      },
      {
        "part": "MC74LS00",
        "manufacturer": "Motorola"
      },
      {
        "part": "MC74LS00",
        "manufacturer": "ON Semiconductor"
      },
      {
        "part": "N74LS00",
        "manufacturer": "Signetics"
      },
      {
        "part": "N74LS00",
        "manufacturer": "Philips"
      },
      {
        "part": "S74LS00",
        "manufacturer": "Signetics"
      },
      {
        "part": "AM74LS00",
        "manufacturer": "AMD"
      },
      {
        "part": "TC74LS00",
        "manufacturer": "Toshiba"
      },
      {
        "part": "HD74LS00",
        "manufacturer": "Hitachi"
      },
      {
        "part": "HD74LS00",
        "manufacturer": "Renesas"
      },
      {
        "part": "UPD74LS00",
        "manufacturer": "NEC"
      },
      {
        "part": "MB74LS00",
        "manufacturer": "Fujitsu"
      },
      {
        "part": "M74LS00",
        "manufacturer": "SGS-Thomson"
      },
      {
        "part": "M74LS00",
        "manufacturer": "STMicroelectronics"
      },
      {
        "part": "RM74LS00",
        "manufacturer": "Raytheon"
      },
      {
        "part": "CD74LS00",
        "manufacturer": "RCA"
      },
      {
        "part": "CD74LS00",
        "manufacturer": "Harris"
      }
    ],
    "era": "1970s-present",
    "pinCount": 14,
    "packages": [
      "DIP-14"
    ],
    "datasheets": [
      {
        "url": "https://www.ti.com/lit/ds/symlink/sn74ls00.pdf"
      },
      {
        "url": "https://www.futurlec.com/74LS/74LS00.shtml"
      },
      {
        "url": "https://www.alldatasheet.com/view.jsp?Searchword=74LS00"
      },
      {
        "url": "https://www.datasheetarchive.com/74LS00-datasheet.html"
      }
    ],
    "replacements": [
      {
        "part": "74HCT00",
        "kind": "drop-in",
        "note": "CMOS with TTL-compatible input thresholds; far lower power"
      },
      {
        "part": "74HC00",
        "kind": "modern",
        "note": "CMOS thresholds - fine in all-CMOS designs, marginal when driven by TTL-level highs"
      },
      {
        "part": "74ALS00",
        "kind": "functional",
        "note": "faster and lower power than LS, same pinout"
      },
      {
        "part": "7400",
        "kind": "functional",
        "note": "original standard-TTL version; more power, similar speed"
      }
    ],
    "similarParts": "Similar: 74LS10 (3‑input NAND), 74LS20 (dual 4‑input NAND), 74HC00/74HCT00 (CMOS, faster/lower power)",
    "commonality": "Y",
    "availability": "Digi‑Key, Mouser, Jameco; also very common in assorted logic kits",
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
        "source": "hand-authored TTL reference (verify against datasheet)"
      },
      "functionTable": {
        "status": "unconfirmed",
        "confidence": "high",
        "source": "hand-authored from standard TTL function tables"
      },
      "replacements": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "hand-authored replacement guidance"
      }
    },
    "pinout": [
      "1A",
      "1B",
      "1Y",
      "2A",
      "2B",
      "2Y",
      "GND",
      "3Y",
      "3A",
      "3B",
      "4Y",
      "4A",
      "4B",
      "VCC"
    ],
    "specs": [
      {
        "label": "Supply voltage",
        "value": "5V"
      },
      {
        "label": "Era",
        "value": "1970s-present"
      },
      {
        "label": "Packages",
        "value": "DIP-14"
      }
    ],
    "simulatorDeviceId": "74LS00",
    "howItWorks": "Four independent 2-input NAND gates in one package - the workhorse of TTL design, and the gate every other function can be built from. Each output goes low only when both of its inputs are high; any low input forces the output high.\n\nInside, each LS gate uses a diode-input stage feeding a Schottky-clamped phase splitter and totem-pole output, giving roughly 10 ns propagation delay at 2 mW per gate. Unused inputs should be tied high (directly or through a resistor) rather than left floating: a floating LS input reads high but picks up noise. Classic uses include gating clocks and chip-select decoding, and two cross-coupled gates make an SR latch for switch debouncing.",
    "functionTable": {
      "inputHeaders": [
        "A",
        "B"
      ],
      "outputHeaders": [
        "Y"
      ],
      "rows": [
        {
          "inputs": [
            "L",
            "X"
          ],
          "outputs": [
            "H"
          ]
        },
        {
          "inputs": [
            "X",
            "L"
          ],
          "outputs": [
            "H"
          ]
        },
        {
          "inputs": [
            "H",
            "H"
          ],
          "outputs": [
            "L"
          ]
        }
      ],
      "note": "Per gate. Y = /(A·B)"
    }
  },
  {
    "slug": "74ls01",
    "id": "74LS01",
    "kind": "part",
    "category": "logic",
    "subcategory": "Logic gate",
    "technology": "TTL (Low-power Schottky)",
    "description": "Quad 2-Input NAND Gates (Open Collector)",
    "partNumbers": [
      {
        "part": "74LS01",
        "manufacturer": "Generic"
      },
      {
        "part": "SN74LS01",
        "manufacturer": "Texas Instruments"
      },
      {
        "part": "DM74LS01",
        "manufacturer": "Fairchild"
      },
      {
        "part": "DM74LS01",
        "manufacturer": "National Semiconductor"
      },
      {
        "part": "F74LS01",
        "manufacturer": "Fairchild"
      },
      {
        "part": "MC74LS01",
        "manufacturer": "Motorola"
      },
      {
        "part": "MC74LS01",
        "manufacturer": "ON Semiconductor"
      },
      {
        "part": "N74LS01",
        "manufacturer": "Signetics"
      },
      {
        "part": "N74LS01",
        "manufacturer": "Philips"
      },
      {
        "part": "S74LS01",
        "manufacturer": "Signetics"
      },
      {
        "part": "AM74LS01",
        "manufacturer": "AMD"
      },
      {
        "part": "TC74LS01",
        "manufacturer": "Toshiba"
      },
      {
        "part": "HD74LS01",
        "manufacturer": "Hitachi"
      },
      {
        "part": "HD74LS01",
        "manufacturer": "Renesas"
      },
      {
        "part": "UPD74LS01",
        "manufacturer": "NEC"
      },
      {
        "part": "MB74LS01",
        "manufacturer": "Fujitsu"
      },
      {
        "part": "M74LS01",
        "manufacturer": "SGS-Thomson"
      },
      {
        "part": "M74LS01",
        "manufacturer": "STMicroelectronics"
      },
      {
        "part": "RM74LS01",
        "manufacturer": "Raytheon"
      },
      {
        "part": "CD74LS01",
        "manufacturer": "RCA"
      },
      {
        "part": "CD74LS01",
        "manufacturer": "Harris"
      }
    ],
    "era": "1970s-present",
    "pinCount": 14,
    "packages": [
      "DIP-14"
    ],
    "datasheets": [
      {
        "url": "https://www.futurlec.com/74LS/74LS01.shtml"
      },
      {
        "url": "https://www.alldatasheet.com/view.jsp?Searchword=74LS01"
      },
      {
        "url": "https://www.datasheetarchive.com/74LS01-datasheet.html"
      }
    ],
    "replacements": [
      {
        "part": "74LS03",
        "kind": "functional",
        "note": "same quad open-collector NAND with a different pinout"
      },
      {
        "part": "74HCT03",
        "kind": "functional",
        "note": "open-drain CMOS equivalent ('03 pinout, not '01)"
      }
    ],
    "commonality": "N",
    "availability": "Check distributors",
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
        "source": "hand-authored TTL reference (verify against datasheet)"
      },
      "functionTable": {
        "status": "unconfirmed",
        "confidence": "high",
        "source": "hand-authored from standard TTL function tables"
      },
      "replacements": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "hand-authored replacement guidance"
      }
    },
    "pinout": [
      "1Y",
      "1A",
      "1B",
      "2Y",
      "2A",
      "2B",
      "GND",
      "3A",
      "3B",
      "3Y",
      "4A",
      "4B",
      "4Y",
      "VCC"
    ],
    "specs": [
      {
        "label": "Supply voltage",
        "value": "5V"
      },
      {
        "label": "Era",
        "value": "1970s-present"
      },
      {
        "label": "Packages",
        "value": "DIP-14"
      }
    ],
    "simulatorDeviceId": "74LS01",
    "howItWorks": "The open-collector version of the quad 2-input NAND. Logic is identical to the 74LS00 - output low only when both inputs are high - but the totem-pole pull-up is omitted.\n\nThe outputs are open-collector: the gate can only pull its output low, so a pull-up resistor to VCC (typically 1–10 kΩ) is required for a valid high level. Several open-collector outputs may be tied together to form a wired-AND, and the pull-up may go to a voltage other than 5 V for level translation within the output's rating. The '01 was often used for wired-AND bus lines and interrupt daisy-chains where several sources must be able to assert one line.",
    "functionTable": {
      "inputHeaders": [
        "A",
        "B"
      ],
      "outputHeaders": [
        "Y"
      ],
      "rows": [
        {
          "inputs": [
            "L",
            "X"
          ],
          "outputs": [
            "H"
          ]
        },
        {
          "inputs": [
            "X",
            "L"
          ],
          "outputs": [
            "H"
          ]
        },
        {
          "inputs": [
            "H",
            "H"
          ],
          "outputs": [
            "L"
          ]
        }
      ],
      "note": "Per gate. Y = /(A·B)"
    }
  },
  {
    "slug": "74ls02",
    "id": "74LS02",
    "kind": "part",
    "category": "logic",
    "subcategory": "Logic gate",
    "technology": "TTL (Low-power Schottky)",
    "description": "Quad 2‑input NOR gate",
    "partNumbers": [
      {
        "part": "74LS02",
        "manufacturer": "Generic"
      },
      {
        "part": "SN74LS02",
        "manufacturer": "Texas Instruments"
      },
      {
        "part": "DM74LS02",
        "manufacturer": "Fairchild"
      },
      {
        "part": "DM74LS02",
        "manufacturer": "National Semiconductor"
      },
      {
        "part": "F74LS02",
        "manufacturer": "Fairchild"
      },
      {
        "part": "MC74LS02",
        "manufacturer": "Motorola"
      },
      {
        "part": "MC74LS02",
        "manufacturer": "ON Semiconductor"
      },
      {
        "part": "N74LS02",
        "manufacturer": "Signetics"
      },
      {
        "part": "N74LS02",
        "manufacturer": "Philips"
      },
      {
        "part": "S74LS02",
        "manufacturer": "Signetics"
      },
      {
        "part": "AM74LS02",
        "manufacturer": "AMD"
      },
      {
        "part": "TC74LS02",
        "manufacturer": "Toshiba"
      },
      {
        "part": "HD74LS02",
        "manufacturer": "Hitachi"
      },
      {
        "part": "HD74LS02",
        "manufacturer": "Renesas"
      },
      {
        "part": "UPD74LS02",
        "manufacturer": "NEC"
      },
      {
        "part": "MB74LS02",
        "manufacturer": "Fujitsu"
      },
      {
        "part": "M74LS02",
        "manufacturer": "SGS-Thomson"
      },
      {
        "part": "M74LS02",
        "manufacturer": "STMicroelectronics"
      },
      {
        "part": "RM74LS02",
        "manufacturer": "Raytheon"
      },
      {
        "part": "CD74LS02",
        "manufacturer": "RCA"
      },
      {
        "part": "CD74LS02",
        "manufacturer": "Harris"
      }
    ],
    "era": "1970s-present",
    "pinCount": 14,
    "packages": [
      "DIP-14"
    ],
    "datasheets": [
      {
        "url": "https://www.ti.com/lit/ds/symlink/sn74ls02.pdf"
      },
      {
        "url": "https://www.futurlec.com/74LS/74LS02.shtml"
      },
      {
        "url": "https://www.alldatasheet.com/view.jsp?Searchword=74LS02"
      },
      {
        "url": "https://www.datasheetarchive.com/74LS02-datasheet.html"
      }
    ],
    "replacements": [
      {
        "part": "74HCT02",
        "kind": "drop-in",
        "note": "CMOS, TTL-compatible inputs, much lower power"
      },
      {
        "part": "74HC02",
        "kind": "modern",
        "note": "CMOS thresholds; use in all-CMOS systems"
      },
      {
        "part": "7402",
        "kind": "functional",
        "note": "standard-TTL original"
      }
    ],
    "similarParts": "Similar: 74LS04 (inverters), 74LS32 (OR); 74HC02/74HCT02 CMOS equivalents",
    "commonality": "Y",
    "availability": "Digi‑Key, Mouser; eBay/ali; logic assortments",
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
        "source": "hand-authored TTL reference (verify against datasheet)"
      },
      "functionTable": {
        "status": "unconfirmed",
        "confidence": "high",
        "source": "hand-authored from standard TTL function tables"
      },
      "replacements": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "hand-authored replacement guidance"
      }
    },
    "pinout": [
      "1Y",
      "1A",
      "1B",
      "2Y",
      "2A",
      "2B",
      "GND",
      "3A",
      "3B",
      "3Y",
      "4A",
      "4B",
      "4Y",
      "VCC"
    ],
    "specs": [
      {
        "label": "Supply voltage",
        "value": "5V"
      },
      {
        "label": "Era",
        "value": "1970s-present"
      },
      {
        "label": "Packages",
        "value": "DIP-14"
      }
    ],
    "simulatorDeviceId": "74LS02",
    "howItWorks": "Four independent 2-input NOR gates. Each output is high only when both inputs are low; either input high forces the output low. Note the reversed pin arrangement relative to the '00: outputs sit toward the package corners (1Y on pin 1).\n\nNOR is the natural gate for active-low control logic - combining two active-low enables into an active-high signal, or building SR latches from two cross-coupled gates. LS-family speed and loading match the rest of the series (about 10 ns, fan-out of 20 LS loads).",
    "functionTable": {
      "inputHeaders": [
        "A",
        "B"
      ],
      "outputHeaders": [
        "Y"
      ],
      "rows": [
        {
          "inputs": [
            "L",
            "L"
          ],
          "outputs": [
            "H"
          ]
        },
        {
          "inputs": [
            "H",
            "X"
          ],
          "outputs": [
            "L"
          ]
        },
        {
          "inputs": [
            "X",
            "H"
          ],
          "outputs": [
            "L"
          ]
        }
      ],
      "note": "Per gate. Y = /(A+B)"
    }
  },
  {
    "slug": "74ls03",
    "id": "74LS03",
    "kind": "part",
    "category": "logic",
    "subcategory": "Logic gate",
    "technology": "TTL (Low-power Schottky)",
    "description": "Quad 2-Input NAND Gates (Open Collector)",
    "partNumbers": [
      {
        "part": "74LS03",
        "manufacturer": "Generic"
      },
      {
        "part": "SN74LS03",
        "manufacturer": "Texas Instruments"
      },
      {
        "part": "DM74LS03",
        "manufacturer": "Fairchild"
      },
      {
        "part": "DM74LS03",
        "manufacturer": "National Semiconductor"
      },
      {
        "part": "F74LS03",
        "manufacturer": "Fairchild"
      },
      {
        "part": "MC74LS03",
        "manufacturer": "Motorola"
      },
      {
        "part": "MC74LS03",
        "manufacturer": "ON Semiconductor"
      },
      {
        "part": "N74LS03",
        "manufacturer": "Signetics"
      },
      {
        "part": "N74LS03",
        "manufacturer": "Philips"
      },
      {
        "part": "S74LS03",
        "manufacturer": "Signetics"
      },
      {
        "part": "AM74LS03",
        "manufacturer": "AMD"
      },
      {
        "part": "TC74LS03",
        "manufacturer": "Toshiba"
      },
      {
        "part": "HD74LS03",
        "manufacturer": "Hitachi"
      },
      {
        "part": "HD74LS03",
        "manufacturer": "Renesas"
      },
      {
        "part": "UPD74LS03",
        "manufacturer": "NEC"
      },
      {
        "part": "MB74LS03",
        "manufacturer": "Fujitsu"
      },
      {
        "part": "M74LS03",
        "manufacturer": "SGS-Thomson"
      },
      {
        "part": "M74LS03",
        "manufacturer": "STMicroelectronics"
      },
      {
        "part": "RM74LS03",
        "manufacturer": "Raytheon"
      },
      {
        "part": "CD74LS03",
        "manufacturer": "RCA"
      },
      {
        "part": "CD74LS03",
        "manufacturer": "Harris"
      }
    ],
    "era": "1970s-present",
    "pinCount": 14,
    "packages": [
      "DIP-14"
    ],
    "datasheets": [
      {
        "url": "https://www.ti.com/lit/ds/symlink/sn74ls03.pdf"
      },
      {
        "url": "https://www.futurlec.com/74LS/74LS03.shtml"
      },
      {
        "url": "https://www.alldatasheet.com/view.jsp?Searchword=74LS03"
      },
      {
        "url": "https://www.datasheetarchive.com/74LS03-datasheet.html"
      }
    ],
    "replacements": [
      {
        "part": "74HCT03",
        "kind": "drop-in",
        "note": "open-drain CMOS, TTL-compatible inputs"
      },
      {
        "part": "74LS01",
        "kind": "functional",
        "note": "same function, different pinout"
      },
      {
        "part": "74LS00",
        "kind": "functional",
        "note": "totem-pole version when wired logic is not needed"
      }
    ],
    "commonality": "N",
    "availability": "Check distributors",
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
        "source": "hand-authored TTL reference (verify against datasheet)"
      },
      "functionTable": {
        "status": "unconfirmed",
        "confidence": "high",
        "source": "hand-authored from standard TTL function tables"
      },
      "replacements": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "hand-authored replacement guidance"
      }
    },
    "pinout": [
      "1A",
      "1B",
      "1Y",
      "2A",
      "2B",
      "2Y",
      "GND",
      "3Y",
      "3A",
      "3B",
      "4Y",
      "4A",
      "4B",
      "VCC"
    ],
    "specs": [
      {
        "label": "Supply voltage",
        "value": "5V"
      },
      {
        "label": "Era",
        "value": "1970s-present"
      },
      {
        "label": "Packages",
        "value": "DIP-14"
      }
    ],
    "simulatorDeviceId": "74LS03",
    "howItWorks": "Quad 2-input NAND with open-collector outputs, pin-compatible with the 74LS00 (unlike the '01, which shuffles the pins). Logic is standard NAND.\n\nThe outputs are open-collector: the gate can only pull its output low, so a pull-up resistor to VCC (typically 1–10 kΩ) is required for a valid high level. Several open-collector outputs may be tied together to form a wired-AND, and the pull-up may go to a voltage other than 5 V for level translation within the output's rating.",
    "functionTable": {
      "inputHeaders": [
        "A",
        "B"
      ],
      "outputHeaders": [
        "Y"
      ],
      "rows": [
        {
          "inputs": [
            "L",
            "X"
          ],
          "outputs": [
            "H"
          ]
        },
        {
          "inputs": [
            "X",
            "L"
          ],
          "outputs": [
            "H"
          ]
        },
        {
          "inputs": [
            "H",
            "H"
          ],
          "outputs": [
            "L"
          ]
        }
      ],
      "note": "Per gate. Y = /(A·B)"
    }
  },
  {
    "slug": "74ls04",
    "id": "74LS04",
    "kind": "part",
    "category": "logic",
    "subcategory": "Inverter",
    "technology": "TTL (Low-power Schottky)",
    "description": "Hex inverter (standard input)",
    "partNumbers": [
      {
        "part": "74LS04",
        "manufacturer": "Generic"
      },
      {
        "part": "SN74LS04",
        "manufacturer": "Texas Instruments"
      },
      {
        "part": "DM74LS04",
        "manufacturer": "Fairchild"
      },
      {
        "part": "DM74LS04",
        "manufacturer": "National Semiconductor"
      },
      {
        "part": "F74LS04",
        "manufacturer": "Fairchild"
      },
      {
        "part": "MC74LS04",
        "manufacturer": "Motorola"
      },
      {
        "part": "MC74LS04",
        "manufacturer": "ON Semiconductor"
      },
      {
        "part": "N74LS04",
        "manufacturer": "Signetics"
      },
      {
        "part": "N74LS04",
        "manufacturer": "Philips"
      },
      {
        "part": "S74LS04",
        "manufacturer": "Signetics"
      },
      {
        "part": "AM74LS04",
        "manufacturer": "AMD"
      },
      {
        "part": "TC74LS04",
        "manufacturer": "Toshiba"
      },
      {
        "part": "HD74LS04",
        "manufacturer": "Hitachi"
      },
      {
        "part": "HD74LS04",
        "manufacturer": "Renesas"
      },
      {
        "part": "UPD74LS04",
        "manufacturer": "NEC"
      },
      {
        "part": "MB74LS04",
        "manufacturer": "Fujitsu"
      },
      {
        "part": "M74LS04",
        "manufacturer": "SGS-Thomson"
      },
      {
        "part": "M74LS04",
        "manufacturer": "STMicroelectronics"
      },
      {
        "part": "RM74LS04",
        "manufacturer": "Raytheon"
      },
      {
        "part": "CD74LS04",
        "manufacturer": "RCA"
      },
      {
        "part": "CD74LS04",
        "manufacturer": "Harris"
      }
    ],
    "era": "1970s-present",
    "pinCount": 14,
    "packages": [
      "DIP-14"
    ],
    "datasheets": [
      {
        "url": "https://www.ti.com/lit/ds/symlink/sn74ls04.pdf"
      },
      {
        "url": "https://www.futurlec.com/74LS/74LS04.shtml"
      },
      {
        "url": "https://www.alldatasheet.com/view.jsp?Searchword=74LS04"
      },
      {
        "url": "https://www.datasheetarchive.com/74LS04-datasheet.html"
      }
    ],
    "replacements": [
      {
        "part": "74HCT04",
        "kind": "drop-in",
        "note": "CMOS, TTL-compatible inputs"
      },
      {
        "part": "74HC04",
        "kind": "modern",
        "note": "CMOS thresholds; also better as an oscillator amplifier (74HCU04 for unbuffered)"
      },
      {
        "part": "74LS14",
        "kind": "functional",
        "note": "Schmitt-trigger inputs - use for slow or noisy edges"
      }
    ],
    "similarParts": "Similar: 74LS14 (Schmitt‑trigger inverter for slow edges), 74LS06/07 (open‑collector drivers)",
    "commonality": "Y",
    "availability": "Digi‑Key, Mouser; ubiquitous in kits",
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
        "source": "hand-authored TTL reference (verify against datasheet)"
      },
      "functionTable": {
        "status": "unconfirmed",
        "confidence": "high",
        "source": "hand-authored from standard TTL function tables"
      },
      "replacements": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "hand-authored replacement guidance"
      }
    },
    "pinout": [
      "1A",
      "1Y",
      "2A",
      "2Y",
      "3A",
      "3Y",
      "GND",
      "4Y",
      "4A",
      "5Y",
      "5A",
      "6Y",
      "6A",
      "VCC"
    ],
    "specs": [
      {
        "label": "Supply voltage",
        "value": "5V"
      },
      {
        "label": "Era",
        "value": "1970s-present"
      },
      {
        "label": "Packages",
        "value": "DIP-14"
      }
    ],
    "simulatorDeviceId": "74LS04",
    "howItWorks": "Six independent inverters - the standard TTL NOT gate. Each output is the complement of its input, with about 10 ns delay per stage.\n\nBeyond simple logic inversion, hex inverters earned their keep as cheap analog-adjacent parts: a pair of inverters with a crystal and two resistors makes the classic TTL crystal oscillator, and chains of inverters were used as short delay lines. For clean oscillators and slow input edges prefer the Schmitt-trigger 74LS14, since a plain '04 held in its linear region can oscillate or overheat.",
    "functionTable": {
      "inputHeaders": [
        "A"
      ],
      "outputHeaders": [
        "Y"
      ],
      "rows": [
        {
          "inputs": [
            "L"
          ],
          "outputs": [
            "H"
          ]
        },
        {
          "inputs": [
            "H"
          ],
          "outputs": [
            "L"
          ]
        }
      ],
      "note": "Per inverter. Y = /A"
    }
  },
  {
    "slug": "74ls05",
    "id": "74LS05",
    "kind": "part",
    "category": "logic",
    "subcategory": "Inverter/driver",
    "technology": "TTL (Low-power Schottky)",
    "description": "Hex inverter with open‑collector outputs",
    "partNumbers": [
      {
        "part": "74LS05",
        "manufacturer": "Generic"
      },
      {
        "part": "SN74LS05",
        "manufacturer": "Texas Instruments"
      },
      {
        "part": "DM74LS05",
        "manufacturer": "Fairchild"
      },
      {
        "part": "DM74LS05",
        "manufacturer": "National Semiconductor"
      },
      {
        "part": "F74LS05",
        "manufacturer": "Fairchild"
      },
      {
        "part": "MC74LS05",
        "manufacturer": "Motorola"
      },
      {
        "part": "MC74LS05",
        "manufacturer": "ON Semiconductor"
      },
      {
        "part": "N74LS05",
        "manufacturer": "Signetics"
      },
      {
        "part": "N74LS05",
        "manufacturer": "Philips"
      },
      {
        "part": "S74LS05",
        "manufacturer": "Signetics"
      },
      {
        "part": "AM74LS05",
        "manufacturer": "AMD"
      },
      {
        "part": "TC74LS05",
        "manufacturer": "Toshiba"
      },
      {
        "part": "HD74LS05",
        "manufacturer": "Hitachi"
      },
      {
        "part": "HD74LS05",
        "manufacturer": "Renesas"
      },
      {
        "part": "UPD74LS05",
        "manufacturer": "NEC"
      },
      {
        "part": "MB74LS05",
        "manufacturer": "Fujitsu"
      },
      {
        "part": "M74LS05",
        "manufacturer": "SGS-Thomson"
      },
      {
        "part": "M74LS05",
        "manufacturer": "STMicroelectronics"
      },
      {
        "part": "RM74LS05",
        "manufacturer": "Raytheon"
      },
      {
        "part": "CD74LS05",
        "manufacturer": "RCA"
      },
      {
        "part": "CD74LS05",
        "manufacturer": "Harris"
      }
    ],
    "era": "1970s-present",
    "pinCount": 14,
    "packages": [
      "DIP-14"
    ],
    "datasheets": [
      {
        "url": "https://www.ti.com/lit/ds/symlink/sn74ls05.pdf"
      },
      {
        "url": "https://www.futurlec.com/74LS/74LS05.shtml"
      },
      {
        "url": "https://www.alldatasheet.com/view.jsp?Searchword=74LS05"
      },
      {
        "url": "https://www.datasheetarchive.com/74LS05-datasheet.html"
      }
    ],
    "replacements": [
      {
        "part": "74LS06",
        "kind": "functional",
        "note": "same inverting OC function rated to 30 V, higher sink current"
      },
      {
        "part": "74HCT05",
        "kind": "drop-in",
        "note": "open-drain CMOS, TTL-compatible inputs"
      }
    ],
    "similarParts": "Similar: 74LS06 (higher‑voltage OC), 74LS04 (totem‑pole output)",
    "commonality": "M",
    "availability": "Digi‑Key/Mouser; used for wired‑OR and level shifting with pull‑ups",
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
        "source": "hand-authored TTL reference (verify against datasheet)"
      },
      "functionTable": {
        "status": "unconfirmed",
        "confidence": "high",
        "source": "hand-authored from standard TTL function tables"
      },
      "replacements": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "hand-authored replacement guidance"
      }
    },
    "pinout": [
      "1A",
      "1Y",
      "2A",
      "2Y",
      "3A",
      "3Y",
      "GND",
      "4Y",
      "4A",
      "5Y",
      "5A",
      "6Y",
      "6A",
      "VCC"
    ],
    "specs": [
      {
        "label": "Supply voltage",
        "value": "5V"
      },
      {
        "label": "Era",
        "value": "1970s-present"
      },
      {
        "label": "Packages",
        "value": "DIP-14"
      }
    ],
    "simulatorDeviceId": "74LS05",
    "howItWorks": "Hex inverter with open-collector outputs - the '04's logic with the pull-up transistor omitted.\n\nThe outputs are open-collector: the gate can only pull its output low, so a pull-up resistor to VCC (typically 1–10 kΩ) is required for a valid high level. Several open-collector outputs may be tied together to form a wired-AND, and the pull-up may go to a voltage other than 5 V for level translation within the output's rating. Rated to the normal 5.5 V; for driving loads above VCC (lamps, relays, 15 V logic) the higher-voltage 74LS06 is the right part.",
    "functionTable": {
      "inputHeaders": [
        "A"
      ],
      "outputHeaders": [
        "Y"
      ],
      "rows": [
        {
          "inputs": [
            "L"
          ],
          "outputs": [
            "H"
          ]
        },
        {
          "inputs": [
            "H"
          ],
          "outputs": [
            "L"
          ]
        }
      ],
      "note": "Per inverter. Y = /A"
    }
  },
  {
    "slug": "74ls06",
    "id": "74LS06",
    "kind": "part",
    "category": "logic",
    "subcategory": "Inverter/driver",
    "technology": "TTL (Low-power Schottky)",
    "description": "Hex inverter with open‑collector, higher‑voltage outputs",
    "partNumbers": [
      {
        "part": "74LS06",
        "manufacturer": "Generic"
      },
      {
        "part": "SN74LS06",
        "manufacturer": "Texas Instruments"
      },
      {
        "part": "DM74LS06",
        "manufacturer": "Fairchild"
      },
      {
        "part": "DM74LS06",
        "manufacturer": "National Semiconductor"
      },
      {
        "part": "F74LS06",
        "manufacturer": "Fairchild"
      },
      {
        "part": "MC74LS06",
        "manufacturer": "Motorola"
      },
      {
        "part": "MC74LS06",
        "manufacturer": "ON Semiconductor"
      },
      {
        "part": "N74LS06",
        "manufacturer": "Signetics"
      },
      {
        "part": "N74LS06",
        "manufacturer": "Philips"
      },
      {
        "part": "S74LS06",
        "manufacturer": "Signetics"
      },
      {
        "part": "AM74LS06",
        "manufacturer": "AMD"
      },
      {
        "part": "TC74LS06",
        "manufacturer": "Toshiba"
      },
      {
        "part": "HD74LS06",
        "manufacturer": "Hitachi"
      },
      {
        "part": "HD74LS06",
        "manufacturer": "Renesas"
      },
      {
        "part": "UPD74LS06",
        "manufacturer": "NEC"
      },
      {
        "part": "MB74LS06",
        "manufacturer": "Fujitsu"
      },
      {
        "part": "M74LS06",
        "manufacturer": "SGS-Thomson"
      },
      {
        "part": "M74LS06",
        "manufacturer": "STMicroelectronics"
      },
      {
        "part": "RM74LS06",
        "manufacturer": "Raytheon"
      },
      {
        "part": "CD74LS06",
        "manufacturer": "RCA"
      },
      {
        "part": "CD74LS06",
        "manufacturer": "Harris"
      }
    ],
    "era": "1970s-present",
    "pinCount": 14,
    "packages": [
      "DIP-14"
    ],
    "datasheets": [
      {
        "url": "https://www.ti.com/lit/ds/symlink/sn74ls06.pdf"
      },
      {
        "url": "https://www.futurlec.com/74LS/74LS06.shtml"
      },
      {
        "url": "https://www.alldatasheet.com/view.jsp?Searchword=74LS06"
      },
      {
        "url": "https://www.datasheetarchive.com/74LS06-datasheet.html"
      }
    ],
    "replacements": [
      {
        "part": "74LS07",
        "kind": "functional",
        "note": "non-inverting version of the same driver"
      },
      {
        "part": "7406",
        "kind": "drop-in",
        "note": "standard-TTL original, same ratings"
      },
      {
        "part": "ULN2003",
        "kind": "modern",
        "note": "Darlington array when more drive (500 mA) is needed; inverting like the '06"
      }
    ],
    "similarParts": "Similar: 74LS07 (non‑inverting OC), 74LS05 (OC inverter)",
    "commonality": "M",
    "availability": "Digi‑Key/Mouser; handy for relays/LED strings (with resistors)",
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
        "source": "hand-authored TTL reference (verify against datasheet)"
      },
      "functionTable": {
        "status": "unconfirmed",
        "confidence": "high",
        "source": "hand-authored from standard TTL function tables"
      },
      "replacements": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "hand-authored replacement guidance"
      }
    },
    "pinout": [
      "1A",
      "1Y",
      "2A",
      "2Y",
      "3A",
      "3Y",
      "GND",
      "4Y",
      "4A",
      "5Y",
      "5A",
      "6Y",
      "6A",
      "VCC"
    ],
    "specs": [
      {
        "label": "Supply voltage",
        "value": "5V"
      },
      {
        "label": "Era",
        "value": "1970s-present"
      },
      {
        "label": "Packages",
        "value": "DIP-14"
      }
    ],
    "simulatorDeviceId": "74LS06",
    "howItWorks": "Hex inverting buffer/driver with open-collector outputs rated to 30 V and 40 mA sink - the classic TTL part for driving LEDs, small relays, lamps and higher-voltage logic from a 5 V system.\n\nEach output is a bare NPN collector: it pulls low hard when the input is high, and floats when the input is low. The load (or a pull-up) connects from the output to a supply that may be well above VCC, which is what makes the '06 a level shifter. Expect the low level to sit a few hundred millivolts above ground at high sink currents.",
    "functionTable": {
      "inputHeaders": [
        "A"
      ],
      "outputHeaders": [
        "Y"
      ],
      "rows": [
        {
          "inputs": [
            "L"
          ],
          "outputs": [
            "H"
          ]
        },
        {
          "inputs": [
            "H"
          ],
          "outputs": [
            "L"
          ]
        }
      ],
      "note": "Per inverter. Y = /A"
    }
  },
  {
    "slug": "74ls07",
    "id": "74LS07",
    "kind": "part",
    "category": "logic",
    "subcategory": "Buffer/driver",
    "technology": "TTL (Low-power Schottky)",
    "description": "Hex non‑inverting buffer with open‑collector outputs",
    "partNumbers": [
      {
        "part": "74LS07",
        "manufacturer": "Generic"
      },
      {
        "part": "SN74LS07",
        "manufacturer": "Texas Instruments"
      },
      {
        "part": "DM74LS07",
        "manufacturer": "Fairchild"
      },
      {
        "part": "DM74LS07",
        "manufacturer": "National Semiconductor"
      },
      {
        "part": "F74LS07",
        "manufacturer": "Fairchild"
      },
      {
        "part": "MC74LS07",
        "manufacturer": "Motorola"
      },
      {
        "part": "MC74LS07",
        "manufacturer": "ON Semiconductor"
      },
      {
        "part": "N74LS07",
        "manufacturer": "Signetics"
      },
      {
        "part": "N74LS07",
        "manufacturer": "Philips"
      },
      {
        "part": "S74LS07",
        "manufacturer": "Signetics"
      },
      {
        "part": "AM74LS07",
        "manufacturer": "AMD"
      },
      {
        "part": "TC74LS07",
        "manufacturer": "Toshiba"
      },
      {
        "part": "HD74LS07",
        "manufacturer": "Hitachi"
      },
      {
        "part": "HD74LS07",
        "manufacturer": "Renesas"
      },
      {
        "part": "UPD74LS07",
        "manufacturer": "NEC"
      },
      {
        "part": "MB74LS07",
        "manufacturer": "Fujitsu"
      },
      {
        "part": "M74LS07",
        "manufacturer": "SGS-Thomson"
      },
      {
        "part": "M74LS07",
        "manufacturer": "STMicroelectronics"
      },
      {
        "part": "RM74LS07",
        "manufacturer": "Raytheon"
      },
      {
        "part": "CD74LS07",
        "manufacturer": "RCA"
      },
      {
        "part": "CD74LS07",
        "manufacturer": "Harris"
      }
    ],
    "era": "1970s-present",
    "pinCount": 14,
    "packages": [
      "DIP-14"
    ],
    "datasheets": [
      {
        "url": "https://www.ti.com/lit/ds/symlink/sn74ls07.pdf"
      },
      {
        "url": "https://www.futurlec.com/74LS/74LS07.shtml"
      },
      {
        "url": "https://www.alldatasheet.com/view.jsp?Searchword=74LS07"
      },
      {
        "url": "https://www.datasheetarchive.com/74LS07-datasheet.html"
      }
    ],
    "replacements": [
      {
        "part": "74LS06",
        "kind": "functional",
        "note": "inverting version of the same driver"
      },
      {
        "part": "7407",
        "kind": "drop-in",
        "note": "standard-TTL original, same ratings"
      },
      {
        "part": "74LS17",
        "kind": "functional",
        "note": "same function at standard (5.5 V) output rating"
      }
    ],
    "similarParts": "Similar: 74LS06 (inverting OC), 74LS125/126 (tri‑state buffers)",
    "commonality": "M",
    "availability": "Digi‑Key/Mouser; eBay",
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
        "source": "hand-authored TTL reference (verify against datasheet)"
      },
      "functionTable": {
        "status": "unconfirmed",
        "confidence": "high",
        "source": "hand-authored from standard TTL function tables"
      },
      "replacements": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "hand-authored replacement guidance"
      }
    },
    "pinout": [
      "1A",
      "1Y",
      "2A",
      "2Y",
      "3A",
      "3Y",
      "GND",
      "4Y",
      "4A",
      "5Y",
      "5A",
      "6Y",
      "6A",
      "VCC"
    ],
    "specs": [
      {
        "label": "Supply voltage",
        "value": "5V"
      },
      {
        "label": "Era",
        "value": "1970s-present"
      },
      {
        "label": "Packages",
        "value": "DIP-14"
      }
    ],
    "simulatorDeviceId": "74LS07",
    "howItWorks": "Hex non-inverting buffer/driver with open-collector outputs rated to 30 V and 40 mA sink - the '06 without the inversion. The output transistor pulls low when the input is low, and floats when the input is high, so with a pull-up the output follows the input.\n\nA staple for interfacing: driving indicator LEDs, translating 5 V logic up to 12-15 V rails, and buffering bus lines where wired-AND behaviour is wanted. As with any open-collector part, the high level is only as good as the pull-up you provide.",
    "functionTable": {
      "inputHeaders": [
        "A"
      ],
      "outputHeaders": [
        "Y"
      ],
      "rows": [
        {
          "inputs": [
            "L"
          ],
          "outputs": [
            "L"
          ]
        },
        {
          "inputs": [
            "H"
          ],
          "outputs": [
            "H"
          ]
        }
      ],
      "note": "Per buffer. Y = A"
    }
  },
  {
    "slug": "74ls08",
    "id": "74LS08",
    "kind": "part",
    "category": "logic",
    "subcategory": "Logic gate",
    "technology": "TTL (Low-power Schottky)",
    "description": "Quad 2‑input AND gate",
    "partNumbers": [
      {
        "part": "74LS08",
        "manufacturer": "Generic"
      },
      {
        "part": "SN74LS08",
        "manufacturer": "Texas Instruments"
      },
      {
        "part": "DM74LS08",
        "manufacturer": "Fairchild"
      },
      {
        "part": "DM74LS08",
        "manufacturer": "National Semiconductor"
      },
      {
        "part": "F74LS08",
        "manufacturer": "Fairchild"
      },
      {
        "part": "MC74LS08",
        "manufacturer": "Motorola"
      },
      {
        "part": "MC74LS08",
        "manufacturer": "ON Semiconductor"
      },
      {
        "part": "N74LS08",
        "manufacturer": "Signetics"
      },
      {
        "part": "N74LS08",
        "manufacturer": "Philips"
      },
      {
        "part": "S74LS08",
        "manufacturer": "Signetics"
      },
      {
        "part": "AM74LS08",
        "manufacturer": "AMD"
      },
      {
        "part": "TC74LS08",
        "manufacturer": "Toshiba"
      },
      {
        "part": "HD74LS08",
        "manufacturer": "Hitachi"
      },
      {
        "part": "HD74LS08",
        "manufacturer": "Renesas"
      },
      {
        "part": "UPD74LS08",
        "manufacturer": "NEC"
      },
      {
        "part": "MB74LS08",
        "manufacturer": "Fujitsu"
      },
      {
        "part": "M74LS08",
        "manufacturer": "SGS-Thomson"
      },
      {
        "part": "M74LS08",
        "manufacturer": "STMicroelectronics"
      },
      {
        "part": "RM74LS08",
        "manufacturer": "Raytheon"
      },
      {
        "part": "CD74LS08",
        "manufacturer": "RCA"
      },
      {
        "part": "CD74LS08",
        "manufacturer": "Harris"
      }
    ],
    "era": "1970s-present",
    "pinCount": 14,
    "packages": [
      "DIP-14"
    ],
    "datasheets": [
      {
        "url": "https://www.ti.com/lit/ds/symlink/sn74ls08.pdf"
      },
      {
        "url": "https://www.futurlec.com/74LS/74LS08.shtml"
      },
      {
        "url": "https://www.alldatasheet.com/view.jsp?Searchword=74LS08"
      },
      {
        "url": "https://www.datasheetarchive.com/74LS08-datasheet.html"
      }
    ],
    "replacements": [
      {
        "part": "74HCT08",
        "kind": "drop-in",
        "note": "CMOS, TTL-compatible inputs"
      },
      {
        "part": "74HC08",
        "kind": "modern",
        "note": "CMOS thresholds"
      },
      {
        "part": "7408",
        "kind": "functional",
        "note": "standard-TTL original"
      }
    ],
    "similarParts": "Similar: 74LS11 (3‑input AND), 74LS21 (dual 4‑input AND), 74HC08/74HCT08",
    "commonality": "Y",
    "availability": "Digi‑Key, Mouser; kits",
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
        "source": "hand-authored TTL reference (verify against datasheet)"
      },
      "functionTable": {
        "status": "unconfirmed",
        "confidence": "high",
        "source": "hand-authored from standard TTL function tables"
      },
      "replacements": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "hand-authored replacement guidance"
      }
    },
    "pinout": [
      "1A",
      "1B",
      "1Y",
      "2A",
      "2B",
      "2Y",
      "GND",
      "3Y",
      "3A",
      "3B",
      "4Y",
      "4A",
      "4B",
      "VCC"
    ],
    "specs": [
      {
        "label": "Supply voltage",
        "value": "5V"
      },
      {
        "label": "Era",
        "value": "1970s-present"
      },
      {
        "label": "Packages",
        "value": "DIP-14"
      }
    ],
    "simulatorDeviceId": "74LS08",
    "howItWorks": "Four independent 2-input AND gates. Each output is high only when both inputs are high - NAND followed by an internal inverter, which is why the '08 is a shade slower than the '00.\n\nTypical duty is enable gating: qualifying a clock or write strobe with a select signal without inverting it. In minimised logic ANDs are rarer than NANDs, but where signal polarity must be preserved the '08 keeps designs readable.",
    "functionTable": {
      "inputHeaders": [
        "A",
        "B"
      ],
      "outputHeaders": [
        "Y"
      ],
      "rows": [
        {
          "inputs": [
            "H",
            "H"
          ],
          "outputs": [
            "H"
          ]
        },
        {
          "inputs": [
            "L",
            "X"
          ],
          "outputs": [
            "L"
          ]
        },
        {
          "inputs": [
            "X",
            "L"
          ],
          "outputs": [
            "L"
          ]
        }
      ],
      "note": "Per gate. Y = A·B"
    }
  },
  {
    "slug": "74ls09",
    "id": "74LS09",
    "kind": "part",
    "category": "logic",
    "subcategory": "Logic gate",
    "technology": "TTL (Low-power Schottky)",
    "description": "Quad 2-Input AND Gates with Open Collector Outputs",
    "partNumbers": [
      {
        "part": "74LS09",
        "manufacturer": "Generic"
      },
      {
        "part": "SN74LS09",
        "manufacturer": "Texas Instruments"
      },
      {
        "part": "DM74LS09",
        "manufacturer": "Fairchild"
      },
      {
        "part": "DM74LS09",
        "manufacturer": "National Semiconductor"
      },
      {
        "part": "F74LS09",
        "manufacturer": "Fairchild"
      },
      {
        "part": "MC74LS09",
        "manufacturer": "Motorola"
      },
      {
        "part": "MC74LS09",
        "manufacturer": "ON Semiconductor"
      },
      {
        "part": "N74LS09",
        "manufacturer": "Signetics"
      },
      {
        "part": "N74LS09",
        "manufacturer": "Philips"
      },
      {
        "part": "S74LS09",
        "manufacturer": "Signetics"
      },
      {
        "part": "AM74LS09",
        "manufacturer": "AMD"
      },
      {
        "part": "TC74LS09",
        "manufacturer": "Toshiba"
      },
      {
        "part": "HD74LS09",
        "manufacturer": "Hitachi"
      },
      {
        "part": "HD74LS09",
        "manufacturer": "Renesas"
      },
      {
        "part": "UPD74LS09",
        "manufacturer": "NEC"
      },
      {
        "part": "MB74LS09",
        "manufacturer": "Fujitsu"
      },
      {
        "part": "M74LS09",
        "manufacturer": "SGS-Thomson"
      },
      {
        "part": "M74LS09",
        "manufacturer": "STMicroelectronics"
      },
      {
        "part": "RM74LS09",
        "manufacturer": "Raytheon"
      },
      {
        "part": "CD74LS09",
        "manufacturer": "RCA"
      },
      {
        "part": "CD74LS09",
        "manufacturer": "Harris"
      }
    ],
    "era": "1970s-present",
    "pinCount": 14,
    "packages": [
      "DIP-14"
    ],
    "datasheets": [
      {
        "url": "https://www.ti.com/lit/ds/symlink/sn74ls09.pdf"
      },
      {
        "url": "https://www.futurlec.com/74LS/74LS09.shtml"
      },
      {
        "url": "https://www.alldatasheet.com/view.jsp?Searchword=74LS09"
      },
      {
        "url": "https://www.datasheetarchive.com/74LS09-datasheet.html"
      }
    ],
    "replacements": [
      {
        "part": "74LS08",
        "kind": "functional",
        "note": "totem-pole version"
      },
      {
        "part": "74HCT09",
        "kind": "drop-in",
        "note": "open-drain CMOS, TTL-compatible inputs"
      }
    ],
    "commonality": "N",
    "availability": "Check distributors",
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
        "source": "hand-authored TTL reference (verify against datasheet)"
      },
      "functionTable": {
        "status": "unconfirmed",
        "confidence": "high",
        "source": "hand-authored from standard TTL function tables"
      },
      "replacements": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "hand-authored replacement guidance"
      }
    },
    "pinout": [
      "1A",
      "1B",
      "1Y",
      "2A",
      "2B",
      "2Y",
      "GND",
      "3Y",
      "3A",
      "3B",
      "4Y",
      "4A",
      "4B",
      "VCC"
    ],
    "specs": [
      {
        "label": "Supply voltage",
        "value": "5V"
      },
      {
        "label": "Era",
        "value": "1970s-present"
      },
      {
        "label": "Packages",
        "value": "DIP-14"
      }
    ],
    "simulatorDeviceId": "74LS09",
    "howItWorks": "Quad 2-input AND with open-collector outputs. Same truth table as the '08, but the output can only pull low; a pull-up resistor supplies the high level.\n\nThe outputs are open-collector: the gate can only pull its output low, so a pull-up resistor to VCC (typically 1–10 kΩ) is required for a valid high level. Several open-collector outputs may be tied together to form a wired-AND, and the pull-up may go to a voltage other than 5 V for level translation within the output's rating.",
    "functionTable": {
      "inputHeaders": [
        "A",
        "B"
      ],
      "outputHeaders": [
        "Y"
      ],
      "rows": [
        {
          "inputs": [
            "H",
            "H"
          ],
          "outputs": [
            "H"
          ]
        },
        {
          "inputs": [
            "L",
            "X"
          ],
          "outputs": [
            "L"
          ]
        },
        {
          "inputs": [
            "X",
            "L"
          ],
          "outputs": [
            "L"
          ]
        }
      ],
      "note": "Per gate. Y = A·B"
    }
  },
  {
    "slug": "74ls10",
    "id": "74LS10",
    "kind": "part",
    "category": "logic",
    "subcategory": "Logic gate",
    "technology": "TTL (Low-power Schottky)",
    "description": "Triple 3‑input NAND gate",
    "partNumbers": [
      {
        "part": "74LS10",
        "manufacturer": "Generic"
      },
      {
        "part": "SN74LS10",
        "manufacturer": "Texas Instruments"
      },
      {
        "part": "DM74LS10",
        "manufacturer": "Fairchild"
      },
      {
        "part": "DM74LS10",
        "manufacturer": "National Semiconductor"
      },
      {
        "part": "F74LS10",
        "manufacturer": "Fairchild"
      },
      {
        "part": "MC74LS10",
        "manufacturer": "Motorola"
      },
      {
        "part": "MC74LS10",
        "manufacturer": "ON Semiconductor"
      },
      {
        "part": "N74LS10",
        "manufacturer": "Signetics"
      },
      {
        "part": "N74LS10",
        "manufacturer": "Philips"
      },
      {
        "part": "S74LS10",
        "manufacturer": "Signetics"
      },
      {
        "part": "AM74LS10",
        "manufacturer": "AMD"
      },
      {
        "part": "TC74LS10",
        "manufacturer": "Toshiba"
      },
      {
        "part": "HD74LS10",
        "manufacturer": "Hitachi"
      },
      {
        "part": "HD74LS10",
        "manufacturer": "Renesas"
      },
      {
        "part": "UPD74LS10",
        "manufacturer": "NEC"
      },
      {
        "part": "MB74LS10",
        "manufacturer": "Fujitsu"
      },
      {
        "part": "M74LS10",
        "manufacturer": "SGS-Thomson"
      },
      {
        "part": "M74LS10",
        "manufacturer": "STMicroelectronics"
      },
      {
        "part": "RM74LS10",
        "manufacturer": "Raytheon"
      },
      {
        "part": "CD74LS10",
        "manufacturer": "RCA"
      },
      {
        "part": "CD74LS10",
        "manufacturer": "Harris"
      }
    ],
    "era": "1970s-present",
    "pinCount": 14,
    "packages": [
      "DIP-14"
    ],
    "datasheets": [
      {
        "url": "https://www.ti.com/lit/ds/symlink/sn74ls10.pdf"
      },
      {
        "url": "https://www.futurlec.com/74LS/74LS10.shtml"
      },
      {
        "url": "https://www.alldatasheet.com/view.jsp?Searchword=74LS10"
      },
      {
        "url": "https://www.datasheetarchive.com/74LS10-datasheet.html"
      }
    ],
    "replacements": [
      {
        "part": "74HCT10",
        "kind": "drop-in",
        "note": "CMOS, TTL-compatible inputs"
      },
      {
        "part": "74LS20",
        "kind": "functional",
        "note": "dual 4-input NAND when wider terms are needed"
      },
      {
        "part": "7410",
        "kind": "functional",
        "note": "standard-TTL original"
      }
    ],
    "similarParts": "Similar: 74LS00 (quad 2‑input NAND), 74LS20 (dual 4‑input NAND)",
    "commonality": "M",
    "availability": "Digi‑Key/Mouser; kits",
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
        "source": "hand-authored TTL reference (verify against datasheet)"
      },
      "functionTable": {
        "status": "unconfirmed",
        "confidence": "high",
        "source": "hand-authored from standard TTL function tables"
      },
      "replacements": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "hand-authored replacement guidance"
      }
    },
    "pinout": [
      "1A",
      "1B",
      "2A",
      "2B",
      "2C",
      "2Y",
      "GND",
      "3Y",
      "3A",
      "3B",
      "3C",
      "1Y",
      "1C",
      "VCC"
    ],
    "specs": [
      {
        "label": "Supply voltage",
        "value": "5V"
      },
      {
        "label": "Era",
        "value": "1970s-present"
      },
      {
        "label": "Packages",
        "value": "DIP-14"
      }
    ],
    "simulatorDeviceId": "74LS10",
    "howItWorks": "Three independent 3-input NAND gates. Output low only when all three inputs are high; any low input forces it high.\n\nThe 3-input NAND is the natural fit for address decoding and qualifying a signal with two enables at once. Unused inputs tie high to preserve the AND term.",
    "functionTable": {
      "inputHeaders": [
        "A1…A3"
      ],
      "outputHeaders": [
        "Y"
      ],
      "rows": [
        {
          "inputs": [
            "all H"
          ],
          "outputs": [
            "L"
          ]
        },
        {
          "inputs": [
            "any L"
          ],
          "outputs": [
            "H"
          ]
        }
      ],
      "note": "Y = /(A1·…·A3)"
    }
  },
  {
    "slug": "74ls11",
    "id": "74LS11",
    "kind": "part",
    "category": "logic",
    "subcategory": "Logic gate",
    "technology": "TTL (Low-power Schottky)",
    "description": "Triple 3‑input AND gate",
    "partNumbers": [
      {
        "part": "74LS11",
        "manufacturer": "Generic"
      },
      {
        "part": "SN74LS11",
        "manufacturer": "Texas Instruments"
      },
      {
        "part": "DM74LS11",
        "manufacturer": "Fairchild"
      },
      {
        "part": "DM74LS11",
        "manufacturer": "National Semiconductor"
      },
      {
        "part": "F74LS11",
        "manufacturer": "Fairchild"
      },
      {
        "part": "MC74LS11",
        "manufacturer": "Motorola"
      },
      {
        "part": "MC74LS11",
        "manufacturer": "ON Semiconductor"
      },
      {
        "part": "N74LS11",
        "manufacturer": "Signetics"
      },
      {
        "part": "N74LS11",
        "manufacturer": "Philips"
      },
      {
        "part": "S74LS11",
        "manufacturer": "Signetics"
      },
      {
        "part": "AM74LS11",
        "manufacturer": "AMD"
      },
      {
        "part": "TC74LS11",
        "manufacturer": "Toshiba"
      },
      {
        "part": "HD74LS11",
        "manufacturer": "Hitachi"
      },
      {
        "part": "HD74LS11",
        "manufacturer": "Renesas"
      },
      {
        "part": "UPD74LS11",
        "manufacturer": "NEC"
      },
      {
        "part": "MB74LS11",
        "manufacturer": "Fujitsu"
      },
      {
        "part": "M74LS11",
        "manufacturer": "SGS-Thomson"
      },
      {
        "part": "M74LS11",
        "manufacturer": "STMicroelectronics"
      },
      {
        "part": "RM74LS11",
        "manufacturer": "Raytheon"
      },
      {
        "part": "CD74LS11",
        "manufacturer": "RCA"
      },
      {
        "part": "CD74LS11",
        "manufacturer": "Harris"
      }
    ],
    "era": "1970s-present",
    "pinCount": 14,
    "packages": [
      "DIP-14"
    ],
    "datasheets": [
      {
        "url": "https://www.ti.com/lit/ds/symlink/sn74ls11.pdf"
      },
      {
        "url": "https://www.futurlec.com/74LS/74LS11.shtml"
      },
      {
        "url": "https://www.alldatasheet.com/view.jsp?Searchword=74LS11"
      },
      {
        "url": "https://www.datasheetarchive.com/74LS11-datasheet.html"
      }
    ],
    "replacements": [
      {
        "part": "74HCT11",
        "kind": "drop-in",
        "note": "CMOS, TTL-compatible inputs"
      },
      {
        "part": "74LS10",
        "kind": "functional",
        "note": "inverting version; follow with an inverter if needed"
      }
    ],
    "similarParts": "Similar: 74LS08 (2‑input AND), 74LS21 (dual 4‑input AND)",
    "commonality": "M",
    "availability": "Digi‑Key/Mouser; kits",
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
        "source": "hand-authored TTL reference (verify against datasheet)"
      },
      "functionTable": {
        "status": "unconfirmed",
        "confidence": "high",
        "source": "hand-authored from standard TTL function tables"
      },
      "replacements": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "hand-authored replacement guidance"
      }
    },
    "pinout": [
      "1A",
      "1B",
      "2A",
      "2B",
      "2C",
      "2Y",
      "GND",
      "3Y",
      "3A",
      "3B",
      "3C",
      "1Y",
      "1C",
      "VCC"
    ],
    "specs": [
      {
        "label": "Supply voltage",
        "value": "5V"
      },
      {
        "label": "Era",
        "value": "1970s-present"
      },
      {
        "label": "Packages",
        "value": "DIP-14"
      }
    ],
    "simulatorDeviceId": "74LS11",
    "howItWorks": "Three independent 3-input AND gates - the non-inverting counterpart of the '10. Output high only when all three inputs are high.\n\nUseful where a wide enable must keep its polarity, such as combining three active-high conditions into one strobe.",
    "functionTable": {
      "inputHeaders": [
        "A1…A3"
      ],
      "outputHeaders": [
        "Y"
      ],
      "rows": [
        {
          "inputs": [
            "all H"
          ],
          "outputs": [
            "H"
          ]
        },
        {
          "inputs": [
            "any L"
          ],
          "outputs": [
            "L"
          ]
        }
      ],
      "note": "Y = A1·…·A3"
    }
  },
  {
    "slug": "74ls12",
    "id": "74LS12",
    "kind": "part",
    "category": "logic",
    "subcategory": "Logic gate",
    "technology": "TTL (Low-power Schottky)",
    "description": "Triple 3‑input NAND with open‑collector outputs",
    "partNumbers": [
      {
        "part": "74LS12",
        "manufacturer": "Generic"
      },
      {
        "part": "SN74LS12",
        "manufacturer": "Texas Instruments"
      },
      {
        "part": "DM74LS12",
        "manufacturer": "Fairchild"
      },
      {
        "part": "DM74LS12",
        "manufacturer": "National Semiconductor"
      },
      {
        "part": "F74LS12",
        "manufacturer": "Fairchild"
      },
      {
        "part": "MC74LS12",
        "manufacturer": "Motorola"
      },
      {
        "part": "MC74LS12",
        "manufacturer": "ON Semiconductor"
      },
      {
        "part": "N74LS12",
        "manufacturer": "Signetics"
      },
      {
        "part": "N74LS12",
        "manufacturer": "Philips"
      },
      {
        "part": "S74LS12",
        "manufacturer": "Signetics"
      },
      {
        "part": "AM74LS12",
        "manufacturer": "AMD"
      },
      {
        "part": "TC74LS12",
        "manufacturer": "Toshiba"
      },
      {
        "part": "HD74LS12",
        "manufacturer": "Hitachi"
      },
      {
        "part": "HD74LS12",
        "manufacturer": "Renesas"
      },
      {
        "part": "UPD74LS12",
        "manufacturer": "NEC"
      },
      {
        "part": "MB74LS12",
        "manufacturer": "Fujitsu"
      },
      {
        "part": "M74LS12",
        "manufacturer": "SGS-Thomson"
      },
      {
        "part": "M74LS12",
        "manufacturer": "STMicroelectronics"
      },
      {
        "part": "RM74LS12",
        "manufacturer": "Raytheon"
      },
      {
        "part": "CD74LS12",
        "manufacturer": "RCA"
      },
      {
        "part": "CD74LS12",
        "manufacturer": "Harris"
      }
    ],
    "era": "1970s-present",
    "pinCount": 14,
    "packages": [
      "DIP-14"
    ],
    "datasheets": [
      {
        "url": "https://www.alldatasheet.com/view.jsp?Searchword=74LS12"
      },
      {
        "url": "https://www.datasheetarchive.com/74LS12-datasheet.html"
      }
    ],
    "replacements": [
      {
        "part": "74LS10",
        "kind": "functional",
        "note": "totem-pole version"
      },
      {
        "part": "74HCT12",
        "kind": "drop-in",
        "note": "open-drain CMOS where available"
      }
    ],
    "similarParts": "Similar: 74LS10 (totem‑pole), OC outputs allow wired‑OR/pull‑ups",
    "commonality": "N",
    "availability": "Surplus/eBay; occasionally stocked",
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
        "source": "hand-authored TTL reference (verify against datasheet)"
      },
      "functionTable": {
        "status": "unconfirmed",
        "confidence": "high",
        "source": "hand-authored from standard TTL function tables"
      },
      "replacements": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "hand-authored replacement guidance"
      }
    },
    "pinout": [
      "1A",
      "1B",
      "NC",
      "2A",
      "2B",
      "2Y",
      "GND",
      "3Y",
      "3A",
      "3B",
      "3C",
      "1Y",
      "1C",
      "VCC"
    ],
    "specs": [
      {
        "label": "Supply voltage",
        "value": "5V"
      },
      {
        "label": "Era",
        "value": "1970s-present"
      },
      {
        "label": "Packages",
        "value": "DIP-14"
      }
    ],
    "simulatorDeviceId": "74LS12",
    "howItWorks": "Triple 3-input NAND with open-collector outputs - the '10 with the pull-up stage omitted.\n\nThe outputs are open-collector: the gate can only pull its output low, so a pull-up resistor to VCC (typically 1–10 kΩ) is required for a valid high level. Several open-collector outputs may be tied together to form a wired-AND, and the pull-up may go to a voltage other than 5 V for level translation within the output's rating.",
    "functionTable": {
      "inputHeaders": [
        "A1…A3"
      ],
      "outputHeaders": [
        "Y"
      ],
      "rows": [
        {
          "inputs": [
            "all H"
          ],
          "outputs": [
            "L"
          ]
        },
        {
          "inputs": [
            "any L"
          ],
          "outputs": [
            "H"
          ]
        }
      ],
      "note": "Y = /(A1·…·A3)"
    }
  },
  {
    "slug": "74ls13",
    "id": "74LS13",
    "kind": "part",
    "category": "logic",
    "subcategory": "Logic gate",
    "technology": "TTL (Low-power Schottky)",
    "description": "Dual 4‑input NAND with Schmitt‑trigger inputs",
    "partNumbers": [
      {
        "part": "74LS13",
        "manufacturer": "Generic"
      },
      {
        "part": "SN74LS13",
        "manufacturer": "Texas Instruments"
      },
      {
        "part": "DM74LS13",
        "manufacturer": "Fairchild"
      },
      {
        "part": "DM74LS13",
        "manufacturer": "National Semiconductor"
      },
      {
        "part": "F74LS13",
        "manufacturer": "Fairchild"
      },
      {
        "part": "MC74LS13",
        "manufacturer": "Motorola"
      },
      {
        "part": "MC74LS13",
        "manufacturer": "ON Semiconductor"
      },
      {
        "part": "N74LS13",
        "manufacturer": "Signetics"
      },
      {
        "part": "N74LS13",
        "manufacturer": "Philips"
      },
      {
        "part": "S74LS13",
        "manufacturer": "Signetics"
      },
      {
        "part": "AM74LS13",
        "manufacturer": "AMD"
      },
      {
        "part": "TC74LS13",
        "manufacturer": "Toshiba"
      },
      {
        "part": "HD74LS13",
        "manufacturer": "Hitachi"
      },
      {
        "part": "HD74LS13",
        "manufacturer": "Renesas"
      },
      {
        "part": "UPD74LS13",
        "manufacturer": "NEC"
      },
      {
        "part": "MB74LS13",
        "manufacturer": "Fujitsu"
      },
      {
        "part": "M74LS13",
        "manufacturer": "SGS-Thomson"
      },
      {
        "part": "M74LS13",
        "manufacturer": "STMicroelectronics"
      },
      {
        "part": "RM74LS13",
        "manufacturer": "Raytheon"
      },
      {
        "part": "CD74LS13",
        "manufacturer": "RCA"
      },
      {
        "part": "CD74LS13",
        "manufacturer": "Harris"
      }
    ],
    "era": "1970s-present",
    "pinCount": 14,
    "packages": [
      "DIP-14"
    ],
    "datasheets": [
      {
        "url": "https://www.alldatasheet.com/view.jsp?Searchword=74LS13"
      },
      {
        "url": "https://www.datasheetarchive.com/74LS13-datasheet.html"
      }
    ],
    "replacements": [
      {
        "part": "74LS132",
        "kind": "functional",
        "note": "quad 2-input Schmitt NAND - same conditioning, narrower gates"
      },
      {
        "part": "74HCT13",
        "kind": "drop-in",
        "note": "CMOS Schmitt version where available"
      }
    ],
    "similarParts": "Similar: 74LS20 (no Schmitt), 74LS132 (Schmitt NAND 2‑input)",
    "commonality": "N",
    "availability": "Surplus/eBay",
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
        "source": "hand-authored TTL reference (verify against datasheet)"
      },
      "functionTable": {
        "status": "unconfirmed",
        "confidence": "high",
        "source": "hand-authored from standard TTL function tables"
      },
      "replacements": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "hand-authored replacement guidance"
      }
    },
    "pinout": [
      "1A",
      "1B",
      "NC",
      "1C",
      "1D",
      "1Y",
      "GND",
      "2Y",
      "2A",
      "2B",
      "NC",
      "2C",
      "2D",
      "VCC"
    ],
    "specs": [
      {
        "label": "Supply voltage",
        "value": "5V"
      },
      {
        "label": "Era",
        "value": "1970s-present"
      },
      {
        "label": "Packages",
        "value": "DIP-14"
      }
    ],
    "simulatorDeviceId": "74LS13",
    "howItWorks": "Dual 4-input NAND whose inputs are Schmitt triggers: the switching threshold is higher on rising signals than on falling ones (about 800 mV of hysteresis), so slowly changing or noisy inputs produce one clean output edge instead of chatter.\n\nUse it to square up signals from RC timing networks, long cables or mechanical contacts before they reach edge-sensitive logic. Logic function is a standard 4-input NAND.",
    "functionTable": {
      "inputHeaders": [
        "A1…A4"
      ],
      "outputHeaders": [
        "Y"
      ],
      "rows": [
        {
          "inputs": [
            "all H"
          ],
          "outputs": [
            "L"
          ]
        },
        {
          "inputs": [
            "any L"
          ],
          "outputs": [
            "H"
          ]
        }
      ],
      "note": "Y = /(A1·…·A4)"
    }
  },
  {
    "slug": "74ls14",
    "id": "74LS14",
    "kind": "part",
    "category": "logic",
    "subcategory": "Schmitt trigger",
    "technology": "TTL (Low-power Schottky)",
    "description": "Hex Schmitt‑trigger inverter (cleans up slow/noisy edges)",
    "partNumbers": [
      {
        "part": "74LS14",
        "manufacturer": "Generic"
      },
      {
        "part": "SN74LS14",
        "manufacturer": "Texas Instruments"
      },
      {
        "part": "DM74LS14",
        "manufacturer": "Fairchild"
      },
      {
        "part": "DM74LS14",
        "manufacturer": "National Semiconductor"
      },
      {
        "part": "F74LS14",
        "manufacturer": "Fairchild"
      },
      {
        "part": "MC74LS14",
        "manufacturer": "Motorola"
      },
      {
        "part": "MC74LS14",
        "manufacturer": "ON Semiconductor"
      },
      {
        "part": "N74LS14",
        "manufacturer": "Signetics"
      },
      {
        "part": "N74LS14",
        "manufacturer": "Philips"
      },
      {
        "part": "S74LS14",
        "manufacturer": "Signetics"
      },
      {
        "part": "AM74LS14",
        "manufacturer": "AMD"
      },
      {
        "part": "TC74LS14",
        "manufacturer": "Toshiba"
      },
      {
        "part": "HD74LS14",
        "manufacturer": "Hitachi"
      },
      {
        "part": "HD74LS14",
        "manufacturer": "Renesas"
      },
      {
        "part": "UPD74LS14",
        "manufacturer": "NEC"
      },
      {
        "part": "MB74LS14",
        "manufacturer": "Fujitsu"
      },
      {
        "part": "M74LS14",
        "manufacturer": "SGS-Thomson"
      },
      {
        "part": "M74LS14",
        "manufacturer": "STMicroelectronics"
      },
      {
        "part": "RM74LS14",
        "manufacturer": "Raytheon"
      },
      {
        "part": "CD74LS14",
        "manufacturer": "RCA"
      },
      {
        "part": "CD74LS14",
        "manufacturer": "Harris"
      }
    ],
    "era": "1970s-present",
    "pinCount": 14,
    "packages": [
      "DIP-14"
    ],
    "datasheets": [
      {
        "url": "https://www.ti.com/lit/ds/symlink/sn74ls14.pdf"
      },
      {
        "url": "https://www.futurlec.com/74LS/74LS14.shtml"
      },
      {
        "url": "https://www.alldatasheet.com/view.jsp?Searchword=74LS14"
      },
      {
        "url": "https://www.datasheetarchive.com/74LS14-datasheet.html"
      }
    ],
    "replacements": [
      {
        "part": "74HCT14",
        "kind": "drop-in",
        "note": "CMOS Schmitt inverter, TTL-compatible inputs"
      },
      {
        "part": "74HC14",
        "kind": "modern",
        "note": "CMOS thresholds; the standard modern choice"
      },
      {
        "part": "74LS04",
        "kind": "functional",
        "note": "plain inverter where edges are already fast and clean"
      }
    ],
    "similarParts": "Similar: 74LS04 (plain inverter), 74HC14/74HCT14 CMOS Schmitt",
    "commonality": "Y",
    "availability": "Digi‑Key/Mouser; very common for debouncing/oscillators",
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
        "source": "hand-authored TTL reference (verify against datasheet)"
      },
      "functionTable": {
        "status": "unconfirmed",
        "confidence": "high",
        "source": "hand-authored from standard TTL function tables"
      },
      "replacements": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "hand-authored replacement guidance"
      }
    },
    "pinout": [
      "1A",
      "1Y",
      "2A",
      "2Y",
      "3A",
      "3Y",
      "GND",
      "4Y",
      "4A",
      "5Y",
      "5A",
      "6Y",
      "6A",
      "VCC"
    ],
    "specs": [
      {
        "label": "Supply voltage",
        "value": "5V"
      },
      {
        "label": "Era",
        "value": "1970s-present"
      },
      {
        "label": "Packages",
        "value": "DIP-14"
      }
    ],
    "simulatorDeviceId": "74LS14",
    "howItWorks": "Six inverters with Schmitt-trigger inputs. Each input has about 0.8 V of hysteresis: it must rise above roughly 1.6 V to switch low, and fall below roughly 0.8 V to switch back high, so one slow or noisy edge yields exactly one output transition.\n\nThe universal signal-conditioning part: debouncing switches, squaring RC ramps, receiving long-line signals, and building relaxation oscillators (one inverter, one resistor, one capacitor). Wherever an edge is slower than a few hundred nanoseconds, a '14 belongs between it and any clocked logic.",
    "functionTable": {
      "inputHeaders": [
        "A"
      ],
      "outputHeaders": [
        "Y"
      ],
      "rows": [
        {
          "inputs": [
            "L"
          ],
          "outputs": [
            "H"
          ]
        },
        {
          "inputs": [
            "H"
          ],
          "outputs": [
            "L"
          ]
        }
      ],
      "note": "Per inverter. Y = /A"
    }
  },
  {
    "slug": "74ls15",
    "id": "74LS15",
    "kind": "part",
    "category": "logic",
    "subcategory": "Logic gate",
    "technology": "TTL (Low-power Schottky)",
    "description": "Triple 3‑input AND with open‑collector outputs",
    "partNumbers": [
      {
        "part": "74LS15",
        "manufacturer": "Generic"
      },
      {
        "part": "SN74LS15",
        "manufacturer": "Texas Instruments"
      },
      {
        "part": "DM74LS15",
        "manufacturer": "Fairchild"
      },
      {
        "part": "DM74LS15",
        "manufacturer": "National Semiconductor"
      },
      {
        "part": "F74LS15",
        "manufacturer": "Fairchild"
      },
      {
        "part": "MC74LS15",
        "manufacturer": "Motorola"
      },
      {
        "part": "MC74LS15",
        "manufacturer": "ON Semiconductor"
      },
      {
        "part": "N74LS15",
        "manufacturer": "Signetics"
      },
      {
        "part": "N74LS15",
        "manufacturer": "Philips"
      },
      {
        "part": "S74LS15",
        "manufacturer": "Signetics"
      },
      {
        "part": "AM74LS15",
        "manufacturer": "AMD"
      },
      {
        "part": "TC74LS15",
        "manufacturer": "Toshiba"
      },
      {
        "part": "HD74LS15",
        "manufacturer": "Hitachi"
      },
      {
        "part": "HD74LS15",
        "manufacturer": "Renesas"
      },
      {
        "part": "UPD74LS15",
        "manufacturer": "NEC"
      },
      {
        "part": "MB74LS15",
        "manufacturer": "Fujitsu"
      },
      {
        "part": "M74LS15",
        "manufacturer": "SGS-Thomson"
      },
      {
        "part": "M74LS15",
        "manufacturer": "STMicroelectronics"
      },
      {
        "part": "RM74LS15",
        "manufacturer": "Raytheon"
      },
      {
        "part": "CD74LS15",
        "manufacturer": "RCA"
      },
      {
        "part": "CD74LS15",
        "manufacturer": "Harris"
      }
    ],
    "era": "1970s-present",
    "pinCount": 14,
    "packages": [
      "DIP-14"
    ],
    "datasheets": [
      {
        "url": "https://www.alldatasheet.com/view.jsp?Searchword=74LS15"
      },
      {
        "url": "https://www.datasheetarchive.com/74LS15-datasheet.html"
      }
    ],
    "replacements": [
      {
        "part": "74LS11",
        "kind": "functional",
        "note": "totem-pole version"
      }
    ],
    "similarParts": "Similar: 74LS11 (totem‑pole), OC useful for wired‑AND with pull‑ups",
    "commonality": "N",
    "availability": "Surplus/eBay",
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
        "source": "hand-authored TTL reference (verify against datasheet)"
      },
      "functionTable": {
        "status": "unconfirmed",
        "confidence": "high",
        "source": "hand-authored from standard TTL function tables"
      },
      "replacements": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "hand-authored replacement guidance"
      }
    },
    "pinout": [
      "1A",
      "1B",
      "NC",
      "2A",
      "2B",
      "2Y",
      "GND",
      "3Y",
      "3A",
      "3B",
      "3C",
      "1Y",
      "1C",
      "VCC"
    ],
    "specs": [
      {
        "label": "Supply voltage",
        "value": "5V"
      },
      {
        "label": "Era",
        "value": "1970s-present"
      },
      {
        "label": "Packages",
        "value": "DIP-14"
      }
    ],
    "simulatorDeviceId": "74LS15",
    "howItWorks": "Triple 3-input AND with open-collector outputs - the '11's logic minus the internal pull-up.\n\nThe outputs are open-collector: the gate can only pull its output low, so a pull-up resistor to VCC (typically 1–10 kΩ) is required for a valid high level. Several open-collector outputs may be tied together to form a wired-AND, and the pull-up may go to a voltage other than 5 V for level translation within the output's rating.",
    "functionTable": {
      "inputHeaders": [
        "A1…A3"
      ],
      "outputHeaders": [
        "Y"
      ],
      "rows": [
        {
          "inputs": [
            "all H"
          ],
          "outputs": [
            "H"
          ]
        },
        {
          "inputs": [
            "any L"
          ],
          "outputs": [
            "L"
          ]
        }
      ],
      "note": "Y = A1·…·A3"
    }
  },
  {
    "slug": "74ls17",
    "id": "74LS17",
    "kind": "part",
    "category": "logic",
    "subcategory": "Buffer",
    "technology": "TTL (Low-power Schottky)",
    "description": "Hex buffer (non‑inverting) with open‑collector outputs",
    "partNumbers": [
      {
        "part": "74LS17",
        "manufacturer": "Generic"
      },
      {
        "part": "SN74LS17",
        "manufacturer": "Texas Instruments"
      },
      {
        "part": "DM74LS17",
        "manufacturer": "Fairchild"
      },
      {
        "part": "DM74LS17",
        "manufacturer": "National Semiconductor"
      },
      {
        "part": "F74LS17",
        "manufacturer": "Fairchild"
      },
      {
        "part": "MC74LS17",
        "manufacturer": "Motorola"
      },
      {
        "part": "MC74LS17",
        "manufacturer": "ON Semiconductor"
      },
      {
        "part": "N74LS17",
        "manufacturer": "Signetics"
      },
      {
        "part": "N74LS17",
        "manufacturer": "Philips"
      },
      {
        "part": "S74LS17",
        "manufacturer": "Signetics"
      },
      {
        "part": "AM74LS17",
        "manufacturer": "AMD"
      },
      {
        "part": "TC74LS17",
        "manufacturer": "Toshiba"
      },
      {
        "part": "HD74LS17",
        "manufacturer": "Hitachi"
      },
      {
        "part": "HD74LS17",
        "manufacturer": "Renesas"
      },
      {
        "part": "UPD74LS17",
        "manufacturer": "NEC"
      },
      {
        "part": "MB74LS17",
        "manufacturer": "Fujitsu"
      },
      {
        "part": "M74LS17",
        "manufacturer": "SGS-Thomson"
      },
      {
        "part": "M74LS17",
        "manufacturer": "STMicroelectronics"
      },
      {
        "part": "RM74LS17",
        "manufacturer": "Raytheon"
      },
      {
        "part": "CD74LS17",
        "manufacturer": "RCA"
      },
      {
        "part": "CD74LS17",
        "manufacturer": "Harris"
      }
    ],
    "era": "1970s-present",
    "pinCount": 14,
    "packages": [
      "DIP-14"
    ],
    "datasheets": [
      {
        "url": "https://www.alldatasheet.com/view.jsp?Searchword=74LS17"
      },
      {
        "url": "https://www.datasheetarchive.com/74LS17-datasheet.html"
      }
    ],
    "replacements": [
      {
        "part": "74LS07",
        "kind": "drop-in",
        "note": "same function with 30 V output rating - the more common part"
      },
      {
        "part": "7417",
        "kind": "functional",
        "note": "standard-TTL original"
      }
    ],
    "similarParts": "Similar: 74LS07 (OC buffer), 74LS125 (tri‑state)",
    "commonality": "N",
    "availability": "Surplus/eBay",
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
        "source": "hand-authored TTL reference (verify against datasheet)"
      },
      "functionTable": {
        "status": "unconfirmed",
        "confidence": "high",
        "source": "hand-authored from standard TTL function tables"
      },
      "replacements": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "hand-authored replacement guidance"
      }
    },
    "pinout": [
      "1A",
      "1Y",
      "2A",
      "2Y",
      "3A",
      "3Y",
      "GND",
      "4Y",
      "4A",
      "5Y",
      "5A",
      "6Y",
      "6A",
      "VCC"
    ],
    "specs": [
      {
        "label": "Supply voltage",
        "value": "5V"
      },
      {
        "label": "Era",
        "value": "1970s-present"
      },
      {
        "label": "Packages",
        "value": "DIP-14"
      }
    ],
    "simulatorDeviceId": "74LS17",
    "howItWorks": "Hex non-inverting buffer with open-collector outputs at standard TTL ratings (5.5 V) - the low-voltage sibling of the 74LS07.\n\nWith a pull-up each output follows its input; without one it can only pull low. Used for wired-AND buses and modest LED/indicator drive where the '07's 30 V rating is unnecessary.",
    "functionTable": {
      "inputHeaders": [
        "A"
      ],
      "outputHeaders": [
        "Y"
      ],
      "rows": [
        {
          "inputs": [
            "L"
          ],
          "outputs": [
            "L"
          ]
        },
        {
          "inputs": [
            "H"
          ],
          "outputs": [
            "H"
          ]
        }
      ],
      "note": "Per buffer. Y = A"
    }
  },
  {
    "slug": "74ls20",
    "id": "74LS20",
    "kind": "part",
    "category": "logic",
    "subcategory": "Logic gate",
    "technology": "TTL (Low-power Schottky)",
    "description": "Dual 4‑input NAND gate",
    "partNumbers": [
      {
        "part": "74LS20",
        "manufacturer": "Generic"
      },
      {
        "part": "SN74LS20",
        "manufacturer": "Texas Instruments"
      },
      {
        "part": "DM74LS20",
        "manufacturer": "Fairchild"
      },
      {
        "part": "DM74LS20",
        "manufacturer": "National Semiconductor"
      },
      {
        "part": "F74LS20",
        "manufacturer": "Fairchild"
      },
      {
        "part": "MC74LS20",
        "manufacturer": "Motorola"
      },
      {
        "part": "MC74LS20",
        "manufacturer": "ON Semiconductor"
      },
      {
        "part": "N74LS20",
        "manufacturer": "Signetics"
      },
      {
        "part": "N74LS20",
        "manufacturer": "Philips"
      },
      {
        "part": "S74LS20",
        "manufacturer": "Signetics"
      },
      {
        "part": "AM74LS20",
        "manufacturer": "AMD"
      },
      {
        "part": "TC74LS20",
        "manufacturer": "Toshiba"
      },
      {
        "part": "HD74LS20",
        "manufacturer": "Hitachi"
      },
      {
        "part": "HD74LS20",
        "manufacturer": "Renesas"
      },
      {
        "part": "UPD74LS20",
        "manufacturer": "NEC"
      },
      {
        "part": "MB74LS20",
        "manufacturer": "Fujitsu"
      },
      {
        "part": "M74LS20",
        "manufacturer": "SGS-Thomson"
      },
      {
        "part": "M74LS20",
        "manufacturer": "STMicroelectronics"
      },
      {
        "part": "RM74LS20",
        "manufacturer": "Raytheon"
      },
      {
        "part": "CD74LS20",
        "manufacturer": "RCA"
      },
      {
        "part": "CD74LS20",
        "manufacturer": "Harris"
      }
    ],
    "era": "1970s-present",
    "pinCount": 14,
    "packages": [
      "DIP-14"
    ],
    "datasheets": [
      {
        "url": "https://www.ti.com/lit/ds/symlink/sn74ls20.pdf"
      },
      {
        "url": "https://www.futurlec.com/74LS/74LS20.shtml"
      },
      {
        "url": "https://www.alldatasheet.com/view.jsp?Searchword=74LS20"
      },
      {
        "url": "https://www.datasheetarchive.com/74LS20-datasheet.html"
      }
    ],
    "replacements": [
      {
        "part": "74HCT20",
        "kind": "drop-in",
        "note": "CMOS, TTL-compatible inputs"
      },
      {
        "part": "74LS30",
        "kind": "functional",
        "note": "8-input NAND for wider terms"
      },
      {
        "part": "7420",
        "kind": "functional",
        "note": "standard-TTL original"
      }
    ],
    "similarParts": "Similar: 74LS00/74LS10 NAND family; 74HC20/74HCT20",
    "commonality": "M",
    "availability": "Digi‑Key/Mouser",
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
        "source": "hand-authored TTL reference (verify against datasheet)"
      },
      "functionTable": {
        "status": "unconfirmed",
        "confidence": "high",
        "source": "hand-authored from standard TTL function tables"
      },
      "replacements": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "hand-authored replacement guidance"
      }
    },
    "pinout": [
      "1A",
      "1B",
      "NC",
      "1C",
      "1D",
      "1Y",
      "GND",
      "2Y",
      "2A",
      "2B",
      "NC",
      "2C",
      "2D",
      "VCC"
    ],
    "specs": [
      {
        "label": "Supply voltage",
        "value": "5V"
      },
      {
        "label": "Era",
        "value": "1970s-present"
      },
      {
        "label": "Packages",
        "value": "DIP-14"
      }
    ],
    "simulatorDeviceId": "74LS20",
    "howItWorks": "Two independent 4-input NAND gates. Output low only when all four inputs are high.\n\nA wide-decode staple: one gate matches a 4-bit pattern (with inverters on the zero bits), two gates and a NOR make compact address decoders. Tie unused inputs high.",
    "functionTable": {
      "inputHeaders": [
        "A1…A4"
      ],
      "outputHeaders": [
        "Y"
      ],
      "rows": [
        {
          "inputs": [
            "all H"
          ],
          "outputs": [
            "L"
          ]
        },
        {
          "inputs": [
            "any L"
          ],
          "outputs": [
            "H"
          ]
        }
      ],
      "note": "Y = /(A1·…·A4)"
    }
  },
  {
    "slug": "74ls21",
    "id": "74LS21",
    "kind": "part",
    "category": "logic",
    "subcategory": "Logic gate",
    "technology": "TTL (Low-power Schottky)",
    "description": "Dual 4‑input AND gate",
    "partNumbers": [
      {
        "part": "74LS21",
        "manufacturer": "Generic"
      },
      {
        "part": "SN74LS21",
        "manufacturer": "Texas Instruments"
      },
      {
        "part": "DM74LS21",
        "manufacturer": "Fairchild"
      },
      {
        "part": "DM74LS21",
        "manufacturer": "National Semiconductor"
      },
      {
        "part": "F74LS21",
        "manufacturer": "Fairchild"
      },
      {
        "part": "MC74LS21",
        "manufacturer": "Motorola"
      },
      {
        "part": "MC74LS21",
        "manufacturer": "ON Semiconductor"
      },
      {
        "part": "N74LS21",
        "manufacturer": "Signetics"
      },
      {
        "part": "N74LS21",
        "manufacturer": "Philips"
      },
      {
        "part": "S74LS21",
        "manufacturer": "Signetics"
      },
      {
        "part": "AM74LS21",
        "manufacturer": "AMD"
      },
      {
        "part": "TC74LS21",
        "manufacturer": "Toshiba"
      },
      {
        "part": "HD74LS21",
        "manufacturer": "Hitachi"
      },
      {
        "part": "HD74LS21",
        "manufacturer": "Renesas"
      },
      {
        "part": "UPD74LS21",
        "manufacturer": "NEC"
      },
      {
        "part": "MB74LS21",
        "manufacturer": "Fujitsu"
      },
      {
        "part": "M74LS21",
        "manufacturer": "SGS-Thomson"
      },
      {
        "part": "M74LS21",
        "manufacturer": "STMicroelectronics"
      },
      {
        "part": "RM74LS21",
        "manufacturer": "Raytheon"
      },
      {
        "part": "CD74LS21",
        "manufacturer": "RCA"
      },
      {
        "part": "CD74LS21",
        "manufacturer": "Harris"
      }
    ],
    "era": "1970s-present",
    "pinCount": 14,
    "packages": [
      "DIP-14"
    ],
    "datasheets": [
      {
        "url": "https://www.ti.com/lit/ds/symlink/sn74ls21.pdf"
      },
      {
        "url": "https://www.futurlec.com/74LS/74LS21.shtml"
      },
      {
        "url": "https://www.alldatasheet.com/view.jsp?Searchword=74LS21"
      },
      {
        "url": "https://www.datasheetarchive.com/74LS21-datasheet.html"
      }
    ],
    "replacements": [
      {
        "part": "74HCT21",
        "kind": "drop-in",
        "note": "CMOS, TTL-compatible inputs"
      },
      {
        "part": "74LS20",
        "kind": "functional",
        "note": "inverting version"
      }
    ],
    "similarParts": "Similar: 74LS08/74LS11 AND family; 74HC21/74HCT21",
    "commonality": "M",
    "availability": "Digi‑Key/Mouser",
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
        "source": "hand-authored TTL reference (verify against datasheet)"
      },
      "functionTable": {
        "status": "unconfirmed",
        "confidence": "high",
        "source": "hand-authored from standard TTL function tables"
      },
      "replacements": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "hand-authored replacement guidance"
      }
    },
    "pinout": [
      "1A",
      "1B",
      "NC",
      "1C",
      "1D",
      "1Y",
      "GND",
      "2Y",
      "2A",
      "2B",
      "NC",
      "2C",
      "2D",
      "VCC"
    ],
    "specs": [
      {
        "label": "Supply voltage",
        "value": "5V"
      },
      {
        "label": "Era",
        "value": "1970s-present"
      },
      {
        "label": "Packages",
        "value": "DIP-14"
      }
    ],
    "simulatorDeviceId": "74LS21",
    "howItWorks": "Two independent 4-input AND gates - the non-inverting '20. Output high only when all four inputs are high.\n\nUseful for wide active-high enables and carry/valid trees where polarity must be preserved.",
    "functionTable": {
      "inputHeaders": [
        "A1…A4"
      ],
      "outputHeaders": [
        "Y"
      ],
      "rows": [
        {
          "inputs": [
            "all H"
          ],
          "outputs": [
            "H"
          ]
        },
        {
          "inputs": [
            "any L"
          ],
          "outputs": [
            "L"
          ]
        }
      ],
      "note": "Y = A1·…·A4"
    }
  },
  {
    "slug": "74ls22",
    "id": "74LS22",
    "kind": "part",
    "category": "logic",
    "subcategory": "Logic gate",
    "technology": "TTL (Low-power Schottky)",
    "description": "Dual 4‑input NAND gate (open‑collector outputs)",
    "partNumbers": [
      {
        "part": "74LS22",
        "manufacturer": "Generic"
      },
      {
        "part": "SN74LS22",
        "manufacturer": "Texas Instruments"
      },
      {
        "part": "DM74LS22",
        "manufacturer": "Fairchild"
      },
      {
        "part": "DM74LS22",
        "manufacturer": "National Semiconductor"
      },
      {
        "part": "F74LS22",
        "manufacturer": "Fairchild"
      },
      {
        "part": "MC74LS22",
        "manufacturer": "Motorola"
      },
      {
        "part": "MC74LS22",
        "manufacturer": "ON Semiconductor"
      },
      {
        "part": "N74LS22",
        "manufacturer": "Signetics"
      },
      {
        "part": "N74LS22",
        "manufacturer": "Philips"
      },
      {
        "part": "S74LS22",
        "manufacturer": "Signetics"
      },
      {
        "part": "AM74LS22",
        "manufacturer": "AMD"
      },
      {
        "part": "TC74LS22",
        "manufacturer": "Toshiba"
      },
      {
        "part": "HD74LS22",
        "manufacturer": "Hitachi"
      },
      {
        "part": "HD74LS22",
        "manufacturer": "Renesas"
      },
      {
        "part": "UPD74LS22",
        "manufacturer": "NEC"
      },
      {
        "part": "MB74LS22",
        "manufacturer": "Fujitsu"
      },
      {
        "part": "M74LS22",
        "manufacturer": "SGS-Thomson"
      },
      {
        "part": "M74LS22",
        "manufacturer": "STMicroelectronics"
      },
      {
        "part": "RM74LS22",
        "manufacturer": "Raytheon"
      },
      {
        "part": "CD74LS22",
        "manufacturer": "RCA"
      },
      {
        "part": "CD74LS22",
        "manufacturer": "Harris"
      }
    ],
    "era": "1970s-present",
    "pinCount": 14,
    "packages": [
      "DIP-14"
    ],
    "datasheets": [
      {
        "url": "https://www.alldatasheet.com/view.jsp?Searchword=74LS22"
      },
      {
        "url": "https://www.datasheetarchive.com/74LS22-datasheet.html"
      }
    ],
    "replacements": [
      {
        "part": "74LS20",
        "kind": "functional",
        "note": "totem-pole version"
      },
      {
        "part": "74LS40",
        "kind": "functional",
        "note": "open-collector NAND buffer with higher drive"
      }
    ],
    "similarParts": "Similar: 74LS20 (totem‑pole outputs), OC outputs allow wired‑OR with pull‑ups",
    "commonality": "N",
    "availability": "Often eBay/surplus; some distributors",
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
        "source": "hand-authored TTL reference (verify against datasheet)"
      },
      "functionTable": {
        "status": "unconfirmed",
        "confidence": "high",
        "source": "hand-authored from standard TTL function tables"
      },
      "replacements": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "hand-authored replacement guidance"
      }
    },
    "pinout": [
      "1A",
      "1B",
      "NC",
      "1C",
      "1D",
      "1Y",
      "GND",
      "2Y",
      "2A",
      "2B",
      "NC",
      "2C",
      "2D",
      "VCC"
    ],
    "specs": [
      {
        "label": "Supply voltage",
        "value": "5V"
      },
      {
        "label": "Era",
        "value": "1970s-present"
      },
      {
        "label": "Packages",
        "value": "DIP-14"
      }
    ],
    "simulatorDeviceId": "74LS22",
    "howItWorks": "Dual 4-input NAND with open-collector outputs - the '20 without the totem-pole pull-up.\n\nThe outputs are open-collector: the gate can only pull its output low, so a pull-up resistor to VCC (typically 1–10 kΩ) is required for a valid high level. Several open-collector outputs may be tied together to form a wired-AND, and the pull-up may go to a voltage other than 5 V for level translation within the output's rating.",
    "functionTable": {
      "inputHeaders": [
        "A1…A4"
      ],
      "outputHeaders": [
        "Y"
      ],
      "rows": [
        {
          "inputs": [
            "all H"
          ],
          "outputs": [
            "L"
          ]
        },
        {
          "inputs": [
            "any L"
          ],
          "outputs": [
            "H"
          ]
        }
      ],
      "note": "Y = /(A1·…·A4)"
    }
  },
  {
    "slug": "74ls24",
    "id": "74LS24",
    "kind": "part",
    "category": "logic",
    "subcategory": "Logic gate",
    "technology": "TTL (Low-power Schottky)",
    "description": "Dual 4‑input NAND (Schmitt‑trigger inputs)",
    "partNumbers": [
      {
        "part": "74LS24",
        "manufacturer": "Generic"
      },
      {
        "part": "SN74LS24",
        "manufacturer": "Texas Instruments"
      },
      {
        "part": "DM74LS24",
        "manufacturer": "Fairchild"
      },
      {
        "part": "DM74LS24",
        "manufacturer": "National Semiconductor"
      },
      {
        "part": "F74LS24",
        "manufacturer": "Fairchild"
      },
      {
        "part": "MC74LS24",
        "manufacturer": "Motorola"
      },
      {
        "part": "MC74LS24",
        "manufacturer": "ON Semiconductor"
      },
      {
        "part": "N74LS24",
        "manufacturer": "Signetics"
      },
      {
        "part": "N74LS24",
        "manufacturer": "Philips"
      },
      {
        "part": "S74LS24",
        "manufacturer": "Signetics"
      },
      {
        "part": "AM74LS24",
        "manufacturer": "AMD"
      },
      {
        "part": "TC74LS24",
        "manufacturer": "Toshiba"
      },
      {
        "part": "HD74LS24",
        "manufacturer": "Hitachi"
      },
      {
        "part": "HD74LS24",
        "manufacturer": "Renesas"
      },
      {
        "part": "UPD74LS24",
        "manufacturer": "NEC"
      },
      {
        "part": "MB74LS24",
        "manufacturer": "Fujitsu"
      },
      {
        "part": "M74LS24",
        "manufacturer": "SGS-Thomson"
      },
      {
        "part": "M74LS24",
        "manufacturer": "STMicroelectronics"
      },
      {
        "part": "RM74LS24",
        "manufacturer": "Raytheon"
      },
      {
        "part": "CD74LS24",
        "manufacturer": "RCA"
      },
      {
        "part": "CD74LS24",
        "manufacturer": "Harris"
      }
    ],
    "era": "1970s-present",
    "pinCount": 14,
    "packages": [
      "DIP-14"
    ],
    "datasheets": [
      {
        "url": "https://www.alldatasheet.com/view.jsp?Searchword=74LS24"
      },
      {
        "url": "https://www.datasheetarchive.com/74LS24-datasheet.html"
      }
    ],
    "replacements": [
      {
        "part": "74LS13",
        "kind": "functional",
        "note": "the common dual 4-input Schmitt NAND"
      },
      {
        "part": "74LS132",
        "kind": "functional",
        "note": "quad 2-input Schmitt NAND"
      }
    ],
    "similarParts": "Similar: 74LS20 (no Schmitt), 74LS132 (Schmitt NAND 2‑input)",
    "commonality": "N",
    "availability": "Surplus/eBay",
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
        "source": "hand-authored TTL reference (verify against datasheet)"
      },
      "replacements": {
        "status": "unconfirmed",
        "confidence": "low",
        "source": "hand-authored replacement guidance"
      }
    },
    "pinout": [
      "1A",
      "1B",
      "1Y",
      "2A",
      "2B",
      "2Y",
      "GND",
      "3Y",
      "3A",
      "3B",
      "4Y",
      "4A",
      "4B",
      "VCC"
    ],
    "specs": [
      {
        "label": "Supply voltage",
        "value": "5V"
      },
      {
        "label": "Era",
        "value": "1970s-present"
      },
      {
        "label": "Packages",
        "value": "DIP-14"
      }
    ],
    "howItWorks": "NAND with Schmitt-trigger inputs, catalogued as the line-receiver variant of the Schmitt NAND family: input hysteresis cleans up slow or noisy transitions before the NAND function is applied.\n\nAn uncommon part - designs almost always used the 74LS13 (dual 4-input) or 74LS132 (quad 2-input) instead, and those remain the practical substitutes."
  },
  {
    "slug": "74ls26",
    "id": "74LS26",
    "kind": "part",
    "category": "logic",
    "subcategory": "Logic gate",
    "technology": "TTL (Low-power Schottky)",
    "description": "Quad 2-Input NAND Gates (High Voltage Interface)",
    "partNumbers": [
      {
        "part": "74LS26",
        "manufacturer": "Generic"
      },
      {
        "part": "SN74LS26",
        "manufacturer": "Texas Instruments"
      },
      {
        "part": "DM74LS26",
        "manufacturer": "Fairchild"
      },
      {
        "part": "DM74LS26",
        "manufacturer": "National Semiconductor"
      },
      {
        "part": "F74LS26",
        "manufacturer": "Fairchild"
      },
      {
        "part": "MC74LS26",
        "manufacturer": "Motorola"
      },
      {
        "part": "MC74LS26",
        "manufacturer": "ON Semiconductor"
      },
      {
        "part": "N74LS26",
        "manufacturer": "Signetics"
      },
      {
        "part": "N74LS26",
        "manufacturer": "Philips"
      },
      {
        "part": "S74LS26",
        "manufacturer": "Signetics"
      },
      {
        "part": "AM74LS26",
        "manufacturer": "AMD"
      },
      {
        "part": "TC74LS26",
        "manufacturer": "Toshiba"
      },
      {
        "part": "HD74LS26",
        "manufacturer": "Hitachi"
      },
      {
        "part": "HD74LS26",
        "manufacturer": "Renesas"
      },
      {
        "part": "UPD74LS26",
        "manufacturer": "NEC"
      },
      {
        "part": "MB74LS26",
        "manufacturer": "Fujitsu"
      },
      {
        "part": "M74LS26",
        "manufacturer": "SGS-Thomson"
      },
      {
        "part": "M74LS26",
        "manufacturer": "STMicroelectronics"
      },
      {
        "part": "RM74LS26",
        "manufacturer": "Raytheon"
      },
      {
        "part": "CD74LS26",
        "manufacturer": "RCA"
      },
      {
        "part": "CD74LS26",
        "manufacturer": "Harris"
      }
    ],
    "era": "1970s-present",
    "pinCount": 14,
    "packages": [
      "DIP-14"
    ],
    "datasheets": [
      {
        "url": "https://www.ti.com/lit/ds/symlink/sn74ls26.pdf"
      },
      {
        "url": "https://www.alldatasheet.com/view.jsp?Searchword=74LS26"
      },
      {
        "url": "https://www.datasheetarchive.com/74LS26-datasheet.html"
      }
    ],
    "replacements": [
      {
        "part": "74LS03",
        "kind": "functional",
        "note": "standard-rating open-collector NAND for 5 V-only systems"
      },
      {
        "part": "74LS06",
        "kind": "functional",
        "note": "30 V inverting driver when only inversion is needed"
      }
    ],
    "commonality": "N",
    "availability": "Check distributors",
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
        "source": "hand-authored TTL reference (verify against datasheet)"
      },
      "functionTable": {
        "status": "unconfirmed",
        "confidence": "high",
        "source": "hand-authored from standard TTL function tables"
      },
      "replacements": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "hand-authored replacement guidance"
      }
    },
    "pinout": [
      "1A",
      "1B",
      "1Y",
      "2A",
      "2B",
      "2Y",
      "GND",
      "3Y",
      "3A",
      "3B",
      "4Y",
      "4A",
      "4B",
      "VCC"
    ],
    "specs": [
      {
        "label": "Supply voltage",
        "value": "5V"
      },
      {
        "label": "Era",
        "value": "1970s-present"
      },
      {
        "label": "Packages",
        "value": "DIP-14"
      }
    ],
    "simulatorDeviceId": "74LS26",
    "howItWorks": "Quad 2-input NAND with open-collector outputs rated for higher-voltage interfacing (15 V): NAND logic whose outputs can pull up to a rail above VCC.\n\nUsed to drive MOS logic of the era (which wanted 12-15 V swings) and other above-5 V loads from TTL. The pull-up resistor goes to the higher rail; the gate only ever sinks current.",
    "functionTable": {
      "inputHeaders": [
        "A",
        "B"
      ],
      "outputHeaders": [
        "Y"
      ],
      "rows": [
        {
          "inputs": [
            "L",
            "X"
          ],
          "outputs": [
            "H"
          ]
        },
        {
          "inputs": [
            "X",
            "L"
          ],
          "outputs": [
            "H"
          ]
        },
        {
          "inputs": [
            "H",
            "H"
          ],
          "outputs": [
            "L"
          ]
        }
      ],
      "note": "Per gate. Y = /(A·B)"
    }
  },
  {
    "slug": "74ls27",
    "id": "74LS27",
    "kind": "part",
    "category": "logic",
    "subcategory": "Logic gate",
    "technology": "TTL (Low-power Schottky)",
    "description": "Triple 3‑input NOR gate",
    "partNumbers": [
      {
        "part": "74LS27",
        "manufacturer": "Generic"
      },
      {
        "part": "SN74LS27",
        "manufacturer": "Texas Instruments"
      },
      {
        "part": "DM74LS27",
        "manufacturer": "Fairchild"
      },
      {
        "part": "DM74LS27",
        "manufacturer": "National Semiconductor"
      },
      {
        "part": "F74LS27",
        "manufacturer": "Fairchild"
      },
      {
        "part": "MC74LS27",
        "manufacturer": "Motorola"
      },
      {
        "part": "MC74LS27",
        "manufacturer": "ON Semiconductor"
      },
      {
        "part": "N74LS27",
        "manufacturer": "Signetics"
      },
      {
        "part": "N74LS27",
        "manufacturer": "Philips"
      },
      {
        "part": "S74LS27",
        "manufacturer": "Signetics"
      },
      {
        "part": "AM74LS27",
        "manufacturer": "AMD"
      },
      {
        "part": "TC74LS27",
        "manufacturer": "Toshiba"
      },
      {
        "part": "HD74LS27",
        "manufacturer": "Hitachi"
      },
      {
        "part": "HD74LS27",
        "manufacturer": "Renesas"
      },
      {
        "part": "UPD74LS27",
        "manufacturer": "NEC"
      },
      {
        "part": "MB74LS27",
        "manufacturer": "Fujitsu"
      },
      {
        "part": "M74LS27",
        "manufacturer": "SGS-Thomson"
      },
      {
        "part": "M74LS27",
        "manufacturer": "STMicroelectronics"
      },
      {
        "part": "RM74LS27",
        "manufacturer": "Raytheon"
      },
      {
        "part": "CD74LS27",
        "manufacturer": "RCA"
      },
      {
        "part": "CD74LS27",
        "manufacturer": "Harris"
      }
    ],
    "era": "1970s-present",
    "pinCount": 14,
    "packages": [
      "DIP-14"
    ],
    "datasheets": [
      {
        "url": "https://www.ti.com/lit/ds/symlink/sn74ls27.pdf"
      },
      {
        "url": "https://www.futurlec.com/74LS/74LS27.shtml"
      },
      {
        "url": "https://www.alldatasheet.com/view.jsp?Searchword=74LS27"
      },
      {
        "url": "https://www.datasheetarchive.com/74LS27-datasheet.html"
      }
    ],
    "replacements": [
      {
        "part": "74HCT27",
        "kind": "drop-in",
        "note": "CMOS, TTL-compatible inputs"
      },
      {
        "part": "74LS02",
        "kind": "functional",
        "note": "2-input NOR"
      },
      {
        "part": "7427",
        "kind": "functional",
        "note": "standard-TTL original"
      }
    ],
    "similarParts": "Similar: 74LS02 (2‑input NOR), 74HC27/74HCT27",
    "commonality": "M",
    "availability": "Digi‑Key/Mouser; kits",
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
        "source": "hand-authored TTL reference (verify against datasheet)"
      },
      "functionTable": {
        "status": "unconfirmed",
        "confidence": "high",
        "source": "hand-authored from standard TTL function tables"
      },
      "replacements": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "hand-authored replacement guidance"
      }
    },
    "pinout": [
      "1A",
      "1B",
      "2A",
      "2B",
      "2C",
      "2Y",
      "GND",
      "3Y",
      "3A",
      "3B",
      "3C",
      "1Y",
      "1C",
      "VCC"
    ],
    "specs": [
      {
        "label": "Supply voltage",
        "value": "5V"
      },
      {
        "label": "Era",
        "value": "1970s-present"
      },
      {
        "label": "Packages",
        "value": "DIP-14"
      }
    ],
    "simulatorDeviceId": "74LS27",
    "howItWorks": "Three independent 3-input NOR gates. Output high only when all three inputs are low.\n\nThe natural gate for combining active-low signals: three active-low selects NORed together give an active-high 'any asserted'. Also the classic way to detect a zero across three lines.",
    "functionTable": {
      "inputHeaders": [
        "A1…A3"
      ],
      "outputHeaders": [
        "Y"
      ],
      "rows": [
        {
          "inputs": [
            "all L"
          ],
          "outputs": [
            "H"
          ]
        },
        {
          "inputs": [
            "any H"
          ],
          "outputs": [
            "L"
          ]
        }
      ],
      "note": "Y = /(A1+…+A3)"
    }
  },
  {
    "slug": "74ls28",
    "id": "74LS28",
    "kind": "part",
    "category": "logic",
    "subcategory": "Logic gate",
    "technology": "TTL (Low-power Schottky)",
    "description": "Quad 2-Input NOR Buffers",
    "partNumbers": [
      {
        "part": "74LS28",
        "manufacturer": "Generic"
      },
      {
        "part": "SN74LS28",
        "manufacturer": "Texas Instruments"
      },
      {
        "part": "DM74LS28",
        "manufacturer": "Fairchild"
      },
      {
        "part": "DM74LS28",
        "manufacturer": "National Semiconductor"
      },
      {
        "part": "F74LS28",
        "manufacturer": "Fairchild"
      },
      {
        "part": "MC74LS28",
        "manufacturer": "Motorola"
      },
      {
        "part": "MC74LS28",
        "manufacturer": "ON Semiconductor"
      },
      {
        "part": "N74LS28",
        "manufacturer": "Signetics"
      },
      {
        "part": "N74LS28",
        "manufacturer": "Philips"
      },
      {
        "part": "S74LS28",
        "manufacturer": "Signetics"
      },
      {
        "part": "AM74LS28",
        "manufacturer": "AMD"
      },
      {
        "part": "TC74LS28",
        "manufacturer": "Toshiba"
      },
      {
        "part": "HD74LS28",
        "manufacturer": "Hitachi"
      },
      {
        "part": "HD74LS28",
        "manufacturer": "Renesas"
      },
      {
        "part": "UPD74LS28",
        "manufacturer": "NEC"
      },
      {
        "part": "MB74LS28",
        "manufacturer": "Fujitsu"
      },
      {
        "part": "M74LS28",
        "manufacturer": "SGS-Thomson"
      },
      {
        "part": "M74LS28",
        "manufacturer": "STMicroelectronics"
      },
      {
        "part": "RM74LS28",
        "manufacturer": "Raytheon"
      },
      {
        "part": "CD74LS28",
        "manufacturer": "RCA"
      },
      {
        "part": "CD74LS28",
        "manufacturer": "Harris"
      }
    ],
    "era": "1970s-present",
    "pinCount": 14,
    "packages": [
      "DIP-14"
    ],
    "datasheets": [
      {
        "url": "https://www.alldatasheet.com/view.jsp?Searchword=74LS28"
      },
      {
        "url": "https://www.datasheetarchive.com/74LS28-datasheet.html"
      }
    ],
    "replacements": [
      {
        "part": "74LS02",
        "kind": "functional",
        "note": "standard-drive quad NOR"
      },
      {
        "part": "74LS33",
        "kind": "functional",
        "note": "open-collector NOR buffer variant"
      }
    ],
    "commonality": "N",
    "availability": "Check distributors",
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
        "source": "hand-authored TTL reference (verify against datasheet)"
      },
      "functionTable": {
        "status": "unconfirmed",
        "confidence": "high",
        "source": "hand-authored from standard TTL function tables"
      },
      "replacements": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "hand-authored replacement guidance"
      }
    },
    "pinout": [
      "1Y",
      "1A",
      "1B",
      "2Y",
      "2A",
      "2B",
      "GND",
      "3A",
      "3B",
      "3Y",
      "4A",
      "4B",
      "4Y",
      "VCC"
    ],
    "specs": [
      {
        "label": "Supply voltage",
        "value": "5V"
      },
      {
        "label": "Era",
        "value": "1970s-present"
      },
      {
        "label": "Packages",
        "value": "DIP-14"
      }
    ],
    "simulatorDeviceId": "74LS28",
    "howItWorks": "Quad 2-input NOR buffer: NOR logic with beefed-up output drive (roughly twice the fan-out of a plain '02), intended for driving long lines, clock trees and heavily loaded control signals.\n\nLogic behaviour is identical to the 74LS02; choose the '28 when the load, not the logic, is the problem.",
    "functionTable": {
      "inputHeaders": [
        "A",
        "B"
      ],
      "outputHeaders": [
        "Y"
      ],
      "rows": [
        {
          "inputs": [
            "L",
            "L"
          ],
          "outputs": [
            "H"
          ]
        },
        {
          "inputs": [
            "H",
            "X"
          ],
          "outputs": [
            "L"
          ]
        },
        {
          "inputs": [
            "X",
            "H"
          ],
          "outputs": [
            "L"
          ]
        }
      ],
      "note": "Per gate. Y = /(A+B)"
    }
  },
  {
    "slug": "74ls30",
    "id": "74LS30",
    "kind": "part",
    "category": "logic",
    "subcategory": "Logic gate",
    "technology": "TTL (Low-power Schottky)",
    "description": "8‑input NAND gate",
    "partNumbers": [
      {
        "part": "74LS30",
        "manufacturer": "Generic"
      },
      {
        "part": "SN74LS30",
        "manufacturer": "Texas Instruments"
      },
      {
        "part": "DM74LS30",
        "manufacturer": "Fairchild"
      },
      {
        "part": "DM74LS30",
        "manufacturer": "National Semiconductor"
      },
      {
        "part": "F74LS30",
        "manufacturer": "Fairchild"
      },
      {
        "part": "MC74LS30",
        "manufacturer": "Motorola"
      },
      {
        "part": "MC74LS30",
        "manufacturer": "ON Semiconductor"
      },
      {
        "part": "N74LS30",
        "manufacturer": "Signetics"
      },
      {
        "part": "N74LS30",
        "manufacturer": "Philips"
      },
      {
        "part": "S74LS30",
        "manufacturer": "Signetics"
      },
      {
        "part": "AM74LS30",
        "manufacturer": "AMD"
      },
      {
        "part": "TC74LS30",
        "manufacturer": "Toshiba"
      },
      {
        "part": "HD74LS30",
        "manufacturer": "Hitachi"
      },
      {
        "part": "HD74LS30",
        "manufacturer": "Renesas"
      },
      {
        "part": "UPD74LS30",
        "manufacturer": "NEC"
      },
      {
        "part": "MB74LS30",
        "manufacturer": "Fujitsu"
      },
      {
        "part": "M74LS30",
        "manufacturer": "SGS-Thomson"
      },
      {
        "part": "M74LS30",
        "manufacturer": "STMicroelectronics"
      },
      {
        "part": "RM74LS30",
        "manufacturer": "Raytheon"
      },
      {
        "part": "CD74LS30",
        "manufacturer": "RCA"
      },
      {
        "part": "CD74LS30",
        "manufacturer": "Harris"
      }
    ],
    "era": "1970s-present",
    "pinCount": 14,
    "packages": [
      "DIP-14"
    ],
    "datasheets": [
      {
        "url": "https://www.ti.com/lit/ds/symlink/sn74ls30.pdf"
      },
      {
        "url": "https://www.futurlec.com/74LS/74LS30.shtml"
      },
      {
        "url": "https://www.alldatasheet.com/view.jsp?Searchword=74LS30"
      },
      {
        "url": "https://www.datasheetarchive.com/74LS30-datasheet.html"
      }
    ],
    "replacements": [
      {
        "part": "74HCT30",
        "kind": "drop-in",
        "note": "CMOS, TTL-compatible inputs"
      },
      {
        "part": "74LS133",
        "kind": "functional",
        "note": "13-input NAND for wider terms"
      },
      {
        "part": "74LS688",
        "kind": "modern",
        "note": "8-bit comparator for switch-selectable decode"
      }
    ],
    "similarParts": "Similar: 74LS00+glue logic; handy for decode; 74HC30/74HCT30",
    "commonality": "M",
    "availability": "Digi‑Key/Mouser",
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
        "source": "hand-authored TTL reference (verify against datasheet)"
      },
      "functionTable": {
        "status": "unconfirmed",
        "confidence": "high",
        "source": "hand-authored from standard TTL function tables"
      },
      "replacements": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "hand-authored replacement guidance"
      }
    },
    "pinout": [
      "A",
      "B",
      "C",
      "D",
      "E",
      "F",
      "GND",
      "Y",
      "NC",
      "NC",
      "G",
      "H",
      "NC",
      "VCC"
    ],
    "specs": [
      {
        "label": "Supply voltage",
        "value": "5V"
      },
      {
        "label": "Era",
        "value": "1970s-present"
      },
      {
        "label": "Packages",
        "value": "DIP-14"
      }
    ],
    "simulatorDeviceId": "74LS30",
    "howItWorks": "A single 8-input NAND gate. The output is low only when all eight inputs are high - one full byte matched in one gate delay.\n\nThe classic address decoder: run address lines (inverting the ones that should be zero) into the '30 and its output drops exactly on the target page. Tie unused inputs high.",
    "functionTable": {
      "inputHeaders": [
        "A1…A8"
      ],
      "outputHeaders": [
        "Y"
      ],
      "rows": [
        {
          "inputs": [
            "all H"
          ],
          "outputs": [
            "L"
          ]
        },
        {
          "inputs": [
            "any L"
          ],
          "outputs": [
            "H"
          ]
        }
      ],
      "note": "Y = /(A1·…·A8)"
    }
  },
  {
    "slug": "74ls32",
    "id": "74LS32",
    "kind": "part",
    "category": "logic",
    "subcategory": "Logic gate",
    "technology": "TTL (Low-power Schottky)",
    "description": "Quad 2‑input OR gate",
    "partNumbers": [
      {
        "part": "74LS32",
        "manufacturer": "Generic"
      },
      {
        "part": "SN74LS32",
        "manufacturer": "Texas Instruments"
      },
      {
        "part": "DM74LS32",
        "manufacturer": "Fairchild"
      },
      {
        "part": "DM74LS32",
        "manufacturer": "National Semiconductor"
      },
      {
        "part": "F74LS32",
        "manufacturer": "Fairchild"
      },
      {
        "part": "MC74LS32",
        "manufacturer": "Motorola"
      },
      {
        "part": "MC74LS32",
        "manufacturer": "ON Semiconductor"
      },
      {
        "part": "N74LS32",
        "manufacturer": "Signetics"
      },
      {
        "part": "N74LS32",
        "manufacturer": "Philips"
      },
      {
        "part": "S74LS32",
        "manufacturer": "Signetics"
      },
      {
        "part": "AM74LS32",
        "manufacturer": "AMD"
      },
      {
        "part": "TC74LS32",
        "manufacturer": "Toshiba"
      },
      {
        "part": "HD74LS32",
        "manufacturer": "Hitachi"
      },
      {
        "part": "HD74LS32",
        "manufacturer": "Renesas"
      },
      {
        "part": "UPD74LS32",
        "manufacturer": "NEC"
      },
      {
        "part": "MB74LS32",
        "manufacturer": "Fujitsu"
      },
      {
        "part": "M74LS32",
        "manufacturer": "SGS-Thomson"
      },
      {
        "part": "M74LS32",
        "manufacturer": "STMicroelectronics"
      },
      {
        "part": "RM74LS32",
        "manufacturer": "Raytheon"
      },
      {
        "part": "CD74LS32",
        "manufacturer": "RCA"
      },
      {
        "part": "CD74LS32",
        "manufacturer": "Harris"
      }
    ],
    "era": "1970s-present",
    "pinCount": 14,
    "packages": [
      "DIP-14"
    ],
    "datasheets": [
      {
        "url": "https://www.ti.com/lit/ds/symlink/sn74ls32.pdf"
      },
      {
        "url": "https://www.futurlec.com/74LS/74LS32.shtml"
      },
      {
        "url": "https://www.alldatasheet.com/view.jsp?Searchword=74LS32"
      },
      {
        "url": "https://www.datasheetarchive.com/74LS32-datasheet.html"
      }
    ],
    "replacements": [
      {
        "part": "74HCT32",
        "kind": "drop-in",
        "note": "CMOS, TTL-compatible inputs"
      },
      {
        "part": "74HC32",
        "kind": "modern",
        "note": "CMOS thresholds"
      },
      {
        "part": "7432",
        "kind": "functional",
        "note": "standard-TTL original"
      }
    ],
    "similarParts": "Similar: 74LS02 (NOR), 74LS08 (AND), 74HC32/74HCT32",
    "commonality": "Y",
    "availability": "Digi‑Key/Mouser; kits",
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
        "source": "hand-authored TTL reference (verify against datasheet)"
      },
      "functionTable": {
        "status": "unconfirmed",
        "confidence": "high",
        "source": "hand-authored from standard TTL function tables"
      },
      "replacements": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "hand-authored replacement guidance"
      }
    },
    "pinout": [
      "1A",
      "1B",
      "1Y",
      "2A",
      "2B",
      "2Y",
      "GND",
      "3Y",
      "3A",
      "3B",
      "4Y",
      "4A",
      "4B",
      "VCC"
    ],
    "specs": [
      {
        "label": "Supply voltage",
        "value": "5V"
      },
      {
        "label": "Era",
        "value": "1970s-present"
      },
      {
        "label": "Packages",
        "value": "DIP-14"
      }
    ],
    "simulatorDeviceId": "74LS32",
    "howItWorks": "Four independent 2-input OR gates. Each output is high when either (or both) of its inputs is high.\n\nThe everyday gate for combining active-high requests and, in active-low systems, for gating strobes: OR of two active-low signals asserts only when both assert. ",
    "functionTable": {
      "inputHeaders": [
        "A",
        "B"
      ],
      "outputHeaders": [
        "Y"
      ],
      "rows": [
        {
          "inputs": [
            "L",
            "L"
          ],
          "outputs": [
            "L"
          ]
        },
        {
          "inputs": [
            "H",
            "X"
          ],
          "outputs": [
            "H"
          ]
        },
        {
          "inputs": [
            "X",
            "H"
          ],
          "outputs": [
            "H"
          ]
        }
      ],
      "note": "Per gate. Y = A+B"
    }
  },
  {
    "slug": "74ls33",
    "id": "74LS33",
    "kind": "part",
    "category": "logic",
    "subcategory": "Logic gate",
    "technology": "TTL (Low-power Schottky)",
    "description": "Quad 2‑input NOR with open‑collector outputs",
    "partNumbers": [
      {
        "part": "74LS33",
        "manufacturer": "Generic"
      },
      {
        "part": "SN74LS33",
        "manufacturer": "Texas Instruments"
      },
      {
        "part": "DM74LS33",
        "manufacturer": "Fairchild"
      },
      {
        "part": "DM74LS33",
        "manufacturer": "National Semiconductor"
      },
      {
        "part": "F74LS33",
        "manufacturer": "Fairchild"
      },
      {
        "part": "MC74LS33",
        "manufacturer": "Motorola"
      },
      {
        "part": "MC74LS33",
        "manufacturer": "ON Semiconductor"
      },
      {
        "part": "N74LS33",
        "manufacturer": "Signetics"
      },
      {
        "part": "N74LS33",
        "manufacturer": "Philips"
      },
      {
        "part": "S74LS33",
        "manufacturer": "Signetics"
      },
      {
        "part": "AM74LS33",
        "manufacturer": "AMD"
      },
      {
        "part": "TC74LS33",
        "manufacturer": "Toshiba"
      },
      {
        "part": "HD74LS33",
        "manufacturer": "Hitachi"
      },
      {
        "part": "HD74LS33",
        "manufacturer": "Renesas"
      },
      {
        "part": "UPD74LS33",
        "manufacturer": "NEC"
      },
      {
        "part": "MB74LS33",
        "manufacturer": "Fujitsu"
      },
      {
        "part": "M74LS33",
        "manufacturer": "SGS-Thomson"
      },
      {
        "part": "M74LS33",
        "manufacturer": "STMicroelectronics"
      },
      {
        "part": "RM74LS33",
        "manufacturer": "Raytheon"
      },
      {
        "part": "CD74LS33",
        "manufacturer": "RCA"
      },
      {
        "part": "CD74LS33",
        "manufacturer": "Harris"
      }
    ],
    "era": "1970s-present",
    "pinCount": 14,
    "packages": [
      "DIP-14"
    ],
    "datasheets": [
      {
        "url": "https://www.ti.com/lit/ds/symlink/sn74ls33.pdf"
      },
      {
        "url": "https://www.alldatasheet.com/view.jsp?Searchword=74LS33"
      },
      {
        "url": "https://www.datasheetarchive.com/74LS33-datasheet.html"
      }
    ],
    "replacements": [
      {
        "part": "74LS28",
        "kind": "functional",
        "note": "totem-pole NOR buffer"
      },
      {
        "part": "74LS02",
        "kind": "functional",
        "note": "standard quad NOR"
      }
    ],
    "similarParts": "Similar: 74LS02 (totem‑pole), OC allows wired‑OR/pull‑ups",
    "commonality": "N",
    "availability": "Surplus/eBay; some distributors",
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
        "source": "hand-authored TTL reference (verify against datasheet)"
      },
      "functionTable": {
        "status": "unconfirmed",
        "confidence": "high",
        "source": "hand-authored from standard TTL function tables"
      },
      "replacements": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "hand-authored replacement guidance"
      }
    },
    "pinout": [
      "1Y",
      "1A",
      "1B",
      "2Y",
      "2A",
      "2B",
      "GND",
      "3A",
      "3B",
      "3Y",
      "4A",
      "4B",
      "4Y",
      "VCC"
    ],
    "specs": [
      {
        "label": "Supply voltage",
        "value": "5V"
      },
      {
        "label": "Era",
        "value": "1970s-present"
      },
      {
        "label": "Packages",
        "value": "DIP-14"
      }
    ],
    "simulatorDeviceId": "74LS33",
    "howItWorks": "Quad 2-input NOR buffer with open-collector outputs: the '28's drive strength with a bare-collector output stage.\n\nThe outputs are open-collector: the gate can only pull its output low, so a pull-up resistor to VCC (typically 1–10 kΩ) is required for a valid high level. Several open-collector outputs may be tied together to form a wired-AND, and the pull-up may go to a voltage other than 5 V for level translation within the output's rating.",
    "functionTable": {
      "inputHeaders": [
        "A",
        "B"
      ],
      "outputHeaders": [
        "Y"
      ],
      "rows": [
        {
          "inputs": [
            "L",
            "L"
          ],
          "outputs": [
            "H"
          ]
        },
        {
          "inputs": [
            "H",
            "X"
          ],
          "outputs": [
            "L"
          ]
        },
        {
          "inputs": [
            "X",
            "H"
          ],
          "outputs": [
            "L"
          ]
        }
      ],
      "note": "Per gate. Y = /(A+B)"
    }
  },
  {
    "slug": "74ls37",
    "id": "74LS37",
    "kind": "part",
    "category": "logic",
    "subcategory": "Logic gate",
    "technology": "TTL (Low-power Schottky)",
    "description": "Quad 2-Input NAND Buffers",
    "partNumbers": [
      {
        "part": "74LS37",
        "manufacturer": "Generic"
      },
      {
        "part": "SN74LS37",
        "manufacturer": "Texas Instruments"
      },
      {
        "part": "DM74LS37",
        "manufacturer": "Fairchild"
      },
      {
        "part": "DM74LS37",
        "manufacturer": "National Semiconductor"
      },
      {
        "part": "F74LS37",
        "manufacturer": "Fairchild"
      },
      {
        "part": "MC74LS37",
        "manufacturer": "Motorola"
      },
      {
        "part": "MC74LS37",
        "manufacturer": "ON Semiconductor"
      },
      {
        "part": "N74LS37",
        "manufacturer": "Signetics"
      },
      {
        "part": "N74LS37",
        "manufacturer": "Philips"
      },
      {
        "part": "S74LS37",
        "manufacturer": "Signetics"
      },
      {
        "part": "AM74LS37",
        "manufacturer": "AMD"
      },
      {
        "part": "TC74LS37",
        "manufacturer": "Toshiba"
      },
      {
        "part": "HD74LS37",
        "manufacturer": "Hitachi"
      },
      {
        "part": "HD74LS37",
        "manufacturer": "Renesas"
      },
      {
        "part": "UPD74LS37",
        "manufacturer": "NEC"
      },
      {
        "part": "MB74LS37",
        "manufacturer": "Fujitsu"
      },
      {
        "part": "M74LS37",
        "manufacturer": "SGS-Thomson"
      },
      {
        "part": "M74LS37",
        "manufacturer": "STMicroelectronics"
      },
      {
        "part": "RM74LS37",
        "manufacturer": "Raytheon"
      },
      {
        "part": "CD74LS37",
        "manufacturer": "RCA"
      },
      {
        "part": "CD74LS37",
        "manufacturer": "Harris"
      }
    ],
    "era": "1970s-present",
    "pinCount": 14,
    "packages": [
      "DIP-14"
    ],
    "datasheets": [
      {
        "url": "https://www.ti.com/lit/ds/symlink/sn74ls37.pdf"
      },
      {
        "url": "https://www.futurlec.com/74LS/74LS37.shtml"
      },
      {
        "url": "https://www.alldatasheet.com/view.jsp?Searchword=74LS37"
      },
      {
        "url": "https://www.datasheetarchive.com/74LS37-datasheet.html"
      }
    ],
    "replacements": [
      {
        "part": "74LS00",
        "kind": "functional",
        "note": "standard-drive NAND where the load is light"
      },
      {
        "part": "74LS38",
        "kind": "functional",
        "note": "open-collector version of the same buffer"
      },
      {
        "part": "74HCT37",
        "kind": "drop-in",
        "note": "CMOS buffer NAND, TTL-compatible inputs"
      }
    ],
    "commonality": "N",
    "availability": "Check distributors",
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
        "source": "hand-authored TTL reference (verify against datasheet)"
      },
      "functionTable": {
        "status": "unconfirmed",
        "confidence": "high",
        "source": "hand-authored from standard TTL function tables"
      },
      "replacements": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "hand-authored replacement guidance"
      }
    },
    "pinout": [
      "1A",
      "1B",
      "1Y",
      "2A",
      "2B",
      "2Y",
      "GND",
      "3Y",
      "3A",
      "3B",
      "4Y",
      "4A",
      "4B",
      "VCC"
    ],
    "specs": [
      {
        "label": "Supply voltage",
        "value": "5V"
      },
      {
        "label": "Era",
        "value": "1970s-present"
      },
      {
        "label": "Packages",
        "value": "DIP-14"
      }
    ],
    "simulatorDeviceId": "74LS37",
    "howItWorks": "Quad 2-input NAND buffer: identical logic to the 74LS00 with roughly double the output drive, for clock distribution, long PCB runs and heavily loaded strobes.\n\nWhen a plain gate's fan-out runs out, the '37 is the drop-in answer without rethinking the logic.",
    "functionTable": {
      "inputHeaders": [
        "A",
        "B"
      ],
      "outputHeaders": [
        "Y"
      ],
      "rows": [
        {
          "inputs": [
            "L",
            "X"
          ],
          "outputs": [
            "H"
          ]
        },
        {
          "inputs": [
            "X",
            "L"
          ],
          "outputs": [
            "H"
          ]
        },
        {
          "inputs": [
            "H",
            "H"
          ],
          "outputs": [
            "L"
          ]
        }
      ],
      "note": "Per gate. Y = /(A·B)"
    }
  },
  {
    "slug": "74ls38",
    "id": "74LS38",
    "kind": "part",
    "category": "logic",
    "subcategory": "Logic gate",
    "technology": "TTL (Low-power Schottky)",
    "description": "Quad 2‑input NAND with open‑collector outputs",
    "partNumbers": [
      {
        "part": "74LS38",
        "manufacturer": "Generic"
      },
      {
        "part": "SN74LS38",
        "manufacturer": "Texas Instruments"
      },
      {
        "part": "DM74LS38",
        "manufacturer": "Fairchild"
      },
      {
        "part": "DM74LS38",
        "manufacturer": "National Semiconductor"
      },
      {
        "part": "F74LS38",
        "manufacturer": "Fairchild"
      },
      {
        "part": "MC74LS38",
        "manufacturer": "Motorola"
      },
      {
        "part": "MC74LS38",
        "manufacturer": "ON Semiconductor"
      },
      {
        "part": "N74LS38",
        "manufacturer": "Signetics"
      },
      {
        "part": "N74LS38",
        "manufacturer": "Philips"
      },
      {
        "part": "S74LS38",
        "manufacturer": "Signetics"
      },
      {
        "part": "AM74LS38",
        "manufacturer": "AMD"
      },
      {
        "part": "TC74LS38",
        "manufacturer": "Toshiba"
      },
      {
        "part": "HD74LS38",
        "manufacturer": "Hitachi"
      },
      {
        "part": "HD74LS38",
        "manufacturer": "Renesas"
      },
      {
        "part": "UPD74LS38",
        "manufacturer": "NEC"
      },
      {
        "part": "MB74LS38",
        "manufacturer": "Fujitsu"
      },
      {
        "part": "M74LS38",
        "manufacturer": "SGS-Thomson"
      },
      {
        "part": "M74LS38",
        "manufacturer": "STMicroelectronics"
      },
      {
        "part": "RM74LS38",
        "manufacturer": "Raytheon"
      },
      {
        "part": "CD74LS38",
        "manufacturer": "RCA"
      },
      {
        "part": "CD74LS38",
        "manufacturer": "Harris"
      }
    ],
    "era": "1970s-present",
    "pinCount": 14,
    "packages": [
      "DIP-14"
    ],
    "datasheets": [
      {
        "url": "https://www.ti.com/lit/ds/symlink/sn74ls38.pdf"
      },
      {
        "url": "https://www.futurlec.com/74LS/74LS38.shtml"
      },
      {
        "url": "https://www.alldatasheet.com/view.jsp?Searchword=74LS38"
      },
      {
        "url": "https://www.datasheetarchive.com/74LS38-datasheet.html"
      }
    ],
    "replacements": [
      {
        "part": "74LS37",
        "kind": "functional",
        "note": "totem-pole version"
      },
      {
        "part": "74HCT38",
        "kind": "drop-in",
        "note": "open-drain CMOS, TTL-compatible inputs"
      }
    ],
    "similarParts": "Similar: 74LS00 (totem‑pole), 74LS10 (3‑input)",
    "commonality": "M",
    "availability": "Digi‑Key/Mouser; eBay",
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
        "source": "hand-authored TTL reference (verify against datasheet)"
      },
      "functionTable": {
        "status": "unconfirmed",
        "confidence": "high",
        "source": "hand-authored from standard TTL function tables"
      },
      "replacements": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "hand-authored replacement guidance"
      }
    },
    "pinout": [
      "1A",
      "1B",
      "1Y",
      "2A",
      "2B",
      "2Y",
      "GND",
      "3Y",
      "3A",
      "3B",
      "4Y",
      "4A",
      "4B",
      "VCC"
    ],
    "specs": [
      {
        "label": "Supply voltage",
        "value": "5V"
      },
      {
        "label": "Era",
        "value": "1970s-present"
      },
      {
        "label": "Packages",
        "value": "DIP-14"
      }
    ],
    "simulatorDeviceId": "74LS38",
    "howItWorks": "Quad 2-input NAND buffer with open-collector outputs - the '37's drive with a bare-collector stage, the standard part for driving shared bus lines wired-AND style.\n\nThe outputs are open-collector: the gate can only pull its output low, so a pull-up resistor to VCC (typically 1–10 kΩ) is required for a valid high level. Several open-collector outputs may be tied together to form a wired-AND, and the pull-up may go to a voltage other than 5 V for level translation within the output's rating.",
    "functionTable": {
      "inputHeaders": [
        "A",
        "B"
      ],
      "outputHeaders": [
        "Y"
      ],
      "rows": [
        {
          "inputs": [
            "L",
            "X"
          ],
          "outputs": [
            "H"
          ]
        },
        {
          "inputs": [
            "X",
            "L"
          ],
          "outputs": [
            "H"
          ]
        },
        {
          "inputs": [
            "H",
            "H"
          ],
          "outputs": [
            "L"
          ]
        }
      ],
      "note": "Per gate. Y = /(A·B)"
    }
  },
  {
    "slug": "74ls40",
    "id": "74LS40",
    "kind": "part",
    "category": "logic",
    "subcategory": "Logic gate",
    "technology": "TTL (Low-power Schottky)",
    "description": "Dual 4‑input NAND with open‑collector outputs",
    "partNumbers": [
      {
        "part": "74LS40",
        "manufacturer": "Generic"
      },
      {
        "part": "SN74LS40",
        "manufacturer": "Texas Instruments"
      },
      {
        "part": "DM74LS40",
        "manufacturer": "Fairchild"
      },
      {
        "part": "DM74LS40",
        "manufacturer": "National Semiconductor"
      },
      {
        "part": "F74LS40",
        "manufacturer": "Fairchild"
      },
      {
        "part": "MC74LS40",
        "manufacturer": "Motorola"
      },
      {
        "part": "MC74LS40",
        "manufacturer": "ON Semiconductor"
      },
      {
        "part": "N74LS40",
        "manufacturer": "Signetics"
      },
      {
        "part": "N74LS40",
        "manufacturer": "Philips"
      },
      {
        "part": "S74LS40",
        "manufacturer": "Signetics"
      },
      {
        "part": "AM74LS40",
        "manufacturer": "AMD"
      },
      {
        "part": "TC74LS40",
        "manufacturer": "Toshiba"
      },
      {
        "part": "HD74LS40",
        "manufacturer": "Hitachi"
      },
      {
        "part": "HD74LS40",
        "manufacturer": "Renesas"
      },
      {
        "part": "UPD74LS40",
        "manufacturer": "NEC"
      },
      {
        "part": "MB74LS40",
        "manufacturer": "Fujitsu"
      },
      {
        "part": "M74LS40",
        "manufacturer": "SGS-Thomson"
      },
      {
        "part": "M74LS40",
        "manufacturer": "STMicroelectronics"
      },
      {
        "part": "RM74LS40",
        "manufacturer": "Raytheon"
      },
      {
        "part": "CD74LS40",
        "manufacturer": "RCA"
      },
      {
        "part": "CD74LS40",
        "manufacturer": "Harris"
      }
    ],
    "era": "1970s-present",
    "pinCount": 14,
    "packages": [
      "DIP-14"
    ],
    "datasheets": [
      {
        "url": "https://www.alldatasheet.com/view.jsp?Searchword=74LS40"
      },
      {
        "url": "https://www.datasheetarchive.com/74LS40-datasheet.html"
      }
    ],
    "replacements": [
      {
        "part": "74LS20",
        "kind": "functional",
        "note": "standard totem-pole dual 4-input NAND"
      },
      {
        "part": "74LS22",
        "kind": "functional",
        "note": "standard-drive open-collector version"
      }
    ],
    "similarParts": "Similar: 74LS20 (totem‑pole), 74LS22 (OC)",
    "commonality": "N",
    "availability": "Surplus/eBay",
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
        "source": "hand-authored TTL reference (verify against datasheet)"
      },
      "functionTable": {
        "status": "unconfirmed",
        "confidence": "high",
        "source": "hand-authored from standard TTL function tables"
      },
      "replacements": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "hand-authored replacement guidance"
      }
    },
    "pinout": [
      "1A",
      "1B",
      "NC",
      "1C",
      "1D",
      "1Y",
      "GND",
      "2Y",
      "2A",
      "2B",
      "NC",
      "2C",
      "2D",
      "VCC"
    ],
    "specs": [
      {
        "label": "Supply voltage",
        "value": "5V"
      },
      {
        "label": "Era",
        "value": "1970s-present"
      },
      {
        "label": "Packages",
        "value": "DIP-14"
      }
    ],
    "simulatorDeviceId": "74LS40",
    "howItWorks": "Dual 4-input NAND buffer with open-collector outputs: the '20's logic with buffer-grade drive and a bare-collector output.\n\nThe outputs are open-collector: the gate can only pull its output low, so a pull-up resistor to VCC (typically 1–10 kΩ) is required for a valid high level. Several open-collector outputs may be tied together to form a wired-AND, and the pull-up may go to a voltage other than 5 V for level translation within the output's rating.",
    "functionTable": {
      "inputHeaders": [
        "A1…A4"
      ],
      "outputHeaders": [
        "Y"
      ],
      "rows": [
        {
          "inputs": [
            "all H"
          ],
          "outputs": [
            "L"
          ]
        },
        {
          "inputs": [
            "any L"
          ],
          "outputs": [
            "H"
          ]
        }
      ],
      "note": "Y = /(A1·…·A4)"
    }
  },
  {
    "slug": "74ls42",
    "id": "74LS42",
    "kind": "part",
    "category": "logic",
    "subcategory": "Decoder",
    "technology": "TTL (Low-power Schottky)",
    "description": "BCD to Decimal Decoder (1-of-10)",
    "partNumbers": [
      {
        "part": "74LS42",
        "manufacturer": "Generic"
      },
      {
        "part": "SN74LS42",
        "manufacturer": "Texas Instruments"
      },
      {
        "part": "DM74LS42",
        "manufacturer": "Fairchild"
      },
      {
        "part": "DM74LS42",
        "manufacturer": "National Semiconductor"
      },
      {
        "part": "F74LS42",
        "manufacturer": "Fairchild"
      },
      {
        "part": "MC74LS42",
        "manufacturer": "Motorola"
      },
      {
        "part": "MC74LS42",
        "manufacturer": "ON Semiconductor"
      },
      {
        "part": "N74LS42",
        "manufacturer": "Signetics"
      },
      {
        "part": "N74LS42",
        "manufacturer": "Philips"
      },
      {
        "part": "S74LS42",
        "manufacturer": "Signetics"
      },
      {
        "part": "AM74LS42",
        "manufacturer": "AMD"
      },
      {
        "part": "TC74LS42",
        "manufacturer": "Toshiba"
      },
      {
        "part": "HD74LS42",
        "manufacturer": "Hitachi"
      },
      {
        "part": "HD74LS42",
        "manufacturer": "Renesas"
      },
      {
        "part": "UPD74LS42",
        "manufacturer": "NEC"
      },
      {
        "part": "MB74LS42",
        "manufacturer": "Fujitsu"
      },
      {
        "part": "M74LS42",
        "manufacturer": "SGS-Thomson"
      },
      {
        "part": "M74LS42",
        "manufacturer": "STMicroelectronics"
      },
      {
        "part": "RM74LS42",
        "manufacturer": "Raytheon"
      },
      {
        "part": "CD74LS42",
        "manufacturer": "RCA"
      },
      {
        "part": "CD74LS42",
        "manufacturer": "Harris"
      }
    ],
    "era": "1970s-present",
    "pinCount": 16,
    "packages": [
      "DIP-16"
    ],
    "datasheets": [
      {
        "url": "https://www.ti.com/lit/ds/symlink/sn74ls42.pdf"
      },
      {
        "url": "https://www.futurlec.com/74LS/74LS42.shtml"
      },
      {
        "url": "https://www.alldatasheet.com/view.jsp?Searchword=74LS42"
      },
      {
        "url": "https://www.datasheetarchive.com/74LS42-datasheet.html"
      }
    ],
    "replacements": [
      {
        "part": "74HCT42",
        "kind": "drop-in",
        "note": "CMOS, TTL-compatible inputs"
      },
      {
        "part": "74LS145",
        "kind": "functional",
        "note": "open-collector high-current version"
      },
      {
        "part": "74LS138",
        "kind": "functional",
        "note": "3-to-8 decoder covers 0-7 with enables"
      }
    ],
    "commonality": "N",
    "availability": "Check distributors",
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
        "source": "hand-authored TTL reference (verify against datasheet)"
      },
      "functionTable": {
        "status": "unconfirmed",
        "confidence": "high",
        "source": "hand-authored from standard TTL function tables"
      },
      "replacements": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "hand-authored replacement guidance"
      }
    },
    "pinout": [
      "0",
      "1",
      "2",
      "3",
      "4",
      "5",
      "6",
      "GND",
      "7",
      "8",
      "9",
      "D",
      "C",
      "B",
      "A",
      "VCC"
    ],
    "specs": [
      {
        "label": "Supply voltage",
        "value": "5V"
      },
      {
        "label": "Era",
        "value": "1970s-present"
      },
      {
        "label": "Packages",
        "value": "DIP-16"
      }
    ],
    "simulatorDeviceId": "74LS42",
    "howItWorks": "BCD-to-decimal decoder: the 4-bit input 0-9 pulls exactly one of ten active-low outputs low; inputs 10-15 leave all outputs high (no false decode).\n\nDrives decimal indicator lamps and selects one of ten circuits; the reject-invalid property also made it a handy 1-of-8 decoder with the top input as an enable.",
    "functionTable": {
      "inputHeaders": [
        "DCBA"
      ],
      "outputHeaders": [
        "/Y0../Y9"
      ],
      "rows": [
        {
          "inputs": [
            "0000-1001"
          ],
          "outputs": [
            "one low"
          ],
          "note": "output n for value n"
        },
        {
          "inputs": [
            "1010-1111"
          ],
          "outputs": [
            "all high"
          ],
          "note": "invalid codes rejected"
        }
      ]
    }
  },
  {
    "slug": "74ls43",
    "id": "74LS43",
    "kind": "part",
    "category": "logic",
    "subcategory": "Decoder",
    "technology": "TTL (Low-power Schottky)",
    "description": "Excess-3 to Decimal Decoder",
    "partNumbers": [
      {
        "part": "74LS43",
        "manufacturer": "Generic"
      },
      {
        "part": "SN74LS43",
        "manufacturer": "Texas Instruments"
      },
      {
        "part": "DM74LS43",
        "manufacturer": "Fairchild"
      },
      {
        "part": "DM74LS43",
        "manufacturer": "National Semiconductor"
      },
      {
        "part": "F74LS43",
        "manufacturer": "Fairchild"
      },
      {
        "part": "MC74LS43",
        "manufacturer": "Motorola"
      },
      {
        "part": "MC74LS43",
        "manufacturer": "ON Semiconductor"
      },
      {
        "part": "N74LS43",
        "manufacturer": "Signetics"
      },
      {
        "part": "N74LS43",
        "manufacturer": "Philips"
      },
      {
        "part": "S74LS43",
        "manufacturer": "Signetics"
      },
      {
        "part": "AM74LS43",
        "manufacturer": "AMD"
      },
      {
        "part": "TC74LS43",
        "manufacturer": "Toshiba"
      },
      {
        "part": "HD74LS43",
        "manufacturer": "Hitachi"
      },
      {
        "part": "HD74LS43",
        "manufacturer": "Renesas"
      },
      {
        "part": "UPD74LS43",
        "manufacturer": "NEC"
      },
      {
        "part": "MB74LS43",
        "manufacturer": "Fujitsu"
      },
      {
        "part": "M74LS43",
        "manufacturer": "SGS-Thomson"
      },
      {
        "part": "M74LS43",
        "manufacturer": "STMicroelectronics"
      },
      {
        "part": "RM74LS43",
        "manufacturer": "Raytheon"
      },
      {
        "part": "CD74LS43",
        "manufacturer": "RCA"
      },
      {
        "part": "CD74LS43",
        "manufacturer": "Harris"
      }
    ],
    "era": "1970s-present",
    "pinCount": 16,
    "packages": [
      "DIP-16"
    ],
    "datasheets": [
      {
        "url": "https://www.alldatasheet.com/view.jsp?Searchword=74LS43"
      },
      {
        "url": "https://www.datasheetarchive.com/74LS43-datasheet.html"
      }
    ],
    "replacements": [
      {
        "part": "74LS42",
        "kind": "functional",
        "note": "plain-BCD sibling"
      }
    ],
    "commonality": "N",
    "availability": "Check distributors",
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
        "source": "hand-authored TTL reference (verify against datasheet)"
      },
      "replacements": {
        "status": "unconfirmed",
        "confidence": "low",
        "source": "hand-authored replacement guidance"
      }
    },
    "pinout": [
      "0",
      "1",
      "2",
      "3",
      "4",
      "5",
      "6",
      "GND",
      "C/B/A",
      "D",
      "6",
      "7",
      "8",
      "9",
      "BI",
      "VCC"
    ],
    "specs": [
      {
        "label": "Supply voltage",
        "value": "5V"
      },
      {
        "label": "Era",
        "value": "1970s-present"
      },
      {
        "label": "Packages",
        "value": "DIP-16"
      }
    ],
    "simulatorDeviceId": "74LS43",
    "howItWorks": "Excess-3-to-decimal decoder: like the '42 but the input code is excess-3 (value + 3), a self-complementing BCD variant used by some early calculators and instruments. Valid codes 0011-1100 select one of ten active-low outputs.\n\nOnly met where excess-3 arithmetic survived; otherwise the '42 is the same machine on plain BCD."
  },
  {
    "slug": "74ls45",
    "id": "74LS45",
    "kind": "part",
    "category": "logic",
    "subcategory": "Decoder",
    "technology": "TTL (Low-power Schottky)",
    "description": "BCD to Decimal Decoder/Driver",
    "partNumbers": [
      {
        "part": "74LS45",
        "manufacturer": "Generic"
      },
      {
        "part": "SN74LS45",
        "manufacturer": "Texas Instruments"
      },
      {
        "part": "DM74LS45",
        "manufacturer": "Fairchild"
      },
      {
        "part": "DM74LS45",
        "manufacturer": "National Semiconductor"
      },
      {
        "part": "F74LS45",
        "manufacturer": "Fairchild"
      },
      {
        "part": "MC74LS45",
        "manufacturer": "Motorola"
      },
      {
        "part": "MC74LS45",
        "manufacturer": "ON Semiconductor"
      },
      {
        "part": "N74LS45",
        "manufacturer": "Signetics"
      },
      {
        "part": "N74LS45",
        "manufacturer": "Philips"
      },
      {
        "part": "S74LS45",
        "manufacturer": "Signetics"
      },
      {
        "part": "AM74LS45",
        "manufacturer": "AMD"
      },
      {
        "part": "TC74LS45",
        "manufacturer": "Toshiba"
      },
      {
        "part": "HD74LS45",
        "manufacturer": "Hitachi"
      },
      {
        "part": "HD74LS45",
        "manufacturer": "Renesas"
      },
      {
        "part": "UPD74LS45",
        "manufacturer": "NEC"
      },
      {
        "part": "MB74LS45",
        "manufacturer": "Fujitsu"
      },
      {
        "part": "M74LS45",
        "manufacturer": "SGS-Thomson"
      },
      {
        "part": "M74LS45",
        "manufacturer": "STMicroelectronics"
      },
      {
        "part": "RM74LS45",
        "manufacturer": "Raytheon"
      },
      {
        "part": "CD74LS45",
        "manufacturer": "RCA"
      },
      {
        "part": "CD74LS45",
        "manufacturer": "Harris"
      }
    ],
    "era": "1970s-present",
    "pinCount": 16,
    "packages": [
      "DIP-16"
    ],
    "datasheets": [
      {
        "url": "https://www.alldatasheet.com/view.jsp?Searchword=74LS45"
      },
      {
        "url": "https://www.datasheetarchive.com/74LS45-datasheet.html"
      }
    ],
    "replacements": [
      {
        "part": "74LS145",
        "kind": "functional",
        "note": "15 V open-collector sibling"
      },
      {
        "part": "74LS42",
        "kind": "functional",
        "note": "logic-level decoding only"
      }
    ],
    "commonality": "N",
    "availability": "Check distributors",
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
        "source": "hand-authored TTL reference (verify against datasheet)"
      },
      "replacements": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "hand-authored replacement guidance"
      }
    },
    "pinout": [
      "Y0",
      "Y1",
      "Y2",
      "Y3",
      "Y4",
      "Y5",
      "Y6",
      "GND",
      "Y7",
      "Y8",
      "Y9",
      "D",
      "C",
      "B",
      "A",
      "VCC"
    ],
    "specs": [
      {
        "label": "Supply voltage",
        "value": "5V"
      },
      {
        "label": "Era",
        "value": "1970s-present"
      },
      {
        "label": "Packages",
        "value": "DIP-16"
      }
    ],
    "simulatorDeviceId": "74LS45",
    "howItWorks": "BCD-to-decimal decoder/driver: '42 logic with high-current open-collector outputs (rated to 30 V, 80 mA) for driving lamps, relays and gas-discharge displays directly.\n\nThe muscle version - each selected output sinks real load current; the pull-up (or load) goes to the display's supply."
  },
  {
    "slug": "74ls46",
    "id": "74LS46",
    "kind": "part",
    "category": "logic",
    "subcategory": "Decoder",
    "technology": "TTL (Low-power Schottky)",
    "description": "BCD to 7-Segment Decoder (Open Collector, 30V)",
    "partNumbers": [
      {
        "part": "74LS46",
        "manufacturer": "Generic"
      },
      {
        "part": "SN74LS46",
        "manufacturer": "Texas Instruments"
      },
      {
        "part": "DM74LS46",
        "manufacturer": "Fairchild"
      },
      {
        "part": "DM74LS46",
        "manufacturer": "National Semiconductor"
      },
      {
        "part": "F74LS46",
        "manufacturer": "Fairchild"
      },
      {
        "part": "MC74LS46",
        "manufacturer": "Motorola"
      },
      {
        "part": "MC74LS46",
        "manufacturer": "ON Semiconductor"
      },
      {
        "part": "N74LS46",
        "manufacturer": "Signetics"
      },
      {
        "part": "N74LS46",
        "manufacturer": "Philips"
      },
      {
        "part": "S74LS46",
        "manufacturer": "Signetics"
      },
      {
        "part": "AM74LS46",
        "manufacturer": "AMD"
      },
      {
        "part": "TC74LS46",
        "manufacturer": "Toshiba"
      },
      {
        "part": "HD74LS46",
        "manufacturer": "Hitachi"
      },
      {
        "part": "HD74LS46",
        "manufacturer": "Renesas"
      },
      {
        "part": "UPD74LS46",
        "manufacturer": "NEC"
      },
      {
        "part": "MB74LS46",
        "manufacturer": "Fujitsu"
      },
      {
        "part": "M74LS46",
        "manufacturer": "SGS-Thomson"
      },
      {
        "part": "M74LS46",
        "manufacturer": "STMicroelectronics"
      },
      {
        "part": "RM74LS46",
        "manufacturer": "Raytheon"
      },
      {
        "part": "CD74LS46",
        "manufacturer": "RCA"
      },
      {
        "part": "CD74LS46",
        "manufacturer": "Harris"
      }
    ],
    "era": "1970s-present",
    "pinCount": 16,
    "packages": [
      "DIP-16"
    ],
    "datasheets": [
      {
        "url": "https://www.alldatasheet.com/view.jsp?Searchword=74LS46"
      },
      {
        "url": "https://www.datasheetarchive.com/74LS46-datasheet.html"
      }
    ],
    "replacements": [
      {
        "part": "74LS47",
        "kind": "drop-in",
        "note": "the common 15 V-rated version, same pinout and function"
      }
    ],
    "commonality": "N",
    "availability": "Check distributors",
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
        "source": "hand-authored TTL reference (verify against datasheet)"
      },
      "replacements": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "hand-authored replacement guidance"
      }
    },
    "pinout": [
      "B",
      "C",
      "LT",
      "BI/RBO",
      "RBI",
      "D",
      "A",
      "GND",
      "e",
      "d",
      "c",
      "b",
      "a",
      "g",
      "f",
      "VCC"
    ],
    "specs": [
      {
        "label": "Supply voltage",
        "value": "5V"
      },
      {
        "label": "Era",
        "value": "1970s-present"
      },
      {
        "label": "Packages",
        "value": "DIP-16"
      }
    ],
    "simulatorDeviceId": "74LS46",
    "howItWorks": "BCD-to-7-segment decoder/driver with 30 V open-collector outputs: decodes 0-9 into segment patterns for common-anode displays, with ripple-blanking (RBI//RBO) for leading-zero suppression, lamp test, and blanking input. The high output rating suits gas-discharge and high-voltage LED displays.\n\nSegment outputs pull low to light a segment through its resistor from the display anode supply."
  },
  {
    "slug": "74ls47",
    "id": "74LS47",
    "kind": "part",
    "category": "logic",
    "subcategory": "Decoder/driver",
    "technology": "TTL (Low-power Schottky)",
    "description": "BCD‑to‑7‑segment decoder/driver for common‑anode LEDs (open‑collector outputs)",
    "partNumbers": [
      {
        "part": "74LS47",
        "manufacturer": "Generic"
      },
      {
        "part": "SN74LS47",
        "manufacturer": "Texas Instruments"
      },
      {
        "part": "DM74LS47",
        "manufacturer": "Fairchild"
      },
      {
        "part": "DM74LS47",
        "manufacturer": "National Semiconductor"
      },
      {
        "part": "F74LS47",
        "manufacturer": "Fairchild"
      },
      {
        "part": "MC74LS47",
        "manufacturer": "Motorola"
      },
      {
        "part": "MC74LS47",
        "manufacturer": "ON Semiconductor"
      },
      {
        "part": "N74LS47",
        "manufacturer": "Signetics"
      },
      {
        "part": "N74LS47",
        "manufacturer": "Philips"
      },
      {
        "part": "S74LS47",
        "manufacturer": "Signetics"
      },
      {
        "part": "AM74LS47",
        "manufacturer": "AMD"
      },
      {
        "part": "TC74LS47",
        "manufacturer": "Toshiba"
      },
      {
        "part": "HD74LS47",
        "manufacturer": "Hitachi"
      },
      {
        "part": "HD74LS47",
        "manufacturer": "Renesas"
      },
      {
        "part": "UPD74LS47",
        "manufacturer": "NEC"
      },
      {
        "part": "MB74LS47",
        "manufacturer": "Fujitsu"
      },
      {
        "part": "M74LS47",
        "manufacturer": "SGS-Thomson"
      },
      {
        "part": "M74LS47",
        "manufacturer": "STMicroelectronics"
      },
      {
        "part": "RM74LS47",
        "manufacturer": "Raytheon"
      },
      {
        "part": "CD74LS47",
        "manufacturer": "RCA"
      },
      {
        "part": "CD74LS47",
        "manufacturer": "Harris"
      }
    ],
    "era": "1970s-present",
    "pinCount": 16,
    "packages": [
      "DIP-16"
    ],
    "datasheets": [
      {
        "url": "https://www.ti.com/lit/ds/symlink/sn74ls47.pdf"
      },
      {
        "url": "https://www.futurlec.com/74LS/74LS47.shtml"
      },
      {
        "url": "https://www.alldatasheet.com/view.jsp?Searchword=74LS47"
      },
      {
        "url": "https://www.datasheetarchive.com/74LS47-datasheet.html"
      }
    ],
    "replacements": [
      {
        "part": "74HCT47",
        "kind": "drop-in",
        "note": "CMOS version where available"
      },
      {
        "part": "74LS48",
        "kind": "functional",
        "note": "active-high outputs for common-cathode displays"
      },
      {
        "part": "CD4511",
        "kind": "modern",
        "note": "CMOS latch/decoder/driver for common-cathode"
      }
    ],
    "similarParts": "Similar: 74LS48 (common‑cathode variant), also 74HC4511 (CMOS latch/driver)",
    "commonality": "M",
    "availability": "Digi‑Key/Mouser; hobby suppliers",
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
        "source": "hand-authored TTL reference (verify against datasheet)"
      },
      "functionTable": {
        "status": "unconfirmed",
        "confidence": "high",
        "source": "hand-authored from standard TTL function tables"
      },
      "replacements": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "hand-authored replacement guidance"
      }
    },
    "pinout": [
      "B",
      "C",
      "LT",
      "BI/RBO",
      "RBI",
      "D",
      "A",
      "GND",
      "e",
      "d",
      "c",
      "b",
      "a",
      "g",
      "f",
      "VCC"
    ],
    "specs": [
      {
        "label": "Supply voltage",
        "value": "5V"
      },
      {
        "label": "Era",
        "value": "1970s-present"
      },
      {
        "label": "Packages",
        "value": "DIP-16"
      }
    ],
    "simulatorDeviceId": "74LS47",
    "howItWorks": "The classic BCD-to-7-segment decoder/driver for common-anode LED displays: active-low open-collector segment outputs sink current through the segment resistors. Decodes 0-9 (codes 10-15 draw the distinctive partial patterns), with /LT lamp test lighting all segments, /BI blanking everything, and RBI//RBO ripple-blanking chains that suppress leading zeros across multi-digit displays.\n\nOne '47 per digit (static drive) or one multiplexed across digits with the anodes switched - the standard seven-segment recipe of the era.",
    "functionTable": {
      "inputHeaders": [
        "/LT",
        "/BI",
        "DCBA"
      ],
      "outputHeaders": [
        "a..g"
      ],
      "rows": [
        {
          "inputs": [
            "L",
            "H",
            "X"
          ],
          "outputs": [
            "all on"
          ],
          "note": "lamp test"
        },
        {
          "inputs": [
            "H",
            "L",
            "X"
          ],
          "outputs": [
            "all off"
          ],
          "note": "blanked"
        },
        {
          "inputs": [
            "H",
            "H",
            "0-9"
          ],
          "outputs": [
            "digit pattern"
          ],
          "note": "active-low segments"
        }
      ]
    }
  },
  {
    "slug": "74ls48",
    "id": "74LS48",
    "kind": "part",
    "category": "logic",
    "subcategory": "Decoder/driver",
    "technology": "TTL (Low-power Schottky)",
    "description": "BCD‑to‑7‑segment decoder/driver (check display type/output polarity)",
    "partNumbers": [
      {
        "part": "74LS48",
        "manufacturer": "Generic"
      },
      {
        "part": "SN74LS48",
        "manufacturer": "Texas Instruments"
      },
      {
        "part": "DM74LS48",
        "manufacturer": "Fairchild"
      },
      {
        "part": "DM74LS48",
        "manufacturer": "National Semiconductor"
      },
      {
        "part": "F74LS48",
        "manufacturer": "Fairchild"
      },
      {
        "part": "MC74LS48",
        "manufacturer": "Motorola"
      },
      {
        "part": "MC74LS48",
        "manufacturer": "ON Semiconductor"
      },
      {
        "part": "N74LS48",
        "manufacturer": "Signetics"
      },
      {
        "part": "N74LS48",
        "manufacturer": "Philips"
      },
      {
        "part": "S74LS48",
        "manufacturer": "Signetics"
      },
      {
        "part": "AM74LS48",
        "manufacturer": "AMD"
      },
      {
        "part": "TC74LS48",
        "manufacturer": "Toshiba"
      },
      {
        "part": "HD74LS48",
        "manufacturer": "Hitachi"
      },
      {
        "part": "HD74LS48",
        "manufacturer": "Renesas"
      },
      {
        "part": "UPD74LS48",
        "manufacturer": "NEC"
      },
      {
        "part": "MB74LS48",
        "manufacturer": "Fujitsu"
      },
      {
        "part": "M74LS48",
        "manufacturer": "SGS-Thomson"
      },
      {
        "part": "M74LS48",
        "manufacturer": "STMicroelectronics"
      },
      {
        "part": "RM74LS48",
        "manufacturer": "Raytheon"
      },
      {
        "part": "CD74LS48",
        "manufacturer": "RCA"
      },
      {
        "part": "CD74LS48",
        "manufacturer": "Harris"
      }
    ],
    "era": "1970s-present",
    "pinCount": 16,
    "packages": [
      "DIP-16"
    ],
    "datasheets": [
      {
        "url": "https://www.futurlec.com/74LS/74LS48.shtml"
      },
      {
        "url": "https://www.alldatasheet.com/view.jsp?Searchword=74LS48"
      },
      {
        "url": "https://www.datasheetarchive.com/74LS48-datasheet.html"
      }
    ],
    "replacements": [
      {
        "part": "74LS248",
        "kind": "functional",
        "note": "same function, internal pull-up variant family"
      },
      {
        "part": "CD4511",
        "kind": "modern",
        "note": "latch + higher-drive common-cathode driver"
      },
      {
        "part": "74LS47",
        "kind": "functional",
        "note": "for common-anode displays instead"
      }
    ],
    "similarParts": "Similar: 74LS47; confirm common‑cathode vs anode and output drive",
    "commonality": "N",
    "availability": "Surplus/eBay; some distributors",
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
        "source": "hand-authored TTL reference (verify against datasheet)"
      },
      "replacements": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "hand-authored replacement guidance"
      }
    },
    "pinout": [
      "B",
      "C",
      "LT",
      "BI/RBO",
      "RBI",
      "D",
      "A",
      "GND",
      "e",
      "d",
      "c",
      "b",
      "a",
      "g",
      "f",
      "VCC"
    ],
    "specs": [
      {
        "label": "Supply voltage",
        "value": "5V"
      },
      {
        "label": "Era",
        "value": "1970s-present"
      },
      {
        "label": "Packages",
        "value": "DIP-16"
      }
    ],
    "simulatorDeviceId": "74LS48",
    "howItWorks": "BCD-to-7-segment decoder with active-HIGH outputs and internal pull-ups - the common-cathode counterpart of the '47, with the same lamp-test, blanking and ripple-blanking controls.\n\nIts outputs source only a few milliamps, so bright displays want external segment drivers; for direct common-cathode LED drive the CMOS CD4511 became the usual successor."
  },
  {
    "slug": "74ls49",
    "id": "74LS49",
    "kind": "part",
    "category": "logic",
    "subcategory": "Decoder",
    "technology": "TTL (Low-power Schottky)",
    "description": "BCD to 7-Segment Decoder (Open Collector)",
    "partNumbers": [
      {
        "part": "74LS49",
        "manufacturer": "Generic"
      },
      {
        "part": "SN74LS49",
        "manufacturer": "Texas Instruments"
      },
      {
        "part": "DM74LS49",
        "manufacturer": "Fairchild"
      },
      {
        "part": "DM74LS49",
        "manufacturer": "National Semiconductor"
      },
      {
        "part": "F74LS49",
        "manufacturer": "Fairchild"
      },
      {
        "part": "MC74LS49",
        "manufacturer": "Motorola"
      },
      {
        "part": "MC74LS49",
        "manufacturer": "ON Semiconductor"
      },
      {
        "part": "N74LS49",
        "manufacturer": "Signetics"
      },
      {
        "part": "N74LS49",
        "manufacturer": "Philips"
      },
      {
        "part": "S74LS49",
        "manufacturer": "Signetics"
      },
      {
        "part": "AM74LS49",
        "manufacturer": "AMD"
      },
      {
        "part": "TC74LS49",
        "manufacturer": "Toshiba"
      },
      {
        "part": "HD74LS49",
        "manufacturer": "Hitachi"
      },
      {
        "part": "HD74LS49",
        "manufacturer": "Renesas"
      },
      {
        "part": "UPD74LS49",
        "manufacturer": "NEC"
      },
      {
        "part": "MB74LS49",
        "manufacturer": "Fujitsu"
      },
      {
        "part": "M74LS49",
        "manufacturer": "SGS-Thomson"
      },
      {
        "part": "M74LS49",
        "manufacturer": "STMicroelectronics"
      },
      {
        "part": "RM74LS49",
        "manufacturer": "Raytheon"
      },
      {
        "part": "CD74LS49",
        "manufacturer": "RCA"
      },
      {
        "part": "CD74LS49",
        "manufacturer": "Harris"
      }
    ],
    "era": "1970s-present",
    "pinCount": 14,
    "packages": [
      "DIP-14"
    ],
    "datasheets": [
      {
        "url": "https://www.alldatasheet.com/view.jsp?Searchword=74LS49"
      },
      {
        "url": "https://www.datasheetarchive.com/74LS49-datasheet.html"
      }
    ],
    "replacements": [
      {
        "part": "74LS47",
        "kind": "functional",
        "note": "full-featured 16-pin common-anode driver"
      }
    ],
    "commonality": "N",
    "availability": "Check distributors",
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
        "source": "hand-authored TTL reference (verify against datasheet)"
      },
      "replacements": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "hand-authored replacement guidance"
      }
    },
    "pinout": [
      "B",
      "C",
      "BI",
      "D",
      "A",
      "e",
      "GND",
      "d",
      "c",
      "b",
      "a",
      "g",
      "f",
      "VCC"
    ],
    "specs": [
      {
        "label": "Supply voltage",
        "value": "5V"
      },
      {
        "label": "Era",
        "value": "1970s-present"
      },
      {
        "label": "Packages",
        "value": "DIP-14"
      }
    ],
    "simulatorDeviceId": "74LS49",
    "howItWorks": "BCD-to-7-segment decoder with open-collector outputs in a 14-pin package - the stripped version: blanking input only, no lamp test or ripple blanking.\n\nThe pin savings cost the display niceties; it appears where board space beat features."
  },
  {
    "slug": "74ls51",
    "id": "74LS51",
    "kind": "part",
    "category": "logic",
    "subcategory": "Logic gate",
    "technology": "TTL (Low-power Schottky)",
    "description": "AND‑OR‑INVERT (AOI) gate (2‑wide)",
    "partNumbers": [
      {
        "part": "74LS51",
        "manufacturer": "Generic"
      },
      {
        "part": "SN74LS51",
        "manufacturer": "Texas Instruments"
      },
      {
        "part": "DM74LS51",
        "manufacturer": "Fairchild"
      },
      {
        "part": "DM74LS51",
        "manufacturer": "National Semiconductor"
      },
      {
        "part": "F74LS51",
        "manufacturer": "Fairchild"
      },
      {
        "part": "MC74LS51",
        "manufacturer": "Motorola"
      },
      {
        "part": "MC74LS51",
        "manufacturer": "ON Semiconductor"
      },
      {
        "part": "N74LS51",
        "manufacturer": "Signetics"
      },
      {
        "part": "N74LS51",
        "manufacturer": "Philips"
      },
      {
        "part": "S74LS51",
        "manufacturer": "Signetics"
      },
      {
        "part": "AM74LS51",
        "manufacturer": "AMD"
      },
      {
        "part": "TC74LS51",
        "manufacturer": "Toshiba"
      },
      {
        "part": "HD74LS51",
        "manufacturer": "Hitachi"
      },
      {
        "part": "HD74LS51",
        "manufacturer": "Renesas"
      },
      {
        "part": "UPD74LS51",
        "manufacturer": "NEC"
      },
      {
        "part": "MB74LS51",
        "manufacturer": "Fujitsu"
      },
      {
        "part": "M74LS51",
        "manufacturer": "SGS-Thomson"
      },
      {
        "part": "M74LS51",
        "manufacturer": "STMicroelectronics"
      },
      {
        "part": "RM74LS51",
        "manufacturer": "Raytheon"
      },
      {
        "part": "CD74LS51",
        "manufacturer": "RCA"
      },
      {
        "part": "CD74LS51",
        "manufacturer": "Harris"
      }
    ],
    "era": "1970s-present",
    "pinCount": 14,
    "packages": [
      "DIP-14"
    ],
    "datasheets": [
      {
        "url": "https://www.ti.com/lit/ds/symlink/sn74ls51.pdf"
      },
      {
        "url": "https://www.futurlec.com/74LS/74LS51.shtml"
      },
      {
        "url": "https://www.alldatasheet.com/view.jsp?Searchword=74LS51"
      },
      {
        "url": "https://www.datasheetarchive.com/74LS51-datasheet.html"
      }
    ],
    "replacements": [
      {
        "part": "74LS54",
        "kind": "functional",
        "note": "4-wide AOI for bigger sum-of-products terms"
      },
      {
        "part": "74LS00",
        "kind": "functional",
        "note": "build the same function from discrete NANDs (slower, more packages)"
      }
    ],
    "similarParts": "Similar: 74LS54 (larger AOI), can replace small glue networks",
    "commonality": "N",
    "availability": "Surplus/eBay",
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
        "source": "hand-authored TTL reference (verify against datasheet)"
      },
      "functionTable": {
        "status": "unconfirmed",
        "confidence": "high",
        "source": "hand-authored from standard TTL function tables"
      },
      "replacements": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "hand-authored replacement guidance"
      }
    },
    "pinout": [
      "1A",
      "2A",
      "2B",
      "2C",
      "2D",
      "2Y",
      "GND",
      "1Y",
      "1B",
      "1C",
      "1D",
      "1E",
      "1F",
      "VCC"
    ],
    "specs": [
      {
        "label": "Supply voltage",
        "value": "5V"
      },
      {
        "label": "Era",
        "value": "1970s-present"
      },
      {
        "label": "Packages",
        "value": "DIP-14"
      }
    ],
    "simulatorDeviceId": "74LS51",
    "howItWorks": "AND-OR-INVERT gates: two independent sections, each computing /(AB + CD) (one section takes 3-and-2 inputs on some versions). The AND-OR-INVERT structure is a single TTL stage, so it is as fast as one gate even though it implements two levels of logic.\n\nAOI gates shine at 2:1 multiplexing (Y = /(A·S + B·/S)) and sum-of-products terms straight from Karnaugh maps - one '51 section replaces three discrete gates with less delay.",
    "functionTable": {
      "inputHeaders": [
        "A·B",
        "C·D"
      ],
      "outputHeaders": [
        "Y"
      ],
      "rows": [
        {
          "inputs": [
            "H",
            "X"
          ],
          "outputs": [
            "L"
          ]
        },
        {
          "inputs": [
            "X",
            "H"
          ],
          "outputs": [
            "L"
          ]
        },
        {
          "inputs": [
            "L",
            "L"
          ],
          "outputs": [
            "H"
          ]
        }
      ],
      "note": "Per section. Y = /(A·B + C·D); a product term is H when all its inputs are H"
    }
  },
  {
    "slug": "74ls54",
    "id": "74LS54",
    "kind": "part",
    "category": "logic",
    "subcategory": "Logic gate",
    "technology": "TTL (Low-power Schottky)",
    "description": "AND‑OR‑INVERT (AOI) gate (4‑wide)",
    "partNumbers": [
      {
        "part": "74LS54",
        "manufacturer": "Generic"
      },
      {
        "part": "SN74LS54",
        "manufacturer": "Texas Instruments"
      },
      {
        "part": "DM74LS54",
        "manufacturer": "Fairchild"
      },
      {
        "part": "DM74LS54",
        "manufacturer": "National Semiconductor"
      },
      {
        "part": "F74LS54",
        "manufacturer": "Fairchild"
      },
      {
        "part": "MC74LS54",
        "manufacturer": "Motorola"
      },
      {
        "part": "MC74LS54",
        "manufacturer": "ON Semiconductor"
      },
      {
        "part": "N74LS54",
        "manufacturer": "Signetics"
      },
      {
        "part": "N74LS54",
        "manufacturer": "Philips"
      },
      {
        "part": "S74LS54",
        "manufacturer": "Signetics"
      },
      {
        "part": "AM74LS54",
        "manufacturer": "AMD"
      },
      {
        "part": "TC74LS54",
        "manufacturer": "Toshiba"
      },
      {
        "part": "HD74LS54",
        "manufacturer": "Hitachi"
      },
      {
        "part": "HD74LS54",
        "manufacturer": "Renesas"
      },
      {
        "part": "UPD74LS54",
        "manufacturer": "NEC"
      },
      {
        "part": "MB74LS54",
        "manufacturer": "Fujitsu"
      },
      {
        "part": "M74LS54",
        "manufacturer": "SGS-Thomson"
      },
      {
        "part": "M74LS54",
        "manufacturer": "STMicroelectronics"
      },
      {
        "part": "RM74LS54",
        "manufacturer": "Raytheon"
      },
      {
        "part": "CD74LS54",
        "manufacturer": "RCA"
      },
      {
        "part": "CD74LS54",
        "manufacturer": "Harris"
      }
    ],
    "era": "1970s-present",
    "pinCount": 14,
    "packages": [
      "DIP-14"
    ],
    "datasheets": [
      {
        "url": "https://www.futurlec.com/74LS/74LS54.shtml"
      },
      {
        "url": "https://www.alldatasheet.com/view.jsp?Searchword=74LS54"
      },
      {
        "url": "https://www.datasheetarchive.com/74LS54-datasheet.html"
      }
    ],
    "replacements": [
      {
        "part": "74LS51",
        "kind": "functional",
        "note": "2-wide AOI for smaller expressions"
      },
      {
        "part": "GAL16V8",
        "kind": "modern",
        "note": "programmable logic absorbs arbitrary sum-of-products terms"
      }
    ],
    "similarParts": "Similar: 74LS51; reduces parts count in decode logic",
    "commonality": "N",
    "availability": "Surplus/eBay",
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
        "source": "hand-authored TTL reference (verify against datasheet)"
      },
      "replacements": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "hand-authored replacement guidance"
      }
    },
    "pinout": [
      "A",
      "B",
      "C",
      "D",
      "E",
      "Y",
      "GND",
      "NC",
      "F",
      "G",
      "H",
      "J",
      "K",
      "VCC"
    ],
    "specs": [
      {
        "label": "Supply voltage",
        "value": "5V"
      },
      {
        "label": "Era",
        "value": "1970s-present"
      },
      {
        "label": "Packages",
        "value": "DIP-14"
      }
    ],
    "simulatorDeviceId": "74LS54",
    "howItWorks": "A 4-wide AND-OR-INVERT gate: four AND terms (2-3 inputs each) ORed together and inverted, all in one TTL stage - Y = /(AB + CDE + FG + HIJ) style sum-of-products with a single gate delay.\n\nThe direct hardware form of a minimised Boolean expression; one '54 replaces a small forest of NANDs. Unused AND terms must be disabled by tying at least one of their inputs low."
  },
  {
    "slug": "74ls71",
    "id": "74LS71",
    "kind": "part",
    "category": "logic",
    "subcategory": "Flip-flop",
    "technology": "TTL (Low-power Schottky)",
    "description": "AND-Gated RS Master-Slave Flip-Flop",
    "partNumbers": [
      {
        "part": "74LS71",
        "manufacturer": "Generic"
      },
      {
        "part": "SN74LS71",
        "manufacturer": "Texas Instruments"
      },
      {
        "part": "DM74LS71",
        "manufacturer": "Fairchild"
      },
      {
        "part": "DM74LS71",
        "manufacturer": "National Semiconductor"
      },
      {
        "part": "F74LS71",
        "manufacturer": "Fairchild"
      },
      {
        "part": "MC74LS71",
        "manufacturer": "Motorola"
      },
      {
        "part": "MC74LS71",
        "manufacturer": "ON Semiconductor"
      },
      {
        "part": "N74LS71",
        "manufacturer": "Signetics"
      },
      {
        "part": "N74LS71",
        "manufacturer": "Philips"
      },
      {
        "part": "S74LS71",
        "manufacturer": "Signetics"
      },
      {
        "part": "AM74LS71",
        "manufacturer": "AMD"
      },
      {
        "part": "TC74LS71",
        "manufacturer": "Toshiba"
      },
      {
        "part": "HD74LS71",
        "manufacturer": "Hitachi"
      },
      {
        "part": "HD74LS71",
        "manufacturer": "Renesas"
      },
      {
        "part": "UPD74LS71",
        "manufacturer": "NEC"
      },
      {
        "part": "MB74LS71",
        "manufacturer": "Fujitsu"
      },
      {
        "part": "M74LS71",
        "manufacturer": "SGS-Thomson"
      },
      {
        "part": "M74LS71",
        "manufacturer": "STMicroelectronics"
      },
      {
        "part": "RM74LS71",
        "manufacturer": "Raytheon"
      },
      {
        "part": "CD74LS71",
        "manufacturer": "RCA"
      },
      {
        "part": "CD74LS71",
        "manufacturer": "Harris"
      }
    ],
    "era": "1970s-present",
    "pinCount": 14,
    "packages": [
      "DIP-14"
    ],
    "datasheets": [
      {
        "url": "https://www.alldatasheet.com/view.jsp?Searchword=74LS71"
      },
      {
        "url": "https://www.datasheetarchive.com/74LS71-datasheet.html"
      }
    ],
    "replacements": [
      {
        "part": "74LS72",
        "kind": "functional",
        "note": "the JK version - no forbidden input combination"
      },
      {
        "part": "74LS74",
        "kind": "functional",
        "note": "modern edge-triggered D practice"
      }
    ],
    "commonality": "N",
    "availability": "Check distributors",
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
        "source": "hand-authored TTL reference (verify against datasheet)"
      },
      "replacements": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "hand-authored replacement guidance"
      }
    },
    "pinout": [
      "NC",
      "NC",
      "J2",
      "Q",
      "QN",
      "K1",
      "GND",
      "CLR",
      "CLK",
      "K2",
      "K3",
      "J3",
      "J1",
      "VCC"
    ],
    "specs": [
      {
        "label": "Supply voltage",
        "value": "5V"
      },
      {
        "label": "Era",
        "value": "1970s-present"
      },
      {
        "label": "Packages",
        "value": "DIP-14"
      }
    ],
    "simulatorDeviceId": "74LS71",
    "howItWorks": "An R-S master-slave flip-flop whose set and reset inputs each pass through an input AND gate (three ANDed set inputs, three ANDed reset inputs), plus asynchronous preset. The master samples while the clock is high and transfers to the slave on the falling edge - classic master-slave pulse-triggered behaviour, not edge-triggering.\n\nA first-generation part: the gated inputs let simple decode terms set or clear a flag without external gates. In LS designs it survived mostly in legacy sockets; the S and R terms must not both be true when the clock falls."
  },
  {
    "slug": "74ls72",
    "id": "74LS72",
    "kind": "part",
    "category": "logic",
    "subcategory": "Flip-flop",
    "technology": "TTL (Low-power Schottky)",
    "description": "AND-Gated JK Master-Slave Flip-Flop",
    "partNumbers": [
      {
        "part": "74LS72",
        "manufacturer": "Generic"
      },
      {
        "part": "SN74LS72",
        "manufacturer": "Texas Instruments"
      },
      {
        "part": "DM74LS72",
        "manufacturer": "Fairchild"
      },
      {
        "part": "DM74LS72",
        "manufacturer": "National Semiconductor"
      },
      {
        "part": "F74LS72",
        "manufacturer": "Fairchild"
      },
      {
        "part": "MC74LS72",
        "manufacturer": "Motorola"
      },
      {
        "part": "MC74LS72",
        "manufacturer": "ON Semiconductor"
      },
      {
        "part": "N74LS72",
        "manufacturer": "Signetics"
      },
      {
        "part": "N74LS72",
        "manufacturer": "Philips"
      },
      {
        "part": "S74LS72",
        "manufacturer": "Signetics"
      },
      {
        "part": "AM74LS72",
        "manufacturer": "AMD"
      },
      {
        "part": "TC74LS72",
        "manufacturer": "Toshiba"
      },
      {
        "part": "HD74LS72",
        "manufacturer": "Hitachi"
      },
      {
        "part": "HD74LS72",
        "manufacturer": "Renesas"
      },
      {
        "part": "UPD74LS72",
        "manufacturer": "NEC"
      },
      {
        "part": "MB74LS72",
        "manufacturer": "Fujitsu"
      },
      {
        "part": "M74LS72",
        "manufacturer": "SGS-Thomson"
      },
      {
        "part": "M74LS72",
        "manufacturer": "STMicroelectronics"
      },
      {
        "part": "RM74LS72",
        "manufacturer": "Raytheon"
      },
      {
        "part": "CD74LS72",
        "manufacturer": "RCA"
      },
      {
        "part": "CD74LS72",
        "manufacturer": "Harris"
      }
    ],
    "era": "1970s-present",
    "pinCount": 14,
    "packages": [
      "DIP-14"
    ],
    "datasheets": [
      {
        "url": "https://www.alldatasheet.com/view.jsp?Searchword=74LS72"
      },
      {
        "url": "https://www.datasheetarchive.com/74LS72-datasheet.html"
      }
    ],
    "replacements": [
      {
        "part": "74LS73",
        "kind": "functional",
        "note": "dual JK, single J/K inputs - add an external AND if needed"
      },
      {
        "part": "74LS112",
        "kind": "functional",
        "note": "edge-triggered replacement practice"
      }
    ],
    "commonality": "N",
    "availability": "Check distributors",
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
        "source": "hand-authored TTL reference (verify against datasheet)"
      },
      "replacements": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "hand-authored replacement guidance"
      }
    },
    "pinout": [
      "NC",
      "NC",
      "J2",
      "Q",
      "QN",
      "K1",
      "GND",
      "PRE",
      "CLK",
      "K2",
      "K3",
      "J3",
      "J1",
      "VCC"
    ],
    "specs": [
      {
        "label": "Supply voltage",
        "value": "5V"
      },
      {
        "label": "Era",
        "value": "1970s-present"
      },
      {
        "label": "Packages",
        "value": "DIP-14"
      }
    ],
    "simulatorDeviceId": "74LS72",
    "howItWorks": "A single JK master-slave flip-flop with three ANDed J inputs, three ANDed K inputs, and asynchronous preset and clear. The effective J is the AND of J1·J2·J3 (likewise K), so decode terms feed the flop directly.\n\nMaster-slave pulse triggering means the master follows while the clock is high and the slave updates on the fall - so J and K must be stable for the whole clock-high period (the 'ones-catching' hazard). Edge-triggered successors made the '72 obsolete outside restorations."
  },
  {
    "slug": "74ls73",
    "id": "74LS73",
    "kind": "part",
    "category": "logic",
    "subcategory": "Flip‑flop",
    "technology": "TTL (Low-power Schottky)",
    "description": "Dual JK flip‑flop with clear",
    "partNumbers": [
      {
        "part": "74LS73",
        "manufacturer": "Generic"
      },
      {
        "part": "SN74LS73",
        "manufacturer": "Texas Instruments"
      },
      {
        "part": "DM74LS73",
        "manufacturer": "Fairchild"
      },
      {
        "part": "DM74LS73",
        "manufacturer": "National Semiconductor"
      },
      {
        "part": "F74LS73",
        "manufacturer": "Fairchild"
      },
      {
        "part": "MC74LS73",
        "manufacturer": "Motorola"
      },
      {
        "part": "MC74LS73",
        "manufacturer": "ON Semiconductor"
      },
      {
        "part": "N74LS73",
        "manufacturer": "Signetics"
      },
      {
        "part": "N74LS73",
        "manufacturer": "Philips"
      },
      {
        "part": "S74LS73",
        "manufacturer": "Signetics"
      },
      {
        "part": "AM74LS73",
        "manufacturer": "AMD"
      },
      {
        "part": "TC74LS73",
        "manufacturer": "Toshiba"
      },
      {
        "part": "HD74LS73",
        "manufacturer": "Hitachi"
      },
      {
        "part": "HD74LS73",
        "manufacturer": "Renesas"
      },
      {
        "part": "UPD74LS73",
        "manufacturer": "NEC"
      },
      {
        "part": "MB74LS73",
        "manufacturer": "Fujitsu"
      },
      {
        "part": "M74LS73",
        "manufacturer": "SGS-Thomson"
      },
      {
        "part": "M74LS73",
        "manufacturer": "STMicroelectronics"
      },
      {
        "part": "RM74LS73",
        "manufacturer": "Raytheon"
      },
      {
        "part": "CD74LS73",
        "manufacturer": "RCA"
      },
      {
        "part": "CD74LS73",
        "manufacturer": "Harris"
      }
    ],
    "era": "1970s-present",
    "pinCount": 14,
    "packages": [
      "DIP-14"
    ],
    "datasheets": [
      {
        "url": "https://www.futurlec.com/74LS/74LS73.shtml"
      },
      {
        "url": "https://www.alldatasheet.com/view.jsp?Searchword=74LS73"
      },
      {
        "url": "https://www.datasheetarchive.com/74LS73-datasheet.html"
      }
    ],
    "replacements": [
      {
        "part": "74LS107",
        "kind": "functional",
        "note": "same function, conventional corner power pins"
      },
      {
        "part": "74HCT73",
        "kind": "drop-in",
        "note": "CMOS version where available"
      }
    ],
    "similarParts": "Similar: 74LS76 (JK with preset+clear), 74LS74 (D‑FF)",
    "commonality": "N",
    "availability": "Surplus/eBay; some distributors",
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
        "source": "hand-authored TTL reference (verify against datasheet)"
      },
      "functionTable": {
        "status": "unconfirmed",
        "confidence": "high",
        "source": "hand-authored from standard TTL function tables"
      },
      "replacements": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "hand-authored replacement guidance"
      }
    },
    "pinout": [
      "1CLK",
      "1CLR",
      "1K",
      "VCC",
      "1Q",
      "1QB",
      "GND",
      "2Q",
      "2QB",
      "2J",
      "2K",
      "2CLR",
      "2CLK",
      "VCC"
    ],
    "specs": [
      {
        "label": "Supply voltage",
        "value": "5V"
      },
      {
        "label": "Era",
        "value": "1970s-present"
      },
      {
        "label": "Packages",
        "value": "DIP-14"
      }
    ],
    "simulatorDeviceId": "74LS73",
    "howItWorks": "Two JK flip-flops with individual clocks and active-low clears in the classic 14-pin '73 pinout (VCC on pin 4, GND on pin 11 - a common wiring trap). The LS version is negative-edge triggered.\n\nStandard JK behaviour per falling edge: hold, set, reset or toggle by J/K; clear forces Q low asynchronously. The toggle mode makes cascaded '73s the textbook asynchronous (ripple) counter.",
    "functionTable": {
      "inputHeaders": [
        "/CLR",
        "CLK",
        "J",
        "K"
      ],
      "outputHeaders": [
        "Q"
      ],
      "rows": [
        {
          "inputs": [
            "L",
            "X",
            "X",
            "X"
          ],
          "outputs": [
            "L"
          ],
          "note": "async clear"
        },
        {
          "inputs": [
            "H",
            "↓",
            "L",
            "L"
          ],
          "outputs": [
            "Qn"
          ],
          "note": "hold"
        },
        {
          "inputs": [
            "H",
            "↓",
            "H",
            "L"
          ],
          "outputs": [
            "H"
          ],
          "note": "set"
        },
        {
          "inputs": [
            "H",
            "↓",
            "L",
            "H"
          ],
          "outputs": [
            "L"
          ],
          "note": "reset"
        },
        {
          "inputs": [
            "H",
            "↓",
            "H",
            "H"
          ],
          "outputs": [
            "/Qn"
          ],
          "note": "toggle"
        }
      ]
    }
  },
  {
    "slug": "74ls74",
    "id": "74LS74",
    "kind": "part",
    "category": "logic",
    "subcategory": "Flip‑flop",
    "technology": "TTL (Low-power Schottky)",
    "description": "Dual D‑type positive‑edge flip‑flop (often '74LS74A')",
    "partNumbers": [
      {
        "part": "74LS74",
        "manufacturer": "Generic"
      },
      {
        "part": "SN74LS74",
        "manufacturer": "Texas Instruments"
      },
      {
        "part": "DM74LS74",
        "manufacturer": "Fairchild"
      },
      {
        "part": "DM74LS74",
        "manufacturer": "National Semiconductor"
      },
      {
        "part": "F74LS74",
        "manufacturer": "Fairchild"
      },
      {
        "part": "MC74LS74",
        "manufacturer": "Motorola"
      },
      {
        "part": "MC74LS74",
        "manufacturer": "ON Semiconductor"
      },
      {
        "part": "N74LS74",
        "manufacturer": "Signetics"
      },
      {
        "part": "N74LS74",
        "manufacturer": "Philips"
      },
      {
        "part": "S74LS74",
        "manufacturer": "Signetics"
      },
      {
        "part": "AM74LS74",
        "manufacturer": "AMD"
      },
      {
        "part": "TC74LS74",
        "manufacturer": "Toshiba"
      },
      {
        "part": "HD74LS74",
        "manufacturer": "Hitachi"
      },
      {
        "part": "HD74LS74",
        "manufacturer": "Renesas"
      },
      {
        "part": "UPD74LS74",
        "manufacturer": "NEC"
      },
      {
        "part": "MB74LS74",
        "manufacturer": "Fujitsu"
      },
      {
        "part": "M74LS74",
        "manufacturer": "SGS-Thomson"
      },
      {
        "part": "M74LS74",
        "manufacturer": "STMicroelectronics"
      },
      {
        "part": "RM74LS74",
        "manufacturer": "Raytheon"
      },
      {
        "part": "CD74LS74",
        "manufacturer": "RCA"
      },
      {
        "part": "CD74LS74",
        "manufacturer": "Harris"
      }
    ],
    "era": "1970s-present",
    "pinCount": 14,
    "packages": [
      "DIP-14"
    ],
    "datasheets": [
      {
        "url": "https://www.ti.com/lit/ds/symlink/sn74ls74a.pdf"
      },
      {
        "url": "https://www.futurlec.com/74LS/74LS74.shtml"
      },
      {
        "url": "https://www.alldatasheet.com/view.jsp?Searchword=74LS74"
      },
      {
        "url": "https://www.datasheetarchive.com/74LS74-datasheet.html"
      }
    ],
    "replacements": [
      {
        "part": "74HCT74",
        "kind": "drop-in",
        "note": "CMOS, TTL-compatible inputs"
      },
      {
        "part": "74HC74",
        "kind": "modern",
        "note": "CMOS thresholds"
      },
      {
        "part": "74LS175",
        "kind": "functional",
        "note": "four D flops with common clock/clear when independence is not needed"
      }
    ],
    "similarParts": "Similar: 74LS175 (quad D‑FF), 74HC74/74HCT74 CMOS; 'A' version typically improved specs",
    "commonality": "Y",
    "availability": "Digi‑Key/Mouser; kits",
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
        "source": "hand-authored TTL reference (verify against datasheet)"
      },
      "functionTable": {
        "status": "unconfirmed",
        "confidence": "high",
        "source": "hand-authored from standard TTL function tables"
      },
      "replacements": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "hand-authored replacement guidance"
      }
    },
    "pinout": [
      "1CLR",
      "1D",
      "1CLK",
      "1PRE",
      "1Q",
      "1QB",
      "GND",
      "2QB",
      "2Q",
      "2PRE",
      "2CLK",
      "2D",
      "2CLR",
      "VCC"
    ],
    "specs": [
      {
        "label": "Supply voltage",
        "value": "5V"
      },
      {
        "label": "Era",
        "value": "1970s-present"
      },
      {
        "label": "Packages",
        "value": "DIP-14"
      }
    ],
    "simulatorDeviceId": "74LS74",
    "howItWorks": "Two independent D-type flip-flops, each with its own clock, data, active-low preset and active-low clear - the fundamental storage element of TTL systems. On each rising clock edge, Q takes the value D held during the setup window (about 20 ns before the edge); between edges the output ignores D entirely.\n\nPreset and clear act asynchronously, overriding the clock (both low at once is the disallowed state - both outputs go high and the result on release is undefined). The '74 is everywhere in vintage hardware: synchronisers for async inputs, divide-by-two stages (tie /Q back to D), bus-request flags, and one half of nearly every handshake circuit.",
    "functionTable": {
      "inputHeaders": [
        "/PRE",
        "/CLR",
        "CLK",
        "D"
      ],
      "outputHeaders": [
        "Q"
      ],
      "rows": [
        {
          "inputs": [
            "L",
            "H",
            "X",
            "X"
          ],
          "outputs": [
            "H"
          ],
          "note": "async preset"
        },
        {
          "inputs": [
            "H",
            "L",
            "X",
            "X"
          ],
          "outputs": [
            "L"
          ],
          "note": "async clear"
        },
        {
          "inputs": [
            "H",
            "H",
            "↑",
            "H"
          ],
          "outputs": [
            "H"
          ]
        },
        {
          "inputs": [
            "H",
            "H",
            "↑",
            "L"
          ],
          "outputs": [
            "L"
          ]
        },
        {
          "inputs": [
            "H",
            "H",
            "L",
            "X"
          ],
          "outputs": [
            "Qn"
          ],
          "note": "hold"
        }
      ]
    }
  },
  {
    "slug": "74ls74a",
    "id": "74LS74A",
    "kind": "part",
    "category": "logic",
    "subcategory": "Flip‑flop",
    "technology": "TTL (Low-power Schottky)",
    "description": "Dual D‑type positive‑edge flip‑flop (common 'A' revision)",
    "partNumbers": [
      {
        "part": "74LS74A",
        "manufacturer": "Generic"
      },
      {
        "part": "SN74LS74A",
        "manufacturer": "Texas Instruments"
      },
      {
        "part": "DM74LS74A",
        "manufacturer": "Fairchild"
      },
      {
        "part": "DM74LS74A",
        "manufacturer": "National Semiconductor"
      },
      {
        "part": "F74LS74A",
        "manufacturer": "Fairchild"
      },
      {
        "part": "MC74LS74A",
        "manufacturer": "Motorola"
      },
      {
        "part": "MC74LS74A",
        "manufacturer": "ON Semiconductor"
      },
      {
        "part": "N74LS74A",
        "manufacturer": "Signetics"
      },
      {
        "part": "N74LS74A",
        "manufacturer": "Philips"
      },
      {
        "part": "S74LS74A",
        "manufacturer": "Signetics"
      },
      {
        "part": "AM74LS74A",
        "manufacturer": "AMD"
      },
      {
        "part": "TC74LS74A",
        "manufacturer": "Toshiba"
      },
      {
        "part": "HD74LS74A",
        "manufacturer": "Hitachi"
      },
      {
        "part": "HD74LS74A",
        "manufacturer": "Renesas"
      },
      {
        "part": "UPD74LS74A",
        "manufacturer": "NEC"
      },
      {
        "part": "MB74LS74A",
        "manufacturer": "Fujitsu"
      },
      {
        "part": "M74LS74A",
        "manufacturer": "SGS-Thomson"
      },
      {
        "part": "M74LS74A",
        "manufacturer": "STMicroelectronics"
      },
      {
        "part": "RM74LS74A",
        "manufacturer": "Raytheon"
      },
      {
        "part": "CD74LS74A",
        "manufacturer": "RCA"
      },
      {
        "part": "CD74LS74A",
        "manufacturer": "Harris"
      }
    ],
    "era": "1970s-present",
    "pinCount": 14,
    "packages": [
      "DIP-14"
    ],
    "datasheets": [
      {
        "url": "https://www.ti.com/lit/ds/symlink/sn74ls74a.pdf"
      },
      {
        "url": "https://www.alldatasheet.com/view.jsp?Searchword=74LS74A"
      },
      {
        "url": "https://www.datasheetarchive.com/74LS74A-datasheet.html"
      }
    ],
    "replacements": [
      {
        "part": "74LS74",
        "kind": "drop-in",
        "note": "pre-A part, identical function, slightly looser timing"
      },
      {
        "part": "74HCT74",
        "kind": "drop-in",
        "note": "CMOS, TTL-compatible inputs"
      }
    ],
    "similarParts": "Same function as 74LS74; 'A' typically improved characteristics; pin‑compatible",
    "commonality": "Y",
    "availability": "Digi‑Key/Mouser",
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
        "source": "hand-authored TTL reference (verify against datasheet)"
      },
      "functionTable": {
        "status": "unconfirmed",
        "confidence": "high",
        "source": "hand-authored from standard TTL function tables"
      },
      "replacements": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "hand-authored replacement guidance"
      }
    },
    "pinout": [
      "/1CLR",
      "1D",
      "1CLK",
      "/1PRE",
      "1Q",
      "/1Q",
      "GND",
      "/2Q",
      "2Q",
      "/2PRE",
      "2CLK",
      "2D",
      "/2CLR",
      "VCC"
    ],
    "specs": [
      {
        "label": "Supply voltage",
        "value": "5V"
      },
      {
        "label": "Era",
        "value": "1970s-present"
      },
      {
        "label": "Packages",
        "value": "DIP-14"
      }
    ],
    "howItWorks": "The 'A' revision of the dual D flip-flop - the version actually shipped for most of the LS era. Functionally identical to the 74LS74: positive-edge D capture, asynchronous active-low preset and clear per flop. The revision tightened timing (higher guaranteed clock rate, better setup/hold margins) without changing behaviour or pinout.\n\nTreat any 74LS74/74LS74A interchangeably in restoration work; datasheet timing for the A part is what most boards were designed against.",
    "functionTable": {
      "inputHeaders": [
        "/PRE",
        "/CLR",
        "CLK",
        "D"
      ],
      "outputHeaders": [
        "Q"
      ],
      "rows": [
        {
          "inputs": [
            "L",
            "H",
            "X",
            "X"
          ],
          "outputs": [
            "H"
          ],
          "note": "async preset"
        },
        {
          "inputs": [
            "H",
            "L",
            "X",
            "X"
          ],
          "outputs": [
            "L"
          ],
          "note": "async clear"
        },
        {
          "inputs": [
            "H",
            "H",
            "↑",
            "H"
          ],
          "outputs": [
            "H"
          ]
        },
        {
          "inputs": [
            "H",
            "H",
            "↑",
            "L"
          ],
          "outputs": [
            "L"
          ]
        },
        {
          "inputs": [
            "H",
            "H",
            "L",
            "X"
          ],
          "outputs": [
            "Qn"
          ],
          "note": "hold"
        }
      ]
    }
  },
  {
    "slug": "74ls75",
    "id": "74LS75",
    "kind": "part",
    "category": "logic",
    "subcategory": "Latch",
    "technology": "TTL (Low-power Schottky)",
    "description": "4‑bit transparent latch",
    "partNumbers": [
      {
        "part": "74LS75",
        "manufacturer": "Generic"
      },
      {
        "part": "SN74LS75",
        "manufacturer": "Texas Instruments"
      },
      {
        "part": "DM74LS75",
        "manufacturer": "Fairchild"
      },
      {
        "part": "DM74LS75",
        "manufacturer": "National Semiconductor"
      },
      {
        "part": "F74LS75",
        "manufacturer": "Fairchild"
      },
      {
        "part": "MC74LS75",
        "manufacturer": "Motorola"
      },
      {
        "part": "MC74LS75",
        "manufacturer": "ON Semiconductor"
      },
      {
        "part": "N74LS75",
        "manufacturer": "Signetics"
      },
      {
        "part": "N74LS75",
        "manufacturer": "Philips"
      },
      {
        "part": "S74LS75",
        "manufacturer": "Signetics"
      },
      {
        "part": "AM74LS75",
        "manufacturer": "AMD"
      },
      {
        "part": "TC74LS75",
        "manufacturer": "Toshiba"
      },
      {
        "part": "HD74LS75",
        "manufacturer": "Hitachi"
      },
      {
        "part": "HD74LS75",
        "manufacturer": "Renesas"
      },
      {
        "part": "UPD74LS75",
        "manufacturer": "NEC"
      },
      {
        "part": "MB74LS75",
        "manufacturer": "Fujitsu"
      },
      {
        "part": "M74LS75",
        "manufacturer": "SGS-Thomson"
      },
      {
        "part": "M74LS75",
        "manufacturer": "STMicroelectronics"
      },
      {
        "part": "RM74LS75",
        "manufacturer": "Raytheon"
      },
      {
        "part": "CD74LS75",
        "manufacturer": "RCA"
      },
      {
        "part": "CD74LS75",
        "manufacturer": "Harris"
      }
    ],
    "era": "1970s-present",
    "pinCount": 16,
    "packages": [
      "DIP-16"
    ],
    "datasheets": [
      {
        "url": "https://www.ti.com/lit/ds/symlink/sn74ls75.pdf"
      },
      {
        "url": "https://www.futurlec.com/74LS/74LS75.shtml"
      },
      {
        "url": "https://www.alldatasheet.com/view.jsp?Searchword=74LS75"
      },
      {
        "url": "https://www.datasheetarchive.com/74LS75-datasheet.html"
      }
    ],
    "replacements": [
      {
        "part": "74HCT75",
        "kind": "drop-in",
        "note": "CMOS version where available"
      },
      {
        "part": "74LS375",
        "kind": "functional",
        "note": "same latches, corner power pins"
      },
      {
        "part": "74LS373",
        "kind": "functional",
        "note": "octal, 3-state, single enable"
      }
    ],
    "similarParts": "Similar: 74LS373/374 (octal latches/FF with tri‑state), 74LS373 adds tri‑state outputs",
    "commonality": "M",
    "availability": "Digi‑Key/Mouser; eBay",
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
        "source": "hand-authored TTL reference (verify against datasheet)"
      },
      "functionTable": {
        "status": "unconfirmed",
        "confidence": "high",
        "source": "hand-authored from standard TTL function tables"
      },
      "replacements": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "hand-authored replacement guidance"
      }
    },
    "pinout": [
      "1Q",
      "1QB",
      "1D",
      "2D",
      "2QB",
      "2Q",
      "E12",
      "GND",
      "E34",
      "3Q",
      "3QB",
      "3D",
      "4D",
      "4QB",
      "4Q",
      "VCC"
    ],
    "specs": [
      {
        "label": "Supply voltage",
        "value": "5V"
      },
      {
        "label": "Era",
        "value": "1970s-present"
      },
      {
        "label": "Packages",
        "value": "DIP-16"
      }
    ],
    "simulatorDeviceId": "74LS75",
    "howItWorks": "Four transparent D latches in two pairs, each pair sharing an active-high enable; both Q and /Q are brought out (VCC on pin 5, GND on pin 12 - the classic mid-package power trap). While an enable is high, its latches follow their D inputs; on the falling enable they freeze.\n\nThe original TTL data latch: front-panel data capture, BCD digit holding ahead of 7-segment decoders ('47/'48 pair naturally), and bus-grab registers in pre-'373 designs.",
    "functionTable": {
      "inputHeaders": [
        "LE",
        "D"
      ],
      "outputHeaders": [
        "Q"
      ],
      "rows": [
        {
          "inputs": [
            "H",
            "H"
          ],
          "outputs": [
            "H"
          ],
          "note": "transparent"
        },
        {
          "inputs": [
            "H",
            "L"
          ],
          "outputs": [
            "L"
          ],
          "note": "transparent"
        },
        {
          "inputs": [
            "L",
            "X"
          ],
          "outputs": [
            "Qn"
          ],
          "note": "latched"
        }
      ]
    }
  },
  {
    "slug": "74ls76",
    "id": "74LS76",
    "kind": "part",
    "category": "logic",
    "subcategory": "Flip‑flop",
    "technology": "TTL (Low-power Schottky)",
    "description": "Dual JK flip‑flop with preset and clear",
    "partNumbers": [
      {
        "part": "74LS76",
        "manufacturer": "Generic"
      },
      {
        "part": "SN74LS76",
        "manufacturer": "Texas Instruments"
      },
      {
        "part": "DM74LS76",
        "manufacturer": "Fairchild"
      },
      {
        "part": "DM74LS76",
        "manufacturer": "National Semiconductor"
      },
      {
        "part": "F74LS76",
        "manufacturer": "Fairchild"
      },
      {
        "part": "MC74LS76",
        "manufacturer": "Motorola"
      },
      {
        "part": "MC74LS76",
        "manufacturer": "ON Semiconductor"
      },
      {
        "part": "N74LS76",
        "manufacturer": "Signetics"
      },
      {
        "part": "N74LS76",
        "manufacturer": "Philips"
      },
      {
        "part": "S74LS76",
        "manufacturer": "Signetics"
      },
      {
        "part": "AM74LS76",
        "manufacturer": "AMD"
      },
      {
        "part": "TC74LS76",
        "manufacturer": "Toshiba"
      },
      {
        "part": "HD74LS76",
        "manufacturer": "Hitachi"
      },
      {
        "part": "HD74LS76",
        "manufacturer": "Renesas"
      },
      {
        "part": "UPD74LS76",
        "manufacturer": "NEC"
      },
      {
        "part": "MB74LS76",
        "manufacturer": "Fujitsu"
      },
      {
        "part": "M74LS76",
        "manufacturer": "SGS-Thomson"
      },
      {
        "part": "M74LS76",
        "manufacturer": "STMicroelectronics"
      },
      {
        "part": "RM74LS76",
        "manufacturer": "Raytheon"
      },
      {
        "part": "CD74LS76",
        "manufacturer": "RCA"
      },
      {
        "part": "CD74LS76",
        "manufacturer": "Harris"
      }
    ],
    "era": "1970s-present",
    "pinCount": 16,
    "packages": [
      "DIP-16"
    ],
    "datasheets": [
      {
        "url": "https://www.futurlec.com/74LS/74LS76.shtml"
      },
      {
        "url": "https://www.alldatasheet.com/view.jsp?Searchword=74LS76"
      },
      {
        "url": "https://www.datasheetarchive.com/74LS76-datasheet.html"
      }
    ],
    "replacements": [
      {
        "part": "74LS112",
        "kind": "functional",
        "note": "same features, conventional 16-pin corner power pinout"
      },
      {
        "part": "74HCT76",
        "kind": "drop-in",
        "note": "CMOS version where available"
      }
    ],
    "similarParts": "Similar: 74LS73 (clear only), 74LS74 (D‑FF)",
    "commonality": "N",
    "availability": "Surplus/eBay",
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
        "source": "hand-authored TTL reference (verify against datasheet)"
      },
      "functionTable": {
        "status": "unconfirmed",
        "confidence": "high",
        "source": "hand-authored from standard TTL function tables"
      },
      "replacements": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "hand-authored replacement guidance"
      }
    },
    "pinout": [
      "1CLK",
      "1PRE",
      "1CLR",
      "1J",
      "VCC",
      "1KB",
      "1QB",
      "GND",
      "2Q",
      "2QB",
      "2KB",
      "2J",
      "2CLR",
      "2PRE",
      "2CLK",
      "VCC"
    ],
    "specs": [
      {
        "label": "Supply voltage",
        "value": "5V"
      },
      {
        "label": "Era",
        "value": "1970s-present"
      },
      {
        "label": "Packages",
        "value": "DIP-16"
      }
    ],
    "simulatorDeviceId": "74LS76",
    "howItWorks": "Two JK flip-flops, each with asynchronous active-low preset AND clear, in a 16-pin package (again with mid-package power pins: VCC 5, GND 13). LS parts trigger on the falling clock edge.\n\nThe full JK: initialise either direction, then hold/set/reset/toggle per edge. Its extra pins over the '73 buy the presets - handy for loading a known one into a control flag at power-up.",
    "functionTable": {
      "inputHeaders": [
        "/PRE",
        "/CLR",
        "CLK",
        "J",
        "K"
      ],
      "outputHeaders": [
        "Q"
      ],
      "rows": [
        {
          "inputs": [
            "L",
            "H",
            "X",
            "X",
            "X"
          ],
          "outputs": [
            "H"
          ],
          "note": "async preset"
        },
        {
          "inputs": [
            "H",
            "L",
            "X",
            "X",
            "X"
          ],
          "outputs": [
            "L"
          ],
          "note": "async clear"
        },
        {
          "inputs": [
            "H",
            "H",
            "↓",
            "L",
            "L"
          ],
          "outputs": [
            "Qn"
          ],
          "note": "hold"
        },
        {
          "inputs": [
            "H",
            "H",
            "↓",
            "H",
            "L"
          ],
          "outputs": [
            "H"
          ],
          "note": "set"
        },
        {
          "inputs": [
            "H",
            "H",
            "↓",
            "L",
            "H"
          ],
          "outputs": [
            "L"
          ],
          "note": "reset"
        },
        {
          "inputs": [
            "H",
            "H",
            "↓",
            "H",
            "H"
          ],
          "outputs": [
            "/Qn"
          ],
          "note": "toggle"
        }
      ]
    }
  },
  {
    "slug": "74ls77",
    "id": "74LS77",
    "kind": "part",
    "category": "logic",
    "subcategory": "Latch",
    "technology": "TTL (Low-power Schottky)",
    "description": "Quad Bistable Latch",
    "partNumbers": [
      {
        "part": "74LS77",
        "manufacturer": "Generic"
      },
      {
        "part": "SN74LS77",
        "manufacturer": "Texas Instruments"
      },
      {
        "part": "DM74LS77",
        "manufacturer": "Fairchild"
      },
      {
        "part": "DM74LS77",
        "manufacturer": "National Semiconductor"
      },
      {
        "part": "F74LS77",
        "manufacturer": "Fairchild"
      },
      {
        "part": "MC74LS77",
        "manufacturer": "Motorola"
      },
      {
        "part": "MC74LS77",
        "manufacturer": "ON Semiconductor"
      },
      {
        "part": "N74LS77",
        "manufacturer": "Signetics"
      },
      {
        "part": "N74LS77",
        "manufacturer": "Philips"
      },
      {
        "part": "S74LS77",
        "manufacturer": "Signetics"
      },
      {
        "part": "AM74LS77",
        "manufacturer": "AMD"
      },
      {
        "part": "TC74LS77",
        "manufacturer": "Toshiba"
      },
      {
        "part": "HD74LS77",
        "manufacturer": "Hitachi"
      },
      {
        "part": "HD74LS77",
        "manufacturer": "Renesas"
      },
      {
        "part": "UPD74LS77",
        "manufacturer": "NEC"
      },
      {
        "part": "MB74LS77",
        "manufacturer": "Fujitsu"
      },
      {
        "part": "M74LS77",
        "manufacturer": "SGS-Thomson"
      },
      {
        "part": "M74LS77",
        "manufacturer": "STMicroelectronics"
      },
      {
        "part": "RM74LS77",
        "manufacturer": "Raytheon"
      },
      {
        "part": "CD74LS77",
        "manufacturer": "RCA"
      },
      {
        "part": "CD74LS77",
        "manufacturer": "Harris"
      }
    ],
    "era": "1970s-present",
    "pinCount": 14,
    "packages": [
      "DIP-14"
    ],
    "datasheets": [
      {
        "url": "https://www.alldatasheet.com/view.jsp?Searchword=74LS77"
      },
      {
        "url": "https://www.datasheetarchive.com/74LS77-datasheet.html"
      }
    ],
    "replacements": [
      {
        "part": "74LS75",
        "kind": "functional",
        "note": "adds /Q outputs, 16 pins"
      },
      {
        "part": "74LS375",
        "kind": "functional",
        "note": "corner-power quad latch"
      }
    ],
    "commonality": "N",
    "availability": "Check distributors",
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
        "source": "hand-authored TTL reference (verify against datasheet)"
      },
      "functionTable": {
        "status": "unconfirmed",
        "confidence": "high",
        "source": "hand-authored from standard TTL function tables"
      },
      "replacements": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "hand-authored replacement guidance"
      }
    },
    "pinout": [
      "1D",
      "2D",
      "3G",
      "4G",
      "4Q",
      "4D",
      "GND",
      "NC",
      "3D",
      "3Q",
      "2Q",
      "1Q",
      "1G",
      "VCC"
    ],
    "specs": [
      {
        "label": "Supply voltage",
        "value": "5V"
      },
      {
        "label": "Era",
        "value": "1970s-present"
      },
      {
        "label": "Packages",
        "value": "DIP-14"
      }
    ],
    "simulatorDeviceId": "74LS77",
    "howItWorks": "Four transparent D latches in two enable-paired groups - electrically the '75 minus the /Q outputs, which lets it fit 14 pins. While an enable is high its latches are transparent; low, they hold.\n\nA space-saver where only true outputs matter; otherwise the '75 is the same latch with complements.",
    "functionTable": {
      "inputHeaders": [
        "LE",
        "D"
      ],
      "outputHeaders": [
        "Q"
      ],
      "rows": [
        {
          "inputs": [
            "H",
            "H"
          ],
          "outputs": [
            "H"
          ],
          "note": "transparent"
        },
        {
          "inputs": [
            "H",
            "L"
          ],
          "outputs": [
            "L"
          ],
          "note": "transparent"
        },
        {
          "inputs": [
            "L",
            "X"
          ],
          "outputs": [
            "Qn"
          ],
          "note": "latched"
        }
      ]
    }
  },
  {
    "slug": "74ls78",
    "id": "74LS78",
    "kind": "part",
    "category": "logic",
    "subcategory": "Flip-flop",
    "technology": "TTL (Low-power Schottky)",
    "description": "Dual JK Flip-Flops with Common Clock and Clear",
    "partNumbers": [
      {
        "part": "74LS78",
        "manufacturer": "Generic"
      },
      {
        "part": "SN74LS78",
        "manufacturer": "Texas Instruments"
      },
      {
        "part": "DM74LS78",
        "manufacturer": "Fairchild"
      },
      {
        "part": "DM74LS78",
        "manufacturer": "National Semiconductor"
      },
      {
        "part": "F74LS78",
        "manufacturer": "Fairchild"
      },
      {
        "part": "MC74LS78",
        "manufacturer": "Motorola"
      },
      {
        "part": "MC74LS78",
        "manufacturer": "ON Semiconductor"
      },
      {
        "part": "N74LS78",
        "manufacturer": "Signetics"
      },
      {
        "part": "N74LS78",
        "manufacturer": "Philips"
      },
      {
        "part": "S74LS78",
        "manufacturer": "Signetics"
      },
      {
        "part": "AM74LS78",
        "manufacturer": "AMD"
      },
      {
        "part": "TC74LS78",
        "manufacturer": "Toshiba"
      },
      {
        "part": "HD74LS78",
        "manufacturer": "Hitachi"
      },
      {
        "part": "HD74LS78",
        "manufacturer": "Renesas"
      },
      {
        "part": "UPD74LS78",
        "manufacturer": "NEC"
      },
      {
        "part": "MB74LS78",
        "manufacturer": "Fujitsu"
      },
      {
        "part": "M74LS78",
        "manufacturer": "SGS-Thomson"
      },
      {
        "part": "M74LS78",
        "manufacturer": "STMicroelectronics"
      },
      {
        "part": "RM74LS78",
        "manufacturer": "Raytheon"
      },
      {
        "part": "CD74LS78",
        "manufacturer": "RCA"
      },
      {
        "part": "CD74LS78",
        "manufacturer": "Harris"
      }
    ],
    "era": "1970s-present",
    "pinCount": 14,
    "packages": [
      "DIP-14"
    ],
    "datasheets": [
      {
        "url": "https://www.alldatasheet.com/view.jsp?Searchword=74LS78"
      },
      {
        "url": "https://www.datasheetarchive.com/74LS78-datasheet.html"
      }
    ],
    "replacements": [
      {
        "part": "74LS76",
        "kind": "functional",
        "note": "independent clocks and clears"
      },
      {
        "part": "74LS114",
        "kind": "functional",
        "note": "very similar pooled-control dual JK"
      }
    ],
    "commonality": "N",
    "availability": "Check distributors",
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
        "source": "hand-authored TTL reference (verify against datasheet)"
      },
      "functionTable": {
        "status": "unconfirmed",
        "confidence": "high",
        "source": "hand-authored from standard TTL function tables"
      },
      "replacements": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "hand-authored replacement guidance"
      }
    },
    "pinout": [
      "1K",
      "1Q",
      "1QN",
      "1J",
      "NC",
      "NC",
      "GND",
      "2J",
      "2QN",
      "2Q",
      "2K",
      "CLK",
      "CLR",
      "VCC"
    ],
    "specs": [
      {
        "label": "Supply voltage",
        "value": "5V"
      },
      {
        "label": "Era",
        "value": "1970s-present"
      },
      {
        "label": "Packages",
        "value": "DIP-14"
      }
    ],
    "simulatorDeviceId": "74LS78",
    "howItWorks": "Two JK flip-flops sharing a common clock and common active-low clear, with individual presets, in 14 pins - the pin-pooled sibling of the '76 (as the '114 is to the '112, in a different pinout lineage).\n\nBoth flops step on the same falling edge, so the '78 suits paired control bits and two-bit shift/toggle stages initialised together.",
    "functionTable": {
      "inputHeaders": [
        "/PRE",
        "/CLR",
        "CLK",
        "J",
        "K"
      ],
      "outputHeaders": [
        "Q"
      ],
      "rows": [
        {
          "inputs": [
            "L",
            "H",
            "X",
            "X",
            "X"
          ],
          "outputs": [
            "H"
          ],
          "note": "async preset"
        },
        {
          "inputs": [
            "H",
            "L",
            "X",
            "X",
            "X"
          ],
          "outputs": [
            "L"
          ],
          "note": "async clear"
        },
        {
          "inputs": [
            "H",
            "H",
            "↓",
            "L",
            "L"
          ],
          "outputs": [
            "Qn"
          ],
          "note": "hold"
        },
        {
          "inputs": [
            "H",
            "H",
            "↓",
            "H",
            "L"
          ],
          "outputs": [
            "H"
          ],
          "note": "set"
        },
        {
          "inputs": [
            "H",
            "H",
            "↓",
            "L",
            "H"
          ],
          "outputs": [
            "L"
          ],
          "note": "reset"
        },
        {
          "inputs": [
            "H",
            "H",
            "↓",
            "H",
            "H"
          ],
          "outputs": [
            "/Qn"
          ],
          "note": "toggle"
        }
      ]
    }
  },
  {
    "slug": "74ls82",
    "id": "74LS82",
    "kind": "part",
    "category": "logic",
    "subcategory": "Adder",
    "technology": "TTL (Low-power Schottky)",
    "description": "2-Bit Binary Full Adder",
    "partNumbers": [
      {
        "part": "74LS82",
        "manufacturer": "Generic"
      },
      {
        "part": "SN74LS82",
        "manufacturer": "Texas Instruments"
      },
      {
        "part": "DM74LS82",
        "manufacturer": "Fairchild"
      },
      {
        "part": "DM74LS82",
        "manufacturer": "National Semiconductor"
      },
      {
        "part": "F74LS82",
        "manufacturer": "Fairchild"
      },
      {
        "part": "MC74LS82",
        "manufacturer": "Motorola"
      },
      {
        "part": "MC74LS82",
        "manufacturer": "ON Semiconductor"
      },
      {
        "part": "N74LS82",
        "manufacturer": "Signetics"
      },
      {
        "part": "N74LS82",
        "manufacturer": "Philips"
      },
      {
        "part": "S74LS82",
        "manufacturer": "Signetics"
      },
      {
        "part": "AM74LS82",
        "manufacturer": "AMD"
      },
      {
        "part": "TC74LS82",
        "manufacturer": "Toshiba"
      },
      {
        "part": "HD74LS82",
        "manufacturer": "Hitachi"
      },
      {
        "part": "HD74LS82",
        "manufacturer": "Renesas"
      },
      {
        "part": "UPD74LS82",
        "manufacturer": "NEC"
      },
      {
        "part": "MB74LS82",
        "manufacturer": "Fujitsu"
      },
      {
        "part": "M74LS82",
        "manufacturer": "SGS-Thomson"
      },
      {
        "part": "M74LS82",
        "manufacturer": "STMicroelectronics"
      },
      {
        "part": "RM74LS82",
        "manufacturer": "Raytheon"
      },
      {
        "part": "CD74LS82",
        "manufacturer": "RCA"
      },
      {
        "part": "CD74LS82",
        "manufacturer": "Harris"
      }
    ],
    "era": "1970s-present",
    "pinCount": 14,
    "packages": [
      "DIP-14"
    ],
    "datasheets": [
      {
        "url": "https://www.alldatasheet.com/view.jsp?Searchword=74LS82"
      },
      {
        "url": "https://www.datasheetarchive.com/74LS82-datasheet.html"
      }
    ],
    "replacements": [
      {
        "part": "74LS283",
        "kind": "functional",
        "note": "4-bit adder, the standard choice"
      }
    ],
    "commonality": "N",
    "availability": "Check distributors",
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
        "source": "hand-authored TTL reference (verify against datasheet)"
      },
      "replacements": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "hand-authored replacement guidance"
      }
    },
    "pinout": [
      "B2",
      "A2",
      "S2",
      "B3",
      "A3",
      "S3",
      "GND",
      "NC",
      "C3",
      "S1",
      "B1",
      "A1",
      "C0",
      "VCC"
    ],
    "specs": [
      {
        "label": "Supply voltage",
        "value": "5V"
      },
      {
        "label": "Era",
        "value": "1970s-present"
      },
      {
        "label": "Packages",
        "value": "DIP-14"
      }
    ],
    "simulatorDeviceId": "74LS82",
    "howItWorks": "2-bit binary full adder: adds two 2-bit operands plus carry-in, producing two sum bits and carry-out with internal look-ahead across the pair.\n\nAn early stepping stone to the 4-bit '83/'283; met mostly in vintage arithmetic boards."
  },
  {
    "slug": "74ls83",
    "id": "74LS83",
    "kind": "part",
    "category": "logic",
    "subcategory": "Adder",
    "technology": "TTL (Low-power Schottky)",
    "description": "4‑bit binary full adder (early TTL)",
    "partNumbers": [
      {
        "part": "74LS83",
        "manufacturer": "Generic"
      },
      {
        "part": "SN74LS83",
        "manufacturer": "Texas Instruments"
      },
      {
        "part": "DM74LS83",
        "manufacturer": "Fairchild"
      },
      {
        "part": "DM74LS83",
        "manufacturer": "National Semiconductor"
      },
      {
        "part": "F74LS83",
        "manufacturer": "Fairchild"
      },
      {
        "part": "MC74LS83",
        "manufacturer": "Motorola"
      },
      {
        "part": "MC74LS83",
        "manufacturer": "ON Semiconductor"
      },
      {
        "part": "N74LS83",
        "manufacturer": "Signetics"
      },
      {
        "part": "N74LS83",
        "manufacturer": "Philips"
      },
      {
        "part": "S74LS83",
        "manufacturer": "Signetics"
      },
      {
        "part": "AM74LS83",
        "manufacturer": "AMD"
      },
      {
        "part": "TC74LS83",
        "manufacturer": "Toshiba"
      },
      {
        "part": "HD74LS83",
        "manufacturer": "Hitachi"
      },
      {
        "part": "HD74LS83",
        "manufacturer": "Renesas"
      },
      {
        "part": "UPD74LS83",
        "manufacturer": "NEC"
      },
      {
        "part": "MB74LS83",
        "manufacturer": "Fujitsu"
      },
      {
        "part": "M74LS83",
        "manufacturer": "SGS-Thomson"
      },
      {
        "part": "M74LS83",
        "manufacturer": "STMicroelectronics"
      },
      {
        "part": "RM74LS83",
        "manufacturer": "Raytheon"
      },
      {
        "part": "CD74LS83",
        "manufacturer": "RCA"
      },
      {
        "part": "CD74LS83",
        "manufacturer": "Harris"
      }
    ],
    "era": "1970s-present",
    "pinCount": 16,
    "packages": [
      "DIP-16"
    ],
    "datasheets": [
      {
        "url": "https://www.futurlec.com/74LS/74LS83.shtml"
      },
      {
        "url": "https://www.alldatasheet.com/view.jsp?Searchword=74LS83"
      },
      {
        "url": "https://www.datasheetarchive.com/74LS83-datasheet.html"
      }
    ],
    "replacements": [
      {
        "part": "74LS283",
        "kind": "drop-in",
        "note": "identical function, corner power pins - preferred"
      },
      {
        "part": "74HCT283",
        "kind": "modern",
        "note": "CMOS version of the '283"
      }
    ],
    "similarParts": "Similar: 74LS283 (improved 4‑bit adder)",
    "commonality": "N",
    "availability": "Surplus/eBay",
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
        "source": "hand-authored TTL reference (verify against datasheet)"
      },
      "functionTable": {
        "status": "unconfirmed",
        "confidence": "high",
        "source": "hand-authored from standard TTL function tables"
      },
      "replacements": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "hand-authored replacement guidance"
      }
    },
    "pinout": [
      "A4",
      "S3",
      "A3",
      "B3",
      "S2",
      "B2",
      "A2",
      "GND",
      "A1",
      "B1",
      "S1",
      "C0",
      "C4",
      "S4",
      "B4",
      "VCC"
    ],
    "specs": [
      {
        "label": "Supply voltage",
        "value": "5V"
      },
      {
        "label": "Era",
        "value": "1970s-present"
      },
      {
        "label": "Packages",
        "value": "DIP-16"
      }
    ],
    "simulatorDeviceId": "74LS83",
    "howItWorks": "4-bit binary full adder with fast internal carry: adds A3-A0, B3-B0 and carry-in to give a 4-bit sum and carry-out. Power pins sit mid-package (VCC 5, GND 12) - the classic '83 wiring trap; the '283 is the same adder re-pinned to the corners.\n\nCascade carry-out to carry-in for wider words. Subtraction is add-the-complement: invert B (four XOR gates) and set carry-in.",
    "functionTable": {
      "inputHeaders": [
        "A3..A0",
        "B3..B0",
        "Cin"
      ],
      "outputHeaders": [
        "S3..S0",
        "Cout"
      ],
      "rows": [
        {
          "inputs": [
            "a",
            "b",
            "c"
          ],
          "outputs": [
            "(a+b+c) mod 16",
            "carry"
          ],
          "note": "full 4-bit binary add"
        }
      ]
    }
  },
  {
    "slug": "74ls83a",
    "id": "74LS83A",
    "kind": "part",
    "category": "logic",
    "subcategory": "Adder",
    "technology": "TTL (Low-power Schottky)",
    "description": "4‑bit binary full adder (rev A)",
    "partNumbers": [
      {
        "part": "74LS83A",
        "manufacturer": "Generic"
      },
      {
        "part": "SN74LS83A",
        "manufacturer": "Texas Instruments"
      },
      {
        "part": "DM74LS83A",
        "manufacturer": "Fairchild"
      },
      {
        "part": "DM74LS83A",
        "manufacturer": "National Semiconductor"
      },
      {
        "part": "F74LS83A",
        "manufacturer": "Fairchild"
      },
      {
        "part": "MC74LS83A",
        "manufacturer": "Motorola"
      },
      {
        "part": "MC74LS83A",
        "manufacturer": "ON Semiconductor"
      },
      {
        "part": "N74LS83A",
        "manufacturer": "Signetics"
      },
      {
        "part": "N74LS83A",
        "manufacturer": "Philips"
      },
      {
        "part": "S74LS83A",
        "manufacturer": "Signetics"
      },
      {
        "part": "AM74LS83A",
        "manufacturer": "AMD"
      },
      {
        "part": "TC74LS83A",
        "manufacturer": "Toshiba"
      },
      {
        "part": "HD74LS83A",
        "manufacturer": "Hitachi"
      },
      {
        "part": "HD74LS83A",
        "manufacturer": "Renesas"
      },
      {
        "part": "UPD74LS83A",
        "manufacturer": "NEC"
      },
      {
        "part": "MB74LS83A",
        "manufacturer": "Fujitsu"
      },
      {
        "part": "M74LS83A",
        "manufacturer": "SGS-Thomson"
      },
      {
        "part": "M74LS83A",
        "manufacturer": "STMicroelectronics"
      },
      {
        "part": "RM74LS83A",
        "manufacturer": "Raytheon"
      },
      {
        "part": "CD74LS83A",
        "manufacturer": "RCA"
      },
      {
        "part": "CD74LS83A",
        "manufacturer": "Harris"
      }
    ],
    "era": "1970s-present",
    "pinCount": 16,
    "packages": [
      "DIP-16"
    ],
    "datasheets": [
      {
        "url": "https://www.alldatasheet.com/view.jsp?Searchword=74LS83A"
      },
      {
        "url": "https://www.datasheetarchive.com/74LS83A-datasheet.html"
      }
    ],
    "replacements": [
      {
        "part": "74LS283",
        "kind": "drop-in",
        "note": "same adder with corner power pins"
      },
      {
        "part": "74LS83",
        "kind": "drop-in",
        "note": "pre-A part"
      }
    ],
    "similarParts": "Similar: 74LS283; check carry‑in/out pinout and speed",
    "commonality": "N",
    "availability": "Surplus/eBay",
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
        "source": "hand-authored TTL reference (verify against datasheet)"
      },
      "replacements": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "hand-authored replacement guidance"
      }
    },
    "pinout": [
      "A4",
      "S3",
      "A3",
      "B3",
      "VCC",
      "S2",
      "B2",
      "A2",
      "S1",
      "A1",
      "B1",
      "GND",
      "C0",
      "C4",
      "S4",
      "B4"
    ],
    "specs": [
      {
        "label": "Supply voltage",
        "value": "5V"
      },
      {
        "label": "Era",
        "value": "1970s-present"
      },
      {
        "label": "Packages",
        "value": "DIP-16"
      }
    ],
    "howItWorks": "The 'A' revision of the 4-bit adder - the production version through the LS era, functionally identical to the '83 (same mid-package power pins, same add behaviour, tightened timing).\n\nInterchangeable with any 74LS83 socket; design timing against the A datasheet."
  },
  {
    "slug": "74ls85",
    "id": "74LS85",
    "kind": "part",
    "category": "logic",
    "subcategory": "Comparator",
    "technology": "TTL (Low-power Schottky)",
    "description": "4‑bit magnitude comparator",
    "partNumbers": [
      {
        "part": "74LS85",
        "manufacturer": "Generic"
      },
      {
        "part": "SN74LS85",
        "manufacturer": "Texas Instruments"
      },
      {
        "part": "DM74LS85",
        "manufacturer": "Fairchild"
      },
      {
        "part": "DM74LS85",
        "manufacturer": "National Semiconductor"
      },
      {
        "part": "F74LS85",
        "manufacturer": "Fairchild"
      },
      {
        "part": "MC74LS85",
        "manufacturer": "Motorola"
      },
      {
        "part": "MC74LS85",
        "manufacturer": "ON Semiconductor"
      },
      {
        "part": "N74LS85",
        "manufacturer": "Signetics"
      },
      {
        "part": "N74LS85",
        "manufacturer": "Philips"
      },
      {
        "part": "S74LS85",
        "manufacturer": "Signetics"
      },
      {
        "part": "AM74LS85",
        "manufacturer": "AMD"
      },
      {
        "part": "TC74LS85",
        "manufacturer": "Toshiba"
      },
      {
        "part": "HD74LS85",
        "manufacturer": "Hitachi"
      },
      {
        "part": "HD74LS85",
        "manufacturer": "Renesas"
      },
      {
        "part": "UPD74LS85",
        "manufacturer": "NEC"
      },
      {
        "part": "MB74LS85",
        "manufacturer": "Fujitsu"
      },
      {
        "part": "M74LS85",
        "manufacturer": "SGS-Thomson"
      },
      {
        "part": "M74LS85",
        "manufacturer": "STMicroelectronics"
      },
      {
        "part": "RM74LS85",
        "manufacturer": "Raytheon"
      },
      {
        "part": "CD74LS85",
        "manufacturer": "RCA"
      },
      {
        "part": "CD74LS85",
        "manufacturer": "Harris"
      }
    ],
    "era": "1970s-present",
    "pinCount": 16,
    "packages": [
      "DIP-16"
    ],
    "datasheets": [
      {
        "url": "https://www.ti.com/lit/ds/symlink/sn74ls85.pdf"
      },
      {
        "url": "https://www.futurlec.com/74LS/74LS85.shtml"
      },
      {
        "url": "https://www.alldatasheet.com/view.jsp?Searchword=74LS85"
      },
      {
        "url": "https://www.datasheetarchive.com/74LS85-datasheet.html"
      }
    ],
    "replacements": [
      {
        "part": "74HCT85",
        "kind": "drop-in",
        "note": "CMOS, TTL-compatible inputs"
      },
      {
        "part": "74LS684",
        "kind": "functional",
        "note": "8-bit magnitude comparison in one package"
      }
    ],
    "similarParts": "Similar: 74LS688 (8‑bit equality), cascade for wider compares",
    "commonality": "M",
    "availability": "Digi‑Key/Mouser",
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
        "source": "hand-authored TTL reference (verify against datasheet)"
      },
      "functionTable": {
        "status": "unconfirmed",
        "confidence": "high",
        "source": "hand-authored from standard TTL function tables"
      },
      "replacements": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "hand-authored replacement guidance"
      }
    },
    "pinout": [
      "B3",
      "NC2",
      "NC3",
      "NC4",
      "NC5",
      "NC6",
      "NC7",
      "GND",
      "B0",
      "NC10",
      "NC11",
      "NC12",
      "NC13",
      "NC14",
      "NC15",
      "VCC"
    ],
    "specs": [
      {
        "label": "Supply voltage",
        "value": "5V"
      },
      {
        "label": "Era",
        "value": "1970s-present"
      },
      {
        "label": "Packages",
        "value": "DIP-16"
      }
    ],
    "simulatorDeviceId": "74LS85",
    "howItWorks": "4-bit magnitude comparator: compares A against B and asserts exactly one of A>B, A=B, A<B. Three cascade inputs take the verdict from the next-lower nibble, so words of any width chain '85 to '85 - feed the lower stage's three outputs into the upper stage's cascade inputs (initialise the lowest stage with =H, >L, <L).\n\nThe hardware sort/branch primitive: address-range detection, threshold alarms, BCD digit ordering.",
    "functionTable": {
      "inputHeaders": [
        "A vs B",
        "cascade in"
      ],
      "outputHeaders": [
        "A>B",
        "A=B",
        "A<B"
      ],
      "rows": [
        {
          "inputs": [
            "A>B",
            "X"
          ],
          "outputs": [
            "H",
            "L",
            "L"
          ]
        },
        {
          "inputs": [
            "A<B",
            "X"
          ],
          "outputs": [
            "L",
            "L",
            "H"
          ]
        },
        {
          "inputs": [
            "A=B",
            "= H"
          ],
          "outputs": [
            "L",
            "H",
            "L"
          ],
          "note": "equal nibbles defer to cascade"
        }
      ]
    }
  },
  {
    "slug": "74ls86",
    "id": "74LS86",
    "kind": "part",
    "category": "logic",
    "subcategory": "Logic gate",
    "technology": "TTL (Low-power Schottky)",
    "description": "Quad 2‑input XOR gate",
    "partNumbers": [
      {
        "part": "74LS86",
        "manufacturer": "Generic"
      },
      {
        "part": "SN74LS86",
        "manufacturer": "Texas Instruments"
      },
      {
        "part": "DM74LS86",
        "manufacturer": "Fairchild"
      },
      {
        "part": "DM74LS86",
        "manufacturer": "National Semiconductor"
      },
      {
        "part": "F74LS86",
        "manufacturer": "Fairchild"
      },
      {
        "part": "MC74LS86",
        "manufacturer": "Motorola"
      },
      {
        "part": "MC74LS86",
        "manufacturer": "ON Semiconductor"
      },
      {
        "part": "N74LS86",
        "manufacturer": "Signetics"
      },
      {
        "part": "N74LS86",
        "manufacturer": "Philips"
      },
      {
        "part": "S74LS86",
        "manufacturer": "Signetics"
      },
      {
        "part": "AM74LS86",
        "manufacturer": "AMD"
      },
      {
        "part": "TC74LS86",
        "manufacturer": "Toshiba"
      },
      {
        "part": "HD74LS86",
        "manufacturer": "Hitachi"
      },
      {
        "part": "HD74LS86",
        "manufacturer": "Renesas"
      },
      {
        "part": "UPD74LS86",
        "manufacturer": "NEC"
      },
      {
        "part": "MB74LS86",
        "manufacturer": "Fujitsu"
      },
      {
        "part": "M74LS86",
        "manufacturer": "SGS-Thomson"
      },
      {
        "part": "M74LS86",
        "manufacturer": "STMicroelectronics"
      },
      {
        "part": "RM74LS86",
        "manufacturer": "Raytheon"
      },
      {
        "part": "CD74LS86",
        "manufacturer": "RCA"
      },
      {
        "part": "CD74LS86",
        "manufacturer": "Harris"
      }
    ],
    "era": "1970s-present",
    "pinCount": 14,
    "packages": [
      "DIP-14"
    ],
    "datasheets": [
      {
        "url": "https://www.futurlec.com/74LS/74LS86.shtml"
      },
      {
        "url": "https://www.alldatasheet.com/view.jsp?Searchword=74LS86"
      },
      {
        "url": "https://www.datasheetarchive.com/74LS86-datasheet.html"
      }
    ],
    "replacements": [
      {
        "part": "74HCT86",
        "kind": "drop-in",
        "note": "CMOS, TTL-compatible inputs"
      },
      {
        "part": "74HC86",
        "kind": "modern",
        "note": "CMOS thresholds"
      },
      {
        "part": "74LS280",
        "kind": "functional",
        "note": "9-bit parity generator when that is the actual job"
      }
    ],
    "similarParts": "Similar: 74LS266 (XNOR/OC variants), 74HC86/74HCT86",
    "commonality": "Y",
    "availability": "Digi‑Key/Mouser; kits",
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
        "source": "hand-authored TTL reference (verify against datasheet)"
      },
      "functionTable": {
        "status": "unconfirmed",
        "confidence": "high",
        "source": "hand-authored from standard TTL function tables"
      },
      "replacements": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "hand-authored replacement guidance"
      }
    },
    "pinout": [
      "1A",
      "1B",
      "1Y",
      "2A",
      "2B",
      "2Y",
      "GND",
      "3Y",
      "3A",
      "3B",
      "4Y",
      "4A",
      "4B",
      "VCC"
    ],
    "specs": [
      {
        "label": "Supply voltage",
        "value": "5V"
      },
      {
        "label": "Era",
        "value": "1970s-present"
      },
      {
        "label": "Packages",
        "value": "DIP-14"
      }
    ],
    "simulatorDeviceId": "74LS86",
    "howItWorks": "Four independent 2-input exclusive-OR gates: each output is high when its inputs differ.\n\nXOR is TTL's arithmetic gate - it is a one-bit adder without carry, a controllable inverter (one input as data, the other as an invert control), a comparator (output low means equal), and the heart of parity generators and CRC/LFSR chains. The '86 appears in nearly every vintage computer for exactly these jobs.",
    "functionTable": {
      "inputHeaders": [
        "A",
        "B"
      ],
      "outputHeaders": [
        "Y"
      ],
      "rows": [
        {
          "inputs": [
            "L",
            "L"
          ],
          "outputs": [
            "L"
          ]
        },
        {
          "inputs": [
            "L",
            "H"
          ],
          "outputs": [
            "H"
          ]
        },
        {
          "inputs": [
            "H",
            "L"
          ],
          "outputs": [
            "H"
          ]
        },
        {
          "inputs": [
            "H",
            "H"
          ],
          "outputs": [
            "L"
          ]
        }
      ],
      "note": "Per gate. Y = A⊕B"
    }
  },
  {
    "slug": "74ls90",
    "id": "74LS90",
    "kind": "part",
    "category": "logic",
    "subcategory": "Counter",
    "technology": "TTL (Low-power Schottky)",
    "description": "Decade (BCD) ripple counter",
    "partNumbers": [
      {
        "part": "74LS90",
        "manufacturer": "Generic"
      },
      {
        "part": "SN74LS90",
        "manufacturer": "Texas Instruments"
      },
      {
        "part": "DM74LS90",
        "manufacturer": "Fairchild"
      },
      {
        "part": "DM74LS90",
        "manufacturer": "National Semiconductor"
      },
      {
        "part": "F74LS90",
        "manufacturer": "Fairchild"
      },
      {
        "part": "MC74LS90",
        "manufacturer": "Motorola"
      },
      {
        "part": "MC74LS90",
        "manufacturer": "ON Semiconductor"
      },
      {
        "part": "N74LS90",
        "manufacturer": "Signetics"
      },
      {
        "part": "N74LS90",
        "manufacturer": "Philips"
      },
      {
        "part": "S74LS90",
        "manufacturer": "Signetics"
      },
      {
        "part": "AM74LS90",
        "manufacturer": "AMD"
      },
      {
        "part": "TC74LS90",
        "manufacturer": "Toshiba"
      },
      {
        "part": "HD74LS90",
        "manufacturer": "Hitachi"
      },
      {
        "part": "HD74LS90",
        "manufacturer": "Renesas"
      },
      {
        "part": "UPD74LS90",
        "manufacturer": "NEC"
      },
      {
        "part": "MB74LS90",
        "manufacturer": "Fujitsu"
      },
      {
        "part": "M74LS90",
        "manufacturer": "SGS-Thomson"
      },
      {
        "part": "M74LS90",
        "manufacturer": "STMicroelectronics"
      },
      {
        "part": "RM74LS90",
        "manufacturer": "Raytheon"
      },
      {
        "part": "CD74LS90",
        "manufacturer": "RCA"
      },
      {
        "part": "CD74LS90",
        "manufacturer": "Harris"
      }
    ],
    "era": "1970s-present",
    "pinCount": 14,
    "packages": [
      "DIP-14"
    ],
    "datasheets": [
      {
        "url": "https://www.ti.com/lit/ds/symlink/sn74ls90.pdf"
      },
      {
        "url": "https://www.futurlec.com/74LS/74LS90.shtml"
      },
      {
        "url": "https://www.alldatasheet.com/view.jsp?Searchword=74LS90"
      },
      {
        "url": "https://www.datasheetarchive.com/74LS90-datasheet.html"
      }
    ],
    "replacements": [
      {
        "part": "74LS390",
        "kind": "functional",
        "note": "two '90-style decade counters in one package"
      },
      {
        "part": "74LS160",
        "kind": "modern",
        "note": "synchronous decade counter - use for decoded outputs"
      },
      {
        "part": "74HCT390",
        "kind": "modern",
        "note": "CMOS dual decade"
      }
    ],
    "similarParts": "Similar: 74LS92 (divide‑by‑12), 74LS160/161 (synchronous counters)",
    "commonality": "M",
    "availability": "Digi‑Key/Mouser; classic TTL counters",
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
        "source": "hand-authored TTL reference (verify against datasheet)"
      },
      "functionTable": {
        "status": "unconfirmed",
        "confidence": "high",
        "source": "hand-authored from standard TTL function tables"
      },
      "replacements": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "hand-authored replacement guidance"
      }
    },
    "pinout": [
      "B",
      "R0",
      "R0",
      "NC",
      "VCC",
      "R9",
      "R9",
      "QC",
      "QB",
      "GND",
      "QD",
      "QA",
      "NC",
      "A"
    ],
    "specs": [
      {
        "label": "Supply voltage",
        "value": "5V"
      },
      {
        "label": "Era",
        "value": "1970s-present"
      },
      {
        "label": "Packages",
        "value": "DIP-14"
      }
    ],
    "simulatorDeviceId": "74LS90",
    "howItWorks": "The classic decade counter: a divide-by-2 stage (CKA→QA) and an independent divide-by-5 stage (CKB→QB,QC,QD) in one package. Cascade them - QA into CKB - and you get BCD 0-9; wire CKB first and feed QD back for a symmetrical divide-by-10 square wave. Two gated set-to-9 inputs (R9) and two gated reset-to-0 inputs (R0) force those states when both lines of a pair go high.\n\nIt is a ripple counter: each stage clocks the next, so outputs settle in sequence, not simultaneously - fine for frequency division and displays, hazardous for decode logic that looks at several bits at once. Clocks trigger on falling edges.",
    "functionTable": {
      "inputHeaders": [
        "R0(1)·R0(2)",
        "R9(1)·R9(2)",
        "CLK"
      ],
      "outputHeaders": [
        "QD QC QB QA"
      ],
      "rows": [
        {
          "inputs": [
            "H",
            "L",
            "X"
          ],
          "outputs": [
            "0 0 0 0"
          ],
          "note": "reset to 0"
        },
        {
          "inputs": [
            "X",
            "H",
            "X"
          ],
          "outputs": [
            "1 0 0 1"
          ],
          "note": "set to 9"
        },
        {
          "inputs": [
            "L",
            "L",
            "↓"
          ],
          "outputs": [
            "count"
          ],
          "note": "BCD sequence with QA→CKB"
        }
      ]
    }
  },
  {
    "slug": "74ls91",
    "id": "74LS91",
    "kind": "part",
    "category": "logic",
    "subcategory": "Shift register",
    "technology": "TTL (Low-power Schottky)",
    "description": "8-Bit Shift Register",
    "partNumbers": [
      {
        "part": "74LS91",
        "manufacturer": "Generic"
      },
      {
        "part": "SN74LS91",
        "manufacturer": "Texas Instruments"
      },
      {
        "part": "DM74LS91",
        "manufacturer": "Fairchild"
      },
      {
        "part": "DM74LS91",
        "manufacturer": "National Semiconductor"
      },
      {
        "part": "F74LS91",
        "manufacturer": "Fairchild"
      },
      {
        "part": "MC74LS91",
        "manufacturer": "Motorola"
      },
      {
        "part": "MC74LS91",
        "manufacturer": "ON Semiconductor"
      },
      {
        "part": "N74LS91",
        "manufacturer": "Signetics"
      },
      {
        "part": "N74LS91",
        "manufacturer": "Philips"
      },
      {
        "part": "S74LS91",
        "manufacturer": "Signetics"
      },
      {
        "part": "AM74LS91",
        "manufacturer": "AMD"
      },
      {
        "part": "TC74LS91",
        "manufacturer": "Toshiba"
      },
      {
        "part": "HD74LS91",
        "manufacturer": "Hitachi"
      },
      {
        "part": "HD74LS91",
        "manufacturer": "Renesas"
      },
      {
        "part": "UPD74LS91",
        "manufacturer": "NEC"
      },
      {
        "part": "MB74LS91",
        "manufacturer": "Fujitsu"
      },
      {
        "part": "M74LS91",
        "manufacturer": "SGS-Thomson"
      },
      {
        "part": "M74LS91",
        "manufacturer": "STMicroelectronics"
      },
      {
        "part": "RM74LS91",
        "manufacturer": "Raytheon"
      },
      {
        "part": "CD74LS91",
        "manufacturer": "RCA"
      },
      {
        "part": "CD74LS91",
        "manufacturer": "Harris"
      }
    ],
    "era": "1970s-present",
    "pinCount": 14,
    "packages": [
      "DIP-14"
    ],
    "datasheets": [
      {
        "url": "https://www.alldatasheet.com/view.jsp?Searchword=74LS91"
      },
      {
        "url": "https://www.datasheetarchive.com/74LS91-datasheet.html"
      }
    ],
    "replacements": [
      {
        "part": "74LS164",
        "kind": "functional",
        "note": "8-bit shifter with all stages brought out"
      }
    ],
    "commonality": "N",
    "availability": "Check distributors",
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
        "source": "hand-authored TTL reference (verify against datasheet)"
      },
      "replacements": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "hand-authored replacement guidance"
      }
    },
    "pinout": [
      "NC",
      "NC",
      "NC",
      "NC",
      "NC",
      "NC",
      "NC",
      "NC",
      "CLK",
      "GND",
      "QH",
      "B",
      "A",
      "VCC"
    ],
    "specs": [
      {
        "label": "Supply voltage",
        "value": "5V"
      },
      {
        "label": "Era",
        "value": "1970s-present"
      },
      {
        "label": "Packages",
        "value": "DIP-14"
      }
    ],
    "simulatorDeviceId": "74LS91",
    "howItWorks": "8-bit serial-in serial-out shift register: data enters through a gated pair of inputs (A·B ANDed - one can serve as an enable), shifts one place per rising clock, and emerges eight clocks later at Q and /Q.\n\nA pure delay line: bit streams are delayed by exactly eight clock periods, historically used in serial arithmetic and display refresh loops."
  },
  {
    "slug": "74ls92",
    "id": "74LS92",
    "kind": "part",
    "category": "logic",
    "subcategory": "Counter",
    "technology": "TTL (Low-power Schottky)",
    "description": "Divide‑by‑12 ripple counter",
    "partNumbers": [
      {
        "part": "74LS92",
        "manufacturer": "Generic"
      },
      {
        "part": "SN74LS92",
        "manufacturer": "Texas Instruments"
      },
      {
        "part": "DM74LS92",
        "manufacturer": "Fairchild"
      },
      {
        "part": "DM74LS92",
        "manufacturer": "National Semiconductor"
      },
      {
        "part": "F74LS92",
        "manufacturer": "Fairchild"
      },
      {
        "part": "MC74LS92",
        "manufacturer": "Motorola"
      },
      {
        "part": "MC74LS92",
        "manufacturer": "ON Semiconductor"
      },
      {
        "part": "N74LS92",
        "manufacturer": "Signetics"
      },
      {
        "part": "N74LS92",
        "manufacturer": "Philips"
      },
      {
        "part": "S74LS92",
        "manufacturer": "Signetics"
      },
      {
        "part": "AM74LS92",
        "manufacturer": "AMD"
      },
      {
        "part": "TC74LS92",
        "manufacturer": "Toshiba"
      },
      {
        "part": "HD74LS92",
        "manufacturer": "Hitachi"
      },
      {
        "part": "HD74LS92",
        "manufacturer": "Renesas"
      },
      {
        "part": "UPD74LS92",
        "manufacturer": "NEC"
      },
      {
        "part": "MB74LS92",
        "manufacturer": "Fujitsu"
      },
      {
        "part": "M74LS92",
        "manufacturer": "SGS-Thomson"
      },
      {
        "part": "M74LS92",
        "manufacturer": "STMicroelectronics"
      },
      {
        "part": "RM74LS92",
        "manufacturer": "Raytheon"
      },
      {
        "part": "CD74LS92",
        "manufacturer": "RCA"
      },
      {
        "part": "CD74LS92",
        "manufacturer": "Harris"
      }
    ],
    "era": "1970s-present",
    "pinCount": 14,
    "packages": [
      "DIP-14"
    ],
    "datasheets": [
      {
        "url": "https://www.ti.com/lit/ds/symlink/sn74ls92.pdf"
      },
      {
        "url": "https://www.futurlec.com/74LS/74LS92.shtml"
      },
      {
        "url": "https://www.alldatasheet.com/view.jsp?Searchword=74LS92"
      },
      {
        "url": "https://www.datasheetarchive.com/74LS92-datasheet.html"
      }
    ],
    "replacements": [
      {
        "part": "74LS93",
        "kind": "functional",
        "note": "binary divide-by-16 sibling"
      },
      {
        "part": "74LS90",
        "kind": "functional",
        "note": "decade sibling"
      }
    ],
    "similarParts": "Similar: 74LS90 (decade), 74LS93 (4‑bit ripple)",
    "commonality": "N",
    "availability": "Surplus/eBay; some distributors",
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
        "source": "hand-authored TTL reference (verify against datasheet)"
      },
      "functionTable": {
        "status": "unconfirmed",
        "confidence": "high",
        "source": "hand-authored from standard TTL function tables"
      },
      "replacements": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "hand-authored replacement guidance"
      }
    },
    "pinout": [
      "CLKB",
      "NC",
      "NC",
      "NC",
      "VCC",
      "R01",
      "R02",
      "QC",
      "QB",
      "GND",
      "QD",
      "QA",
      "NC",
      "VCC"
    ],
    "specs": [
      {
        "label": "Supply voltage",
        "value": "5V"
      },
      {
        "label": "Era",
        "value": "1970s-present"
      },
      {
        "label": "Packages",
        "value": "DIP-14"
      }
    ],
    "simulatorDeviceId": "74LS92",
    "howItWorks": "Divide-by-12 ripple counter: a divide-by-2 stage plus a divide-by-6 stage (the '90's twin with different internal feedback). Cascaded QA→CKB it counts 0-11; the divide-by-6 section alone gives the 6:1 ratio clocks and timers want.\n\nIts natural habitat is timekeeping - 12s and 6s fall out of mains-derived and crystal-derived clock chains. Two gated reset inputs zero the counter; falling-edge clocks; ripple settling as with all '9x counters.",
    "functionTable": {
      "inputHeaders": [
        "R0(1)·R0(2)",
        "CLK"
      ],
      "outputHeaders": [
        "QD QC QB QA"
      ],
      "rows": [
        {
          "inputs": [
            "H",
            "X"
          ],
          "outputs": [
            "0 0 0 0"
          ],
          "note": "reset"
        },
        {
          "inputs": [
            "L",
            "↓"
          ],
          "outputs": [
            "count 0-11"
          ],
          "note": "QA→CKB cascade"
        }
      ]
    }
  },
  {
    "slug": "74ls93",
    "id": "74LS93",
    "kind": "part",
    "category": "logic",
    "subcategory": "Counter",
    "technology": "TTL (Low-power Schottky)",
    "description": "4‑bit binary ripple counter",
    "partNumbers": [
      {
        "part": "74LS93",
        "manufacturer": "Generic"
      },
      {
        "part": "SN74LS93",
        "manufacturer": "Texas Instruments"
      },
      {
        "part": "DM74LS93",
        "manufacturer": "Fairchild"
      },
      {
        "part": "DM74LS93",
        "manufacturer": "National Semiconductor"
      },
      {
        "part": "F74LS93",
        "manufacturer": "Fairchild"
      },
      {
        "part": "MC74LS93",
        "manufacturer": "Motorola"
      },
      {
        "part": "MC74LS93",
        "manufacturer": "ON Semiconductor"
      },
      {
        "part": "N74LS93",
        "manufacturer": "Signetics"
      },
      {
        "part": "N74LS93",
        "manufacturer": "Philips"
      },
      {
        "part": "S74LS93",
        "manufacturer": "Signetics"
      },
      {
        "part": "AM74LS93",
        "manufacturer": "AMD"
      },
      {
        "part": "TC74LS93",
        "manufacturer": "Toshiba"
      },
      {
        "part": "HD74LS93",
        "manufacturer": "Hitachi"
      },
      {
        "part": "HD74LS93",
        "manufacturer": "Renesas"
      },
      {
        "part": "UPD74LS93",
        "manufacturer": "NEC"
      },
      {
        "part": "MB74LS93",
        "manufacturer": "Fujitsu"
      },
      {
        "part": "M74LS93",
        "manufacturer": "SGS-Thomson"
      },
      {
        "part": "M74LS93",
        "manufacturer": "STMicroelectronics"
      },
      {
        "part": "RM74LS93",
        "manufacturer": "Raytheon"
      },
      {
        "part": "CD74LS93",
        "manufacturer": "RCA"
      },
      {
        "part": "CD74LS93",
        "manufacturer": "Harris"
      }
    ],
    "era": "1970s-present",
    "pinCount": 14,
    "packages": [
      "DIP-14"
    ],
    "datasheets": [
      {
        "url": "https://www.ti.com/lit/ds/symlink/sn74ls93.pdf"
      },
      {
        "url": "https://www.futurlec.com/74LS/74LS93.shtml"
      },
      {
        "url": "https://www.alldatasheet.com/view.jsp?Searchword=74LS93"
      },
      {
        "url": "https://www.datasheetarchive.com/74LS93-datasheet.html"
      }
    ],
    "replacements": [
      {
        "part": "74LS393",
        "kind": "functional",
        "note": "two 4-bit ripple counters, single-pin clocks"
      },
      {
        "part": "74LS161",
        "kind": "modern",
        "note": "synchronous binary counter for decoded outputs"
      },
      {
        "part": "74HCT393",
        "kind": "modern",
        "note": "CMOS dual 4-bit"
      }
    ],
    "similarParts": "Similar: 74LS161/163 (synchronous binary), 74HC93",
    "commonality": "M",
    "availability": "Digi‑Key/Mouser; kits",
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
        "source": "hand-authored TTL reference (verify against datasheet)"
      },
      "functionTable": {
        "status": "unconfirmed",
        "confidence": "high",
        "source": "hand-authored from standard TTL function tables"
      },
      "replacements": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "hand-authored replacement guidance"
      }
    },
    "pinout": [
      "B",
      "R0",
      "R0",
      "NC",
      "VCC",
      "NC",
      "NC",
      "QC",
      "QB",
      "GND",
      "QD",
      "QA",
      "NC",
      "A"
    ],
    "specs": [
      {
        "label": "Supply voltage",
        "value": "5V"
      },
      {
        "label": "Era",
        "value": "1970s-present"
      },
      {
        "label": "Packages",
        "value": "DIP-14"
      }
    ],
    "simulatorDeviceId": "74LS93",
    "howItWorks": "4-bit binary ripple counter: one divide-by-2 stage and a divide-by-8 chain. With QA wired to CKB it counts 0-15 and divides by 16; tap intermediate outputs for ÷2/÷4/÷8. Two gated reset inputs force zero.\n\nThe cheapest way to divide a clock by a power of two. Being a ripple counter, the outputs shift at staggered times as carries propagate - decode glitches are normal, so latch or synchronise anything that consumes multiple bits.",
    "functionTable": {
      "inputHeaders": [
        "R0(1)·R0(2)",
        "CLK"
      ],
      "outputHeaders": [
        "QD QC QB QA"
      ],
      "rows": [
        {
          "inputs": [
            "H",
            "X"
          ],
          "outputs": [
            "0 0 0 0"
          ],
          "note": "reset"
        },
        {
          "inputs": [
            "L",
            "↓"
          ],
          "outputs": [
            "count 0-15"
          ],
          "note": "QA→CKB cascade"
        }
      ]
    }
  },
  {
    "slug": "74ls95",
    "id": "74LS95",
    "kind": "part",
    "category": "logic",
    "subcategory": "Shift register",
    "technology": "TTL (Low-power Schottky)",
    "description": "4‑bit shift register with parallel load",
    "partNumbers": [
      {
        "part": "74LS95",
        "manufacturer": "Generic"
      },
      {
        "part": "SN74LS95",
        "manufacturer": "Texas Instruments"
      },
      {
        "part": "DM74LS95",
        "manufacturer": "Fairchild"
      },
      {
        "part": "DM74LS95",
        "manufacturer": "National Semiconductor"
      },
      {
        "part": "F74LS95",
        "manufacturer": "Fairchild"
      },
      {
        "part": "MC74LS95",
        "manufacturer": "Motorola"
      },
      {
        "part": "MC74LS95",
        "manufacturer": "ON Semiconductor"
      },
      {
        "part": "N74LS95",
        "manufacturer": "Signetics"
      },
      {
        "part": "N74LS95",
        "manufacturer": "Philips"
      },
      {
        "part": "S74LS95",
        "manufacturer": "Signetics"
      },
      {
        "part": "AM74LS95",
        "manufacturer": "AMD"
      },
      {
        "part": "TC74LS95",
        "manufacturer": "Toshiba"
      },
      {
        "part": "HD74LS95",
        "manufacturer": "Hitachi"
      },
      {
        "part": "HD74LS95",
        "manufacturer": "Renesas"
      },
      {
        "part": "UPD74LS95",
        "manufacturer": "NEC"
      },
      {
        "part": "MB74LS95",
        "manufacturer": "Fujitsu"
      },
      {
        "part": "M74LS95",
        "manufacturer": "SGS-Thomson"
      },
      {
        "part": "M74LS95",
        "manufacturer": "STMicroelectronics"
      },
      {
        "part": "RM74LS95",
        "manufacturer": "Raytheon"
      },
      {
        "part": "CD74LS95",
        "manufacturer": "RCA"
      },
      {
        "part": "CD74LS95",
        "manufacturer": "Harris"
      }
    ],
    "era": "1970s-present",
    "pinCount": 14,
    "packages": [
      "DIP-14"
    ],
    "datasheets": [
      {
        "url": "https://www.futurlec.com/74LS/74LS95.shtml"
      },
      {
        "url": "https://www.alldatasheet.com/view.jsp?Searchword=74LS95"
      },
      {
        "url": "https://www.datasheetarchive.com/74LS95-datasheet.html"
      }
    ],
    "replacements": [
      {
        "part": "74LS194",
        "kind": "functional",
        "note": "universal shift register, single clock"
      },
      {
        "part": "74LS195",
        "kind": "functional",
        "note": "parallel-access shift register"
      }
    ],
    "similarParts": "Similar: 74LS194 (universal), 74LS164 (8‑bit SIPO)",
    "commonality": "N",
    "availability": "Surplus/eBay",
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
        "source": "hand-authored TTL reference (verify against datasheet)"
      },
      "replacements": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "hand-authored replacement guidance"
      }
    },
    "pinout": [
      "SER",
      "A",
      "B",
      "C",
      "D",
      "MODE",
      "GND",
      "CLK1",
      "CLK2",
      "QA",
      "QB",
      "QC",
      "QD",
      "VCC"
    ],
    "specs": [
      {
        "label": "Supply voltage",
        "value": "5V"
      },
      {
        "label": "Era",
        "value": "1970s-present"
      },
      {
        "label": "Packages",
        "value": "DIP-14"
      }
    ],
    "simulatorDeviceId": "74LS95",
    "howItWorks": "4-bit shift register with parallel load and dual clocks: a mode input selects shift (serial in, right) or parallel load, each mode driven by its own clock input - so shift and load can come from different strobes.\n\nA first-generation universal-register precursor; the '194 and '195 superseded it with cleaner single-clock control."
  },
  {
    "slug": "74ls96",
    "id": "74LS96",
    "kind": "part",
    "category": "logic",
    "subcategory": "Shift register",
    "technology": "TTL (Low-power Schottky)",
    "description": "5-Bit Shift Register",
    "partNumbers": [
      {
        "part": "74LS96",
        "manufacturer": "Generic"
      },
      {
        "part": "SN74LS96",
        "manufacturer": "Texas Instruments"
      },
      {
        "part": "DM74LS96",
        "manufacturer": "Fairchild"
      },
      {
        "part": "DM74LS96",
        "manufacturer": "National Semiconductor"
      },
      {
        "part": "F74LS96",
        "manufacturer": "Fairchild"
      },
      {
        "part": "MC74LS96",
        "manufacturer": "Motorola"
      },
      {
        "part": "MC74LS96",
        "manufacturer": "ON Semiconductor"
      },
      {
        "part": "N74LS96",
        "manufacturer": "Signetics"
      },
      {
        "part": "N74LS96",
        "manufacturer": "Philips"
      },
      {
        "part": "S74LS96",
        "manufacturer": "Signetics"
      },
      {
        "part": "AM74LS96",
        "manufacturer": "AMD"
      },
      {
        "part": "TC74LS96",
        "manufacturer": "Toshiba"
      },
      {
        "part": "HD74LS96",
        "manufacturer": "Hitachi"
      },
      {
        "part": "HD74LS96",
        "manufacturer": "Renesas"
      },
      {
        "part": "UPD74LS96",
        "manufacturer": "NEC"
      },
      {
        "part": "MB74LS96",
        "manufacturer": "Fujitsu"
      },
      {
        "part": "M74LS96",
        "manufacturer": "SGS-Thomson"
      },
      {
        "part": "M74LS96",
        "manufacturer": "STMicroelectronics"
      },
      {
        "part": "RM74LS96",
        "manufacturer": "Raytheon"
      },
      {
        "part": "CD74LS96",
        "manufacturer": "RCA"
      },
      {
        "part": "CD74LS96",
        "manufacturer": "Harris"
      }
    ],
    "era": "1970s-present",
    "pinCount": 16,
    "packages": [
      "DIP-16"
    ],
    "datasheets": [
      {
        "url": "https://www.alldatasheet.com/view.jsp?Searchword=74LS96"
      },
      {
        "url": "https://www.datasheetarchive.com/74LS96-datasheet.html"
      }
    ],
    "replacements": [
      {
        "part": "74LS164",
        "kind": "functional",
        "note": "8-bit SIPO shifter"
      },
      {
        "part": "74LS194",
        "kind": "functional",
        "note": "4-bit universal register"
      }
    ],
    "commonality": "N",
    "availability": "Check distributors",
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
        "source": "hand-authored TTL reference (verify against datasheet)"
      },
      "replacements": {
        "status": "unconfirmed",
        "confidence": "low",
        "source": "hand-authored replacement guidance"
      }
    },
    "pinout": [
      "CLK",
      "A",
      "B",
      "C",
      "D",
      "E",
      "PE",
      "GND",
      "SER",
      "CLR",
      "QA",
      "QB",
      "QC",
      "QD",
      "QE",
      "VCC"
    ],
    "specs": [
      {
        "label": "Supply voltage",
        "value": "5V"
      },
      {
        "label": "Era",
        "value": "1970s-present"
      },
      {
        "label": "Packages",
        "value": "DIP-16"
      }
    ],
    "simulatorDeviceId": "74LS96",
    "howItWorks": "5-bit shift register with parallel preset: serial input shifts on the clock, and individual preset inputs can force ones into any stage through a preset-enable strobe (presets only set - clearing is via the common clear line).\n\nAn oddball width from the early TTL years, mostly met in legacy instrument designs."
  },
  {
    "slug": "74ls107",
    "id": "74LS107",
    "kind": "part",
    "category": "logic",
    "subcategory": "Flip‑flop",
    "technology": "TTL (Low-power Schottky)",
    "description": "Dual JK flip‑flop with clear",
    "partNumbers": [
      {
        "part": "74LS107",
        "manufacturer": "Generic"
      },
      {
        "part": "SN74LS107",
        "manufacturer": "Texas Instruments"
      },
      {
        "part": "DM74LS107",
        "manufacturer": "Fairchild"
      },
      {
        "part": "DM74LS107",
        "manufacturer": "National Semiconductor"
      },
      {
        "part": "F74LS107",
        "manufacturer": "Fairchild"
      },
      {
        "part": "MC74LS107",
        "manufacturer": "Motorola"
      },
      {
        "part": "MC74LS107",
        "manufacturer": "ON Semiconductor"
      },
      {
        "part": "N74LS107",
        "manufacturer": "Signetics"
      },
      {
        "part": "N74LS107",
        "manufacturer": "Philips"
      },
      {
        "part": "S74LS107",
        "manufacturer": "Signetics"
      },
      {
        "part": "AM74LS107",
        "manufacturer": "AMD"
      },
      {
        "part": "TC74LS107",
        "manufacturer": "Toshiba"
      },
      {
        "part": "HD74LS107",
        "manufacturer": "Hitachi"
      },
      {
        "part": "HD74LS107",
        "manufacturer": "Renesas"
      },
      {
        "part": "UPD74LS107",
        "manufacturer": "NEC"
      },
      {
        "part": "MB74LS107",
        "manufacturer": "Fujitsu"
      },
      {
        "part": "M74LS107",
        "manufacturer": "SGS-Thomson"
      },
      {
        "part": "M74LS107",
        "manufacturer": "STMicroelectronics"
      },
      {
        "part": "RM74LS107",
        "manufacturer": "Raytheon"
      },
      {
        "part": "CD74LS107",
        "manufacturer": "RCA"
      },
      {
        "part": "CD74LS107",
        "manufacturer": "Harris"
      }
    ],
    "era": "1970s-present",
    "pinCount": 14,
    "packages": [
      "DIP-14"
    ],
    "datasheets": [
      {
        "url": "https://www.futurlec.com/74LS/74LS107.shtml"
      },
      {
        "url": "https://www.alldatasheet.com/view.jsp?Searchword=74LS107"
      },
      {
        "url": "https://www.datasheetarchive.com/74LS107-datasheet.html"
      }
    ],
    "replacements": [
      {
        "part": "74LS73",
        "kind": "functional",
        "note": "same dual JK with clear, different pinout"
      },
      {
        "part": "74HCT107",
        "kind": "drop-in",
        "note": "CMOS version where available"
      },
      {
        "part": "74LS112",
        "kind": "functional",
        "note": "adds presets; different pinout"
      }
    ],
    "similarParts": "Similar: 74LS109 (with preset/clear), 74LS76",
    "commonality": "N",
    "availability": "Surplus/eBay",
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
        "source": "hand-authored TTL reference (verify against datasheet)"
      },
      "functionTable": {
        "status": "unconfirmed",
        "confidence": "high",
        "source": "hand-authored from standard TTL function tables"
      },
      "replacements": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "hand-authored replacement guidance"
      }
    },
    "pinout": [
      "1J",
      "1QN",
      "1Q",
      "1K",
      "2Q",
      "2QN",
      "GND",
      "2J",
      "2CLR",
      "2CLK",
      "2K",
      "1CLK",
      "1CLR",
      "VCC"
    ],
    "specs": [
      {
        "label": "Supply voltage",
        "value": "5V"
      },
      {
        "label": "Era",
        "value": "1970s-present"
      },
      {
        "label": "Packages",
        "value": "DIP-14"
      }
    ],
    "simulatorDeviceId": "74LS107",
    "howItWorks": "Two JK flip-flops with individual clocks and active-low clears (no presets - that is what distinguishes it from the '73's pinout family). LS versions are negative-edge triggered: on each falling clock edge the output holds (J=K=L), sets (J=H), resets (K=H) or toggles (J=K=H).\n\nJK flops are the building block of ripple counters and control sequencers: the toggle mode gives divide-by-two without external feedback. Clear overrides everything for power-on initialisation.",
    "functionTable": {
      "inputHeaders": [
        "/CLR",
        "CLK",
        "J",
        "K"
      ],
      "outputHeaders": [
        "Q"
      ],
      "rows": [
        {
          "inputs": [
            "L",
            "X",
            "X",
            "X"
          ],
          "outputs": [
            "L"
          ],
          "note": "async clear"
        },
        {
          "inputs": [
            "H",
            "↓",
            "L",
            "L"
          ],
          "outputs": [
            "Qn"
          ],
          "note": "hold"
        },
        {
          "inputs": [
            "H",
            "↓",
            "H",
            "L"
          ],
          "outputs": [
            "H"
          ],
          "note": "set"
        },
        {
          "inputs": [
            "H",
            "↓",
            "L",
            "H"
          ],
          "outputs": [
            "L"
          ],
          "note": "reset"
        },
        {
          "inputs": [
            "H",
            "↓",
            "H",
            "H"
          ],
          "outputs": [
            "/Qn"
          ],
          "note": "toggle"
        }
      ]
    }
  },
  {
    "slug": "74ls109",
    "id": "74LS109",
    "kind": "part",
    "category": "logic",
    "subcategory": "Flip‑flop",
    "technology": "TTL (Low-power Schottky)",
    "description": "Dual JK flip‑flop with preset and clear",
    "partNumbers": [
      {
        "part": "74LS109",
        "manufacturer": "Generic"
      },
      {
        "part": "SN74LS109",
        "manufacturer": "Texas Instruments"
      },
      {
        "part": "DM74LS109",
        "manufacturer": "Fairchild"
      },
      {
        "part": "DM74LS109",
        "manufacturer": "National Semiconductor"
      },
      {
        "part": "F74LS109",
        "manufacturer": "Fairchild"
      },
      {
        "part": "MC74LS109",
        "manufacturer": "Motorola"
      },
      {
        "part": "MC74LS109",
        "manufacturer": "ON Semiconductor"
      },
      {
        "part": "N74LS109",
        "manufacturer": "Signetics"
      },
      {
        "part": "N74LS109",
        "manufacturer": "Philips"
      },
      {
        "part": "S74LS109",
        "manufacturer": "Signetics"
      },
      {
        "part": "AM74LS109",
        "manufacturer": "AMD"
      },
      {
        "part": "TC74LS109",
        "manufacturer": "Toshiba"
      },
      {
        "part": "HD74LS109",
        "manufacturer": "Hitachi"
      },
      {
        "part": "HD74LS109",
        "manufacturer": "Renesas"
      },
      {
        "part": "UPD74LS109",
        "manufacturer": "NEC"
      },
      {
        "part": "MB74LS109",
        "manufacturer": "Fujitsu"
      },
      {
        "part": "M74LS109",
        "manufacturer": "SGS-Thomson"
      },
      {
        "part": "M74LS109",
        "manufacturer": "STMicroelectronics"
      },
      {
        "part": "RM74LS109",
        "manufacturer": "Raytheon"
      },
      {
        "part": "CD74LS109",
        "manufacturer": "RCA"
      },
      {
        "part": "CD74LS109",
        "manufacturer": "Harris"
      }
    ],
    "era": "1970s-present",
    "pinCount": 16,
    "packages": [
      "DIP-16"
    ],
    "datasheets": [
      {
        "url": "https://www.futurlec.com/74LS/74LS109.shtml"
      },
      {
        "url": "https://www.alldatasheet.com/view.jsp?Searchword=74LS109"
      },
      {
        "url": "https://www.datasheetarchive.com/74LS109-datasheet.html"
      }
    ],
    "replacements": [
      {
        "part": "74HCT109",
        "kind": "drop-in",
        "note": "CMOS, TTL-compatible inputs"
      },
      {
        "part": "74LS74",
        "kind": "functional",
        "note": "true D flip-flop if the JK modes are unused"
      }
    ],
    "similarParts": "Similar: 74LS107 (clear only), edge polarity may differ across parts",
    "commonality": "N",
    "availability": "Surplus/eBay",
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
        "source": "hand-authored TTL reference (verify against datasheet)"
      },
      "functionTable": {
        "status": "unconfirmed",
        "confidence": "high",
        "source": "hand-authored from standard TTL function tables"
      },
      "replacements": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "hand-authored replacement guidance"
      }
    },
    "pinout": [
      "1CLR",
      "1J",
      "1KB",
      "1CLK",
      "1PRE",
      "1Q",
      "1QB",
      "GND",
      "2QB",
      "2Q",
      "2PRE",
      "2CLK",
      "2KB",
      "2J",
      "2CLR",
      "VCC"
    ],
    "specs": [
      {
        "label": "Supply voltage",
        "value": "5V"
      },
      {
        "label": "Era",
        "value": "1970s-present"
      },
      {
        "label": "Packages",
        "value": "DIP-16"
      }
    ],
    "simulatorDeviceId": "74LS109",
    "howItWorks": "Two positive-edge-triggered J-/K (J-K-bar) flip-flops with individual presets and clears. The K input is inverted relative to a classic JK: with J=H and /K=H the flop sets, J=L and /K=L resets, J=H //K=L toggles, and J=L //K=H holds - which makes tying J and /K together yield a D flip-flop directly.\n\nThat J-/K convention is the '109's charm: it converts between D-style and JK-style thinking without an external inverter. Rising-edge clocking pairs it naturally with '74-based designs.",
    "functionTable": {
      "inputHeaders": [
        "/PRE",
        "/CLR",
        "CLK",
        "J",
        "/K"
      ],
      "outputHeaders": [
        "Q"
      ],
      "rows": [
        {
          "inputs": [
            "L",
            "H",
            "X",
            "X",
            "X"
          ],
          "outputs": [
            "H"
          ],
          "note": "async preset"
        },
        {
          "inputs": [
            "H",
            "L",
            "X",
            "X",
            "X"
          ],
          "outputs": [
            "L"
          ],
          "note": "async clear"
        },
        {
          "inputs": [
            "H",
            "H",
            "↑",
            "L",
            "H"
          ],
          "outputs": [
            "Qn"
          ],
          "note": "hold"
        },
        {
          "inputs": [
            "H",
            "H",
            "↑",
            "H",
            "H"
          ],
          "outputs": [
            "H"
          ],
          "note": "set"
        },
        {
          "inputs": [
            "H",
            "H",
            "↑",
            "L",
            "L"
          ],
          "outputs": [
            "L"
          ],
          "note": "reset"
        },
        {
          "inputs": [
            "H",
            "H",
            "↑",
            "H",
            "L"
          ],
          "outputs": [
            "/Qn"
          ],
          "note": "toggle"
        }
      ]
    }
  },
  {
    "slug": "74ls112",
    "id": "74LS112",
    "kind": "part",
    "category": "logic",
    "subcategory": "Flip‑flop",
    "technology": "TTL (Low-power Schottky)",
    "description": "Dual JK flip‑flop, negative‑edge triggered, with preset/clear",
    "partNumbers": [
      {
        "part": "74LS112",
        "manufacturer": "Generic"
      },
      {
        "part": "SN74LS112",
        "manufacturer": "Texas Instruments"
      },
      {
        "part": "DM74LS112",
        "manufacturer": "Fairchild"
      },
      {
        "part": "DM74LS112",
        "manufacturer": "National Semiconductor"
      },
      {
        "part": "F74LS112",
        "manufacturer": "Fairchild"
      },
      {
        "part": "MC74LS112",
        "manufacturer": "Motorola"
      },
      {
        "part": "MC74LS112",
        "manufacturer": "ON Semiconductor"
      },
      {
        "part": "N74LS112",
        "manufacturer": "Signetics"
      },
      {
        "part": "N74LS112",
        "manufacturer": "Philips"
      },
      {
        "part": "S74LS112",
        "manufacturer": "Signetics"
      },
      {
        "part": "AM74LS112",
        "manufacturer": "AMD"
      },
      {
        "part": "TC74LS112",
        "manufacturer": "Toshiba"
      },
      {
        "part": "HD74LS112",
        "manufacturer": "Hitachi"
      },
      {
        "part": "HD74LS112",
        "manufacturer": "Renesas"
      },
      {
        "part": "UPD74LS112",
        "manufacturer": "NEC"
      },
      {
        "part": "MB74LS112",
        "manufacturer": "Fujitsu"
      },
      {
        "part": "M74LS112",
        "manufacturer": "SGS-Thomson"
      },
      {
        "part": "M74LS112",
        "manufacturer": "STMicroelectronics"
      },
      {
        "part": "RM74LS112",
        "manufacturer": "Raytheon"
      },
      {
        "part": "CD74LS112",
        "manufacturer": "RCA"
      },
      {
        "part": "CD74LS112",
        "manufacturer": "Harris"
      }
    ],
    "era": "1970s-present",
    "pinCount": 16,
    "packages": [
      "DIP-16"
    ],
    "datasheets": [
      {
        "url": "https://www.futurlec.com/74LS/74LS112.shtml"
      },
      {
        "url": "https://www.alldatasheet.com/view.jsp?Searchword=74LS112"
      },
      {
        "url": "https://www.datasheetarchive.com/74LS112-datasheet.html"
      }
    ],
    "replacements": [
      {
        "part": "74HCT112",
        "kind": "drop-in",
        "note": "CMOS, TTL-compatible inputs"
      },
      {
        "part": "74LS76",
        "kind": "functional",
        "note": "same feature set in a 16-pin pinout"
      },
      {
        "part": "74LS73",
        "kind": "functional",
        "note": "drop the presets"
      }
    ],
    "similarParts": "Similar: 74LS76 (positive‑edge JK), 74LS109 (JK)",
    "commonality": "N",
    "availability": "Surplus/eBay",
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
        "source": "hand-authored TTL reference (verify against datasheet)"
      },
      "functionTable": {
        "status": "unconfirmed",
        "confidence": "high",
        "source": "hand-authored from standard TTL function tables"
      },
      "replacements": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "hand-authored replacement guidance"
      }
    },
    "pinout": [
      "1CLK",
      "1K",
      "1J",
      "1PRE",
      "1Q",
      "1QB",
      "2CLR",
      "GND",
      "1CLR",
      "2QB",
      "2Q",
      "2PRE",
      "2J",
      "2K",
      "2CLK",
      "VCC"
    ],
    "specs": [
      {
        "label": "Supply voltage",
        "value": "5V"
      },
      {
        "label": "Era",
        "value": "1970s-present"
      },
      {
        "label": "Packages",
        "value": "DIP-16"
      }
    ],
    "simulatorDeviceId": "74LS112",
    "howItWorks": "Two negative-edge-triggered JK flip-flops, each with asynchronous active-low preset and clear - the fully-featured JK of the LS family and the usual choice for new synchronous designs of the era.\n\nOn each falling clock edge the standard JK truth table applies (hold, set, reset, toggle); preset and clear override the clock for initialisation. Negative-edge clocking lets the '112 read signals settled during the clock-high phase - a convenient property in mixed-edge control logic.",
    "functionTable": {
      "inputHeaders": [
        "/PRE",
        "/CLR",
        "CLK",
        "J",
        "K"
      ],
      "outputHeaders": [
        "Q"
      ],
      "rows": [
        {
          "inputs": [
            "L",
            "H",
            "X",
            "X",
            "X"
          ],
          "outputs": [
            "H"
          ],
          "note": "async preset"
        },
        {
          "inputs": [
            "H",
            "L",
            "X",
            "X",
            "X"
          ],
          "outputs": [
            "L"
          ],
          "note": "async clear"
        },
        {
          "inputs": [
            "H",
            "H",
            "↓",
            "L",
            "L"
          ],
          "outputs": [
            "Qn"
          ],
          "note": "hold"
        },
        {
          "inputs": [
            "H",
            "H",
            "↓",
            "H",
            "L"
          ],
          "outputs": [
            "H"
          ],
          "note": "set"
        },
        {
          "inputs": [
            "H",
            "H",
            "↓",
            "L",
            "H"
          ],
          "outputs": [
            "L"
          ],
          "note": "reset"
        },
        {
          "inputs": [
            "H",
            "H",
            "↓",
            "H",
            "H"
          ],
          "outputs": [
            "/Qn"
          ],
          "note": "toggle"
        }
      ]
    }
  },
  {
    "slug": "74ls113",
    "id": "74LS113",
    "kind": "part",
    "category": "logic",
    "subcategory": "Flip-flop",
    "technology": "TTL (Low-power Schottky)",
    "description": "Dual JK Edge-Triggered Flip-Flops with Preset",
    "partNumbers": [
      {
        "part": "74LS113",
        "manufacturer": "Generic"
      },
      {
        "part": "SN74LS113",
        "manufacturer": "Texas Instruments"
      },
      {
        "part": "DM74LS113",
        "manufacturer": "Fairchild"
      },
      {
        "part": "DM74LS113",
        "manufacturer": "National Semiconductor"
      },
      {
        "part": "F74LS113",
        "manufacturer": "Fairchild"
      },
      {
        "part": "MC74LS113",
        "manufacturer": "Motorola"
      },
      {
        "part": "MC74LS113",
        "manufacturer": "ON Semiconductor"
      },
      {
        "part": "N74LS113",
        "manufacturer": "Signetics"
      },
      {
        "part": "N74LS113",
        "manufacturer": "Philips"
      },
      {
        "part": "S74LS113",
        "manufacturer": "Signetics"
      },
      {
        "part": "AM74LS113",
        "manufacturer": "AMD"
      },
      {
        "part": "TC74LS113",
        "manufacturer": "Toshiba"
      },
      {
        "part": "HD74LS113",
        "manufacturer": "Hitachi"
      },
      {
        "part": "HD74LS113",
        "manufacturer": "Renesas"
      },
      {
        "part": "UPD74LS113",
        "manufacturer": "NEC"
      },
      {
        "part": "MB74LS113",
        "manufacturer": "Fujitsu"
      },
      {
        "part": "M74LS113",
        "manufacturer": "SGS-Thomson"
      },
      {
        "part": "M74LS113",
        "manufacturer": "STMicroelectronics"
      },
      {
        "part": "RM74LS113",
        "manufacturer": "Raytheon"
      },
      {
        "part": "CD74LS113",
        "manufacturer": "RCA"
      },
      {
        "part": "CD74LS113",
        "manufacturer": "Harris"
      }
    ],
    "era": "1970s-present",
    "pinCount": 14,
    "packages": [
      "DIP-14"
    ],
    "datasheets": [
      {
        "url": "https://www.alldatasheet.com/view.jsp?Searchword=74LS113"
      },
      {
        "url": "https://www.datasheetarchive.com/74LS113-datasheet.html"
      }
    ],
    "replacements": [
      {
        "part": "74LS112",
        "kind": "functional",
        "note": "adds clears in a 16-pin package"
      },
      {
        "part": "74HCT113",
        "kind": "drop-in",
        "note": "CMOS version where available"
      }
    ],
    "commonality": "N",
    "availability": "Check distributors",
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
        "source": "hand-authored TTL reference (verify against datasheet)"
      },
      "functionTable": {
        "status": "unconfirmed",
        "confidence": "high",
        "source": "hand-authored from standard TTL function tables"
      },
      "replacements": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "hand-authored replacement guidance"
      }
    },
    "pinout": [
      "1CLK",
      "1K",
      "1J",
      "1PRE",
      "2Q",
      "2QN",
      "GND",
      "2J",
      "2K",
      "2CLK",
      "1QN",
      "1Q",
      "1PRE",
      "VCC"
    ],
    "specs": [
      {
        "label": "Supply voltage",
        "value": "5V"
      },
      {
        "label": "Era",
        "value": "1970s-present"
      },
      {
        "label": "Packages",
        "value": "DIP-14"
      }
    ],
    "simulatorDeviceId": "74LS113",
    "howItWorks": "Two negative-edge-triggered JK flip-flops with asynchronous presets but no clear inputs - the 14-pin sibling of the '112 that trades the clears for a smaller package.\n\nBehaviour on the falling clock edge is standard JK. Initialisation must go through preset (forcing Q high) or through the synchronous inputs, which shapes where the part fits: set-dominant control flags and toggling stages that never need a hardware zero.",
    "functionTable": {
      "inputHeaders": [
        "/PRE",
        "CLK",
        "J",
        "K"
      ],
      "outputHeaders": [
        "Q"
      ],
      "rows": [
        {
          "inputs": [
            "L",
            "X",
            "X",
            "X"
          ],
          "outputs": [
            "H"
          ],
          "note": "async preset"
        },
        {
          "inputs": [
            "H",
            "↓",
            "L",
            "L"
          ],
          "outputs": [
            "Qn"
          ],
          "note": "hold"
        },
        {
          "inputs": [
            "H",
            "↓",
            "H",
            "L"
          ],
          "outputs": [
            "H"
          ],
          "note": "set"
        },
        {
          "inputs": [
            "H",
            "↓",
            "L",
            "H"
          ],
          "outputs": [
            "L"
          ],
          "note": "reset"
        },
        {
          "inputs": [
            "H",
            "↓",
            "H",
            "H"
          ],
          "outputs": [
            "/Qn"
          ],
          "note": "toggle"
        }
      ]
    }
  },
  {
    "slug": "74ls114",
    "id": "74LS114",
    "kind": "part",
    "category": "logic",
    "subcategory": "Flip-flop",
    "technology": "TTL (Low-power Schottky)",
    "description": "Dual JK Edge-Triggered Flip-Flops with Preset, Clear, Common Clock",
    "partNumbers": [
      {
        "part": "74LS114",
        "manufacturer": "Generic"
      },
      {
        "part": "SN74LS114",
        "manufacturer": "Texas Instruments"
      },
      {
        "part": "DM74LS114",
        "manufacturer": "Fairchild"
      },
      {
        "part": "DM74LS114",
        "manufacturer": "National Semiconductor"
      },
      {
        "part": "F74LS114",
        "manufacturer": "Fairchild"
      },
      {
        "part": "MC74LS114",
        "manufacturer": "Motorola"
      },
      {
        "part": "MC74LS114",
        "manufacturer": "ON Semiconductor"
      },
      {
        "part": "N74LS114",
        "manufacturer": "Signetics"
      },
      {
        "part": "N74LS114",
        "manufacturer": "Philips"
      },
      {
        "part": "S74LS114",
        "manufacturer": "Signetics"
      },
      {
        "part": "AM74LS114",
        "manufacturer": "AMD"
      },
      {
        "part": "TC74LS114",
        "manufacturer": "Toshiba"
      },
      {
        "part": "HD74LS114",
        "manufacturer": "Hitachi"
      },
      {
        "part": "HD74LS114",
        "manufacturer": "Renesas"
      },
      {
        "part": "UPD74LS114",
        "manufacturer": "NEC"
      },
      {
        "part": "MB74LS114",
        "manufacturer": "Fujitsu"
      },
      {
        "part": "M74LS114",
        "manufacturer": "SGS-Thomson"
      },
      {
        "part": "M74LS114",
        "manufacturer": "STMicroelectronics"
      },
      {
        "part": "RM74LS114",
        "manufacturer": "Raytheon"
      },
      {
        "part": "CD74LS114",
        "manufacturer": "RCA"
      },
      {
        "part": "CD74LS114",
        "manufacturer": "Harris"
      }
    ],
    "era": "1970s-present",
    "pinCount": 14,
    "packages": [
      "DIP-14"
    ],
    "datasheets": [
      {
        "url": "https://www.alldatasheet.com/view.jsp?Searchword=74LS114"
      },
      {
        "url": "https://www.datasheetarchive.com/74LS114-datasheet.html"
      }
    ],
    "replacements": [
      {
        "part": "74LS112",
        "kind": "functional",
        "note": "independent clocks and clears"
      },
      {
        "part": "74LS73",
        "kind": "functional",
        "note": "independent clocks, no presets"
      }
    ],
    "commonality": "N",
    "availability": "Check distributors",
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
        "source": "hand-authored TTL reference (verify against datasheet)"
      },
      "functionTable": {
        "status": "unconfirmed",
        "confidence": "high",
        "source": "hand-authored from standard TTL function tables"
      },
      "replacements": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "hand-authored replacement guidance"
      }
    },
    "pinout": [
      "1PRE",
      "1J",
      "1K",
      "CLK",
      "2J",
      "2QN",
      "GND",
      "1Q",
      "1QN",
      "2PRE",
      "2K",
      "2CLR",
      "1CLR",
      "VCC"
    ],
    "specs": [
      {
        "label": "Supply voltage",
        "value": "5V"
      },
      {
        "label": "Era",
        "value": "1970s-present"
      },
      {
        "label": "Packages",
        "value": "DIP-14"
      }
    ],
    "simulatorDeviceId": "74LS114",
    "howItWorks": "Two negative-edge JK flip-flops sharing one clock and one active-low clear, with individual presets - a 14-pin package bought by pooling the control pins.\n\nThe shared clock makes the '114 a natural two-bit synchronous element (twisted-ring stages, two-bit sequencers) where both flops must step together; the common clear initialises both at once.",
    "functionTable": {
      "inputHeaders": [
        "/PRE",
        "/CLR",
        "CLK",
        "J",
        "K"
      ],
      "outputHeaders": [
        "Q"
      ],
      "rows": [
        {
          "inputs": [
            "L",
            "H",
            "X",
            "X",
            "X"
          ],
          "outputs": [
            "H"
          ],
          "note": "async preset"
        },
        {
          "inputs": [
            "H",
            "L",
            "X",
            "X",
            "X"
          ],
          "outputs": [
            "L"
          ],
          "note": "async clear"
        },
        {
          "inputs": [
            "H",
            "H",
            "↓",
            "L",
            "L"
          ],
          "outputs": [
            "Qn"
          ],
          "note": "hold"
        },
        {
          "inputs": [
            "H",
            "H",
            "↓",
            "H",
            "L"
          ],
          "outputs": [
            "H"
          ],
          "note": "set"
        },
        {
          "inputs": [
            "H",
            "H",
            "↓",
            "L",
            "H"
          ],
          "outputs": [
            "L"
          ],
          "note": "reset"
        },
        {
          "inputs": [
            "H",
            "H",
            "↓",
            "H",
            "H"
          ],
          "outputs": [
            "/Qn"
          ],
          "note": "toggle"
        }
      ]
    }
  },
  {
    "slug": "74ls121",
    "id": "74LS121",
    "kind": "part",
    "category": "logic",
    "subcategory": "Timer/one-shot",
    "technology": "TTL (Low-power Schottky)",
    "description": "Monostable Multivibrator",
    "partNumbers": [
      {
        "part": "74LS121",
        "manufacturer": "Generic"
      },
      {
        "part": "SN74LS121",
        "manufacturer": "Texas Instruments"
      },
      {
        "part": "DM74LS121",
        "manufacturer": "Fairchild"
      },
      {
        "part": "DM74LS121",
        "manufacturer": "National Semiconductor"
      },
      {
        "part": "F74LS121",
        "manufacturer": "Fairchild"
      },
      {
        "part": "MC74LS121",
        "manufacturer": "Motorola"
      },
      {
        "part": "MC74LS121",
        "manufacturer": "ON Semiconductor"
      },
      {
        "part": "N74LS121",
        "manufacturer": "Signetics"
      },
      {
        "part": "N74LS121",
        "manufacturer": "Philips"
      },
      {
        "part": "S74LS121",
        "manufacturer": "Signetics"
      },
      {
        "part": "AM74LS121",
        "manufacturer": "AMD"
      },
      {
        "part": "TC74LS121",
        "manufacturer": "Toshiba"
      },
      {
        "part": "HD74LS121",
        "manufacturer": "Hitachi"
      },
      {
        "part": "HD74LS121",
        "manufacturer": "Renesas"
      },
      {
        "part": "UPD74LS121",
        "manufacturer": "NEC"
      },
      {
        "part": "MB74LS121",
        "manufacturer": "Fujitsu"
      },
      {
        "part": "M74LS121",
        "manufacturer": "SGS-Thomson"
      },
      {
        "part": "M74LS121",
        "manufacturer": "STMicroelectronics"
      },
      {
        "part": "RM74LS121",
        "manufacturer": "Raytheon"
      },
      {
        "part": "CD74LS121",
        "manufacturer": "RCA"
      },
      {
        "part": "CD74LS121",
        "manufacturer": "Harris"
      }
    ],
    "era": "1970s-present",
    "pinCount": 14,
    "packages": [
      "DIP-14"
    ],
    "datasheets": [
      {
        "url": "https://www.alldatasheet.com/view.jsp?Searchword=74LS121"
      },
      {
        "url": "https://www.datasheetarchive.com/74LS121-datasheet.html"
      }
    ],
    "replacements": [
      {
        "part": "74LS221",
        "kind": "functional",
        "note": "two '121-style one-shots with clear"
      },
      {
        "part": "74HCT123",
        "kind": "modern",
        "note": "retriggerable dual - different behaviour, check usage"
      },
      {
        "part": "555",
        "kind": "modern",
        "note": "monostable mode for slow pulses"
      }
    ],
    "commonality": "N",
    "availability": "Check distributors",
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
        "source": "hand-authored TTL reference (verify against datasheet)"
      },
      "functionTable": {
        "status": "unconfirmed",
        "confidence": "high",
        "source": "hand-authored from standard TTL function tables"
      },
      "replacements": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "hand-authored replacement guidance"
      }
    },
    "pinout": [
      "Q",
      "NC",
      "A1",
      "A2",
      "B",
      "QN",
      "GND",
      "NC",
      "RINT",
      "CEXT",
      "REXT/CEXT",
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
        "label": "Era",
        "value": "1970s-present"
      },
      {
        "label": "Packages",
        "value": "DIP-14"
      }
    ],
    "simulatorDeviceId": "74LS121",
    "howItWorks": "Single-shot (monostable multivibrator) with Schmitt-trigger gating: an edge on the A/B trigger inputs fires one output pulse whose width is set by an external resistor and capacitor (t ≈ 0.7·R·C), from tens of nanoseconds to seconds. NOT retriggerable - once fired, further edges are ignored until the pulse ends - and that predictability is why designs chose it.\n\nClassic duties: stretching narrow strobes, generating memory-timing pulses, delay generation, switch-press one-shots. Keep R·C leads short; timing parts of this era drift with temperature and supply.",
    "functionTable": {
      "inputHeaders": [
        "A1 A2 B"
      ],
      "outputHeaders": [
        "Q"
      ],
      "rows": [
        {
          "inputs": [
            "falling A (B high)"
          ],
          "outputs": [
            "pulse"
          ],
          "note": "width ≈ 0.7·R·C"
        },
        {
          "inputs": [
            "rising B (an A low)"
          ],
          "outputs": [
            "pulse"
          ],
          "note": "Schmitt-conditioned trigger"
        },
        {
          "inputs": [
            "during pulse"
          ],
          "outputs": [
            "unchanged"
          ],
          "note": "not retriggerable"
        }
      ]
    }
  },
  {
    "slug": "74ls122",
    "id": "74LS122",
    "kind": "part",
    "category": "logic",
    "subcategory": "Timer/one-shot",
    "technology": "TTL (Low-power Schottky)",
    "description": "Retriggerable Monostable Multivibrator",
    "partNumbers": [
      {
        "part": "74LS122",
        "manufacturer": "Generic"
      },
      {
        "part": "SN74LS122",
        "manufacturer": "Texas Instruments"
      },
      {
        "part": "DM74LS122",
        "manufacturer": "Fairchild"
      },
      {
        "part": "DM74LS122",
        "manufacturer": "National Semiconductor"
      },
      {
        "part": "F74LS122",
        "manufacturer": "Fairchild"
      },
      {
        "part": "MC74LS122",
        "manufacturer": "Motorola"
      },
      {
        "part": "MC74LS122",
        "manufacturer": "ON Semiconductor"
      },
      {
        "part": "N74LS122",
        "manufacturer": "Signetics"
      },
      {
        "part": "N74LS122",
        "manufacturer": "Philips"
      },
      {
        "part": "S74LS122",
        "manufacturer": "Signetics"
      },
      {
        "part": "AM74LS122",
        "manufacturer": "AMD"
      },
      {
        "part": "TC74LS122",
        "manufacturer": "Toshiba"
      },
      {
        "part": "HD74LS122",
        "manufacturer": "Hitachi"
      },
      {
        "part": "HD74LS122",
        "manufacturer": "Renesas"
      },
      {
        "part": "UPD74LS122",
        "manufacturer": "NEC"
      },
      {
        "part": "MB74LS122",
        "manufacturer": "Fujitsu"
      },
      {
        "part": "M74LS122",
        "manufacturer": "SGS-Thomson"
      },
      {
        "part": "M74LS122",
        "manufacturer": "STMicroelectronics"
      },
      {
        "part": "RM74LS122",
        "manufacturer": "Raytheon"
      },
      {
        "part": "CD74LS122",
        "manufacturer": "RCA"
      },
      {
        "part": "CD74LS122",
        "manufacturer": "Harris"
      }
    ],
    "era": "1970s-present",
    "pinCount": 14,
    "packages": [
      "DIP-14"
    ],
    "datasheets": [
      {
        "url": "https://www.ti.com/lit/ds/symlink/sn74ls122.pdf"
      },
      {
        "url": "https://www.futurlec.com/74LS/74LS122.shtml"
      },
      {
        "url": "https://www.alldatasheet.com/view.jsp?Searchword=74LS122"
      },
      {
        "url": "https://www.datasheetarchive.com/74LS122-datasheet.html"
      }
    ],
    "replacements": [
      {
        "part": "74LS123",
        "kind": "functional",
        "note": "dual version - one section, same behaviour"
      },
      {
        "part": "74HCT123",
        "kind": "modern",
        "note": "CMOS dual retriggerable"
      }
    ],
    "commonality": "N",
    "availability": "Check distributors",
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
        "source": "hand-authored TTL reference (verify against datasheet)"
      },
      "replacements": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "hand-authored replacement guidance"
      }
    },
    "pinout": [
      "A1",
      "A2",
      "B1",
      "B2",
      "CLR",
      "QN",
      "GND",
      "Q",
      "REXT/CEXT",
      "NC",
      "CEXT",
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
        "label": "Era",
        "value": "1970s-present"
      },
      {
        "label": "Packages",
        "value": "DIP-14"
      }
    ],
    "simulatorDeviceId": "74LS122",
    "howItWorks": "Single RETRIGGERABLE one-shot with clear: each qualifying trigger edge restarts the timing interval, so a pulse train faster than the period holds Q high continuously - the missing-pulse / watchdog behaviour.\n\nInternal timing resistor optional, external R·C for real designs. Use for activity detectors ('data still arriving'), pulse stretching that must follow bursts, and watchdogs; use the non-retriggerable '121 when one fixed pulse per event is the contract."
  },
  {
    "slug": "74ls123",
    "id": "74LS123",
    "kind": "part",
    "category": "logic",
    "subcategory": "Timer/one‑shot",
    "technology": "TTL (Low-power Schottky)",
    "description": "Dual retriggerable monostable multivibrator (one‑shot)",
    "partNumbers": [
      {
        "part": "74LS123",
        "manufacturer": "Generic"
      },
      {
        "part": "SN74LS123",
        "manufacturer": "Texas Instruments"
      },
      {
        "part": "DM74LS123",
        "manufacturer": "Fairchild"
      },
      {
        "part": "DM74LS123",
        "manufacturer": "National Semiconductor"
      },
      {
        "part": "F74LS123",
        "manufacturer": "Fairchild"
      },
      {
        "part": "MC74LS123",
        "manufacturer": "Motorola"
      },
      {
        "part": "MC74LS123",
        "manufacturer": "ON Semiconductor"
      },
      {
        "part": "N74LS123",
        "manufacturer": "Signetics"
      },
      {
        "part": "N74LS123",
        "manufacturer": "Philips"
      },
      {
        "part": "S74LS123",
        "manufacturer": "Signetics"
      },
      {
        "part": "AM74LS123",
        "manufacturer": "AMD"
      },
      {
        "part": "TC74LS123",
        "manufacturer": "Toshiba"
      },
      {
        "part": "HD74LS123",
        "manufacturer": "Hitachi"
      },
      {
        "part": "HD74LS123",
        "manufacturer": "Renesas"
      },
      {
        "part": "UPD74LS123",
        "manufacturer": "NEC"
      },
      {
        "part": "MB74LS123",
        "manufacturer": "Fujitsu"
      },
      {
        "part": "M74LS123",
        "manufacturer": "SGS-Thomson"
      },
      {
        "part": "M74LS123",
        "manufacturer": "STMicroelectronics"
      },
      {
        "part": "RM74LS123",
        "manufacturer": "Raytheon"
      },
      {
        "part": "CD74LS123",
        "manufacturer": "RCA"
      },
      {
        "part": "CD74LS123",
        "manufacturer": "Harris"
      }
    ],
    "era": "1970s-present",
    "pinCount": 16,
    "packages": [
      "DIP-16"
    ],
    "datasheets": [
      {
        "url": "https://www.ti.com/lit/ds/symlink/sn74ls123.pdf"
      },
      {
        "url": "https://www.futurlec.com/74LS/74LS123.shtml"
      },
      {
        "url": "https://www.alldatasheet.com/view.jsp?Searchword=74LS123"
      },
      {
        "url": "https://www.datasheetarchive.com/74LS123-datasheet.html"
      }
    ],
    "replacements": [
      {
        "part": "74HCT123",
        "kind": "drop-in",
        "note": "CMOS, TTL-compatible inputs"
      },
      {
        "part": "74LS221",
        "kind": "functional",
        "note": "non-retriggerable dual with Schmitt triggers"
      }
    ],
    "similarParts": "Similar: 74LS221 (non‑retriggerable), CMOS 74HC123",
    "commonality": "M",
    "availability": "Digi‑Key/Mouser; useful for pulse stretching",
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
        "source": "hand-authored TTL reference (verify against datasheet)"
      },
      "functionTable": {
        "status": "unconfirmed",
        "confidence": "high",
        "source": "hand-authored from standard TTL function tables"
      },
      "replacements": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "hand-authored replacement guidance"
      }
    },
    "pinout": [
      "1A",
      "1B",
      "1CLR",
      "1QN",
      "2Q",
      "2C",
      "2RC",
      "GND",
      "1RC",
      "1C",
      "1Q",
      "2QN",
      "2CLR",
      "2C",
      "2RC",
      "VCC"
    ],
    "specs": [
      {
        "label": "Supply voltage",
        "value": "5V"
      },
      {
        "label": "Era",
        "value": "1970s-present"
      },
      {
        "label": "Packages",
        "value": "DIP-16"
      }
    ],
    "simulatorDeviceId": "74LS123",
    "howItWorks": "Two independent retriggerable one-shots with active-low clears: per section, an edge on A (falling) or B (rising) fires Q for t ≈ 0.45·R·C (LS formula); triggers during the pulse RESTART it; /CLR terminates it immediately.\n\nThe general-purpose timing Swiss army knife of TTL boards - keyboard debounce windows, DRAM timing chains, missing-pulse detectors, power-on delays. Two sections cross-coupled make a crude astable. Timing accuracy is modest; anything precise moved to crystals.",
    "functionTable": {
      "inputHeaders": [
        "/CLR",
        "A",
        "B"
      ],
      "outputHeaders": [
        "Q"
      ],
      "rows": [
        {
          "inputs": [
            "H",
            "↓",
            "H"
          ],
          "outputs": [
            "pulse"
          ],
          "note": "trigger"
        },
        {
          "inputs": [
            "H",
            "L",
            "↑"
          ],
          "outputs": [
            "pulse"
          ],
          "note": "trigger"
        },
        {
          "inputs": [
            "H",
            "trigger during pulse"
          ],
          "outputs": [
            "extends"
          ],
          "note": "retriggerable"
        },
        {
          "inputs": [
            "L",
            "X",
            "X"
          ],
          "outputs": [
            "L"
          ],
          "note": "clear ends pulse"
        }
      ]
    }
  },
  {
    "slug": "74ls125",
    "id": "74LS125",
    "kind": "part",
    "category": "logic",
    "subcategory": "Buffer",
    "technology": "TTL (Low-power Schottky)",
    "description": "Quad buffer with independent 3‑state outputs (non‑inverting)",
    "partNumbers": [
      {
        "part": "74LS125",
        "manufacturer": "Generic"
      },
      {
        "part": "SN74LS125",
        "manufacturer": "Texas Instruments"
      },
      {
        "part": "DM74LS125",
        "manufacturer": "Fairchild"
      },
      {
        "part": "DM74LS125",
        "manufacturer": "National Semiconductor"
      },
      {
        "part": "F74LS125",
        "manufacturer": "Fairchild"
      },
      {
        "part": "MC74LS125",
        "manufacturer": "Motorola"
      },
      {
        "part": "MC74LS125",
        "manufacturer": "ON Semiconductor"
      },
      {
        "part": "N74LS125",
        "manufacturer": "Signetics"
      },
      {
        "part": "N74LS125",
        "manufacturer": "Philips"
      },
      {
        "part": "S74LS125",
        "manufacturer": "Signetics"
      },
      {
        "part": "AM74LS125",
        "manufacturer": "AMD"
      },
      {
        "part": "TC74LS125",
        "manufacturer": "Toshiba"
      },
      {
        "part": "HD74LS125",
        "manufacturer": "Hitachi"
      },
      {
        "part": "HD74LS125",
        "manufacturer": "Renesas"
      },
      {
        "part": "UPD74LS125",
        "manufacturer": "NEC"
      },
      {
        "part": "MB74LS125",
        "manufacturer": "Fujitsu"
      },
      {
        "part": "M74LS125",
        "manufacturer": "SGS-Thomson"
      },
      {
        "part": "M74LS125",
        "manufacturer": "STMicroelectronics"
      },
      {
        "part": "RM74LS125",
        "manufacturer": "Raytheon"
      },
      {
        "part": "CD74LS125",
        "manufacturer": "RCA"
      },
      {
        "part": "CD74LS125",
        "manufacturer": "Harris"
      }
    ],
    "era": "1970s-present",
    "pinCount": 14,
    "packages": [
      "DIP-14"
    ],
    "datasheets": [
      {
        "url": "https://www.futurlec.com/74LS/74LS125.shtml"
      },
      {
        "url": "https://www.alldatasheet.com/view.jsp?Searchword=74LS125"
      },
      {
        "url": "https://www.datasheetarchive.com/74LS125-datasheet.html"
      }
    ],
    "replacements": [
      {
        "part": "74HCT125",
        "kind": "drop-in",
        "note": "CMOS, TTL-compatible inputs"
      },
      {
        "part": "74LS126",
        "kind": "functional",
        "note": "active-high enables"
      },
      {
        "part": "74LS244",
        "kind": "functional",
        "note": "octal with grouped enables"
      }
    ],
    "similarParts": "Similar: 74LS126 (non‑inverting, opposite enable polarity in some families), 74LS244 (octal)",
    "commonality": "Y",
    "availability": "Digi‑Key/Mouser; common for bus isolation",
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
        "source": "hand-authored TTL reference (verify against datasheet)"
      },
      "functionTable": {
        "status": "unconfirmed",
        "confidence": "high",
        "source": "hand-authored from standard TTL function tables"
      },
      "replacements": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "hand-authored replacement guidance"
      }
    },
    "pinout": [
      "1OE",
      "1A",
      "1Y",
      "2OE",
      "2A",
      "2Y",
      "GND",
      "3Y",
      "3A",
      "3OE",
      "4Y",
      "4A",
      "4OE",
      "VCC"
    ],
    "specs": [
      {
        "label": "Supply voltage",
        "value": "5V"
      },
      {
        "label": "Era",
        "value": "1970s-present"
      },
      {
        "label": "Packages",
        "value": "DIP-14"
      }
    ],
    "simulatorDeviceId": "74LS125",
    "howItWorks": "Four independent non-inverting buffers, each with its OWN active-LOW output enable: /OE low drives the output, high floats it.\n\nThe fine-grained bus part: single-signal bus taps, one-off level isolation, poor-man's open-collector (data high, drive the enable). The '126 is identical with active-high enables.",
    "functionTable": {
      "inputHeaders": [
        "/OE",
        "A"
      ],
      "outputHeaders": [
        "Y"
      ],
      "rows": [
        {
          "inputs": [
            "L",
            "H"
          ],
          "outputs": [
            "H"
          ]
        },
        {
          "inputs": [
            "L",
            "L"
          ],
          "outputs": [
            "L"
          ]
        },
        {
          "inputs": [
            "H",
            "X"
          ],
          "outputs": [
            "Z"
          ],
          "note": "floating"
        }
      ]
    }
  },
  {
    "slug": "74ls126",
    "id": "74LS126",
    "kind": "part",
    "category": "logic",
    "subcategory": "Buffer",
    "technology": "TTL (Low-power Schottky)",
    "description": "Quad buffer with 3‑state outputs (non‑inverting)",
    "partNumbers": [
      {
        "part": "74LS126",
        "manufacturer": "Generic"
      },
      {
        "part": "SN74LS126",
        "manufacturer": "Texas Instruments"
      },
      {
        "part": "DM74LS126",
        "manufacturer": "Fairchild"
      },
      {
        "part": "DM74LS126",
        "manufacturer": "National Semiconductor"
      },
      {
        "part": "F74LS126",
        "manufacturer": "Fairchild"
      },
      {
        "part": "MC74LS126",
        "manufacturer": "Motorola"
      },
      {
        "part": "MC74LS126",
        "manufacturer": "ON Semiconductor"
      },
      {
        "part": "N74LS126",
        "manufacturer": "Signetics"
      },
      {
        "part": "N74LS126",
        "manufacturer": "Philips"
      },
      {
        "part": "S74LS126",
        "manufacturer": "Signetics"
      },
      {
        "part": "AM74LS126",
        "manufacturer": "AMD"
      },
      {
        "part": "TC74LS126",
        "manufacturer": "Toshiba"
      },
      {
        "part": "HD74LS126",
        "manufacturer": "Hitachi"
      },
      {
        "part": "HD74LS126",
        "manufacturer": "Renesas"
      },
      {
        "part": "UPD74LS126",
        "manufacturer": "NEC"
      },
      {
        "part": "MB74LS126",
        "manufacturer": "Fujitsu"
      },
      {
        "part": "M74LS126",
        "manufacturer": "SGS-Thomson"
      },
      {
        "part": "M74LS126",
        "manufacturer": "STMicroelectronics"
      },
      {
        "part": "RM74LS126",
        "manufacturer": "Raytheon"
      },
      {
        "part": "CD74LS126",
        "manufacturer": "RCA"
      },
      {
        "part": "CD74LS126",
        "manufacturer": "Harris"
      }
    ],
    "era": "1970s-present",
    "pinCount": 14,
    "packages": [
      "DIP-14"
    ],
    "datasheets": [
      {
        "url": "https://www.futurlec.com/74LS/74LS126.shtml"
      },
      {
        "url": "https://www.alldatasheet.com/view.jsp?Searchword=74LS126"
      },
      {
        "url": "https://www.datasheetarchive.com/74LS126-datasheet.html"
      }
    ],
    "replacements": [
      {
        "part": "74HCT126",
        "kind": "drop-in",
        "note": "CMOS, TTL-compatible inputs"
      },
      {
        "part": "74LS125",
        "kind": "functional",
        "note": "active-low enables"
      }
    ],
    "similarParts": "Similar: 74LS125; check enable polarity in your symbol/datasheet",
    "commonality": "M",
    "availability": "Digi‑Key/Mouser",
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
        "source": "hand-authored TTL reference (verify against datasheet)"
      },
      "functionTable": {
        "status": "unconfirmed",
        "confidence": "high",
        "source": "hand-authored from standard TTL function tables"
      },
      "replacements": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "hand-authored replacement guidance"
      }
    },
    "pinout": [
      "1OE",
      "1A",
      "1Y",
      "2OE",
      "2A",
      "2Y",
      "GND",
      "3Y",
      "3A",
      "3OE",
      "4Y",
      "4A",
      "4OE",
      "VCC"
    ],
    "specs": [
      {
        "label": "Supply voltage",
        "value": "5V"
      },
      {
        "label": "Era",
        "value": "1970s-present"
      },
      {
        "label": "Packages",
        "value": "DIP-14"
      }
    ],
    "simulatorDeviceId": "74LS126",
    "howItWorks": "Four independent non-inverting buffers with active-HIGH per-buffer output enables - the '125 with the enable sense flipped: OE high drives, low floats.\n\nPick by which polarity your control logic already produces.",
    "functionTable": {
      "inputHeaders": [
        "OE",
        "A"
      ],
      "outputHeaders": [
        "Y"
      ],
      "rows": [
        {
          "inputs": [
            "H",
            "H"
          ],
          "outputs": [
            "H"
          ]
        },
        {
          "inputs": [
            "H",
            "L"
          ],
          "outputs": [
            "L"
          ]
        },
        {
          "inputs": [
            "L",
            "X"
          ],
          "outputs": [
            "Z"
          ],
          "note": "floating"
        }
      ]
    }
  },
  {
    "slug": "74ls132",
    "id": "74LS132",
    "kind": "part",
    "category": "logic",
    "subcategory": "Schmitt trigger gate",
    "technology": "TTL (Low-power Schottky)",
    "description": "Quad 2‑input NAND with Schmitt‑trigger inputs",
    "partNumbers": [
      {
        "part": "74LS132",
        "manufacturer": "Generic"
      },
      {
        "part": "SN74LS132",
        "manufacturer": "Texas Instruments"
      },
      {
        "part": "DM74LS132",
        "manufacturer": "Fairchild"
      },
      {
        "part": "DM74LS132",
        "manufacturer": "National Semiconductor"
      },
      {
        "part": "F74LS132",
        "manufacturer": "Fairchild"
      },
      {
        "part": "MC74LS132",
        "manufacturer": "Motorola"
      },
      {
        "part": "MC74LS132",
        "manufacturer": "ON Semiconductor"
      },
      {
        "part": "N74LS132",
        "manufacturer": "Signetics"
      },
      {
        "part": "N74LS132",
        "manufacturer": "Philips"
      },
      {
        "part": "S74LS132",
        "manufacturer": "Signetics"
      },
      {
        "part": "AM74LS132",
        "manufacturer": "AMD"
      },
      {
        "part": "TC74LS132",
        "manufacturer": "Toshiba"
      },
      {
        "part": "HD74LS132",
        "manufacturer": "Hitachi"
      },
      {
        "part": "HD74LS132",
        "manufacturer": "Renesas"
      },
      {
        "part": "UPD74LS132",
        "manufacturer": "NEC"
      },
      {
        "part": "MB74LS132",
        "manufacturer": "Fujitsu"
      },
      {
        "part": "M74LS132",
        "manufacturer": "SGS-Thomson"
      },
      {
        "part": "M74LS132",
        "manufacturer": "STMicroelectronics"
      },
      {
        "part": "RM74LS132",
        "manufacturer": "Raytheon"
      },
      {
        "part": "CD74LS132",
        "manufacturer": "RCA"
      },
      {
        "part": "CD74LS132",
        "manufacturer": "Harris"
      }
    ],
    "era": "1970s-present",
    "pinCount": 14,
    "packages": [
      "DIP-14"
    ],
    "datasheets": [
      {
        "url": "https://www.ti.com/lit/ds/symlink/sn74ls132.pdf"
      },
      {
        "url": "https://www.futurlec.com/74LS/74LS132.shtml"
      },
      {
        "url": "https://www.alldatasheet.com/view.jsp?Searchword=74LS132"
      },
      {
        "url": "https://www.datasheetarchive.com/74LS132-datasheet.html"
      }
    ],
    "replacements": [
      {
        "part": "74HCT132",
        "kind": "drop-in",
        "note": "CMOS Schmitt NAND, TTL-compatible inputs"
      },
      {
        "part": "74LS14",
        "kind": "functional",
        "note": "hex Schmitt inverter when only inversion is needed"
      },
      {
        "part": "74LS00",
        "kind": "functional",
        "note": "plain NAND where inputs are already clean"
      }
    ],
    "similarParts": "Similar: 74LS00 (no Schmitt), 74LS14 (Schmitt inverter)",
    "commonality": "M",
    "availability": "Digi‑Key/Mouser",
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
        "source": "hand-authored TTL reference (verify against datasheet)"
      },
      "functionTable": {
        "status": "unconfirmed",
        "confidence": "high",
        "source": "hand-authored from standard TTL function tables"
      },
      "replacements": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "hand-authored replacement guidance"
      }
    },
    "pinout": [
      "1A",
      "1B",
      "1Y",
      "2A",
      "2B",
      "2Y",
      "GND",
      "3Y",
      "3A",
      "3B",
      "4Y",
      "4A",
      "4B",
      "VCC"
    ],
    "specs": [
      {
        "label": "Supply voltage",
        "value": "5V"
      },
      {
        "label": "Era",
        "value": "1970s-present"
      },
      {
        "label": "Packages",
        "value": "DIP-14"
      }
    ],
    "simulatorDeviceId": "74LS132",
    "howItWorks": "Quad 2-input NAND with Schmitt-trigger inputs: NAND logic plus input hysteresis (typically 0.8 V), so slow or noisy edges switch the output exactly once.\n\nThe go-to gate for debouncing switches, receiving signals off ribbon cables, and building simple RC oscillators - one gate, one resistor and one capacitor make a serviceable square-wave source. Where no signal conditioning is needed the plain 74LS00 is cheaper and slightly faster.",
    "functionTable": {
      "inputHeaders": [
        "A",
        "B"
      ],
      "outputHeaders": [
        "Y"
      ],
      "rows": [
        {
          "inputs": [
            "L",
            "X"
          ],
          "outputs": [
            "H"
          ]
        },
        {
          "inputs": [
            "X",
            "L"
          ],
          "outputs": [
            "H"
          ]
        },
        {
          "inputs": [
            "H",
            "H"
          ],
          "outputs": [
            "L"
          ]
        }
      ],
      "note": "Per gate. Y = /(A·B)"
    }
  },
  {
    "slug": "74ls133",
    "id": "74LS133",
    "kind": "part",
    "category": "logic",
    "subcategory": "Logic gate",
    "technology": "TTL (Low-power Schottky)",
    "description": "13-Input NAND Gate",
    "partNumbers": [
      {
        "part": "74LS133",
        "manufacturer": "Generic"
      },
      {
        "part": "SN74LS133",
        "manufacturer": "Texas Instruments"
      },
      {
        "part": "DM74LS133",
        "manufacturer": "Fairchild"
      },
      {
        "part": "DM74LS133",
        "manufacturer": "National Semiconductor"
      },
      {
        "part": "F74LS133",
        "manufacturer": "Fairchild"
      },
      {
        "part": "MC74LS133",
        "manufacturer": "Motorola"
      },
      {
        "part": "MC74LS133",
        "manufacturer": "ON Semiconductor"
      },
      {
        "part": "N74LS133",
        "manufacturer": "Signetics"
      },
      {
        "part": "N74LS133",
        "manufacturer": "Philips"
      },
      {
        "part": "S74LS133",
        "manufacturer": "Signetics"
      },
      {
        "part": "AM74LS133",
        "manufacturer": "AMD"
      },
      {
        "part": "TC74LS133",
        "manufacturer": "Toshiba"
      },
      {
        "part": "HD74LS133",
        "manufacturer": "Hitachi"
      },
      {
        "part": "HD74LS133",
        "manufacturer": "Renesas"
      },
      {
        "part": "UPD74LS133",
        "manufacturer": "NEC"
      },
      {
        "part": "MB74LS133",
        "manufacturer": "Fujitsu"
      },
      {
        "part": "M74LS133",
        "manufacturer": "SGS-Thomson"
      },
      {
        "part": "M74LS133",
        "manufacturer": "STMicroelectronics"
      },
      {
        "part": "RM74LS133",
        "manufacturer": "Raytheon"
      },
      {
        "part": "CD74LS133",
        "manufacturer": "RCA"
      },
      {
        "part": "CD74LS133",
        "manufacturer": "Harris"
      }
    ],
    "era": "1970s-present",
    "pinCount": 16,
    "packages": [
      "DIP-16"
    ],
    "datasheets": [
      {
        "url": "https://www.alldatasheet.com/view.jsp?Searchword=74LS133"
      },
      {
        "url": "https://www.datasheetarchive.com/74LS133-datasheet.html"
      }
    ],
    "replacements": [
      {
        "part": "74LS30",
        "kind": "functional",
        "note": "8-input NAND when the term fits"
      },
      {
        "part": "74LS688",
        "kind": "modern",
        "note": "8-bit comparator decodes an exact address more flexibly"
      }
    ],
    "commonality": "N",
    "availability": "Check distributors",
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
        "source": "hand-authored TTL reference (verify against datasheet)"
      },
      "functionTable": {
        "status": "unconfirmed",
        "confidence": "high",
        "source": "hand-authored from standard TTL function tables"
      },
      "replacements": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "hand-authored replacement guidance"
      }
    },
    "pinout": [
      "A",
      "B",
      "C",
      "D",
      "E",
      "F",
      "G",
      "GND",
      "H",
      "I",
      "J",
      "K",
      "L",
      "M",
      "N",
      "VCC"
    ],
    "specs": [
      {
        "label": "Supply voltage",
        "value": "5V"
      },
      {
        "label": "Era",
        "value": "1970s-present"
      },
      {
        "label": "Packages",
        "value": "DIP-16"
      }
    ],
    "simulatorDeviceId": "74LS133",
    "howItWorks": "A single 13-input NAND gate in a 16-pin package - the widest AND term in the LS family. The output is low only when all thirteen inputs are high.\n\nIts classic job is address decoding: detect one exact combination across a wide address bus with a single gate delay. Tie unused inputs high so they do not break the term.",
    "functionTable": {
      "inputHeaders": [
        "A1…A13"
      ],
      "outputHeaders": [
        "Y"
      ],
      "rows": [
        {
          "inputs": [
            "all H"
          ],
          "outputs": [
            "L"
          ]
        },
        {
          "inputs": [
            "any L"
          ],
          "outputs": [
            "H"
          ]
        }
      ],
      "note": "Y = /(A1·…·A13)"
    }
  },
  {
    "slug": "74ls134",
    "id": "74LS134",
    "kind": "part",
    "category": "logic",
    "subcategory": "Logic gate",
    "technology": "TTL (Low-power Schottky)",
    "description": "12-Input NAND Gate with Tri-State Output",
    "partNumbers": [
      {
        "part": "74LS134",
        "manufacturer": "Generic"
      },
      {
        "part": "SN74LS134",
        "manufacturer": "Texas Instruments"
      },
      {
        "part": "DM74LS134",
        "manufacturer": "Fairchild"
      },
      {
        "part": "DM74LS134",
        "manufacturer": "National Semiconductor"
      },
      {
        "part": "F74LS134",
        "manufacturer": "Fairchild"
      },
      {
        "part": "MC74LS134",
        "manufacturer": "Motorola"
      },
      {
        "part": "MC74LS134",
        "manufacturer": "ON Semiconductor"
      },
      {
        "part": "N74LS134",
        "manufacturer": "Signetics"
      },
      {
        "part": "N74LS134",
        "manufacturer": "Philips"
      },
      {
        "part": "S74LS134",
        "manufacturer": "Signetics"
      },
      {
        "part": "AM74LS134",
        "manufacturer": "AMD"
      },
      {
        "part": "TC74LS134",
        "manufacturer": "Toshiba"
      },
      {
        "part": "HD74LS134",
        "manufacturer": "Hitachi"
      },
      {
        "part": "HD74LS134",
        "manufacturer": "Renesas"
      },
      {
        "part": "UPD74LS134",
        "manufacturer": "NEC"
      },
      {
        "part": "MB74LS134",
        "manufacturer": "Fujitsu"
      },
      {
        "part": "M74LS134",
        "manufacturer": "SGS-Thomson"
      },
      {
        "part": "M74LS134",
        "manufacturer": "STMicroelectronics"
      },
      {
        "part": "RM74LS134",
        "manufacturer": "Raytheon"
      },
      {
        "part": "CD74LS134",
        "manufacturer": "RCA"
      },
      {
        "part": "CD74LS134",
        "manufacturer": "Harris"
      }
    ],
    "era": "1970s-present",
    "pinCount": 16,
    "packages": [
      "DIP-16"
    ],
    "datasheets": [
      {
        "url": "https://www.alldatasheet.com/view.jsp?Searchword=74LS134"
      },
      {
        "url": "https://www.datasheetarchive.com/74LS134-datasheet.html"
      }
    ],
    "replacements": [
      {
        "part": "74LS133",
        "kind": "functional",
        "note": "13-input NAND without the three-state output"
      }
    ],
    "commonality": "N",
    "availability": "Check distributors",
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
        "source": "hand-authored TTL reference (verify against datasheet)"
      },
      "functionTable": {
        "status": "unconfirmed",
        "confidence": "high",
        "source": "hand-authored from standard TTL function tables"
      },
      "replacements": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "hand-authored replacement guidance"
      }
    },
    "pinout": [
      "A",
      "B",
      "C",
      "D",
      "E",
      "F",
      "G",
      "GND",
      "H",
      "J",
      "K",
      "Y",
      "OE",
      "M",
      "L",
      "VCC"
    ],
    "specs": [
      {
        "label": "Supply voltage",
        "value": "5V"
      },
      {
        "label": "Era",
        "value": "1970s-present"
      },
      {
        "label": "Packages",
        "value": "DIP-16"
      }
    ],
    "simulatorDeviceId": "74LS134",
    "howItWorks": "A 12-input NAND gate with a three-state output: an active-low output-enable pin (OE) lets the gate drive a shared bus line, releasing it to high impedance when deasserted.\n\nWith OE low the output behaves as a normal NAND of the twelve inputs; with OE high the output floats regardless of the inputs. A niche part - wide decode straight onto a bus - and correspondingly rare.",
    "functionTable": {
      "inputHeaders": [
        "OE",
        "A1…A12"
      ],
      "outputHeaders": [
        "Y"
      ],
      "rows": [
        {
          "inputs": [
            "L",
            "all H"
          ],
          "outputs": [
            "L"
          ]
        },
        {
          "inputs": [
            "L",
            "any L"
          ],
          "outputs": [
            "H"
          ]
        },
        {
          "inputs": [
            "H",
            "X"
          ],
          "outputs": [
            "Z"
          ],
          "note": "high impedance"
        }
      ]
    }
  },
  {
    "slug": "74ls136",
    "id": "74LS136",
    "kind": "part",
    "category": "logic",
    "subcategory": "Logic gate",
    "technology": "TTL (Low-power Schottky)",
    "description": "Quad 2‑input XOR with open‑collector outputs",
    "partNumbers": [
      {
        "part": "74LS136",
        "manufacturer": "Generic"
      },
      {
        "part": "SN74LS136",
        "manufacturer": "Texas Instruments"
      },
      {
        "part": "DM74LS136",
        "manufacturer": "Fairchild"
      },
      {
        "part": "DM74LS136",
        "manufacturer": "National Semiconductor"
      },
      {
        "part": "F74LS136",
        "manufacturer": "Fairchild"
      },
      {
        "part": "MC74LS136",
        "manufacturer": "Motorola"
      },
      {
        "part": "MC74LS136",
        "manufacturer": "ON Semiconductor"
      },
      {
        "part": "N74LS136",
        "manufacturer": "Signetics"
      },
      {
        "part": "N74LS136",
        "manufacturer": "Philips"
      },
      {
        "part": "S74LS136",
        "manufacturer": "Signetics"
      },
      {
        "part": "AM74LS136",
        "manufacturer": "AMD"
      },
      {
        "part": "TC74LS136",
        "manufacturer": "Toshiba"
      },
      {
        "part": "HD74LS136",
        "manufacturer": "Hitachi"
      },
      {
        "part": "HD74LS136",
        "manufacturer": "Renesas"
      },
      {
        "part": "UPD74LS136",
        "manufacturer": "NEC"
      },
      {
        "part": "MB74LS136",
        "manufacturer": "Fujitsu"
      },
      {
        "part": "M74LS136",
        "manufacturer": "SGS-Thomson"
      },
      {
        "part": "M74LS136",
        "manufacturer": "STMicroelectronics"
      },
      {
        "part": "RM74LS136",
        "manufacturer": "Raytheon"
      },
      {
        "part": "CD74LS136",
        "manufacturer": "RCA"
      },
      {
        "part": "CD74LS136",
        "manufacturer": "Harris"
      }
    ],
    "era": "1970s-present",
    "pinCount": 14,
    "packages": [
      "DIP-14"
    ],
    "datasheets": [
      {
        "url": "https://www.ti.com/lit/ds/symlink/sn74ls136.pdf"
      },
      {
        "url": "https://www.futurlec.com/74LS/74LS136.shtml"
      },
      {
        "url": "https://www.alldatasheet.com/view.jsp?Searchword=74LS136"
      },
      {
        "url": "https://www.datasheetarchive.com/74LS136-datasheet.html"
      }
    ],
    "replacements": [
      {
        "part": "74LS86",
        "kind": "functional",
        "note": "totem-pole XOR - the usual choice"
      },
      {
        "part": "74HCT86",
        "kind": "modern",
        "note": "CMOS totem-pole XOR"
      }
    ],
    "similarParts": "Similar: 74LS86 (totem‑pole XOR), OC for wired‑OR/pull‑ups",
    "commonality": "N",
    "availability": "Surplus/eBay",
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
        "source": "hand-authored TTL reference (verify against datasheet)"
      },
      "functionTable": {
        "status": "unconfirmed",
        "confidence": "high",
        "source": "hand-authored from standard TTL function tables"
      },
      "replacements": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "hand-authored replacement guidance"
      }
    },
    "pinout": [
      "1A",
      "1B",
      "1Y",
      "2A",
      "2B",
      "2Y",
      "GND",
      "3Y",
      "3A",
      "3B",
      "4Y",
      "4A",
      "4B",
      "VCC"
    ],
    "specs": [
      {
        "label": "Supply voltage",
        "value": "5V"
      },
      {
        "label": "Era",
        "value": "1970s-present"
      },
      {
        "label": "Packages",
        "value": "DIP-14"
      }
    ],
    "simulatorDeviceId": "74LS136",
    "howItWorks": "Quad 2-input exclusive-OR with open-collector outputs. Each gate's output (through a pull-up) is high when its inputs differ.\n\nThe outputs are open-collector: the gate can only pull its output low, so a pull-up resistor to VCC (typically 1–10 kΩ) is required for a valid high level. Several open-collector outputs may be tied together to form a wired-AND, and the pull-up may go to a voltage other than 5 V for level translation within the output's rating. Open-collector XOR was handy for parity trees feeding a shared line, and for programmable inversion where the output bus is wired-AND.",
    "functionTable": {
      "inputHeaders": [
        "A",
        "B"
      ],
      "outputHeaders": [
        "Y"
      ],
      "rows": [
        {
          "inputs": [
            "L",
            "L"
          ],
          "outputs": [
            "L"
          ]
        },
        {
          "inputs": [
            "L",
            "H"
          ],
          "outputs": [
            "H"
          ]
        },
        {
          "inputs": [
            "H",
            "L"
          ],
          "outputs": [
            "H"
          ]
        },
        {
          "inputs": [
            "H",
            "H"
          ],
          "outputs": [
            "L"
          ]
        }
      ],
      "note": "Per gate. Y = A⊕B"
    }
  },
  {
    "slug": "74ls137",
    "id": "74LS137",
    "kind": "part",
    "category": "logic",
    "subcategory": "Decoder",
    "technology": "TTL (Low-power Schottky)",
    "description": "3-to-8 Line Decoder/Demultiplexer with Address Latches",
    "partNumbers": [
      {
        "part": "74LS137",
        "manufacturer": "Generic"
      },
      {
        "part": "SN74LS137",
        "manufacturer": "Texas Instruments"
      },
      {
        "part": "DM74LS137",
        "manufacturer": "Fairchild"
      },
      {
        "part": "DM74LS137",
        "manufacturer": "National Semiconductor"
      },
      {
        "part": "F74LS137",
        "manufacturer": "Fairchild"
      },
      {
        "part": "MC74LS137",
        "manufacturer": "Motorola"
      },
      {
        "part": "MC74LS137",
        "manufacturer": "ON Semiconductor"
      },
      {
        "part": "N74LS137",
        "manufacturer": "Signetics"
      },
      {
        "part": "N74LS137",
        "manufacturer": "Philips"
      },
      {
        "part": "S74LS137",
        "manufacturer": "Signetics"
      },
      {
        "part": "AM74LS137",
        "manufacturer": "AMD"
      },
      {
        "part": "TC74LS137",
        "manufacturer": "Toshiba"
      },
      {
        "part": "HD74LS137",
        "manufacturer": "Hitachi"
      },
      {
        "part": "HD74LS137",
        "manufacturer": "Renesas"
      },
      {
        "part": "UPD74LS137",
        "manufacturer": "NEC"
      },
      {
        "part": "MB74LS137",
        "manufacturer": "Fujitsu"
      },
      {
        "part": "M74LS137",
        "manufacturer": "SGS-Thomson"
      },
      {
        "part": "M74LS137",
        "manufacturer": "STMicroelectronics"
      },
      {
        "part": "RM74LS137",
        "manufacturer": "Raytheon"
      },
      {
        "part": "CD74LS137",
        "manufacturer": "RCA"
      },
      {
        "part": "CD74LS137",
        "manufacturer": "Harris"
      }
    ],
    "era": "1970s-present",
    "pinCount": 16,
    "packages": [
      "DIP-16"
    ],
    "datasheets": [
      {
        "url": "https://www.futurlec.com/74LS/74LS137.shtml"
      },
      {
        "url": "https://www.alldatasheet.com/view.jsp?Searchword=74LS137"
      },
      {
        "url": "https://www.datasheetarchive.com/74LS137-datasheet.html"
      }
    ],
    "replacements": [
      {
        "part": "74LS138",
        "kind": "functional",
        "note": "no latches - add a '373 if needed"
      },
      {
        "part": "74HCT137",
        "kind": "drop-in",
        "note": "CMOS version where available"
      }
    ],
    "commonality": "N",
    "availability": "Check distributors",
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
        "source": "hand-authored TTL reference (verify against datasheet)"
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
      "LE",
      "E1",
      "E2",
      "Y7",
      "GND",
      "Y6",
      "Y5",
      "Y4",
      "Y3",
      "Y2",
      "Y1",
      "Y0",
      "VCC"
    ],
    "specs": [
      {
        "label": "Supply voltage",
        "value": "5V"
      },
      {
        "label": "Era",
        "value": "1970s-present"
      },
      {
        "label": "Packages",
        "value": "DIP-16"
      }
    ],
    "simulatorDeviceId": "74LS137",
    "howItWorks": "3-to-8 decoder with input latches: the '138's decoder preceded by transparent latches on the address bits - /GL low makes the address flow through, /GL high freezes it while the select lines change.\n\nBuilt for multiplexed-bus systems: latch the address field with the strobe, decode stable selects while the bus moves on. Enables mirror the '138 (G1 high, /G2 low)."
  },
  {
    "slug": "74ls138",
    "id": "74LS138",
    "kind": "part",
    "category": "logic",
    "subcategory": "Decoder/Demux",
    "technology": "TTL (Low-power Schottky)",
    "description": "3‑to‑8 line decoder / demultiplexer (active‑low outputs)",
    "partNumbers": [
      {
        "part": "74LS138",
        "manufacturer": "Generic"
      },
      {
        "part": "SN74LS138",
        "manufacturer": "Texas Instruments"
      },
      {
        "part": "DM74LS138",
        "manufacturer": "Fairchild"
      },
      {
        "part": "DM74LS138",
        "manufacturer": "National Semiconductor"
      },
      {
        "part": "F74LS138",
        "manufacturer": "Fairchild"
      },
      {
        "part": "MC74LS138",
        "manufacturer": "Motorola"
      },
      {
        "part": "MC74LS138",
        "manufacturer": "ON Semiconductor"
      },
      {
        "part": "N74LS138",
        "manufacturer": "Signetics"
      },
      {
        "part": "N74LS138",
        "manufacturer": "Philips"
      },
      {
        "part": "S74LS138",
        "manufacturer": "Signetics"
      },
      {
        "part": "AM74LS138",
        "manufacturer": "AMD"
      },
      {
        "part": "TC74LS138",
        "manufacturer": "Toshiba"
      },
      {
        "part": "HD74LS138",
        "manufacturer": "Hitachi"
      },
      {
        "part": "HD74LS138",
        "manufacturer": "Renesas"
      },
      {
        "part": "UPD74LS138",
        "manufacturer": "NEC"
      },
      {
        "part": "MB74LS138",
        "manufacturer": "Fujitsu"
      },
      {
        "part": "M74LS138",
        "manufacturer": "SGS-Thomson"
      },
      {
        "part": "M74LS138",
        "manufacturer": "STMicroelectronics"
      },
      {
        "part": "RM74LS138",
        "manufacturer": "Raytheon"
      },
      {
        "part": "CD74LS138",
        "manufacturer": "RCA"
      },
      {
        "part": "CD74LS138",
        "manufacturer": "Harris"
      }
    ],
    "era": "1970s-present",
    "pinCount": 16,
    "packages": [
      "DIP-16"
    ],
    "datasheets": [
      {
        "url": "https://www.ti.com/lit/ds/symlink/sn74ls138.pdf"
      },
      {
        "url": "https://www.futurlec.com/74LS/74LS138.shtml"
      },
      {
        "url": "https://www.alldatasheet.com/view.jsp?Searchword=74LS138"
      },
      {
        "url": "https://www.datasheetarchive.com/74LS138-datasheet.html"
      }
    ],
    "replacements": [
      {
        "part": "74HCT138",
        "kind": "drop-in",
        "note": "CMOS, TTL-compatible inputs"
      },
      {
        "part": "74LS238",
        "kind": "functional",
        "note": "active-high outputs"
      },
      {
        "part": "74LS139",
        "kind": "functional",
        "note": "two independent 2-to-4 decoders"
      }
    ],
    "similarParts": "Similar: 74LS139 (dual 2‑to‑4), 74LS154 (4‑to‑16); note enable polarity and active‑low outputs",
    "commonality": "Y",
    "availability": "Digi‑Key/Mouser; very common for address decoding",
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
        "source": "hand-authored TTL reference (verify against datasheet)"
      },
      "functionTable": {
        "status": "unconfirmed",
        "confidence": "high",
        "source": "hand-authored from standard TTL function tables"
      },
      "replacements": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "hand-authored replacement guidance"
      }
    },
    "pinout": [
      "A",
      "B",
      "C",
      "G2A",
      "G2B",
      "G1",
      "Y7",
      "GND",
      "Y6",
      "Y5",
      "Y4",
      "Y3",
      "Y2",
      "Y1",
      "Y0",
      "VCC"
    ],
    "specs": [
      {
        "label": "Supply voltage",
        "value": "5V"
      },
      {
        "label": "Era",
        "value": "1970s-present"
      },
      {
        "label": "Packages",
        "value": "DIP-16"
      }
    ],
    "simulatorDeviceId": "74LS138",
    "howItWorks": "THE address decoder: three address inputs select exactly one of eight active-low outputs, gated by three enables (G1 must be high, /G2A and /G2B low). Any enable false forces all outputs high.\n\nThe enable triple is the design win: high address bits and control strobes fold straight into the decode with zero external gates - one '138 turns A13-A15 into eight 8K chip-selects on a Z80-class memory map. As a demultiplexer, feed data into an enable and it routes to the selected output.",
    "functionTable": {
      "inputHeaders": [
        "G1",
        "/G2A+/G2B",
        "CBA"
      ],
      "outputHeaders": [
        "/Y0../Y7"
      ],
      "rows": [
        {
          "inputs": [
            "H",
            "L",
            "n"
          ],
          "outputs": [
            "/Yn low"
          ],
          "note": "one-hot active-low"
        },
        {
          "inputs": [
            "L",
            "X",
            "X"
          ],
          "outputs": [
            "all high"
          ]
        },
        {
          "inputs": [
            "X",
            "H",
            "X"
          ],
          "outputs": [
            "all high"
          ]
        }
      ]
    }
  },
  {
    "slug": "74ls139",
    "id": "74LS139",
    "kind": "part",
    "category": "logic",
    "subcategory": "Decoder",
    "technology": "TTL (Low-power Schottky)",
    "description": "Dual 2‑to‑4 decoder/demux (active‑low outputs)",
    "partNumbers": [
      {
        "part": "74LS139",
        "manufacturer": "Generic"
      },
      {
        "part": "SN74LS139",
        "manufacturer": "Texas Instruments"
      },
      {
        "part": "DM74LS139",
        "manufacturer": "Fairchild"
      },
      {
        "part": "DM74LS139",
        "manufacturer": "National Semiconductor"
      },
      {
        "part": "F74LS139",
        "manufacturer": "Fairchild"
      },
      {
        "part": "MC74LS139",
        "manufacturer": "Motorola"
      },
      {
        "part": "MC74LS139",
        "manufacturer": "ON Semiconductor"
      },
      {
        "part": "N74LS139",
        "manufacturer": "Signetics"
      },
      {
        "part": "N74LS139",
        "manufacturer": "Philips"
      },
      {
        "part": "S74LS139",
        "manufacturer": "Signetics"
      },
      {
        "part": "AM74LS139",
        "manufacturer": "AMD"
      },
      {
        "part": "TC74LS139",
        "manufacturer": "Toshiba"
      },
      {
        "part": "HD74LS139",
        "manufacturer": "Hitachi"
      },
      {
        "part": "HD74LS139",
        "manufacturer": "Renesas"
      },
      {
        "part": "UPD74LS139",
        "manufacturer": "NEC"
      },
      {
        "part": "MB74LS139",
        "manufacturer": "Fujitsu"
      },
      {
        "part": "M74LS139",
        "manufacturer": "SGS-Thomson"
      },
      {
        "part": "M74LS139",
        "manufacturer": "STMicroelectronics"
      },
      {
        "part": "RM74LS139",
        "manufacturer": "Raytheon"
      },
      {
        "part": "CD74LS139",
        "manufacturer": "RCA"
      },
      {
        "part": "CD74LS139",
        "manufacturer": "Harris"
      }
    ],
    "era": "1970s-present",
    "pinCount": 16,
    "packages": [
      "DIP-16"
    ],
    "datasheets": [
      {
        "url": "https://www.futurlec.com/74LS/74LS139.shtml"
      },
      {
        "url": "https://www.alldatasheet.com/view.jsp?Searchword=74LS139"
      },
      {
        "url": "https://www.datasheetarchive.com/74LS139-datasheet.html"
      }
    ],
    "replacements": [
      {
        "part": "74HCT139",
        "kind": "drop-in",
        "note": "CMOS, TTL-compatible inputs"
      },
      {
        "part": "74LS138",
        "kind": "functional",
        "note": "single 3-to-8 with richer enables"
      },
      {
        "part": "74LS155",
        "kind": "functional",
        "note": "dual 2-to-4 with shared select lines"
      }
    ],
    "similarParts": "Similar: 74LS138 (3‑to‑8), 74LS155 (dual 1‑of‑4)",
    "commonality": "Y",
    "availability": "Digi‑Key/Mouser; kits",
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
        "source": "hand-authored TTL reference (verify against datasheet)"
      },
      "functionTable": {
        "status": "unconfirmed",
        "confidence": "high",
        "source": "hand-authored from standard TTL function tables"
      },
      "replacements": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "hand-authored replacement guidance"
      }
    },
    "pinout": [
      "1G",
      "1A",
      "1B",
      "1Y0",
      "1Y1",
      "1Y2",
      "1Y3",
      "GND",
      "2Y3",
      "2Y2",
      "2Y1",
      "2Y0",
      "2B",
      "2A",
      "2G",
      "VCC"
    ],
    "specs": [
      {
        "label": "Supply voltage",
        "value": "5V"
      },
      {
        "label": "Era",
        "value": "1970s-present"
      },
      {
        "label": "Packages",
        "value": "DIP-16"
      }
    ],
    "simulatorDeviceId": "74LS139",
    "howItWorks": "Two independent 2-to-4 decoders, each with its own active-low enable: two address bits select one active-low output; enable high forces all four high.\n\nHalf a '138 twice over: pairs of small decodes (bank selects, quadrant selects, I/O strobes) without wasting a full 3-to-8. Demux use mirrors the '138 - data into the enable.",
    "functionTable": {
      "inputHeaders": [
        "/G",
        "B A"
      ],
      "outputHeaders": [
        "/Y0../Y3"
      ],
      "rows": [
        {
          "inputs": [
            "L",
            "n"
          ],
          "outputs": [
            "/Yn low"
          ],
          "note": "per half"
        },
        {
          "inputs": [
            "H",
            "X"
          ],
          "outputs": [
            "all high"
          ]
        }
      ]
    }
  },
  {
    "slug": "74ls145",
    "id": "74LS145",
    "kind": "part",
    "category": "logic",
    "subcategory": "Decoder",
    "technology": "TTL (Low-power Schottky)",
    "description": "BCD to Decimal Decoder (Open Collector)",
    "partNumbers": [
      {
        "part": "74LS145",
        "manufacturer": "Generic"
      },
      {
        "part": "SN74LS145",
        "manufacturer": "Texas Instruments"
      },
      {
        "part": "DM74LS145",
        "manufacturer": "Fairchild"
      },
      {
        "part": "DM74LS145",
        "manufacturer": "National Semiconductor"
      },
      {
        "part": "F74LS145",
        "manufacturer": "Fairchild"
      },
      {
        "part": "MC74LS145",
        "manufacturer": "Motorola"
      },
      {
        "part": "MC74LS145",
        "manufacturer": "ON Semiconductor"
      },
      {
        "part": "N74LS145",
        "manufacturer": "Signetics"
      },
      {
        "part": "N74LS145",
        "manufacturer": "Philips"
      },
      {
        "part": "S74LS145",
        "manufacturer": "Signetics"
      },
      {
        "part": "AM74LS145",
        "manufacturer": "AMD"
      },
      {
        "part": "TC74LS145",
        "manufacturer": "Toshiba"
      },
      {
        "part": "HD74LS145",
        "manufacturer": "Hitachi"
      },
      {
        "part": "HD74LS145",
        "manufacturer": "Renesas"
      },
      {
        "part": "UPD74LS145",
        "manufacturer": "NEC"
      },
      {
        "part": "MB74LS145",
        "manufacturer": "Fujitsu"
      },
      {
        "part": "M74LS145",
        "manufacturer": "SGS-Thomson"
      },
      {
        "part": "M74LS145",
        "manufacturer": "STMicroelectronics"
      },
      {
        "part": "RM74LS145",
        "manufacturer": "Raytheon"
      },
      {
        "part": "CD74LS145",
        "manufacturer": "RCA"
      },
      {
        "part": "CD74LS145",
        "manufacturer": "Harris"
      }
    ],
    "era": "1970s-present",
    "pinCount": 16,
    "packages": [
      "DIP-16"
    ],
    "datasheets": [
      {
        "url": "https://www.ti.com/lit/ds/symlink/sn74ls145.pdf"
      },
      {
        "url": "https://www.futurlec.com/74LS/74LS145.shtml"
      },
      {
        "url": "https://www.alldatasheet.com/view.jsp?Searchword=74LS145"
      },
      {
        "url": "https://www.datasheetarchive.com/74LS145-datasheet.html"
      }
    ],
    "replacements": [
      {
        "part": "74LS42",
        "kind": "functional",
        "note": "logic-level totem-pole version"
      },
      {
        "part": "74LS45",
        "kind": "functional",
        "note": "30 V-rated sibling"
      }
    ],
    "commonality": "N",
    "availability": "Check distributors",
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
        "source": "hand-authored TTL reference (verify against datasheet)"
      },
      "functionTable": {
        "status": "unconfirmed",
        "confidence": "high",
        "source": "hand-authored from standard TTL function tables"
      },
      "replacements": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "hand-authored replacement guidance"
      }
    },
    "pinout": [
      "Y0",
      "Y1",
      "Y2",
      "Y3",
      "Y4",
      "Y5",
      "Y6",
      "GND",
      "Y7",
      "Y8",
      "Y9",
      "D",
      "C",
      "B",
      "A",
      "VCC"
    ],
    "specs": [
      {
        "label": "Supply voltage",
        "value": "5V"
      },
      {
        "label": "Era",
        "value": "1970s-present"
      },
      {
        "label": "Packages",
        "value": "DIP-16"
      }
    ],
    "simulatorDeviceId": "74LS145",
    "howItWorks": "BCD-to-decimal decoder/driver with open-collector outputs rated to 15 V and 80 mA sink: '42 decoding with enough muscle to drive Nixie tubes (via their anode resistor), lamps and relay coils directly.\n\nThe classic Nixie driver of TTL-era instruments. Invalid codes (10-15) turn all outputs off.",
    "functionTable": {
      "inputHeaders": [
        "DCBA"
      ],
      "outputHeaders": [
        "/Y0../Y9"
      ],
      "rows": [
        {
          "inputs": [
            "0000-1001"
          ],
          "outputs": [
            "one low"
          ],
          "note": "selected output sinks load current"
        },
        {
          "inputs": [
            "1010-1111"
          ],
          "outputs": [
            "all off"
          ]
        }
      ]
    }
  },
  {
    "slug": "74ls147",
    "id": "74LS147",
    "kind": "part",
    "category": "logic",
    "subcategory": "Encoder",
    "technology": "TTL (Low-power Schottky)",
    "description": "10‑to‑4 priority encoder (active‑low inputs/outputs)",
    "partNumbers": [
      {
        "part": "74LS147",
        "manufacturer": "Generic"
      },
      {
        "part": "SN74LS147",
        "manufacturer": "Texas Instruments"
      },
      {
        "part": "DM74LS147",
        "manufacturer": "Fairchild"
      },
      {
        "part": "DM74LS147",
        "manufacturer": "National Semiconductor"
      },
      {
        "part": "F74LS147",
        "manufacturer": "Fairchild"
      },
      {
        "part": "MC74LS147",
        "manufacturer": "Motorola"
      },
      {
        "part": "MC74LS147",
        "manufacturer": "ON Semiconductor"
      },
      {
        "part": "N74LS147",
        "manufacturer": "Signetics"
      },
      {
        "part": "N74LS147",
        "manufacturer": "Philips"
      },
      {
        "part": "S74LS147",
        "manufacturer": "Signetics"
      },
      {
        "part": "AM74LS147",
        "manufacturer": "AMD"
      },
      {
        "part": "TC74LS147",
        "manufacturer": "Toshiba"
      },
      {
        "part": "HD74LS147",
        "manufacturer": "Hitachi"
      },
      {
        "part": "HD74LS147",
        "manufacturer": "Renesas"
      },
      {
        "part": "UPD74LS147",
        "manufacturer": "NEC"
      },
      {
        "part": "MB74LS147",
        "manufacturer": "Fujitsu"
      },
      {
        "part": "M74LS147",
        "manufacturer": "SGS-Thomson"
      },
      {
        "part": "M74LS147",
        "manufacturer": "STMicroelectronics"
      },
      {
        "part": "RM74LS147",
        "manufacturer": "Raytheon"
      },
      {
        "part": "CD74LS147",
        "manufacturer": "RCA"
      },
      {
        "part": "CD74LS147",
        "manufacturer": "Harris"
      }
    ],
    "era": "1970s-present",
    "pinCount": 16,
    "packages": [
      "DIP-16"
    ],
    "datasheets": [
      {
        "url": "https://www.futurlec.com/74LS/74LS147.shtml"
      },
      {
        "url": "https://www.alldatasheet.com/view.jsp?Searchword=74LS147"
      },
      {
        "url": "https://www.datasheetarchive.com/74LS147-datasheet.html"
      }
    ],
    "replacements": [
      {
        "part": "74HCT147",
        "kind": "drop-in",
        "note": "CMOS, TTL-compatible inputs"
      },
      {
        "part": "74LS148",
        "kind": "functional",
        "note": "8-to-3 with enable/group signals for cascading"
      }
    ],
    "similarParts": "Similar: 74LS148 (8‑to‑3); check active‑low conventions",
    "commonality": "N",
    "availability": "Surplus/eBay; some distributors",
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
        "source": "hand-authored TTL reference (verify against datasheet)"
      },
      "functionTable": {
        "status": "unconfirmed",
        "confidence": "high",
        "source": "hand-authored from standard TTL function tables"
      },
      "replacements": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "hand-authored replacement guidance"
      }
    },
    "pinout": [
      "I4",
      "I5",
      "I6",
      "I7",
      "I8",
      "A",
      "B",
      "GND",
      "C",
      "I9",
      "I1",
      "I2",
      "I3",
      "D",
      "NC",
      "VCC"
    ],
    "specs": [
      {
        "label": "Supply voltage",
        "value": "5V"
      },
      {
        "label": "Era",
        "value": "1970s-present"
      },
      {
        "label": "Packages",
        "value": "DIP-16"
      }
    ],
    "simulatorDeviceId": "74LS147",
    "howItWorks": "10-to-4 priority encoder: nine active-low inputs (1-9) encode to inverted BCD on four active-low outputs; the highest-numbered active input wins, and with no input active the output is the code for zero (all outputs high).\n\nThe keypad chip: wire a 0-9 keypad's columns straight in and read BCD out - simultaneous presses resolve to the highest digit automatically.",
    "functionTable": {
      "inputHeaders": [
        "/I1../I9"
      ],
      "outputHeaders": [
        "/D /C /B /A"
      ],
      "rows": [
        {
          "inputs": [
            "none low"
          ],
          "outputs": [
            "H H H H"
          ],
          "note": "encodes 0"
        },
        {
          "inputs": [
            "/In low (highest n wins)"
          ],
          "outputs": [
            "inverted BCD of n"
          ]
        }
      ]
    }
  },
  {
    "slug": "74ls148",
    "id": "74LS148",
    "kind": "part",
    "category": "logic",
    "subcategory": "Encoder",
    "technology": "TTL (Low-power Schottky)",
    "description": "8‑to‑3 priority encoder (active‑low inputs/outputs)",
    "partNumbers": [
      {
        "part": "74LS148",
        "manufacturer": "Generic"
      },
      {
        "part": "SN74LS148",
        "manufacturer": "Texas Instruments"
      },
      {
        "part": "DM74LS148",
        "manufacturer": "Fairchild"
      },
      {
        "part": "DM74LS148",
        "manufacturer": "National Semiconductor"
      },
      {
        "part": "F74LS148",
        "manufacturer": "Fairchild"
      },
      {
        "part": "MC74LS148",
        "manufacturer": "Motorola"
      },
      {
        "part": "MC74LS148",
        "manufacturer": "ON Semiconductor"
      },
      {
        "part": "N74LS148",
        "manufacturer": "Signetics"
      },
      {
        "part": "N74LS148",
        "manufacturer": "Philips"
      },
      {
        "part": "S74LS148",
        "manufacturer": "Signetics"
      },
      {
        "part": "AM74LS148",
        "manufacturer": "AMD"
      },
      {
        "part": "TC74LS148",
        "manufacturer": "Toshiba"
      },
      {
        "part": "HD74LS148",
        "manufacturer": "Hitachi"
      },
      {
        "part": "HD74LS148",
        "manufacturer": "Renesas"
      },
      {
        "part": "UPD74LS148",
        "manufacturer": "NEC"
      },
      {
        "part": "MB74LS148",
        "manufacturer": "Fujitsu"
      },
      {
        "part": "M74LS148",
        "manufacturer": "SGS-Thomson"
      },
      {
        "part": "M74LS148",
        "manufacturer": "STMicroelectronics"
      },
      {
        "part": "RM74LS148",
        "manufacturer": "Raytheon"
      },
      {
        "part": "CD74LS148",
        "manufacturer": "RCA"
      },
      {
        "part": "CD74LS148",
        "manufacturer": "Harris"
      }
    ],
    "era": "1970s-present",
    "pinCount": 16,
    "packages": [
      "DIP-16"
    ],
    "datasheets": [
      {
        "url": "https://www.ti.com/lit/ds/symlink/sn74ls148.pdf"
      },
      {
        "url": "https://www.futurlec.com/74LS/74LS148.shtml"
      },
      {
        "url": "https://www.alldatasheet.com/view.jsp?Searchword=74LS148"
      },
      {
        "url": "https://www.datasheetarchive.com/74LS148-datasheet.html"
      }
    ],
    "replacements": [
      {
        "part": "74HCT148",
        "kind": "drop-in",
        "note": "CMOS, TTL-compatible inputs"
      },
      {
        "part": "74LS147",
        "kind": "functional",
        "note": "10-input, no cascading"
      }
    ],
    "similarParts": "Similar: 74LS147 (10‑to‑4), 74HC148; mind active‑low conventions",
    "commonality": "M",
    "availability": "Digi‑Key/Mouser; eBay",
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
        "source": "hand-authored TTL reference (verify against datasheet)"
      },
      "functionTable": {
        "status": "unconfirmed",
        "confidence": "high",
        "source": "hand-authored from standard TTL function tables"
      },
      "replacements": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "hand-authored replacement guidance"
      }
    },
    "pinout": [
      "I4",
      "I5",
      "I6",
      "I7",
      "EI",
      "A2",
      "A1",
      "GND",
      "A0",
      "I0",
      "I1",
      "I2",
      "I3",
      "GS",
      "EO",
      "VCC"
    ],
    "specs": [
      {
        "label": "Supply voltage",
        "value": "5V"
      },
      {
        "label": "Era",
        "value": "1970s-present"
      },
      {
        "label": "Packages",
        "value": "DIP-16"
      }
    ],
    "simulatorDeviceId": "74LS148",
    "howItWorks": "8-to-3 priority encoder with cascade hooks: eight active-low inputs encode the highest active one onto three active-low outputs, gated by an enable-in (/EI); enable-out (/EO) passes 'nothing active here' down a chain and group-select (/GS) flags 'something active here'.\n\nThe interrupt-controller primitive: eight request lines in, the winning vector out, /GS as the interrupt line, and /EO→/EI chaining extends to 16 or more levels. Two '148s plus a couple of gates make the classic 16-level encoder.",
    "functionTable": {
      "inputHeaders": [
        "/EI",
        "/I0../I7"
      ],
      "outputHeaders": [
        "/A2 /A1 /A0",
        "/GS",
        "/EO"
      ],
      "rows": [
        {
          "inputs": [
            "H",
            "X"
          ],
          "outputs": [
            "H H H",
            "H",
            "H"
          ],
          "note": "disabled"
        },
        {
          "inputs": [
            "L",
            "none low"
          ],
          "outputs": [
            "H H H",
            "H",
            "L"
          ],
          "note": "pass enable down"
        },
        {
          "inputs": [
            "L",
            "/In low (highest n)"
          ],
          "outputs": [
            "inverted n",
            "L",
            "H"
          ]
        }
      ]
    }
  },
  {
    "slug": "74ls150",
    "id": "74LS150",
    "kind": "part",
    "category": "logic",
    "subcategory": "Mux",
    "technology": "TTL (Low-power Schottky)",
    "description": "16-to-1 Data Selector/Multiplexer",
    "partNumbers": [
      {
        "part": "74LS150",
        "manufacturer": "Generic"
      },
      {
        "part": "SN74LS150",
        "manufacturer": "Texas Instruments"
      },
      {
        "part": "DM74LS150",
        "manufacturer": "Fairchild"
      },
      {
        "part": "DM74LS150",
        "manufacturer": "National Semiconductor"
      },
      {
        "part": "F74LS150",
        "manufacturer": "Fairchild"
      },
      {
        "part": "MC74LS150",
        "manufacturer": "Motorola"
      },
      {
        "part": "MC74LS150",
        "manufacturer": "ON Semiconductor"
      },
      {
        "part": "N74LS150",
        "manufacturer": "Signetics"
      },
      {
        "part": "N74LS150",
        "manufacturer": "Philips"
      },
      {
        "part": "S74LS150",
        "manufacturer": "Signetics"
      },
      {
        "part": "AM74LS150",
        "manufacturer": "AMD"
      },
      {
        "part": "TC74LS150",
        "manufacturer": "Toshiba"
      },
      {
        "part": "HD74LS150",
        "manufacturer": "Hitachi"
      },
      {
        "part": "HD74LS150",
        "manufacturer": "Renesas"
      },
      {
        "part": "UPD74LS150",
        "manufacturer": "NEC"
      },
      {
        "part": "MB74LS150",
        "manufacturer": "Fujitsu"
      },
      {
        "part": "M74LS150",
        "manufacturer": "SGS-Thomson"
      },
      {
        "part": "M74LS150",
        "manufacturer": "STMicroelectronics"
      },
      {
        "part": "RM74LS150",
        "manufacturer": "Raytheon"
      },
      {
        "part": "CD74LS150",
        "manufacturer": "RCA"
      },
      {
        "part": "CD74LS150",
        "manufacturer": "Harris"
      }
    ],
    "era": "1970s-present",
    "pinCount": 24,
    "packages": [
      "DIP-24"
    ],
    "datasheets": [
      {
        "url": "https://www.alldatasheet.com/view.jsp?Searchword=74LS150"
      },
      {
        "url": "https://www.datasheetarchive.com/74LS150-datasheet.html"
      }
    ],
    "replacements": [
      {
        "part": "74LS151",
        "kind": "functional",
        "note": "two 8-to-1s plus a gate, or one with an address bit on the strobe"
      },
      {
        "part": "74HCT4067",
        "kind": "modern",
        "note": "CMOS 16-channel analog/digital mux"
      }
    ],
    "commonality": "N",
    "availability": "Check distributors",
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
        "source": "hand-authored TTL reference (verify against datasheet)"
      },
      "functionTable": {
        "status": "unconfirmed",
        "confidence": "high",
        "source": "hand-authored from standard TTL function tables"
      },
      "replacements": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "hand-authored replacement guidance"
      }
    },
    "pinout": [
      "E7",
      "E6",
      "E5",
      "E4",
      "E3",
      "E2",
      "E1",
      "E0",
      "G",
      "W",
      "D",
      "GND",
      "C",
      "B",
      "A",
      "E15",
      "E14",
      "E13",
      "E12",
      "E11",
      "E10",
      "E9",
      "E8",
      "VCC"
    ],
    "specs": [
      {
        "label": "Supply voltage",
        "value": "5V"
      },
      {
        "label": "Era",
        "value": "1970s-present"
      },
      {
        "label": "Packages",
        "value": "DIP-24"
      }
    ],
    "simulatorDeviceId": "74LS150",
    "howItWorks": "16-to-1 multiplexer in 24 pins: four select bits route one of sixteen data inputs to the single INVERTED output (W = /selected input), gated by an active-low strobe.\n\nBig enough to implement any 4-input logic function directly - wire the sixteen data inputs to the truth table's output column and the select lines become the function's inputs. Also the natural 16-line scanner for keyboards and sensor arrays.",
    "functionTable": {
      "inputHeaders": [
        "/G",
        "DCBA"
      ],
      "outputHeaders": [
        "W"
      ],
      "rows": [
        {
          "inputs": [
            "H",
            "X"
          ],
          "outputs": [
            "H"
          ],
          "note": "disabled"
        },
        {
          "inputs": [
            "L",
            "n"
          ],
          "outputs": [
            "/En"
          ],
          "note": "inverted selected input"
        }
      ]
    }
  },
  {
    "slug": "74ls151",
    "id": "74LS151",
    "kind": "part",
    "category": "logic",
    "subcategory": "Mux",
    "technology": "TTL (Low-power Schottky)",
    "description": "8‑to‑1 data selector/multiplexer",
    "partNumbers": [
      {
        "part": "74LS151",
        "manufacturer": "Generic"
      },
      {
        "part": "SN74LS151",
        "manufacturer": "Texas Instruments"
      },
      {
        "part": "DM74LS151",
        "manufacturer": "Fairchild"
      },
      {
        "part": "DM74LS151",
        "manufacturer": "National Semiconductor"
      },
      {
        "part": "F74LS151",
        "manufacturer": "Fairchild"
      },
      {
        "part": "MC74LS151",
        "manufacturer": "Motorola"
      },
      {
        "part": "MC74LS151",
        "manufacturer": "ON Semiconductor"
      },
      {
        "part": "N74LS151",
        "manufacturer": "Signetics"
      },
      {
        "part": "N74LS151",
        "manufacturer": "Philips"
      },
      {
        "part": "S74LS151",
        "manufacturer": "Signetics"
      },
      {
        "part": "AM74LS151",
        "manufacturer": "AMD"
      },
      {
        "part": "TC74LS151",
        "manufacturer": "Toshiba"
      },
      {
        "part": "HD74LS151",
        "manufacturer": "Hitachi"
      },
      {
        "part": "HD74LS151",
        "manufacturer": "Renesas"
      },
      {
        "part": "UPD74LS151",
        "manufacturer": "NEC"
      },
      {
        "part": "MB74LS151",
        "manufacturer": "Fujitsu"
      },
      {
        "part": "M74LS151",
        "manufacturer": "SGS-Thomson"
      },
      {
        "part": "M74LS151",
        "manufacturer": "STMicroelectronics"
      },
      {
        "part": "RM74LS151",
        "manufacturer": "Raytheon"
      },
      {
        "part": "CD74LS151",
        "manufacturer": "RCA"
      },
      {
        "part": "CD74LS151",
        "manufacturer": "Harris"
      }
    ],
    "era": "1970s-present",
    "pinCount": 16,
    "packages": [
      "DIP-16"
    ],
    "datasheets": [
      {
        "url": "https://www.ti.com/lit/ds/symlink/sn74ls151.pdf"
      },
      {
        "url": "https://www.futurlec.com/74LS/74LS151.shtml"
      },
      {
        "url": "https://www.alldatasheet.com/view.jsp?Searchword=74LS151"
      },
      {
        "url": "https://www.datasheetarchive.com/74LS151-datasheet.html"
      }
    ],
    "replacements": [
      {
        "part": "74HCT151",
        "kind": "drop-in",
        "note": "CMOS, TTL-compatible inputs"
      },
      {
        "part": "74LS251",
        "kind": "functional",
        "note": "3-state outputs for bus connection"
      },
      {
        "part": "74LS153",
        "kind": "functional",
        "note": "two 4-to-1s when the split fits"
      }
    ],
    "similarParts": "Similar: 74LS153 (dual 4‑to‑1), 74LS157/158 (quad 2‑to‑1)",
    "commonality": "M",
    "availability": "Digi‑Key/Mouser; eBay",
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
        "source": "hand-authored TTL reference (verify against datasheet)"
      },
      "functionTable": {
        "status": "unconfirmed",
        "confidence": "high",
        "source": "hand-authored from standard TTL function tables"
      },
      "replacements": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "hand-authored replacement guidance"
      }
    },
    "pinout": [
      "D3",
      "D2",
      "D1",
      "D0",
      "Y",
      "W",
      "G",
      "GND",
      "C",
      "B",
      "A",
      "D7",
      "D6",
      "D5",
      "D4",
      "VCC"
    ],
    "specs": [
      {
        "label": "Supply voltage",
        "value": "5V"
      },
      {
        "label": "Era",
        "value": "1970s-present"
      },
      {
        "label": "Packages",
        "value": "DIP-16"
      }
    ],
    "simulatorDeviceId": "74LS151",
    "howItWorks": "8-to-1 multiplexer: three select bits pick one of eight inputs, delivered both true (Y) and inverted (W), with an active-low strobe that forces Y low / W high when deasserted.\n\nThe data-selector workhorse: bus source selection, parallel-to-serial conversion (count the select lines), and single-package logic - any 3-input function by wiring its truth table into D0-D7. Both output polarities save an inverter surprisingly often.",
    "functionTable": {
      "inputHeaders": [
        "/G",
        "CBA"
      ],
      "outputHeaders": [
        "Y",
        "W"
      ],
      "rows": [
        {
          "inputs": [
            "H",
            "X"
          ],
          "outputs": [
            "L",
            "H"
          ],
          "note": "disabled"
        },
        {
          "inputs": [
            "L",
            "n"
          ],
          "outputs": [
            "Dn",
            "/Dn"
          ]
        }
      ]
    }
  },
  {
    "slug": "74ls152",
    "id": "74LS152",
    "kind": "part",
    "category": "logic",
    "subcategory": "Mux",
    "technology": "TTL (Low-power Schottky)",
    "description": "8-to-1 Data Selector",
    "partNumbers": [
      {
        "part": "74LS152",
        "manufacturer": "Generic"
      },
      {
        "part": "SN74LS152",
        "manufacturer": "Texas Instruments"
      },
      {
        "part": "DM74LS152",
        "manufacturer": "Fairchild"
      },
      {
        "part": "DM74LS152",
        "manufacturer": "National Semiconductor"
      },
      {
        "part": "F74LS152",
        "manufacturer": "Fairchild"
      },
      {
        "part": "MC74LS152",
        "manufacturer": "Motorola"
      },
      {
        "part": "MC74LS152",
        "manufacturer": "ON Semiconductor"
      },
      {
        "part": "N74LS152",
        "manufacturer": "Signetics"
      },
      {
        "part": "N74LS152",
        "manufacturer": "Philips"
      },
      {
        "part": "S74LS152",
        "manufacturer": "Signetics"
      },
      {
        "part": "AM74LS152",
        "manufacturer": "AMD"
      },
      {
        "part": "TC74LS152",
        "manufacturer": "Toshiba"
      },
      {
        "part": "HD74LS152",
        "manufacturer": "Hitachi"
      },
      {
        "part": "HD74LS152",
        "manufacturer": "Renesas"
      },
      {
        "part": "UPD74LS152",
        "manufacturer": "NEC"
      },
      {
        "part": "MB74LS152",
        "manufacturer": "Fujitsu"
      },
      {
        "part": "M74LS152",
        "manufacturer": "SGS-Thomson"
      },
      {
        "part": "M74LS152",
        "manufacturer": "STMicroelectronics"
      },
      {
        "part": "RM74LS152",
        "manufacturer": "Raytheon"
      },
      {
        "part": "CD74LS152",
        "manufacturer": "RCA"
      },
      {
        "part": "CD74LS152",
        "manufacturer": "Harris"
      }
    ],
    "era": "1970s-present",
    "pinCount": 14,
    "packages": [
      "DIP-14"
    ],
    "datasheets": [
      {
        "url": "https://www.alldatasheet.com/view.jsp?Searchword=74LS152"
      },
      {
        "url": "https://www.datasheetarchive.com/74LS152-datasheet.html"
      }
    ],
    "replacements": [
      {
        "part": "74LS151",
        "kind": "functional",
        "note": "adds strobe and true output"
      }
    ],
    "commonality": "N",
    "availability": "Check distributors",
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
        "source": "hand-authored TTL reference (verify against datasheet)"
      },
      "replacements": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "hand-authored replacement guidance"
      }
    },
    "pinout": [
      "D4",
      "D3",
      "D2",
      "D1",
      "D0",
      "W",
      "GND",
      "C",
      "B",
      "A",
      "D7",
      "D6",
      "D5",
      "VCC"
    ],
    "specs": [
      {
        "label": "Supply voltage",
        "value": "5V"
      },
      {
        "label": "Era",
        "value": "1970s-present"
      },
      {
        "label": "Packages",
        "value": "DIP-14"
      }
    ],
    "simulatorDeviceId": "74LS152",
    "howItWorks": "8-to-1 multiplexer in 14 pins: the '151 stripped to essentials - inverted output only (W), no strobe.\n\nThe pin diet made it a niche part; most designs paid two pins for the '151's strobe and true output."
  },
  {
    "slug": "74ls153",
    "id": "74LS153",
    "kind": "part",
    "category": "logic",
    "subcategory": "Mux",
    "technology": "TTL (Low-power Schottky)",
    "description": "Dual 4‑to‑1 multiplexer",
    "partNumbers": [
      {
        "part": "74LS153",
        "manufacturer": "Generic"
      },
      {
        "part": "SN74LS153",
        "manufacturer": "Texas Instruments"
      },
      {
        "part": "DM74LS153",
        "manufacturer": "Fairchild"
      },
      {
        "part": "DM74LS153",
        "manufacturer": "National Semiconductor"
      },
      {
        "part": "F74LS153",
        "manufacturer": "Fairchild"
      },
      {
        "part": "MC74LS153",
        "manufacturer": "Motorola"
      },
      {
        "part": "MC74LS153",
        "manufacturer": "ON Semiconductor"
      },
      {
        "part": "N74LS153",
        "manufacturer": "Signetics"
      },
      {
        "part": "N74LS153",
        "manufacturer": "Philips"
      },
      {
        "part": "S74LS153",
        "manufacturer": "Signetics"
      },
      {
        "part": "AM74LS153",
        "manufacturer": "AMD"
      },
      {
        "part": "TC74LS153",
        "manufacturer": "Toshiba"
      },
      {
        "part": "HD74LS153",
        "manufacturer": "Hitachi"
      },
      {
        "part": "HD74LS153",
        "manufacturer": "Renesas"
      },
      {
        "part": "UPD74LS153",
        "manufacturer": "NEC"
      },
      {
        "part": "MB74LS153",
        "manufacturer": "Fujitsu"
      },
      {
        "part": "M74LS153",
        "manufacturer": "SGS-Thomson"
      },
      {
        "part": "M74LS153",
        "manufacturer": "STMicroelectronics"
      },
      {
        "part": "RM74LS153",
        "manufacturer": "Raytheon"
      },
      {
        "part": "CD74LS153",
        "manufacturer": "RCA"
      },
      {
        "part": "CD74LS153",
        "manufacturer": "Harris"
      }
    ],
    "era": "1970s-present",
    "pinCount": 16,
    "packages": [
      "DIP-16"
    ],
    "datasheets": [
      {
        "url": "https://www.ti.com/lit/ds/symlink/sn74ls153.pdf"
      },
      {
        "url": "https://www.futurlec.com/74LS/74LS153.shtml"
      },
      {
        "url": "https://www.alldatasheet.com/view.jsp?Searchword=74LS153"
      },
      {
        "url": "https://www.datasheetarchive.com/74LS153-datasheet.html"
      }
    ],
    "replacements": [
      {
        "part": "74HCT153",
        "kind": "drop-in",
        "note": "CMOS, TTL-compatible inputs"
      },
      {
        "part": "74LS253",
        "kind": "functional",
        "note": "3-state outputs"
      },
      {
        "part": "74LS352",
        "kind": "functional",
        "note": "inverting outputs"
      }
    ],
    "similarParts": "Similar: 74LS151 (single 8‑to‑1), 74LS157 (quad 2‑to‑1)",
    "commonality": "M",
    "availability": "Digi‑Key/Mouser",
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
        "source": "hand-authored TTL reference (verify against datasheet)"
      },
      "functionTable": {
        "status": "unconfirmed",
        "confidence": "high",
        "source": "hand-authored from standard TTL function tables"
      },
      "replacements": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "hand-authored replacement guidance"
      }
    },
    "pinout": [
      "1G",
      "B",
      "1C3",
      "1C2",
      "1C1",
      "1C0",
      "1Y",
      "GND",
      "2Y",
      "2C0",
      "2C1",
      "2C2",
      "2C3",
      "A",
      "2G",
      "VCC"
    ],
    "specs": [
      {
        "label": "Supply voltage",
        "value": "5V"
      },
      {
        "label": "Era",
        "value": "1970s-present"
      },
      {
        "label": "Packages",
        "value": "DIP-16"
      }
    ],
    "simulatorDeviceId": "74LS153",
    "howItWorks": "Two 4-to-1 multiplexers sharing two select lines, each with its own active-low strobe: two bits of a 2-bit-addressed selection in one package.\n\nPaired '153s build 4-way data-path switches (two bits per package); a single half implements any 2-input logic function from its truth table. Strobe low enables; high forces that output low.",
    "functionTable": {
      "inputHeaders": [
        "/G",
        "B A"
      ],
      "outputHeaders": [
        "Y"
      ],
      "rows": [
        {
          "inputs": [
            "H",
            "X"
          ],
          "outputs": [
            "L"
          ],
          "note": "per half"
        },
        {
          "inputs": [
            "L",
            "n"
          ],
          "outputs": [
            "Cn"
          ],
          "note": "selected input"
        }
      ]
    }
  },
  {
    "slug": "74ls154",
    "id": "74LS154",
    "kind": "part",
    "category": "logic",
    "subcategory": "Decoder",
    "technology": "TTL (Low-power Schottky)",
    "description": "4‑to‑16 line decoder/demux (active‑low outputs)",
    "partNumbers": [
      {
        "part": "74LS154",
        "manufacturer": "Generic"
      },
      {
        "part": "SN74LS154",
        "manufacturer": "Texas Instruments"
      },
      {
        "part": "DM74LS154",
        "manufacturer": "Fairchild"
      },
      {
        "part": "DM74LS154",
        "manufacturer": "National Semiconductor"
      },
      {
        "part": "F74LS154",
        "manufacturer": "Fairchild"
      },
      {
        "part": "MC74LS154",
        "manufacturer": "Motorola"
      },
      {
        "part": "MC74LS154",
        "manufacturer": "ON Semiconductor"
      },
      {
        "part": "N74LS154",
        "manufacturer": "Signetics"
      },
      {
        "part": "N74LS154",
        "manufacturer": "Philips"
      },
      {
        "part": "S74LS154",
        "manufacturer": "Signetics"
      },
      {
        "part": "AM74LS154",
        "manufacturer": "AMD"
      },
      {
        "part": "TC74LS154",
        "manufacturer": "Toshiba"
      },
      {
        "part": "HD74LS154",
        "manufacturer": "Hitachi"
      },
      {
        "part": "HD74LS154",
        "manufacturer": "Renesas"
      },
      {
        "part": "UPD74LS154",
        "manufacturer": "NEC"
      },
      {
        "part": "MB74LS154",
        "manufacturer": "Fujitsu"
      },
      {
        "part": "M74LS154",
        "manufacturer": "SGS-Thomson"
      },
      {
        "part": "M74LS154",
        "manufacturer": "STMicroelectronics"
      },
      {
        "part": "RM74LS154",
        "manufacturer": "Raytheon"
      },
      {
        "part": "CD74LS154",
        "manufacturer": "RCA"
      },
      {
        "part": "CD74LS154",
        "manufacturer": "Harris"
      }
    ],
    "era": "1970s-present",
    "pinCount": 24,
    "packages": [
      "DIP-24"
    ],
    "datasheets": [
      {
        "url": "https://www.futurlec.com/74LS/74LS154.shtml"
      },
      {
        "url": "https://www.alldatasheet.com/view.jsp?Searchword=74LS154"
      },
      {
        "url": "https://www.datasheetarchive.com/74LS154-datasheet.html"
      }
    ],
    "replacements": [
      {
        "part": "74HCT154",
        "kind": "drop-in",
        "note": "CMOS, TTL-compatible inputs"
      },
      {
        "part": "74LS138",
        "kind": "functional",
        "note": "two of them, top address bit into the enables"
      }
    ],
    "similarParts": "Similar: 74LS138; larger decode; often used for memory chip‑selects",
    "commonality": "M",
    "availability": "Digi‑Key/Mouser",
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
        "source": "hand-authored TTL reference (verify against datasheet)"
      },
      "functionTable": {
        "status": "unconfirmed",
        "confidence": "high",
        "source": "hand-authored from standard TTL function tables"
      },
      "replacements": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "hand-authored replacement guidance"
      }
    },
    "pinout": [
      "Y0",
      "Y1",
      "Y2",
      "Y3",
      "Y4",
      "Y5",
      "Y6",
      "Y7",
      "Y8",
      "Y9",
      "Y10",
      "GND",
      "Y11",
      "Y12",
      "Y13",
      "Y14",
      "Y15",
      "G1",
      "G2",
      "D",
      "C",
      "B",
      "A",
      "VCC"
    ],
    "specs": [
      {
        "label": "Supply voltage",
        "value": "5V"
      },
      {
        "label": "Era",
        "value": "1970s-present"
      },
      {
        "label": "Packages",
        "value": "DIP-24"
      }
    ],
    "simulatorDeviceId": "74LS154",
    "howItWorks": "4-to-16 decoder/demultiplexer in a 24-pin package: four address bits select exactly one of sixteen active-low outputs when both enables (/G1, /G2) are low.\n\nOne package decodes a full nibble - sixteen chip selects, sixteen keyboard rows, or a 1-of-16 data router with data fed into an enable. Where board space is tight, two '138s do the same with the top bit into the enables.",
    "functionTable": {
      "inputHeaders": [
        "/G1·/G2",
        "DCBA"
      ],
      "outputHeaders": [
        "/Y0../Y15"
      ],
      "rows": [
        {
          "inputs": [
            "L",
            "n"
          ],
          "outputs": [
            "/Yn low"
          ],
          "note": "one-hot"
        },
        {
          "inputs": [
            "H",
            "X"
          ],
          "outputs": [
            "all high"
          ]
        }
      ]
    }
  },
  {
    "slug": "74ls155",
    "id": "74LS155",
    "kind": "part",
    "category": "logic",
    "subcategory": "Decoder",
    "technology": "TTL (Low-power Schottky)",
    "description": "Dual 1‑of‑4 decoder/demux",
    "partNumbers": [
      {
        "part": "74LS155",
        "manufacturer": "Generic"
      },
      {
        "part": "SN74LS155",
        "manufacturer": "Texas Instruments"
      },
      {
        "part": "DM74LS155",
        "manufacturer": "Fairchild"
      },
      {
        "part": "DM74LS155",
        "manufacturer": "National Semiconductor"
      },
      {
        "part": "F74LS155",
        "manufacturer": "Fairchild"
      },
      {
        "part": "MC74LS155",
        "manufacturer": "Motorola"
      },
      {
        "part": "MC74LS155",
        "manufacturer": "ON Semiconductor"
      },
      {
        "part": "N74LS155",
        "manufacturer": "Signetics"
      },
      {
        "part": "N74LS155",
        "manufacturer": "Philips"
      },
      {
        "part": "S74LS155",
        "manufacturer": "Signetics"
      },
      {
        "part": "AM74LS155",
        "manufacturer": "AMD"
      },
      {
        "part": "TC74LS155",
        "manufacturer": "Toshiba"
      },
      {
        "part": "HD74LS155",
        "manufacturer": "Hitachi"
      },
      {
        "part": "HD74LS155",
        "manufacturer": "Renesas"
      },
      {
        "part": "UPD74LS155",
        "manufacturer": "NEC"
      },
      {
        "part": "MB74LS155",
        "manufacturer": "Fujitsu"
      },
      {
        "part": "M74LS155",
        "manufacturer": "SGS-Thomson"
      },
      {
        "part": "M74LS155",
        "manufacturer": "STMicroelectronics"
      },
      {
        "part": "RM74LS155",
        "manufacturer": "Raytheon"
      },
      {
        "part": "CD74LS155",
        "manufacturer": "RCA"
      },
      {
        "part": "CD74LS155",
        "manufacturer": "Harris"
      }
    ],
    "era": "1970s-present",
    "pinCount": 16,
    "packages": [
      "DIP-16"
    ],
    "datasheets": [
      {
        "url": "https://www.futurlec.com/74LS/74LS155.shtml"
      },
      {
        "url": "https://www.alldatasheet.com/view.jsp?Searchword=74LS155"
      },
      {
        "url": "https://www.datasheetarchive.com/74LS155-datasheet.html"
      }
    ],
    "replacements": [
      {
        "part": "74LS139",
        "kind": "functional",
        "note": "independent selects per half"
      },
      {
        "part": "74LS138",
        "kind": "functional",
        "note": "native 3-to-8"
      }
    ],
    "similarParts": "Similar: 74LS139; compare enable/output polarity",
    "commonality": "N",
    "availability": "Surplus/eBay",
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
        "source": "hand-authored TTL reference (verify against datasheet)"
      },
      "functionTable": {
        "status": "unconfirmed",
        "confidence": "high",
        "source": "hand-authored from standard TTL function tables"
      },
      "replacements": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "hand-authored replacement guidance"
      }
    },
    "pinout": [
      "1C",
      "1G",
      "B",
      "1Y3",
      "1Y2",
      "1Y1",
      "1Y0",
      "GND",
      "2Y0",
      "2Y1",
      "2Y2",
      "2Y3",
      "A",
      "2G",
      "2C",
      "VCC"
    ],
    "specs": [
      {
        "label": "Supply voltage",
        "value": "5V"
      },
      {
        "label": "Era",
        "value": "1970s-present"
      },
      {
        "label": "Packages",
        "value": "DIP-16"
      }
    ],
    "simulatorDeviceId": "74LS155",
    "howItWorks": "Dual 2-to-4 decoder/demultiplexer with SHARED select lines and per-half data/enable inputs of opposite polarity (one half's data input is active-high, the other's active-low) - which is the trick: tie the two data inputs together and the pair becomes a 3-to-8 decoder.\n\nAs a demux, each half routes its data input to the output selected by the common address. Active-low outputs.",
    "functionTable": {
      "inputHeaders": [
        "data/enable",
        "B A"
      ],
      "outputHeaders": [
        "/Y0../Y3"
      ],
      "rows": [
        {
          "inputs": [
            "enabled",
            "n"
          ],
          "outputs": [
            "/Yn low"
          ],
          "note": "per half; polarities differ between halves"
        },
        {
          "inputs": [
            "disabled",
            "X"
          ],
          "outputs": [
            "all high"
          ]
        }
      ]
    }
  },
  {
    "slug": "74ls156",
    "id": "74LS156",
    "kind": "part",
    "category": "logic",
    "subcategory": "Decoder",
    "technology": "TTL (Low-power Schottky)",
    "description": "Dual 1‑of‑4 decoder/demux with open‑collector outputs",
    "partNumbers": [
      {
        "part": "74LS156",
        "manufacturer": "Generic"
      },
      {
        "part": "SN74LS156",
        "manufacturer": "Texas Instruments"
      },
      {
        "part": "DM74LS156",
        "manufacturer": "Fairchild"
      },
      {
        "part": "DM74LS156",
        "manufacturer": "National Semiconductor"
      },
      {
        "part": "F74LS156",
        "manufacturer": "Fairchild"
      },
      {
        "part": "MC74LS156",
        "manufacturer": "Motorola"
      },
      {
        "part": "MC74LS156",
        "manufacturer": "ON Semiconductor"
      },
      {
        "part": "N74LS156",
        "manufacturer": "Signetics"
      },
      {
        "part": "N74LS156",
        "manufacturer": "Philips"
      },
      {
        "part": "S74LS156",
        "manufacturer": "Signetics"
      },
      {
        "part": "AM74LS156",
        "manufacturer": "AMD"
      },
      {
        "part": "TC74LS156",
        "manufacturer": "Toshiba"
      },
      {
        "part": "HD74LS156",
        "manufacturer": "Hitachi"
      },
      {
        "part": "HD74LS156",
        "manufacturer": "Renesas"
      },
      {
        "part": "UPD74LS156",
        "manufacturer": "NEC"
      },
      {
        "part": "MB74LS156",
        "manufacturer": "Fujitsu"
      },
      {
        "part": "M74LS156",
        "manufacturer": "SGS-Thomson"
      },
      {
        "part": "M74LS156",
        "manufacturer": "STMicroelectronics"
      },
      {
        "part": "RM74LS156",
        "manufacturer": "Raytheon"
      },
      {
        "part": "CD74LS156",
        "manufacturer": "RCA"
      },
      {
        "part": "CD74LS156",
        "manufacturer": "Harris"
      }
    ],
    "era": "1970s-present",
    "pinCount": 16,
    "packages": [
      "DIP-16"
    ],
    "datasheets": [
      {
        "url": "https://www.ti.com/lit/ds/symlink/sn74ls156.pdf"
      },
      {
        "url": "https://www.futurlec.com/74LS/74LS156.shtml"
      },
      {
        "url": "https://www.alldatasheet.com/view.jsp?Searchword=74LS156"
      },
      {
        "url": "https://www.datasheetarchive.com/74LS156-datasheet.html"
      }
    ],
    "replacements": [
      {
        "part": "74LS155",
        "kind": "functional",
        "note": "totem-pole sibling"
      },
      {
        "part": "74LS139",
        "kind": "functional",
        "note": "independent dual decoder"
      }
    ],
    "similarParts": "Similar: 74LS155 (totem‑pole), OC allows higher‑voltage loads/pull‑ups",
    "commonality": "N",
    "availability": "Surplus/eBay",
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
        "source": "hand-authored TTL reference (verify against datasheet)"
      },
      "replacements": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "hand-authored replacement guidance"
      }
    },
    "pinout": [
      "1C",
      "1G",
      "B",
      "1Y3",
      "1Y2",
      "1Y1",
      "1Y0",
      "GND",
      "2Y0",
      "2Y1",
      "2Y2",
      "2Y3",
      "A",
      "2G",
      "2C",
      "VCC"
    ],
    "specs": [
      {
        "label": "Supply voltage",
        "value": "5V"
      },
      {
        "label": "Era",
        "value": "1970s-present"
      },
      {
        "label": "Packages",
        "value": "DIP-16"
      }
    ],
    "simulatorDeviceId": "74LS156",
    "howItWorks": "The '155 with open-collector outputs: dual 2-to-4 decode/demux, shared selects, wired-logic-capable outputs.\n\nOpen collectors let decoded terms from several packages share lines (wired-AND decode matrices); pull-ups required as usual."
  },
  {
    "slug": "74ls157",
    "id": "74LS157",
    "kind": "part",
    "category": "logic",
    "subcategory": "Mux",
    "technology": "TTL (Low-power Schottky)",
    "description": "Quad 2‑to‑1 multiplexer (non‑inverting)",
    "partNumbers": [
      {
        "part": "74LS157",
        "manufacturer": "Generic"
      },
      {
        "part": "SN74LS157",
        "manufacturer": "Texas Instruments"
      },
      {
        "part": "DM74LS157",
        "manufacturer": "Fairchild"
      },
      {
        "part": "DM74LS157",
        "manufacturer": "National Semiconductor"
      },
      {
        "part": "F74LS157",
        "manufacturer": "Fairchild"
      },
      {
        "part": "MC74LS157",
        "manufacturer": "Motorola"
      },
      {
        "part": "MC74LS157",
        "manufacturer": "ON Semiconductor"
      },
      {
        "part": "N74LS157",
        "manufacturer": "Signetics"
      },
      {
        "part": "N74LS157",
        "manufacturer": "Philips"
      },
      {
        "part": "S74LS157",
        "manufacturer": "Signetics"
      },
      {
        "part": "AM74LS157",
        "manufacturer": "AMD"
      },
      {
        "part": "TC74LS157",
        "manufacturer": "Toshiba"
      },
      {
        "part": "HD74LS157",
        "manufacturer": "Hitachi"
      },
      {
        "part": "HD74LS157",
        "manufacturer": "Renesas"
      },
      {
        "part": "UPD74LS157",
        "manufacturer": "NEC"
      },
      {
        "part": "MB74LS157",
        "manufacturer": "Fujitsu"
      },
      {
        "part": "M74LS157",
        "manufacturer": "SGS-Thomson"
      },
      {
        "part": "M74LS157",
        "manufacturer": "STMicroelectronics"
      },
      {
        "part": "RM74LS157",
        "manufacturer": "Raytheon"
      },
      {
        "part": "CD74LS157",
        "manufacturer": "RCA"
      },
      {
        "part": "CD74LS157",
        "manufacturer": "Harris"
      }
    ],
    "era": "1970s-present",
    "pinCount": 16,
    "packages": [
      "DIP-16"
    ],
    "datasheets": [
      {
        "url": "https://www.ti.com/lit/ds/symlink/sn74ls157.pdf"
      },
      {
        "url": "https://www.futurlec.com/74LS/74LS157.shtml"
      },
      {
        "url": "https://www.alldatasheet.com/view.jsp?Searchword=74LS157"
      },
      {
        "url": "https://www.datasheetarchive.com/74LS157-datasheet.html"
      }
    ],
    "replacements": [
      {
        "part": "74HCT157",
        "kind": "drop-in",
        "note": "CMOS, TTL-compatible inputs"
      },
      {
        "part": "74LS158",
        "kind": "functional",
        "note": "inverting version (faster, invert downstream)"
      },
      {
        "part": "74LS257",
        "kind": "functional",
        "note": "3-state outputs for direct bus drive"
      }
    ],
    "similarParts": "Similar: 74LS158 (inverting outputs), 74LS257 (tri‑state outputs)",
    "commonality": "Y",
    "availability": "Digi‑Key/Mouser; common glue logic",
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
        "source": "hand-authored TTL reference (verify against datasheet)"
      },
      "functionTable": {
        "status": "unconfirmed",
        "confidence": "high",
        "source": "hand-authored from standard TTL function tables"
      },
      "replacements": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "hand-authored replacement guidance"
      }
    },
    "pinout": [
      "S",
      "1A",
      "1B",
      "1Y",
      "2A",
      "2B",
      "2Y",
      "GND",
      "3Y",
      "3B",
      "3A",
      "4Y",
      "4B",
      "4A",
      "G",
      "VCC"
    ],
    "specs": [
      {
        "label": "Supply voltage",
        "value": "5V"
      },
      {
        "label": "Era",
        "value": "1970s-present"
      },
      {
        "label": "Packages",
        "value": "DIP-16"
      }
    ],
    "simulatorDeviceId": "74LS157",
    "howItWorks": "Four 2-to-1 multiplexers with a common select and common active-low enable: select low passes the A nibble, high the B nibble; enable high forces all outputs low.\n\nThe data-path switch: choosing between two address sources (CPU vs refresh, CPU vs DMA), routing register vs constant into an ALU, or halving a bus. DRAM row/column address multiplexing is the canonical retro use.",
    "functionTable": {
      "inputHeaders": [
        "/G",
        "SEL"
      ],
      "outputHeaders": [
        "Y (×4)"
      ],
      "rows": [
        {
          "inputs": [
            "H",
            "X"
          ],
          "outputs": [
            "L"
          ],
          "note": "all outputs low"
        },
        {
          "inputs": [
            "L",
            "L"
          ],
          "outputs": [
            "A"
          ],
          "note": "A inputs pass"
        },
        {
          "inputs": [
            "L",
            "H"
          ],
          "outputs": [
            "B"
          ],
          "note": "B inputs pass"
        }
      ]
    }
  },
  {
    "slug": "74ls158",
    "id": "74LS158",
    "kind": "part",
    "category": "logic",
    "subcategory": "Mux",
    "technology": "TTL (Low-power Schottky)",
    "description": "Quad 2‑to‑1 multiplexer (inverting)",
    "partNumbers": [
      {
        "part": "74LS158",
        "manufacturer": "Generic"
      },
      {
        "part": "SN74LS158",
        "manufacturer": "Texas Instruments"
      },
      {
        "part": "DM74LS158",
        "manufacturer": "Fairchild"
      },
      {
        "part": "DM74LS158",
        "manufacturer": "National Semiconductor"
      },
      {
        "part": "F74LS158",
        "manufacturer": "Fairchild"
      },
      {
        "part": "MC74LS158",
        "manufacturer": "Motorola"
      },
      {
        "part": "MC74LS158",
        "manufacturer": "ON Semiconductor"
      },
      {
        "part": "N74LS158",
        "manufacturer": "Signetics"
      },
      {
        "part": "N74LS158",
        "manufacturer": "Philips"
      },
      {
        "part": "S74LS158",
        "manufacturer": "Signetics"
      },
      {
        "part": "AM74LS158",
        "manufacturer": "AMD"
      },
      {
        "part": "TC74LS158",
        "manufacturer": "Toshiba"
      },
      {
        "part": "HD74LS158",
        "manufacturer": "Hitachi"
      },
      {
        "part": "HD74LS158",
        "manufacturer": "Renesas"
      },
      {
        "part": "UPD74LS158",
        "manufacturer": "NEC"
      },
      {
        "part": "MB74LS158",
        "manufacturer": "Fujitsu"
      },
      {
        "part": "M74LS158",
        "manufacturer": "SGS-Thomson"
      },
      {
        "part": "M74LS158",
        "manufacturer": "STMicroelectronics"
      },
      {
        "part": "RM74LS158",
        "manufacturer": "Raytheon"
      },
      {
        "part": "CD74LS158",
        "manufacturer": "RCA"
      },
      {
        "part": "CD74LS158",
        "manufacturer": "Harris"
      }
    ],
    "era": "1970s-present",
    "pinCount": 16,
    "packages": [
      "DIP-16"
    ],
    "datasheets": [
      {
        "url": "https://www.ti.com/lit/ds/symlink/sn74ls158.pdf"
      },
      {
        "url": "https://www.futurlec.com/74LS/74LS158.shtml"
      },
      {
        "url": "https://www.alldatasheet.com/view.jsp?Searchword=74LS158"
      },
      {
        "url": "https://www.datasheetarchive.com/74LS158-datasheet.html"
      }
    ],
    "replacements": [
      {
        "part": "74LS157",
        "kind": "functional",
        "note": "non-inverting sibling"
      },
      {
        "part": "74LS258",
        "kind": "functional",
        "note": "3-state inverting version"
      }
    ],
    "similarParts": "Similar: 74LS157 (non‑inverting), choose based on polarity needs",
    "commonality": "M",
    "availability": "Digi‑Key/Mouser",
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
        "source": "hand-authored TTL reference (verify against datasheet)"
      },
      "functionTable": {
        "status": "unconfirmed",
        "confidence": "high",
        "source": "hand-authored from standard TTL function tables"
      },
      "replacements": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "hand-authored replacement guidance"
      }
    },
    "pinout": [
      "S",
      "1A",
      "1B",
      "1Y",
      "2A",
      "2B",
      "2Y",
      "GND",
      "3Y",
      "3B",
      "3A",
      "4Y",
      "4B",
      "4A",
      "G",
      "VCC"
    ],
    "specs": [
      {
        "label": "Supply voltage",
        "value": "5V"
      },
      {
        "label": "Era",
        "value": "1970s-present"
      },
      {
        "label": "Packages",
        "value": "DIP-16"
      }
    ],
    "simulatorDeviceId": "74LS158",
    "howItWorks": "Quad 2-to-1 multiplexer with INVERTED outputs - the '157 minus the output buffer stage, which makes it a shade faster and cheaper; the selected nibble arrives complemented.\n\nUse where the next stage inverts anyway (into active-low inputs) or where the extra nanoseconds matter - DRAM address muxing tolerated the inversion happily since both row and column pass through the same inversion.",
    "functionTable": {
      "inputHeaders": [
        "/G",
        "SEL"
      ],
      "outputHeaders": [
        "/Y (×4)"
      ],
      "rows": [
        {
          "inputs": [
            "H",
            "X"
          ],
          "outputs": [
            "H"
          ]
        },
        {
          "inputs": [
            "L",
            "L"
          ],
          "outputs": [
            "/A"
          ],
          "note": "complement of A"
        },
        {
          "inputs": [
            "L",
            "H"
          ],
          "outputs": [
            "/B"
          ],
          "note": "complement of B"
        }
      ]
    }
  },
  {
    "slug": "74ls160",
    "id": "74LS160",
    "kind": "part",
    "category": "logic",
    "subcategory": "Counter",
    "technology": "TTL (Low-power Schottky)",
    "description": "Synchronous BCD decade counter",
    "partNumbers": [
      {
        "part": "74LS160",
        "manufacturer": "Generic"
      },
      {
        "part": "SN74LS160",
        "manufacturer": "Texas Instruments"
      },
      {
        "part": "DM74LS160",
        "manufacturer": "Fairchild"
      },
      {
        "part": "DM74LS160",
        "manufacturer": "National Semiconductor"
      },
      {
        "part": "F74LS160",
        "manufacturer": "Fairchild"
      },
      {
        "part": "MC74LS160",
        "manufacturer": "Motorola"
      },
      {
        "part": "MC74LS160",
        "manufacturer": "ON Semiconductor"
      },
      {
        "part": "N74LS160",
        "manufacturer": "Signetics"
      },
      {
        "part": "N74LS160",
        "manufacturer": "Philips"
      },
      {
        "part": "S74LS160",
        "manufacturer": "Signetics"
      },
      {
        "part": "AM74LS160",
        "manufacturer": "AMD"
      },
      {
        "part": "TC74LS160",
        "manufacturer": "Toshiba"
      },
      {
        "part": "HD74LS160",
        "manufacturer": "Hitachi"
      },
      {
        "part": "HD74LS160",
        "manufacturer": "Renesas"
      },
      {
        "part": "UPD74LS160",
        "manufacturer": "NEC"
      },
      {
        "part": "MB74LS160",
        "manufacturer": "Fujitsu"
      },
      {
        "part": "M74LS160",
        "manufacturer": "SGS-Thomson"
      },
      {
        "part": "M74LS160",
        "manufacturer": "STMicroelectronics"
      },
      {
        "part": "RM74LS160",
        "manufacturer": "Raytheon"
      },
      {
        "part": "CD74LS160",
        "manufacturer": "RCA"
      },
      {
        "part": "CD74LS160",
        "manufacturer": "Harris"
      }
    ],
    "era": "1970s-present",
    "pinCount": 16,
    "packages": [
      "DIP-16"
    ],
    "datasheets": [
      {
        "url": "https://www.futurlec.com/74LS/74LS160.shtml"
      },
      {
        "url": "https://www.alldatasheet.com/view.jsp?Searchword=74LS160"
      },
      {
        "url": "https://www.datasheetarchive.com/74LS160-datasheet.html"
      }
    ],
    "replacements": [
      {
        "part": "74LS162",
        "kind": "functional",
        "note": "same counter with synchronous clear"
      },
      {
        "part": "74HCT160",
        "kind": "drop-in",
        "note": "CMOS, TTL-compatible inputs"
      },
      {
        "part": "74LS161",
        "kind": "functional",
        "note": "binary version of the same architecture"
      }
    ],
    "similarParts": "Similar: 74LS161 (binary), 74LS90 (ripple decade)",
    "commonality": "M",
    "availability": "Digi‑Key/Mouser",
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
        "source": "hand-authored TTL reference (verify against datasheet)"
      },
      "functionTable": {
        "status": "unconfirmed",
        "confidence": "high",
        "source": "hand-authored from standard TTL function tables"
      },
      "replacements": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "hand-authored replacement guidance"
      }
    },
    "pinout": [
      "CLR",
      "CLK",
      "A",
      "B",
      "C",
      "D",
      "ENP",
      "GND",
      "LOAD",
      "ENT",
      "QD",
      "QC",
      "QB",
      "QA",
      "RCO",
      "VCC"
    ],
    "specs": [
      {
        "label": "Supply voltage",
        "value": "5V"
      },
      {
        "label": "Era",
        "value": "1970s-present"
      },
      {
        "label": "Packages",
        "value": "DIP-16"
      }
    ],
    "simulatorDeviceId": "74LS160",
    "howItWorks": "Synchronous BCD decade counter with asynchronous clear and synchronous parallel load. All four flip-flops clock together on the rising edge, so the outputs change simultaneously - decode-safe, unlike the ripple '90. Counting requires both enables (ENP, ENT) high; /LOAD low makes the next clock edge load the ABCD inputs; /CLR low zeroes immediately.\n\nThe ripple-carry output (RCO) pulses high at count 9 while ENT is high, which is the cascade hook: chain RCO→ENT and every digit steps exactly once per lower-digit rollover.",
    "functionTable": {
      "inputHeaders": [
        "/CLR",
        "/LOAD",
        "ENP·ENT",
        "CLK"
      ],
      "outputHeaders": [
        "Q3..Q0"
      ],
      "rows": [
        {
          "inputs": [
            "L",
            "X",
            "X",
            "X"
          ],
          "outputs": [
            "0000"
          ],
          "note": "async clear"
        },
        {
          "inputs": [
            "H",
            "L",
            "X",
            "↑"
          ],
          "outputs": [
            "D3..D0"
          ],
          "note": "sync load"
        },
        {
          "inputs": [
            "H",
            "H",
            "H",
            "↑"
          ],
          "outputs": [
            "count 0-9"
          ],
          "note": "RCO=H at 9 when ENT=H"
        },
        {
          "inputs": [
            "H",
            "H",
            "L",
            "X"
          ],
          "outputs": [
            "hold"
          ]
        }
      ]
    }
  },
  {
    "slug": "74ls161",
    "id": "74LS161",
    "kind": "part",
    "category": "logic",
    "subcategory": "Counter",
    "technology": "TTL (Low-power Schottky)",
    "description": "4‑bit synchronous binary counter (async clear)",
    "partNumbers": [
      {
        "part": "74LS161",
        "manufacturer": "Generic"
      },
      {
        "part": "SN74LS161",
        "manufacturer": "Texas Instruments"
      },
      {
        "part": "DM74LS161",
        "manufacturer": "Fairchild"
      },
      {
        "part": "DM74LS161",
        "manufacturer": "National Semiconductor"
      },
      {
        "part": "F74LS161",
        "manufacturer": "Fairchild"
      },
      {
        "part": "MC74LS161",
        "manufacturer": "Motorola"
      },
      {
        "part": "MC74LS161",
        "manufacturer": "ON Semiconductor"
      },
      {
        "part": "N74LS161",
        "manufacturer": "Signetics"
      },
      {
        "part": "N74LS161",
        "manufacturer": "Philips"
      },
      {
        "part": "S74LS161",
        "manufacturer": "Signetics"
      },
      {
        "part": "AM74LS161",
        "manufacturer": "AMD"
      },
      {
        "part": "TC74LS161",
        "manufacturer": "Toshiba"
      },
      {
        "part": "HD74LS161",
        "manufacturer": "Hitachi"
      },
      {
        "part": "HD74LS161",
        "manufacturer": "Renesas"
      },
      {
        "part": "UPD74LS161",
        "manufacturer": "NEC"
      },
      {
        "part": "MB74LS161",
        "manufacturer": "Fujitsu"
      },
      {
        "part": "M74LS161",
        "manufacturer": "SGS-Thomson"
      },
      {
        "part": "M74LS161",
        "manufacturer": "STMicroelectronics"
      },
      {
        "part": "RM74LS161",
        "manufacturer": "Raytheon"
      },
      {
        "part": "CD74LS161",
        "manufacturer": "RCA"
      },
      {
        "part": "CD74LS161",
        "manufacturer": "Harris"
      }
    ],
    "era": "1970s-present",
    "pinCount": 16,
    "packages": [
      "DIP-16"
    ],
    "datasheets": [
      {
        "url": "https://www.futurlec.com/74LS/74LS161.shtml"
      },
      {
        "url": "https://www.alldatasheet.com/view.jsp?Searchword=74LS161"
      },
      {
        "url": "https://www.datasheetarchive.com/74LS161-datasheet.html"
      }
    ],
    "replacements": [
      {
        "part": "74HCT161",
        "kind": "drop-in",
        "note": "CMOS, TTL-compatible inputs"
      },
      {
        "part": "74LS163",
        "kind": "functional",
        "note": "identical but the clear is synchronous - often the safer choice"
      },
      {
        "part": "74LS169",
        "kind": "functional",
        "note": "up/down version"
      }
    ],
    "similarParts": "Similar: 74LS163 (sync clear), 74LS160 (BCD decade)",
    "commonality": "Y",
    "availability": "Digi‑Key/Mouser; common for timing/state machines",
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
        "source": "hand-authored TTL reference (verify against datasheet)"
      },
      "functionTable": {
        "status": "unconfirmed",
        "confidence": "high",
        "source": "hand-authored from standard TTL function tables"
      },
      "replacements": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "hand-authored replacement guidance"
      }
    },
    "pinout": [
      "CLR",
      "CLK",
      "A",
      "B",
      "C",
      "D",
      "ENP",
      "GND",
      "LOAD",
      "ENT",
      "QD",
      "QC",
      "QB",
      "QA",
      "RCO",
      "VCC"
    ],
    "specs": [
      {
        "label": "Supply voltage",
        "value": "5V"
      },
      {
        "label": "Era",
        "value": "1970s-present"
      },
      {
        "label": "Packages",
        "value": "DIP-16"
      }
    ],
    "simulatorDeviceId": "74LS161",
    "howItWorks": "The standard 4-bit synchronous binary counter: rising-edge clock, synchronous parallel load (/LOAD), two count enables (ENP, ENT), asynchronous clear (/CLR), and a ripple-carry output that goes high at 15 while ENT is high.\n\nBecause the load is synchronous, presetting is glitch-free: drop /LOAD, and the next edge installs the ABCD value. The async clear, by contrast, acts immediately - handy for power-on reset, hazardous mid-count. Cascading RCO→ENT builds wide counters that still change all bits on one edge. Address generators, timers, video counters - the '161 is the default.",
    "functionTable": {
      "inputHeaders": [
        "/CLR",
        "/LOAD",
        "ENP·ENT",
        "CLK"
      ],
      "outputHeaders": [
        "Q3..Q0"
      ],
      "rows": [
        {
          "inputs": [
            "L",
            "X",
            "X",
            "X"
          ],
          "outputs": [
            "0000"
          ],
          "note": "async clear"
        },
        {
          "inputs": [
            "H",
            "L",
            "X",
            "↑"
          ],
          "outputs": [
            "D3..D0"
          ],
          "note": "sync load"
        },
        {
          "inputs": [
            "H",
            "H",
            "H",
            "↑"
          ],
          "outputs": [
            "count 0-15"
          ],
          "note": "RCO=H at 15 when ENT=H"
        },
        {
          "inputs": [
            "H",
            "H",
            "L",
            "X"
          ],
          "outputs": [
            "hold"
          ]
        }
      ]
    }
  },
  {
    "slug": "74ls162",
    "id": "74LS162",
    "kind": "part",
    "category": "logic",
    "subcategory": "Counter",
    "technology": "TTL (Low-power Schottky)",
    "description": "Synchronous BCD Decade Counter with Synchronous Clear",
    "partNumbers": [
      {
        "part": "74LS162",
        "manufacturer": "Generic"
      },
      {
        "part": "SN74LS162",
        "manufacturer": "Texas Instruments"
      },
      {
        "part": "DM74LS162",
        "manufacturer": "Fairchild"
      },
      {
        "part": "DM74LS162",
        "manufacturer": "National Semiconductor"
      },
      {
        "part": "F74LS162",
        "manufacturer": "Fairchild"
      },
      {
        "part": "MC74LS162",
        "manufacturer": "Motorola"
      },
      {
        "part": "MC74LS162",
        "manufacturer": "ON Semiconductor"
      },
      {
        "part": "N74LS162",
        "manufacturer": "Signetics"
      },
      {
        "part": "N74LS162",
        "manufacturer": "Philips"
      },
      {
        "part": "S74LS162",
        "manufacturer": "Signetics"
      },
      {
        "part": "AM74LS162",
        "manufacturer": "AMD"
      },
      {
        "part": "TC74LS162",
        "manufacturer": "Toshiba"
      },
      {
        "part": "HD74LS162",
        "manufacturer": "Hitachi"
      },
      {
        "part": "HD74LS162",
        "manufacturer": "Renesas"
      },
      {
        "part": "UPD74LS162",
        "manufacturer": "NEC"
      },
      {
        "part": "MB74LS162",
        "manufacturer": "Fujitsu"
      },
      {
        "part": "M74LS162",
        "manufacturer": "SGS-Thomson"
      },
      {
        "part": "M74LS162",
        "manufacturer": "STMicroelectronics"
      },
      {
        "part": "RM74LS162",
        "manufacturer": "Raytheon"
      },
      {
        "part": "CD74LS162",
        "manufacturer": "RCA"
      },
      {
        "part": "CD74LS162",
        "manufacturer": "Harris"
      }
    ],
    "era": "1970s-present",
    "pinCount": 16,
    "packages": [
      "DIP-16"
    ],
    "datasheets": [
      {
        "url": "https://www.futurlec.com/74LS/74LS162.shtml"
      },
      {
        "url": "https://www.alldatasheet.com/view.jsp?Searchword=74LS162"
      },
      {
        "url": "https://www.datasheetarchive.com/74LS162-datasheet.html"
      }
    ],
    "replacements": [
      {
        "part": "74LS160",
        "kind": "functional",
        "note": "async-clear version"
      },
      {
        "part": "74HCT162",
        "kind": "drop-in",
        "note": "CMOS, TTL-compatible inputs"
      }
    ],
    "commonality": "N",
    "availability": "Check distributors",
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
        "source": "hand-authored TTL reference (verify against datasheet)"
      },
      "functionTable": {
        "status": "unconfirmed",
        "confidence": "high",
        "source": "hand-authored from standard TTL function tables"
      },
      "replacements": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "hand-authored replacement guidance"
      }
    },
    "pinout": [
      "CLR",
      "CLK",
      "A",
      "B",
      "C",
      "D",
      "ENP",
      "GND",
      "LOAD",
      "ENT",
      "QD",
      "QC",
      "QB",
      "QA",
      "RCO",
      "VCC"
    ],
    "specs": [
      {
        "label": "Supply voltage",
        "value": "5V"
      },
      {
        "label": "Era",
        "value": "1970s-present"
      },
      {
        "label": "Packages",
        "value": "DIP-16"
      }
    ],
    "simulatorDeviceId": "74LS162",
    "howItWorks": "The '160's decade counter with the clear made synchronous: /CLR low zeroes the counter on the next rising clock edge instead of immediately. Everything else matches - synchronous load, ENP/ENT enables, RCO at 9.\n\nSynchronous clear removes the classic truncated-count glitch: decoding a state into an async clear produces a runt pulse, while feeding the same decode into a sync clear gives clean modulo-N counting. For divide-by-N decade chains the '162 is the disciplined sibling.",
    "functionTable": {
      "inputHeaders": [
        "/CLR",
        "/LOAD",
        "ENP·ENT",
        "CLK"
      ],
      "outputHeaders": [
        "Q3..Q0"
      ],
      "rows": [
        {
          "inputs": [
            "L",
            "X",
            "X",
            "↑"
          ],
          "outputs": [
            "0000"
          ],
          "note": "synchronous clear"
        },
        {
          "inputs": [
            "H",
            "L",
            "X",
            "↑"
          ],
          "outputs": [
            "D3..D0"
          ],
          "note": "sync load"
        },
        {
          "inputs": [
            "H",
            "H",
            "H",
            "↑"
          ],
          "outputs": [
            "count 0-9"
          ],
          "note": "RCO=H at 9 when ENT=H"
        }
      ]
    }
  },
  {
    "slug": "74ls163",
    "id": "74LS163",
    "kind": "part",
    "category": "logic",
    "subcategory": "Counter",
    "technology": "TTL (Low-power Schottky)",
    "description": "4‑bit synchronous binary counter (sync clear)",
    "partNumbers": [
      {
        "part": "74LS163",
        "manufacturer": "Generic"
      },
      {
        "part": "SN74LS163",
        "manufacturer": "Texas Instruments"
      },
      {
        "part": "DM74LS163",
        "manufacturer": "Fairchild"
      },
      {
        "part": "DM74LS163",
        "manufacturer": "National Semiconductor"
      },
      {
        "part": "F74LS163",
        "manufacturer": "Fairchild"
      },
      {
        "part": "MC74LS163",
        "manufacturer": "Motorola"
      },
      {
        "part": "MC74LS163",
        "manufacturer": "ON Semiconductor"
      },
      {
        "part": "N74LS163",
        "manufacturer": "Signetics"
      },
      {
        "part": "N74LS163",
        "manufacturer": "Philips"
      },
      {
        "part": "S74LS163",
        "manufacturer": "Signetics"
      },
      {
        "part": "AM74LS163",
        "manufacturer": "AMD"
      },
      {
        "part": "TC74LS163",
        "manufacturer": "Toshiba"
      },
      {
        "part": "HD74LS163",
        "manufacturer": "Hitachi"
      },
      {
        "part": "HD74LS163",
        "manufacturer": "Renesas"
      },
      {
        "part": "UPD74LS163",
        "manufacturer": "NEC"
      },
      {
        "part": "MB74LS163",
        "manufacturer": "Fujitsu"
      },
      {
        "part": "M74LS163",
        "manufacturer": "SGS-Thomson"
      },
      {
        "part": "M74LS163",
        "manufacturer": "STMicroelectronics"
      },
      {
        "part": "RM74LS163",
        "manufacturer": "Raytheon"
      },
      {
        "part": "CD74LS163",
        "manufacturer": "RCA"
      },
      {
        "part": "CD74LS163",
        "manufacturer": "Harris"
      }
    ],
    "era": "1970s-present",
    "pinCount": 16,
    "packages": [
      "DIP-16"
    ],
    "datasheets": [
      {
        "url": "https://www.futurlec.com/74LS/74LS163.shtml"
      },
      {
        "url": "https://www.alldatasheet.com/view.jsp?Searchword=74LS163"
      },
      {
        "url": "https://www.datasheetarchive.com/74LS163-datasheet.html"
      }
    ],
    "replacements": [
      {
        "part": "74HCT163",
        "kind": "drop-in",
        "note": "CMOS, TTL-compatible inputs"
      },
      {
        "part": "74LS161",
        "kind": "functional",
        "note": "async-clear version"
      }
    ],
    "similarParts": "Similar: 74LS161 (async clear); sync clear avoids glitches in some designs",
    "commonality": "M",
    "availability": "Digi‑Key/Mouser",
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
        "source": "hand-authored TTL reference (verify against datasheet)"
      },
      "functionTable": {
        "status": "unconfirmed",
        "confidence": "high",
        "source": "hand-authored from standard TTL function tables"
      },
      "replacements": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "hand-authored replacement guidance"
      }
    },
    "pinout": [
      "CLR",
      "CLK",
      "A",
      "B",
      "C",
      "D",
      "ENP",
      "GND",
      "LOAD",
      "ENT",
      "QD",
      "QC",
      "QB",
      "QA",
      "RCO",
      "VCC"
    ],
    "specs": [
      {
        "label": "Supply voltage",
        "value": "5V"
      },
      {
        "label": "Era",
        "value": "1970s-present"
      },
      {
        "label": "Packages",
        "value": "DIP-16"
      }
    ],
    "simulatorDeviceId": "74LS163",
    "howItWorks": "The fully synchronous 4-bit binary counter - the '161 with its clear made synchronous, so every state change (count, load, clear) happens on a rising clock edge and nowhere else.\n\nThat discipline makes the '163 the counter of choice for modulo-N division (decode the terminal state into /CLR or /LOAD without glitches) and for any design that treats the counter's outputs as a synchronous bus. RCO at 15 with ENT high cascades exactly like the '161.",
    "functionTable": {
      "inputHeaders": [
        "/CLR",
        "/LOAD",
        "ENP·ENT",
        "CLK"
      ],
      "outputHeaders": [
        "Q3..Q0"
      ],
      "rows": [
        {
          "inputs": [
            "L",
            "X",
            "X",
            "↑"
          ],
          "outputs": [
            "0000"
          ],
          "note": "synchronous clear"
        },
        {
          "inputs": [
            "H",
            "L",
            "X",
            "↑"
          ],
          "outputs": [
            "D3..D0"
          ],
          "note": "sync load"
        },
        {
          "inputs": [
            "H",
            "H",
            "H",
            "↑"
          ],
          "outputs": [
            "count 0-15"
          ],
          "note": "RCO=H at 15 when ENT=H"
        }
      ]
    }
  },
  {
    "slug": "74ls164",
    "id": "74LS164",
    "kind": "part",
    "category": "logic",
    "subcategory": "Shift register",
    "technology": "TTL (Low-power Schottky)",
    "description": "8‑bit serial‑in / parallel‑out shift register",
    "partNumbers": [
      {
        "part": "74LS164",
        "manufacturer": "Generic"
      },
      {
        "part": "SN74LS164",
        "manufacturer": "Texas Instruments"
      },
      {
        "part": "DM74LS164",
        "manufacturer": "Fairchild"
      },
      {
        "part": "DM74LS164",
        "manufacturer": "National Semiconductor"
      },
      {
        "part": "F74LS164",
        "manufacturer": "Fairchild"
      },
      {
        "part": "MC74LS164",
        "manufacturer": "Motorola"
      },
      {
        "part": "MC74LS164",
        "manufacturer": "ON Semiconductor"
      },
      {
        "part": "N74LS164",
        "manufacturer": "Signetics"
      },
      {
        "part": "N74LS164",
        "manufacturer": "Philips"
      },
      {
        "part": "S74LS164",
        "manufacturer": "Signetics"
      },
      {
        "part": "AM74LS164",
        "manufacturer": "AMD"
      },
      {
        "part": "TC74LS164",
        "manufacturer": "Toshiba"
      },
      {
        "part": "HD74LS164",
        "manufacturer": "Hitachi"
      },
      {
        "part": "HD74LS164",
        "manufacturer": "Renesas"
      },
      {
        "part": "UPD74LS164",
        "manufacturer": "NEC"
      },
      {
        "part": "MB74LS164",
        "manufacturer": "Fujitsu"
      },
      {
        "part": "M74LS164",
        "manufacturer": "SGS-Thomson"
      },
      {
        "part": "M74LS164",
        "manufacturer": "STMicroelectronics"
      },
      {
        "part": "RM74LS164",
        "manufacturer": "Raytheon"
      },
      {
        "part": "CD74LS164",
        "manufacturer": "RCA"
      },
      {
        "part": "CD74LS164",
        "manufacturer": "Harris"
      }
    ],
    "era": "1970s-present",
    "pinCount": 14,
    "packages": [
      "DIP-14"
    ],
    "datasheets": [
      {
        "url": "https://www.ti.com/lit/ds/symlink/sn74ls164.pdf"
      },
      {
        "url": "https://www.futurlec.com/74LS/74LS164.shtml"
      },
      {
        "url": "https://www.alldatasheet.com/view.jsp?Searchword=74LS164"
      },
      {
        "url": "https://www.datasheetarchive.com/74LS164-datasheet.html"
      }
    ],
    "replacements": [
      {
        "part": "74HCT164",
        "kind": "drop-in",
        "note": "CMOS, TTL-compatible inputs"
      },
      {
        "part": "74HC595",
        "kind": "modern",
        "note": "adds an output latch and 3-state - the usual modern choice"
      }
    ],
    "similarParts": "Similar: 74LS165 (parallel‑in/serial‑out), 74LS595 (later families add output latches/tri‑state)",
    "commonality": "M",
    "availability": "Digi‑Key/Mouser; eBay",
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
        "source": "hand-authored TTL reference (verify against datasheet)"
      },
      "functionTable": {
        "status": "unconfirmed",
        "confidence": "high",
        "source": "hand-authored from standard TTL function tables"
      },
      "replacements": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "hand-authored replacement guidance"
      }
    },
    "pinout": [
      "A",
      "B",
      "QA",
      "QB",
      "QC",
      "QD",
      "GND",
      "CLK",
      "CLR",
      "QE",
      "QF",
      "QG",
      "QH",
      "VCC"
    ],
    "specs": [
      {
        "label": "Supply voltage",
        "value": "5V"
      },
      {
        "label": "Era",
        "value": "1970s-present"
      },
      {
        "label": "Packages",
        "value": "DIP-14"
      }
    ],
    "simulatorDeviceId": "74LS164",
    "howItWorks": "8-bit serial-in, parallel-out shift register: two ANDed serial inputs (use one as data, the other as enable), rising-edge clock, asynchronous active-low clear, and all eight stage outputs pinned out.\n\nThe classic output-expander: three MCU/CPU pins (data, clock, clear) become eight driven lines - LED arrays, keyboard scan drivers, printer solenoids. Because outputs ripple visibly as bits shift, either blank during shifting or add a latch stage ('595-style) when glitch-free updates matter.",
    "functionTable": {
      "inputHeaders": [
        "/CLR",
        "CLK",
        "A·B"
      ],
      "outputHeaders": [
        "QA..QH"
      ],
      "rows": [
        {
          "inputs": [
            "L",
            "X",
            "X"
          ],
          "outputs": [
            "all L"
          ],
          "note": "async clear"
        },
        {
          "inputs": [
            "H",
            "↑",
            "H"
          ],
          "outputs": [
            "shift in 1"
          ],
          "note": "QA←1, others shift right"
        },
        {
          "inputs": [
            "H",
            "↑",
            "L"
          ],
          "outputs": [
            "shift in 0"
          ]
        }
      ]
    }
  },
  {
    "slug": "74ls165",
    "id": "74LS165",
    "kind": "part",
    "category": "logic",
    "subcategory": "Shift register",
    "technology": "TTL (Low-power Schottky)",
    "description": "8‑bit parallel‑in / serial‑out shift register",
    "partNumbers": [
      {
        "part": "74LS165",
        "manufacturer": "Generic"
      },
      {
        "part": "SN74LS165",
        "manufacturer": "Texas Instruments"
      },
      {
        "part": "DM74LS165",
        "manufacturer": "Fairchild"
      },
      {
        "part": "DM74LS165",
        "manufacturer": "National Semiconductor"
      },
      {
        "part": "F74LS165",
        "manufacturer": "Fairchild"
      },
      {
        "part": "MC74LS165",
        "manufacturer": "Motorola"
      },
      {
        "part": "MC74LS165",
        "manufacturer": "ON Semiconductor"
      },
      {
        "part": "N74LS165",
        "manufacturer": "Signetics"
      },
      {
        "part": "N74LS165",
        "manufacturer": "Philips"
      },
      {
        "part": "S74LS165",
        "manufacturer": "Signetics"
      },
      {
        "part": "AM74LS165",
        "manufacturer": "AMD"
      },
      {
        "part": "TC74LS165",
        "manufacturer": "Toshiba"
      },
      {
        "part": "HD74LS165",
        "manufacturer": "Hitachi"
      },
      {
        "part": "HD74LS165",
        "manufacturer": "Renesas"
      },
      {
        "part": "UPD74LS165",
        "manufacturer": "NEC"
      },
      {
        "part": "MB74LS165",
        "manufacturer": "Fujitsu"
      },
      {
        "part": "M74LS165",
        "manufacturer": "SGS-Thomson"
      },
      {
        "part": "M74LS165",
        "manufacturer": "STMicroelectronics"
      },
      {
        "part": "RM74LS165",
        "manufacturer": "Raytheon"
      },
      {
        "part": "CD74LS165",
        "manufacturer": "RCA"
      },
      {
        "part": "CD74LS165",
        "manufacturer": "Harris"
      }
    ],
    "era": "1970s-present",
    "pinCount": 16,
    "packages": [
      "DIP-16"
    ],
    "datasheets": [
      {
        "url": "https://www.futurlec.com/74LS/74LS165.shtml"
      },
      {
        "url": "https://www.alldatasheet.com/view.jsp?Searchword=74LS165"
      },
      {
        "url": "https://www.datasheetarchive.com/74LS165-datasheet.html"
      }
    ],
    "replacements": [
      {
        "part": "74HCT165",
        "kind": "drop-in",
        "note": "CMOS, TTL-compatible inputs"
      },
      {
        "part": "74LS166",
        "kind": "functional",
        "note": "synchronous-load variant"
      }
    ],
    "similarParts": "Similar: 74LS164 (SIPO), 74LS166 (PISO with different controls)",
    "commonality": "M",
    "availability": "Digi‑Key/Mouser",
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
        "source": "hand-authored TTL reference (verify against datasheet)"
      },
      "functionTable": {
        "status": "unconfirmed",
        "confidence": "high",
        "source": "hand-authored from standard TTL function tables"
      },
      "replacements": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "hand-authored replacement guidance"
      }
    },
    "pinout": [
      "SH/LD",
      "CLK",
      "E",
      "F",
      "G",
      "H",
      "QH'",
      "GND",
      "QH",
      "SER",
      "A",
      "B",
      "C",
      "D",
      "CLK",
      "VCC"
    ],
    "specs": [
      {
        "label": "Supply voltage",
        "value": "5V"
      },
      {
        "label": "Era",
        "value": "1970s-present"
      },
      {
        "label": "Packages",
        "value": "DIP-16"
      }
    ],
    "simulatorDeviceId": "74LS165",
    "howItWorks": "8-bit parallel-in, serial-out shift register: an active-low load input (SH//LD) asynchronously captures the eight parallel inputs; with it high, each rising clock shifts the byte toward the QH output, refilling from the serial input. A clock-inhibit pin gates the clock.\n\nThe input-expander mirror of the '164: read eight switches, jumpers or sensor lines back over three wires. Chain QH into the next stage's serial input to read any multiple of eight.",
    "functionTable": {
      "inputHeaders": [
        "SH//LD",
        "CLK INH",
        "CLK"
      ],
      "outputHeaders": [
        "QH"
      ],
      "rows": [
        {
          "inputs": [
            "L",
            "X",
            "X"
          ],
          "outputs": [
            "load"
          ],
          "note": "async parallel capture"
        },
        {
          "inputs": [
            "H",
            "L",
            "↑"
          ],
          "outputs": [
            "shift"
          ],
          "note": "toward QH; SER refills"
        },
        {
          "inputs": [
            "H",
            "H",
            "X"
          ],
          "outputs": [
            "hold"
          ]
        }
      ]
    }
  },
  {
    "slug": "74ls166",
    "id": "74LS166",
    "kind": "part",
    "category": "logic",
    "subcategory": "Shift register",
    "technology": "TTL (Low-power Schottky)",
    "description": "8‑bit parallel‑load shift register (serial output)",
    "partNumbers": [
      {
        "part": "74LS166",
        "manufacturer": "Generic"
      },
      {
        "part": "SN74LS166",
        "manufacturer": "Texas Instruments"
      },
      {
        "part": "DM74LS166",
        "manufacturer": "Fairchild"
      },
      {
        "part": "DM74LS166",
        "manufacturer": "National Semiconductor"
      },
      {
        "part": "F74LS166",
        "manufacturer": "Fairchild"
      },
      {
        "part": "MC74LS166",
        "manufacturer": "Motorola"
      },
      {
        "part": "MC74LS166",
        "manufacturer": "ON Semiconductor"
      },
      {
        "part": "N74LS166",
        "manufacturer": "Signetics"
      },
      {
        "part": "N74LS166",
        "manufacturer": "Philips"
      },
      {
        "part": "S74LS166",
        "manufacturer": "Signetics"
      },
      {
        "part": "AM74LS166",
        "manufacturer": "AMD"
      },
      {
        "part": "TC74LS166",
        "manufacturer": "Toshiba"
      },
      {
        "part": "HD74LS166",
        "manufacturer": "Hitachi"
      },
      {
        "part": "HD74LS166",
        "manufacturer": "Renesas"
      },
      {
        "part": "UPD74LS166",
        "manufacturer": "NEC"
      },
      {
        "part": "MB74LS166",
        "manufacturer": "Fujitsu"
      },
      {
        "part": "M74LS166",
        "manufacturer": "SGS-Thomson"
      },
      {
        "part": "M74LS166",
        "manufacturer": "STMicroelectronics"
      },
      {
        "part": "RM74LS166",
        "manufacturer": "Raytheon"
      },
      {
        "part": "CD74LS166",
        "manufacturer": "RCA"
      },
      {
        "part": "CD74LS166",
        "manufacturer": "Harris"
      }
    ],
    "era": "1970s-present",
    "pinCount": 16,
    "packages": [
      "DIP-16"
    ],
    "datasheets": [
      {
        "url": "https://www.futurlec.com/74LS/74LS166.shtml"
      },
      {
        "url": "https://www.alldatasheet.com/view.jsp?Searchword=74LS166"
      },
      {
        "url": "https://www.datasheetarchive.com/74LS166-datasheet.html"
      }
    ],
    "replacements": [
      {
        "part": "74HCT166",
        "kind": "drop-in",
        "note": "CMOS, TTL-compatible inputs"
      },
      {
        "part": "74LS165",
        "kind": "functional",
        "note": "async-load variant"
      }
    ],
    "similarParts": "Similar: 74LS165; check clock/load pin differences",
    "commonality": "N",
    "availability": "Surplus/eBay; some distributors",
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
        "source": "hand-authored TTL reference (verify against datasheet)"
      },
      "functionTable": {
        "status": "unconfirmed",
        "confidence": "high",
        "source": "hand-authored from standard TTL function tables"
      },
      "replacements": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "hand-authored replacement guidance"
      }
    },
    "pinout": [
      "SER",
      "A",
      "B",
      "C",
      "D",
      "CLK",
      "INH",
      "GND",
      "CLR",
      "E",
      "F",
      "G",
      "QH",
      "H",
      "SH/LD",
      "VCC"
    ],
    "specs": [
      {
        "label": "Supply voltage",
        "value": "5V"
      },
      {
        "label": "Era",
        "value": "1970s-present"
      },
      {
        "label": "Packages",
        "value": "DIP-16"
      }
    ],
    "simulatorDeviceId": "74LS166",
    "howItWorks": "8-bit parallel-load shift register with SYNCHRONOUS load: SH//LD low makes the next rising clock capture the parallel inputs (contrast the '165's immediate async grab), then shifting proceeds serially out of QH. Includes clock-inhibit and async clear.\n\nThe synchronous load makes the '166 the disciplined choice inside clocked systems - video shift registers loading a character-generator byte per dot-clock cycle are the canonical use in retro machines.",
    "functionTable": {
      "inputHeaders": [
        "/CLR",
        "SH//LD",
        "CLK INH",
        "CLK"
      ],
      "outputHeaders": [
        "QH"
      ],
      "rows": [
        {
          "inputs": [
            "L",
            "X",
            "X",
            "X"
          ],
          "outputs": [
            "clear"
          ],
          "note": "async"
        },
        {
          "inputs": [
            "H",
            "L",
            "L",
            "↑"
          ],
          "outputs": [
            "load"
          ],
          "note": "synchronous capture"
        },
        {
          "inputs": [
            "H",
            "H",
            "L",
            "↑"
          ],
          "outputs": [
            "shift"
          ]
        },
        {
          "inputs": [
            "H",
            "X",
            "H",
            "X"
          ],
          "outputs": [
            "hold"
          ]
        }
      ]
    }
  },
  {
    "slug": "74ls168",
    "id": "74LS168",
    "kind": "part",
    "category": "logic",
    "subcategory": "Counter",
    "technology": "TTL (Low-power Schottky)",
    "description": "Synchronous Up/Down Decade Counter",
    "partNumbers": [
      {
        "part": "74LS168",
        "manufacturer": "Generic"
      },
      {
        "part": "SN74LS168",
        "manufacturer": "Texas Instruments"
      },
      {
        "part": "DM74LS168",
        "manufacturer": "Fairchild"
      },
      {
        "part": "DM74LS168",
        "manufacturer": "National Semiconductor"
      },
      {
        "part": "F74LS168",
        "manufacturer": "Fairchild"
      },
      {
        "part": "MC74LS168",
        "manufacturer": "Motorola"
      },
      {
        "part": "MC74LS168",
        "manufacturer": "ON Semiconductor"
      },
      {
        "part": "N74LS168",
        "manufacturer": "Signetics"
      },
      {
        "part": "N74LS168",
        "manufacturer": "Philips"
      },
      {
        "part": "S74LS168",
        "manufacturer": "Signetics"
      },
      {
        "part": "AM74LS168",
        "manufacturer": "AMD"
      },
      {
        "part": "TC74LS168",
        "manufacturer": "Toshiba"
      },
      {
        "part": "HD74LS168",
        "manufacturer": "Hitachi"
      },
      {
        "part": "HD74LS168",
        "manufacturer": "Renesas"
      },
      {
        "part": "UPD74LS168",
        "manufacturer": "NEC"
      },
      {
        "part": "MB74LS168",
        "manufacturer": "Fujitsu"
      },
      {
        "part": "M74LS168",
        "manufacturer": "SGS-Thomson"
      },
      {
        "part": "M74LS168",
        "manufacturer": "STMicroelectronics"
      },
      {
        "part": "RM74LS168",
        "manufacturer": "Raytheon"
      },
      {
        "part": "CD74LS168",
        "manufacturer": "RCA"
      },
      {
        "part": "CD74LS168",
        "manufacturer": "Harris"
      }
    ],
    "era": "1970s-present",
    "pinCount": 16,
    "packages": [
      "DIP-16"
    ],
    "datasheets": [
      {
        "url": "https://www.alldatasheet.com/view.jsp?Searchword=74LS168"
      },
      {
        "url": "https://www.datasheetarchive.com/74LS168-datasheet.html"
      }
    ],
    "replacements": [
      {
        "part": "74LS169",
        "kind": "functional",
        "note": "binary version"
      },
      {
        "part": "74LS192",
        "kind": "functional",
        "note": "dual-clock up/down decade with async clear"
      }
    ],
    "commonality": "N",
    "availability": "Check distributors",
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
        "source": "hand-authored TTL reference (verify against datasheet)"
      },
      "functionTable": {
        "status": "unconfirmed",
        "confidence": "high",
        "source": "hand-authored from standard TTL function tables"
      },
      "replacements": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "hand-authored replacement guidance"
      }
    },
    "pinout": [
      "U/D",
      "CLK",
      "A",
      "B",
      "C",
      "D",
      "ENP",
      "GND",
      "LOAD",
      "ENT",
      "QD",
      "QC",
      "QB",
      "QA",
      "RCO",
      "VCC"
    ],
    "specs": [
      {
        "label": "Supply voltage",
        "value": "5V"
      },
      {
        "label": "Era",
        "value": "1970s-present"
      },
      {
        "label": "Packages",
        "value": "DIP-16"
      }
    ],
    "simulatorDeviceId": "74LS168",
    "howItWorks": "Synchronous up/down decade counter with a direction input (U//D), synchronous load and dual enables - fully synchronous: there is no asynchronous clear at all. Counting up it rolls 9→0, down 0→9, with the ripple-carry (/RCO) pulsing low at the terminal count in the current direction for cascading.\n\nUp/down BCD is the natural fit for position and event counters that must both increment and decrement - elevator floors, tape counters, setpoint adjusters - with all outputs stepping on one edge.",
    "functionTable": {
      "inputHeaders": [
        "/LOAD",
        "/ENP·/ENT",
        "U//D",
        "CLK"
      ],
      "outputHeaders": [
        "Q3..Q0"
      ],
      "rows": [
        {
          "inputs": [
            "L",
            "X",
            "X",
            "↑"
          ],
          "outputs": [
            "D3..D0"
          ],
          "note": "sync load"
        },
        {
          "inputs": [
            "H",
            "L",
            "H",
            "↑"
          ],
          "outputs": [
            "count up 0-9"
          ]
        },
        {
          "inputs": [
            "H",
            "L",
            "L",
            "↑"
          ],
          "outputs": [
            "count down 9-0"
          ]
        },
        {
          "inputs": [
            "H",
            "H",
            "X",
            "X"
          ],
          "outputs": [
            "hold"
          ]
        }
      ]
    }
  },
  {
    "slug": "74ls169",
    "id": "74LS169",
    "kind": "part",
    "category": "logic",
    "subcategory": "Counter",
    "technology": "TTL (Low-power Schottky)",
    "description": "Synchronous 4-Bit Up/Down Binary Counter",
    "partNumbers": [
      {
        "part": "74LS169",
        "manufacturer": "Generic"
      },
      {
        "part": "SN74LS169",
        "manufacturer": "Texas Instruments"
      },
      {
        "part": "DM74LS169",
        "manufacturer": "Fairchild"
      },
      {
        "part": "DM74LS169",
        "manufacturer": "National Semiconductor"
      },
      {
        "part": "F74LS169",
        "manufacturer": "Fairchild"
      },
      {
        "part": "MC74LS169",
        "manufacturer": "Motorola"
      },
      {
        "part": "MC74LS169",
        "manufacturer": "ON Semiconductor"
      },
      {
        "part": "N74LS169",
        "manufacturer": "Signetics"
      },
      {
        "part": "N74LS169",
        "manufacturer": "Philips"
      },
      {
        "part": "S74LS169",
        "manufacturer": "Signetics"
      },
      {
        "part": "AM74LS169",
        "manufacturer": "AMD"
      },
      {
        "part": "TC74LS169",
        "manufacturer": "Toshiba"
      },
      {
        "part": "HD74LS169",
        "manufacturer": "Hitachi"
      },
      {
        "part": "HD74LS169",
        "manufacturer": "Renesas"
      },
      {
        "part": "UPD74LS169",
        "manufacturer": "NEC"
      },
      {
        "part": "MB74LS169",
        "manufacturer": "Fujitsu"
      },
      {
        "part": "M74LS169",
        "manufacturer": "SGS-Thomson"
      },
      {
        "part": "M74LS169",
        "manufacturer": "STMicroelectronics"
      },
      {
        "part": "RM74LS169",
        "manufacturer": "Raytheon"
      },
      {
        "part": "CD74LS169",
        "manufacturer": "RCA"
      },
      {
        "part": "CD74LS169",
        "manufacturer": "Harris"
      }
    ],
    "era": "1970s-present",
    "pinCount": 16,
    "packages": [
      "DIP-16"
    ],
    "datasheets": [
      {
        "url": "https://www.futurlec.com/74LS/74LS169.shtml"
      },
      {
        "url": "https://www.alldatasheet.com/view.jsp?Searchword=74LS169"
      },
      {
        "url": "https://www.datasheetarchive.com/74LS169-datasheet.html"
      }
    ],
    "replacements": [
      {
        "part": "74HCT169",
        "kind": "drop-in",
        "note": "CMOS, TTL-compatible inputs"
      },
      {
        "part": "74LS193",
        "kind": "functional",
        "note": "dual-clock up/down binary with async clear and preset"
      }
    ],
    "commonality": "N",
    "availability": "Check distributors",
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
        "source": "hand-authored TTL reference (verify against datasheet)"
      },
      "functionTable": {
        "status": "unconfirmed",
        "confidence": "high",
        "source": "hand-authored from standard TTL function tables"
      },
      "replacements": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "hand-authored replacement guidance"
      }
    },
    "pinout": [
      "U/D",
      "CLK",
      "A",
      "B",
      "C",
      "D",
      "ENP",
      "GND",
      "LOAD",
      "ENT",
      "QD",
      "QC",
      "QB",
      "QA",
      "RCO",
      "VCC"
    ],
    "specs": [
      {
        "label": "Supply voltage",
        "value": "5V"
      },
      {
        "label": "Era",
        "value": "1970s-present"
      },
      {
        "label": "Packages",
        "value": "DIP-16"
      }
    ],
    "simulatorDeviceId": "74LS169",
    "howItWorks": "Synchronous 4-bit up/down binary counter - single clock, direction pin (U//D), synchronous parallel load, dual active-low enables, /RCO at the terminal count (15 up, 0 down). Like the '168 it has no asynchronous controls: every transition is clock-disciplined.\n\nThe cleanest TTL up/down counter for address stepping, FIFO pointers and delta accumulators; cascade by /RCO→/ENT with all stages sharing the clock and direction.",
    "functionTable": {
      "inputHeaders": [
        "/LOAD",
        "/ENP·/ENT",
        "U//D",
        "CLK"
      ],
      "outputHeaders": [
        "Q3..Q0"
      ],
      "rows": [
        {
          "inputs": [
            "L",
            "X",
            "X",
            "↑"
          ],
          "outputs": [
            "D3..D0"
          ],
          "note": "sync load"
        },
        {
          "inputs": [
            "H",
            "L",
            "H",
            "↑"
          ],
          "outputs": [
            "count up 0-15"
          ]
        },
        {
          "inputs": [
            "H",
            "L",
            "L",
            "↑"
          ],
          "outputs": [
            "count down 15-0"
          ]
        },
        {
          "inputs": [
            "H",
            "H",
            "X",
            "X"
          ],
          "outputs": [
            "hold"
          ]
        }
      ]
    }
  },
  {
    "slug": "74ls170",
    "id": "74LS170",
    "kind": "part",
    "category": "logic",
    "subcategory": "Register",
    "technology": "TTL (Low-power Schottky)",
    "description": "4x4 Register File with Open Collector Outputs",
    "partNumbers": [
      {
        "part": "74LS170",
        "manufacturer": "Generic"
      },
      {
        "part": "SN74LS170",
        "manufacturer": "Texas Instruments"
      },
      {
        "part": "DM74LS170",
        "manufacturer": "Fairchild"
      },
      {
        "part": "DM74LS170",
        "manufacturer": "National Semiconductor"
      },
      {
        "part": "F74LS170",
        "manufacturer": "Fairchild"
      },
      {
        "part": "MC74LS170",
        "manufacturer": "Motorola"
      },
      {
        "part": "MC74LS170",
        "manufacturer": "ON Semiconductor"
      },
      {
        "part": "N74LS170",
        "manufacturer": "Signetics"
      },
      {
        "part": "N74LS170",
        "manufacturer": "Philips"
      },
      {
        "part": "S74LS170",
        "manufacturer": "Signetics"
      },
      {
        "part": "AM74LS170",
        "manufacturer": "AMD"
      },
      {
        "part": "TC74LS170",
        "manufacturer": "Toshiba"
      },
      {
        "part": "HD74LS170",
        "manufacturer": "Hitachi"
      },
      {
        "part": "HD74LS170",
        "manufacturer": "Renesas"
      },
      {
        "part": "UPD74LS170",
        "manufacturer": "NEC"
      },
      {
        "part": "MB74LS170",
        "manufacturer": "Fujitsu"
      },
      {
        "part": "M74LS170",
        "manufacturer": "SGS-Thomson"
      },
      {
        "part": "M74LS170",
        "manufacturer": "STMicroelectronics"
      },
      {
        "part": "RM74LS170",
        "manufacturer": "Raytheon"
      },
      {
        "part": "CD74LS170",
        "manufacturer": "RCA"
      },
      {
        "part": "CD74LS170",
        "manufacturer": "Harris"
      }
    ],
    "era": "1970s-present",
    "pinCount": 16,
    "packages": [
      "DIP-16"
    ],
    "datasheets": [
      {
        "url": "https://www.alldatasheet.com/view.jsp?Searchword=74LS170"
      },
      {
        "url": "https://www.datasheetarchive.com/74LS170-datasheet.html"
      }
    ],
    "replacements": [
      {
        "part": "74LS670",
        "kind": "drop-in",
        "note": "same file with 3-state outputs - usually preferred"
      },
      {
        "part": "74HCT670",
        "kind": "modern",
        "note": "CMOS 3-state version"
      }
    ],
    "commonality": "N",
    "availability": "Check distributors",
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
        "source": "hand-authored TTL reference (verify against datasheet)"
      },
      "functionTable": {
        "status": "unconfirmed",
        "confidence": "high",
        "source": "hand-authored from standard TTL function tables"
      },
      "replacements": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "hand-authored replacement guidance"
      }
    },
    "pinout": [
      "D2",
      "D3",
      "D4",
      "RA1",
      "RA0",
      "Q3",
      "Q2",
      "GND",
      "WA0",
      "WA1",
      "Q1",
      "Q4",
      "GR",
      "GW",
      "D1",
      "VCC"
    ],
    "specs": [
      {
        "label": "Supply voltage",
        "value": "5V"
      },
      {
        "label": "Era",
        "value": "1970s-present"
      },
      {
        "label": "Packages",
        "value": "DIP-16"
      }
    ],
    "simulatorDeviceId": "74LS170",
    "howItWorks": "4×4 register file with fully independent read and write ports: two write-address bits plus a write-enable store the 4-bit data input into one of four registers, while two separate read-address bits present another (or the same) register on the open-collector outputs - simultaneously.\n\nThe dual-port property is the point: one register can be written while another is read in the same cycle, which is what a CPU's register bank needs. Open-collector outputs wire-AND across packages to widen words; pull-ups required. The '670 is the same file with 3-state outputs.",
    "functionTable": {
      "inputHeaders": [
        "/GW",
        "WB WA",
        "/GR",
        "RB RA"
      ],
      "outputHeaders": [
        "Q1..Q4"
      ],
      "rows": [
        {
          "inputs": [
            "L",
            "n",
            "X",
            "X"
          ],
          "outputs": [
            "-"
          ],
          "note": "write D into register n"
        },
        {
          "inputs": [
            "X",
            "X",
            "L",
            "m"
          ],
          "outputs": [
            "register m"
          ],
          "note": "read (open-collector)"
        },
        {
          "inputs": [
            "H",
            "X",
            "H",
            "X"
          ],
          "outputs": [
            "off"
          ],
          "note": "no write, outputs released"
        }
      ]
    }
  },
  {
    "slug": "74ls173",
    "id": "74LS173",
    "kind": "part",
    "category": "logic",
    "subcategory": "Register",
    "technology": "TTL (Low-power Schottky)",
    "description": "4‑bit D‑type register with 3‑state outputs",
    "partNumbers": [
      {
        "part": "74LS173",
        "manufacturer": "Generic"
      },
      {
        "part": "SN74LS173",
        "manufacturer": "Texas Instruments"
      },
      {
        "part": "DM74LS173",
        "manufacturer": "Fairchild"
      },
      {
        "part": "DM74LS173",
        "manufacturer": "National Semiconductor"
      },
      {
        "part": "F74LS173",
        "manufacturer": "Fairchild"
      },
      {
        "part": "MC74LS173",
        "manufacturer": "Motorola"
      },
      {
        "part": "MC74LS173",
        "manufacturer": "ON Semiconductor"
      },
      {
        "part": "N74LS173",
        "manufacturer": "Signetics"
      },
      {
        "part": "N74LS173",
        "manufacturer": "Philips"
      },
      {
        "part": "S74LS173",
        "manufacturer": "Signetics"
      },
      {
        "part": "AM74LS173",
        "manufacturer": "AMD"
      },
      {
        "part": "TC74LS173",
        "manufacturer": "Toshiba"
      },
      {
        "part": "HD74LS173",
        "manufacturer": "Hitachi"
      },
      {
        "part": "HD74LS173",
        "manufacturer": "Renesas"
      },
      {
        "part": "UPD74LS173",
        "manufacturer": "NEC"
      },
      {
        "part": "MB74LS173",
        "manufacturer": "Fujitsu"
      },
      {
        "part": "M74LS173",
        "manufacturer": "SGS-Thomson"
      },
      {
        "part": "M74LS173",
        "manufacturer": "STMicroelectronics"
      },
      {
        "part": "RM74LS173",
        "manufacturer": "Raytheon"
      },
      {
        "part": "CD74LS173",
        "manufacturer": "RCA"
      },
      {
        "part": "CD74LS173",
        "manufacturer": "Harris"
      }
    ],
    "era": "1970s-present",
    "pinCount": 16,
    "packages": [
      "DIP-16"
    ],
    "datasheets": [
      {
        "url": "https://www.futurlec.com/74LS/74LS173.shtml"
      },
      {
        "url": "https://www.alldatasheet.com/view.jsp?Searchword=74LS173"
      },
      {
        "url": "https://www.datasheetarchive.com/74LS173-datasheet.html"
      }
    ],
    "replacements": [
      {
        "part": "74HCT173",
        "kind": "drop-in",
        "note": "CMOS, TTL-compatible inputs"
      },
      {
        "part": "74LS374",
        "kind": "functional",
        "note": "octal, single enables"
      }
    ],
    "similarParts": "Similar: 74LS174/175 (no tri‑state), 74LS373 (latch)",
    "commonality": "N",
    "availability": "Surplus/eBay",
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
        "source": "hand-authored TTL reference (verify against datasheet)"
      },
      "functionTable": {
        "status": "unconfirmed",
        "confidence": "high",
        "source": "hand-authored from standard TTL function tables"
      },
      "replacements": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "hand-authored replacement guidance"
      }
    },
    "pinout": [
      "M",
      "N",
      "Q1",
      "Q2",
      "Q3",
      "Q4",
      "CLK",
      "GND",
      "G1",
      "G2",
      "D1",
      "D2",
      "D3",
      "D4",
      "CLR",
      "VCC"
    ],
    "specs": [
      {
        "label": "Supply voltage",
        "value": "5V"
      },
      {
        "label": "Era",
        "value": "1970s-present"
      },
      {
        "label": "Packages",
        "value": "DIP-16"
      }
    ],
    "simulatorDeviceId": "74LS173",
    "howItWorks": "4-bit D register with 3-state outputs and gated everything: two active-low input enables must both be low for a rising edge to capture data (else the register holds), two active-low output enables must both be low to drive the bus, and an async master reset clears all four bits.\n\nEffectively a nibble-wide bus transceiver register: the double enables decode straight off address/control lines without external gates. A famous building block of hobby CPUs (it is the register of choice in many TTL-computer designs).",
    "functionTable": {
      "inputHeaders": [
        "CLR",
        "/IE1·/IE2",
        "CLK",
        "D"
      ],
      "outputHeaders": [
        "Q"
      ],
      "rows": [
        {
          "inputs": [
            "H",
            "X",
            "X",
            "X"
          ],
          "outputs": [
            "0"
          ],
          "note": "async clear (active high)"
        },
        {
          "inputs": [
            "L",
            "L",
            "↑",
            "H"
          ],
          "outputs": [
            "H"
          ],
          "note": "load"
        },
        {
          "inputs": [
            "L",
            "L",
            "↑",
            "L"
          ],
          "outputs": [
            "L"
          ],
          "note": "load"
        },
        {
          "inputs": [
            "L",
            "H",
            "↑",
            "X"
          ],
          "outputs": [
            "Qn"
          ],
          "note": "hold; /OE1·/OE2 gate the pins"
        }
      ]
    }
  },
  {
    "slug": "74ls174",
    "id": "74LS174",
    "kind": "part",
    "category": "logic",
    "subcategory": "Register",
    "technology": "TTL (Low-power Schottky)",
    "description": "Hex D‑type flip‑flop register with clear",
    "partNumbers": [
      {
        "part": "74LS174",
        "manufacturer": "Generic"
      },
      {
        "part": "SN74LS174",
        "manufacturer": "Texas Instruments"
      },
      {
        "part": "DM74LS174",
        "manufacturer": "Fairchild"
      },
      {
        "part": "DM74LS174",
        "manufacturer": "National Semiconductor"
      },
      {
        "part": "F74LS174",
        "manufacturer": "Fairchild"
      },
      {
        "part": "MC74LS174",
        "manufacturer": "Motorola"
      },
      {
        "part": "MC74LS174",
        "manufacturer": "ON Semiconductor"
      },
      {
        "part": "N74LS174",
        "manufacturer": "Signetics"
      },
      {
        "part": "N74LS174",
        "manufacturer": "Philips"
      },
      {
        "part": "S74LS174",
        "manufacturer": "Signetics"
      },
      {
        "part": "AM74LS174",
        "manufacturer": "AMD"
      },
      {
        "part": "TC74LS174",
        "manufacturer": "Toshiba"
      },
      {
        "part": "HD74LS174",
        "manufacturer": "Hitachi"
      },
      {
        "part": "HD74LS174",
        "manufacturer": "Renesas"
      },
      {
        "part": "UPD74LS174",
        "manufacturer": "NEC"
      },
      {
        "part": "MB74LS174",
        "manufacturer": "Fujitsu"
      },
      {
        "part": "M74LS174",
        "manufacturer": "SGS-Thomson"
      },
      {
        "part": "M74LS174",
        "manufacturer": "STMicroelectronics"
      },
      {
        "part": "RM74LS174",
        "manufacturer": "Raytheon"
      },
      {
        "part": "CD74LS174",
        "manufacturer": "RCA"
      },
      {
        "part": "CD74LS174",
        "manufacturer": "Harris"
      }
    ],
    "era": "1970s-present",
    "pinCount": 16,
    "packages": [
      "DIP-16"
    ],
    "datasheets": [
      {
        "url": "https://www.ti.com/lit/ds/symlink/sn74ls174.pdf"
      },
      {
        "url": "https://www.futurlec.com/74LS/74LS174.shtml"
      },
      {
        "url": "https://www.alldatasheet.com/view.jsp?Searchword=74LS174"
      },
      {
        "url": "https://www.datasheetarchive.com/74LS174-datasheet.html"
      }
    ],
    "replacements": [
      {
        "part": "74HCT174",
        "kind": "drop-in",
        "note": "CMOS, TTL-compatible inputs"
      },
      {
        "part": "74LS273",
        "kind": "functional",
        "note": "octal version"
      },
      {
        "part": "74LS378",
        "kind": "functional",
        "note": "hex with enable instead of clear"
      }
    ],
    "similarParts": "Similar: 74LS175 (quad), 74LS273 (octal)",
    "commonality": "M",
    "availability": "Digi‑Key/Mouser",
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
        "source": "hand-authored TTL reference (verify against datasheet)"
      },
      "functionTable": {
        "status": "unconfirmed",
        "confidence": "high",
        "source": "hand-authored from standard TTL function tables"
      },
      "replacements": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "hand-authored replacement guidance"
      }
    },
    "pinout": [
      "CLR",
      "Q1",
      "D1",
      "D2",
      "Q2",
      "D3",
      "Q3",
      "GND",
      "CLK",
      "Q4",
      "D4",
      "Q5",
      "D5",
      "D6",
      "Q6",
      "VCC"
    ],
    "specs": [
      {
        "label": "Supply voltage",
        "value": "5V"
      },
      {
        "label": "Era",
        "value": "1970s-present"
      },
      {
        "label": "Packages",
        "value": "DIP-16"
      }
    ],
    "simulatorDeviceId": "74LS174",
    "howItWorks": "Six D flip-flops with a common rising-edge clock and a common active-low clear; only the true outputs are pinned (the quad '175 spends its pins on /Q instead).\n\nThe standard six-bit synchronous register: state machines, pipeline stages, control latches. Clear gives a hardware-zero for reset.",
    "functionTable": {
      "inputHeaders": [
        "/CLR",
        "CLK",
        "D"
      ],
      "outputHeaders": [
        "Q"
      ],
      "rows": [
        {
          "inputs": [
            "L",
            "X",
            "X"
          ],
          "outputs": [
            "L"
          ],
          "note": "async clear, all six"
        },
        {
          "inputs": [
            "H",
            "↑",
            "H"
          ],
          "outputs": [
            "H"
          ]
        },
        {
          "inputs": [
            "H",
            "↑",
            "L"
          ],
          "outputs": [
            "L"
          ]
        }
      ]
    }
  },
  {
    "slug": "74ls175",
    "id": "74LS175",
    "kind": "part",
    "category": "logic",
    "subcategory": "Register",
    "technology": "TTL (Low-power Schottky)",
    "description": "Quad D‑type flip‑flop register with clear",
    "partNumbers": [
      {
        "part": "74LS175",
        "manufacturer": "Generic"
      },
      {
        "part": "SN74LS175",
        "manufacturer": "Texas Instruments"
      },
      {
        "part": "DM74LS175",
        "manufacturer": "Fairchild"
      },
      {
        "part": "DM74LS175",
        "manufacturer": "National Semiconductor"
      },
      {
        "part": "F74LS175",
        "manufacturer": "Fairchild"
      },
      {
        "part": "MC74LS175",
        "manufacturer": "Motorola"
      },
      {
        "part": "MC74LS175",
        "manufacturer": "ON Semiconductor"
      },
      {
        "part": "N74LS175",
        "manufacturer": "Signetics"
      },
      {
        "part": "N74LS175",
        "manufacturer": "Philips"
      },
      {
        "part": "S74LS175",
        "manufacturer": "Signetics"
      },
      {
        "part": "AM74LS175",
        "manufacturer": "AMD"
      },
      {
        "part": "TC74LS175",
        "manufacturer": "Toshiba"
      },
      {
        "part": "HD74LS175",
        "manufacturer": "Hitachi"
      },
      {
        "part": "HD74LS175",
        "manufacturer": "Renesas"
      },
      {
        "part": "UPD74LS175",
        "manufacturer": "NEC"
      },
      {
        "part": "MB74LS175",
        "manufacturer": "Fujitsu"
      },
      {
        "part": "M74LS175",
        "manufacturer": "SGS-Thomson"
      },
      {
        "part": "M74LS175",
        "manufacturer": "STMicroelectronics"
      },
      {
        "part": "RM74LS175",
        "manufacturer": "Raytheon"
      },
      {
        "part": "CD74LS175",
        "manufacturer": "RCA"
      },
      {
        "part": "CD74LS175",
        "manufacturer": "Harris"
      }
    ],
    "era": "1970s-present",
    "pinCount": 16,
    "packages": [
      "DIP-16"
    ],
    "datasheets": [
      {
        "url": "https://www.ti.com/lit/ds/symlink/sn74ls175.pdf"
      },
      {
        "url": "https://www.futurlec.com/74LS/74LS175.shtml"
      },
      {
        "url": "https://www.alldatasheet.com/view.jsp?Searchword=74LS175"
      },
      {
        "url": "https://www.datasheetarchive.com/74LS175-datasheet.html"
      }
    ],
    "replacements": [
      {
        "part": "74HCT175",
        "kind": "drop-in",
        "note": "CMOS, TTL-compatible inputs"
      },
      {
        "part": "74LS273",
        "kind": "functional",
        "note": "eight flops with clear, Q only"
      },
      {
        "part": "74LS374",
        "kind": "functional",
        "note": "eight flops with 3-state outputs, no clear"
      }
    ],
    "similarParts": "Similar: 74LS74 (dual), 74LS174 (hex)",
    "commonality": "M",
    "availability": "Digi‑Key/Mouser",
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
        "source": "hand-authored TTL reference (verify against datasheet)"
      },
      "functionTable": {
        "status": "unconfirmed",
        "confidence": "high",
        "source": "hand-authored from standard TTL function tables"
      },
      "replacements": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "hand-authored replacement guidance"
      }
    },
    "pinout": [
      "CLR",
      "Q1",
      "Q1'",
      "D1",
      "D2",
      "Q2'",
      "Q2",
      "GND",
      "CLK",
      "Q3",
      "Q3'",
      "D3",
      "D4",
      "Q4'",
      "Q4",
      "VCC"
    ],
    "specs": [
      {
        "label": "Supply voltage",
        "value": "5V"
      },
      {
        "label": "Era",
        "value": "1970s-present"
      },
      {
        "label": "Packages",
        "value": "DIP-16"
      }
    ],
    "simulatorDeviceId": "74LS175",
    "howItWorks": "Four D-type flip-flops with a common positive-edge clock and a common active-low clear; each flop brings out both Q and /Q. One rising edge captures all four D inputs simultaneously.\n\nThe '175 is the classic small synchronous register: pipeline stages, state-machine state storage (both polarities available saves inverters in next-state logic), and synchronising a nibble of async signals. Clear zeroes the whole register asynchronously.",
    "functionTable": {
      "inputHeaders": [
        "/CLR",
        "CLK",
        "D"
      ],
      "outputHeaders": [
        "Q",
        "/Q"
      ],
      "rows": [
        {
          "inputs": [
            "L",
            "X",
            "X"
          ],
          "outputs": [
            "L",
            "H"
          ],
          "note": "async clear, all four"
        },
        {
          "inputs": [
            "H",
            "↑",
            "H"
          ],
          "outputs": [
            "H",
            "L"
          ]
        },
        {
          "inputs": [
            "H",
            "↑",
            "L"
          ],
          "outputs": [
            "L",
            "H"
          ]
        },
        {
          "inputs": [
            "H",
            "L",
            "X"
          ],
          "outputs": [
            "Qn",
            "/Qn"
          ],
          "note": "hold"
        }
      ]
    }
  },
  {
    "slug": "74ls178",
    "id": "74LS178",
    "kind": "part",
    "category": "logic",
    "subcategory": "Shift register",
    "technology": "TTL (Low-power Schottky)",
    "description": "4-Bit Parallel-Access Shift Register",
    "partNumbers": [
      {
        "part": "74LS178",
        "manufacturer": "Generic"
      },
      {
        "part": "SN74LS178",
        "manufacturer": "Texas Instruments"
      },
      {
        "part": "DM74LS178",
        "manufacturer": "Fairchild"
      },
      {
        "part": "DM74LS178",
        "manufacturer": "National Semiconductor"
      },
      {
        "part": "F74LS178",
        "manufacturer": "Fairchild"
      },
      {
        "part": "MC74LS178",
        "manufacturer": "Motorola"
      },
      {
        "part": "MC74LS178",
        "manufacturer": "ON Semiconductor"
      },
      {
        "part": "N74LS178",
        "manufacturer": "Signetics"
      },
      {
        "part": "N74LS178",
        "manufacturer": "Philips"
      },
      {
        "part": "S74LS178",
        "manufacturer": "Signetics"
      },
      {
        "part": "AM74LS178",
        "manufacturer": "AMD"
      },
      {
        "part": "TC74LS178",
        "manufacturer": "Toshiba"
      },
      {
        "part": "HD74LS178",
        "manufacturer": "Hitachi"
      },
      {
        "part": "HD74LS178",
        "manufacturer": "Renesas"
      },
      {
        "part": "UPD74LS178",
        "manufacturer": "NEC"
      },
      {
        "part": "MB74LS178",
        "manufacturer": "Fujitsu"
      },
      {
        "part": "M74LS178",
        "manufacturer": "SGS-Thomson"
      },
      {
        "part": "M74LS178",
        "manufacturer": "STMicroelectronics"
      },
      {
        "part": "RM74LS178",
        "manufacturer": "Raytheon"
      },
      {
        "part": "CD74LS178",
        "manufacturer": "RCA"
      },
      {
        "part": "CD74LS178",
        "manufacturer": "Harris"
      }
    ],
    "era": "1970s-present",
    "pinCount": 14,
    "packages": [
      "DIP-14"
    ],
    "datasheets": [
      {
        "url": "https://www.alldatasheet.com/view.jsp?Searchword=74LS178"
      },
      {
        "url": "https://www.datasheetarchive.com/74LS178-datasheet.html"
      }
    ],
    "replacements": [
      {
        "part": "74LS195",
        "kind": "functional",
        "note": "the common parallel-access shifter"
      },
      {
        "part": "74LS194",
        "kind": "functional",
        "note": "adds left-shift"
      }
    ],
    "commonality": "N",
    "availability": "Check distributors",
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
        "source": "hand-authored TTL reference (verify against datasheet)"
      },
      "replacements": {
        "status": "unconfirmed",
        "confidence": "low",
        "source": "hand-authored replacement guidance"
      }
    },
    "pinout": [
      "D1",
      "D2",
      "D3",
      "Q3",
      "Q2",
      "Q1",
      "GND",
      "SE",
      "CLK",
      "Q0",
      "DS",
      "PE",
      "D0",
      "VCC"
    ],
    "specs": [
      {
        "label": "Supply voltage",
        "value": "5V"
      },
      {
        "label": "Era",
        "value": "1970s-present"
      },
      {
        "label": "Packages",
        "value": "DIP-14"
      }
    ],
    "simulatorDeviceId": "74LS178",
    "howItWorks": "4-bit parallel-access shift register with shift and load both under synchronous control: a shift-enable and a load-enable steer each rising clock into shift-right, parallel-load or hold.\n\nAn early universal-register design; the '194/'195 generation replaced it in most sockets."
  },
  {
    "slug": "74ls179",
    "id": "74LS179",
    "kind": "part",
    "category": "logic",
    "subcategory": "Shift register",
    "technology": "TTL (Low-power Schottky)",
    "description": "4-Bit Parallel-Access Shift Register",
    "partNumbers": [
      {
        "part": "74LS179",
        "manufacturer": "Generic"
      },
      {
        "part": "SN74LS179",
        "manufacturer": "Texas Instruments"
      },
      {
        "part": "DM74LS179",
        "manufacturer": "Fairchild"
      },
      {
        "part": "DM74LS179",
        "manufacturer": "National Semiconductor"
      },
      {
        "part": "F74LS179",
        "manufacturer": "Fairchild"
      },
      {
        "part": "MC74LS179",
        "manufacturer": "Motorola"
      },
      {
        "part": "MC74LS179",
        "manufacturer": "ON Semiconductor"
      },
      {
        "part": "N74LS179",
        "manufacturer": "Signetics"
      },
      {
        "part": "N74LS179",
        "manufacturer": "Philips"
      },
      {
        "part": "S74LS179",
        "manufacturer": "Signetics"
      },
      {
        "part": "AM74LS179",
        "manufacturer": "AMD"
      },
      {
        "part": "TC74LS179",
        "manufacturer": "Toshiba"
      },
      {
        "part": "HD74LS179",
        "manufacturer": "Hitachi"
      },
      {
        "part": "HD74LS179",
        "manufacturer": "Renesas"
      },
      {
        "part": "UPD74LS179",
        "manufacturer": "NEC"
      },
      {
        "part": "MB74LS179",
        "manufacturer": "Fujitsu"
      },
      {
        "part": "M74LS179",
        "manufacturer": "SGS-Thomson"
      },
      {
        "part": "M74LS179",
        "manufacturer": "STMicroelectronics"
      },
      {
        "part": "RM74LS179",
        "manufacturer": "Raytheon"
      },
      {
        "part": "CD74LS179",
        "manufacturer": "RCA"
      },
      {
        "part": "CD74LS179",
        "manufacturer": "Harris"
      }
    ],
    "era": "1970s-present",
    "pinCount": 14,
    "packages": [
      "DIP-14"
    ],
    "datasheets": [
      {
        "url": "https://www.alldatasheet.com/view.jsp?Searchword=74LS179"
      },
      {
        "url": "https://www.datasheetarchive.com/74LS179-datasheet.html"
      }
    ],
    "replacements": [
      {
        "part": "74LS195",
        "kind": "functional",
        "note": "parallel-access shifter with clear"
      },
      {
        "part": "74LS194",
        "kind": "functional",
        "note": "universal register"
      }
    ],
    "commonality": "N",
    "availability": "Check distributors",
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
        "source": "hand-authored TTL reference (verify against datasheet)"
      },
      "replacements": {
        "status": "unconfirmed",
        "confidence": "low",
        "source": "hand-authored replacement guidance"
      }
    },
    "pinout": [
      "D1",
      "D2",
      "D3",
      "Q3",
      "Q3N",
      "CLK",
      "GND",
      "SE",
      "Q0N",
      "Q0",
      "DS",
      "PE",
      "D0",
      "VCC"
    ],
    "specs": [
      {
        "label": "Supply voltage",
        "value": "5V"
      },
      {
        "label": "Era",
        "value": "1970s-present"
      },
      {
        "label": "Packages",
        "value": "DIP-14"
      }
    ],
    "simulatorDeviceId": "74LS179",
    "howItWorks": "The '178 with an added asynchronous clear (and /Q on the last stage): synchronous shift/load/hold steering plus a hardware zero.\n\nEqually rare; treat as the clearable variant of the same early design."
  },
  {
    "slug": "74ls180",
    "id": "74LS180",
    "kind": "part",
    "category": "logic",
    "subcategory": "Parity",
    "technology": "TTL (Low-power Schottky)",
    "description": "9-Bit Odd/Even Parity Generator/Checker",
    "partNumbers": [
      {
        "part": "74LS180",
        "manufacturer": "Generic"
      },
      {
        "part": "SN74LS180",
        "manufacturer": "Texas Instruments"
      },
      {
        "part": "DM74LS180",
        "manufacturer": "Fairchild"
      },
      {
        "part": "DM74LS180",
        "manufacturer": "National Semiconductor"
      },
      {
        "part": "F74LS180",
        "manufacturer": "Fairchild"
      },
      {
        "part": "MC74LS180",
        "manufacturer": "Motorola"
      },
      {
        "part": "MC74LS180",
        "manufacturer": "ON Semiconductor"
      },
      {
        "part": "N74LS180",
        "manufacturer": "Signetics"
      },
      {
        "part": "N74LS180",
        "manufacturer": "Philips"
      },
      {
        "part": "S74LS180",
        "manufacturer": "Signetics"
      },
      {
        "part": "AM74LS180",
        "manufacturer": "AMD"
      },
      {
        "part": "TC74LS180",
        "manufacturer": "Toshiba"
      },
      {
        "part": "HD74LS180",
        "manufacturer": "Hitachi"
      },
      {
        "part": "HD74LS180",
        "manufacturer": "Renesas"
      },
      {
        "part": "UPD74LS180",
        "manufacturer": "NEC"
      },
      {
        "part": "MB74LS180",
        "manufacturer": "Fujitsu"
      },
      {
        "part": "M74LS180",
        "manufacturer": "SGS-Thomson"
      },
      {
        "part": "M74LS180",
        "manufacturer": "STMicroelectronics"
      },
      {
        "part": "RM74LS180",
        "manufacturer": "Raytheon"
      },
      {
        "part": "CD74LS180",
        "manufacturer": "RCA"
      },
      {
        "part": "CD74LS180",
        "manufacturer": "Harris"
      }
    ],
    "era": "1970s-present",
    "pinCount": 14,
    "packages": [
      "DIP-14"
    ],
    "datasheets": [
      {
        "url": "https://www.alldatasheet.com/view.jsp?Searchword=74LS180"
      },
      {
        "url": "https://www.datasheetarchive.com/74LS180-datasheet.html"
      }
    ],
    "replacements": [
      {
        "part": "74LS280",
        "kind": "drop-in",
        "note": "the standard 9-bit parity part; check pinout - not identical"
      }
    ],
    "commonality": "N",
    "availability": "Check distributors",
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
        "source": "hand-authored TTL reference (verify against datasheet)"
      },
      "replacements": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "hand-authored replacement guidance"
      }
    },
    "pinout": [
      "G",
      "H",
      "EVEN",
      "ODD",
      "SOUT",
      "EOUT",
      "GND",
      "F",
      "E",
      "D",
      "C",
      "B",
      "A",
      "VCC"
    ],
    "specs": [
      {
        "label": "Supply voltage",
        "value": "5V"
      },
      {
        "label": "Era",
        "value": "1970s-present"
      },
      {
        "label": "Packages",
        "value": "DIP-14"
      }
    ],
    "simulatorDeviceId": "74LS180",
    "howItWorks": "9-bit (8 data + 1 expansion) parity generator/checker with control inputs that select odd or even sense: the even/odd outputs report the parity of the eight inputs combined with the cascade inputs.\n\nMemory-parity and serial-link duty: generate the ninth bit on write, check and flag on read. Superseded by the faster, simpler '280 in most sockets."
  },
  {
    "slug": "74ls181",
    "id": "74LS181",
    "kind": "part",
    "category": "logic",
    "subcategory": "ALU",
    "technology": "TTL (Low-power Schottky)",
    "description": "4‑bit arithmetic logic unit",
    "partNumbers": [
      {
        "part": "74LS181",
        "manufacturer": "Generic"
      },
      {
        "part": "SN74LS181",
        "manufacturer": "Texas Instruments"
      },
      {
        "part": "DM74LS181",
        "manufacturer": "Fairchild"
      },
      {
        "part": "DM74LS181",
        "manufacturer": "National Semiconductor"
      },
      {
        "part": "F74LS181",
        "manufacturer": "Fairchild"
      },
      {
        "part": "MC74LS181",
        "manufacturer": "Motorola"
      },
      {
        "part": "MC74LS181",
        "manufacturer": "ON Semiconductor"
      },
      {
        "part": "N74LS181",
        "manufacturer": "Signetics"
      },
      {
        "part": "N74LS181",
        "manufacturer": "Philips"
      },
      {
        "part": "S74LS181",
        "manufacturer": "Signetics"
      },
      {
        "part": "AM74LS181",
        "manufacturer": "AMD"
      },
      {
        "part": "TC74LS181",
        "manufacturer": "Toshiba"
      },
      {
        "part": "HD74LS181",
        "manufacturer": "Hitachi"
      },
      {
        "part": "HD74LS181",
        "manufacturer": "Renesas"
      },
      {
        "part": "UPD74LS181",
        "manufacturer": "NEC"
      },
      {
        "part": "MB74LS181",
        "manufacturer": "Fujitsu"
      },
      {
        "part": "M74LS181",
        "manufacturer": "SGS-Thomson"
      },
      {
        "part": "M74LS181",
        "manufacturer": "STMicroelectronics"
      },
      {
        "part": "RM74LS181",
        "manufacturer": "Raytheon"
      },
      {
        "part": "CD74LS181",
        "manufacturer": "RCA"
      },
      {
        "part": "CD74LS181",
        "manufacturer": "Harris"
      }
    ],
    "era": "1970s-present",
    "pinCount": 24,
    "packages": [
      "DIP-24"
    ],
    "datasheets": [
      {
        "url": "https://www.ti.com/lit/ds/symlink/sn74ls181.pdf"
      },
      {
        "url": "https://www.futurlec.com/74LS/74LS181.shtml"
      },
      {
        "url": "https://www.alldatasheet.com/view.jsp?Searchword=74LS181"
      },
      {
        "url": "https://www.datasheetarchive.com/74LS181-datasheet.html"
      }
    ],
    "replacements": [
      {
        "part": "74LS381",
        "kind": "functional",
        "note": "cleaner 8-function ALU with G/P look-ahead"
      },
      {
        "part": "74HCT181",
        "kind": "modern",
        "note": "CMOS version where found"
      }
    ],
    "similarParts": "Similar: 74LS381/182 companion lookahead, 74LS283 adder for simpler needs",
    "commonality": "N",
    "availability": "Mostly surplus/eBay; some specialty distributors",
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
        "source": "hand-authored TTL reference (verify against datasheet)"
      },
      "functionTable": {
        "status": "unconfirmed",
        "confidence": "high",
        "source": "hand-authored from standard TTL function tables"
      },
      "replacements": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "hand-authored replacement guidance"
      }
    },
    "pinout": [
      "B0",
      "A0",
      "S3",
      "S2",
      "S1",
      "S0",
      "Cn",
      "M",
      "F0",
      "F1",
      "F2",
      "GND",
      "F3",
      "Cn+4",
      "G",
      "P",
      "A=B",
      "B3",
      "A3",
      "B2",
      "A2",
      "B1",
      "A1",
      "VCC"
    ],
    "specs": [
      {
        "label": "Supply voltage",
        "value": "5V"
      },
      {
        "label": "Era",
        "value": "1970s-present"
      },
      {
        "label": "Packages",
        "value": "DIP-24"
      }
    ],
    "simulatorDeviceId": "74LS181",
    "howItWorks": "The famous 4-bit ALU: sixteen logic functions or sixteen arithmetic operations on A and B, selected by S3-S0 and the mode input M (M=H logic, M=L arithmetic with carry). Outputs include F3-F0, carry-out, A=B (open-collector, wire-ANDable across slices), and carry-propagate/generate for look-ahead.\n\nFour '181s plus a '182 look-ahead unit made a 16-bit CPU datapath - the arithmetic heart of countless minicomputers (PDP-11s among them). The useful ops hide in the table: A minus B, A plus B, XOR, AND, OR, shift-left via A plus A. Active-high and active-low data conventions both appear in datasheets - stick to one.",
    "functionTable": {
      "inputHeaders": [
        "M",
        "S3..S0"
      ],
      "outputHeaders": [
        "F"
      ],
      "rows": [
        {
          "inputs": [
            "H",
            "0110"
          ],
          "outputs": [
            "A XOR B"
          ],
          "note": "logic mode examples"
        },
        {
          "inputs": [
            "H",
            "1011"
          ],
          "outputs": [
            "A AND B"
          ]
        },
        {
          "inputs": [
            "H",
            "1110"
          ],
          "outputs": [
            "A OR B"
          ]
        },
        {
          "inputs": [
            "L",
            "1001"
          ],
          "outputs": [
            "A plus B (+Cin)"
          ],
          "note": "arithmetic mode"
        },
        {
          "inputs": [
            "L",
            "0110"
          ],
          "outputs": [
            "A minus B minus 1 (+Cin)"
          ]
        },
        {
          "inputs": [
            "L",
            "1100"
          ],
          "outputs": [
            "A plus A"
          ],
          "note": "left shift"
        }
      ],
      "note": "Active-high data convention; 32 operations in total"
    }
  },
  {
    "slug": "74ls182",
    "id": "74LS182",
    "kind": "part",
    "category": "logic",
    "subcategory": "Carry lookahead",
    "technology": "TTL (Low-power Schottky)",
    "description": "Carry look‑ahead generator for fast adders/ALU",
    "partNumbers": [
      {
        "part": "74LS182",
        "manufacturer": "Generic"
      },
      {
        "part": "SN74LS182",
        "manufacturer": "Texas Instruments"
      },
      {
        "part": "DM74LS182",
        "manufacturer": "Fairchild"
      },
      {
        "part": "DM74LS182",
        "manufacturer": "National Semiconductor"
      },
      {
        "part": "F74LS182",
        "manufacturer": "Fairchild"
      },
      {
        "part": "MC74LS182",
        "manufacturer": "Motorola"
      },
      {
        "part": "MC74LS182",
        "manufacturer": "ON Semiconductor"
      },
      {
        "part": "N74LS182",
        "manufacturer": "Signetics"
      },
      {
        "part": "N74LS182",
        "manufacturer": "Philips"
      },
      {
        "part": "S74LS182",
        "manufacturer": "Signetics"
      },
      {
        "part": "AM74LS182",
        "manufacturer": "AMD"
      },
      {
        "part": "TC74LS182",
        "manufacturer": "Toshiba"
      },
      {
        "part": "HD74LS182",
        "manufacturer": "Hitachi"
      },
      {
        "part": "HD74LS182",
        "manufacturer": "Renesas"
      },
      {
        "part": "UPD74LS182",
        "manufacturer": "NEC"
      },
      {
        "part": "MB74LS182",
        "manufacturer": "Fujitsu"
      },
      {
        "part": "M74LS182",
        "manufacturer": "SGS-Thomson"
      },
      {
        "part": "M74LS182",
        "manufacturer": "STMicroelectronics"
      },
      {
        "part": "RM74LS182",
        "manufacturer": "Raytheon"
      },
      {
        "part": "CD74LS182",
        "manufacturer": "RCA"
      },
      {
        "part": "CD74LS182",
        "manufacturer": "Harris"
      }
    ],
    "era": "1970s-present",
    "pinCount": 16,
    "packages": [
      "DIP-16"
    ],
    "datasheets": [
      {
        "url": "https://www.alldatasheet.com/view.jsp?Searchword=74LS182"
      },
      {
        "url": "https://www.datasheetarchive.com/74LS182-datasheet.html"
      }
    ],
    "replacements": [
      {
        "part": "74LS283",
        "kind": "functional",
        "note": "for plain adders, internal look-ahead may suffice"
      }
    ],
    "similarParts": "Similar: pairs with 74LS181/283; improves speed vs ripple carry",
    "commonality": "N",
    "availability": "Surplus/eBay",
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
        "source": "hand-authored TTL reference (verify against datasheet)"
      },
      "replacements": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "hand-authored replacement guidance"
      }
    },
    "pinout": [
      "G1",
      "P1",
      "G0",
      "P0",
      "G3",
      "P3",
      "G2",
      "GND",
      "CN",
      "P2",
      "CY+X",
      "CY+Y",
      "CY+Z",
      "G",
      "P",
      "VCC"
    ],
    "specs": [
      {
        "label": "Supply voltage",
        "value": "5V"
      },
      {
        "label": "Era",
        "value": "1970s-present"
      },
      {
        "label": "Packages",
        "value": "DIP-16"
      }
    ],
    "simulatorDeviceId": "74LS182",
    "howItWorks": "Carry look-ahead generator: takes the propagate and generate outputs of up to four '181 (or '381) ALU slices and computes their carries in parallel, cutting a 16-bit add's carry chain from four ripple delays to one look-ahead delay. Produces group P and G for a second look-ahead level (64-bit datapaths).\n\nPure combinational carry algebra: Ci+1 = Gi + Pi·Ci expanded across four slices."
  },
  {
    "slug": "74ls183",
    "id": "74LS183",
    "kind": "part",
    "category": "logic",
    "subcategory": "Adder",
    "technology": "TTL (Low-power Schottky)",
    "description": "Dual Carry-Save Full Adder",
    "partNumbers": [
      {
        "part": "74LS183",
        "manufacturer": "Generic"
      },
      {
        "part": "SN74LS183",
        "manufacturer": "Texas Instruments"
      },
      {
        "part": "DM74LS183",
        "manufacturer": "Fairchild"
      },
      {
        "part": "DM74LS183",
        "manufacturer": "National Semiconductor"
      },
      {
        "part": "F74LS183",
        "manufacturer": "Fairchild"
      },
      {
        "part": "MC74LS183",
        "manufacturer": "Motorola"
      },
      {
        "part": "MC74LS183",
        "manufacturer": "ON Semiconductor"
      },
      {
        "part": "N74LS183",
        "manufacturer": "Signetics"
      },
      {
        "part": "N74LS183",
        "manufacturer": "Philips"
      },
      {
        "part": "S74LS183",
        "manufacturer": "Signetics"
      },
      {
        "part": "AM74LS183",
        "manufacturer": "AMD"
      },
      {
        "part": "TC74LS183",
        "manufacturer": "Toshiba"
      },
      {
        "part": "HD74LS183",
        "manufacturer": "Hitachi"
      },
      {
        "part": "HD74LS183",
        "manufacturer": "Renesas"
      },
      {
        "part": "UPD74LS183",
        "manufacturer": "NEC"
      },
      {
        "part": "MB74LS183",
        "manufacturer": "Fujitsu"
      },
      {
        "part": "M74LS183",
        "manufacturer": "SGS-Thomson"
      },
      {
        "part": "M74LS183",
        "manufacturer": "STMicroelectronics"
      },
      {
        "part": "RM74LS183",
        "manufacturer": "Raytheon"
      },
      {
        "part": "CD74LS183",
        "manufacturer": "RCA"
      },
      {
        "part": "CD74LS183",
        "manufacturer": "Harris"
      }
    ],
    "era": "1970s-present",
    "pinCount": 14,
    "packages": [
      "DIP-14"
    ],
    "datasheets": [
      {
        "url": "https://www.alldatasheet.com/view.jsp?Searchword=74LS183"
      },
      {
        "url": "https://www.datasheetarchive.com/74LS183-datasheet.html"
      }
    ],
    "replacements": [
      {
        "part": "74LS283",
        "kind": "functional",
        "note": "when normal rippled addition is wanted"
      }
    ],
    "commonality": "N",
    "availability": "Check distributors",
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
        "source": "hand-authored TTL reference (verify against datasheet)"
      },
      "replacements": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "hand-authored replacement guidance"
      }
    },
    "pinout": [
      "1X",
      "1P",
      "1CN",
      "1Y",
      "1S",
      "1C",
      "GND",
      "2C",
      "2S",
      "2Y",
      "2CN",
      "2P",
      "2X",
      "VCC"
    ],
    "specs": [
      {
        "label": "Supply voltage",
        "value": "5V"
      },
      {
        "label": "Era",
        "value": "1970s-present"
      },
      {
        "label": "Packages",
        "value": "DIP-14"
      }
    ],
    "simulatorDeviceId": "74LS183",
    "howItWorks": "Two independent full adders (carry-save style): each adds three one-bit inputs (A, B, Cin) into sum and carry outputs, with no ripple between the two halves.\n\nThe building block of carry-save multiplier arrays and Wallace trees, where carries deliberately do not propagate within a stage."
  },
  {
    "slug": "74ls189",
    "id": "74LS189",
    "kind": "part",
    "category": "logic",
    "subcategory": "Memory",
    "technology": "TTL (Low-power Schottky)",
    "description": "64-Bit RAM (16x4, Open Collector)",
    "partNumbers": [
      {
        "part": "74LS189",
        "manufacturer": "Generic"
      },
      {
        "part": "SN74LS189",
        "manufacturer": "Texas Instruments"
      },
      {
        "part": "DM74LS189",
        "manufacturer": "Fairchild"
      },
      {
        "part": "DM74LS189",
        "manufacturer": "National Semiconductor"
      },
      {
        "part": "F74LS189",
        "manufacturer": "Fairchild"
      },
      {
        "part": "MC74LS189",
        "manufacturer": "Motorola"
      },
      {
        "part": "MC74LS189",
        "manufacturer": "ON Semiconductor"
      },
      {
        "part": "N74LS189",
        "manufacturer": "Signetics"
      },
      {
        "part": "N74LS189",
        "manufacturer": "Philips"
      },
      {
        "part": "S74LS189",
        "manufacturer": "Signetics"
      },
      {
        "part": "AM74LS189",
        "manufacturer": "AMD"
      },
      {
        "part": "TC74LS189",
        "manufacturer": "Toshiba"
      },
      {
        "part": "HD74LS189",
        "manufacturer": "Hitachi"
      },
      {
        "part": "HD74LS189",
        "manufacturer": "Renesas"
      },
      {
        "part": "UPD74LS189",
        "manufacturer": "NEC"
      },
      {
        "part": "MB74LS189",
        "manufacturer": "Fujitsu"
      },
      {
        "part": "M74LS189",
        "manufacturer": "SGS-Thomson"
      },
      {
        "part": "M74LS189",
        "manufacturer": "STMicroelectronics"
      },
      {
        "part": "RM74LS189",
        "manufacturer": "Raytheon"
      },
      {
        "part": "CD74LS189",
        "manufacturer": "RCA"
      },
      {
        "part": "CD74LS189",
        "manufacturer": "Harris"
      }
    ],
    "era": "1970s-present",
    "pinCount": 16,
    "packages": [
      "DIP-16"
    ],
    "datasheets": [
      {
        "url": "https://www.alldatasheet.com/view.jsp?Searchword=74LS189"
      },
      {
        "url": "https://www.datasheetarchive.com/74LS189-datasheet.html"
      }
    ],
    "replacements": [
      {
        "part": "74LS219",
        "kind": "functional",
        "note": "3-state sibling (also inverted data)"
      },
      {
        "part": "74LS670",
        "kind": "functional",
        "note": "for 4×4 register-file jobs"
      },
      {
        "part": "6116",
        "kind": "modern",
        "note": "any small SRAM dwarfs it; add glue"
      }
    ],
    "commonality": "N",
    "availability": "Check distributors",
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
        "source": "hand-authored TTL reference (verify against datasheet)"
      },
      "functionTable": {
        "status": "unconfirmed",
        "confidence": "high",
        "source": "hand-authored from standard TTL function tables"
      },
      "replacements": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "hand-authored replacement guidance"
      }
    },
    "pinout": [
      "A0",
      "CS",
      "WE",
      "D1",
      "O1",
      "D2",
      "O2",
      "GND",
      "A1",
      "A2",
      "O3",
      "D3",
      "O4",
      "D4",
      "A3",
      "VCC"
    ],
    "specs": [
      {
        "label": "Supply voltage",
        "value": "5V"
      },
      {
        "label": "Era",
        "value": "1970s-present"
      },
      {
        "label": "Packages",
        "value": "DIP-16"
      }
    ],
    "simulatorDeviceId": "74LS189",
    "howItWorks": "16×4 static RAM (64 bits) with INVERTED open-collector outputs: four address bits select a word; /CS with /WE low writes the data inputs; reads present the COMPLEMENT of the stored word on the outputs.\n\nThe output inversion is the '189's trap - plan an inverting stage or store complemented data. Access is a few tens of nanoseconds, making it scratchpad-register territory (CPU register banks, tiny stacks) rather than main memory. Wire-AND expansion via the open collectors.",
    "functionTable": {
      "inputHeaders": [
        "/CS",
        "/WE"
      ],
      "outputHeaders": [
        "O1..O4"
      ],
      "rows": [
        {
          "inputs": [
            "L",
            "L"
          ],
          "outputs": [
            "off"
          ],
          "note": "write D into addressed word"
        },
        {
          "inputs": [
            "L",
            "H"
          ],
          "outputs": [
            "/data"
          ],
          "note": "read - INVERTED"
        },
        {
          "inputs": [
            "H",
            "X"
          ],
          "outputs": [
            "off"
          ],
          "note": "deselected"
        }
      ]
    }
  },
  {
    "slug": "74ls190",
    "id": "74LS190",
    "kind": "part",
    "category": "logic",
    "subcategory": "Counter",
    "technology": "TTL (Low-power Schottky)",
    "description": "Synchronous BCD up/down counter",
    "partNumbers": [
      {
        "part": "74LS190",
        "manufacturer": "Generic"
      },
      {
        "part": "SN74LS190",
        "manufacturer": "Texas Instruments"
      },
      {
        "part": "DM74LS190",
        "manufacturer": "Fairchild"
      },
      {
        "part": "DM74LS190",
        "manufacturer": "National Semiconductor"
      },
      {
        "part": "F74LS190",
        "manufacturer": "Fairchild"
      },
      {
        "part": "MC74LS190",
        "manufacturer": "Motorola"
      },
      {
        "part": "MC74LS190",
        "manufacturer": "ON Semiconductor"
      },
      {
        "part": "N74LS190",
        "manufacturer": "Signetics"
      },
      {
        "part": "N74LS190",
        "manufacturer": "Philips"
      },
      {
        "part": "S74LS190",
        "manufacturer": "Signetics"
      },
      {
        "part": "AM74LS190",
        "manufacturer": "AMD"
      },
      {
        "part": "TC74LS190",
        "manufacturer": "Toshiba"
      },
      {
        "part": "HD74LS190",
        "manufacturer": "Hitachi"
      },
      {
        "part": "HD74LS190",
        "manufacturer": "Renesas"
      },
      {
        "part": "UPD74LS190",
        "manufacturer": "NEC"
      },
      {
        "part": "MB74LS190",
        "manufacturer": "Fujitsu"
      },
      {
        "part": "M74LS190",
        "manufacturer": "SGS-Thomson"
      },
      {
        "part": "M74LS190",
        "manufacturer": "STMicroelectronics"
      },
      {
        "part": "RM74LS190",
        "manufacturer": "Raytheon"
      },
      {
        "part": "CD74LS190",
        "manufacturer": "RCA"
      },
      {
        "part": "CD74LS190",
        "manufacturer": "Harris"
      }
    ],
    "era": "1970s-present",
    "pinCount": 16,
    "packages": [
      "DIP-16"
    ],
    "datasheets": [
      {
        "url": "https://www.futurlec.com/74LS/74LS190.shtml"
      },
      {
        "url": "https://www.alldatasheet.com/view.jsp?Searchword=74LS190"
      },
      {
        "url": "https://www.datasheetarchive.com/74LS190-datasheet.html"
      }
    ],
    "replacements": [
      {
        "part": "74LS191",
        "kind": "functional",
        "note": "binary sibling"
      },
      {
        "part": "74LS192",
        "kind": "functional",
        "note": "dual-clock BCD up/down with clear"
      }
    ],
    "similarParts": "Similar: 74LS191 (binary up/down), 74LS192/193 (presettable)",
    "commonality": "N",
    "availability": "Surplus/eBay; some distributors",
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
        "source": "hand-authored TTL reference (verify against datasheet)"
      },
      "functionTable": {
        "status": "unconfirmed",
        "confidence": "high",
        "source": "hand-authored from standard TTL function tables"
      },
      "replacements": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "hand-authored replacement guidance"
      }
    },
    "pinout": [
      "B",
      "QB",
      "QA",
      "CTEN",
      "D/U",
      "QC",
      "QD",
      "GND",
      "D",
      "CTEN",
      "LOAD",
      "C",
      "D/U",
      "CLK",
      "A",
      "VCC"
    ],
    "specs": [
      {
        "label": "Supply voltage",
        "value": "5V"
      },
      {
        "label": "Era",
        "value": "1970s-present"
      },
      {
        "label": "Packages",
        "value": "DIP-16"
      }
    ],
    "simulatorDeviceId": "74LS190",
    "howItWorks": "Synchronous BCD up/down counter with a single clock, a direction input (/D//U: low counts up), an active-low count enable (/EN), and an ASYNCHRONOUS parallel load (/LOAD forces the DCBA inputs onto the outputs immediately). Max/Min goes high at the terminal count and /RCO pulses low for cascading.\n\nThe async load distinguishes it from the '168: presets take effect without a clock, which suits jam-loading a display counter but demands care near active edges.",
    "functionTable": {
      "inputHeaders": [
        "/LOAD",
        "/EN",
        "/D//U",
        "CLK"
      ],
      "outputHeaders": [
        "Q3..Q0"
      ],
      "rows": [
        {
          "inputs": [
            "L",
            "X",
            "X",
            "X"
          ],
          "outputs": [
            "D3..D0"
          ],
          "note": "async load"
        },
        {
          "inputs": [
            "H",
            "L",
            "L",
            "↑"
          ],
          "outputs": [
            "count up 0-9"
          ]
        },
        {
          "inputs": [
            "H",
            "L",
            "H",
            "↑"
          ],
          "outputs": [
            "count down 9-0"
          ]
        },
        {
          "inputs": [
            "H",
            "H",
            "X",
            "X"
          ],
          "outputs": [
            "hold"
          ]
        }
      ]
    }
  },
  {
    "slug": "74ls191",
    "id": "74LS191",
    "kind": "part",
    "category": "logic",
    "subcategory": "Counter",
    "technology": "TTL (Low-power Schottky)",
    "description": "Synchronous binary up/down counter",
    "partNumbers": [
      {
        "part": "74LS191",
        "manufacturer": "Generic"
      },
      {
        "part": "SN74LS191",
        "manufacturer": "Texas Instruments"
      },
      {
        "part": "DM74LS191",
        "manufacturer": "Fairchild"
      },
      {
        "part": "DM74LS191",
        "manufacturer": "National Semiconductor"
      },
      {
        "part": "F74LS191",
        "manufacturer": "Fairchild"
      },
      {
        "part": "MC74LS191",
        "manufacturer": "Motorola"
      },
      {
        "part": "MC74LS191",
        "manufacturer": "ON Semiconductor"
      },
      {
        "part": "N74LS191",
        "manufacturer": "Signetics"
      },
      {
        "part": "N74LS191",
        "manufacturer": "Philips"
      },
      {
        "part": "S74LS191",
        "manufacturer": "Signetics"
      },
      {
        "part": "AM74LS191",
        "manufacturer": "AMD"
      },
      {
        "part": "TC74LS191",
        "manufacturer": "Toshiba"
      },
      {
        "part": "HD74LS191",
        "manufacturer": "Hitachi"
      },
      {
        "part": "HD74LS191",
        "manufacturer": "Renesas"
      },
      {
        "part": "UPD74LS191",
        "manufacturer": "NEC"
      },
      {
        "part": "MB74LS191",
        "manufacturer": "Fujitsu"
      },
      {
        "part": "M74LS191",
        "manufacturer": "SGS-Thomson"
      },
      {
        "part": "M74LS191",
        "manufacturer": "STMicroelectronics"
      },
      {
        "part": "RM74LS191",
        "manufacturer": "Raytheon"
      },
      {
        "part": "CD74LS191",
        "manufacturer": "RCA"
      },
      {
        "part": "CD74LS191",
        "manufacturer": "Harris"
      }
    ],
    "era": "1970s-present",
    "pinCount": 16,
    "packages": [
      "DIP-16"
    ],
    "datasheets": [
      {
        "url": "https://www.ti.com/lit/ds/symlink/sn74ls191.pdf"
      },
      {
        "url": "https://www.futurlec.com/74LS/74LS191.shtml"
      },
      {
        "url": "https://www.alldatasheet.com/view.jsp?Searchword=74LS191"
      },
      {
        "url": "https://www.datasheetarchive.com/74LS191-datasheet.html"
      }
    ],
    "replacements": [
      {
        "part": "74HCT191",
        "kind": "drop-in",
        "note": "CMOS, TTL-compatible inputs"
      },
      {
        "part": "74LS193",
        "kind": "functional",
        "note": "dual-clock architecture with async clear"
      }
    ],
    "similarParts": "Similar: 74LS190 (BCD), 74LS193 (async load)",
    "commonality": "M",
    "availability": "Digi‑Key/Mouser",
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
        "source": "hand-authored TTL reference (verify against datasheet)"
      },
      "functionTable": {
        "status": "unconfirmed",
        "confidence": "high",
        "source": "hand-authored from standard TTL function tables"
      },
      "replacements": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "hand-authored replacement guidance"
      }
    },
    "pinout": [
      "B",
      "QB",
      "QA",
      "E",
      "D/U",
      "QC",
      "QD",
      "GND",
      "D",
      "C",
      "LOAD",
      "MAX/MIN",
      "RCO",
      "CLK",
      "A",
      "VCC"
    ],
    "specs": [
      {
        "label": "Supply voltage",
        "value": "5V"
      },
      {
        "label": "Era",
        "value": "1970s-present"
      },
      {
        "label": "Packages",
        "value": "DIP-16"
      }
    ],
    "simulatorDeviceId": "74LS191",
    "howItWorks": "Synchronous 4-bit binary up/down counter - the '190's binary twin: single clock, /D//U direction, /EN enable, asynchronous load, Max/Min and /RCO for cascading (terminal counts 15 up, 0 down).\n\nUsed wherever a binary value must track something that moves both ways; the async load jam-sets a starting point at any time.",
    "functionTable": {
      "inputHeaders": [
        "/LOAD",
        "/EN",
        "/D//U",
        "CLK"
      ],
      "outputHeaders": [
        "Q3..Q0"
      ],
      "rows": [
        {
          "inputs": [
            "L",
            "X",
            "X",
            "X"
          ],
          "outputs": [
            "D3..D0"
          ],
          "note": "async load"
        },
        {
          "inputs": [
            "H",
            "L",
            "L",
            "↑"
          ],
          "outputs": [
            "count up 0-15"
          ]
        },
        {
          "inputs": [
            "H",
            "L",
            "H",
            "↑"
          ],
          "outputs": [
            "count down 15-0"
          ]
        },
        {
          "inputs": [
            "H",
            "H",
            "X",
            "X"
          ],
          "outputs": [
            "hold"
          ]
        }
      ]
    }
  },
  {
    "slug": "74ls192",
    "id": "74LS192",
    "kind": "part",
    "category": "logic",
    "subcategory": "Counter",
    "technology": "TTL (Low-power Schottky)",
    "description": "Presettable synchronous BCD up/down counter",
    "partNumbers": [
      {
        "part": "74LS192",
        "manufacturer": "Generic"
      },
      {
        "part": "SN74LS192",
        "manufacturer": "Texas Instruments"
      },
      {
        "part": "DM74LS192",
        "manufacturer": "Fairchild"
      },
      {
        "part": "DM74LS192",
        "manufacturer": "National Semiconductor"
      },
      {
        "part": "F74LS192",
        "manufacturer": "Fairchild"
      },
      {
        "part": "MC74LS192",
        "manufacturer": "Motorola"
      },
      {
        "part": "MC74LS192",
        "manufacturer": "ON Semiconductor"
      },
      {
        "part": "N74LS192",
        "manufacturer": "Signetics"
      },
      {
        "part": "N74LS192",
        "manufacturer": "Philips"
      },
      {
        "part": "S74LS192",
        "manufacturer": "Signetics"
      },
      {
        "part": "AM74LS192",
        "manufacturer": "AMD"
      },
      {
        "part": "TC74LS192",
        "manufacturer": "Toshiba"
      },
      {
        "part": "HD74LS192",
        "manufacturer": "Hitachi"
      },
      {
        "part": "HD74LS192",
        "manufacturer": "Renesas"
      },
      {
        "part": "UPD74LS192",
        "manufacturer": "NEC"
      },
      {
        "part": "MB74LS192",
        "manufacturer": "Fujitsu"
      },
      {
        "part": "M74LS192",
        "manufacturer": "SGS-Thomson"
      },
      {
        "part": "M74LS192",
        "manufacturer": "STMicroelectronics"
      },
      {
        "part": "RM74LS192",
        "manufacturer": "Raytheon"
      },
      {
        "part": "CD74LS192",
        "manufacturer": "RCA"
      },
      {
        "part": "CD74LS192",
        "manufacturer": "Harris"
      }
    ],
    "era": "1970s-present",
    "pinCount": 16,
    "packages": [
      "DIP-16"
    ],
    "datasheets": [
      {
        "url": "https://www.futurlec.com/74LS/74LS192.shtml"
      },
      {
        "url": "https://www.alldatasheet.com/view.jsp?Searchword=74LS192"
      },
      {
        "url": "https://www.datasheetarchive.com/74LS192-datasheet.html"
      }
    ],
    "replacements": [
      {
        "part": "74HCT192",
        "kind": "drop-in",
        "note": "CMOS, TTL-compatible inputs"
      },
      {
        "part": "74LS193",
        "kind": "functional",
        "note": "binary sibling"
      },
      {
        "part": "74LS168",
        "kind": "functional",
        "note": "single-clock, fully synchronous alternative"
      }
    ],
    "similarParts": "Similar: 74LS193 (binary), 74LS190 (non‑preset)",
    "commonality": "N",
    "availability": "Surplus/eBay",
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
        "source": "hand-authored TTL reference (verify against datasheet)"
      },
      "functionTable": {
        "status": "unconfirmed",
        "confidence": "high",
        "source": "hand-authored from standard TTL function tables"
      },
      "replacements": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "hand-authored replacement guidance"
      }
    },
    "pinout": [
      "B",
      "QB",
      "QA",
      "DOWN",
      "UP",
      "QC",
      "QD",
      "GND",
      "D",
      "C",
      "LOAD",
      "CO",
      "BO",
      "CLR",
      "A",
      "VCC"
    ],
    "specs": [
      {
        "label": "Supply voltage",
        "value": "5V"
      },
      {
        "label": "Era",
        "value": "1970s-present"
      },
      {
        "label": "Packages",
        "value": "DIP-16"
      }
    ],
    "simulatorDeviceId": "74LS192",
    "howItWorks": "Presettable BCD up/down counter with the dual-clock architecture: separate count-up (UP) and count-down (DOWN) clock inputs (the idle one held high), asynchronous load and asynchronous clear. Borrow (/BO) and carry (/CO) outputs pulse at the terminal counts and chain directly into the next stage's clocks - cascading needs no extra logic at all.\n\nIts natural role is up/down event counting from two distinct pulse sources (add pulses, subtract pulses) - inventory counters, position encoders with separate direction-decoded pulse trains.",
    "functionTable": {
      "inputHeaders": [
        "CLR",
        "/LOAD",
        "UP",
        "DOWN"
      ],
      "outputHeaders": [
        "Q3..Q0"
      ],
      "rows": [
        {
          "inputs": [
            "H",
            "X",
            "X",
            "X"
          ],
          "outputs": [
            "0000"
          ],
          "note": "async clear (active high)"
        },
        {
          "inputs": [
            "L",
            "L",
            "X",
            "X"
          ],
          "outputs": [
            "D3..D0"
          ],
          "note": "async load"
        },
        {
          "inputs": [
            "L",
            "H",
            "↑",
            "H"
          ],
          "outputs": [
            "count up 0-9"
          ],
          "note": "/CO pulses at 9→0"
        },
        {
          "inputs": [
            "L",
            "H",
            "H",
            "↑"
          ],
          "outputs": [
            "count down 9-0"
          ],
          "note": "/BO pulses at 0→9"
        }
      ]
    }
  },
  {
    "slug": "74ls193",
    "id": "74LS193",
    "kind": "part",
    "category": "logic",
    "subcategory": "Counter",
    "technology": "TTL (Low-power Schottky)",
    "description": "Presettable synchronous binary up/down counter",
    "partNumbers": [
      {
        "part": "74LS193",
        "manufacturer": "Generic"
      },
      {
        "part": "SN74LS193",
        "manufacturer": "Texas Instruments"
      },
      {
        "part": "DM74LS193",
        "manufacturer": "Fairchild"
      },
      {
        "part": "DM74LS193",
        "manufacturer": "National Semiconductor"
      },
      {
        "part": "F74LS193",
        "manufacturer": "Fairchild"
      },
      {
        "part": "MC74LS193",
        "manufacturer": "Motorola"
      },
      {
        "part": "MC74LS193",
        "manufacturer": "ON Semiconductor"
      },
      {
        "part": "N74LS193",
        "manufacturer": "Signetics"
      },
      {
        "part": "N74LS193",
        "manufacturer": "Philips"
      },
      {
        "part": "S74LS193",
        "manufacturer": "Signetics"
      },
      {
        "part": "AM74LS193",
        "manufacturer": "AMD"
      },
      {
        "part": "TC74LS193",
        "manufacturer": "Toshiba"
      },
      {
        "part": "HD74LS193",
        "manufacturer": "Hitachi"
      },
      {
        "part": "HD74LS193",
        "manufacturer": "Renesas"
      },
      {
        "part": "UPD74LS193",
        "manufacturer": "NEC"
      },
      {
        "part": "MB74LS193",
        "manufacturer": "Fujitsu"
      },
      {
        "part": "M74LS193",
        "manufacturer": "SGS-Thomson"
      },
      {
        "part": "M74LS193",
        "manufacturer": "STMicroelectronics"
      },
      {
        "part": "RM74LS193",
        "manufacturer": "Raytheon"
      },
      {
        "part": "CD74LS193",
        "manufacturer": "RCA"
      },
      {
        "part": "CD74LS193",
        "manufacturer": "Harris"
      }
    ],
    "era": "1970s-present",
    "pinCount": 16,
    "packages": [
      "DIP-16"
    ],
    "datasheets": [
      {
        "url": "https://www.ti.com/lit/ds/symlink/sn74ls193.pdf"
      },
      {
        "url": "https://www.futurlec.com/74LS/74LS193.shtml"
      },
      {
        "url": "https://www.alldatasheet.com/view.jsp?Searchword=74LS193"
      },
      {
        "url": "https://www.datasheetarchive.com/74LS193-datasheet.html"
      }
    ],
    "replacements": [
      {
        "part": "74HCT193",
        "kind": "drop-in",
        "note": "CMOS, TTL-compatible inputs"
      },
      {
        "part": "74LS192",
        "kind": "functional",
        "note": "decade sibling"
      },
      {
        "part": "74LS169",
        "kind": "functional",
        "note": "single-clock synchronous alternative"
      }
    ],
    "similarParts": "Similar: 74LS191 (up/down, no separate clocks on some variants), 74LS161 (up only)",
    "commonality": "M",
    "availability": "Digi‑Key/Mouser",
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
        "source": "hand-authored TTL reference (verify against datasheet)"
      },
      "functionTable": {
        "status": "unconfirmed",
        "confidence": "high",
        "source": "hand-authored from standard TTL function tables"
      },
      "replacements": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "hand-authored replacement guidance"
      }
    },
    "pinout": [
      "B",
      "QB",
      "QA",
      "DOWN",
      "UP",
      "QC",
      "QD",
      "GND",
      "D",
      "C",
      "LOAD",
      "CO",
      "BO",
      "CLR",
      "A",
      "VCC"
    ],
    "specs": [
      {
        "label": "Supply voltage",
        "value": "5V"
      },
      {
        "label": "Era",
        "value": "1970s-present"
      },
      {
        "label": "Packages",
        "value": "DIP-16"
      }
    ],
    "simulatorDeviceId": "74LS193",
    "howItWorks": "Presettable 4-bit binary up/down counter with separate UP and DOWN clocks, asynchronous load and asynchronous clear - the binary '192. /CO pulses low on 15→0 up-rollover, /BO on 0→15 down-rollover, chaining straight into the next stage's UP/DOWN pins.\n\nA favourite for bidirectional address pointers and add/subtract totalisers where the two directions arrive as separate pulse streams.",
    "functionTable": {
      "inputHeaders": [
        "CLR",
        "/LOAD",
        "UP",
        "DOWN"
      ],
      "outputHeaders": [
        "Q3..Q0"
      ],
      "rows": [
        {
          "inputs": [
            "H",
            "X",
            "X",
            "X"
          ],
          "outputs": [
            "0000"
          ],
          "note": "async clear (active high)"
        },
        {
          "inputs": [
            "L",
            "L",
            "X",
            "X"
          ],
          "outputs": [
            "D3..D0"
          ],
          "note": "async load"
        },
        {
          "inputs": [
            "L",
            "H",
            "↑",
            "H"
          ],
          "outputs": [
            "count up 0-15"
          ],
          "note": "/CO at rollover"
        },
        {
          "inputs": [
            "L",
            "H",
            "H",
            "↑"
          ],
          "outputs": [
            "count down 15-0"
          ],
          "note": "/BO at rollover"
        }
      ]
    }
  },
  {
    "slug": "74ls194",
    "id": "74LS194",
    "kind": "part",
    "category": "logic",
    "subcategory": "Shift register",
    "technology": "TTL (Low-power Schottky)",
    "description": "4‑bit universal shift register (shift L/R, parallel load)",
    "partNumbers": [
      {
        "part": "74LS194",
        "manufacturer": "Generic"
      },
      {
        "part": "SN74LS194",
        "manufacturer": "Texas Instruments"
      },
      {
        "part": "DM74LS194",
        "manufacturer": "Fairchild"
      },
      {
        "part": "DM74LS194",
        "manufacturer": "National Semiconductor"
      },
      {
        "part": "F74LS194",
        "manufacturer": "Fairchild"
      },
      {
        "part": "MC74LS194",
        "manufacturer": "Motorola"
      },
      {
        "part": "MC74LS194",
        "manufacturer": "ON Semiconductor"
      },
      {
        "part": "N74LS194",
        "manufacturer": "Signetics"
      },
      {
        "part": "N74LS194",
        "manufacturer": "Philips"
      },
      {
        "part": "S74LS194",
        "manufacturer": "Signetics"
      },
      {
        "part": "AM74LS194",
        "manufacturer": "AMD"
      },
      {
        "part": "TC74LS194",
        "manufacturer": "Toshiba"
      },
      {
        "part": "HD74LS194",
        "manufacturer": "Hitachi"
      },
      {
        "part": "HD74LS194",
        "manufacturer": "Renesas"
      },
      {
        "part": "UPD74LS194",
        "manufacturer": "NEC"
      },
      {
        "part": "MB74LS194",
        "manufacturer": "Fujitsu"
      },
      {
        "part": "M74LS194",
        "manufacturer": "SGS-Thomson"
      },
      {
        "part": "M74LS194",
        "manufacturer": "STMicroelectronics"
      },
      {
        "part": "RM74LS194",
        "manufacturer": "Raytheon"
      },
      {
        "part": "CD74LS194",
        "manufacturer": "RCA"
      },
      {
        "part": "CD74LS194",
        "manufacturer": "Harris"
      }
    ],
    "era": "1970s-present",
    "pinCount": 16,
    "packages": [
      "DIP-16"
    ],
    "datasheets": [
      {
        "url": "https://www.futurlec.com/74LS/74LS194.shtml"
      },
      {
        "url": "https://www.alldatasheet.com/view.jsp?Searchword=74LS194"
      },
      {
        "url": "https://www.datasheetarchive.com/74LS194-datasheet.html"
      }
    ],
    "replacements": [
      {
        "part": "74HCT194",
        "kind": "drop-in",
        "note": "CMOS, TTL-compatible inputs"
      },
      {
        "part": "74LS299",
        "kind": "functional",
        "note": "8-bit universal with 3-state I/O"
      }
    ],
    "similarParts": "Similar: 74LS299 (8‑bit universal), 74LS164 (SIPO)",
    "commonality": "M",
    "availability": "Digi‑Key/Mouser; classic",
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
        "source": "hand-authored TTL reference (verify against datasheet)"
      },
      "functionTable": {
        "status": "unconfirmed",
        "confidence": "high",
        "source": "hand-authored from standard TTL function tables"
      },
      "replacements": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "hand-authored replacement guidance"
      }
    },
    "pinout": [
      "CLR",
      "SR",
      "A",
      "B",
      "C",
      "D",
      "SL",
      "GND",
      "S0",
      "S1",
      "CLK",
      "QD",
      "QC",
      "QB",
      "QA",
      "VCC"
    ],
    "specs": [
      {
        "label": "Supply voltage",
        "value": "5V"
      },
      {
        "label": "Era",
        "value": "1970s-present"
      },
      {
        "label": "Packages",
        "value": "DIP-16"
      }
    ],
    "simulatorDeviceId": "74LS194",
    "howItWorks": "THE universal 4-bit shift register: two mode-select pins (S1 S0) choose hold (00), shift right (01), shift left (10) or parallel load (11), all synchronous to the rising clock, with separate left and right serial inputs and an async clear.\n\nEverything a nibble register can do in one part: SIPO, PISO, rotate (feed an output back to the opposite serial input), ring counters, and bidirectional data alignment. Two '194s make a byte-wide barrel-shift stage.",
    "functionTable": {
      "inputHeaders": [
        "/CLR",
        "S1 S0",
        "CLK"
      ],
      "outputHeaders": [
        "QA..QD"
      ],
      "rows": [
        {
          "inputs": [
            "L",
            "X X",
            "X"
          ],
          "outputs": [
            "0000"
          ],
          "note": "async clear"
        },
        {
          "inputs": [
            "H",
            "L L",
            "X"
          ],
          "outputs": [
            "hold"
          ]
        },
        {
          "inputs": [
            "H",
            "L H",
            "↑"
          ],
          "outputs": [
            "shift right"
          ],
          "note": "SR serial in → QA"
        },
        {
          "inputs": [
            "H",
            "H L",
            "↑"
          ],
          "outputs": [
            "shift left"
          ],
          "note": "SL serial in → QD"
        },
        {
          "inputs": [
            "H",
            "H H",
            "↑"
          ],
          "outputs": [
            "load A..D"
          ]
        }
      ]
    }
  },
  {
    "slug": "74ls195",
    "id": "74LS195",
    "kind": "part",
    "category": "logic",
    "subcategory": "Shift register",
    "technology": "TTL (Low-power Schottky)",
    "description": "4‑bit parallel‑access shift register",
    "partNumbers": [
      {
        "part": "74LS195",
        "manufacturer": "Generic"
      },
      {
        "part": "SN74LS195",
        "manufacturer": "Texas Instruments"
      },
      {
        "part": "DM74LS195",
        "manufacturer": "Fairchild"
      },
      {
        "part": "DM74LS195",
        "manufacturer": "National Semiconductor"
      },
      {
        "part": "F74LS195",
        "manufacturer": "Fairchild"
      },
      {
        "part": "MC74LS195",
        "manufacturer": "Motorola"
      },
      {
        "part": "MC74LS195",
        "manufacturer": "ON Semiconductor"
      },
      {
        "part": "N74LS195",
        "manufacturer": "Signetics"
      },
      {
        "part": "N74LS195",
        "manufacturer": "Philips"
      },
      {
        "part": "S74LS195",
        "manufacturer": "Signetics"
      },
      {
        "part": "AM74LS195",
        "manufacturer": "AMD"
      },
      {
        "part": "TC74LS195",
        "manufacturer": "Toshiba"
      },
      {
        "part": "HD74LS195",
        "manufacturer": "Hitachi"
      },
      {
        "part": "HD74LS195",
        "manufacturer": "Renesas"
      },
      {
        "part": "UPD74LS195",
        "manufacturer": "NEC"
      },
      {
        "part": "MB74LS195",
        "manufacturer": "Fujitsu"
      },
      {
        "part": "M74LS195",
        "manufacturer": "SGS-Thomson"
      },
      {
        "part": "M74LS195",
        "manufacturer": "STMicroelectronics"
      },
      {
        "part": "RM74LS195",
        "manufacturer": "Raytheon"
      },
      {
        "part": "CD74LS195",
        "manufacturer": "RCA"
      },
      {
        "part": "CD74LS195",
        "manufacturer": "Harris"
      }
    ],
    "era": "1970s-present",
    "pinCount": 16,
    "packages": [
      "DIP-16"
    ],
    "datasheets": [
      {
        "url": "https://www.futurlec.com/74LS/74LS195.shtml"
      },
      {
        "url": "https://www.alldatasheet.com/view.jsp?Searchword=74LS195"
      },
      {
        "url": "https://www.datasheetarchive.com/74LS195-datasheet.html"
      }
    ],
    "replacements": [
      {
        "part": "74HCT195",
        "kind": "drop-in",
        "note": "CMOS version where available"
      },
      {
        "part": "74LS194",
        "kind": "functional",
        "note": "adds left shift"
      }
    ],
    "similarParts": "Similar: 74LS194; check mode control differences",
    "commonality": "N",
    "availability": "Surplus/eBay",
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
        "source": "hand-authored TTL reference (verify against datasheet)"
      },
      "functionTable": {
        "status": "unconfirmed",
        "confidence": "high",
        "source": "hand-authored from standard TTL function tables"
      },
      "replacements": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "hand-authored replacement guidance"
      }
    },
    "pinout": [
      "CLR",
      "J",
      "KB",
      "A",
      "B",
      "C",
      "D",
      "GND",
      "CLK",
      "SH/LD",
      "QD'",
      "QD",
      "QC",
      "QB",
      "QA",
      "VCC"
    ],
    "specs": [
      {
        "label": "Supply voltage",
        "value": "5V"
      },
      {
        "label": "Era",
        "value": "1970s-present"
      },
      {
        "label": "Packages",
        "value": "DIP-16"
      }
    ],
    "simulatorDeviceId": "74LS195",
    "howItWorks": "4-bit parallel-access shift register: SH//LD selects synchronous parallel load (low) or shift right (high) on each rising clock; the first stage's serial input is the J-/K pair (tie together for D behaviour), and async clear zeroes the register. QD and /QD both pin out.\n\nSimpler than the '194 (no left shift) and slightly faster - the standard PISO/SIPO workhorse where one direction suffices.",
    "functionTable": {
      "inputHeaders": [
        "/CLR",
        "SH//LD",
        "CLK"
      ],
      "outputHeaders": [
        "QA..QD"
      ],
      "rows": [
        {
          "inputs": [
            "L",
            "X",
            "X"
          ],
          "outputs": [
            "0000"
          ],
          "note": "async clear"
        },
        {
          "inputs": [
            "H",
            "L",
            "↑"
          ],
          "outputs": [
            "load A..D"
          ],
          "note": "synchronous"
        },
        {
          "inputs": [
            "H",
            "H",
            "↑"
          ],
          "outputs": [
            "shift right"
          ],
          "note": "J-/K feed QA"
        }
      ]
    }
  },
  {
    "slug": "74ls196",
    "id": "74LS196",
    "kind": "part",
    "category": "logic",
    "subcategory": "Counter/shift",
    "technology": "TTL (Low-power Schottky)",
    "description": "Presettable decade counter (special function)",
    "partNumbers": [
      {
        "part": "74LS196",
        "manufacturer": "Generic"
      },
      {
        "part": "SN74LS196",
        "manufacturer": "Texas Instruments"
      },
      {
        "part": "DM74LS196",
        "manufacturer": "Fairchild"
      },
      {
        "part": "DM74LS196",
        "manufacturer": "National Semiconductor"
      },
      {
        "part": "F74LS196",
        "manufacturer": "Fairchild"
      },
      {
        "part": "MC74LS196",
        "manufacturer": "Motorola"
      },
      {
        "part": "MC74LS196",
        "manufacturer": "ON Semiconductor"
      },
      {
        "part": "N74LS196",
        "manufacturer": "Signetics"
      },
      {
        "part": "N74LS196",
        "manufacturer": "Philips"
      },
      {
        "part": "S74LS196",
        "manufacturer": "Signetics"
      },
      {
        "part": "AM74LS196",
        "manufacturer": "AMD"
      },
      {
        "part": "TC74LS196",
        "manufacturer": "Toshiba"
      },
      {
        "part": "HD74LS196",
        "manufacturer": "Hitachi"
      },
      {
        "part": "HD74LS196",
        "manufacturer": "Renesas"
      },
      {
        "part": "UPD74LS196",
        "manufacturer": "NEC"
      },
      {
        "part": "MB74LS196",
        "manufacturer": "Fujitsu"
      },
      {
        "part": "M74LS196",
        "manufacturer": "SGS-Thomson"
      },
      {
        "part": "M74LS196",
        "manufacturer": "STMicroelectronics"
      },
      {
        "part": "RM74LS196",
        "manufacturer": "Raytheon"
      },
      {
        "part": "CD74LS196",
        "manufacturer": "RCA"
      },
      {
        "part": "CD74LS196",
        "manufacturer": "Harris"
      }
    ],
    "era": "1970s-present",
    "pinCount": 14,
    "packages": [
      "DIP-14"
    ],
    "datasheets": [
      {
        "url": "https://www.ti.com/lit/ds/symlink/sn74ls196.pdf"
      },
      {
        "url": "https://www.alldatasheet.com/view.jsp?Searchword=74LS196"
      },
      {
        "url": "https://www.datasheetarchive.com/74LS196-datasheet.html"
      }
    ],
    "replacements": [
      {
        "part": "74LS90",
        "kind": "functional",
        "note": "plain decade ripple counter, set/reset only"
      },
      {
        "part": "74LS162",
        "kind": "functional",
        "note": "synchronous decade for decode-safe outputs"
      }
    ],
    "similarParts": "Similar: often replaced by 74LS160/190 depending on need",
    "commonality": "N",
    "availability": "Surplus/eBay",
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
        "source": "hand-authored TTL reference (verify against datasheet)"
      },
      "replacements": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "hand-authored replacement guidance"
      }
    },
    "pinout": [
      "CLK1",
      "NC",
      "QC",
      "QB",
      "QA",
      "CLR",
      "GND",
      "A/B",
      "D",
      "C",
      "LOAD",
      "QD",
      "CLK2",
      "VCC"
    ],
    "specs": [
      {
        "label": "Supply voltage",
        "value": "5V"
      },
      {
        "label": "Era",
        "value": "1970s-present"
      },
      {
        "label": "Packages",
        "value": "DIP-14"
      }
    ],
    "simulatorDeviceId": "74LS196",
    "howItWorks": "Presettable decade ripple counter: a ÷2 and a ÷5 section like the '90, but with a true asynchronous parallel load (/LOAD jams the data inputs into the counter) and an async clear - so it can start a division from any preset value.\n\nBuilt for high-speed prescaling and divide-by-N with jam presets; ripple caveats apply (staggered output settling)."
  },
  {
    "slug": "74ls197",
    "id": "74LS197",
    "kind": "part",
    "category": "logic",
    "subcategory": "Counter/shift",
    "technology": "TTL (Low-power Schottky)",
    "description": "Presettable binary counter (special function)",
    "partNumbers": [
      {
        "part": "74LS197",
        "manufacturer": "Generic"
      },
      {
        "part": "SN74LS197",
        "manufacturer": "Texas Instruments"
      },
      {
        "part": "DM74LS197",
        "manufacturer": "Fairchild"
      },
      {
        "part": "DM74LS197",
        "manufacturer": "National Semiconductor"
      },
      {
        "part": "F74LS197",
        "manufacturer": "Fairchild"
      },
      {
        "part": "MC74LS197",
        "manufacturer": "Motorola"
      },
      {
        "part": "MC74LS197",
        "manufacturer": "ON Semiconductor"
      },
      {
        "part": "N74LS197",
        "manufacturer": "Signetics"
      },
      {
        "part": "N74LS197",
        "manufacturer": "Philips"
      },
      {
        "part": "S74LS197",
        "manufacturer": "Signetics"
      },
      {
        "part": "AM74LS197",
        "manufacturer": "AMD"
      },
      {
        "part": "TC74LS197",
        "manufacturer": "Toshiba"
      },
      {
        "part": "HD74LS197",
        "manufacturer": "Hitachi"
      },
      {
        "part": "HD74LS197",
        "manufacturer": "Renesas"
      },
      {
        "part": "UPD74LS197",
        "manufacturer": "NEC"
      },
      {
        "part": "MB74LS197",
        "manufacturer": "Fujitsu"
      },
      {
        "part": "M74LS197",
        "manufacturer": "SGS-Thomson"
      },
      {
        "part": "M74LS197",
        "manufacturer": "STMicroelectronics"
      },
      {
        "part": "RM74LS197",
        "manufacturer": "Raytheon"
      },
      {
        "part": "CD74LS197",
        "manufacturer": "RCA"
      },
      {
        "part": "CD74LS197",
        "manufacturer": "Harris"
      }
    ],
    "era": "1970s-present",
    "pinCount": 14,
    "packages": [
      "DIP-14"
    ],
    "datasheets": [
      {
        "url": "https://www.ti.com/lit/ds/symlink/sn74ls197.pdf"
      },
      {
        "url": "https://www.alldatasheet.com/view.jsp?Searchword=74LS197"
      },
      {
        "url": "https://www.datasheetarchive.com/74LS197-datasheet.html"
      }
    ],
    "replacements": [
      {
        "part": "74LS93",
        "kind": "functional",
        "note": "plain binary ripple counter"
      },
      {
        "part": "74LS163",
        "kind": "functional",
        "note": "synchronous binary counter"
      }
    ],
    "similarParts": "Similar: 74LS161/193; check pinout and load behavior",
    "commonality": "N",
    "availability": "Surplus/eBay",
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
        "source": "hand-authored TTL reference (verify against datasheet)"
      },
      "replacements": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "hand-authored replacement guidance"
      }
    },
    "pinout": [
      "CLK1",
      "NC",
      "QC",
      "QB",
      "QA",
      "CLR",
      "GND",
      "A/B",
      "D",
      "C",
      "LOAD",
      "QD",
      "CLK2",
      "VCC"
    ],
    "specs": [
      {
        "label": "Supply voltage",
        "value": "5V"
      },
      {
        "label": "Era",
        "value": "1970s-present"
      },
      {
        "label": "Packages",
        "value": "DIP-14"
      }
    ],
    "simulatorDeviceId": "74LS197",
    "howItWorks": "Presettable 4-bit binary ripple counter - the '196's binary twin (÷2 plus ÷8 sections, async parallel load, async clear).\n\nUsed as a prescaler and jam-loadable divider; cascade the internal sections for ÷16 and chain packages for wider ratios."
  },
  {
    "slug": "74ls198",
    "id": "74LS198",
    "kind": "part",
    "category": "logic",
    "subcategory": "Shift register",
    "technology": "TTL (Low-power Schottky)",
    "description": "8-Bit Bidirectional Shift Register",
    "partNumbers": [
      {
        "part": "74LS198",
        "manufacturer": "Generic"
      },
      {
        "part": "SN74LS198",
        "manufacturer": "Texas Instruments"
      },
      {
        "part": "DM74LS198",
        "manufacturer": "Fairchild"
      },
      {
        "part": "DM74LS198",
        "manufacturer": "National Semiconductor"
      },
      {
        "part": "F74LS198",
        "manufacturer": "Fairchild"
      },
      {
        "part": "MC74LS198",
        "manufacturer": "Motorola"
      },
      {
        "part": "MC74LS198",
        "manufacturer": "ON Semiconductor"
      },
      {
        "part": "N74LS198",
        "manufacturer": "Signetics"
      },
      {
        "part": "N74LS198",
        "manufacturer": "Philips"
      },
      {
        "part": "S74LS198",
        "manufacturer": "Signetics"
      },
      {
        "part": "AM74LS198",
        "manufacturer": "AMD"
      },
      {
        "part": "TC74LS198",
        "manufacturer": "Toshiba"
      },
      {
        "part": "HD74LS198",
        "manufacturer": "Hitachi"
      },
      {
        "part": "HD74LS198",
        "manufacturer": "Renesas"
      },
      {
        "part": "UPD74LS198",
        "manufacturer": "NEC"
      },
      {
        "part": "MB74LS198",
        "manufacturer": "Fujitsu"
      },
      {
        "part": "M74LS198",
        "manufacturer": "SGS-Thomson"
      },
      {
        "part": "M74LS198",
        "manufacturer": "STMicroelectronics"
      },
      {
        "part": "RM74LS198",
        "manufacturer": "Raytheon"
      },
      {
        "part": "CD74LS198",
        "manufacturer": "RCA"
      },
      {
        "part": "CD74LS198",
        "manufacturer": "Harris"
      }
    ],
    "era": "1970s-present",
    "pinCount": 24,
    "packages": [
      "DIP-24"
    ],
    "datasheets": [
      {
        "url": "https://www.alldatasheet.com/view.jsp?Searchword=74LS198"
      },
      {
        "url": "https://www.datasheetarchive.com/74LS198-datasheet.html"
      }
    ],
    "replacements": [
      {
        "part": "74LS194",
        "kind": "functional",
        "note": "two cascaded 4-bit universals"
      },
      {
        "part": "74LS299",
        "kind": "functional",
        "note": "8-bit universal in 20 pins via 3-state shared I/O pins"
      }
    ],
    "commonality": "N",
    "availability": "Check distributors",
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
        "source": "hand-authored TTL reference (verify against datasheet)"
      },
      "replacements": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "hand-authored replacement guidance"
      }
    },
    "pinout": [
      "S0",
      "DSR",
      "P0",
      "Q0",
      "P1",
      "Q1",
      "P2",
      "Q2",
      "P3",
      "Q3",
      "CLK",
      "GND",
      "CLR",
      "Q4",
      "P4",
      "Q5",
      "P5",
      "Q6",
      "P6",
      "Q7",
      "P7",
      "DSL",
      "S1",
      "VCC"
    ],
    "specs": [
      {
        "label": "Supply voltage",
        "value": "5V"
      },
      {
        "label": "Era",
        "value": "1970s-present"
      },
      {
        "label": "Packages",
        "value": "DIP-24"
      }
    ],
    "simulatorDeviceId": "74LS198",
    "howItWorks": "8-bit universal shift register in a 24-pin package: the '194 scaled to a byte - S1/S0 mode control (hold, shift right, shift left, parallel load), separate serial inputs per direction, async clear, all eight parallel outputs.\n\nByte-wide bidirectional shifting without cascading; its size and cost kept it rarer than paired '194s."
  },
  {
    "slug": "74ls199",
    "id": "74LS199",
    "kind": "part",
    "category": "logic",
    "subcategory": "Shift register",
    "technology": "TTL (Low-power Schottky)",
    "description": "8-Bit Bidirectional Shift Register",
    "partNumbers": [
      {
        "part": "74LS199",
        "manufacturer": "Generic"
      },
      {
        "part": "SN74LS199",
        "manufacturer": "Texas Instruments"
      },
      {
        "part": "DM74LS199",
        "manufacturer": "Fairchild"
      },
      {
        "part": "DM74LS199",
        "manufacturer": "National Semiconductor"
      },
      {
        "part": "F74LS199",
        "manufacturer": "Fairchild"
      },
      {
        "part": "MC74LS199",
        "manufacturer": "Motorola"
      },
      {
        "part": "MC74LS199",
        "manufacturer": "ON Semiconductor"
      },
      {
        "part": "N74LS199",
        "manufacturer": "Signetics"
      },
      {
        "part": "N74LS199",
        "manufacturer": "Philips"
      },
      {
        "part": "S74LS199",
        "manufacturer": "Signetics"
      },
      {
        "part": "AM74LS199",
        "manufacturer": "AMD"
      },
      {
        "part": "TC74LS199",
        "manufacturer": "Toshiba"
      },
      {
        "part": "HD74LS199",
        "manufacturer": "Hitachi"
      },
      {
        "part": "HD74LS199",
        "manufacturer": "Renesas"
      },
      {
        "part": "UPD74LS199",
        "manufacturer": "NEC"
      },
      {
        "part": "MB74LS199",
        "manufacturer": "Fujitsu"
      },
      {
        "part": "M74LS199",
        "manufacturer": "SGS-Thomson"
      },
      {
        "part": "M74LS199",
        "manufacturer": "STMicroelectronics"
      },
      {
        "part": "RM74LS199",
        "manufacturer": "Raytheon"
      },
      {
        "part": "CD74LS199",
        "manufacturer": "RCA"
      },
      {
        "part": "CD74LS199",
        "manufacturer": "Harris"
      }
    ],
    "era": "1970s-present",
    "pinCount": 24,
    "packages": [
      "DIP-24"
    ],
    "datasheets": [
      {
        "url": "https://www.alldatasheet.com/view.jsp?Searchword=74LS199"
      },
      {
        "url": "https://www.datasheetarchive.com/74LS199-datasheet.html"
      }
    ],
    "replacements": [
      {
        "part": "74LS195",
        "kind": "functional",
        "note": "two cascaded 4-bit parts"
      },
      {
        "part": "74LS323",
        "kind": "functional",
        "note": "8-bit universal, 3-state, with sync clear"
      }
    ],
    "commonality": "N",
    "availability": "Check distributors",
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
        "source": "hand-authored TTL reference (verify against datasheet)"
      },
      "replacements": {
        "status": "unconfirmed",
        "confidence": "low",
        "source": "hand-authored replacement guidance"
      }
    },
    "pinout": [
      "K",
      "J",
      "P0",
      "Q0",
      "P1",
      "Q1",
      "P2",
      "Q2",
      "P3",
      "Q3",
      "CLK",
      "GND",
      "S0",
      "Q4",
      "P4",
      "Q5",
      "P5",
      "Q6",
      "P6",
      "Q7",
      "P7",
      "CLR",
      "S1",
      "VCC"
    ],
    "specs": [
      {
        "label": "Supply voltage",
        "value": "5V"
      },
      {
        "label": "Era",
        "value": "1970s-present"
      },
      {
        "label": "Packages",
        "value": "DIP-24"
      }
    ],
    "simulatorDeviceId": "74LS199",
    "howItWorks": "8-bit parallel-access shift register (24 pins) with JK serial input and SH//LD control - the '195 scaled to a byte, with clock-inhibit gating.\n\nLike the '198 it lost out to cascaded 4-bit parts and the pin-efficient '299/'323."
  },
  {
    "slug": "74ls219",
    "id": "74LS219",
    "kind": "part",
    "category": "logic",
    "subcategory": "Memory",
    "technology": "TTL (Low-power Schottky)",
    "description": "64-Bit RAM (16x4, Tri-State)",
    "partNumbers": [
      {
        "part": "74LS219",
        "manufacturer": "Generic"
      },
      {
        "part": "SN74LS219",
        "manufacturer": "Texas Instruments"
      },
      {
        "part": "DM74LS219",
        "manufacturer": "Fairchild"
      },
      {
        "part": "DM74LS219",
        "manufacturer": "National Semiconductor"
      },
      {
        "part": "F74LS219",
        "manufacturer": "Fairchild"
      },
      {
        "part": "MC74LS219",
        "manufacturer": "Motorola"
      },
      {
        "part": "MC74LS219",
        "manufacturer": "ON Semiconductor"
      },
      {
        "part": "N74LS219",
        "manufacturer": "Signetics"
      },
      {
        "part": "N74LS219",
        "manufacturer": "Philips"
      },
      {
        "part": "S74LS219",
        "manufacturer": "Signetics"
      },
      {
        "part": "AM74LS219",
        "manufacturer": "AMD"
      },
      {
        "part": "TC74LS219",
        "manufacturer": "Toshiba"
      },
      {
        "part": "HD74LS219",
        "manufacturer": "Hitachi"
      },
      {
        "part": "HD74LS219",
        "manufacturer": "Renesas"
      },
      {
        "part": "UPD74LS219",
        "manufacturer": "NEC"
      },
      {
        "part": "MB74LS219",
        "manufacturer": "Fujitsu"
      },
      {
        "part": "M74LS219",
        "manufacturer": "SGS-Thomson"
      },
      {
        "part": "M74LS219",
        "manufacturer": "STMicroelectronics"
      },
      {
        "part": "RM74LS219",
        "manufacturer": "Raytheon"
      },
      {
        "part": "CD74LS219",
        "manufacturer": "RCA"
      },
      {
        "part": "CD74LS219",
        "manufacturer": "Harris"
      }
    ],
    "era": "1970s-present",
    "pinCount": 16,
    "packages": [
      "DIP-16"
    ],
    "datasheets": [
      {
        "url": "https://www.alldatasheet.com/view.jsp?Searchword=74LS219"
      },
      {
        "url": "https://www.datasheetarchive.com/74LS219-datasheet.html"
      }
    ],
    "replacements": [
      {
        "part": "74LS189",
        "kind": "functional",
        "note": "open-collector sibling"
      }
    ],
    "commonality": "N",
    "availability": "Check distributors",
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
        "source": "hand-authored TTL reference (verify against datasheet)"
      },
      "functionTable": {
        "status": "unconfirmed",
        "confidence": "high",
        "source": "hand-authored from standard TTL function tables"
      },
      "replacements": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "hand-authored replacement guidance"
      }
    },
    "pinout": [
      "A0",
      "CS",
      "WE",
      "D1",
      "O1",
      "D2",
      "O2",
      "GND",
      "A1",
      "A2",
      "O3",
      "D3",
      "O4",
      "D4",
      "A3",
      "VCC"
    ],
    "specs": [
      {
        "label": "Supply voltage",
        "value": "5V"
      },
      {
        "label": "Era",
        "value": "1970s-present"
      },
      {
        "label": "Packages",
        "value": "DIP-16"
      }
    ],
    "simulatorDeviceId": "74LS219",
    "howItWorks": "16×4 static RAM with inverted THREE-STATE outputs - the '189 with the open collectors replaced by 3-state drivers for direct bus connection.\n\nSame inverted-read caveat, same scratchpad roles, but no pull-ups and clean bus sharing via /CS.",
    "functionTable": {
      "inputHeaders": [
        "/CS",
        "/WE"
      ],
      "outputHeaders": [
        "O1..O4"
      ],
      "rows": [
        {
          "inputs": [
            "L",
            "L"
          ],
          "outputs": [
            "Z"
          ],
          "note": "write"
        },
        {
          "inputs": [
            "L",
            "H"
          ],
          "outputs": [
            "/data"
          ],
          "note": "read - INVERTED"
        },
        {
          "inputs": [
            "H",
            "X"
          ],
          "outputs": [
            "Z"
          ],
          "note": "deselected"
        }
      ]
    }
  },
  {
    "slug": "74ls221",
    "id": "74LS221",
    "kind": "part",
    "category": "logic",
    "subcategory": "Timer/one‑shot",
    "technology": "TTL (Low-power Schottky)",
    "description": "Dual monostable multivibrator (one‑shot)",
    "partNumbers": [
      {
        "part": "74LS221",
        "manufacturer": "Generic"
      },
      {
        "part": "SN74LS221",
        "manufacturer": "Texas Instruments"
      },
      {
        "part": "DM74LS221",
        "manufacturer": "Fairchild"
      },
      {
        "part": "DM74LS221",
        "manufacturer": "National Semiconductor"
      },
      {
        "part": "F74LS221",
        "manufacturer": "Fairchild"
      },
      {
        "part": "MC74LS221",
        "manufacturer": "Motorola"
      },
      {
        "part": "MC74LS221",
        "manufacturer": "ON Semiconductor"
      },
      {
        "part": "N74LS221",
        "manufacturer": "Signetics"
      },
      {
        "part": "N74LS221",
        "manufacturer": "Philips"
      },
      {
        "part": "S74LS221",
        "manufacturer": "Signetics"
      },
      {
        "part": "AM74LS221",
        "manufacturer": "AMD"
      },
      {
        "part": "TC74LS221",
        "manufacturer": "Toshiba"
      },
      {
        "part": "HD74LS221",
        "manufacturer": "Hitachi"
      },
      {
        "part": "HD74LS221",
        "manufacturer": "Renesas"
      },
      {
        "part": "UPD74LS221",
        "manufacturer": "NEC"
      },
      {
        "part": "MB74LS221",
        "manufacturer": "Fujitsu"
      },
      {
        "part": "M74LS221",
        "manufacturer": "SGS-Thomson"
      },
      {
        "part": "M74LS221",
        "manufacturer": "STMicroelectronics"
      },
      {
        "part": "RM74LS221",
        "manufacturer": "Raytheon"
      },
      {
        "part": "CD74LS221",
        "manufacturer": "RCA"
      },
      {
        "part": "CD74LS221",
        "manufacturer": "Harris"
      }
    ],
    "era": "1970s-present",
    "pinCount": 16,
    "packages": [
      "DIP-16"
    ],
    "datasheets": [
      {
        "url": "https://www.ti.com/lit/ds/symlink/sn74ls221.pdf"
      },
      {
        "url": "https://www.futurlec.com/74LS/74LS221.shtml"
      },
      {
        "url": "https://www.alldatasheet.com/view.jsp?Searchword=74LS221"
      },
      {
        "url": "https://www.datasheetarchive.com/74LS221-datasheet.html"
      }
    ],
    "replacements": [
      {
        "part": "74HCT221",
        "kind": "drop-in",
        "note": "CMOS, TTL-compatible inputs"
      },
      {
        "part": "74LS123",
        "kind": "functional",
        "note": "retriggerable behaviour instead"
      },
      {
        "part": "74LS121",
        "kind": "functional",
        "note": "single section equivalent"
      }
    ],
    "similarParts": "Similar: 74LS123 (retriggerable), 74HC221 CMOS",
    "commonality": "M",
    "availability": "Digi‑Key/Mouser",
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
        "source": "hand-authored TTL reference (verify against datasheet)"
      },
      "functionTable": {
        "status": "unconfirmed",
        "confidence": "high",
        "source": "hand-authored from standard TTL function tables"
      },
      "replacements": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "hand-authored replacement guidance"
      }
    },
    "pinout": [
      "1A",
      "1B",
      "1CLR",
      "1Q",
      "1QN",
      "2C",
      "2RC",
      "GND",
      "1RC",
      "1C",
      "2QN",
      "2Q",
      "2CLR",
      "2C",
      "2RC",
      "VCC"
    ],
    "specs": [
      {
        "label": "Supply voltage",
        "value": "5V"
      },
      {
        "label": "Era",
        "value": "1970s-present"
      },
      {
        "label": "Packages",
        "value": "DIP-16"
      }
    ],
    "simulatorDeviceId": "74LS221",
    "howItWorks": "Two independent NON-retriggerable one-shots with Schmitt-trigger inputs and clears: per section a clean single pulse (t ≈ 0.7·R·C) per qualifying edge, immune to further triggers until it completes; /CLR aborts.\n\nThe disciplined dual one-shot: fixed-width strobes, precise pulse shaping from slow edges (the Schmitt inputs take direct RC ramps), address/CAS timing chains in DRAM boards.",
    "functionTable": {
      "inputHeaders": [
        "/CLR",
        "A",
        "B"
      ],
      "outputHeaders": [
        "Q"
      ],
      "rows": [
        {
          "inputs": [
            "H",
            "↓",
            "H"
          ],
          "outputs": [
            "pulse"
          ],
          "note": "width ≈ 0.7·R·C"
        },
        {
          "inputs": [
            "H",
            "L",
            "↑"
          ],
          "outputs": [
            "pulse"
          ]
        },
        {
          "inputs": [
            "H",
            "trigger during pulse"
          ],
          "outputs": [
            "unchanged"
          ],
          "note": "not retriggerable"
        },
        {
          "inputs": [
            "L",
            "X",
            "X"
          ],
          "outputs": [
            "L"
          ],
          "note": "clear"
        }
      ]
    }
  },
  {
    "slug": "74ls238",
    "id": "74LS238",
    "kind": "part",
    "category": "logic",
    "subcategory": "Decoder",
    "technology": "TTL (Low-power Schottky)",
    "description": "3‑to‑8 decoder with active‑high outputs",
    "partNumbers": [
      {
        "part": "74LS238",
        "manufacturer": "Generic"
      },
      {
        "part": "SN74LS238",
        "manufacturer": "Texas Instruments"
      },
      {
        "part": "DM74LS238",
        "manufacturer": "Fairchild"
      },
      {
        "part": "DM74LS238",
        "manufacturer": "National Semiconductor"
      },
      {
        "part": "F74LS238",
        "manufacturer": "Fairchild"
      },
      {
        "part": "MC74LS238",
        "manufacturer": "Motorola"
      },
      {
        "part": "MC74LS238",
        "manufacturer": "ON Semiconductor"
      },
      {
        "part": "N74LS238",
        "manufacturer": "Signetics"
      },
      {
        "part": "N74LS238",
        "manufacturer": "Philips"
      },
      {
        "part": "S74LS238",
        "manufacturer": "Signetics"
      },
      {
        "part": "AM74LS238",
        "manufacturer": "AMD"
      },
      {
        "part": "TC74LS238",
        "manufacturer": "Toshiba"
      },
      {
        "part": "HD74LS238",
        "manufacturer": "Hitachi"
      },
      {
        "part": "HD74LS238",
        "manufacturer": "Renesas"
      },
      {
        "part": "UPD74LS238",
        "manufacturer": "NEC"
      },
      {
        "part": "MB74LS238",
        "manufacturer": "Fujitsu"
      },
      {
        "part": "M74LS238",
        "manufacturer": "SGS-Thomson"
      },
      {
        "part": "M74LS238",
        "manufacturer": "STMicroelectronics"
      },
      {
        "part": "RM74LS238",
        "manufacturer": "Raytheon"
      },
      {
        "part": "CD74LS238",
        "manufacturer": "RCA"
      },
      {
        "part": "CD74LS238",
        "manufacturer": "Harris"
      }
    ],
    "era": "1970s-present",
    "pinCount": 16,
    "packages": [
      "DIP-16"
    ],
    "datasheets": [
      {
        "url": "https://www.alldatasheet.com/view.jsp?Searchword=74LS238"
      },
      {
        "url": "https://www.datasheetarchive.com/74LS238-datasheet.html"
      }
    ],
    "replacements": [
      {
        "part": "74HCT238",
        "kind": "drop-in",
        "note": "CMOS, TTL-compatible inputs"
      },
      {
        "part": "74LS138",
        "kind": "functional",
        "note": "active-low sibling"
      }
    ],
    "similarParts": "Similar: 74LS138 (active‑low outputs); choose based on required polarity",
    "commonality": "N",
    "availability": "Surplus/eBay; some distributors",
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
        "source": "hand-authored TTL reference (verify against datasheet)"
      },
      "functionTable": {
        "status": "unconfirmed",
        "confidence": "high",
        "source": "hand-authored from standard TTL function tables"
      },
      "replacements": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "hand-authored replacement guidance"
      }
    },
    "pinout": [
      "A",
      "B",
      "C",
      "/G2A",
      "/G2B",
      "G1",
      "Y7",
      "GND",
      "Y6",
      "Y5",
      "Y4",
      "Y3",
      "Y2",
      "Y1",
      "Y0",
      "VCC"
    ],
    "specs": [
      {
        "label": "Supply voltage",
        "value": "5V"
      },
      {
        "label": "Era",
        "value": "1970s-present"
      },
      {
        "label": "Packages",
        "value": "DIP-16"
      }
    ],
    "howItWorks": "3-to-8 decoder with active-HIGH outputs - the '138 with its output polarity flipped, same three-enable gating (G1 high, /G2A and /G2B low).\n\nFor loads that want a high-true select: enable inputs of peripheral chips, LED indicators, or logic that would otherwise need an inverter after a '138.",
    "functionTable": {
      "inputHeaders": [
        "G1",
        "/G2A+/G2B",
        "CBA"
      ],
      "outputHeaders": [
        "Y0..Y7"
      ],
      "rows": [
        {
          "inputs": [
            "H",
            "L",
            "n"
          ],
          "outputs": [
            "Yn high"
          ],
          "note": "one-hot active-high"
        },
        {
          "inputs": [
            "L",
            "X",
            "X"
          ],
          "outputs": [
            "all low"
          ]
        },
        {
          "inputs": [
            "X",
            "H",
            "X"
          ],
          "outputs": [
            "all low"
          ]
        }
      ]
    }
  },
  {
    "slug": "74ls240",
    "id": "74LS240",
    "kind": "part",
    "category": "logic",
    "subcategory": "Buffer/driver",
    "technology": "TTL (Low-power Schottky)",
    "description": "Octal inverting buffer/line driver, 3‑state outputs",
    "partNumbers": [
      {
        "part": "74LS240",
        "manufacturer": "Generic"
      },
      {
        "part": "SN74LS240",
        "manufacturer": "Texas Instruments"
      },
      {
        "part": "DM74LS240",
        "manufacturer": "Fairchild"
      },
      {
        "part": "DM74LS240",
        "manufacturer": "National Semiconductor"
      },
      {
        "part": "F74LS240",
        "manufacturer": "Fairchild"
      },
      {
        "part": "MC74LS240",
        "manufacturer": "Motorola"
      },
      {
        "part": "MC74LS240",
        "manufacturer": "ON Semiconductor"
      },
      {
        "part": "N74LS240",
        "manufacturer": "Signetics"
      },
      {
        "part": "N74LS240",
        "manufacturer": "Philips"
      },
      {
        "part": "S74LS240",
        "manufacturer": "Signetics"
      },
      {
        "part": "AM74LS240",
        "manufacturer": "AMD"
      },
      {
        "part": "TC74LS240",
        "manufacturer": "Toshiba"
      },
      {
        "part": "HD74LS240",
        "manufacturer": "Hitachi"
      },
      {
        "part": "HD74LS240",
        "manufacturer": "Renesas"
      },
      {
        "part": "UPD74LS240",
        "manufacturer": "NEC"
      },
      {
        "part": "MB74LS240",
        "manufacturer": "Fujitsu"
      },
      {
        "part": "M74LS240",
        "manufacturer": "SGS-Thomson"
      },
      {
        "part": "M74LS240",
        "manufacturer": "STMicroelectronics"
      },
      {
        "part": "RM74LS240",
        "manufacturer": "Raytheon"
      },
      {
        "part": "CD74LS240",
        "manufacturer": "RCA"
      },
      {
        "part": "CD74LS240",
        "manufacturer": "Harris"
      }
    ],
    "era": "1970s-present",
    "pinCount": 20,
    "packages": [
      "DIP-20"
    ],
    "datasheets": [
      {
        "url": "https://www.ti.com/lit/ds/symlink/sn74ls240.pdf"
      },
      {
        "url": "https://www.futurlec.com/74LS/74LS240.shtml"
      },
      {
        "url": "https://www.alldatasheet.com/view.jsp?Searchword=74LS240"
      },
      {
        "url": "https://www.datasheetarchive.com/74LS240-datasheet.html"
      }
    ],
    "replacements": [
      {
        "part": "74HCT240",
        "kind": "drop-in",
        "note": "CMOS, TTL-compatible inputs"
      },
      {
        "part": "74LS244",
        "kind": "functional",
        "note": "non-inverting sibling"
      },
      {
        "part": "74LS540",
        "kind": "functional",
        "note": "inverting with straight-through pinout"
      }
    ],
    "similarParts": "Similar: 74LS244 (non‑inverting), 74LS541 (inverting with different enables)",
    "commonality": "M",
    "availability": "Digi‑Key/Mouser; common bus buffer",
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
        "source": "hand-authored TTL reference (verify against datasheet)"
      },
      "functionTable": {
        "status": "unconfirmed",
        "confidence": "high",
        "source": "hand-authored from standard TTL function tables"
      },
      "replacements": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "hand-authored replacement guidance"
      }
    },
    "pinout": [
      "1OE",
      "1A1",
      "2Y4",
      "1A2",
      "2Y3",
      "1A3",
      "2Y2",
      "1A4",
      "2Y1",
      "GND",
      "2A1",
      "1Y4",
      "2A2",
      "1Y3",
      "2A3",
      "1Y2",
      "2A4",
      "1Y1",
      "2OE",
      "VCC"
    ],
    "specs": [
      {
        "label": "Supply voltage",
        "value": "5V"
      },
      {
        "label": "Era",
        "value": "1970s-present"
      },
      {
        "label": "Packages",
        "value": "DIP-20"
      }
    ],
    "simulatorDeviceId": "74LS240",
    "howItWorks": "Octal INVERTING buffer/line driver with 3-state outputs in two groups of four, each group under its own active-low enable. LS-series line drivers carry beefed output stages and input hysteresis for driving long traces and cables.\n\nThe inverting member of the '240/'241/'244 trio: address/clock distribution where the inversion is absorbed elsewhere, and driving active-low buses from active-high sources.",
    "functionTable": {
      "inputHeaders": [
        "/OE",
        "A"
      ],
      "outputHeaders": [
        "Y"
      ],
      "rows": [
        {
          "inputs": [
            "L",
            "H"
          ],
          "outputs": [
            "L"
          ],
          "note": "inverting"
        },
        {
          "inputs": [
            "L",
            "L"
          ],
          "outputs": [
            "H"
          ]
        },
        {
          "inputs": [
            "H",
            "X"
          ],
          "outputs": [
            "Z"
          ],
          "note": "per 4-bit group"
        }
      ]
    }
  },
  {
    "slug": "74ls241",
    "id": "74LS241",
    "kind": "part",
    "category": "logic",
    "subcategory": "Buffer/driver",
    "technology": "TTL (Low-power Schottky)",
    "description": "Octal inverting buffer/line driver, 3‑state outputs (split enables)",
    "partNumbers": [
      {
        "part": "74LS241",
        "manufacturer": "Generic"
      },
      {
        "part": "SN74LS241",
        "manufacturer": "Texas Instruments"
      },
      {
        "part": "DM74LS241",
        "manufacturer": "Fairchild"
      },
      {
        "part": "DM74LS241",
        "manufacturer": "National Semiconductor"
      },
      {
        "part": "F74LS241",
        "manufacturer": "Fairchild"
      },
      {
        "part": "MC74LS241",
        "manufacturer": "Motorola"
      },
      {
        "part": "MC74LS241",
        "manufacturer": "ON Semiconductor"
      },
      {
        "part": "N74LS241",
        "manufacturer": "Signetics"
      },
      {
        "part": "N74LS241",
        "manufacturer": "Philips"
      },
      {
        "part": "S74LS241",
        "manufacturer": "Signetics"
      },
      {
        "part": "AM74LS241",
        "manufacturer": "AMD"
      },
      {
        "part": "TC74LS241",
        "manufacturer": "Toshiba"
      },
      {
        "part": "HD74LS241",
        "manufacturer": "Hitachi"
      },
      {
        "part": "HD74LS241",
        "manufacturer": "Renesas"
      },
      {
        "part": "UPD74LS241",
        "manufacturer": "NEC"
      },
      {
        "part": "MB74LS241",
        "manufacturer": "Fujitsu"
      },
      {
        "part": "M74LS241",
        "manufacturer": "SGS-Thomson"
      },
      {
        "part": "M74LS241",
        "manufacturer": "STMicroelectronics"
      },
      {
        "part": "RM74LS241",
        "manufacturer": "Raytheon"
      },
      {
        "part": "CD74LS241",
        "manufacturer": "RCA"
      },
      {
        "part": "CD74LS241",
        "manufacturer": "Harris"
      }
    ],
    "era": "1970s-present",
    "pinCount": 20,
    "packages": [
      "DIP-20"
    ],
    "datasheets": [
      {
        "url": "https://www.ti.com/lit/ds/symlink/sn74ls241.pdf"
      },
      {
        "url": "https://www.futurlec.com/74LS/74LS241.shtml"
      },
      {
        "url": "https://www.alldatasheet.com/view.jsp?Searchword=74LS241"
      },
      {
        "url": "https://www.datasheetarchive.com/74LS241-datasheet.html"
      }
    ],
    "replacements": [
      {
        "part": "74HCT241",
        "kind": "drop-in",
        "note": "CMOS, TTL-compatible inputs"
      },
      {
        "part": "74LS244",
        "kind": "functional",
        "note": "both enables active-low"
      },
      {
        "part": "74LS245",
        "kind": "functional",
        "note": "true byte transceiver"
      }
    ],
    "similarParts": "Similar: 74LS240; check enable grouping",
    "commonality": "N",
    "availability": "Surplus/eBay; some distributors",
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
        "source": "hand-authored TTL reference (verify against datasheet)"
      },
      "functionTable": {
        "status": "unconfirmed",
        "confidence": "high",
        "source": "hand-authored from standard TTL function tables"
      },
      "replacements": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "hand-authored replacement guidance"
      }
    },
    "pinout": [
      "1G",
      "1A1",
      "2Y4",
      "1A2",
      "2Y3",
      "1A3",
      "2Y2",
      "1A4",
      "2Y1",
      "GND",
      "2A1",
      "1Y4",
      "2A2",
      "1Y3",
      "2A3",
      "1Y2",
      "2A4",
      "1Y1",
      "2G",
      "VCC"
    ],
    "specs": [
      {
        "label": "Supply voltage",
        "value": "5V"
      },
      {
        "label": "Era",
        "value": "1970s-present"
      },
      {
        "label": "Packages",
        "value": "DIP-20"
      }
    ],
    "simulatorDeviceId": "74LS241",
    "howItWorks": "Octal NON-inverting buffer/line driver, 3-state, with split enables of opposite polarity: one group's enable is active-low, the other's active-HIGH - so one control line can turn one nibble on while the other turns off (the catalog's short description says inverting; the '241 buffers non-inverting - the inverting split-enable part is the '240's family role).\n\nThat opposed-enable trick makes a 4-bit bidirectional transceiver from a single chip: the two groups face opposite directions and one direction signal flips between them.",
    "functionTable": {
      "inputHeaders": [
        "/1G (grp1) / 2G (grp2)",
        "A"
      ],
      "outputHeaders": [
        "Y"
      ],
      "rows": [
        {
          "inputs": [
            "enabled",
            "H"
          ],
          "outputs": [
            "H"
          ],
          "note": "non-inverting"
        },
        {
          "inputs": [
            "enabled",
            "L"
          ],
          "outputs": [
            "L"
          ]
        },
        {
          "inputs": [
            "disabled",
            "X"
          ],
          "outputs": [
            "Z"
          ]
        }
      ]
    }
  },
  {
    "slug": "74ls242",
    "id": "74LS242",
    "kind": "part",
    "category": "logic",
    "subcategory": "Transceiver",
    "technology": "TTL (Low-power Schottky)",
    "description": "Quad Bus Transceiver with Inverting Outputs",
    "partNumbers": [
      {
        "part": "74LS242",
        "manufacturer": "Generic"
      },
      {
        "part": "SN74LS242",
        "manufacturer": "Texas Instruments"
      },
      {
        "part": "DM74LS242",
        "manufacturer": "Fairchild"
      },
      {
        "part": "DM74LS242",
        "manufacturer": "National Semiconductor"
      },
      {
        "part": "F74LS242",
        "manufacturer": "Fairchild"
      },
      {
        "part": "MC74LS242",
        "manufacturer": "Motorola"
      },
      {
        "part": "MC74LS242",
        "manufacturer": "ON Semiconductor"
      },
      {
        "part": "N74LS242",
        "manufacturer": "Signetics"
      },
      {
        "part": "N74LS242",
        "manufacturer": "Philips"
      },
      {
        "part": "S74LS242",
        "manufacturer": "Signetics"
      },
      {
        "part": "AM74LS242",
        "manufacturer": "AMD"
      },
      {
        "part": "TC74LS242",
        "manufacturer": "Toshiba"
      },
      {
        "part": "HD74LS242",
        "manufacturer": "Hitachi"
      },
      {
        "part": "HD74LS242",
        "manufacturer": "Renesas"
      },
      {
        "part": "UPD74LS242",
        "manufacturer": "NEC"
      },
      {
        "part": "MB74LS242",
        "manufacturer": "Fujitsu"
      },
      {
        "part": "M74LS242",
        "manufacturer": "SGS-Thomson"
      },
      {
        "part": "M74LS242",
        "manufacturer": "STMicroelectronics"
      },
      {
        "part": "RM74LS242",
        "manufacturer": "Raytheon"
      },
      {
        "part": "CD74LS242",
        "manufacturer": "RCA"
      },
      {
        "part": "CD74LS242",
        "manufacturer": "Harris"
      }
    ],
    "era": "1970s-present",
    "pinCount": 14,
    "packages": [
      "DIP-14"
    ],
    "datasheets": [
      {
        "url": "https://www.alldatasheet.com/view.jsp?Searchword=74LS242"
      },
      {
        "url": "https://www.datasheetarchive.com/74LS242-datasheet.html"
      }
    ],
    "replacements": [
      {
        "part": "74LS243",
        "kind": "functional",
        "note": "non-inverting quad transceiver"
      },
      {
        "part": "74LS245",
        "kind": "functional",
        "note": "octal non-inverting transceiver"
      }
    ],
    "commonality": "N",
    "availability": "Check distributors",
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
        "source": "hand-authored TTL reference (verify against datasheet)"
      },
      "replacements": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "hand-authored replacement guidance"
      }
    },
    "pinout": [
      "GAB",
      "A1",
      "A2",
      "A3",
      "A4",
      "NC",
      "GND",
      "NC",
      "B4",
      "B3",
      "B2",
      "B1",
      "GBA",
      "VCC"
    ],
    "specs": [
      {
        "label": "Supply voltage",
        "value": "5V"
      },
      {
        "label": "Era",
        "value": "1970s-present"
      },
      {
        "label": "Packages",
        "value": "DIP-14"
      }
    ],
    "simulatorDeviceId": "74LS242",
    "howItWorks": "Quad INVERTING bus transceiver: four bidirectional lines, direction set by two enables of opposite polarity driving the two facing buffer sets; data crosses inverted.\n\nNiche next to the '243/'245; used where the bus polarity flips anyway. Never enable both directions at once."
  },
  {
    "slug": "74ls243",
    "id": "74LS243",
    "kind": "part",
    "category": "logic",
    "subcategory": "Transceiver",
    "technology": "TTL (Low-power Schottky)",
    "description": "Quad Bus Transceiver with Non-Inverting Outputs",
    "partNumbers": [
      {
        "part": "74LS243",
        "manufacturer": "Generic"
      },
      {
        "part": "SN74LS243",
        "manufacturer": "Texas Instruments"
      },
      {
        "part": "DM74LS243",
        "manufacturer": "Fairchild"
      },
      {
        "part": "DM74LS243",
        "manufacturer": "National Semiconductor"
      },
      {
        "part": "F74LS243",
        "manufacturer": "Fairchild"
      },
      {
        "part": "MC74LS243",
        "manufacturer": "Motorola"
      },
      {
        "part": "MC74LS243",
        "manufacturer": "ON Semiconductor"
      },
      {
        "part": "N74LS243",
        "manufacturer": "Signetics"
      },
      {
        "part": "N74LS243",
        "manufacturer": "Philips"
      },
      {
        "part": "S74LS243",
        "manufacturer": "Signetics"
      },
      {
        "part": "AM74LS243",
        "manufacturer": "AMD"
      },
      {
        "part": "TC74LS243",
        "manufacturer": "Toshiba"
      },
      {
        "part": "HD74LS243",
        "manufacturer": "Hitachi"
      },
      {
        "part": "HD74LS243",
        "manufacturer": "Renesas"
      },
      {
        "part": "UPD74LS243",
        "manufacturer": "NEC"
      },
      {
        "part": "MB74LS243",
        "manufacturer": "Fujitsu"
      },
      {
        "part": "M74LS243",
        "manufacturer": "SGS-Thomson"
      },
      {
        "part": "M74LS243",
        "manufacturer": "STMicroelectronics"
      },
      {
        "part": "RM74LS243",
        "manufacturer": "Raytheon"
      },
      {
        "part": "CD74LS243",
        "manufacturer": "RCA"
      },
      {
        "part": "CD74LS243",
        "manufacturer": "Harris"
      }
    ],
    "era": "1970s-present",
    "pinCount": 14,
    "packages": [
      "DIP-14"
    ],
    "datasheets": [
      {
        "url": "https://www.ti.com/lit/ds/symlink/sn74ls243.pdf"
      },
      {
        "url": "https://www.futurlec.com/74LS/74LS243.shtml"
      },
      {
        "url": "https://www.alldatasheet.com/view.jsp?Searchword=74LS243"
      },
      {
        "url": "https://www.datasheetarchive.com/74LS243-datasheet.html"
      }
    ],
    "replacements": [
      {
        "part": "74LS245",
        "kind": "functional",
        "note": "octal version with clean DIR+/OE control"
      },
      {
        "part": "74HCT243",
        "kind": "drop-in",
        "note": "CMOS version where available"
      }
    ],
    "commonality": "N",
    "availability": "Check distributors",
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
        "source": "hand-authored TTL reference (verify against datasheet)"
      },
      "replacements": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "hand-authored replacement guidance"
      }
    },
    "pinout": [
      "GAB",
      "A1",
      "A2",
      "A3",
      "A4",
      "NC",
      "GND",
      "NC",
      "B4",
      "B3",
      "B2",
      "B1",
      "GBA",
      "VCC"
    ],
    "specs": [
      {
        "label": "Supply voltage",
        "value": "5V"
      },
      {
        "label": "Era",
        "value": "1970s-present"
      },
      {
        "label": "Packages",
        "value": "DIP-14"
      }
    ],
    "simulatorDeviceId": "74LS243",
    "howItWorks": "Quad NON-inverting bus transceiver: four bidirectional lines with separate enable pins for each direction (assert exactly one).\n\nA nibble-wide '245; handy where only four bus bits cross a boundary. Enabling both directions simultaneously latches the lines - avoid."
  },
  {
    "slug": "74ls244",
    "id": "74LS244",
    "kind": "part",
    "category": "logic",
    "subcategory": "Buffer/driver",
    "technology": "TTL (Low-power Schottky)",
    "description": "Octal non‑inverting buffer/line driver, 3‑state outputs",
    "partNumbers": [
      {
        "part": "74LS244",
        "manufacturer": "Generic"
      },
      {
        "part": "SN74LS244",
        "manufacturer": "Texas Instruments"
      },
      {
        "part": "DM74LS244",
        "manufacturer": "Fairchild"
      },
      {
        "part": "DM74LS244",
        "manufacturer": "National Semiconductor"
      },
      {
        "part": "F74LS244",
        "manufacturer": "Fairchild"
      },
      {
        "part": "MC74LS244",
        "manufacturer": "Motorola"
      },
      {
        "part": "MC74LS244",
        "manufacturer": "ON Semiconductor"
      },
      {
        "part": "N74LS244",
        "manufacturer": "Signetics"
      },
      {
        "part": "N74LS244",
        "manufacturer": "Philips"
      },
      {
        "part": "S74LS244",
        "manufacturer": "Signetics"
      },
      {
        "part": "AM74LS244",
        "manufacturer": "AMD"
      },
      {
        "part": "TC74LS244",
        "manufacturer": "Toshiba"
      },
      {
        "part": "HD74LS244",
        "manufacturer": "Hitachi"
      },
      {
        "part": "HD74LS244",
        "manufacturer": "Renesas"
      },
      {
        "part": "UPD74LS244",
        "manufacturer": "NEC"
      },
      {
        "part": "MB74LS244",
        "manufacturer": "Fujitsu"
      },
      {
        "part": "M74LS244",
        "manufacturer": "SGS-Thomson"
      },
      {
        "part": "M74LS244",
        "manufacturer": "STMicroelectronics"
      },
      {
        "part": "RM74LS244",
        "manufacturer": "Raytheon"
      },
      {
        "part": "CD74LS244",
        "manufacturer": "RCA"
      },
      {
        "part": "CD74LS244",
        "manufacturer": "Harris"
      }
    ],
    "era": "1970s-present",
    "pinCount": 20,
    "packages": [
      "DIP-20"
    ],
    "datasheets": [
      {
        "url": "https://www.ti.com/lit/ds/symlink/sn74ls244.pdf"
      },
      {
        "url": "https://www.futurlec.com/74LS/74LS244.shtml"
      },
      {
        "url": "https://www.alldatasheet.com/view.jsp?Searchword=74LS244"
      },
      {
        "url": "https://www.datasheetarchive.com/74LS244-datasheet.html"
      }
    ],
    "replacements": [
      {
        "part": "74HCT244",
        "kind": "drop-in",
        "note": "CMOS, TTL-compatible inputs"
      },
      {
        "part": "74LS541",
        "kind": "functional",
        "note": "same function, straight-through pinout, single-side enables"
      },
      {
        "part": "74LS240",
        "kind": "functional",
        "note": "inverting sibling"
      }
    ],
    "similarParts": "Similar: 74LS240 (inverting), 74LS245 (bidirectional transceiver)",
    "commonality": "Y",
    "availability": "Digi‑Key/Mouser; very common bus buffer",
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
        "source": "hand-authored TTL reference (verify against datasheet)"
      },
      "functionTable": {
        "status": "unconfirmed",
        "confidence": "high",
        "source": "hand-authored from standard TTL function tables"
      },
      "replacements": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "hand-authored replacement guidance"
      }
    },
    "pinout": [
      "1G",
      "1A1",
      "2Y4",
      "1A2",
      "2Y3",
      "1A3",
      "2Y2",
      "1A4",
      "2Y1",
      "GND",
      "2A1",
      "1Y4",
      "2A2",
      "1Y3",
      "2A3",
      "1Y2",
      "2A4",
      "1Y1",
      "2G",
      "VCC"
    ],
    "specs": [
      {
        "label": "Supply voltage",
        "value": "5V"
      },
      {
        "label": "Era",
        "value": "1970s-present"
      },
      {
        "label": "Packages",
        "value": "DIP-20"
      }
    ],
    "simulatorDeviceId": "74LS244",
    "howItWorks": "The standard octal non-inverting buffer/line driver: two 4-bit groups with active-low enables, 3-state outputs, line-driver output stages and input hysteresis.\n\nEverywhere in 8-bit systems: address bus buffering off the CPU, read-side data paths, joystick/keyboard port isolation, driving LED bars. Tie both enables together for a byte-wide switch, or use the halves independently.",
    "functionTable": {
      "inputHeaders": [
        "/OE",
        "A"
      ],
      "outputHeaders": [
        "Y"
      ],
      "rows": [
        {
          "inputs": [
            "L",
            "H"
          ],
          "outputs": [
            "H"
          ]
        },
        {
          "inputs": [
            "L",
            "L"
          ],
          "outputs": [
            "L"
          ]
        },
        {
          "inputs": [
            "H",
            "X"
          ],
          "outputs": [
            "Z"
          ],
          "note": "per 4-bit group"
        }
      ]
    }
  },
  {
    "slug": "74ls245",
    "id": "74LS245",
    "kind": "part",
    "category": "logic",
    "subcategory": "Transceiver",
    "technology": "TTL (Low-power Schottky)",
    "description": "Octal bidirectional bus transceiver, 3‑state outputs",
    "partNumbers": [
      {
        "part": "74LS245",
        "manufacturer": "Generic"
      },
      {
        "part": "SN74LS245",
        "manufacturer": "Texas Instruments"
      },
      {
        "part": "DM74LS245",
        "manufacturer": "Fairchild"
      },
      {
        "part": "DM74LS245",
        "manufacturer": "National Semiconductor"
      },
      {
        "part": "F74LS245",
        "manufacturer": "Fairchild"
      },
      {
        "part": "MC74LS245",
        "manufacturer": "Motorola"
      },
      {
        "part": "MC74LS245",
        "manufacturer": "ON Semiconductor"
      },
      {
        "part": "N74LS245",
        "manufacturer": "Signetics"
      },
      {
        "part": "N74LS245",
        "manufacturer": "Philips"
      },
      {
        "part": "S74LS245",
        "manufacturer": "Signetics"
      },
      {
        "part": "AM74LS245",
        "manufacturer": "AMD"
      },
      {
        "part": "TC74LS245",
        "manufacturer": "Toshiba"
      },
      {
        "part": "HD74LS245",
        "manufacturer": "Hitachi"
      },
      {
        "part": "HD74LS245",
        "manufacturer": "Renesas"
      },
      {
        "part": "UPD74LS245",
        "manufacturer": "NEC"
      },
      {
        "part": "MB74LS245",
        "manufacturer": "Fujitsu"
      },
      {
        "part": "M74LS245",
        "manufacturer": "SGS-Thomson"
      },
      {
        "part": "M74LS245",
        "manufacturer": "STMicroelectronics"
      },
      {
        "part": "RM74LS245",
        "manufacturer": "Raytheon"
      },
      {
        "part": "CD74LS245",
        "manufacturer": "RCA"
      },
      {
        "part": "CD74LS245",
        "manufacturer": "Harris"
      }
    ],
    "era": "1970s-present",
    "pinCount": 20,
    "packages": [
      "DIP-20"
    ],
    "datasheets": [
      {
        "url": "https://www.ti.com/lit/ds/symlink/sn74ls245.pdf"
      },
      {
        "url": "https://www.futurlec.com/74LS/74LS245.shtml"
      },
      {
        "url": "https://www.alldatasheet.com/view.jsp?Searchword=74LS245"
      },
      {
        "url": "https://www.datasheetarchive.com/74LS245-datasheet.html"
      }
    ],
    "replacements": [
      {
        "part": "74HCT245",
        "kind": "drop-in",
        "note": "CMOS, TTL-compatible inputs - the standard modern swap"
      },
      {
        "part": "74LS645",
        "kind": "drop-in",
        "note": "same transceiver, slightly different drive spec"
      }
    ],
    "similarParts": "Similar: 74LS244 (one‑way), 74LS640/641 (inverting/transceiver variants)",
    "commonality": "Y",
    "availability": "Digi‑Key/Mouser; common on 8‑bit buses",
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
        "source": "hand-authored TTL reference (verify against datasheet)"
      },
      "functionTable": {
        "status": "unconfirmed",
        "confidence": "high",
        "source": "hand-authored from standard TTL function tables"
      },
      "replacements": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "hand-authored replacement guidance"
      }
    },
    "pinout": [
      "DIR",
      "A1",
      "A2",
      "A3",
      "A4",
      "A5",
      "A6",
      "A7",
      "A8",
      "GND",
      "B8",
      "B7",
      "B6",
      "B5",
      "B4",
      "B3",
      "B2",
      "B1",
      "OE",
      "VCC"
    ],
    "specs": [
      {
        "label": "Supply voltage",
        "value": "5V"
      },
      {
        "label": "Era",
        "value": "1970s-present"
      },
      {
        "label": "Packages",
        "value": "DIP-20"
      }
    ],
    "simulatorDeviceId": "74LS245",
    "howItWorks": "THE octal bidirectional bus transceiver: eight lines pass either direction, chosen by the DIR pin, with a master active-low /OE floating both sides. Internally two facing 3-state buffers per bit with line-driver muscle.\n\nSits between a CPU's data bus and everything else in nearly every 8-bit machine: DIR from the read/write logic, /OE from the board select. Isolation plus drive in one 20-pin part.",
    "functionTable": {
      "inputHeaders": [
        "/OE",
        "DIR"
      ],
      "outputHeaders": [
        "transfer"
      ],
      "rows": [
        {
          "inputs": [
            "L",
            "H"
          ],
          "outputs": [
            "A → B"
          ]
        },
        {
          "inputs": [
            "L",
            "L"
          ],
          "outputs": [
            "B → A"
          ]
        },
        {
          "inputs": [
            "H",
            "X"
          ],
          "outputs": [
            "both sides Z"
          ]
        }
      ]
    }
  },
  {
    "slug": "74ls247",
    "id": "74LS247",
    "kind": "part",
    "category": "logic",
    "subcategory": "Decoder",
    "technology": "TTL (Low-power Schottky)",
    "description": "BCD to 7-Segment Decoder (15V Open Collector)",
    "partNumbers": [
      {
        "part": "74LS247",
        "manufacturer": "Generic"
      },
      {
        "part": "SN74LS247",
        "manufacturer": "Texas Instruments"
      },
      {
        "part": "DM74LS247",
        "manufacturer": "Fairchild"
      },
      {
        "part": "DM74LS247",
        "manufacturer": "National Semiconductor"
      },
      {
        "part": "F74LS247",
        "manufacturer": "Fairchild"
      },
      {
        "part": "MC74LS247",
        "manufacturer": "Motorola"
      },
      {
        "part": "MC74LS247",
        "manufacturer": "ON Semiconductor"
      },
      {
        "part": "N74LS247",
        "manufacturer": "Signetics"
      },
      {
        "part": "N74LS247",
        "manufacturer": "Philips"
      },
      {
        "part": "S74LS247",
        "manufacturer": "Signetics"
      },
      {
        "part": "AM74LS247",
        "manufacturer": "AMD"
      },
      {
        "part": "TC74LS247",
        "manufacturer": "Toshiba"
      },
      {
        "part": "HD74LS247",
        "manufacturer": "Hitachi"
      },
      {
        "part": "HD74LS247",
        "manufacturer": "Renesas"
      },
      {
        "part": "UPD74LS247",
        "manufacturer": "NEC"
      },
      {
        "part": "MB74LS247",
        "manufacturer": "Fujitsu"
      },
      {
        "part": "M74LS247",
        "manufacturer": "SGS-Thomson"
      },
      {
        "part": "M74LS247",
        "manufacturer": "STMicroelectronics"
      },
      {
        "part": "RM74LS247",
        "manufacturer": "Raytheon"
      },
      {
        "part": "CD74LS247",
        "manufacturer": "RCA"
      },
      {
        "part": "CD74LS247",
        "manufacturer": "Harris"
      }
    ],
    "era": "1970s-present",
    "pinCount": 16,
    "packages": [
      "DIP-16"
    ],
    "datasheets": [
      {
        "url": "https://www.ti.com/lit/ds/symlink/sn74ls247.pdf"
      },
      {
        "url": "https://www.futurlec.com/74LS/74LS247.shtml"
      },
      {
        "url": "https://www.alldatasheet.com/view.jsp?Searchword=74LS247"
      },
      {
        "url": "https://www.datasheetarchive.com/74LS247-datasheet.html"
      }
    ],
    "replacements": [
      {
        "part": "74LS47",
        "kind": "drop-in",
        "note": "the common sibling (tail-less 6/9 glyphs)"
      }
    ],
    "commonality": "N",
    "availability": "Check distributors",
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
        "source": "hand-authored TTL reference (verify against datasheet)"
      },
      "replacements": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "hand-authored replacement guidance"
      }
    },
    "pinout": [
      "B",
      "C",
      "LT",
      "BI/RBO",
      "RBI",
      "D",
      "A",
      "GND",
      "e",
      "d",
      "c",
      "b",
      "a",
      "g",
      "f",
      "VCC"
    ],
    "specs": [
      {
        "label": "Supply voltage",
        "value": "5V"
      },
      {
        "label": "Era",
        "value": "1970s-present"
      },
      {
        "label": "Packages",
        "value": "DIP-16"
      }
    ],
    "simulatorDeviceId": "74LS247",
    "howItWorks": "BCD-to-7-segment decoder/driver, '47 family with 15 V open-collector outputs and the same lamp-test/blanking/ripple-blanking controls; the visible difference is the glyph style (6 and 9 gain tails).\n\nDrives common-anode displays; segment current comes from the display supply through external resistors."
  },
  {
    "slug": "74ls248",
    "id": "74LS248",
    "kind": "part",
    "category": "logic",
    "subcategory": "Decoder",
    "technology": "TTL (Low-power Schottky)",
    "description": "BCD to 7-Segment Decoder (Internal Pull-Up Resistors)",
    "partNumbers": [
      {
        "part": "74LS248",
        "manufacturer": "Generic"
      },
      {
        "part": "SN74LS248",
        "manufacturer": "Texas Instruments"
      },
      {
        "part": "DM74LS248",
        "manufacturer": "Fairchild"
      },
      {
        "part": "DM74LS248",
        "manufacturer": "National Semiconductor"
      },
      {
        "part": "F74LS248",
        "manufacturer": "Fairchild"
      },
      {
        "part": "MC74LS248",
        "manufacturer": "Motorola"
      },
      {
        "part": "MC74LS248",
        "manufacturer": "ON Semiconductor"
      },
      {
        "part": "N74LS248",
        "manufacturer": "Signetics"
      },
      {
        "part": "N74LS248",
        "manufacturer": "Philips"
      },
      {
        "part": "S74LS248",
        "manufacturer": "Signetics"
      },
      {
        "part": "AM74LS248",
        "manufacturer": "AMD"
      },
      {
        "part": "TC74LS248",
        "manufacturer": "Toshiba"
      },
      {
        "part": "HD74LS248",
        "manufacturer": "Hitachi"
      },
      {
        "part": "HD74LS248",
        "manufacturer": "Renesas"
      },
      {
        "part": "UPD74LS248",
        "manufacturer": "NEC"
      },
      {
        "part": "MB74LS248",
        "manufacturer": "Fujitsu"
      },
      {
        "part": "M74LS248",
        "manufacturer": "SGS-Thomson"
      },
      {
        "part": "M74LS248",
        "manufacturer": "STMicroelectronics"
      },
      {
        "part": "RM74LS248",
        "manufacturer": "Raytheon"
      },
      {
        "part": "CD74LS248",
        "manufacturer": "RCA"
      },
      {
        "part": "CD74LS248",
        "manufacturer": "Harris"
      }
    ],
    "era": "1970s-present",
    "pinCount": 16,
    "packages": [
      "DIP-16"
    ],
    "datasheets": [
      {
        "url": "https://www.alldatasheet.com/view.jsp?Searchword=74LS248"
      },
      {
        "url": "https://www.datasheetarchive.com/74LS248-datasheet.html"
      }
    ],
    "replacements": [
      {
        "part": "74LS48",
        "kind": "drop-in",
        "note": "near-identical common-cathode decoder"
      },
      {
        "part": "CD4511",
        "kind": "modern",
        "note": "higher-drive CMOS replacement"
      }
    ],
    "commonality": "N",
    "availability": "Check distributors",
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
        "source": "hand-authored TTL reference (verify against datasheet)"
      },
      "replacements": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "hand-authored replacement guidance"
      }
    },
    "pinout": [
      "B",
      "C",
      "LT",
      "BI/RBO",
      "RBI",
      "D",
      "A",
      "GND",
      "e",
      "d",
      "c",
      "b",
      "a",
      "g",
      "f",
      "VCC"
    ],
    "specs": [
      {
        "label": "Supply voltage",
        "value": "5V"
      },
      {
        "label": "Era",
        "value": "1970s-present"
      },
      {
        "label": "Packages",
        "value": "DIP-16"
      }
    ],
    "simulatorDeviceId": "74LS248",
    "howItWorks": "BCD-to-7-segment decoder with active-high outputs and internal 2 kΩ pull-ups - the '48's sibling for common-cathode displays, sourcing modest segment current directly.\n\nSame auxiliary controls (lamp test, blanking, ripple blanking); same drive limitation - bright displays want buffers."
  },
  {
    "slug": "74ls251",
    "id": "74LS251",
    "kind": "part",
    "category": "logic",
    "subcategory": "Mux",
    "technology": "TTL (Low-power Schottky)",
    "description": "8‑to‑1 multiplexer with 3‑state outputs",
    "partNumbers": [
      {
        "part": "74LS251",
        "manufacturer": "Generic"
      },
      {
        "part": "SN74LS251",
        "manufacturer": "Texas Instruments"
      },
      {
        "part": "DM74LS251",
        "manufacturer": "Fairchild"
      },
      {
        "part": "DM74LS251",
        "manufacturer": "National Semiconductor"
      },
      {
        "part": "F74LS251",
        "manufacturer": "Fairchild"
      },
      {
        "part": "MC74LS251",
        "manufacturer": "Motorola"
      },
      {
        "part": "MC74LS251",
        "manufacturer": "ON Semiconductor"
      },
      {
        "part": "N74LS251",
        "manufacturer": "Signetics"
      },
      {
        "part": "N74LS251",
        "manufacturer": "Philips"
      },
      {
        "part": "S74LS251",
        "manufacturer": "Signetics"
      },
      {
        "part": "AM74LS251",
        "manufacturer": "AMD"
      },
      {
        "part": "TC74LS251",
        "manufacturer": "Toshiba"
      },
      {
        "part": "HD74LS251",
        "manufacturer": "Hitachi"
      },
      {
        "part": "HD74LS251",
        "manufacturer": "Renesas"
      },
      {
        "part": "UPD74LS251",
        "manufacturer": "NEC"
      },
      {
        "part": "MB74LS251",
        "manufacturer": "Fujitsu"
      },
      {
        "part": "M74LS251",
        "manufacturer": "SGS-Thomson"
      },
      {
        "part": "M74LS251",
        "manufacturer": "STMicroelectronics"
      },
      {
        "part": "RM74LS251",
        "manufacturer": "Raytheon"
      },
      {
        "part": "CD74LS251",
        "manufacturer": "RCA"
      },
      {
        "part": "CD74LS251",
        "manufacturer": "Harris"
      }
    ],
    "era": "1970s-present",
    "pinCount": 16,
    "packages": [
      "DIP-16"
    ],
    "datasheets": [
      {
        "url": "https://www.ti.com/lit/ds/symlink/sn74ls251.pdf"
      },
      {
        "url": "https://www.futurlec.com/74LS/74LS251.shtml"
      },
      {
        "url": "https://www.alldatasheet.com/view.jsp?Searchword=74LS251"
      },
      {
        "url": "https://www.datasheetarchive.com/74LS251-datasheet.html"
      }
    ],
    "replacements": [
      {
        "part": "74HCT251",
        "kind": "drop-in",
        "note": "CMOS, TTL-compatible inputs"
      },
      {
        "part": "74LS151",
        "kind": "functional",
        "note": "always-driven outputs"
      }
    ],
    "similarParts": "Similar: 74LS151 (non‑3‑state), 74LS257 (quad 2‑to‑1 3‑state)",
    "commonality": "N",
    "availability": "Surplus/eBay; some distributors",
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
        "source": "hand-authored TTL reference (verify against datasheet)"
      },
      "functionTable": {
        "status": "unconfirmed",
        "confidence": "high",
        "source": "hand-authored from standard TTL function tables"
      },
      "replacements": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "hand-authored replacement guidance"
      }
    },
    "pinout": [
      "D3",
      "D2",
      "D1",
      "D0",
      "Y",
      "W",
      "G",
      "GND",
      "C",
      "B",
      "A",
      "D7",
      "D6",
      "D5",
      "D4",
      "VCC"
    ],
    "specs": [
      {
        "label": "Supply voltage",
        "value": "5V"
      },
      {
        "label": "Era",
        "value": "1970s-present"
      },
      {
        "label": "Packages",
        "value": "DIP-16"
      }
    ],
    "simulatorDeviceId": "74LS251",
    "howItWorks": "8-to-1 multiplexer with 3-state true and inverted outputs: the '151 for buses - output-enable high floats both Y and W, so several '251s can share one line, each enabled by its own decode.\n\nBuilds wide selector trees directly onto a bus: sixteen-plus sources onto one wire with no OR gates, just one '251 per byte-group and decoded enables.",
    "functionTable": {
      "inputHeaders": [
        "/OE",
        "CBA"
      ],
      "outputHeaders": [
        "Y",
        "W"
      ],
      "rows": [
        {
          "inputs": [
            "H",
            "X"
          ],
          "outputs": [
            "Z",
            "Z"
          ],
          "note": "floating"
        },
        {
          "inputs": [
            "L",
            "n"
          ],
          "outputs": [
            "Dn",
            "/Dn"
          ]
        }
      ]
    }
  },
  {
    "slug": "74ls253",
    "id": "74LS253",
    "kind": "part",
    "category": "logic",
    "subcategory": "Mux",
    "technology": "TTL (Low-power Schottky)",
    "description": "Dual 4-to-1 Data Selector/Multiplexer with Tri-State",
    "partNumbers": [
      {
        "part": "74LS253",
        "manufacturer": "Generic"
      },
      {
        "part": "SN74LS253",
        "manufacturer": "Texas Instruments"
      },
      {
        "part": "DM74LS253",
        "manufacturer": "Fairchild"
      },
      {
        "part": "DM74LS253",
        "manufacturer": "National Semiconductor"
      },
      {
        "part": "F74LS253",
        "manufacturer": "Fairchild"
      },
      {
        "part": "MC74LS253",
        "manufacturer": "Motorola"
      },
      {
        "part": "MC74LS253",
        "manufacturer": "ON Semiconductor"
      },
      {
        "part": "N74LS253",
        "manufacturer": "Signetics"
      },
      {
        "part": "N74LS253",
        "manufacturer": "Philips"
      },
      {
        "part": "S74LS253",
        "manufacturer": "Signetics"
      },
      {
        "part": "AM74LS253",
        "manufacturer": "AMD"
      },
      {
        "part": "TC74LS253",
        "manufacturer": "Toshiba"
      },
      {
        "part": "HD74LS253",
        "manufacturer": "Hitachi"
      },
      {
        "part": "HD74LS253",
        "manufacturer": "Renesas"
      },
      {
        "part": "UPD74LS253",
        "manufacturer": "NEC"
      },
      {
        "part": "MB74LS253",
        "manufacturer": "Fujitsu"
      },
      {
        "part": "M74LS253",
        "manufacturer": "SGS-Thomson"
      },
      {
        "part": "M74LS253",
        "manufacturer": "STMicroelectronics"
      },
      {
        "part": "RM74LS253",
        "manufacturer": "Raytheon"
      },
      {
        "part": "CD74LS253",
        "manufacturer": "RCA"
      },
      {
        "part": "CD74LS253",
        "manufacturer": "Harris"
      }
    ],
    "era": "1970s-present",
    "pinCount": 16,
    "packages": [
      "DIP-16"
    ],
    "datasheets": [
      {
        "url": "https://www.ti.com/lit/ds/symlink/sn74ls253.pdf"
      },
      {
        "url": "https://www.futurlec.com/74LS/74LS253.shtml"
      },
      {
        "url": "https://www.alldatasheet.com/view.jsp?Searchword=74LS253"
      },
      {
        "url": "https://www.datasheetarchive.com/74LS253-datasheet.html"
      }
    ],
    "replacements": [
      {
        "part": "74HCT253",
        "kind": "drop-in",
        "note": "CMOS, TTL-compatible inputs"
      },
      {
        "part": "74LS153",
        "kind": "functional",
        "note": "always-driven outputs"
      },
      {
        "part": "74LS353",
        "kind": "functional",
        "note": "inverting 3-state sibling"
      }
    ],
    "commonality": "N",
    "availability": "Check distributors",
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
        "source": "hand-authored TTL reference (verify against datasheet)"
      },
      "functionTable": {
        "status": "unconfirmed",
        "confidence": "high",
        "source": "hand-authored from standard TTL function tables"
      },
      "replacements": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "hand-authored replacement guidance"
      }
    },
    "pinout": [
      "1G",
      "B",
      "1C3",
      "1C2",
      "1C1",
      "1C0",
      "1Y",
      "GND",
      "2Y",
      "2C0",
      "2C1",
      "2C2",
      "2C3",
      "A",
      "2G",
      "VCC"
    ],
    "specs": [
      {
        "label": "Supply voltage",
        "value": "5V"
      },
      {
        "label": "Era",
        "value": "1970s-present"
      },
      {
        "label": "Packages",
        "value": "DIP-16"
      }
    ],
    "simulatorDeviceId": "74LS253",
    "howItWorks": "Dual 4-to-1 multiplexer with 3-state outputs: '153 selection with per-half output enables that float the outputs for bus sharing.\n\nTwo bus bits selected from four sources each, or cascaded into wider bus muxes without combining gates.",
    "functionTable": {
      "inputHeaders": [
        "/OE",
        "B A"
      ],
      "outputHeaders": [
        "Y"
      ],
      "rows": [
        {
          "inputs": [
            "H",
            "X"
          ],
          "outputs": [
            "Z"
          ],
          "note": "per half"
        },
        {
          "inputs": [
            "L",
            "n"
          ],
          "outputs": [
            "Cn"
          ]
        }
      ]
    }
  },
  {
    "slug": "74ls257",
    "id": "74LS257",
    "kind": "part",
    "category": "logic",
    "subcategory": "Mux/bus",
    "technology": "TTL (Low-power Schottky)",
    "description": "Quad 2‑to‑1 multiplexer with 3‑state outputs",
    "partNumbers": [
      {
        "part": "74LS257",
        "manufacturer": "Generic"
      },
      {
        "part": "SN74LS257",
        "manufacturer": "Texas Instruments"
      },
      {
        "part": "DM74LS257",
        "manufacturer": "Fairchild"
      },
      {
        "part": "DM74LS257",
        "manufacturer": "National Semiconductor"
      },
      {
        "part": "F74LS257",
        "manufacturer": "Fairchild"
      },
      {
        "part": "MC74LS257",
        "manufacturer": "Motorola"
      },
      {
        "part": "MC74LS257",
        "manufacturer": "ON Semiconductor"
      },
      {
        "part": "N74LS257",
        "manufacturer": "Signetics"
      },
      {
        "part": "N74LS257",
        "manufacturer": "Philips"
      },
      {
        "part": "S74LS257",
        "manufacturer": "Signetics"
      },
      {
        "part": "AM74LS257",
        "manufacturer": "AMD"
      },
      {
        "part": "TC74LS257",
        "manufacturer": "Toshiba"
      },
      {
        "part": "HD74LS257",
        "manufacturer": "Hitachi"
      },
      {
        "part": "HD74LS257",
        "manufacturer": "Renesas"
      },
      {
        "part": "UPD74LS257",
        "manufacturer": "NEC"
      },
      {
        "part": "MB74LS257",
        "manufacturer": "Fujitsu"
      },
      {
        "part": "M74LS257",
        "manufacturer": "SGS-Thomson"
      },
      {
        "part": "M74LS257",
        "manufacturer": "STMicroelectronics"
      },
      {
        "part": "RM74LS257",
        "manufacturer": "Raytheon"
      },
      {
        "part": "CD74LS257",
        "manufacturer": "RCA"
      },
      {
        "part": "CD74LS257",
        "manufacturer": "Harris"
      }
    ],
    "era": "1970s-present",
    "pinCount": 16,
    "packages": [
      "DIP-16"
    ],
    "datasheets": [
      {
        "url": "https://www.futurlec.com/74LS/74LS257.shtml"
      },
      {
        "url": "https://www.alldatasheet.com/view.jsp?Searchword=74LS257"
      },
      {
        "url": "https://www.datasheetarchive.com/74LS257-datasheet.html"
      }
    ],
    "replacements": [
      {
        "part": "74HCT257",
        "kind": "drop-in",
        "note": "CMOS, TTL-compatible inputs"
      },
      {
        "part": "74LS157",
        "kind": "functional",
        "note": "always-driven outputs"
      },
      {
        "part": "74LS258",
        "kind": "functional",
        "note": "inverting 3-state sibling"
      }
    ],
    "similarParts": "Similar: 74LS157 (no 3‑state), used for bus sharing",
    "commonality": "M",
    "availability": "Digi‑Key/Mouser",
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
        "source": "hand-authored TTL reference (verify against datasheet)"
      },
      "functionTable": {
        "status": "unconfirmed",
        "confidence": "high",
        "source": "hand-authored from standard TTL function tables"
      },
      "replacements": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "hand-authored replacement guidance"
      }
    },
    "pinout": [
      "S",
      "1A",
      "1B",
      "1Y",
      "2A",
      "2B",
      "2Y",
      "GND",
      "3Y",
      "3B",
      "3A",
      "4Y",
      "4B",
      "4A",
      "G",
      "VCC"
    ],
    "specs": [
      {
        "label": "Supply voltage",
        "value": "5V"
      },
      {
        "label": "Era",
        "value": "1970s-present"
      },
      {
        "label": "Packages",
        "value": "DIP-16"
      }
    ],
    "simulatorDeviceId": "74LS257",
    "howItWorks": "Quad 2-to-1 multiplexer with 3-state outputs: '157 selection plus an output-enable that floats all four outputs.\n\nThe bus-side nibble switch - two address or data sources multiplexed straight onto a bus, with the enable doubling as the bus-grant. DRAM addressing and shared-bus video/CPU access are its home turf.",
    "functionTable": {
      "inputHeaders": [
        "/OE",
        "SEL"
      ],
      "outputHeaders": [
        "Y (×4)"
      ],
      "rows": [
        {
          "inputs": [
            "H",
            "X"
          ],
          "outputs": [
            "Z"
          ],
          "note": "floating"
        },
        {
          "inputs": [
            "L",
            "L"
          ],
          "outputs": [
            "A"
          ]
        },
        {
          "inputs": [
            "L",
            "H"
          ],
          "outputs": [
            "B"
          ]
        }
      ]
    }
  },
  {
    "slug": "74ls258",
    "id": "74LS258",
    "kind": "part",
    "category": "logic",
    "subcategory": "Mux",
    "technology": "TTL (Low-power Schottky)",
    "description": "Quad 2-to-1 Data Selector/Multiplexer with Tri-State Inverted Outputs",
    "partNumbers": [
      {
        "part": "74LS258",
        "manufacturer": "Generic"
      },
      {
        "part": "SN74LS258",
        "manufacturer": "Texas Instruments"
      },
      {
        "part": "DM74LS258",
        "manufacturer": "Fairchild"
      },
      {
        "part": "DM74LS258",
        "manufacturer": "National Semiconductor"
      },
      {
        "part": "F74LS258",
        "manufacturer": "Fairchild"
      },
      {
        "part": "MC74LS258",
        "manufacturer": "Motorola"
      },
      {
        "part": "MC74LS258",
        "manufacturer": "ON Semiconductor"
      },
      {
        "part": "N74LS258",
        "manufacturer": "Signetics"
      },
      {
        "part": "N74LS258",
        "manufacturer": "Philips"
      },
      {
        "part": "S74LS258",
        "manufacturer": "Signetics"
      },
      {
        "part": "AM74LS258",
        "manufacturer": "AMD"
      },
      {
        "part": "TC74LS258",
        "manufacturer": "Toshiba"
      },
      {
        "part": "HD74LS258",
        "manufacturer": "Hitachi"
      },
      {
        "part": "HD74LS258",
        "manufacturer": "Renesas"
      },
      {
        "part": "UPD74LS258",
        "manufacturer": "NEC"
      },
      {
        "part": "MB74LS258",
        "manufacturer": "Fujitsu"
      },
      {
        "part": "M74LS258",
        "manufacturer": "SGS-Thomson"
      },
      {
        "part": "M74LS258",
        "manufacturer": "STMicroelectronics"
      },
      {
        "part": "RM74LS258",
        "manufacturer": "Raytheon"
      },
      {
        "part": "CD74LS258",
        "manufacturer": "RCA"
      },
      {
        "part": "CD74LS258",
        "manufacturer": "Harris"
      }
    ],
    "era": "1970s-present",
    "pinCount": 16,
    "packages": [
      "DIP-16"
    ],
    "datasheets": [
      {
        "url": "https://www.alldatasheet.com/view.jsp?Searchword=74LS258"
      },
      {
        "url": "https://www.datasheetarchive.com/74LS258-datasheet.html"
      }
    ],
    "replacements": [
      {
        "part": "74LS257",
        "kind": "functional",
        "note": "non-inverting sibling"
      },
      {
        "part": "74LS158",
        "kind": "functional",
        "note": "always-driven inverting version"
      }
    ],
    "commonality": "N",
    "availability": "Check distributors",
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
        "source": "hand-authored TTL reference (verify against datasheet)"
      },
      "functionTable": {
        "status": "unconfirmed",
        "confidence": "high",
        "source": "hand-authored from standard TTL function tables"
      },
      "replacements": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "hand-authored replacement guidance"
      }
    },
    "pinout": [
      "S",
      "1A",
      "1B",
      "1Y",
      "2A",
      "2B",
      "2Y",
      "GND",
      "3Y",
      "3B",
      "3A",
      "4Y",
      "4B",
      "4A",
      "G",
      "VCC"
    ],
    "specs": [
      {
        "label": "Supply voltage",
        "value": "5V"
      },
      {
        "label": "Era",
        "value": "1970s-present"
      },
      {
        "label": "Packages",
        "value": "DIP-16"
      }
    ],
    "simulatorDeviceId": "74LS258",
    "howItWorks": "Quad 2-to-1 multiplexer with 3-state INVERTED outputs - the '257 with complemented data, buying a stage of speed like the '158.\n\nBus multiplexing where downstream logic is active-low or a second inversion exists anyway.",
    "functionTable": {
      "inputHeaders": [
        "/OE",
        "SEL"
      ],
      "outputHeaders": [
        "/Y (×4)"
      ],
      "rows": [
        {
          "inputs": [
            "H",
            "X"
          ],
          "outputs": [
            "Z"
          ]
        },
        {
          "inputs": [
            "L",
            "L"
          ],
          "outputs": [
            "/A"
          ]
        },
        {
          "inputs": [
            "L",
            "H"
          ],
          "outputs": [
            "/B"
          ]
        }
      ]
    }
  },
  {
    "slug": "74ls259",
    "id": "74LS259",
    "kind": "part",
    "category": "logic",
    "subcategory": "Latch",
    "technology": "TTL (Low-power Schottky)",
    "description": "8‑bit addressable latch",
    "partNumbers": [
      {
        "part": "74LS259",
        "manufacturer": "Generic"
      },
      {
        "part": "SN74LS259",
        "manufacturer": "Texas Instruments"
      },
      {
        "part": "DM74LS259",
        "manufacturer": "Fairchild"
      },
      {
        "part": "DM74LS259",
        "manufacturer": "National Semiconductor"
      },
      {
        "part": "F74LS259",
        "manufacturer": "Fairchild"
      },
      {
        "part": "MC74LS259",
        "manufacturer": "Motorola"
      },
      {
        "part": "MC74LS259",
        "manufacturer": "ON Semiconductor"
      },
      {
        "part": "N74LS259",
        "manufacturer": "Signetics"
      },
      {
        "part": "N74LS259",
        "manufacturer": "Philips"
      },
      {
        "part": "S74LS259",
        "manufacturer": "Signetics"
      },
      {
        "part": "AM74LS259",
        "manufacturer": "AMD"
      },
      {
        "part": "TC74LS259",
        "manufacturer": "Toshiba"
      },
      {
        "part": "HD74LS259",
        "manufacturer": "Hitachi"
      },
      {
        "part": "HD74LS259",
        "manufacturer": "Renesas"
      },
      {
        "part": "UPD74LS259",
        "manufacturer": "NEC"
      },
      {
        "part": "MB74LS259",
        "manufacturer": "Fujitsu"
      },
      {
        "part": "M74LS259",
        "manufacturer": "SGS-Thomson"
      },
      {
        "part": "M74LS259",
        "manufacturer": "STMicroelectronics"
      },
      {
        "part": "RM74LS259",
        "manufacturer": "Raytheon"
      },
      {
        "part": "CD74LS259",
        "manufacturer": "RCA"
      },
      {
        "part": "CD74LS259",
        "manufacturer": "Harris"
      }
    ],
    "era": "1970s-present",
    "pinCount": 16,
    "packages": [
      "DIP-16"
    ],
    "datasheets": [
      {
        "url": "https://www.futurlec.com/74LS/74LS259.shtml"
      },
      {
        "url": "https://www.alldatasheet.com/view.jsp?Searchword=74LS259"
      },
      {
        "url": "https://www.datasheetarchive.com/74LS259-datasheet.html"
      }
    ],
    "replacements": [
      {
        "part": "74HCT259",
        "kind": "drop-in",
        "note": "CMOS, TTL-compatible inputs"
      },
      {
        "part": "74LS273",
        "kind": "functional",
        "note": "write all eight bits at once instead"
      }
    ],
    "similarParts": "Similar: 74LS273 (octal register), 74LS373 (octal latch)",
    "commonality": "N",
    "availability": "Surplus/eBay",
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
        "source": "hand-authored TTL reference (verify against datasheet)"
      },
      "functionTable": {
        "status": "unconfirmed",
        "confidence": "high",
        "source": "hand-authored from standard TTL function tables"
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
      "Q0",
      "Q1",
      "Q2",
      "Q3",
      "GND",
      "Q4",
      "Q5",
      "Q6",
      "Q7",
      "D",
      "G",
      "CLR",
      "VCC"
    ],
    "specs": [
      {
        "label": "Supply voltage",
        "value": "5V"
      },
      {
        "label": "Era",
        "value": "1970s-present"
      },
      {
        "label": "Packages",
        "value": "DIP-16"
      }
    ],
    "simulatorDeviceId": "74LS259",
    "howItWorks": "8-bit addressable latch: three address lines select one of eight latches, and the enable (/E) writes the D input into the selected latch while leaving the other seven untouched. With /CLR it doubles as a demultiplexer (selected output follows D, others low) or a full clear.\n\nThe classic 'CPU writes one control bit at a time' part: a 3-bit address plus one data bit from the bus sets or clears any of eight relay/LED/enable lines individually - one OUT instruction per bit.",
    "functionTable": {
      "inputHeaders": [
        "/CLR",
        "/E",
        "A2 A1 A0",
        "D"
      ],
      "outputHeaders": [
        "Q0..Q7"
      ],
      "rows": [
        {
          "inputs": [
            "L",
            "H",
            "X",
            "X"
          ],
          "outputs": [
            "all L"
          ],
          "note": "clear"
        },
        {
          "inputs": [
            "H",
            "L",
            "n",
            "D"
          ],
          "outputs": [
            "Qn=D"
          ],
          "note": "addressed latch follows D"
        },
        {
          "inputs": [
            "H",
            "H",
            "X",
            "X"
          ],
          "outputs": [
            "hold all"
          ]
        },
        {
          "inputs": [
            "L",
            "L",
            "n",
            "D"
          ],
          "outputs": [
            "Qn=D, others L"
          ],
          "note": "demux mode"
        }
      ]
    }
  },
  {
    "slug": "74ls260",
    "id": "74LS260",
    "kind": "part",
    "category": "logic",
    "subcategory": "Logic gate",
    "technology": "TTL (Low-power Schottky)",
    "description": "Dual 5‑input NOR gate",
    "partNumbers": [
      {
        "part": "74LS260",
        "manufacturer": "Generic"
      },
      {
        "part": "SN74LS260",
        "manufacturer": "Texas Instruments"
      },
      {
        "part": "DM74LS260",
        "manufacturer": "Fairchild"
      },
      {
        "part": "DM74LS260",
        "manufacturer": "National Semiconductor"
      },
      {
        "part": "F74LS260",
        "manufacturer": "Fairchild"
      },
      {
        "part": "MC74LS260",
        "manufacturer": "Motorola"
      },
      {
        "part": "MC74LS260",
        "manufacturer": "ON Semiconductor"
      },
      {
        "part": "N74LS260",
        "manufacturer": "Signetics"
      },
      {
        "part": "N74LS260",
        "manufacturer": "Philips"
      },
      {
        "part": "S74LS260",
        "manufacturer": "Signetics"
      },
      {
        "part": "AM74LS260",
        "manufacturer": "AMD"
      },
      {
        "part": "TC74LS260",
        "manufacturer": "Toshiba"
      },
      {
        "part": "HD74LS260",
        "manufacturer": "Hitachi"
      },
      {
        "part": "HD74LS260",
        "manufacturer": "Renesas"
      },
      {
        "part": "UPD74LS260",
        "manufacturer": "NEC"
      },
      {
        "part": "MB74LS260",
        "manufacturer": "Fujitsu"
      },
      {
        "part": "M74LS260",
        "manufacturer": "SGS-Thomson"
      },
      {
        "part": "M74LS260",
        "manufacturer": "STMicroelectronics"
      },
      {
        "part": "RM74LS260",
        "manufacturer": "Raytheon"
      },
      {
        "part": "CD74LS260",
        "manufacturer": "RCA"
      },
      {
        "part": "CD74LS260",
        "manufacturer": "Harris"
      }
    ],
    "era": "1970s-present",
    "pinCount": 14,
    "packages": [
      "DIP-14"
    ],
    "datasheets": [
      {
        "url": "https://www.futurlec.com/74LS/74LS260.shtml"
      },
      {
        "url": "https://www.alldatasheet.com/view.jsp?Searchword=74LS260"
      },
      {
        "url": "https://www.datasheetarchive.com/74LS260-datasheet.html"
      }
    ],
    "replacements": [
      {
        "part": "74LS27",
        "kind": "functional",
        "note": "triple 3-input NOR for narrower terms"
      },
      {
        "part": "74LS02",
        "kind": "functional",
        "note": "quad 2-input NOR"
      }
    ],
    "similarParts": "Similar: 74LS02/27 NOR family; used for wide NOR decode",
    "commonality": "N",
    "availability": "Surplus/eBay",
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
        "source": "hand-authored TTL reference (verify against datasheet)"
      },
      "functionTable": {
        "status": "unconfirmed",
        "confidence": "high",
        "source": "hand-authored from standard TTL function tables"
      },
      "replacements": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "hand-authored replacement guidance"
      }
    },
    "pinout": [
      "1A",
      "1B",
      "1C",
      "1D",
      "1E",
      "2Y",
      "GND",
      "2E",
      "2D",
      "2C",
      "2B",
      "2A",
      "1Y",
      "VCC"
    ],
    "specs": [
      {
        "label": "Supply voltage",
        "value": "5V"
      },
      {
        "label": "Era",
        "value": "1970s-present"
      },
      {
        "label": "Packages",
        "value": "DIP-14"
      }
    ],
    "simulatorDeviceId": "74LS260",
    "howItWorks": "Two independent 5-input NOR gates. Each output is high only when all five of its inputs are low.\n\nWide NOR is the tool for detecting the all-zero state of a bus nibble-and-a-bit, or for combining many active-high error flags into one active-low summary. Unused inputs tie low.",
    "functionTable": {
      "inputHeaders": [
        "A1…A5"
      ],
      "outputHeaders": [
        "Y"
      ],
      "rows": [
        {
          "inputs": [
            "all L"
          ],
          "outputs": [
            "H"
          ]
        },
        {
          "inputs": [
            "any H"
          ],
          "outputs": [
            "L"
          ]
        }
      ],
      "note": "Y = /(A1+…+A5)"
    }
  },
  {
    "slug": "74ls261",
    "id": "74LS261",
    "kind": "part",
    "category": "logic",
    "subcategory": "Logic",
    "technology": "TTL (Low-power Schottky)",
    "description": "2x4 Bit Binary Multiplier",
    "partNumbers": [
      {
        "part": "74LS261",
        "manufacturer": "Generic"
      },
      {
        "part": "SN74LS261",
        "manufacturer": "Texas Instruments"
      },
      {
        "part": "DM74LS261",
        "manufacturer": "Fairchild"
      },
      {
        "part": "DM74LS261",
        "manufacturer": "National Semiconductor"
      },
      {
        "part": "F74LS261",
        "manufacturer": "Fairchild"
      },
      {
        "part": "MC74LS261",
        "manufacturer": "Motorola"
      },
      {
        "part": "MC74LS261",
        "manufacturer": "ON Semiconductor"
      },
      {
        "part": "N74LS261",
        "manufacturer": "Signetics"
      },
      {
        "part": "N74LS261",
        "manufacturer": "Philips"
      },
      {
        "part": "S74LS261",
        "manufacturer": "Signetics"
      },
      {
        "part": "AM74LS261",
        "manufacturer": "AMD"
      },
      {
        "part": "TC74LS261",
        "manufacturer": "Toshiba"
      },
      {
        "part": "HD74LS261",
        "manufacturer": "Hitachi"
      },
      {
        "part": "HD74LS261",
        "manufacturer": "Renesas"
      },
      {
        "part": "UPD74LS261",
        "manufacturer": "NEC"
      },
      {
        "part": "MB74LS261",
        "manufacturer": "Fujitsu"
      },
      {
        "part": "M74LS261",
        "manufacturer": "SGS-Thomson"
      },
      {
        "part": "M74LS261",
        "manufacturer": "STMicroelectronics"
      },
      {
        "part": "RM74LS261",
        "manufacturer": "Raytheon"
      },
      {
        "part": "CD74LS261",
        "manufacturer": "RCA"
      },
      {
        "part": "CD74LS261",
        "manufacturer": "Harris"
      }
    ],
    "era": "1970s-present",
    "pinCount": 16,
    "packages": [
      "DIP-16"
    ],
    "datasheets": [
      {
        "url": "https://www.alldatasheet.com/view.jsp?Searchword=74LS261"
      },
      {
        "url": "https://www.datasheetarchive.com/74LS261-datasheet.html"
      }
    ],
    "replacements": [
      {
        "part": "74LS284",
        "kind": "functional",
        "note": "with '285, a 4×4 multiplier pair"
      }
    ],
    "commonality": "N",
    "availability": "Check distributors",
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
        "source": "hand-authored TTL reference (verify against datasheet)"
      },
      "replacements": {
        "status": "unconfirmed",
        "confidence": "low",
        "source": "hand-authored replacement guidance"
      }
    },
    "pinout": [
      "B3",
      "B2",
      "B1",
      "B0",
      "Q1",
      "Q2",
      "Q3",
      "GND",
      "Q4",
      "Q5",
      "M/Q0",
      "A0",
      "A1",
      "A2",
      "A3",
      "VCC"
    ],
    "specs": [
      {
        "label": "Supply voltage",
        "value": "5V"
      },
      {
        "label": "Era",
        "value": "1970s-present"
      },
      {
        "label": "Packages",
        "value": "DIP-16"
      }
    ],
    "simulatorDeviceId": "74LS261",
    "howItWorks": "2×4-bit binary multiplier building block implementing Booth-style partial products: multiplies a 4-bit operand by a 2-bit multiplier group, designed to stack into larger array multipliers with carry-save adders.\n\nA rare datapath part from the era before single-chip multipliers; mostly of historical interest."
  },
  {
    "slug": "74ls266",
    "id": "74LS266",
    "kind": "part",
    "category": "logic",
    "subcategory": "Logic gate",
    "technology": "TTL (Low-power Schottky)",
    "description": "Quad 2‑input XNOR gate (open‑collector outputs)",
    "partNumbers": [
      {
        "part": "74LS266",
        "manufacturer": "Generic"
      },
      {
        "part": "SN74LS266",
        "manufacturer": "Texas Instruments"
      },
      {
        "part": "DM74LS266",
        "manufacturer": "Fairchild"
      },
      {
        "part": "DM74LS266",
        "manufacturer": "National Semiconductor"
      },
      {
        "part": "F74LS266",
        "manufacturer": "Fairchild"
      },
      {
        "part": "MC74LS266",
        "manufacturer": "Motorola"
      },
      {
        "part": "MC74LS266",
        "manufacturer": "ON Semiconductor"
      },
      {
        "part": "N74LS266",
        "manufacturer": "Signetics"
      },
      {
        "part": "N74LS266",
        "manufacturer": "Philips"
      },
      {
        "part": "S74LS266",
        "manufacturer": "Signetics"
      },
      {
        "part": "AM74LS266",
        "manufacturer": "AMD"
      },
      {
        "part": "TC74LS266",
        "manufacturer": "Toshiba"
      },
      {
        "part": "HD74LS266",
        "manufacturer": "Hitachi"
      },
      {
        "part": "HD74LS266",
        "manufacturer": "Renesas"
      },
      {
        "part": "UPD74LS266",
        "manufacturer": "NEC"
      },
      {
        "part": "MB74LS266",
        "manufacturer": "Fujitsu"
      },
      {
        "part": "M74LS266",
        "manufacturer": "SGS-Thomson"
      },
      {
        "part": "M74LS266",
        "manufacturer": "STMicroelectronics"
      },
      {
        "part": "RM74LS266",
        "manufacturer": "Raytheon"
      },
      {
        "part": "CD74LS266",
        "manufacturer": "RCA"
      },
      {
        "part": "CD74LS266",
        "manufacturer": "Harris"
      }
    ],
    "era": "1970s-present",
    "pinCount": 14,
    "packages": [
      "DIP-14"
    ],
    "datasheets": [
      {
        "url": "https://www.ti.com/lit/ds/symlink/sn74ls266.pdf"
      },
      {
        "url": "https://www.futurlec.com/74LS/74LS266.shtml"
      },
      {
        "url": "https://www.alldatasheet.com/view.jsp?Searchword=74LS266"
      },
      {
        "url": "https://www.datasheetarchive.com/74LS266-datasheet.html"
      }
    ],
    "replacements": [
      {
        "part": "74LS86",
        "kind": "functional",
        "note": "XOR plus inverter, or use XOR with wired logic inverted"
      },
      {
        "part": "74LS85",
        "kind": "functional",
        "note": "magnitude comparator when ordering, not just equality, matters"
      },
      {
        "part": "74LS688",
        "kind": "modern",
        "note": "8-bit equality comparator with enable"
      }
    ],
    "similarParts": "Similar: 74LS86 (XOR), OC allows wired‑OR with pull‑ups",
    "commonality": "N",
    "availability": "Surplus/eBay",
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
        "source": "hand-authored TTL reference (verify against datasheet)"
      },
      "functionTable": {
        "status": "unconfirmed",
        "confidence": "high",
        "source": "hand-authored from standard TTL function tables"
      },
      "replacements": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "hand-authored replacement guidance"
      }
    },
    "pinout": [
      "1A",
      "1B",
      "1Y",
      "2A",
      "2B",
      "2Y",
      "GND",
      "3Y",
      "3A",
      "3B",
      "4Y",
      "4A",
      "4B",
      "VCC"
    ],
    "specs": [
      {
        "label": "Supply voltage",
        "value": "5V"
      },
      {
        "label": "Era",
        "value": "1970s-present"
      },
      {
        "label": "Packages",
        "value": "DIP-14"
      }
    ],
    "simulatorDeviceId": "74LS266",
    "howItWorks": "Quad 2-input exclusive-NOR (equivalence) with open-collector outputs: each output, through its pull-up, is high when the two inputs are equal.\n\nThe wired-AND trick is the point: tie four '266 outputs together with one pull-up and the line is high only when all four bit pairs match - a 4-bit equality comparator in one package. ",
    "functionTable": {
      "inputHeaders": [
        "A",
        "B"
      ],
      "outputHeaders": [
        "Y"
      ],
      "rows": [
        {
          "inputs": [
            "L",
            "L"
          ],
          "outputs": [
            "H"
          ]
        },
        {
          "inputs": [
            "L",
            "H"
          ],
          "outputs": [
            "L"
          ]
        },
        {
          "inputs": [
            "H",
            "L"
          ],
          "outputs": [
            "L"
          ]
        },
        {
          "inputs": [
            "H",
            "H"
          ],
          "outputs": [
            "H"
          ]
        }
      ],
      "note": "Per gate. Y = /(A⊕B)"
    }
  },
  {
    "slug": "74ls273",
    "id": "74LS273",
    "kind": "part",
    "category": "logic",
    "subcategory": "Register",
    "technology": "TTL (Low-power Schottky)",
    "description": "Octal D‑type register (edge‑triggered) with clear",
    "partNumbers": [
      {
        "part": "74LS273",
        "manufacturer": "Generic"
      },
      {
        "part": "SN74LS273",
        "manufacturer": "Texas Instruments"
      },
      {
        "part": "DM74LS273",
        "manufacturer": "Fairchild"
      },
      {
        "part": "DM74LS273",
        "manufacturer": "National Semiconductor"
      },
      {
        "part": "F74LS273",
        "manufacturer": "Fairchild"
      },
      {
        "part": "MC74LS273",
        "manufacturer": "Motorola"
      },
      {
        "part": "MC74LS273",
        "manufacturer": "ON Semiconductor"
      },
      {
        "part": "N74LS273",
        "manufacturer": "Signetics"
      },
      {
        "part": "N74LS273",
        "manufacturer": "Philips"
      },
      {
        "part": "S74LS273",
        "manufacturer": "Signetics"
      },
      {
        "part": "AM74LS273",
        "manufacturer": "AMD"
      },
      {
        "part": "TC74LS273",
        "manufacturer": "Toshiba"
      },
      {
        "part": "HD74LS273",
        "manufacturer": "Hitachi"
      },
      {
        "part": "HD74LS273",
        "manufacturer": "Renesas"
      },
      {
        "part": "UPD74LS273",
        "manufacturer": "NEC"
      },
      {
        "part": "MB74LS273",
        "manufacturer": "Fujitsu"
      },
      {
        "part": "M74LS273",
        "manufacturer": "SGS-Thomson"
      },
      {
        "part": "M74LS273",
        "manufacturer": "STMicroelectronics"
      },
      {
        "part": "RM74LS273",
        "manufacturer": "Raytheon"
      },
      {
        "part": "CD74LS273",
        "manufacturer": "RCA"
      },
      {
        "part": "CD74LS273",
        "manufacturer": "Harris"
      }
    ],
    "era": "1970s-present",
    "pinCount": 20,
    "packages": [
      "DIP-20"
    ],
    "datasheets": [
      {
        "url": "https://www.ti.com/lit/ds/symlink/sn74ls273.pdf"
      },
      {
        "url": "https://www.futurlec.com/74LS/74LS273.shtml"
      },
      {
        "url": "https://www.alldatasheet.com/view.jsp?Searchword=74LS273"
      },
      {
        "url": "https://www.datasheetarchive.com/74LS273-datasheet.html"
      }
    ],
    "replacements": [
      {
        "part": "74HCT273",
        "kind": "drop-in",
        "note": "CMOS, TTL-compatible inputs"
      },
      {
        "part": "74LS377",
        "kind": "functional",
        "note": "clock-enable instead of clear"
      },
      {
        "part": "74LS574",
        "kind": "functional",
        "note": "3-state outputs for read-back ports"
      }
    ],
    "similarParts": "Similar: 74LS374 (adds 3‑state outputs), 74LS174 (hex)",
    "commonality": "M",
    "availability": "Digi‑Key/Mouser",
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
        "source": "hand-authored TTL reference (verify against datasheet)"
      },
      "functionTable": {
        "status": "unconfirmed",
        "confidence": "high",
        "source": "hand-authored from standard TTL function tables"
      },
      "replacements": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "hand-authored replacement guidance"
      }
    },
    "pinout": [
      "CLR",
      "Q1",
      "D1",
      "D2",
      "Q2",
      "Q3",
      "D3",
      "D4",
      "Q4",
      "GND",
      "CLK",
      "Q5",
      "D5",
      "D6",
      "Q6",
      "Q7",
      "D7",
      "D8",
      "Q8",
      "VCC"
    ],
    "specs": [
      {
        "label": "Supply voltage",
        "value": "5V"
      },
      {
        "label": "Era",
        "value": "1970s-present"
      },
      {
        "label": "Packages",
        "value": "DIP-20"
      }
    ],
    "simulatorDeviceId": "74LS273",
    "howItWorks": "Eight D flip-flops with one rising-edge clock and one active-low master clear - a plain byte register, outputs always driven (no 3-state, no enable).\n\nThe standard CPU output port of the era: decode a write strobe into the clock and the bus byte lands in the register; clear ties to system reset so ports wake up zeroed.",
    "functionTable": {
      "inputHeaders": [
        "/CLR",
        "CLK",
        "D"
      ],
      "outputHeaders": [
        "Q"
      ],
      "rows": [
        {
          "inputs": [
            "L",
            "X",
            "X"
          ],
          "outputs": [
            "L"
          ],
          "note": "async clear, all eight"
        },
        {
          "inputs": [
            "H",
            "↑",
            "H"
          ],
          "outputs": [
            "H"
          ]
        },
        {
          "inputs": [
            "H",
            "↑",
            "L"
          ],
          "outputs": [
            "L"
          ]
        }
      ]
    }
  },
  {
    "slug": "74ls274",
    "id": "74LS274",
    "kind": "part",
    "category": "logic",
    "subcategory": "Register",
    "technology": "TTL (Low-power Schottky)",
    "description": "4x4 Register File with Tri-State",
    "partNumbers": [
      {
        "part": "74LS274",
        "manufacturer": "Generic"
      },
      {
        "part": "SN74LS274",
        "manufacturer": "Texas Instruments"
      },
      {
        "part": "DM74LS274",
        "manufacturer": "Fairchild"
      },
      {
        "part": "DM74LS274",
        "manufacturer": "National Semiconductor"
      },
      {
        "part": "F74LS274",
        "manufacturer": "Fairchild"
      },
      {
        "part": "MC74LS274",
        "manufacturer": "Motorola"
      },
      {
        "part": "MC74LS274",
        "manufacturer": "ON Semiconductor"
      },
      {
        "part": "N74LS274",
        "manufacturer": "Signetics"
      },
      {
        "part": "N74LS274",
        "manufacturer": "Philips"
      },
      {
        "part": "S74LS274",
        "manufacturer": "Signetics"
      },
      {
        "part": "AM74LS274",
        "manufacturer": "AMD"
      },
      {
        "part": "TC74LS274",
        "manufacturer": "Toshiba"
      },
      {
        "part": "HD74LS274",
        "manufacturer": "Hitachi"
      },
      {
        "part": "HD74LS274",
        "manufacturer": "Renesas"
      },
      {
        "part": "UPD74LS274",
        "manufacturer": "NEC"
      },
      {
        "part": "MB74LS274",
        "manufacturer": "Fujitsu"
      },
      {
        "part": "M74LS274",
        "manufacturer": "SGS-Thomson"
      },
      {
        "part": "M74LS274",
        "manufacturer": "STMicroelectronics"
      },
      {
        "part": "RM74LS274",
        "manufacturer": "Raytheon"
      },
      {
        "part": "CD74LS274",
        "manufacturer": "RCA"
      },
      {
        "part": "CD74LS274",
        "manufacturer": "Harris"
      }
    ],
    "era": "1970s-present",
    "pinCount": 20,
    "packages": [
      "DIP-20"
    ],
    "datasheets": [
      {
        "url": "https://www.alldatasheet.com/view.jsp?Searchword=74LS274"
      },
      {
        "url": "https://www.datasheetarchive.com/74LS274-datasheet.html"
      }
    ],
    "replacements": [
      {
        "part": "74LS670",
        "kind": "functional",
        "note": "the common 4×4 register file with independent read/write addressing"
      }
    ],
    "commonality": "N",
    "availability": "Check distributors",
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
        "source": "hand-authored TTL reference (verify against datasheet)"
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
      "D2",
      "D3",
      "WA0",
      "WA1",
      "WE",
      "OE",
      "NC",
      "GND",
      "NC",
      "NC",
      "NC",
      "RA1",
      "RA0",
      "Q3",
      "Q2",
      "Q1",
      "Q0",
      "VCC"
    ],
    "specs": [
      {
        "label": "Supply voltage",
        "value": "5V"
      },
      {
        "label": "Era",
        "value": "1970s-present"
      },
      {
        "label": "Packages",
        "value": "DIP-20"
      }
    ],
    "simulatorDeviceId": "74LS274",
    "howItWorks": "4×4 register file with 3-state outputs: four nibble-wide registers with addressed write and addressed read (data-sheet naming varies across vendors for this rare part).\n\nMet in bit-slice-adjacent datapaths; the '670 is the far more common 4×4 file."
  },
  {
    "slug": "74ls279",
    "id": "74LS279",
    "kind": "part",
    "category": "logic",
    "subcategory": "Latch",
    "technology": "TTL (Low-power Schottky)",
    "description": "Quad S‑R latch",
    "partNumbers": [
      {
        "part": "74LS279",
        "manufacturer": "Generic"
      },
      {
        "part": "SN74LS279",
        "manufacturer": "Texas Instruments"
      },
      {
        "part": "DM74LS279",
        "manufacturer": "Fairchild"
      },
      {
        "part": "DM74LS279",
        "manufacturer": "National Semiconductor"
      },
      {
        "part": "F74LS279",
        "manufacturer": "Fairchild"
      },
      {
        "part": "MC74LS279",
        "manufacturer": "Motorola"
      },
      {
        "part": "MC74LS279",
        "manufacturer": "ON Semiconductor"
      },
      {
        "part": "N74LS279",
        "manufacturer": "Signetics"
      },
      {
        "part": "N74LS279",
        "manufacturer": "Philips"
      },
      {
        "part": "S74LS279",
        "manufacturer": "Signetics"
      },
      {
        "part": "AM74LS279",
        "manufacturer": "AMD"
      },
      {
        "part": "TC74LS279",
        "manufacturer": "Toshiba"
      },
      {
        "part": "HD74LS279",
        "manufacturer": "Hitachi"
      },
      {
        "part": "HD74LS279",
        "manufacturer": "Renesas"
      },
      {
        "part": "UPD74LS279",
        "manufacturer": "NEC"
      },
      {
        "part": "MB74LS279",
        "manufacturer": "Fujitsu"
      },
      {
        "part": "M74LS279",
        "manufacturer": "SGS-Thomson"
      },
      {
        "part": "M74LS279",
        "manufacturer": "STMicroelectronics"
      },
      {
        "part": "RM74LS279",
        "manufacturer": "Raytheon"
      },
      {
        "part": "CD74LS279",
        "manufacturer": "RCA"
      },
      {
        "part": "CD74LS279",
        "manufacturer": "Harris"
      }
    ],
    "era": "1970s-present",
    "pinCount": 16,
    "packages": [
      "DIP-16"
    ],
    "datasheets": [
      {
        "url": "https://www.futurlec.com/74LS/74LS279.shtml"
      },
      {
        "url": "https://www.alldatasheet.com/view.jsp?Searchword=74LS279"
      },
      {
        "url": "https://www.datasheetarchive.com/74LS279-datasheet.html"
      }
    ],
    "replacements": [
      {
        "part": "74HCT279",
        "kind": "drop-in",
        "note": "CMOS, TTL-compatible inputs"
      },
      {
        "part": "74LS00",
        "kind": "functional",
        "note": "two cross-coupled NANDs per latch"
      }
    ],
    "similarParts": "Similar: 74LS00/02 can form latches; dedicated device simplifies wiring",
    "commonality": "N",
    "availability": "Surplus/eBay",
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
        "source": "hand-authored TTL reference (verify against datasheet)"
      },
      "functionTable": {
        "status": "unconfirmed",
        "confidence": "high",
        "source": "hand-authored from standard TTL function tables"
      },
      "replacements": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "hand-authored replacement guidance"
      }
    },
    "pinout": [
      "1R",
      "1S1",
      "1S2",
      "1Q",
      "2R",
      "2S1",
      "2S2",
      "GND",
      "2Q",
      "3Q",
      "3R",
      "3S",
      "4Q",
      "4R",
      "4S",
      "VCC"
    ],
    "specs": [
      {
        "label": "Supply voltage",
        "value": "5V"
      },
      {
        "label": "Era",
        "value": "1970s-present"
      },
      {
        "label": "Packages",
        "value": "DIP-16"
      }
    ],
    "simulatorDeviceId": "74LS279",
    "howItWorks": "Four set-reset latches with active-low inputs (two of them with double /S inputs). Pulling /S low sets Q high; pulling /R low resets it; both released, the latch holds; both low together drives Q high but the state after simultaneous release is undefined.\n\nThe canonical switch debouncer: an SPDT contact bouncing between /S and /R produces one clean edge per throw. Also used for simple request/acknowledge flags where clocking is unnecessary.",
    "functionTable": {
      "inputHeaders": [
        "/S",
        "/R"
      ],
      "outputHeaders": [
        "Q"
      ],
      "rows": [
        {
          "inputs": [
            "L",
            "H"
          ],
          "outputs": [
            "H"
          ],
          "note": "set"
        },
        {
          "inputs": [
            "H",
            "L"
          ],
          "outputs": [
            "L"
          ],
          "note": "reset"
        },
        {
          "inputs": [
            "H",
            "H"
          ],
          "outputs": [
            "Qn"
          ],
          "note": "hold"
        },
        {
          "inputs": [
            "L",
            "L"
          ],
          "outputs": [
            "H"
          ],
          "note": "both asserted - avoid releasing together"
        }
      ]
    }
  },
  {
    "slug": "74ls280",
    "id": "74LS280",
    "kind": "part",
    "category": "logic",
    "subcategory": "Parity",
    "technology": "TTL (Low-power Schottky)",
    "description": "9‑bit parity generator/checker",
    "partNumbers": [
      {
        "part": "74LS280",
        "manufacturer": "Generic"
      },
      {
        "part": "SN74LS280",
        "manufacturer": "Texas Instruments"
      },
      {
        "part": "DM74LS280",
        "manufacturer": "Fairchild"
      },
      {
        "part": "DM74LS280",
        "manufacturer": "National Semiconductor"
      },
      {
        "part": "F74LS280",
        "manufacturer": "Fairchild"
      },
      {
        "part": "MC74LS280",
        "manufacturer": "Motorola"
      },
      {
        "part": "MC74LS280",
        "manufacturer": "ON Semiconductor"
      },
      {
        "part": "N74LS280",
        "manufacturer": "Signetics"
      },
      {
        "part": "N74LS280",
        "manufacturer": "Philips"
      },
      {
        "part": "S74LS280",
        "manufacturer": "Signetics"
      },
      {
        "part": "AM74LS280",
        "manufacturer": "AMD"
      },
      {
        "part": "TC74LS280",
        "manufacturer": "Toshiba"
      },
      {
        "part": "HD74LS280",
        "manufacturer": "Hitachi"
      },
      {
        "part": "HD74LS280",
        "manufacturer": "Renesas"
      },
      {
        "part": "UPD74LS280",
        "manufacturer": "NEC"
      },
      {
        "part": "MB74LS280",
        "manufacturer": "Fujitsu"
      },
      {
        "part": "M74LS280",
        "manufacturer": "SGS-Thomson"
      },
      {
        "part": "M74LS280",
        "manufacturer": "STMicroelectronics"
      },
      {
        "part": "RM74LS280",
        "manufacturer": "Raytheon"
      },
      {
        "part": "CD74LS280",
        "manufacturer": "RCA"
      },
      {
        "part": "CD74LS280",
        "manufacturer": "Harris"
      }
    ],
    "era": "1970s-present",
    "pinCount": 14,
    "packages": [
      "DIP-14"
    ],
    "datasheets": [
      {
        "url": "https://www.ti.com/lit/ds/symlink/sn74ls280.pdf"
      },
      {
        "url": "https://www.futurlec.com/74LS/74LS280.shtml"
      },
      {
        "url": "https://www.alldatasheet.com/view.jsp?Searchword=74LS280"
      },
      {
        "url": "https://www.datasheetarchive.com/74LS280-datasheet.html"
      }
    ],
    "replacements": [
      {
        "part": "74HCT280",
        "kind": "drop-in",
        "note": "CMOS, TTL-compatible inputs"
      },
      {
        "part": "74LS86",
        "kind": "functional",
        "note": "build the XOR tree discretely"
      }
    ],
    "similarParts": "Similar: XOR chains; 74LS86 + glue; dedicated reduces parts",
    "commonality": "N",
    "availability": "Surplus/eBay; some distributors",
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
        "source": "hand-authored TTL reference (verify against datasheet)"
      },
      "functionTable": {
        "status": "unconfirmed",
        "confidence": "high",
        "source": "hand-authored from standard TTL function tables"
      },
      "replacements": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "hand-authored replacement guidance"
      }
    },
    "pinout": [
      "G",
      "H",
      "NC",
      "I",
      "ODD",
      "EVEN",
      "GND",
      "F",
      "E",
      "D",
      "C",
      "B",
      "A",
      "VCC"
    ],
    "specs": [
      {
        "label": "Supply voltage",
        "value": "5V"
      },
      {
        "label": "Era",
        "value": "1970s-present"
      },
      {
        "label": "Packages",
        "value": "DIP-14"
      }
    ],
    "simulatorDeviceId": "74LS280",
    "howItWorks": "9-bit odd/even parity generator/checker: two outputs report whether the count of high inputs across the nine inputs is even or odd. Generate: feed 8 data bits (ninth input low), take the ODD output as the parity bit for even-parity systems. Check: feed data plus stored parity; EVEN high flags a clean even-parity word.\n\nAn XOR tree in one package - the standard parity chip for memory boards and serial interfaces, and a cascadable one: feed one stage's output into the ninth input of the next.",
    "functionTable": {
      "inputHeaders": [
        "number of H inputs (of 9)"
      ],
      "outputHeaders": [
        "ΣEVEN",
        "ΣODD"
      ],
      "rows": [
        {
          "inputs": [
            "even"
          ],
          "outputs": [
            "H",
            "L"
          ]
        },
        {
          "inputs": [
            "odd"
          ],
          "outputs": [
            "L",
            "H"
          ]
        }
      ]
    }
  },
  {
    "slug": "74ls283",
    "id": "74LS283",
    "kind": "part",
    "category": "logic",
    "subcategory": "Adder",
    "technology": "TTL (Low-power Schottky)",
    "description": "4‑bit binary full adder",
    "partNumbers": [
      {
        "part": "74LS283",
        "manufacturer": "Generic"
      },
      {
        "part": "SN74LS283",
        "manufacturer": "Texas Instruments"
      },
      {
        "part": "DM74LS283",
        "manufacturer": "Fairchild"
      },
      {
        "part": "DM74LS283",
        "manufacturer": "National Semiconductor"
      },
      {
        "part": "F74LS283",
        "manufacturer": "Fairchild"
      },
      {
        "part": "MC74LS283",
        "manufacturer": "Motorola"
      },
      {
        "part": "MC74LS283",
        "manufacturer": "ON Semiconductor"
      },
      {
        "part": "N74LS283",
        "manufacturer": "Signetics"
      },
      {
        "part": "N74LS283",
        "manufacturer": "Philips"
      },
      {
        "part": "S74LS283",
        "manufacturer": "Signetics"
      },
      {
        "part": "AM74LS283",
        "manufacturer": "AMD"
      },
      {
        "part": "TC74LS283",
        "manufacturer": "Toshiba"
      },
      {
        "part": "HD74LS283",
        "manufacturer": "Hitachi"
      },
      {
        "part": "HD74LS283",
        "manufacturer": "Renesas"
      },
      {
        "part": "UPD74LS283",
        "manufacturer": "NEC"
      },
      {
        "part": "MB74LS283",
        "manufacturer": "Fujitsu"
      },
      {
        "part": "M74LS283",
        "manufacturer": "SGS-Thomson"
      },
      {
        "part": "M74LS283",
        "manufacturer": "STMicroelectronics"
      },
      {
        "part": "RM74LS283",
        "manufacturer": "Raytheon"
      },
      {
        "part": "CD74LS283",
        "manufacturer": "RCA"
      },
      {
        "part": "CD74LS283",
        "manufacturer": "Harris"
      }
    ],
    "era": "1970s-present",
    "pinCount": 16,
    "packages": [
      "DIP-16"
    ],
    "datasheets": [
      {
        "url": "https://www.ti.com/lit/ds/symlink/sn74ls283.pdf"
      },
      {
        "url": "https://www.futurlec.com/74LS/74LS283.shtml"
      },
      {
        "url": "https://www.alldatasheet.com/view.jsp?Searchword=74LS283"
      },
      {
        "url": "https://www.datasheetarchive.com/74LS283-datasheet.html"
      }
    ],
    "replacements": [
      {
        "part": "74HCT283",
        "kind": "drop-in",
        "note": "CMOS, TTL-compatible inputs"
      },
      {
        "part": "74LS83",
        "kind": "functional",
        "note": "same adder, mid-package power pins"
      },
      {
        "part": "74LS181",
        "kind": "functional",
        "note": "full ALU when more than addition is needed"
      }
    ],
    "similarParts": "Similar: 74LS83; 74HC283 CMOS; ripple‑carry vs look‑ahead options",
    "commonality": "M",
    "availability": "Digi‑Key/Mouser; eBay",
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
        "source": "hand-authored TTL reference (verify against datasheet)"
      },
      "functionTable": {
        "status": "unconfirmed",
        "confidence": "high",
        "source": "hand-authored from standard TTL function tables"
      },
      "replacements": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "hand-authored replacement guidance"
      }
    },
    "pinout": [
      "S2",
      "B2",
      "A2",
      "S1",
      "A1",
      "B1",
      "C0",
      "GND",
      "C4",
      "S4",
      "B4",
      "A4",
      "S3",
      "A3",
      "B3",
      "VCC"
    ],
    "specs": [
      {
        "label": "Supply voltage",
        "value": "5V"
      },
      {
        "label": "Era",
        "value": "1970s-present"
      },
      {
        "label": "Packages",
        "value": "DIP-16"
      }
    ],
    "simulatorDeviceId": "74LS283",
    "howItWorks": "The standard 4-bit binary full adder: A + B + Cin → sum and carry-out, with internal carry look-ahead and sane corner power pins (the '83 re-pinned).\n\nCascade Cout→Cin for 8/12/16-bit adds; pair with XOR gates on B and Cin=1 for two's-complement subtraction; add BCD correction logic for decimal machines. The arithmetic backbone of countless homebrew CPUs.",
    "functionTable": {
      "inputHeaders": [
        "A3..A0",
        "B3..B0",
        "Cin"
      ],
      "outputHeaders": [
        "S3..S0",
        "Cout"
      ],
      "rows": [
        {
          "inputs": [
            "a",
            "b",
            "c"
          ],
          "outputs": [
            "(a+b+c) mod 16",
            "carry"
          ],
          "note": "full 4-bit binary add"
        }
      ]
    }
  },
  {
    "slug": "74ls284",
    "id": "74LS284",
    "kind": "part",
    "category": "logic",
    "subcategory": "Logic",
    "technology": "TTL (Low-power Schottky)",
    "description": "4x4 Bit Parallel Binary Multiplier (Low Order)",
    "partNumbers": [
      {
        "part": "74LS284",
        "manufacturer": "Generic"
      },
      {
        "part": "SN74LS284",
        "manufacturer": "Texas Instruments"
      },
      {
        "part": "DM74LS284",
        "manufacturer": "Fairchild"
      },
      {
        "part": "DM74LS284",
        "manufacturer": "National Semiconductor"
      },
      {
        "part": "F74LS284",
        "manufacturer": "Fairchild"
      },
      {
        "part": "MC74LS284",
        "manufacturer": "Motorola"
      },
      {
        "part": "MC74LS284",
        "manufacturer": "ON Semiconductor"
      },
      {
        "part": "N74LS284",
        "manufacturer": "Signetics"
      },
      {
        "part": "N74LS284",
        "manufacturer": "Philips"
      },
      {
        "part": "S74LS284",
        "manufacturer": "Signetics"
      },
      {
        "part": "AM74LS284",
        "manufacturer": "AMD"
      },
      {
        "part": "TC74LS284",
        "manufacturer": "Toshiba"
      },
      {
        "part": "HD74LS284",
        "manufacturer": "Hitachi"
      },
      {
        "part": "HD74LS284",
        "manufacturer": "Renesas"
      },
      {
        "part": "UPD74LS284",
        "manufacturer": "NEC"
      },
      {
        "part": "MB74LS284",
        "manufacturer": "Fujitsu"
      },
      {
        "part": "M74LS284",
        "manufacturer": "SGS-Thomson"
      },
      {
        "part": "M74LS284",
        "manufacturer": "STMicroelectronics"
      },
      {
        "part": "RM74LS284",
        "manufacturer": "Raytheon"
      },
      {
        "part": "CD74LS284",
        "manufacturer": "RCA"
      },
      {
        "part": "CD74LS284",
        "manufacturer": "Harris"
      }
    ],
    "era": "1970s-present",
    "pinCount": 16,
    "packages": [
      "DIP-16"
    ],
    "datasheets": [
      {
        "url": "https://www.alldatasheet.com/view.jsp?Searchword=74LS284"
      },
      {
        "url": "https://www.datasheetarchive.com/74LS284-datasheet.html"
      }
    ],
    "replacements": [
      {
        "part": "74LS285",
        "kind": "functional",
        "note": "the mandatory high-order partner"
      }
    ],
    "commonality": "N",
    "availability": "Check distributors",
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
        "source": "hand-authored TTL reference (verify against datasheet)"
      },
      "replacements": {
        "status": "unconfirmed",
        "confidence": "low",
        "source": "hand-authored replacement guidance"
      }
    },
    "pinout": [
      "F4",
      "A0",
      "B0",
      "A1",
      "B1",
      "A2",
      "B2",
      "GND",
      "Z",
      "A3",
      "B3",
      "F0",
      "F1",
      "F2",
      "F3",
      "VCC"
    ],
    "specs": [
      {
        "label": "Supply voltage",
        "value": "5V"
      },
      {
        "label": "Era",
        "value": "1970s-present"
      },
      {
        "label": "Packages",
        "value": "DIP-16"
      }
    ],
    "simulatorDeviceId": "74LS284",
    "howItWorks": "With the '285, one half of a 4×4-bit parallel binary multiplier: the '284 produces the low-order four product bits, its partner the high-order four, from the same operand inputs (open-collector outputs combine the pair).\n\nBefore single-chip multipliers, stacking '284/'285 pairs with adders built NxN array multipliers for DSP-flavoured TTL designs."
  },
  {
    "slug": "74ls285",
    "id": "74LS285",
    "kind": "part",
    "category": "logic",
    "subcategory": "Logic",
    "technology": "TTL (Low-power Schottky)",
    "description": "4x4 Bit Parallel Binary Multiplier (High Order)",
    "partNumbers": [
      {
        "part": "74LS285",
        "manufacturer": "Generic"
      },
      {
        "part": "SN74LS285",
        "manufacturer": "Texas Instruments"
      },
      {
        "part": "DM74LS285",
        "manufacturer": "Fairchild"
      },
      {
        "part": "DM74LS285",
        "manufacturer": "National Semiconductor"
      },
      {
        "part": "F74LS285",
        "manufacturer": "Fairchild"
      },
      {
        "part": "MC74LS285",
        "manufacturer": "Motorola"
      },
      {
        "part": "MC74LS285",
        "manufacturer": "ON Semiconductor"
      },
      {
        "part": "N74LS285",
        "manufacturer": "Signetics"
      },
      {
        "part": "N74LS285",
        "manufacturer": "Philips"
      },
      {
        "part": "S74LS285",
        "manufacturer": "Signetics"
      },
      {
        "part": "AM74LS285",
        "manufacturer": "AMD"
      },
      {
        "part": "TC74LS285",
        "manufacturer": "Toshiba"
      },
      {
        "part": "HD74LS285",
        "manufacturer": "Hitachi"
      },
      {
        "part": "HD74LS285",
        "manufacturer": "Renesas"
      },
      {
        "part": "UPD74LS285",
        "manufacturer": "NEC"
      },
      {
        "part": "MB74LS285",
        "manufacturer": "Fujitsu"
      },
      {
        "part": "M74LS285",
        "manufacturer": "SGS-Thomson"
      },
      {
        "part": "M74LS285",
        "manufacturer": "STMicroelectronics"
      },
      {
        "part": "RM74LS285",
        "manufacturer": "Raytheon"
      },
      {
        "part": "CD74LS285",
        "manufacturer": "RCA"
      },
      {
        "part": "CD74LS285",
        "manufacturer": "Harris"
      }
    ],
    "era": "1970s-present",
    "pinCount": 16,
    "packages": [
      "DIP-16"
    ],
    "datasheets": [
      {
        "url": "https://www.alldatasheet.com/view.jsp?Searchword=74LS285"
      },
      {
        "url": "https://www.datasheetarchive.com/74LS285-datasheet.html"
      }
    ],
    "replacements": [
      {
        "part": "74LS284",
        "kind": "functional",
        "note": "the mandatory low-order partner"
      }
    ],
    "commonality": "N",
    "availability": "Check distributors",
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
        "source": "hand-authored TTL reference (verify against datasheet)"
      },
      "replacements": {
        "status": "unconfirmed",
        "confidence": "low",
        "source": "hand-authored replacement guidance"
      }
    },
    "pinout": [
      "ZIN",
      "A0",
      "B0",
      "A1",
      "B1",
      "A2",
      "B2",
      "GND",
      "NC",
      "A3",
      "B3",
      "NC",
      "F5",
      "F6",
      "F7",
      "VCC"
    ],
    "specs": [
      {
        "label": "Supply voltage",
        "value": "5V"
      },
      {
        "label": "Era",
        "value": "1970s-present"
      },
      {
        "label": "Packages",
        "value": "DIP-16"
      }
    ],
    "simulatorDeviceId": "74LS285",
    "howItWorks": "The high-order half of the 4×4 multiplier pair - produces product bits 7-4 alongside the '284's 3-0 from the same operands.\n\nAlways deployed as a pair; see the '284."
  },
  {
    "slug": "74ls289",
    "id": "74LS289",
    "kind": "part",
    "category": "logic",
    "subcategory": "Memory",
    "technology": "TTL (Low-power Schottky)",
    "description": "64-Bit RAM (16x4, Open Collector)",
    "partNumbers": [
      {
        "part": "74LS289",
        "manufacturer": "Generic"
      },
      {
        "part": "SN74LS289",
        "manufacturer": "Texas Instruments"
      },
      {
        "part": "DM74LS289",
        "manufacturer": "Fairchild"
      },
      {
        "part": "DM74LS289",
        "manufacturer": "National Semiconductor"
      },
      {
        "part": "F74LS289",
        "manufacturer": "Fairchild"
      },
      {
        "part": "MC74LS289",
        "manufacturer": "Motorola"
      },
      {
        "part": "MC74LS289",
        "manufacturer": "ON Semiconductor"
      },
      {
        "part": "N74LS289",
        "manufacturer": "Signetics"
      },
      {
        "part": "N74LS289",
        "manufacturer": "Philips"
      },
      {
        "part": "S74LS289",
        "manufacturer": "Signetics"
      },
      {
        "part": "AM74LS289",
        "manufacturer": "AMD"
      },
      {
        "part": "TC74LS289",
        "manufacturer": "Toshiba"
      },
      {
        "part": "HD74LS289",
        "manufacturer": "Hitachi"
      },
      {
        "part": "HD74LS289",
        "manufacturer": "Renesas"
      },
      {
        "part": "UPD74LS289",
        "manufacturer": "NEC"
      },
      {
        "part": "MB74LS289",
        "manufacturer": "Fujitsu"
      },
      {
        "part": "M74LS289",
        "manufacturer": "SGS-Thomson"
      },
      {
        "part": "M74LS289",
        "manufacturer": "STMicroelectronics"
      },
      {
        "part": "RM74LS289",
        "manufacturer": "Raytheon"
      },
      {
        "part": "CD74LS289",
        "manufacturer": "RCA"
      },
      {
        "part": "CD74LS289",
        "manufacturer": "Harris"
      }
    ],
    "era": "1970s-present",
    "pinCount": 16,
    "packages": [
      "DIP-16"
    ],
    "datasheets": [
      {
        "url": "https://www.alldatasheet.com/view.jsp?Searchword=74LS289"
      },
      {
        "url": "https://www.datasheetarchive.com/74LS289-datasheet.html"
      }
    ],
    "replacements": [
      {
        "part": "74LS189",
        "kind": "functional",
        "note": "inverted-output sibling"
      },
      {
        "part": "74LS219",
        "kind": "functional",
        "note": "3-state, inverted"
      }
    ],
    "commonality": "N",
    "availability": "Check distributors",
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
        "source": "hand-authored TTL reference (verify against datasheet)"
      },
      "replacements": {
        "status": "unconfirmed",
        "confidence": "low",
        "source": "hand-authored replacement guidance"
      }
    },
    "pinout": [
      "A0",
      "CS",
      "WE",
      "D1",
      "O1",
      "D2",
      "O2",
      "GND",
      "A1",
      "A2",
      "O3",
      "D3",
      "O4",
      "D4",
      "A3",
      "VCC"
    ],
    "specs": [
      {
        "label": "Supply voltage",
        "value": "5V"
      },
      {
        "label": "Era",
        "value": "1970s-present"
      },
      {
        "label": "Packages",
        "value": "DIP-16"
      }
    ],
    "simulatorDeviceId": "74LS289",
    "howItWorks": "16×4 static RAM with open-collector outputs and NON-inverted reads - the '189's straight-data sibling.\n\nSame timing class and expansion tricks; check which of the '189/'219/'289 family a board actually used before substituting, since the read polarity differs."
  },
  {
    "slug": "74ls295",
    "id": "74LS295",
    "kind": "part",
    "category": "logic",
    "subcategory": "Shift register",
    "technology": "TTL (Low-power Schottky)",
    "description": "4-Bit Bidirectional Shift Register with Tri-State",
    "partNumbers": [
      {
        "part": "74LS295",
        "manufacturer": "Generic"
      },
      {
        "part": "SN74LS295",
        "manufacturer": "Texas Instruments"
      },
      {
        "part": "DM74LS295",
        "manufacturer": "Fairchild"
      },
      {
        "part": "DM74LS295",
        "manufacturer": "National Semiconductor"
      },
      {
        "part": "F74LS295",
        "manufacturer": "Fairchild"
      },
      {
        "part": "MC74LS295",
        "manufacturer": "Motorola"
      },
      {
        "part": "MC74LS295",
        "manufacturer": "ON Semiconductor"
      },
      {
        "part": "N74LS295",
        "manufacturer": "Signetics"
      },
      {
        "part": "N74LS295",
        "manufacturer": "Philips"
      },
      {
        "part": "S74LS295",
        "manufacturer": "Signetics"
      },
      {
        "part": "AM74LS295",
        "manufacturer": "AMD"
      },
      {
        "part": "TC74LS295",
        "manufacturer": "Toshiba"
      },
      {
        "part": "HD74LS295",
        "manufacturer": "Hitachi"
      },
      {
        "part": "HD74LS295",
        "manufacturer": "Renesas"
      },
      {
        "part": "UPD74LS295",
        "manufacturer": "NEC"
      },
      {
        "part": "MB74LS295",
        "manufacturer": "Fujitsu"
      },
      {
        "part": "M74LS295",
        "manufacturer": "SGS-Thomson"
      },
      {
        "part": "M74LS295",
        "manufacturer": "STMicroelectronics"
      },
      {
        "part": "RM74LS295",
        "manufacturer": "Raytheon"
      },
      {
        "part": "CD74LS295",
        "manufacturer": "RCA"
      },
      {
        "part": "CD74LS295",
        "manufacturer": "Harris"
      }
    ],
    "era": "1970s-present",
    "pinCount": 14,
    "packages": [
      "DIP-14"
    ],
    "datasheets": [
      {
        "url": "https://www.alldatasheet.com/view.jsp?Searchword=74LS295"
      },
      {
        "url": "https://www.datasheetarchive.com/74LS295-datasheet.html"
      }
    ],
    "replacements": [
      {
        "part": "74LS195",
        "kind": "functional",
        "note": "always-driven outputs"
      },
      {
        "part": "74LS323",
        "kind": "functional",
        "note": "byte-wide 3-state universal register"
      }
    ],
    "commonality": "N",
    "availability": "Check distributors",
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
        "source": "hand-authored TTL reference (verify against datasheet)"
      },
      "replacements": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "hand-authored replacement guidance"
      }
    },
    "pinout": [
      "DS1",
      "P0",
      "P1",
      "P2",
      "P3",
      "S0",
      "GND",
      "Q3",
      "Q2",
      "Q1",
      "Q0",
      "DS0",
      "OE",
      "VCC"
    ],
    "specs": [
      {
        "label": "Supply voltage",
        "value": "5V"
      },
      {
        "label": "Era",
        "value": "1970s-present"
      },
      {
        "label": "Packages",
        "value": "DIP-14"
      }
    ],
    "simulatorDeviceId": "74LS295",
    "howItWorks": "4-bit right-shift/parallel-load register with 3-state outputs: load/shift select steers each rising clock, and an output-enable floats all four outputs for bus sharing.\n\nA bus-oriented nibble shifter used in disk and communication controllers of the era."
  },
  {
    "slug": "74ls298",
    "id": "74LS298",
    "kind": "part",
    "category": "logic",
    "subcategory": "Mux",
    "technology": "TTL (Low-power Schottky)",
    "description": "Quad 2-to-1 Multiplexer with Storage",
    "partNumbers": [
      {
        "part": "74LS298",
        "manufacturer": "Generic"
      },
      {
        "part": "SN74LS298",
        "manufacturer": "Texas Instruments"
      },
      {
        "part": "DM74LS298",
        "manufacturer": "Fairchild"
      },
      {
        "part": "DM74LS298",
        "manufacturer": "National Semiconductor"
      },
      {
        "part": "F74LS298",
        "manufacturer": "Fairchild"
      },
      {
        "part": "MC74LS298",
        "manufacturer": "Motorola"
      },
      {
        "part": "MC74LS298",
        "manufacturer": "ON Semiconductor"
      },
      {
        "part": "N74LS298",
        "manufacturer": "Signetics"
      },
      {
        "part": "N74LS298",
        "manufacturer": "Philips"
      },
      {
        "part": "S74LS298",
        "manufacturer": "Signetics"
      },
      {
        "part": "AM74LS298",
        "manufacturer": "AMD"
      },
      {
        "part": "TC74LS298",
        "manufacturer": "Toshiba"
      },
      {
        "part": "HD74LS298",
        "manufacturer": "Hitachi"
      },
      {
        "part": "HD74LS298",
        "manufacturer": "Renesas"
      },
      {
        "part": "UPD74LS298",
        "manufacturer": "NEC"
      },
      {
        "part": "MB74LS298",
        "manufacturer": "Fujitsu"
      },
      {
        "part": "M74LS298",
        "manufacturer": "SGS-Thomson"
      },
      {
        "part": "M74LS298",
        "manufacturer": "STMicroelectronics"
      },
      {
        "part": "RM74LS298",
        "manufacturer": "Raytheon"
      },
      {
        "part": "CD74LS298",
        "manufacturer": "RCA"
      },
      {
        "part": "CD74LS298",
        "manufacturer": "Harris"
      }
    ],
    "era": "1970s-present",
    "pinCount": 16,
    "packages": [
      "DIP-16"
    ],
    "datasheets": [
      {
        "url": "https://www.ti.com/lit/ds/symlink/sn74ls298.pdf"
      },
      {
        "url": "https://www.alldatasheet.com/view.jsp?Searchword=74LS298"
      },
      {
        "url": "https://www.datasheetarchive.com/74LS298-datasheet.html"
      }
    ],
    "replacements": [
      {
        "part": "74LS399",
        "kind": "functional",
        "note": "the register-styled sibling"
      },
      {
        "part": "74LS157",
        "kind": "functional",
        "note": "mux into a '175, two packages"
      }
    ],
    "commonality": "N",
    "availability": "Check distributors",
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
        "source": "hand-authored TTL reference (verify against datasheet)"
      },
      "functionTable": {
        "status": "unconfirmed",
        "confidence": "high",
        "source": "hand-authored from standard TTL function tables"
      },
      "replacements": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "hand-authored replacement guidance"
      }
    },
    "pinout": [
      "B2",
      "A2",
      "A1",
      "Q1",
      "Q2",
      "B3",
      "B4",
      "GND",
      "S",
      "CLK",
      "Q4",
      "Q3",
      "A3",
      "A4",
      "B1",
      "VCC"
    ],
    "specs": [
      {
        "label": "Supply voltage",
        "value": "5V"
      },
      {
        "label": "Era",
        "value": "1970s-present"
      },
      {
        "label": "Packages",
        "value": "DIP-16"
      }
    ],
    "simulatorDeviceId": "74LS298",
    "howItWorks": "Quad 2-to-1 multiplexer WITH storage: word-select picks nibble A or B, and the selected nibble is captured into an internal register on the falling clock edge - mux and register fused into one part.\n\nPerfect for double-buffered data paths: select between two sources and hold the choice stable for the downstream logic regardless of source changes. The '399 is the same concept with the register-first perspective.",
    "functionTable": {
      "inputHeaders": [
        "WS",
        "CLK"
      ],
      "outputHeaders": [
        "Q (×4)"
      ],
      "rows": [
        {
          "inputs": [
            "L",
            "↓"
          ],
          "outputs": [
            "A captured"
          ]
        },
        {
          "inputs": [
            "H",
            "↓"
          ],
          "outputs": [
            "B captured"
          ]
        },
        {
          "inputs": [
            "X",
            "H/L"
          ],
          "outputs": [
            "hold"
          ]
        }
      ]
    }
  },
  {
    "slug": "74ls299",
    "id": "74LS299",
    "kind": "part",
    "category": "logic",
    "subcategory": "Shift register",
    "technology": "TTL (Low-power Schottky)",
    "description": "8‑bit universal shift/storage register (bi‑directional)",
    "partNumbers": [
      {
        "part": "74LS299",
        "manufacturer": "Generic"
      },
      {
        "part": "SN74LS299",
        "manufacturer": "Texas Instruments"
      },
      {
        "part": "DM74LS299",
        "manufacturer": "Fairchild"
      },
      {
        "part": "DM74LS299",
        "manufacturer": "National Semiconductor"
      },
      {
        "part": "F74LS299",
        "manufacturer": "Fairchild"
      },
      {
        "part": "MC74LS299",
        "manufacturer": "Motorola"
      },
      {
        "part": "MC74LS299",
        "manufacturer": "ON Semiconductor"
      },
      {
        "part": "N74LS299",
        "manufacturer": "Signetics"
      },
      {
        "part": "N74LS299",
        "manufacturer": "Philips"
      },
      {
        "part": "S74LS299",
        "manufacturer": "Signetics"
      },
      {
        "part": "AM74LS299",
        "manufacturer": "AMD"
      },
      {
        "part": "TC74LS299",
        "manufacturer": "Toshiba"
      },
      {
        "part": "HD74LS299",
        "manufacturer": "Hitachi"
      },
      {
        "part": "HD74LS299",
        "manufacturer": "Renesas"
      },
      {
        "part": "UPD74LS299",
        "manufacturer": "NEC"
      },
      {
        "part": "MB74LS299",
        "manufacturer": "Fujitsu"
      },
      {
        "part": "M74LS299",
        "manufacturer": "SGS-Thomson"
      },
      {
        "part": "M74LS299",
        "manufacturer": "STMicroelectronics"
      },
      {
        "part": "RM74LS299",
        "manufacturer": "Raytheon"
      },
      {
        "part": "CD74LS299",
        "manufacturer": "RCA"
      },
      {
        "part": "CD74LS299",
        "manufacturer": "Harris"
      }
    ],
    "era": "1970s-present",
    "pinCount": 20,
    "packages": [
      "DIP-20"
    ],
    "datasheets": [
      {
        "url": "https://www.ti.com/lit/ds/symlink/sn74ls299.pdf"
      },
      {
        "url": "https://www.futurlec.com/74LS/74LS299.shtml"
      },
      {
        "url": "https://www.alldatasheet.com/view.jsp?Searchword=74LS299"
      },
      {
        "url": "https://www.datasheetarchive.com/74LS299-datasheet.html"
      }
    ],
    "replacements": [
      {
        "part": "74HCT299",
        "kind": "drop-in",
        "note": "CMOS, TTL-compatible inputs"
      },
      {
        "part": "74LS323",
        "kind": "functional",
        "note": "same part with synchronous clear"
      }
    ],
    "similarParts": "Similar: 74LS194 (4‑bit universal), 74LS595 (serial‑in with latch in HC family)",
    "commonality": "N",
    "availability": "Surplus/eBay",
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
        "source": "hand-authored TTL reference (verify against datasheet)"
      },
      "functionTable": {
        "status": "unconfirmed",
        "confidence": "high",
        "source": "hand-authored from standard TTL function tables"
      },
      "replacements": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "hand-authored replacement guidance"
      }
    },
    "pinout": [
      "S0",
      "OE1",
      "OE2",
      "I/O6",
      "I/O4",
      "I/O2",
      "I/O0",
      "Q1",
      "Q3",
      "GND",
      "CLK",
      "I/O3",
      "I/O1",
      "DS0",
      "Q0",
      "Q7",
      "I/O7",
      "DS7",
      "S1",
      "VCC"
    ],
    "specs": [
      {
        "label": "Supply voltage",
        "value": "5V"
      },
      {
        "label": "Era",
        "value": "1970s-present"
      },
      {
        "label": "Packages",
        "value": "DIP-20"
      }
    ],
    "simulatorDeviceId": "74LS299",
    "howItWorks": "8-bit universal shift/storage register in only 20 pins: the parallel I/O pins are bidirectional 3-state - the same eight pins are inputs during load and outputs during read-back, gated by two output enables. S1/S0 select hold/shift-right/shift-left/load; async clear; QA and QH also have dedicated pins for cascading.\n\nThe pin-sharing trick makes it the densest TTL byte shifter - common in bus-connected serialisers (floppy controllers, network interfaces). Mind the enables during load: driving the pins while the outputs are on is a bus fight.",
    "functionTable": {
      "inputHeaders": [
        "/CLR",
        "S1 S0",
        "CLK"
      ],
      "outputHeaders": [
        "A/QA..H/QH"
      ],
      "rows": [
        {
          "inputs": [
            "L",
            "X X",
            "X"
          ],
          "outputs": [
            "00000000"
          ],
          "note": "async clear"
        },
        {
          "inputs": [
            "H",
            "L L",
            "X"
          ],
          "outputs": [
            "hold"
          ]
        },
        {
          "inputs": [
            "H",
            "L H",
            "↑"
          ],
          "outputs": [
            "shift right"
          ]
        },
        {
          "inputs": [
            "H",
            "H L",
            "↑"
          ],
          "outputs": [
            "shift left"
          ]
        },
        {
          "inputs": [
            "H",
            "H H",
            "↑"
          ],
          "outputs": [
            "load from pins"
          ],
          "note": "outputs must be disabled"
        }
      ]
    }
  },
  {
    "slug": "74ls322",
    "id": "74LS322",
    "kind": "part",
    "category": "logic",
    "subcategory": "Shift register",
    "technology": "TTL (Low-power Schottky)",
    "description": "8-Bit Shift Register with Sign Extend",
    "partNumbers": [
      {
        "part": "74LS322",
        "manufacturer": "Generic"
      },
      {
        "part": "SN74LS322",
        "manufacturer": "Texas Instruments"
      },
      {
        "part": "DM74LS322",
        "manufacturer": "Fairchild"
      },
      {
        "part": "DM74LS322",
        "manufacturer": "National Semiconductor"
      },
      {
        "part": "F74LS322",
        "manufacturer": "Fairchild"
      },
      {
        "part": "MC74LS322",
        "manufacturer": "Motorola"
      },
      {
        "part": "MC74LS322",
        "manufacturer": "ON Semiconductor"
      },
      {
        "part": "N74LS322",
        "manufacturer": "Signetics"
      },
      {
        "part": "N74LS322",
        "manufacturer": "Philips"
      },
      {
        "part": "S74LS322",
        "manufacturer": "Signetics"
      },
      {
        "part": "AM74LS322",
        "manufacturer": "AMD"
      },
      {
        "part": "TC74LS322",
        "manufacturer": "Toshiba"
      },
      {
        "part": "HD74LS322",
        "manufacturer": "Hitachi"
      },
      {
        "part": "HD74LS322",
        "manufacturer": "Renesas"
      },
      {
        "part": "UPD74LS322",
        "manufacturer": "NEC"
      },
      {
        "part": "MB74LS322",
        "manufacturer": "Fujitsu"
      },
      {
        "part": "M74LS322",
        "manufacturer": "SGS-Thomson"
      },
      {
        "part": "M74LS322",
        "manufacturer": "STMicroelectronics"
      },
      {
        "part": "RM74LS322",
        "manufacturer": "Raytheon"
      },
      {
        "part": "CD74LS322",
        "manufacturer": "RCA"
      },
      {
        "part": "CD74LS322",
        "manufacturer": "Harris"
      }
    ],
    "era": "1970s-present",
    "pinCount": 20,
    "packages": [
      "DIP-20"
    ],
    "datasheets": [
      {
        "url": "https://www.alldatasheet.com/view.jsp?Searchword=74LS322"
      },
      {
        "url": "https://www.datasheetarchive.com/74LS322-datasheet.html"
      }
    ],
    "replacements": [
      {
        "part": "74LS299",
        "kind": "functional",
        "note": "universal shifter; add external sign feedback"
      }
    ],
    "commonality": "N",
    "availability": "Check distributors",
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
        "source": "hand-authored TTL reference (verify against datasheet)"
      },
      "replacements": {
        "status": "unconfirmed",
        "confidence": "low",
        "source": "hand-authored replacement guidance"
      }
    },
    "pinout": [
      "S/P",
      "P7",
      "P6",
      "Q7",
      "P5",
      "Q6",
      "P4",
      "Q5",
      "P3",
      "GND",
      "CLK",
      "Q3",
      "Q2",
      "P2",
      "Q1",
      "P1",
      "Q0",
      "P0",
      "DS",
      "VCC"
    ],
    "specs": [
      {
        "label": "Supply voltage",
        "value": "5V"
      },
      {
        "label": "Era",
        "value": "1970s-present"
      },
      {
        "label": "Packages",
        "value": "DIP-20"
      }
    ],
    "simulatorDeviceId": "74LS322",
    "howItWorks": "8-bit shift register with sign extend: a serial/parallel register whose shift-in source can be the current MSB (arithmetic shift right - the sign bit replicates), plus 3-state outputs sharing the parallel pins.\n\nBuilt for serial arithmetic units: shifting a two's-complement value right while preserving its sign without external gating."
  },
  {
    "slug": "74ls323",
    "id": "74LS323",
    "kind": "part",
    "category": "logic",
    "subcategory": "Shift register",
    "technology": "TTL (Low-power Schottky)",
    "description": "8-Bit Universal Shift Register with Tri-State",
    "partNumbers": [
      {
        "part": "74LS323",
        "manufacturer": "Generic"
      },
      {
        "part": "SN74LS323",
        "manufacturer": "Texas Instruments"
      },
      {
        "part": "DM74LS323",
        "manufacturer": "Fairchild"
      },
      {
        "part": "DM74LS323",
        "manufacturer": "National Semiconductor"
      },
      {
        "part": "F74LS323",
        "manufacturer": "Fairchild"
      },
      {
        "part": "MC74LS323",
        "manufacturer": "Motorola"
      },
      {
        "part": "MC74LS323",
        "manufacturer": "ON Semiconductor"
      },
      {
        "part": "N74LS323",
        "manufacturer": "Signetics"
      },
      {
        "part": "N74LS323",
        "manufacturer": "Philips"
      },
      {
        "part": "S74LS323",
        "manufacturer": "Signetics"
      },
      {
        "part": "AM74LS323",
        "manufacturer": "AMD"
      },
      {
        "part": "TC74LS323",
        "manufacturer": "Toshiba"
      },
      {
        "part": "HD74LS323",
        "manufacturer": "Hitachi"
      },
      {
        "part": "HD74LS323",
        "manufacturer": "Renesas"
      },
      {
        "part": "UPD74LS323",
        "manufacturer": "NEC"
      },
      {
        "part": "MB74LS323",
        "manufacturer": "Fujitsu"
      },
      {
        "part": "M74LS323",
        "manufacturer": "SGS-Thomson"
      },
      {
        "part": "M74LS323",
        "manufacturer": "STMicroelectronics"
      },
      {
        "part": "RM74LS323",
        "manufacturer": "Raytheon"
      },
      {
        "part": "CD74LS323",
        "manufacturer": "RCA"
      },
      {
        "part": "CD74LS323",
        "manufacturer": "Harris"
      }
    ],
    "era": "1970s-present",
    "pinCount": 20,
    "packages": [
      "DIP-20"
    ],
    "datasheets": [
      {
        "url": "https://www.alldatasheet.com/view.jsp?Searchword=74LS323"
      },
      {
        "url": "https://www.datasheetarchive.com/74LS323-datasheet.html"
      }
    ],
    "replacements": [
      {
        "part": "74LS299",
        "kind": "functional",
        "note": "async-clear sibling"
      },
      {
        "part": "74HCT323",
        "kind": "drop-in",
        "note": "CMOS version where available"
      }
    ],
    "commonality": "N",
    "availability": "Check distributors",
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
        "source": "hand-authored TTL reference (verify against datasheet)"
      },
      "replacements": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "hand-authored replacement guidance"
      }
    },
    "pinout": [
      "S0",
      "OE",
      "P0",
      "Q0",
      "P1",
      "Q1",
      "P2",
      "Q2",
      "P3",
      "GND",
      "Q5/P4",
      "P5",
      "Q6",
      "P6",
      "Q7",
      "P7",
      "DSL",
      "DSR",
      "S1",
      "VCC"
    ],
    "specs": [
      {
        "label": "Supply voltage",
        "value": "5V"
      },
      {
        "label": "Era",
        "value": "1970s-present"
      },
      {
        "label": "Packages",
        "value": "DIP-20"
      }
    ],
    "simulatorDeviceId": "74LS323",
    "howItWorks": "8-bit universal shift/storage register with bidirectional 3-state I/O pins - the '299 with its clear made SYNCHRONOUS: /CLR low zeroes the register on the next rising edge, keeping every state change clock-aligned.\n\nChoose it over the '299 exactly as the '163 over the '161: when the design treats the register as a fully synchronous element."
  },
  {
    "slug": "74ls352",
    "id": "74LS352",
    "kind": "part",
    "category": "logic",
    "subcategory": "Mux",
    "technology": "TTL (Low-power Schottky)",
    "description": "Dual 4-to-1 Data Selector/Multiplexer with Inverted Outputs",
    "partNumbers": [
      {
        "part": "74LS352",
        "manufacturer": "Generic"
      },
      {
        "part": "SN74LS352",
        "manufacturer": "Texas Instruments"
      },
      {
        "part": "DM74LS352",
        "manufacturer": "Fairchild"
      },
      {
        "part": "DM74LS352",
        "manufacturer": "National Semiconductor"
      },
      {
        "part": "F74LS352",
        "manufacturer": "Fairchild"
      },
      {
        "part": "MC74LS352",
        "manufacturer": "Motorola"
      },
      {
        "part": "MC74LS352",
        "manufacturer": "ON Semiconductor"
      },
      {
        "part": "N74LS352",
        "manufacturer": "Signetics"
      },
      {
        "part": "N74LS352",
        "manufacturer": "Philips"
      },
      {
        "part": "S74LS352",
        "manufacturer": "Signetics"
      },
      {
        "part": "AM74LS352",
        "manufacturer": "AMD"
      },
      {
        "part": "TC74LS352",
        "manufacturer": "Toshiba"
      },
      {
        "part": "HD74LS352",
        "manufacturer": "Hitachi"
      },
      {
        "part": "HD74LS352",
        "manufacturer": "Renesas"
      },
      {
        "part": "UPD74LS352",
        "manufacturer": "NEC"
      },
      {
        "part": "MB74LS352",
        "manufacturer": "Fujitsu"
      },
      {
        "part": "M74LS352",
        "manufacturer": "SGS-Thomson"
      },
      {
        "part": "M74LS352",
        "manufacturer": "STMicroelectronics"
      },
      {
        "part": "RM74LS352",
        "manufacturer": "Raytheon"
      },
      {
        "part": "CD74LS352",
        "manufacturer": "RCA"
      },
      {
        "part": "CD74LS352",
        "manufacturer": "Harris"
      }
    ],
    "era": "1970s-present",
    "pinCount": 16,
    "packages": [
      "DIP-16"
    ],
    "datasheets": [
      {
        "url": "https://www.alldatasheet.com/view.jsp?Searchword=74LS352"
      },
      {
        "url": "https://www.datasheetarchive.com/74LS352-datasheet.html"
      }
    ],
    "replacements": [
      {
        "part": "74LS153",
        "kind": "functional",
        "note": "non-inverting sibling"
      },
      {
        "part": "74LS353",
        "kind": "functional",
        "note": "3-state inverting version"
      }
    ],
    "commonality": "N",
    "availability": "Check distributors",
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
        "source": "hand-authored TTL reference (verify against datasheet)"
      },
      "functionTable": {
        "status": "unconfirmed",
        "confidence": "high",
        "source": "hand-authored from standard TTL function tables"
      },
      "replacements": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "hand-authored replacement guidance"
      }
    },
    "pinout": [
      "1G",
      "B",
      "1C3",
      "1C2",
      "1C1",
      "1C0",
      "1Y",
      "GND",
      "2Y",
      "2C0",
      "2C1",
      "2C2",
      "2C3",
      "A",
      "2G",
      "VCC"
    ],
    "specs": [
      {
        "label": "Supply voltage",
        "value": "5V"
      },
      {
        "label": "Era",
        "value": "1970s-present"
      },
      {
        "label": "Packages",
        "value": "DIP-16"
      }
    ],
    "simulatorDeviceId": "74LS352",
    "howItWorks": "Dual 4-to-1 multiplexer with INVERTED outputs - the '153 with complemented data out, saving the internal buffer stage.\n\nChosen where inversion is free downstream; otherwise identical selection behaviour per half with individual strobes.",
    "functionTable": {
      "inputHeaders": [
        "/G",
        "B A"
      ],
      "outputHeaders": [
        "/Y"
      ],
      "rows": [
        {
          "inputs": [
            "H",
            "X"
          ],
          "outputs": [
            "H"
          ],
          "note": "per half"
        },
        {
          "inputs": [
            "L",
            "n"
          ],
          "outputs": [
            "/Cn"
          ],
          "note": "complement of selected input"
        }
      ]
    }
  },
  {
    "slug": "74ls353",
    "id": "74LS353",
    "kind": "part",
    "category": "logic",
    "subcategory": "Mux",
    "technology": "TTL (Low-power Schottky)",
    "description": "Dual 4-to-1 Data Selector with Tri-State Inverted Outputs",
    "partNumbers": [
      {
        "part": "74LS353",
        "manufacturer": "Generic"
      },
      {
        "part": "SN74LS353",
        "manufacturer": "Texas Instruments"
      },
      {
        "part": "DM74LS353",
        "manufacturer": "Fairchild"
      },
      {
        "part": "DM74LS353",
        "manufacturer": "National Semiconductor"
      },
      {
        "part": "F74LS353",
        "manufacturer": "Fairchild"
      },
      {
        "part": "MC74LS353",
        "manufacturer": "Motorola"
      },
      {
        "part": "MC74LS353",
        "manufacturer": "ON Semiconductor"
      },
      {
        "part": "N74LS353",
        "manufacturer": "Signetics"
      },
      {
        "part": "N74LS353",
        "manufacturer": "Philips"
      },
      {
        "part": "S74LS353",
        "manufacturer": "Signetics"
      },
      {
        "part": "AM74LS353",
        "manufacturer": "AMD"
      },
      {
        "part": "TC74LS353",
        "manufacturer": "Toshiba"
      },
      {
        "part": "HD74LS353",
        "manufacturer": "Hitachi"
      },
      {
        "part": "HD74LS353",
        "manufacturer": "Renesas"
      },
      {
        "part": "UPD74LS353",
        "manufacturer": "NEC"
      },
      {
        "part": "MB74LS353",
        "manufacturer": "Fujitsu"
      },
      {
        "part": "M74LS353",
        "manufacturer": "SGS-Thomson"
      },
      {
        "part": "M74LS353",
        "manufacturer": "STMicroelectronics"
      },
      {
        "part": "RM74LS353",
        "manufacturer": "Raytheon"
      },
      {
        "part": "CD74LS353",
        "manufacturer": "RCA"
      },
      {
        "part": "CD74LS353",
        "manufacturer": "Harris"
      }
    ],
    "era": "1970s-present",
    "pinCount": 16,
    "packages": [
      "DIP-16"
    ],
    "datasheets": [
      {
        "url": "https://www.alldatasheet.com/view.jsp?Searchword=74LS353"
      },
      {
        "url": "https://www.datasheetarchive.com/74LS353-datasheet.html"
      }
    ],
    "replacements": [
      {
        "part": "74LS253",
        "kind": "functional",
        "note": "non-inverting 3-state sibling"
      },
      {
        "part": "74LS352",
        "kind": "functional",
        "note": "always-driven inverting version"
      }
    ],
    "commonality": "N",
    "availability": "Check distributors",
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
        "source": "hand-authored TTL reference (verify against datasheet)"
      },
      "functionTable": {
        "status": "unconfirmed",
        "confidence": "high",
        "source": "hand-authored from standard TTL function tables"
      },
      "replacements": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "hand-authored replacement guidance"
      }
    },
    "pinout": [
      "1G",
      "B",
      "1C3",
      "1C2",
      "1C1",
      "1C0",
      "1Y",
      "GND",
      "2Y",
      "2C0",
      "2C1",
      "2C2",
      "2C3",
      "A",
      "2G",
      "VCC"
    ],
    "specs": [
      {
        "label": "Supply voltage",
        "value": "5V"
      },
      {
        "label": "Era",
        "value": "1970s-present"
      },
      {
        "label": "Packages",
        "value": "DIP-16"
      }
    ],
    "simulatorDeviceId": "74LS353",
    "howItWorks": "Dual 4-to-1 multiplexer with 3-state inverted outputs - the '253's inverting twin: per-half output enables float the outputs, selected data arrives complemented.\n\nBus multiplexing into active-low consumers without an extra inverter.",
    "functionTable": {
      "inputHeaders": [
        "/OE",
        "B A"
      ],
      "outputHeaders": [
        "/Y"
      ],
      "rows": [
        {
          "inputs": [
            "H",
            "X"
          ],
          "outputs": [
            "Z"
          ],
          "note": "per half"
        },
        {
          "inputs": [
            "L",
            "n"
          ],
          "outputs": [
            "/Cn"
          ]
        }
      ]
    }
  },
  {
    "slug": "74ls365",
    "id": "74LS365",
    "kind": "part",
    "category": "logic",
    "subcategory": "Buffer/driver",
    "technology": "TTL (Low-power Schottky)",
    "description": "Hex Buffer with Tri-State Outputs (Common Enable)",
    "partNumbers": [
      {
        "part": "74LS365",
        "manufacturer": "Generic"
      },
      {
        "part": "SN74LS365",
        "manufacturer": "Texas Instruments"
      },
      {
        "part": "DM74LS365",
        "manufacturer": "Fairchild"
      },
      {
        "part": "DM74LS365",
        "manufacturer": "National Semiconductor"
      },
      {
        "part": "F74LS365",
        "manufacturer": "Fairchild"
      },
      {
        "part": "MC74LS365",
        "manufacturer": "Motorola"
      },
      {
        "part": "MC74LS365",
        "manufacturer": "ON Semiconductor"
      },
      {
        "part": "N74LS365",
        "manufacturer": "Signetics"
      },
      {
        "part": "N74LS365",
        "manufacturer": "Philips"
      },
      {
        "part": "S74LS365",
        "manufacturer": "Signetics"
      },
      {
        "part": "AM74LS365",
        "manufacturer": "AMD"
      },
      {
        "part": "TC74LS365",
        "manufacturer": "Toshiba"
      },
      {
        "part": "HD74LS365",
        "manufacturer": "Hitachi"
      },
      {
        "part": "HD74LS365",
        "manufacturer": "Renesas"
      },
      {
        "part": "UPD74LS365",
        "manufacturer": "NEC"
      },
      {
        "part": "MB74LS365",
        "manufacturer": "Fujitsu"
      },
      {
        "part": "M74LS365",
        "manufacturer": "SGS-Thomson"
      },
      {
        "part": "M74LS365",
        "manufacturer": "STMicroelectronics"
      },
      {
        "part": "RM74LS365",
        "manufacturer": "Raytheon"
      },
      {
        "part": "CD74LS365",
        "manufacturer": "RCA"
      },
      {
        "part": "CD74LS365",
        "manufacturer": "Harris"
      }
    ],
    "era": "1970s-present",
    "pinCount": 16,
    "packages": [
      "DIP-16"
    ],
    "datasheets": [
      {
        "url": "https://www.futurlec.com/74LS/74LS365.shtml"
      },
      {
        "url": "https://www.alldatasheet.com/view.jsp?Searchword=74LS365"
      },
      {
        "url": "https://www.datasheetarchive.com/74LS365-datasheet.html"
      }
    ],
    "replacements": [
      {
        "part": "74LS367",
        "kind": "functional",
        "note": "4+2 split enables"
      },
      {
        "part": "74LS244",
        "kind": "functional",
        "note": "octal, two 4-bit groups"
      }
    ],
    "commonality": "N",
    "availability": "Check distributors",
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
        "source": "hand-authored TTL reference (verify against datasheet)"
      },
      "functionTable": {
        "status": "unconfirmed",
        "confidence": "high",
        "source": "hand-authored from standard TTL function tables"
      },
      "replacements": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "hand-authored replacement guidance"
      }
    },
    "pinout": [
      "G1",
      "1A",
      "1Y",
      "2A",
      "2Y",
      "3A",
      "3Y",
      "GND",
      "4Y",
      "4A",
      "5Y",
      "5A",
      "6Y",
      "6A",
      "G2",
      "VCC"
    ],
    "specs": [
      {
        "label": "Supply voltage",
        "value": "5V"
      },
      {
        "label": "Era",
        "value": "1970s-present"
      },
      {
        "label": "Packages",
        "value": "DIP-16"
      }
    ],
    "simulatorDeviceId": "74LS365",
    "howItWorks": "Hex non-inverting buffer with 3-state outputs under a shared two-input enable (both /G1 and /G2 low to drive).\n\nSix lines through one gate condition - address buffering on 6-bit fields, control-signal isolation. The '367 splits the six as 4+2 instead.",
    "functionTable": {
      "inputHeaders": [
        "/G1·/G2",
        "A"
      ],
      "outputHeaders": [
        "Y"
      ],
      "rows": [
        {
          "inputs": [
            "L",
            "H"
          ],
          "outputs": [
            "H"
          ]
        },
        {
          "inputs": [
            "L",
            "L"
          ],
          "outputs": [
            "L"
          ]
        },
        {
          "inputs": [
            "H",
            "X"
          ],
          "outputs": [
            "Z"
          ]
        }
      ]
    }
  },
  {
    "slug": "74ls366",
    "id": "74LS366",
    "kind": "part",
    "category": "logic",
    "subcategory": "Buffer/driver",
    "technology": "TTL (Low-power Schottky)",
    "description": "Hex Inverting Buffer with Tri-State Outputs (Common Enable)",
    "partNumbers": [
      {
        "part": "74LS366",
        "manufacturer": "Generic"
      },
      {
        "part": "SN74LS366",
        "manufacturer": "Texas Instruments"
      },
      {
        "part": "DM74LS366",
        "manufacturer": "Fairchild"
      },
      {
        "part": "DM74LS366",
        "manufacturer": "National Semiconductor"
      },
      {
        "part": "F74LS366",
        "manufacturer": "Fairchild"
      },
      {
        "part": "MC74LS366",
        "manufacturer": "Motorola"
      },
      {
        "part": "MC74LS366",
        "manufacturer": "ON Semiconductor"
      },
      {
        "part": "N74LS366",
        "manufacturer": "Signetics"
      },
      {
        "part": "N74LS366",
        "manufacturer": "Philips"
      },
      {
        "part": "S74LS366",
        "manufacturer": "Signetics"
      },
      {
        "part": "AM74LS366",
        "manufacturer": "AMD"
      },
      {
        "part": "TC74LS366",
        "manufacturer": "Toshiba"
      },
      {
        "part": "HD74LS366",
        "manufacturer": "Hitachi"
      },
      {
        "part": "HD74LS366",
        "manufacturer": "Renesas"
      },
      {
        "part": "UPD74LS366",
        "manufacturer": "NEC"
      },
      {
        "part": "MB74LS366",
        "manufacturer": "Fujitsu"
      },
      {
        "part": "M74LS366",
        "manufacturer": "SGS-Thomson"
      },
      {
        "part": "M74LS366",
        "manufacturer": "STMicroelectronics"
      },
      {
        "part": "RM74LS366",
        "manufacturer": "Raytheon"
      },
      {
        "part": "CD74LS366",
        "manufacturer": "RCA"
      },
      {
        "part": "CD74LS366",
        "manufacturer": "Harris"
      }
    ],
    "era": "1970s-present",
    "pinCount": 16,
    "packages": [
      "DIP-16"
    ],
    "datasheets": [
      {
        "url": "https://www.alldatasheet.com/view.jsp?Searchword=74LS366"
      },
      {
        "url": "https://www.datasheetarchive.com/74LS366-datasheet.html"
      }
    ],
    "replacements": [
      {
        "part": "74LS368",
        "kind": "functional",
        "note": "4+2 split enables"
      },
      {
        "part": "74LS240",
        "kind": "functional",
        "note": "octal inverting"
      }
    ],
    "commonality": "N",
    "availability": "Check distributors",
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
        "source": "hand-authored TTL reference (verify against datasheet)"
      },
      "functionTable": {
        "status": "unconfirmed",
        "confidence": "high",
        "source": "hand-authored from standard TTL function tables"
      },
      "replacements": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "hand-authored replacement guidance"
      }
    },
    "pinout": [
      "G1",
      "1A",
      "1Y",
      "2A",
      "2Y",
      "3A",
      "3Y",
      "GND",
      "4Y",
      "4A",
      "5Y",
      "5A",
      "6Y",
      "6A",
      "G2",
      "VCC"
    ],
    "specs": [
      {
        "label": "Supply voltage",
        "value": "5V"
      },
      {
        "label": "Era",
        "value": "1970s-present"
      },
      {
        "label": "Packages",
        "value": "DIP-16"
      }
    ],
    "simulatorDeviceId": "74LS366",
    "howItWorks": "Hex INVERTING 3-state buffer with the '365's shared two-input enable.\n\nSame roles with a polarity flip included.",
    "functionTable": {
      "inputHeaders": [
        "/G1·/G2",
        "A"
      ],
      "outputHeaders": [
        "Y"
      ],
      "rows": [
        {
          "inputs": [
            "L",
            "H"
          ],
          "outputs": [
            "L"
          ],
          "note": "inverting"
        },
        {
          "inputs": [
            "L",
            "L"
          ],
          "outputs": [
            "H"
          ]
        },
        {
          "inputs": [
            "H",
            "X"
          ],
          "outputs": [
            "Z"
          ]
        }
      ]
    }
  },
  {
    "slug": "74ls367",
    "id": "74LS367",
    "kind": "part",
    "category": "logic",
    "subcategory": "Buffer/driver",
    "technology": "TTL (Low-power Schottky)",
    "description": "Hex buffer/line driver, 3‑state outputs",
    "partNumbers": [
      {
        "part": "74LS367",
        "manufacturer": "Generic"
      },
      {
        "part": "SN74LS367",
        "manufacturer": "Texas Instruments"
      },
      {
        "part": "DM74LS367",
        "manufacturer": "Fairchild"
      },
      {
        "part": "DM74LS367",
        "manufacturer": "National Semiconductor"
      },
      {
        "part": "F74LS367",
        "manufacturer": "Fairchild"
      },
      {
        "part": "MC74LS367",
        "manufacturer": "Motorola"
      },
      {
        "part": "MC74LS367",
        "manufacturer": "ON Semiconductor"
      },
      {
        "part": "N74LS367",
        "manufacturer": "Signetics"
      },
      {
        "part": "N74LS367",
        "manufacturer": "Philips"
      },
      {
        "part": "S74LS367",
        "manufacturer": "Signetics"
      },
      {
        "part": "AM74LS367",
        "manufacturer": "AMD"
      },
      {
        "part": "TC74LS367",
        "manufacturer": "Toshiba"
      },
      {
        "part": "HD74LS367",
        "manufacturer": "Hitachi"
      },
      {
        "part": "HD74LS367",
        "manufacturer": "Renesas"
      },
      {
        "part": "UPD74LS367",
        "manufacturer": "NEC"
      },
      {
        "part": "MB74LS367",
        "manufacturer": "Fujitsu"
      },
      {
        "part": "M74LS367",
        "manufacturer": "SGS-Thomson"
      },
      {
        "part": "M74LS367",
        "manufacturer": "STMicroelectronics"
      },
      {
        "part": "RM74LS367",
        "manufacturer": "Raytheon"
      },
      {
        "part": "CD74LS367",
        "manufacturer": "RCA"
      },
      {
        "part": "CD74LS367",
        "manufacturer": "Harris"
      }
    ],
    "era": "1970s-present",
    "pinCount": 16,
    "packages": [
      "DIP-16"
    ],
    "datasheets": [
      {
        "url": "https://www.futurlec.com/74LS/74LS367.shtml"
      },
      {
        "url": "https://www.alldatasheet.com/view.jsp?Searchword=74LS367"
      },
      {
        "url": "https://www.datasheetarchive.com/74LS367-datasheet.html"
      }
    ],
    "replacements": [
      {
        "part": "74HCT367",
        "kind": "drop-in",
        "note": "CMOS, TTL-compatible inputs"
      },
      {
        "part": "74LS365",
        "kind": "functional",
        "note": "single shared enable"
      },
      {
        "part": "74LS244",
        "kind": "functional",
        "note": "octal 4+4"
      }
    ],
    "similarParts": "Similar: 74LS365 (inverting enables), 74LS244 (octal)",
    "commonality": "M",
    "availability": "Digi‑Key/Mouser; common for control lines",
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
        "source": "hand-authored TTL reference (verify against datasheet)"
      },
      "functionTable": {
        "status": "unconfirmed",
        "confidence": "high",
        "source": "hand-authored from standard TTL function tables"
      },
      "replacements": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "hand-authored replacement guidance"
      }
    },
    "pinout": [
      "1G",
      "1A1",
      "1Y1",
      "1A2",
      "1Y2",
      "1A3",
      "1Y3",
      "GND",
      "1Y4",
      "1A4",
      "2Y2",
      "2A2",
      "2Y1",
      "2A1",
      "2G",
      "VCC"
    ],
    "specs": [
      {
        "label": "Supply voltage",
        "value": "5V"
      },
      {
        "label": "Era",
        "value": "1970s-present"
      },
      {
        "label": "Packages",
        "value": "DIP-16"
      }
    ],
    "simulatorDeviceId": "74LS367",
    "howItWorks": "Hex non-inverting 3-state buffer split 4+2: one enable controls four buffers, another the remaining two - a practical split for address (4) plus control (2) line groups.\n\nA 6502-era staple (the classic DMA/address isolation buffer in many home computers).",
    "functionTable": {
      "inputHeaders": [
        "/G",
        "A"
      ],
      "outputHeaders": [
        "Y"
      ],
      "rows": [
        {
          "inputs": [
            "L",
            "H"
          ],
          "outputs": [
            "H"
          ],
          "note": "per group (4 or 2)"
        },
        {
          "inputs": [
            "L",
            "L"
          ],
          "outputs": [
            "L"
          ]
        },
        {
          "inputs": [
            "H",
            "X"
          ],
          "outputs": [
            "Z"
          ]
        }
      ]
    }
  },
  {
    "slug": "74ls368",
    "id": "74LS368",
    "kind": "part",
    "category": "logic",
    "subcategory": "Buffer/driver",
    "technology": "TTL (Low-power Schottky)",
    "description": "Hex inverting buffer/line driver, 3‑state outputs",
    "partNumbers": [
      {
        "part": "74LS368",
        "manufacturer": "Generic"
      },
      {
        "part": "SN74LS368",
        "manufacturer": "Texas Instruments"
      },
      {
        "part": "DM74LS368",
        "manufacturer": "Fairchild"
      },
      {
        "part": "DM74LS368",
        "manufacturer": "National Semiconductor"
      },
      {
        "part": "F74LS368",
        "manufacturer": "Fairchild"
      },
      {
        "part": "MC74LS368",
        "manufacturer": "Motorola"
      },
      {
        "part": "MC74LS368",
        "manufacturer": "ON Semiconductor"
      },
      {
        "part": "N74LS368",
        "manufacturer": "Signetics"
      },
      {
        "part": "N74LS368",
        "manufacturer": "Philips"
      },
      {
        "part": "S74LS368",
        "manufacturer": "Signetics"
      },
      {
        "part": "AM74LS368",
        "manufacturer": "AMD"
      },
      {
        "part": "TC74LS368",
        "manufacturer": "Toshiba"
      },
      {
        "part": "HD74LS368",
        "manufacturer": "Hitachi"
      },
      {
        "part": "HD74LS368",
        "manufacturer": "Renesas"
      },
      {
        "part": "UPD74LS368",
        "manufacturer": "NEC"
      },
      {
        "part": "MB74LS368",
        "manufacturer": "Fujitsu"
      },
      {
        "part": "M74LS368",
        "manufacturer": "SGS-Thomson"
      },
      {
        "part": "M74LS368",
        "manufacturer": "STMicroelectronics"
      },
      {
        "part": "RM74LS368",
        "manufacturer": "Raytheon"
      },
      {
        "part": "CD74LS368",
        "manufacturer": "RCA"
      },
      {
        "part": "CD74LS368",
        "manufacturer": "Harris"
      }
    ],
    "era": "1970s-present",
    "pinCount": 16,
    "packages": [
      "DIP-16"
    ],
    "datasheets": [
      {
        "url": "https://www.futurlec.com/74LS/74LS368.shtml"
      },
      {
        "url": "https://www.alldatasheet.com/view.jsp?Searchword=74LS368"
      },
      {
        "url": "https://www.datasheetarchive.com/74LS368-datasheet.html"
      }
    ],
    "replacements": [
      {
        "part": "74HCT368",
        "kind": "drop-in",
        "note": "CMOS, TTL-compatible inputs"
      },
      {
        "part": "74LS366",
        "kind": "functional",
        "note": "single shared enable"
      }
    ],
    "similarParts": "Similar: 74LS367 (non‑inverting), 74LS240 (octal inverting)",
    "commonality": "M",
    "availability": "Digi‑Key/Mouser",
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
        "source": "hand-authored TTL reference (verify against datasheet)"
      },
      "functionTable": {
        "status": "unconfirmed",
        "confidence": "high",
        "source": "hand-authored from standard TTL function tables"
      },
      "replacements": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "hand-authored replacement guidance"
      }
    },
    "pinout": [
      "1G",
      "1A1",
      "1Y1",
      "1A2",
      "1Y2",
      "1A3",
      "1Y3",
      "GND",
      "1Y4",
      "1A4",
      "2Y2",
      "2A2",
      "2Y1",
      "2A1",
      "2G",
      "VCC"
    ],
    "specs": [
      {
        "label": "Supply voltage",
        "value": "5V"
      },
      {
        "label": "Era",
        "value": "1970s-present"
      },
      {
        "label": "Packages",
        "value": "DIP-16"
      }
    ],
    "simulatorDeviceId": "74LS368",
    "howItWorks": "Hex INVERTING 3-state buffer with the '367's 4+2 enable split.\n\nThe inverting twin for active-low bus conventions.",
    "functionTable": {
      "inputHeaders": [
        "/G",
        "A"
      ],
      "outputHeaders": [
        "Y"
      ],
      "rows": [
        {
          "inputs": [
            "L",
            "H"
          ],
          "outputs": [
            "L"
          ],
          "note": "inverting, per group"
        },
        {
          "inputs": [
            "L",
            "L"
          ],
          "outputs": [
            "H"
          ]
        },
        {
          "inputs": [
            "H",
            "X"
          ],
          "outputs": [
            "Z"
          ]
        }
      ]
    }
  },
  {
    "slug": "74ls373",
    "id": "74LS373",
    "kind": "part",
    "category": "logic",
    "subcategory": "Latch",
    "technology": "TTL (Low-power Schottky)",
    "description": "Octal transparent latch with 3‑state outputs",
    "partNumbers": [
      {
        "part": "74LS373",
        "manufacturer": "Generic"
      },
      {
        "part": "SN74LS373",
        "manufacturer": "Texas Instruments"
      },
      {
        "part": "DM74LS373",
        "manufacturer": "Fairchild"
      },
      {
        "part": "DM74LS373",
        "manufacturer": "National Semiconductor"
      },
      {
        "part": "F74LS373",
        "manufacturer": "Fairchild"
      },
      {
        "part": "MC74LS373",
        "manufacturer": "Motorola"
      },
      {
        "part": "MC74LS373",
        "manufacturer": "ON Semiconductor"
      },
      {
        "part": "N74LS373",
        "manufacturer": "Signetics"
      },
      {
        "part": "N74LS373",
        "manufacturer": "Philips"
      },
      {
        "part": "S74LS373",
        "manufacturer": "Signetics"
      },
      {
        "part": "AM74LS373",
        "manufacturer": "AMD"
      },
      {
        "part": "TC74LS373",
        "manufacturer": "Toshiba"
      },
      {
        "part": "HD74LS373",
        "manufacturer": "Hitachi"
      },
      {
        "part": "HD74LS373",
        "manufacturer": "Renesas"
      },
      {
        "part": "UPD74LS373",
        "manufacturer": "NEC"
      },
      {
        "part": "MB74LS373",
        "manufacturer": "Fujitsu"
      },
      {
        "part": "M74LS373",
        "manufacturer": "SGS-Thomson"
      },
      {
        "part": "M74LS373",
        "manufacturer": "STMicroelectronics"
      },
      {
        "part": "RM74LS373",
        "manufacturer": "Raytheon"
      },
      {
        "part": "CD74LS373",
        "manufacturer": "RCA"
      },
      {
        "part": "CD74LS373",
        "manufacturer": "Harris"
      }
    ],
    "era": "1970s-present",
    "pinCount": 20,
    "packages": [
      "DIP-20"
    ],
    "datasheets": [
      {
        "url": "https://www.ti.com/lit/ds/symlink/sn74ls373.pdf"
      },
      {
        "url": "https://www.futurlec.com/74LS/74LS373.shtml"
      },
      {
        "url": "https://www.alldatasheet.com/view.jsp?Searchword=74LS373"
      },
      {
        "url": "https://www.datasheetarchive.com/74LS373-datasheet.html"
      }
    ],
    "replacements": [
      {
        "part": "74HCT373",
        "kind": "drop-in",
        "note": "CMOS, TTL-compatible inputs"
      },
      {
        "part": "74LS573",
        "kind": "functional",
        "note": "same latch with straight-through pinout (inputs one side, outputs the other)"
      },
      {
        "part": "74LS374",
        "kind": "functional",
        "note": "edge-triggered where transparency is unwanted"
      }
    ],
    "similarParts": "Similar: 74LS374 (edge‑triggered FF), 74LS573 (same function, different pinout)",
    "commonality": "Y",
    "availability": "Digi‑Key/Mouser; very common address/data latch",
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
        "source": "hand-authored TTL reference (verify against datasheet)"
      },
      "functionTable": {
        "status": "unconfirmed",
        "confidence": "high",
        "source": "hand-authored from standard TTL function tables"
      },
      "replacements": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "hand-authored replacement guidance"
      }
    },
    "pinout": [
      "OE",
      "Q0",
      "D0",
      "D1",
      "Q1",
      "Q2",
      "D2",
      "D3",
      "Q3",
      "GND",
      "LE",
      "Q4",
      "D4",
      "D5",
      "Q5",
      "Q6",
      "D6",
      "D7",
      "Q7",
      "VCC"
    ],
    "specs": [
      {
        "label": "Supply voltage",
        "value": "5V"
      },
      {
        "label": "Era",
        "value": "1970s-present"
      },
      {
        "label": "Packages",
        "value": "DIP-20"
      }
    ],
    "simulatorDeviceId": "74LS373",
    "howItWorks": "Eight transparent D latches with a common latch-enable (LE) and a common active-low output-enable (/OE) driving 3-state outputs. While LE is high the outputs follow the inputs; when LE falls, the byte freezes. /OE high floats all eight outputs without affecting the stored data.\n\nThe address-latch of the microprocessor era: multiplexed-bus CPUs (8085, 8088, Z80 peripherals) strobe the low address byte into a '373 with ALE. Transparency matters - the address flows through combinationally while ALE is high, then holds.",
    "functionTable": {
      "inputHeaders": [
        "/OE",
        "LE",
        "D"
      ],
      "outputHeaders": [
        "Q"
      ],
      "rows": [
        {
          "inputs": [
            "L",
            "H",
            "H"
          ],
          "outputs": [
            "H"
          ],
          "note": "transparent"
        },
        {
          "inputs": [
            "L",
            "H",
            "L"
          ],
          "outputs": [
            "L"
          ],
          "note": "transparent"
        },
        {
          "inputs": [
            "L",
            "L",
            "X"
          ],
          "outputs": [
            "Qn"
          ],
          "note": "latched"
        },
        {
          "inputs": [
            "H",
            "X",
            "X"
          ],
          "outputs": [
            "Z"
          ],
          "note": "outputs floating; latch still follows LE"
        }
      ]
    }
  },
  {
    "slug": "74ls374",
    "id": "74LS374",
    "kind": "part",
    "category": "logic",
    "subcategory": "Register",
    "technology": "TTL (Low-power Schottky)",
    "description": "Octal D‑type flip‑flop with 3‑state outputs",
    "partNumbers": [
      {
        "part": "74LS374",
        "manufacturer": "Generic"
      },
      {
        "part": "SN74LS374",
        "manufacturer": "Texas Instruments"
      },
      {
        "part": "DM74LS374",
        "manufacturer": "Fairchild"
      },
      {
        "part": "DM74LS374",
        "manufacturer": "National Semiconductor"
      },
      {
        "part": "F74LS374",
        "manufacturer": "Fairchild"
      },
      {
        "part": "MC74LS374",
        "manufacturer": "Motorola"
      },
      {
        "part": "MC74LS374",
        "manufacturer": "ON Semiconductor"
      },
      {
        "part": "N74LS374",
        "manufacturer": "Signetics"
      },
      {
        "part": "N74LS374",
        "manufacturer": "Philips"
      },
      {
        "part": "S74LS374",
        "manufacturer": "Signetics"
      },
      {
        "part": "AM74LS374",
        "manufacturer": "AMD"
      },
      {
        "part": "TC74LS374",
        "manufacturer": "Toshiba"
      },
      {
        "part": "HD74LS374",
        "manufacturer": "Hitachi"
      },
      {
        "part": "HD74LS374",
        "manufacturer": "Renesas"
      },
      {
        "part": "UPD74LS374",
        "manufacturer": "NEC"
      },
      {
        "part": "MB74LS374",
        "manufacturer": "Fujitsu"
      },
      {
        "part": "M74LS374",
        "manufacturer": "SGS-Thomson"
      },
      {
        "part": "M74LS374",
        "manufacturer": "STMicroelectronics"
      },
      {
        "part": "RM74LS374",
        "manufacturer": "Raytheon"
      },
      {
        "part": "CD74LS374",
        "manufacturer": "RCA"
      },
      {
        "part": "CD74LS374",
        "manufacturer": "Harris"
      }
    ],
    "era": "1970s-present",
    "pinCount": 20,
    "packages": [
      "DIP-20"
    ],
    "datasheets": [
      {
        "url": "https://www.ti.com/lit/ds/symlink/sn74ls374.pdf"
      },
      {
        "url": "https://www.futurlec.com/74LS/74LS374.shtml"
      },
      {
        "url": "https://www.alldatasheet.com/view.jsp?Searchword=74LS374"
      },
      {
        "url": "https://www.datasheetarchive.com/74LS374-datasheet.html"
      }
    ],
    "replacements": [
      {
        "part": "74HCT374",
        "kind": "drop-in",
        "note": "CMOS, TTL-compatible inputs"
      },
      {
        "part": "74LS574",
        "kind": "functional",
        "note": "same register with straight-through pinout"
      },
      {
        "part": "74LS377",
        "kind": "functional",
        "note": "clock-enable instead of 3-state outputs"
      }
    ],
    "similarParts": "Similar: 74LS273 (no 3‑state), 74LS373 (level‑sensitive latch)",
    "commonality": "Y",
    "availability": "Digi‑Key/Mouser; common bus register",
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
        "source": "hand-authored TTL reference (verify against datasheet)"
      },
      "functionTable": {
        "status": "unconfirmed",
        "confidence": "high",
        "source": "hand-authored from standard TTL function tables"
      },
      "replacements": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "hand-authored replacement guidance"
      }
    },
    "pinout": [
      "OE",
      "Q0",
      "D0",
      "D1",
      "Q1",
      "Q2",
      "D2",
      "D3",
      "Q3",
      "GND",
      "CLK",
      "Q4",
      "D4",
      "D5",
      "Q5",
      "Q6",
      "D6",
      "D7",
      "Q7",
      "VCC"
    ],
    "specs": [
      {
        "label": "Supply voltage",
        "value": "5V"
      },
      {
        "label": "Era",
        "value": "1970s-present"
      },
      {
        "label": "Packages",
        "value": "DIP-20"
      }
    ],
    "simulatorDeviceId": "74LS374",
    "howItWorks": "Eight positive-edge-triggered D flip-flops with 3-state outputs behind a common active-low output-enable. One rising clock edge captures the whole byte; /OE high floats the outputs while the stored data stays put.\n\nThe standard bus-interface register: output ports latched from a data bus, pipeline registers, and readback registers that sit directly on the bus thanks to the 3-state drivers. Unlike the '373 there is no transparency - data appears only after the edge.",
    "functionTable": {
      "inputHeaders": [
        "/OE",
        "CLK",
        "D"
      ],
      "outputHeaders": [
        "Q"
      ],
      "rows": [
        {
          "inputs": [
            "L",
            "↑",
            "H"
          ],
          "outputs": [
            "H"
          ]
        },
        {
          "inputs": [
            "L",
            "↑",
            "L"
          ],
          "outputs": [
            "L"
          ]
        },
        {
          "inputs": [
            "L",
            "L",
            "X"
          ],
          "outputs": [
            "Qn"
          ],
          "note": "hold"
        },
        {
          "inputs": [
            "H",
            "X",
            "X"
          ],
          "outputs": [
            "Z"
          ],
          "note": "outputs floating; register still clocks"
        }
      ]
    }
  },
  {
    "slug": "74ls375",
    "id": "74LS375",
    "kind": "part",
    "category": "logic",
    "subcategory": "Latch",
    "technology": "TTL (Low-power Schottky)",
    "description": "Quad D‑type latch with 3‑state outputs",
    "partNumbers": [
      {
        "part": "74LS375",
        "manufacturer": "Generic"
      },
      {
        "part": "SN74LS375",
        "manufacturer": "Texas Instruments"
      },
      {
        "part": "DM74LS375",
        "manufacturer": "Fairchild"
      },
      {
        "part": "DM74LS375",
        "manufacturer": "National Semiconductor"
      },
      {
        "part": "F74LS375",
        "manufacturer": "Fairchild"
      },
      {
        "part": "MC74LS375",
        "manufacturer": "Motorola"
      },
      {
        "part": "MC74LS375",
        "manufacturer": "ON Semiconductor"
      },
      {
        "part": "N74LS375",
        "manufacturer": "Signetics"
      },
      {
        "part": "N74LS375",
        "manufacturer": "Philips"
      },
      {
        "part": "S74LS375",
        "manufacturer": "Signetics"
      },
      {
        "part": "AM74LS375",
        "manufacturer": "AMD"
      },
      {
        "part": "TC74LS375",
        "manufacturer": "Toshiba"
      },
      {
        "part": "HD74LS375",
        "manufacturer": "Hitachi"
      },
      {
        "part": "HD74LS375",
        "manufacturer": "Renesas"
      },
      {
        "part": "UPD74LS375",
        "manufacturer": "NEC"
      },
      {
        "part": "MB74LS375",
        "manufacturer": "Fujitsu"
      },
      {
        "part": "M74LS375",
        "manufacturer": "SGS-Thomson"
      },
      {
        "part": "M74LS375",
        "manufacturer": "STMicroelectronics"
      },
      {
        "part": "RM74LS375",
        "manufacturer": "Raytheon"
      },
      {
        "part": "CD74LS375",
        "manufacturer": "RCA"
      },
      {
        "part": "CD74LS375",
        "manufacturer": "Harris"
      }
    ],
    "era": "1970s-present",
    "pinCount": 16,
    "packages": [
      "DIP-16"
    ],
    "datasheets": [
      {
        "url": "https://www.ti.com/lit/ds/symlink/sn74ls375.pdf"
      },
      {
        "url": "https://www.futurlec.com/74LS/74LS375.shtml"
      },
      {
        "url": "https://www.alldatasheet.com/view.jsp?Searchword=74LS375"
      },
      {
        "url": "https://www.datasheetarchive.com/74LS375-datasheet.html"
      }
    ],
    "replacements": [
      {
        "part": "74LS75",
        "kind": "functional",
        "note": "same four latches, classic mid-package power pinout"
      },
      {
        "part": "74HCT375",
        "kind": "drop-in",
        "note": "CMOS version where available"
      },
      {
        "part": "74LS373",
        "kind": "functional",
        "note": "eight latches with 3-state outputs"
      }
    ],
    "similarParts": "Similar: 74LS373 (octal), 74LS75 (4‑bit latch no 3‑state)",
    "commonality": "N",
    "availability": "Surplus/eBay",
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
        "source": "hand-authored TTL reference (verify against datasheet)"
      },
      "functionTable": {
        "status": "unconfirmed",
        "confidence": "high",
        "source": "hand-authored from standard TTL function tables"
      },
      "replacements": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "hand-authored replacement guidance"
      }
    },
    "pinout": [
      "1D",
      "1QN",
      "1Q",
      "G12",
      "2Q",
      "2QN",
      "2D",
      "GND",
      "3D",
      "3QN",
      "3Q",
      "G34",
      "4Q",
      "4QN",
      "4D",
      "VCC"
    ],
    "specs": [
      {
        "label": "Supply voltage",
        "value": "5V"
      },
      {
        "label": "Era",
        "value": "1970s-present"
      },
      {
        "label": "Packages",
        "value": "DIP-16"
      }
    ],
    "simulatorDeviceId": "74LS375",
    "howItWorks": "Four transparent D latches arranged as two pairs, each pair sharing a latch-enable - functionally the '75 with a friendlier corner-power pinout. While an enable is high its pair of latches follows the D inputs; when it falls they hold. Q and /Q are both brought out.\n\nUsed for small holding registers on data nibbles and for grabbing settings from a bus under software strobe control.",
    "functionTable": {
      "inputHeaders": [
        "LE",
        "D"
      ],
      "outputHeaders": [
        "Q"
      ],
      "rows": [
        {
          "inputs": [
            "H",
            "H"
          ],
          "outputs": [
            "H"
          ],
          "note": "transparent"
        },
        {
          "inputs": [
            "H",
            "L"
          ],
          "outputs": [
            "L"
          ],
          "note": "transparent"
        },
        {
          "inputs": [
            "L",
            "X"
          ],
          "outputs": [
            "Qn"
          ],
          "note": "latched"
        }
      ]
    }
  },
  {
    "slug": "74ls377",
    "id": "74LS377",
    "kind": "part",
    "category": "logic",
    "subcategory": "Register",
    "technology": "TTL (Low-power Schottky)",
    "description": "Octal D‑type register (edge‑triggered) with enable",
    "partNumbers": [
      {
        "part": "74LS377",
        "manufacturer": "Generic"
      },
      {
        "part": "SN74LS377",
        "manufacturer": "Texas Instruments"
      },
      {
        "part": "DM74LS377",
        "manufacturer": "Fairchild"
      },
      {
        "part": "DM74LS377",
        "manufacturer": "National Semiconductor"
      },
      {
        "part": "F74LS377",
        "manufacturer": "Fairchild"
      },
      {
        "part": "MC74LS377",
        "manufacturer": "Motorola"
      },
      {
        "part": "MC74LS377",
        "manufacturer": "ON Semiconductor"
      },
      {
        "part": "N74LS377",
        "manufacturer": "Signetics"
      },
      {
        "part": "N74LS377",
        "manufacturer": "Philips"
      },
      {
        "part": "S74LS377",
        "manufacturer": "Signetics"
      },
      {
        "part": "AM74LS377",
        "manufacturer": "AMD"
      },
      {
        "part": "TC74LS377",
        "manufacturer": "Toshiba"
      },
      {
        "part": "HD74LS377",
        "manufacturer": "Hitachi"
      },
      {
        "part": "HD74LS377",
        "manufacturer": "Renesas"
      },
      {
        "part": "UPD74LS377",
        "manufacturer": "NEC"
      },
      {
        "part": "MB74LS377",
        "manufacturer": "Fujitsu"
      },
      {
        "part": "M74LS377",
        "manufacturer": "SGS-Thomson"
      },
      {
        "part": "M74LS377",
        "manufacturer": "STMicroelectronics"
      },
      {
        "part": "RM74LS377",
        "manufacturer": "Raytheon"
      },
      {
        "part": "CD74LS377",
        "manufacturer": "RCA"
      },
      {
        "part": "CD74LS377",
        "manufacturer": "Harris"
      }
    ],
    "era": "1970s-present",
    "pinCount": 20,
    "packages": [
      "DIP-20"
    ],
    "datasheets": [
      {
        "url": "https://www.ti.com/lit/ds/symlink/sn74ls377.pdf"
      },
      {
        "url": "https://www.futurlec.com/74LS/74LS377.shtml"
      },
      {
        "url": "https://www.alldatasheet.com/view.jsp?Searchword=74LS377"
      },
      {
        "url": "https://www.datasheetarchive.com/74LS377-datasheet.html"
      }
    ],
    "replacements": [
      {
        "part": "74HCT377",
        "kind": "drop-in",
        "note": "CMOS, TTL-compatible inputs"
      },
      {
        "part": "74LS374",
        "kind": "functional",
        "note": "3-state outputs instead of clock enable"
      },
      {
        "part": "74LS273",
        "kind": "functional",
        "note": "clear instead of enable"
      }
    ],
    "similarParts": "Similar: 74LS273 (clear), 74LS374 (tri‑state outputs)",
    "commonality": "M",
    "availability": "Digi‑Key/Mouser",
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
        "source": "hand-authored TTL reference (verify against datasheet)"
      },
      "functionTable": {
        "status": "unconfirmed",
        "confidence": "high",
        "source": "hand-authored from standard TTL function tables"
      },
      "replacements": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "hand-authored replacement guidance"
      }
    },
    "pinout": [
      "E",
      "Q0",
      "D0",
      "D1",
      "Q1",
      "Q2",
      "D2",
      "D3",
      "Q3",
      "GND",
      "CLK",
      "Q4",
      "D4",
      "D5",
      "Q5",
      "Q6",
      "D6",
      "D7",
      "Q7",
      "VCC"
    ],
    "specs": [
      {
        "label": "Supply voltage",
        "value": "5V"
      },
      {
        "label": "Era",
        "value": "1970s-present"
      },
      {
        "label": "Packages",
        "value": "DIP-20"
      }
    ],
    "simulatorDeviceId": "74LS377",
    "howItWorks": "Eight positive-edge D flip-flops with a common clock and a common active-low clock-enable (/E): the register captures a new byte on the rising edge only when /E is low, otherwise it holds - a synchronous load control with no asynchronous side effects.\n\nWhere the '374 gates its OUTPUTS, the '377 gates its INPUT clocking, keeping outputs always driven. That makes it the right register for CPU-writable control ports: decode the address into /E and every write updates the byte cleanly on the clock.",
    "functionTable": {
      "inputHeaders": [
        "/E",
        "CLK",
        "D"
      ],
      "outputHeaders": [
        "Q"
      ],
      "rows": [
        {
          "inputs": [
            "L",
            "↑",
            "H"
          ],
          "outputs": [
            "H"
          ],
          "note": "load"
        },
        {
          "inputs": [
            "L",
            "↑",
            "L"
          ],
          "outputs": [
            "L"
          ],
          "note": "load"
        },
        {
          "inputs": [
            "H",
            "↑",
            "X"
          ],
          "outputs": [
            "Qn"
          ],
          "note": "hold - enable gates the capture"
        }
      ]
    }
  },
  {
    "slug": "74ls378",
    "id": "74LS378",
    "kind": "part",
    "category": "logic",
    "subcategory": "Flip-flop",
    "technology": "TTL (Low-power Schottky)",
    "description": "Hex D-Type Flip-Flops with Enable",
    "partNumbers": [
      {
        "part": "74LS378",
        "manufacturer": "Generic"
      },
      {
        "part": "SN74LS378",
        "manufacturer": "Texas Instruments"
      },
      {
        "part": "DM74LS378",
        "manufacturer": "Fairchild"
      },
      {
        "part": "DM74LS378",
        "manufacturer": "National Semiconductor"
      },
      {
        "part": "F74LS378",
        "manufacturer": "Fairchild"
      },
      {
        "part": "MC74LS378",
        "manufacturer": "Motorola"
      },
      {
        "part": "MC74LS378",
        "manufacturer": "ON Semiconductor"
      },
      {
        "part": "N74LS378",
        "manufacturer": "Signetics"
      },
      {
        "part": "N74LS378",
        "manufacturer": "Philips"
      },
      {
        "part": "S74LS378",
        "manufacturer": "Signetics"
      },
      {
        "part": "AM74LS378",
        "manufacturer": "AMD"
      },
      {
        "part": "TC74LS378",
        "manufacturer": "Toshiba"
      },
      {
        "part": "HD74LS378",
        "manufacturer": "Hitachi"
      },
      {
        "part": "HD74LS378",
        "manufacturer": "Renesas"
      },
      {
        "part": "UPD74LS378",
        "manufacturer": "NEC"
      },
      {
        "part": "MB74LS378",
        "manufacturer": "Fujitsu"
      },
      {
        "part": "M74LS378",
        "manufacturer": "SGS-Thomson"
      },
      {
        "part": "M74LS378",
        "manufacturer": "STMicroelectronics"
      },
      {
        "part": "RM74LS378",
        "manufacturer": "Raytheon"
      },
      {
        "part": "CD74LS378",
        "manufacturer": "RCA"
      },
      {
        "part": "CD74LS378",
        "manufacturer": "Harris"
      }
    ],
    "era": "1970s-present",
    "pinCount": 16,
    "packages": [
      "DIP-16"
    ],
    "datasheets": [
      {
        "url": "https://www.ti.com/lit/ds/symlink/sn74ls378.pdf"
      },
      {
        "url": "https://www.alldatasheet.com/view.jsp?Searchword=74LS378"
      },
      {
        "url": "https://www.datasheetarchive.com/74LS378-datasheet.html"
      }
    ],
    "replacements": [
      {
        "part": "74LS377",
        "kind": "functional",
        "note": "eight bits, same enable scheme"
      },
      {
        "part": "74LS174",
        "kind": "functional",
        "note": "hex D register with clear instead of enable"
      }
    ],
    "commonality": "N",
    "availability": "Check distributors",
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
        "source": "hand-authored TTL reference (verify against datasheet)"
      },
      "functionTable": {
        "status": "unconfirmed",
        "confidence": "high",
        "source": "hand-authored from standard TTL function tables"
      },
      "replacements": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "hand-authored replacement guidance"
      }
    },
    "pinout": [
      "G",
      "1Q",
      "1D",
      "2D",
      "2Q",
      "3Q",
      "3D",
      "GND",
      "4Q",
      "4D",
      "CLK",
      "5Q",
      "5D",
      "6D",
      "6Q",
      "VCC"
    ],
    "specs": [
      {
        "label": "Supply voltage",
        "value": "5V"
      },
      {
        "label": "Era",
        "value": "1970s-present"
      },
      {
        "label": "Packages",
        "value": "DIP-16"
      }
    ],
    "simulatorDeviceId": "74LS378",
    "howItWorks": "Six positive-edge D flip-flops with a common clock and common active-low enable - the hex, Q-only version of the '377 idea in 16 pins. With /E low a rising edge loads all six bits; with /E high they hold.\n\nSuits six-bit control latches and pipeline slices where a synchronous hold beats an async clear.",
    "functionTable": {
      "inputHeaders": [
        "/E",
        "CLK",
        "D"
      ],
      "outputHeaders": [
        "Q"
      ],
      "rows": [
        {
          "inputs": [
            "L",
            "↑",
            "H"
          ],
          "outputs": [
            "H"
          ],
          "note": "load"
        },
        {
          "inputs": [
            "L",
            "↑",
            "L"
          ],
          "outputs": [
            "L"
          ],
          "note": "load"
        },
        {
          "inputs": [
            "H",
            "↑",
            "X"
          ],
          "outputs": [
            "Qn"
          ],
          "note": "hold"
        }
      ]
    }
  },
  {
    "slug": "74ls379",
    "id": "74LS379",
    "kind": "part",
    "category": "logic",
    "subcategory": "Flip-flop",
    "technology": "TTL (Low-power Schottky)",
    "description": "Quad D-Type Flip-Flops with Enable",
    "partNumbers": [
      {
        "part": "74LS379",
        "manufacturer": "Generic"
      },
      {
        "part": "SN74LS379",
        "manufacturer": "Texas Instruments"
      },
      {
        "part": "DM74LS379",
        "manufacturer": "Fairchild"
      },
      {
        "part": "DM74LS379",
        "manufacturer": "National Semiconductor"
      },
      {
        "part": "F74LS379",
        "manufacturer": "Fairchild"
      },
      {
        "part": "MC74LS379",
        "manufacturer": "Motorola"
      },
      {
        "part": "MC74LS379",
        "manufacturer": "ON Semiconductor"
      },
      {
        "part": "N74LS379",
        "manufacturer": "Signetics"
      },
      {
        "part": "N74LS379",
        "manufacturer": "Philips"
      },
      {
        "part": "S74LS379",
        "manufacturer": "Signetics"
      },
      {
        "part": "AM74LS379",
        "manufacturer": "AMD"
      },
      {
        "part": "TC74LS379",
        "manufacturer": "Toshiba"
      },
      {
        "part": "HD74LS379",
        "manufacturer": "Hitachi"
      },
      {
        "part": "HD74LS379",
        "manufacturer": "Renesas"
      },
      {
        "part": "UPD74LS379",
        "manufacturer": "NEC"
      },
      {
        "part": "MB74LS379",
        "manufacturer": "Fujitsu"
      },
      {
        "part": "M74LS379",
        "manufacturer": "SGS-Thomson"
      },
      {
        "part": "M74LS379",
        "manufacturer": "STMicroelectronics"
      },
      {
        "part": "RM74LS379",
        "manufacturer": "Raytheon"
      },
      {
        "part": "CD74LS379",
        "manufacturer": "RCA"
      },
      {
        "part": "CD74LS379",
        "manufacturer": "Harris"
      }
    ],
    "era": "1970s-present",
    "pinCount": 16,
    "packages": [
      "DIP-16"
    ],
    "datasheets": [
      {
        "url": "https://www.alldatasheet.com/view.jsp?Searchword=74LS379"
      },
      {
        "url": "https://www.datasheetarchive.com/74LS379-datasheet.html"
      }
    ],
    "replacements": [
      {
        "part": "74LS378",
        "kind": "functional",
        "note": "six bits, Q only"
      },
      {
        "part": "74LS175",
        "kind": "functional",
        "note": "quad D with clear instead of enable"
      }
    ],
    "commonality": "N",
    "availability": "Check distributors",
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
        "source": "hand-authored TTL reference (verify against datasheet)"
      },
      "functionTable": {
        "status": "unconfirmed",
        "confidence": "high",
        "source": "hand-authored from standard TTL function tables"
      },
      "replacements": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "hand-authored replacement guidance"
      }
    },
    "pinout": [
      "G",
      "1Q",
      "1QN",
      "1D",
      "2D",
      "2QN",
      "2Q",
      "GND",
      "CLK",
      "3Q",
      "3QN",
      "3D",
      "4D",
      "4QN",
      "4Q",
      "VCC"
    ],
    "specs": [
      {
        "label": "Supply voltage",
        "value": "5V"
      },
      {
        "label": "Era",
        "value": "1970s-present"
      },
      {
        "label": "Packages",
        "value": "DIP-16"
      }
    ],
    "simulatorDeviceId": "74LS379",
    "howItWorks": "Four positive-edge D flip-flops with common clock and common active-low enable, bringing out both Q and /Q per bit - the quad sibling of the '378 that spends its extra pins on complementary outputs.\n\nThe /Q outputs make next-state logic cheaper in small state machines; the synchronous enable holds state without touching the clock line.",
    "functionTable": {
      "inputHeaders": [
        "/E",
        "CLK",
        "D"
      ],
      "outputHeaders": [
        "Q",
        "/Q"
      ],
      "rows": [
        {
          "inputs": [
            "L",
            "↑",
            "H"
          ],
          "outputs": [
            "H",
            "L"
          ],
          "note": "load"
        },
        {
          "inputs": [
            "L",
            "↑",
            "L"
          ],
          "outputs": [
            "L",
            "H"
          ],
          "note": "load"
        },
        {
          "inputs": [
            "H",
            "↑",
            "X"
          ],
          "outputs": [
            "Qn",
            "/Qn"
          ],
          "note": "hold"
        }
      ]
    }
  },
  {
    "slug": "74ls381",
    "id": "74LS381",
    "kind": "part",
    "category": "logic",
    "subcategory": "ALU slice",
    "technology": "TTL (Low-power Schottky)",
    "description": "4‑bit arithmetic logic unit (variant)",
    "partNumbers": [
      {
        "part": "74LS381",
        "manufacturer": "Generic"
      },
      {
        "part": "SN74LS381",
        "manufacturer": "Texas Instruments"
      },
      {
        "part": "DM74LS381",
        "manufacturer": "Fairchild"
      },
      {
        "part": "DM74LS381",
        "manufacturer": "National Semiconductor"
      },
      {
        "part": "F74LS381",
        "manufacturer": "Fairchild"
      },
      {
        "part": "MC74LS381",
        "manufacturer": "Motorola"
      },
      {
        "part": "MC74LS381",
        "manufacturer": "ON Semiconductor"
      },
      {
        "part": "N74LS381",
        "manufacturer": "Signetics"
      },
      {
        "part": "N74LS381",
        "manufacturer": "Philips"
      },
      {
        "part": "S74LS381",
        "manufacturer": "Signetics"
      },
      {
        "part": "AM74LS381",
        "manufacturer": "AMD"
      },
      {
        "part": "TC74LS381",
        "manufacturer": "Toshiba"
      },
      {
        "part": "HD74LS381",
        "manufacturer": "Hitachi"
      },
      {
        "part": "HD74LS381",
        "manufacturer": "Renesas"
      },
      {
        "part": "UPD74LS381",
        "manufacturer": "NEC"
      },
      {
        "part": "MB74LS381",
        "manufacturer": "Fujitsu"
      },
      {
        "part": "M74LS381",
        "manufacturer": "SGS-Thomson"
      },
      {
        "part": "M74LS381",
        "manufacturer": "STMicroelectronics"
      },
      {
        "part": "RM74LS381",
        "manufacturer": "Raytheon"
      },
      {
        "part": "CD74LS381",
        "manufacturer": "RCA"
      },
      {
        "part": "CD74LS381",
        "manufacturer": "Harris"
      }
    ],
    "era": "1970s-present",
    "pinCount": 20,
    "packages": [
      "DIP-20"
    ],
    "datasheets": [
      {
        "url": "https://www.alldatasheet.com/view.jsp?Searchword=74LS381"
      },
      {
        "url": "https://www.datasheetarchive.com/74LS381-datasheet.html"
      }
    ],
    "replacements": [
      {
        "part": "74LS382",
        "kind": "functional",
        "note": "same ops with overflow/carry instead of G/P"
      },
      {
        "part": "74LS181",
        "kind": "functional",
        "note": "the 32-operation classic"
      }
    ],
    "similarParts": "Similar: 74LS181 is the famous ALU; 381 is less common—verify function before substituting",
    "commonality": "N",
    "availability": "Surplus/eBay",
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
        "source": "hand-authored TTL reference (verify against datasheet)"
      },
      "functionTable": {
        "status": "unconfirmed",
        "confidence": "high",
        "source": "hand-authored from standard TTL function tables"
      },
      "replacements": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "hand-authored replacement guidance"
      }
    },
    "pinout": [
      "A0",
      "B0",
      "A1",
      "B1",
      "A2",
      "B2",
      "CN",
      "F0",
      "F1",
      "GND",
      "S1",
      "S2",
      "CN+4",
      "G",
      "P",
      "F2",
      "F3",
      "B3",
      "A3",
      "VCC"
    ],
    "specs": [
      {
        "label": "Supply voltage",
        "value": "5V"
      },
      {
        "label": "Era",
        "value": "1970s-present"
      },
      {
        "label": "Packages",
        "value": "DIP-20"
      }
    ],
    "simulatorDeviceId": "74LS381",
    "howItWorks": "4-bit ALU with a cleaner instruction set than the '181: three select bits choose eight operations (clear, B-A, A-B, A+B, XOR, OR, AND, preset), with carry-propagate/generate outputs for a '182 look-ahead tree.\n\nThe second-generation TTL datapath slice: fewer, saner ops, faster carries. The '382 swaps G/P for overflow and ripple carry-out.",
    "functionTable": {
      "inputHeaders": [
        "S2 S1 S0"
      ],
      "outputHeaders": [
        "F"
      ],
      "rows": [
        {
          "inputs": [
            "0 0 0"
          ],
          "outputs": [
            "0000"
          ],
          "note": "clear"
        },
        {
          "inputs": [
            "0 0 1"
          ],
          "outputs": [
            "B minus A"
          ]
        },
        {
          "inputs": [
            "0 1 0"
          ],
          "outputs": [
            "A minus B"
          ]
        },
        {
          "inputs": [
            "0 1 1"
          ],
          "outputs": [
            "A plus B"
          ]
        },
        {
          "inputs": [
            "1 0 0"
          ],
          "outputs": [
            "A XOR B"
          ]
        },
        {
          "inputs": [
            "1 0 1"
          ],
          "outputs": [
            "A OR B"
          ]
        },
        {
          "inputs": [
            "1 1 0"
          ],
          "outputs": [
            "A AND B"
          ]
        },
        {
          "inputs": [
            "1 1 1"
          ],
          "outputs": [
            "1111"
          ],
          "note": "preset"
        }
      ]
    }
  },
  {
    "slug": "74ls382",
    "id": "74LS382",
    "kind": "part",
    "category": "logic",
    "subcategory": "ALU",
    "technology": "TTL (Low-power Schottky)",
    "description": "4-Bit ALU with Overflow",
    "partNumbers": [
      {
        "part": "74LS382",
        "manufacturer": "Generic"
      },
      {
        "part": "SN74LS382",
        "manufacturer": "Texas Instruments"
      },
      {
        "part": "DM74LS382",
        "manufacturer": "Fairchild"
      },
      {
        "part": "DM74LS382",
        "manufacturer": "National Semiconductor"
      },
      {
        "part": "F74LS382",
        "manufacturer": "Fairchild"
      },
      {
        "part": "MC74LS382",
        "manufacturer": "Motorola"
      },
      {
        "part": "MC74LS382",
        "manufacturer": "ON Semiconductor"
      },
      {
        "part": "N74LS382",
        "manufacturer": "Signetics"
      },
      {
        "part": "N74LS382",
        "manufacturer": "Philips"
      },
      {
        "part": "S74LS382",
        "manufacturer": "Signetics"
      },
      {
        "part": "AM74LS382",
        "manufacturer": "AMD"
      },
      {
        "part": "TC74LS382",
        "manufacturer": "Toshiba"
      },
      {
        "part": "HD74LS382",
        "manufacturer": "Hitachi"
      },
      {
        "part": "HD74LS382",
        "manufacturer": "Renesas"
      },
      {
        "part": "UPD74LS382",
        "manufacturer": "NEC"
      },
      {
        "part": "MB74LS382",
        "manufacturer": "Fujitsu"
      },
      {
        "part": "M74LS382",
        "manufacturer": "SGS-Thomson"
      },
      {
        "part": "M74LS382",
        "manufacturer": "STMicroelectronics"
      },
      {
        "part": "RM74LS382",
        "manufacturer": "Raytheon"
      },
      {
        "part": "CD74LS382",
        "manufacturer": "RCA"
      },
      {
        "part": "CD74LS382",
        "manufacturer": "Harris"
      }
    ],
    "era": "1970s-present",
    "pinCount": 20,
    "packages": [
      "DIP-20"
    ],
    "datasheets": [
      {
        "url": "https://www.alldatasheet.com/view.jsp?Searchword=74LS382"
      },
      {
        "url": "https://www.datasheetarchive.com/74LS382-datasheet.html"
      }
    ],
    "replacements": [
      {
        "part": "74LS381",
        "kind": "functional",
        "note": "G/P outputs for look-ahead trees"
      }
    ],
    "commonality": "N",
    "availability": "Check distributors",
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
        "source": "hand-authored TTL reference (verify against datasheet)"
      },
      "functionTable": {
        "status": "unconfirmed",
        "confidence": "high",
        "source": "hand-authored from standard TTL function tables"
      },
      "replacements": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "hand-authored replacement guidance"
      }
    },
    "pinout": [
      "A0",
      "B0",
      "A1",
      "B1",
      "A2",
      "B2",
      "CN",
      "F0",
      "F1",
      "GND",
      "S1",
      "S2",
      "CN+4",
      "G",
      "OVR",
      "F2",
      "F3",
      "B3",
      "A3",
      "VCC"
    ],
    "specs": [
      {
        "label": "Supply voltage",
        "value": "5V"
      },
      {
        "label": "Era",
        "value": "1970s-present"
      },
      {
        "label": "Packages",
        "value": "DIP-20"
      }
    ],
    "simulatorDeviceId": "74LS382",
    "howItWorks": "The '381's sibling ALU: identical eight operations, but bringing out ripple carry-out and two's-complement OVERFLOW instead of look-ahead G/P - the right slice for a standalone 4/8-bit datapath without a '182.\n\nOverflow detection built in makes signed arithmetic flags free.",
    "functionTable": {
      "inputHeaders": [
        "S2 S1 S0"
      ],
      "outputHeaders": [
        "F"
      ],
      "rows": [
        {
          "inputs": [
            "0 0 0"
          ],
          "outputs": [
            "0000"
          ],
          "note": "clear"
        },
        {
          "inputs": [
            "0 1 1"
          ],
          "outputs": [
            "A plus B"
          ],
          "note": "with Cout and OVR"
        },
        {
          "inputs": [
            "0 1 0"
          ],
          "outputs": [
            "A minus B"
          ]
        },
        {
          "inputs": [
            "1 1 0"
          ],
          "outputs": [
            "A AND B"
          ]
        }
      ],
      "note": "Same operation set as the '381"
    }
  },
  {
    "slug": "74ls390",
    "id": "74LS390",
    "kind": "part",
    "category": "logic",
    "subcategory": "Counter",
    "technology": "TTL (Low-power Schottky)",
    "description": "Dual decade ripple counter",
    "partNumbers": [
      {
        "part": "74LS390",
        "manufacturer": "Generic"
      },
      {
        "part": "SN74LS390",
        "manufacturer": "Texas Instruments"
      },
      {
        "part": "DM74LS390",
        "manufacturer": "Fairchild"
      },
      {
        "part": "DM74LS390",
        "manufacturer": "National Semiconductor"
      },
      {
        "part": "F74LS390",
        "manufacturer": "Fairchild"
      },
      {
        "part": "MC74LS390",
        "manufacturer": "Motorola"
      },
      {
        "part": "MC74LS390",
        "manufacturer": "ON Semiconductor"
      },
      {
        "part": "N74LS390",
        "manufacturer": "Signetics"
      },
      {
        "part": "N74LS390",
        "manufacturer": "Philips"
      },
      {
        "part": "S74LS390",
        "manufacturer": "Signetics"
      },
      {
        "part": "AM74LS390",
        "manufacturer": "AMD"
      },
      {
        "part": "TC74LS390",
        "manufacturer": "Toshiba"
      },
      {
        "part": "HD74LS390",
        "manufacturer": "Hitachi"
      },
      {
        "part": "HD74LS390",
        "manufacturer": "Renesas"
      },
      {
        "part": "UPD74LS390",
        "manufacturer": "NEC"
      },
      {
        "part": "MB74LS390",
        "manufacturer": "Fujitsu"
      },
      {
        "part": "M74LS390",
        "manufacturer": "SGS-Thomson"
      },
      {
        "part": "M74LS390",
        "manufacturer": "STMicroelectronics"
      },
      {
        "part": "RM74LS390",
        "manufacturer": "Raytheon"
      },
      {
        "part": "CD74LS390",
        "manufacturer": "RCA"
      },
      {
        "part": "CD74LS390",
        "manufacturer": "Harris"
      }
    ],
    "era": "1970s-present",
    "pinCount": 16,
    "packages": [
      "DIP-16"
    ],
    "datasheets": [
      {
        "url": "https://www.ti.com/lit/ds/symlink/sn74ls390.pdf"
      },
      {
        "url": "https://www.futurlec.com/74LS/74LS390.shtml"
      },
      {
        "url": "https://www.alldatasheet.com/view.jsp?Searchword=74LS390"
      },
      {
        "url": "https://www.datasheetarchive.com/74LS390-datasheet.html"
      }
    ],
    "replacements": [
      {
        "part": "74HCT390",
        "kind": "drop-in",
        "note": "CMOS, TTL-compatible inputs"
      },
      {
        "part": "74LS90",
        "kind": "functional",
        "note": "single decade"
      }
    ],
    "similarParts": "Similar: 74LS90 + 74LS90; 74LS160 (synchronous decade)",
    "commonality": "N",
    "availability": "Surplus/eBay",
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
        "source": "hand-authored TTL reference (verify against datasheet)"
      },
      "functionTable": {
        "status": "unconfirmed",
        "confidence": "high",
        "source": "hand-authored from standard TTL function tables"
      },
      "replacements": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "hand-authored replacement guidance"
      }
    },
    "pinout": [
      "1CLKA",
      "1CLR",
      "1QA",
      "1CLKB",
      "1QB",
      "1QC",
      "1QD",
      "GND",
      "2QD",
      "2QC",
      "2QB",
      "2CLKB",
      "2QA",
      "2CLR",
      "2CLKA",
      "VCC"
    ],
    "specs": [
      {
        "label": "Supply voltage",
        "value": "5V"
      },
      {
        "label": "Era",
        "value": "1970s-present"
      },
      {
        "label": "Packages",
        "value": "DIP-16"
      }
    ],
    "simulatorDeviceId": "74LS390",
    "howItWorks": "Two independent '90-style decade counters in one 16-pin package, each with its own ÷2 stage, ÷5 stage and gated clear pair - two BCD digits or a ÷100 chain in one chip.\n\nEach half cascades internally by wiring QA to CKB. The dual package makes multi-digit frequency dividers and event counters compact; ripple-timing caveats carry over from the '90.",
    "functionTable": {
      "inputHeaders": [
        "CLR",
        "CLK"
      ],
      "outputHeaders": [
        "QD QC QB QA"
      ],
      "rows": [
        {
          "inputs": [
            "H",
            "X"
          ],
          "outputs": [
            "0 0 0 0"
          ],
          "note": "per half, active-high clear"
        },
        {
          "inputs": [
            "L",
            "↓"
          ],
          "outputs": [
            "BCD count"
          ],
          "note": "QA→CKB per half"
        }
      ]
    }
  },
  {
    "slug": "74ls393",
    "id": "74LS393",
    "kind": "part",
    "category": "logic",
    "subcategory": "Counter",
    "technology": "TTL (Low-power Schottky)",
    "description": "Dual 4‑bit ripple counter",
    "partNumbers": [
      {
        "part": "74LS393",
        "manufacturer": "Generic"
      },
      {
        "part": "SN74LS393",
        "manufacturer": "Texas Instruments"
      },
      {
        "part": "DM74LS393",
        "manufacturer": "Fairchild"
      },
      {
        "part": "DM74LS393",
        "manufacturer": "National Semiconductor"
      },
      {
        "part": "F74LS393",
        "manufacturer": "Fairchild"
      },
      {
        "part": "MC74LS393",
        "manufacturer": "Motorola"
      },
      {
        "part": "MC74LS393",
        "manufacturer": "ON Semiconductor"
      },
      {
        "part": "N74LS393",
        "manufacturer": "Signetics"
      },
      {
        "part": "N74LS393",
        "manufacturer": "Philips"
      },
      {
        "part": "S74LS393",
        "manufacturer": "Signetics"
      },
      {
        "part": "AM74LS393",
        "manufacturer": "AMD"
      },
      {
        "part": "TC74LS393",
        "manufacturer": "Toshiba"
      },
      {
        "part": "HD74LS393",
        "manufacturer": "Hitachi"
      },
      {
        "part": "HD74LS393",
        "manufacturer": "Renesas"
      },
      {
        "part": "UPD74LS393",
        "manufacturer": "NEC"
      },
      {
        "part": "MB74LS393",
        "manufacturer": "Fujitsu"
      },
      {
        "part": "M74LS393",
        "manufacturer": "SGS-Thomson"
      },
      {
        "part": "M74LS393",
        "manufacturer": "STMicroelectronics"
      },
      {
        "part": "RM74LS393",
        "manufacturer": "Raytheon"
      },
      {
        "part": "CD74LS393",
        "manufacturer": "RCA"
      },
      {
        "part": "CD74LS393",
        "manufacturer": "Harris"
      }
    ],
    "era": "1970s-present",
    "pinCount": 14,
    "packages": [
      "DIP-14"
    ],
    "datasheets": [
      {
        "url": "https://www.ti.com/lit/ds/symlink/sn74ls393.pdf"
      },
      {
        "url": "https://www.futurlec.com/74LS/74LS393.shtml"
      },
      {
        "url": "https://www.alldatasheet.com/view.jsp?Searchword=74LS393"
      },
      {
        "url": "https://www.datasheetarchive.com/74LS393-datasheet.html"
      }
    ],
    "replacements": [
      {
        "part": "74HCT393",
        "kind": "drop-in",
        "note": "CMOS, TTL-compatible inputs"
      },
      {
        "part": "74LS93",
        "kind": "functional",
        "note": "single 4-bit counter"
      }
    ],
    "similarParts": "Similar: 74LS93 (single 4‑bit), 74LS161 (synchronous)",
    "commonality": "M",
    "availability": "Digi‑Key/Mouser",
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
        "source": "hand-authored TTL reference (verify against datasheet)"
      },
      "functionTable": {
        "status": "unconfirmed",
        "confidence": "high",
        "source": "hand-authored from standard TTL function tables"
      },
      "replacements": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "hand-authored replacement guidance"
      }
    },
    "pinout": [
      "1A",
      "1CLR",
      "1QA",
      "1QB",
      "1QC",
      "1QD",
      "GND",
      "2QD",
      "2QC",
      "2QB",
      "2QA",
      "2CLR",
      "2A",
      "VCC"
    ],
    "specs": [
      {
        "label": "Supply voltage",
        "value": "5V"
      },
      {
        "label": "Era",
        "value": "1970s-present"
      },
      {
        "label": "Packages",
        "value": "DIP-14"
      }
    ],
    "simulatorDeviceId": "74LS393",
    "howItWorks": "Two independent 4-bit binary ripple counters, each with a single clock input (falling edge) and an active-high clear - a ÷256 chain in 14 pins with no external wiring.\n\nThe easiest TTL frequency divider: one package takes a clock down by any power of two to 2^8. All ripple-counter caveats apply to decoded outputs.",
    "functionTable": {
      "inputHeaders": [
        "CLR",
        "CLK"
      ],
      "outputHeaders": [
        "Q3..Q0"
      ],
      "rows": [
        {
          "inputs": [
            "H",
            "X"
          ],
          "outputs": [
            "0000"
          ],
          "note": "per half"
        },
        {
          "inputs": [
            "L",
            "↓"
          ],
          "outputs": [
            "count 0-15"
          ]
        }
      ]
    }
  },
  {
    "slug": "74ls399",
    "id": "74LS399",
    "kind": "part",
    "category": "logic",
    "subcategory": "Register",
    "technology": "TTL (Low-power Schottky)",
    "description": "Quad 2‑bit register",
    "partNumbers": [
      {
        "part": "74LS399",
        "manufacturer": "Generic"
      },
      {
        "part": "SN74LS399",
        "manufacturer": "Texas Instruments"
      },
      {
        "part": "DM74LS399",
        "manufacturer": "Fairchild"
      },
      {
        "part": "DM74LS399",
        "manufacturer": "National Semiconductor"
      },
      {
        "part": "F74LS399",
        "manufacturer": "Fairchild"
      },
      {
        "part": "MC74LS399",
        "manufacturer": "Motorola"
      },
      {
        "part": "MC74LS399",
        "manufacturer": "ON Semiconductor"
      },
      {
        "part": "N74LS399",
        "manufacturer": "Signetics"
      },
      {
        "part": "N74LS399",
        "manufacturer": "Philips"
      },
      {
        "part": "S74LS399",
        "manufacturer": "Signetics"
      },
      {
        "part": "AM74LS399",
        "manufacturer": "AMD"
      },
      {
        "part": "TC74LS399",
        "manufacturer": "Toshiba"
      },
      {
        "part": "HD74LS399",
        "manufacturer": "Hitachi"
      },
      {
        "part": "HD74LS399",
        "manufacturer": "Renesas"
      },
      {
        "part": "UPD74LS399",
        "manufacturer": "NEC"
      },
      {
        "part": "MB74LS399",
        "manufacturer": "Fujitsu"
      },
      {
        "part": "M74LS399",
        "manufacturer": "SGS-Thomson"
      },
      {
        "part": "M74LS399",
        "manufacturer": "STMicroelectronics"
      },
      {
        "part": "RM74LS399",
        "manufacturer": "Raytheon"
      },
      {
        "part": "CD74LS399",
        "manufacturer": "RCA"
      },
      {
        "part": "CD74LS399",
        "manufacturer": "Harris"
      }
    ],
    "era": "1970s-present",
    "pinCount": 16,
    "packages": [
      "DIP-16"
    ],
    "datasheets": [
      {
        "url": "https://www.ti.com/lit/ds/symlink/sn74ls399.pdf"
      },
      {
        "url": "https://www.alldatasheet.com/view.jsp?Searchword=74LS399"
      },
      {
        "url": "https://www.datasheetarchive.com/74LS399-datasheet.html"
      }
    ],
    "replacements": [
      {
        "part": "74LS298",
        "kind": "functional",
        "note": "quad 2-input mux with storage - the close sibling"
      },
      {
        "part": "74LS157",
        "kind": "functional",
        "note": "mux into a '175 register, two packages"
      }
    ],
    "similarParts": "Similar: often replaced by 74LS174/175/273 in modern builds",
    "commonality": "N",
    "availability": "Surplus/eBay",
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
        "source": "hand-authored TTL reference (verify against datasheet)"
      },
      "functionTable": {
        "status": "unconfirmed",
        "confidence": "high",
        "source": "hand-authored from standard TTL function tables"
      },
      "replacements": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "hand-authored replacement guidance"
      }
    },
    "pinout": [
      "S",
      "I0A",
      "I1A",
      "QA",
      "I0B",
      "I1B",
      "QB",
      "GND",
      "QC",
      "I1C",
      "I0C",
      "QD",
      "I1D",
      "I0D",
      "CLK",
      "VCC"
    ],
    "specs": [
      {
        "label": "Supply voltage",
        "value": "5V"
      },
      {
        "label": "Era",
        "value": "1970s-present"
      },
      {
        "label": "Packages",
        "value": "DIP-16"
      }
    ],
    "simulatorDeviceId": "74LS399",
    "howItWorks": "Quad 2-port register: four flip-flops whose D inputs each come from a 2:1 multiplexer with a common word-select - every rising clock loads the nibble from input set A or input set B.\n\nA register and mux fused: double-buffered pointers, operand selection into a datapath, ping-pong parameter sets. (The '298 is the same idea as mux-then-register with Q feedback options; the '399 is its register-first sibling.)",
    "functionTable": {
      "inputHeaders": [
        "WS",
        "CLK"
      ],
      "outputHeaders": [
        "Q1..Q4"
      ],
      "rows": [
        {
          "inputs": [
            "L",
            "↑"
          ],
          "outputs": [
            "load A1..A4"
          ]
        },
        {
          "inputs": [
            "H",
            "↑"
          ],
          "outputs": [
            "load B1..B4"
          ]
        }
      ]
    }
  },
  {
    "slug": "74ls465",
    "id": "74LS465",
    "kind": "part",
    "category": "logic",
    "subcategory": "Buffer/driver",
    "technology": "TTL (Low-power Schottky)",
    "description": "Octal Buffer with Tri-State Outputs",
    "partNumbers": [
      {
        "part": "74LS465",
        "manufacturer": "Generic"
      },
      {
        "part": "SN74LS465",
        "manufacturer": "Texas Instruments"
      },
      {
        "part": "DM74LS465",
        "manufacturer": "Fairchild"
      },
      {
        "part": "DM74LS465",
        "manufacturer": "National Semiconductor"
      },
      {
        "part": "F74LS465",
        "manufacturer": "Fairchild"
      },
      {
        "part": "MC74LS465",
        "manufacturer": "Motorola"
      },
      {
        "part": "MC74LS465",
        "manufacturer": "ON Semiconductor"
      },
      {
        "part": "N74LS465",
        "manufacturer": "Signetics"
      },
      {
        "part": "N74LS465",
        "manufacturer": "Philips"
      },
      {
        "part": "S74LS465",
        "manufacturer": "Signetics"
      },
      {
        "part": "AM74LS465",
        "manufacturer": "AMD"
      },
      {
        "part": "TC74LS465",
        "manufacturer": "Toshiba"
      },
      {
        "part": "HD74LS465",
        "manufacturer": "Hitachi"
      },
      {
        "part": "HD74LS465",
        "manufacturer": "Renesas"
      },
      {
        "part": "UPD74LS465",
        "manufacturer": "NEC"
      },
      {
        "part": "MB74LS465",
        "manufacturer": "Fujitsu"
      },
      {
        "part": "M74LS465",
        "manufacturer": "SGS-Thomson"
      },
      {
        "part": "M74LS465",
        "manufacturer": "STMicroelectronics"
      },
      {
        "part": "RM74LS465",
        "manufacturer": "Raytheon"
      },
      {
        "part": "CD74LS465",
        "manufacturer": "RCA"
      },
      {
        "part": "CD74LS465",
        "manufacturer": "Harris"
      }
    ],
    "era": "1970s-present",
    "pinCount": 20,
    "packages": [
      "DIP-20"
    ],
    "datasheets": [
      {
        "url": "https://www.ti.com/lit/ds/symlink/sn74ls465.pdf"
      },
      {
        "url": "https://www.alldatasheet.com/view.jsp?Searchword=74LS465"
      },
      {
        "url": "https://www.datasheetarchive.com/74LS465-datasheet.html"
      }
    ],
    "replacements": [
      {
        "part": "74LS244",
        "kind": "functional",
        "note": "the common two-group octal buffer"
      },
      {
        "part": "74LS541",
        "kind": "functional",
        "note": "straight-through pinout, dual enable"
      }
    ],
    "commonality": "N",
    "availability": "Check distributors",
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
        "source": "hand-authored TTL reference (verify against datasheet)"
      },
      "replacements": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "hand-authored replacement guidance"
      }
    },
    "pinout": [
      "G1",
      "G2",
      "A1",
      "Y1",
      "A2",
      "Y2",
      "A3",
      "Y3",
      "A4",
      "GND",
      "Y4",
      "Y5",
      "A5",
      "Y6",
      "A6",
      "Y7",
      "A7",
      "Y8",
      "A8",
      "VCC"
    ],
    "specs": [
      {
        "label": "Supply voltage",
        "value": "5V"
      },
      {
        "label": "Era",
        "value": "1970s-present"
      },
      {
        "label": "Packages",
        "value": "DIP-20"
      }
    ],
    "simulatorDeviceId": "74LS465",
    "howItWorks": "Octal non-inverting 3-state buffer with a single two-input enable over all eight bits (both enables low to drive) - the whole byte gated as one unit, unlike the '244's split halves.\n\nMemory-array and backplane buffering where the byte always moves together."
  },
  {
    "slug": "74ls466",
    "id": "74LS466",
    "kind": "part",
    "category": "logic",
    "subcategory": "Buffer/driver",
    "technology": "TTL (Low-power Schottky)",
    "description": "Octal Inverting Buffer with Tri-State Outputs",
    "partNumbers": [
      {
        "part": "74LS466",
        "manufacturer": "Generic"
      },
      {
        "part": "SN74LS466",
        "manufacturer": "Texas Instruments"
      },
      {
        "part": "DM74LS466",
        "manufacturer": "Fairchild"
      },
      {
        "part": "DM74LS466",
        "manufacturer": "National Semiconductor"
      },
      {
        "part": "F74LS466",
        "manufacturer": "Fairchild"
      },
      {
        "part": "MC74LS466",
        "manufacturer": "Motorola"
      },
      {
        "part": "MC74LS466",
        "manufacturer": "ON Semiconductor"
      },
      {
        "part": "N74LS466",
        "manufacturer": "Signetics"
      },
      {
        "part": "N74LS466",
        "manufacturer": "Philips"
      },
      {
        "part": "S74LS466",
        "manufacturer": "Signetics"
      },
      {
        "part": "AM74LS466",
        "manufacturer": "AMD"
      },
      {
        "part": "TC74LS466",
        "manufacturer": "Toshiba"
      },
      {
        "part": "HD74LS466",
        "manufacturer": "Hitachi"
      },
      {
        "part": "HD74LS466",
        "manufacturer": "Renesas"
      },
      {
        "part": "UPD74LS466",
        "manufacturer": "NEC"
      },
      {
        "part": "MB74LS466",
        "manufacturer": "Fujitsu"
      },
      {
        "part": "M74LS466",
        "manufacturer": "SGS-Thomson"
      },
      {
        "part": "M74LS466",
        "manufacturer": "STMicroelectronics"
      },
      {
        "part": "RM74LS466",
        "manufacturer": "Raytheon"
      },
      {
        "part": "CD74LS466",
        "manufacturer": "RCA"
      },
      {
        "part": "CD74LS466",
        "manufacturer": "Harris"
      }
    ],
    "era": "1970s-present",
    "pinCount": 20,
    "packages": [
      "DIP-20"
    ],
    "datasheets": [
      {
        "url": "https://www.alldatasheet.com/view.jsp?Searchword=74LS466"
      },
      {
        "url": "https://www.datasheetarchive.com/74LS466-datasheet.html"
      }
    ],
    "replacements": [
      {
        "part": "74LS240",
        "kind": "functional",
        "note": "the common inverting octal buffer"
      },
      {
        "part": "74LS540",
        "kind": "functional",
        "note": "straight-through inverting octal"
      }
    ],
    "commonality": "N",
    "availability": "Check distributors",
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
        "source": "hand-authored TTL reference (verify against datasheet)"
      },
      "replacements": {
        "status": "unconfirmed",
        "confidence": "low",
        "source": "hand-authored replacement guidance"
      }
    },
    "pinout": [
      "G1",
      "G2",
      "A1",
      "Y1",
      "A2",
      "Y2",
      "A3",
      "Y3",
      "A4",
      "GND",
      "Y4",
      "Y5",
      "A5",
      "Y6",
      "A6",
      "Y7",
      "A7",
      "Y8",
      "A8",
      "VCC"
    ],
    "specs": [
      {
        "label": "Supply voltage",
        "value": "5V"
      },
      {
        "label": "Era",
        "value": "1970s-present"
      },
      {
        "label": "Packages",
        "value": "DIP-20"
      }
    ],
    "simulatorDeviceId": "74LS466",
    "howItWorks": "Octal INVERTING 3-state buffer, whole-byte enable - the '465's inverting twin.\n\nSame niche with polarity flip."
  },
  {
    "slug": "74ls467",
    "id": "74LS467",
    "kind": "part",
    "category": "logic",
    "subcategory": "Buffer/driver",
    "technology": "TTL (Low-power Schottky)",
    "description": "Octal Buffer with Tri-State (Split Enables)",
    "partNumbers": [
      {
        "part": "74LS467",
        "manufacturer": "Generic"
      },
      {
        "part": "SN74LS467",
        "manufacturer": "Texas Instruments"
      },
      {
        "part": "DM74LS467",
        "manufacturer": "Fairchild"
      },
      {
        "part": "DM74LS467",
        "manufacturer": "National Semiconductor"
      },
      {
        "part": "F74LS467",
        "manufacturer": "Fairchild"
      },
      {
        "part": "MC74LS467",
        "manufacturer": "Motorola"
      },
      {
        "part": "MC74LS467",
        "manufacturer": "ON Semiconductor"
      },
      {
        "part": "N74LS467",
        "manufacturer": "Signetics"
      },
      {
        "part": "N74LS467",
        "manufacturer": "Philips"
      },
      {
        "part": "S74LS467",
        "manufacturer": "Signetics"
      },
      {
        "part": "AM74LS467",
        "manufacturer": "AMD"
      },
      {
        "part": "TC74LS467",
        "manufacturer": "Toshiba"
      },
      {
        "part": "HD74LS467",
        "manufacturer": "Hitachi"
      },
      {
        "part": "HD74LS467",
        "manufacturer": "Renesas"
      },
      {
        "part": "UPD74LS467",
        "manufacturer": "NEC"
      },
      {
        "part": "MB74LS467",
        "manufacturer": "Fujitsu"
      },
      {
        "part": "M74LS467",
        "manufacturer": "SGS-Thomson"
      },
      {
        "part": "M74LS467",
        "manufacturer": "STMicroelectronics"
      },
      {
        "part": "RM74LS467",
        "manufacturer": "Raytheon"
      },
      {
        "part": "CD74LS467",
        "manufacturer": "RCA"
      },
      {
        "part": "CD74LS467",
        "manufacturer": "Harris"
      }
    ],
    "era": "1970s-present",
    "pinCount": 20,
    "packages": [
      "DIP-20"
    ],
    "datasheets": [
      {
        "url": "https://www.alldatasheet.com/view.jsp?Searchword=74LS467"
      },
      {
        "url": "https://www.datasheetarchive.com/74LS467-datasheet.html"
      }
    ],
    "replacements": [
      {
        "part": "74LS244",
        "kind": "functional",
        "note": "the standard split-enable octal buffer"
      }
    ],
    "commonality": "N",
    "availability": "Check distributors",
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
        "source": "hand-authored TTL reference (verify against datasheet)"
      },
      "replacements": {
        "status": "unconfirmed",
        "confidence": "low",
        "source": "hand-authored replacement guidance"
      }
    },
    "pinout": [
      "G1A",
      "G2A",
      "A1",
      "Y1",
      "A2",
      "Y2",
      "A3",
      "Y3",
      "A4",
      "GND",
      "Y5/A5",
      "Y6",
      "A6",
      "Y7",
      "A7",
      "Y8",
      "A8",
      "G2B",
      "G1B",
      "VCC"
    ],
    "specs": [
      {
        "label": "Supply voltage",
        "value": "5V"
      },
      {
        "label": "Era",
        "value": "1970s-present"
      },
      {
        "label": "Packages",
        "value": "DIP-20"
      }
    ],
    "simulatorDeviceId": "74LS467",
    "howItWorks": "Octal non-inverting 3-state buffer with two independent 4-bit groups (split enables) in the '465 family's pinout style.\n\nRare next to the ubiquitous '244, which does the same job."
  },
  {
    "slug": "74ls490",
    "id": "74LS490",
    "kind": "part",
    "category": "logic",
    "subcategory": "Counter",
    "technology": "TTL (Low-power Schottky)",
    "description": "Dual Decade Counter",
    "partNumbers": [
      {
        "part": "74LS490",
        "manufacturer": "Generic"
      },
      {
        "part": "SN74LS490",
        "manufacturer": "Texas Instruments"
      },
      {
        "part": "DM74LS490",
        "manufacturer": "Fairchild"
      },
      {
        "part": "DM74LS490",
        "manufacturer": "National Semiconductor"
      },
      {
        "part": "F74LS490",
        "manufacturer": "Fairchild"
      },
      {
        "part": "MC74LS490",
        "manufacturer": "Motorola"
      },
      {
        "part": "MC74LS490",
        "manufacturer": "ON Semiconductor"
      },
      {
        "part": "N74LS490",
        "manufacturer": "Signetics"
      },
      {
        "part": "N74LS490",
        "manufacturer": "Philips"
      },
      {
        "part": "S74LS490",
        "manufacturer": "Signetics"
      },
      {
        "part": "AM74LS490",
        "manufacturer": "AMD"
      },
      {
        "part": "TC74LS490",
        "manufacturer": "Toshiba"
      },
      {
        "part": "HD74LS490",
        "manufacturer": "Hitachi"
      },
      {
        "part": "HD74LS490",
        "manufacturer": "Renesas"
      },
      {
        "part": "UPD74LS490",
        "manufacturer": "NEC"
      },
      {
        "part": "MB74LS490",
        "manufacturer": "Fujitsu"
      },
      {
        "part": "M74LS490",
        "manufacturer": "SGS-Thomson"
      },
      {
        "part": "M74LS490",
        "manufacturer": "STMicroelectronics"
      },
      {
        "part": "RM74LS490",
        "manufacturer": "Raytheon"
      },
      {
        "part": "CD74LS490",
        "manufacturer": "RCA"
      },
      {
        "part": "CD74LS490",
        "manufacturer": "Harris"
      }
    ],
    "era": "1970s-present",
    "pinCount": 16,
    "packages": [
      "DIP-16"
    ],
    "datasheets": [
      {
        "url": "https://www.alldatasheet.com/view.jsp?Searchword=74LS490"
      },
      {
        "url": "https://www.datasheetarchive.com/74LS490-datasheet.html"
      }
    ],
    "replacements": [
      {
        "part": "74LS390",
        "kind": "functional",
        "note": "dual decade with split ÷2/÷5 sections"
      },
      {
        "part": "74LS90",
        "kind": "functional",
        "note": "single decade with set-to-9"
      }
    ],
    "commonality": "N",
    "availability": "Check distributors",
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
        "source": "hand-authored TTL reference (verify against datasheet)"
      },
      "replacements": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "hand-authored replacement guidance"
      }
    },
    "pinout": [
      "1CPA",
      "1MR1",
      "1MR2",
      "1QD",
      "1QA",
      "1QB",
      "1QC",
      "GND",
      "2QC",
      "2QB",
      "2QA",
      "2QD",
      "2MR2",
      "2MR1",
      "2CPA",
      "VCC"
    ],
    "specs": [
      {
        "label": "Supply voltage",
        "value": "5V"
      },
      {
        "label": "Era",
        "value": "1970s-present"
      },
      {
        "label": "Packages",
        "value": "DIP-16"
      }
    ],
    "simulatorDeviceId": "74LS490",
    "howItWorks": "Two independent decade counters, each a complete ÷10 with its own clock, clear and set-to-9 input - unlike the '390, no external ÷2/÷5 cascading is needed.\n\nThe set-to-9 inputs suit nines-complement BCD arithmetic; otherwise it is the convenience version of the dual decade counter."
  },
  {
    "slug": "74ls521",
    "id": "74LS521",
    "kind": "part",
    "category": "logic",
    "subcategory": "Comparator",
    "technology": "TTL (Low-power Schottky)",
    "description": "8‑bit identity (equality) comparator",
    "partNumbers": [
      {
        "part": "74LS521",
        "manufacturer": "Generic"
      },
      {
        "part": "SN74LS521",
        "manufacturer": "Texas Instruments"
      },
      {
        "part": "DM74LS521",
        "manufacturer": "Fairchild"
      },
      {
        "part": "DM74LS521",
        "manufacturer": "National Semiconductor"
      },
      {
        "part": "F74LS521",
        "manufacturer": "Fairchild"
      },
      {
        "part": "MC74LS521",
        "manufacturer": "Motorola"
      },
      {
        "part": "MC74LS521",
        "manufacturer": "ON Semiconductor"
      },
      {
        "part": "N74LS521",
        "manufacturer": "Signetics"
      },
      {
        "part": "N74LS521",
        "manufacturer": "Philips"
      },
      {
        "part": "S74LS521",
        "manufacturer": "Signetics"
      },
      {
        "part": "AM74LS521",
        "manufacturer": "AMD"
      },
      {
        "part": "TC74LS521",
        "manufacturer": "Toshiba"
      },
      {
        "part": "HD74LS521",
        "manufacturer": "Hitachi"
      },
      {
        "part": "HD74LS521",
        "manufacturer": "Renesas"
      },
      {
        "part": "UPD74LS521",
        "manufacturer": "NEC"
      },
      {
        "part": "MB74LS521",
        "manufacturer": "Fujitsu"
      },
      {
        "part": "M74LS521",
        "manufacturer": "SGS-Thomson"
      },
      {
        "part": "M74LS521",
        "manufacturer": "STMicroelectronics"
      },
      {
        "part": "RM74LS521",
        "manufacturer": "Raytheon"
      },
      {
        "part": "CD74LS521",
        "manufacturer": "RCA"
      },
      {
        "part": "CD74LS521",
        "manufacturer": "Harris"
      }
    ],
    "era": "1970s-present",
    "pinCount": 20,
    "packages": [
      "DIP-20"
    ],
    "datasheets": [
      {
        "url": "https://www.alldatasheet.com/view.jsp?Searchword=74LS521"
      },
      {
        "url": "https://www.datasheetarchive.com/74LS521-datasheet.html"
      }
    ],
    "replacements": [
      {
        "part": "74LS688",
        "kind": "drop-in",
        "note": "the common equivalent equality comparator"
      },
      {
        "part": "74HCT688",
        "kind": "modern",
        "note": "CMOS version"
      }
    ],
    "similarParts": "Similar: 74LS688 (equality with cascades), 74LS85 (magnitude)",
    "commonality": "N",
    "availability": "Surplus/eBay",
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
        "source": "hand-authored TTL reference (verify against datasheet)"
      },
      "functionTable": {
        "status": "unconfirmed",
        "confidence": "high",
        "source": "hand-authored from standard TTL function tables"
      },
      "replacements": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "hand-authored replacement guidance"
      }
    },
    "pinout": [
      "/P=Q",
      "P0",
      "Q0",
      "P1",
      "Q1",
      "P2",
      "Q2",
      "P3",
      "Q3",
      "GND",
      "Q4",
      "P4",
      "Q5",
      "P5",
      "Q6",
      "P6",
      "Q7",
      "P7",
      "/EN",
      "VCC"
    ],
    "specs": [
      {
        "label": "Supply voltage",
        "value": "5V"
      },
      {
        "label": "Era",
        "value": "1970s-present"
      },
      {
        "label": "Packages",
        "value": "DIP-20"
      }
    ],
    "howItWorks": "8-bit identity comparator: /P=Q goes low exactly when the two 8-bit inputs match and the active-low enable is asserted - functionally the same job as the '688.\n\nThe address-match part: compare a bus byte against DIP-switch or strap settings for I/O port decoding; chain the output into the next stage's enable for wider matches.",
    "functionTable": {
      "inputHeaders": [
        "/E",
        "P vs Q"
      ],
      "outputHeaders": [
        "/P=Q"
      ],
      "rows": [
        {
          "inputs": [
            "H",
            "X"
          ],
          "outputs": [
            "H"
          ],
          "note": "disabled"
        },
        {
          "inputs": [
            "L",
            "equal"
          ],
          "outputs": [
            "L"
          ]
        },
        {
          "inputs": [
            "L",
            "differ"
          ],
          "outputs": [
            "H"
          ]
        }
      ]
    }
  },
  {
    "slug": "74ls533",
    "id": "74LS533",
    "kind": "part",
    "category": "logic",
    "subcategory": "Latch",
    "technology": "TTL (Low-power Schottky)",
    "description": "Octal Transparent Latch with Inverted Tri-State Outputs",
    "partNumbers": [
      {
        "part": "74LS533",
        "manufacturer": "Generic"
      },
      {
        "part": "SN74LS533",
        "manufacturer": "Texas Instruments"
      },
      {
        "part": "DM74LS533",
        "manufacturer": "Fairchild"
      },
      {
        "part": "DM74LS533",
        "manufacturer": "National Semiconductor"
      },
      {
        "part": "F74LS533",
        "manufacturer": "Fairchild"
      },
      {
        "part": "MC74LS533",
        "manufacturer": "Motorola"
      },
      {
        "part": "MC74LS533",
        "manufacturer": "ON Semiconductor"
      },
      {
        "part": "N74LS533",
        "manufacturer": "Signetics"
      },
      {
        "part": "N74LS533",
        "manufacturer": "Philips"
      },
      {
        "part": "S74LS533",
        "manufacturer": "Signetics"
      },
      {
        "part": "AM74LS533",
        "manufacturer": "AMD"
      },
      {
        "part": "TC74LS533",
        "manufacturer": "Toshiba"
      },
      {
        "part": "HD74LS533",
        "manufacturer": "Hitachi"
      },
      {
        "part": "HD74LS533",
        "manufacturer": "Renesas"
      },
      {
        "part": "UPD74LS533",
        "manufacturer": "NEC"
      },
      {
        "part": "MB74LS533",
        "manufacturer": "Fujitsu"
      },
      {
        "part": "M74LS533",
        "manufacturer": "SGS-Thomson"
      },
      {
        "part": "M74LS533",
        "manufacturer": "STMicroelectronics"
      },
      {
        "part": "RM74LS533",
        "manufacturer": "Raytheon"
      },
      {
        "part": "CD74LS533",
        "manufacturer": "RCA"
      },
      {
        "part": "CD74LS533",
        "manufacturer": "Harris"
      }
    ],
    "era": "1970s-present",
    "pinCount": 20,
    "packages": [
      "DIP-20"
    ],
    "datasheets": [
      {
        "url": "https://www.alldatasheet.com/view.jsp?Searchword=74LS533"
      },
      {
        "url": "https://www.datasheetarchive.com/74LS533-datasheet.html"
      }
    ],
    "replacements": [
      {
        "part": "74LS373",
        "kind": "functional",
        "note": "non-inverting sibling"
      },
      {
        "part": "74HCT533",
        "kind": "drop-in",
        "note": "CMOS version where available"
      }
    ],
    "commonality": "N",
    "availability": "Check distributors",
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
        "source": "hand-authored TTL reference (verify against datasheet)"
      },
      "functionTable": {
        "status": "unconfirmed",
        "confidence": "high",
        "source": "hand-authored from standard TTL function tables"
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
      "D2",
      "D3",
      "D4",
      "D5",
      "D6",
      "D7",
      "GND",
      "LE",
      "Q0",
      "Q1",
      "Q2",
      "Q3",
      "Q4",
      "Q5",
      "Q6",
      "Q7",
      "VCC"
    ],
    "specs": [
      {
        "label": "Supply voltage",
        "value": "5V"
      },
      {
        "label": "Era",
        "value": "1970s-present"
      },
      {
        "label": "Packages",
        "value": "DIP-20"
      }
    ],
    "simulatorDeviceId": "74LS533",
    "howItWorks": "Octal transparent latch with INVERTED 3-state outputs - the '373 with complemented data: while LE is high the outputs follow /D; LE low freezes; /OE floats.\n\nFor buses that run active-low or latching into inverting downstream logic without an extra stage.",
    "functionTable": {
      "inputHeaders": [
        "/OE",
        "LE",
        "D"
      ],
      "outputHeaders": [
        "/Q"
      ],
      "rows": [
        {
          "inputs": [
            "L",
            "H",
            "H"
          ],
          "outputs": [
            "L"
          ],
          "note": "transparent, inverted"
        },
        {
          "inputs": [
            "L",
            "H",
            "L"
          ],
          "outputs": [
            "H"
          ]
        },
        {
          "inputs": [
            "L",
            "L",
            "X"
          ],
          "outputs": [
            "/Qn"
          ],
          "note": "latched"
        },
        {
          "inputs": [
            "H",
            "X",
            "X"
          ],
          "outputs": [
            "Z"
          ]
        }
      ]
    }
  },
  {
    "slug": "74ls534",
    "id": "74LS534",
    "kind": "part",
    "category": "logic",
    "subcategory": "Flip-flop",
    "technology": "TTL (Low-power Schottky)",
    "description": "Octal D-Type Flip-Flop with Inverted Tri-State Outputs",
    "partNumbers": [
      {
        "part": "74LS534",
        "manufacturer": "Generic"
      },
      {
        "part": "SN74LS534",
        "manufacturer": "Texas Instruments"
      },
      {
        "part": "DM74LS534",
        "manufacturer": "Fairchild"
      },
      {
        "part": "DM74LS534",
        "manufacturer": "National Semiconductor"
      },
      {
        "part": "F74LS534",
        "manufacturer": "Fairchild"
      },
      {
        "part": "MC74LS534",
        "manufacturer": "Motorola"
      },
      {
        "part": "MC74LS534",
        "manufacturer": "ON Semiconductor"
      },
      {
        "part": "N74LS534",
        "manufacturer": "Signetics"
      },
      {
        "part": "N74LS534",
        "manufacturer": "Philips"
      },
      {
        "part": "S74LS534",
        "manufacturer": "Signetics"
      },
      {
        "part": "AM74LS534",
        "manufacturer": "AMD"
      },
      {
        "part": "TC74LS534",
        "manufacturer": "Toshiba"
      },
      {
        "part": "HD74LS534",
        "manufacturer": "Hitachi"
      },
      {
        "part": "HD74LS534",
        "manufacturer": "Renesas"
      },
      {
        "part": "UPD74LS534",
        "manufacturer": "NEC"
      },
      {
        "part": "MB74LS534",
        "manufacturer": "Fujitsu"
      },
      {
        "part": "M74LS534",
        "manufacturer": "SGS-Thomson"
      },
      {
        "part": "M74LS534",
        "manufacturer": "STMicroelectronics"
      },
      {
        "part": "RM74LS534",
        "manufacturer": "Raytheon"
      },
      {
        "part": "CD74LS534",
        "manufacturer": "RCA"
      },
      {
        "part": "CD74LS534",
        "manufacturer": "Harris"
      }
    ],
    "era": "1970s-present",
    "pinCount": 20,
    "packages": [
      "DIP-20"
    ],
    "datasheets": [
      {
        "url": "https://www.alldatasheet.com/view.jsp?Searchword=74LS534"
      },
      {
        "url": "https://www.datasheetarchive.com/74LS534-datasheet.html"
      }
    ],
    "replacements": [
      {
        "part": "74LS374",
        "kind": "functional",
        "note": "non-inverting sibling"
      },
      {
        "part": "74HCT534",
        "kind": "drop-in",
        "note": "CMOS version where available"
      }
    ],
    "commonality": "N",
    "availability": "Check distributors",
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
        "source": "hand-authored TTL reference (verify against datasheet)"
      },
      "functionTable": {
        "status": "unconfirmed",
        "confidence": "high",
        "source": "hand-authored from standard TTL function tables"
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
      "D2",
      "D3",
      "D4",
      "D5",
      "D6",
      "D7",
      "GND",
      "CLK",
      "Q0",
      "Q1",
      "Q2",
      "Q3",
      "Q4",
      "Q5",
      "Q6",
      "Q7",
      "VCC"
    ],
    "specs": [
      {
        "label": "Supply voltage",
        "value": "5V"
      },
      {
        "label": "Era",
        "value": "1970s-present"
      },
      {
        "label": "Packages",
        "value": "DIP-20"
      }
    ],
    "simulatorDeviceId": "74LS534",
    "howItWorks": "Octal positive-edge D flip-flop with INVERTED 3-state outputs - the '374 complemented: rising edge captures D, outputs present /Q, /OE floats them.\n\nBus registers into active-low conventions; otherwise identical discipline to the '374.",
    "functionTable": {
      "inputHeaders": [
        "/OE",
        "CLK",
        "D"
      ],
      "outputHeaders": [
        "/Q"
      ],
      "rows": [
        {
          "inputs": [
            "L",
            "↑",
            "H"
          ],
          "outputs": [
            "L"
          ],
          "note": "inverted capture"
        },
        {
          "inputs": [
            "L",
            "↑",
            "L"
          ],
          "outputs": [
            "H"
          ]
        },
        {
          "inputs": [
            "H",
            "X",
            "X"
          ],
          "outputs": [
            "Z"
          ],
          "note": "register still clocks"
        }
      ]
    }
  },
  {
    "slug": "74ls540",
    "id": "74LS540",
    "kind": "part",
    "category": "logic",
    "subcategory": "Buffer/driver",
    "technology": "TTL (Low-power Schottky)",
    "description": "Octal inverting buffer/line driver with 3‑state outputs",
    "partNumbers": [
      {
        "part": "74LS540",
        "manufacturer": "Generic"
      },
      {
        "part": "SN74LS540",
        "manufacturer": "Texas Instruments"
      },
      {
        "part": "DM74LS540",
        "manufacturer": "Fairchild"
      },
      {
        "part": "DM74LS540",
        "manufacturer": "National Semiconductor"
      },
      {
        "part": "F74LS540",
        "manufacturer": "Fairchild"
      },
      {
        "part": "MC74LS540",
        "manufacturer": "Motorola"
      },
      {
        "part": "MC74LS540",
        "manufacturer": "ON Semiconductor"
      },
      {
        "part": "N74LS540",
        "manufacturer": "Signetics"
      },
      {
        "part": "N74LS540",
        "manufacturer": "Philips"
      },
      {
        "part": "S74LS540",
        "manufacturer": "Signetics"
      },
      {
        "part": "AM74LS540",
        "manufacturer": "AMD"
      },
      {
        "part": "TC74LS540",
        "manufacturer": "Toshiba"
      },
      {
        "part": "HD74LS540",
        "manufacturer": "Hitachi"
      },
      {
        "part": "HD74LS540",
        "manufacturer": "Renesas"
      },
      {
        "part": "UPD74LS540",
        "manufacturer": "NEC"
      },
      {
        "part": "MB74LS540",
        "manufacturer": "Fujitsu"
      },
      {
        "part": "M74LS540",
        "manufacturer": "SGS-Thomson"
      },
      {
        "part": "M74LS540",
        "manufacturer": "STMicroelectronics"
      },
      {
        "part": "RM74LS540",
        "manufacturer": "Raytheon"
      },
      {
        "part": "CD74LS540",
        "manufacturer": "RCA"
      },
      {
        "part": "CD74LS540",
        "manufacturer": "Harris"
      }
    ],
    "era": "1970s-present",
    "pinCount": 20,
    "packages": [
      "DIP-20"
    ],
    "datasheets": [
      {
        "url": "https://www.ti.com/lit/ds/symlink/sn74ls540.pdf"
      },
      {
        "url": "https://www.futurlec.com/74LS/74LS540.shtml"
      },
      {
        "url": "https://www.alldatasheet.com/view.jsp?Searchword=74LS540"
      },
      {
        "url": "https://www.datasheetarchive.com/74LS540-datasheet.html"
      }
    ],
    "replacements": [
      {
        "part": "74HCT540",
        "kind": "drop-in",
        "note": "CMOS, TTL-compatible inputs"
      },
      {
        "part": "74LS240",
        "kind": "functional",
        "note": "interleaved-pinout sibling"
      },
      {
        "part": "74LS541",
        "kind": "functional",
        "note": "non-inverting twin"
      }
    ],
    "similarParts": "Similar: 74LS541 (non‑inverting), 74LS240 (octal inverting, different enables)",
    "commonality": "N",
    "availability": "Surplus/eBay; some distributors",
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
        "source": "hand-authored TTL reference (verify against datasheet)"
      },
      "functionTable": {
        "status": "unconfirmed",
        "confidence": "high",
        "source": "hand-authored from standard TTL function tables"
      },
      "replacements": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "hand-authored replacement guidance"
      }
    },
    "pinout": [
      "/OE1",
      "A0",
      "A1",
      "A2",
      "A3",
      "A4",
      "A5",
      "A6",
      "A7",
      "GND",
      "/Y7",
      "/Y6",
      "/Y5",
      "/Y4",
      "/Y3",
      "/Y2",
      "/Y1",
      "/Y0",
      "/OE2",
      "VCC"
    ],
    "specs": [
      {
        "label": "Supply voltage",
        "value": "5V"
      },
      {
        "label": "Era",
        "value": "1970s-present"
      },
      {
        "label": "Packages",
        "value": "DIP-20"
      }
    ],
    "howItWorks": "Octal INVERTING buffer/line driver, 3-state, with the straight-through pinout (inputs one side, outputs the other) and a two-input AND'd enable - the layout-friendly '240.\n\nBus and address buffering with inversion, no crossed traces.",
    "functionTable": {
      "inputHeaders": [
        "/G1·/G2",
        "A"
      ],
      "outputHeaders": [
        "Y"
      ],
      "rows": [
        {
          "inputs": [
            "L",
            "H"
          ],
          "outputs": [
            "L"
          ],
          "note": "inverting"
        },
        {
          "inputs": [
            "L",
            "L"
          ],
          "outputs": [
            "H"
          ]
        },
        {
          "inputs": [
            "H",
            "X"
          ],
          "outputs": [
            "Z"
          ]
        }
      ]
    }
  },
  {
    "slug": "74ls541",
    "id": "74LS541",
    "kind": "part",
    "category": "logic",
    "subcategory": "Buffer/driver",
    "technology": "TTL (Low-power Schottky)",
    "description": "Octal non‑inverting buffer/line driver with 3‑state outputs",
    "partNumbers": [
      {
        "part": "74LS541",
        "manufacturer": "Generic"
      },
      {
        "part": "SN74LS541",
        "manufacturer": "Texas Instruments"
      },
      {
        "part": "DM74LS541",
        "manufacturer": "Fairchild"
      },
      {
        "part": "DM74LS541",
        "manufacturer": "National Semiconductor"
      },
      {
        "part": "F74LS541",
        "manufacturer": "Fairchild"
      },
      {
        "part": "MC74LS541",
        "manufacturer": "Motorola"
      },
      {
        "part": "MC74LS541",
        "manufacturer": "ON Semiconductor"
      },
      {
        "part": "N74LS541",
        "manufacturer": "Signetics"
      },
      {
        "part": "N74LS541",
        "manufacturer": "Philips"
      },
      {
        "part": "S74LS541",
        "manufacturer": "Signetics"
      },
      {
        "part": "AM74LS541",
        "manufacturer": "AMD"
      },
      {
        "part": "TC74LS541",
        "manufacturer": "Toshiba"
      },
      {
        "part": "HD74LS541",
        "manufacturer": "Hitachi"
      },
      {
        "part": "HD74LS541",
        "manufacturer": "Renesas"
      },
      {
        "part": "UPD74LS541",
        "manufacturer": "NEC"
      },
      {
        "part": "MB74LS541",
        "manufacturer": "Fujitsu"
      },
      {
        "part": "M74LS541",
        "manufacturer": "SGS-Thomson"
      },
      {
        "part": "M74LS541",
        "manufacturer": "STMicroelectronics"
      },
      {
        "part": "RM74LS541",
        "manufacturer": "Raytheon"
      },
      {
        "part": "CD74LS541",
        "manufacturer": "RCA"
      },
      {
        "part": "CD74LS541",
        "manufacturer": "Harris"
      }
    ],
    "era": "1970s-present",
    "pinCount": 20,
    "packages": [
      "DIP-20"
    ],
    "datasheets": [
      {
        "url": "https://www.ti.com/lit/ds/symlink/sn74ls541.pdf"
      },
      {
        "url": "https://www.futurlec.com/74LS/74LS541.shtml"
      },
      {
        "url": "https://www.alldatasheet.com/view.jsp?Searchword=74LS541"
      },
      {
        "url": "https://www.datasheetarchive.com/74LS541-datasheet.html"
      }
    ],
    "replacements": [
      {
        "part": "74HCT541",
        "kind": "drop-in",
        "note": "CMOS, TTL-compatible inputs"
      },
      {
        "part": "74LS244",
        "kind": "functional",
        "note": "interleaved-pinout sibling"
      }
    ],
    "similarParts": "Similar: 74LS244 (similar function, different enables), 74LS540 (inverting)",
    "commonality": "M",
    "availability": "Digi‑Key/Mouser",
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
        "source": "hand-authored TTL reference (verify against datasheet)"
      },
      "functionTable": {
        "status": "unconfirmed",
        "confidence": "high",
        "source": "hand-authored from standard TTL function tables"
      },
      "replacements": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "hand-authored replacement guidance"
      }
    },
    "pinout": [
      "G1",
      "G2",
      "A1",
      "Y1",
      "A2",
      "Y2",
      "A3",
      "Y3",
      "A4",
      "GND",
      "Y4",
      "Y5",
      "A5",
      "Y6",
      "A6",
      "Y7",
      "A7",
      "Y8",
      "A8",
      "VCC"
    ],
    "specs": [
      {
        "label": "Supply voltage",
        "value": "5V"
      },
      {
        "label": "Era",
        "value": "1970s-present"
      },
      {
        "label": "Packages",
        "value": "DIP-20"
      }
    ],
    "simulatorDeviceId": "74LS541",
    "howItWorks": "Octal NON-inverting buffer/line driver, 3-state, straight-through pinout, both enables ANDed over the whole byte - the modern-layout '244.\n\nThe cleanest way to buffer a byte across a board; the pin arrangement drops directly over a bus.",
    "functionTable": {
      "inputHeaders": [
        "/G1·/G2",
        "A"
      ],
      "outputHeaders": [
        "Y"
      ],
      "rows": [
        {
          "inputs": [
            "L",
            "H"
          ],
          "outputs": [
            "H"
          ]
        },
        {
          "inputs": [
            "L",
            "L"
          ],
          "outputs": [
            "L"
          ]
        },
        {
          "inputs": [
            "H",
            "X"
          ],
          "outputs": [
            "Z"
          ]
        }
      ]
    }
  },
  {
    "slug": "74ls573",
    "id": "74LS573",
    "kind": "part",
    "category": "logic",
    "subcategory": "Latch",
    "technology": "TTL (Low-power Schottky)",
    "description": "Octal transparent latch with 3‑state outputs (alt pinout vs 373)",
    "partNumbers": [
      {
        "part": "74LS573",
        "manufacturer": "Generic"
      },
      {
        "part": "SN74LS573",
        "manufacturer": "Texas Instruments"
      },
      {
        "part": "DM74LS573",
        "manufacturer": "Fairchild"
      },
      {
        "part": "DM74LS573",
        "manufacturer": "National Semiconductor"
      },
      {
        "part": "F74LS573",
        "manufacturer": "Fairchild"
      },
      {
        "part": "MC74LS573",
        "manufacturer": "Motorola"
      },
      {
        "part": "MC74LS573",
        "manufacturer": "ON Semiconductor"
      },
      {
        "part": "N74LS573",
        "manufacturer": "Signetics"
      },
      {
        "part": "N74LS573",
        "manufacturer": "Philips"
      },
      {
        "part": "S74LS573",
        "manufacturer": "Signetics"
      },
      {
        "part": "AM74LS573",
        "manufacturer": "AMD"
      },
      {
        "part": "TC74LS573",
        "manufacturer": "Toshiba"
      },
      {
        "part": "HD74LS573",
        "manufacturer": "Hitachi"
      },
      {
        "part": "HD74LS573",
        "manufacturer": "Renesas"
      },
      {
        "part": "UPD74LS573",
        "manufacturer": "NEC"
      },
      {
        "part": "MB74LS573",
        "manufacturer": "Fujitsu"
      },
      {
        "part": "M74LS573",
        "manufacturer": "SGS-Thomson"
      },
      {
        "part": "M74LS573",
        "manufacturer": "STMicroelectronics"
      },
      {
        "part": "RM74LS573",
        "manufacturer": "Raytheon"
      },
      {
        "part": "CD74LS573",
        "manufacturer": "RCA"
      },
      {
        "part": "CD74LS573",
        "manufacturer": "Harris"
      }
    ],
    "era": "1970s-present",
    "pinCount": 20,
    "packages": [
      "DIP-20"
    ],
    "datasheets": [
      {
        "url": "https://www.futurlec.com/74LS/74LS573.shtml"
      },
      {
        "url": "https://www.alldatasheet.com/view.jsp?Searchword=74LS573"
      },
      {
        "url": "https://www.datasheetarchive.com/74LS573-datasheet.html"
      }
    ],
    "replacements": [
      {
        "part": "74HCT573",
        "kind": "drop-in",
        "note": "CMOS, TTL-compatible inputs"
      },
      {
        "part": "74LS373",
        "kind": "functional",
        "note": "same latch, interleaved pinout"
      }
    ],
    "similarParts": "Similar: 74LS373 (same function different pinout), 74LS374 (edge‑triggered)",
    "commonality": "M",
    "availability": "Digi‑Key/Mouser",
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
        "source": "hand-authored TTL reference (verify against datasheet)"
      },
      "functionTable": {
        "status": "unconfirmed",
        "confidence": "high",
        "source": "hand-authored from standard TTL function tables"
      },
      "replacements": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "hand-authored replacement guidance"
      }
    },
    "pinout": [
      "/OE",
      "D0",
      "D1",
      "D2",
      "D3",
      "D4",
      "D5",
      "D6",
      "D7",
      "GND",
      "LE",
      "Q7",
      "Q6",
      "Q5",
      "Q4",
      "Q3",
      "Q2",
      "Q1",
      "Q0",
      "VCC"
    ],
    "specs": [
      {
        "label": "Supply voltage",
        "value": "5V"
      },
      {
        "label": "Era",
        "value": "1970s-present"
      },
      {
        "label": "Packages",
        "value": "DIP-20"
      }
    ],
    "howItWorks": "Eight transparent D latches with common latch-enable and 3-state outputs - exactly the '373's function re-pinned for PCB sanity: all inputs on one side of the package, all outputs on the other, so the part drops across a bus without crossing traces.\n\nWhile LE is high the outputs follow; LE low freezes the byte; /OE high floats the outputs. In new layouts the '573 pinout is almost always preferred over the '373.",
    "functionTable": {
      "inputHeaders": [
        "/OE",
        "LE",
        "D"
      ],
      "outputHeaders": [
        "Q"
      ],
      "rows": [
        {
          "inputs": [
            "L",
            "H",
            "H"
          ],
          "outputs": [
            "H"
          ],
          "note": "transparent"
        },
        {
          "inputs": [
            "L",
            "H",
            "L"
          ],
          "outputs": [
            "L"
          ],
          "note": "transparent"
        },
        {
          "inputs": [
            "L",
            "L",
            "X"
          ],
          "outputs": [
            "Qn"
          ],
          "note": "latched"
        },
        {
          "inputs": [
            "H",
            "X",
            "X"
          ],
          "outputs": [
            "Z"
          ],
          "note": "outputs floating"
        }
      ]
    }
  },
  {
    "slug": "74ls574",
    "id": "74LS574",
    "kind": "part",
    "category": "logic",
    "subcategory": "Register",
    "technology": "TTL (Low-power Schottky)",
    "description": "Octal D‑type flip‑flop with 3‑state outputs (alt pinout vs 374)",
    "partNumbers": [
      {
        "part": "74LS574",
        "manufacturer": "Generic"
      },
      {
        "part": "SN74LS574",
        "manufacturer": "Texas Instruments"
      },
      {
        "part": "DM74LS574",
        "manufacturer": "Fairchild"
      },
      {
        "part": "DM74LS574",
        "manufacturer": "National Semiconductor"
      },
      {
        "part": "F74LS574",
        "manufacturer": "Fairchild"
      },
      {
        "part": "MC74LS574",
        "manufacturer": "Motorola"
      },
      {
        "part": "MC74LS574",
        "manufacturer": "ON Semiconductor"
      },
      {
        "part": "N74LS574",
        "manufacturer": "Signetics"
      },
      {
        "part": "N74LS574",
        "manufacturer": "Philips"
      },
      {
        "part": "S74LS574",
        "manufacturer": "Signetics"
      },
      {
        "part": "AM74LS574",
        "manufacturer": "AMD"
      },
      {
        "part": "TC74LS574",
        "manufacturer": "Toshiba"
      },
      {
        "part": "HD74LS574",
        "manufacturer": "Hitachi"
      },
      {
        "part": "HD74LS574",
        "manufacturer": "Renesas"
      },
      {
        "part": "UPD74LS574",
        "manufacturer": "NEC"
      },
      {
        "part": "MB74LS574",
        "manufacturer": "Fujitsu"
      },
      {
        "part": "M74LS574",
        "manufacturer": "SGS-Thomson"
      },
      {
        "part": "M74LS574",
        "manufacturer": "STMicroelectronics"
      },
      {
        "part": "RM74LS574",
        "manufacturer": "Raytheon"
      },
      {
        "part": "CD74LS574",
        "manufacturer": "RCA"
      },
      {
        "part": "CD74LS574",
        "manufacturer": "Harris"
      }
    ],
    "era": "1970s-present",
    "pinCount": 20,
    "packages": [
      "DIP-20"
    ],
    "datasheets": [
      {
        "url": "https://www.futurlec.com/74LS/74LS574.shtml"
      },
      {
        "url": "https://www.alldatasheet.com/view.jsp?Searchword=74LS574"
      },
      {
        "url": "https://www.datasheetarchive.com/74LS574-datasheet.html"
      }
    ],
    "replacements": [
      {
        "part": "74HCT574",
        "kind": "drop-in",
        "note": "CMOS, TTL-compatible inputs"
      },
      {
        "part": "74LS374",
        "kind": "functional",
        "note": "same register, interleaved pinout"
      }
    ],
    "similarParts": "Similar: 74LS374 (same function different pinout), 74LS273 (no 3‑state)",
    "commonality": "M",
    "availability": "Digi‑Key/Mouser",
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
        "source": "hand-authored TTL reference (verify against datasheet)"
      },
      "functionTable": {
        "status": "unconfirmed",
        "confidence": "high",
        "source": "hand-authored from standard TTL function tables"
      },
      "replacements": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "hand-authored replacement guidance"
      }
    },
    "pinout": [
      "/OE",
      "D0",
      "D1",
      "D2",
      "D3",
      "D4",
      "D5",
      "D6",
      "D7",
      "GND",
      "CLK",
      "Q7",
      "Q6",
      "Q5",
      "Q4",
      "Q3",
      "Q2",
      "Q1",
      "Q0",
      "VCC"
    ],
    "specs": [
      {
        "label": "Supply voltage",
        "value": "5V"
      },
      {
        "label": "Era",
        "value": "1970s-present"
      },
      {
        "label": "Packages",
        "value": "DIP-20"
      }
    ],
    "howItWorks": "Eight positive-edge D flip-flops with 3-state outputs - the '374 re-pinned with inputs and outputs on opposite package sides, mirroring the '573/'373 relationship.\n\nOne rising edge captures the byte; /OE high floats the outputs while the register keeps its data and keeps clocking. The natural choice for bus-side registers in cleanly routed layouts.",
    "functionTable": {
      "inputHeaders": [
        "/OE",
        "CLK",
        "D"
      ],
      "outputHeaders": [
        "Q"
      ],
      "rows": [
        {
          "inputs": [
            "L",
            "↑",
            "H"
          ],
          "outputs": [
            "H"
          ]
        },
        {
          "inputs": [
            "L",
            "↑",
            "L"
          ],
          "outputs": [
            "L"
          ]
        },
        {
          "inputs": [
            "L",
            "L",
            "X"
          ],
          "outputs": [
            "Qn"
          ],
          "note": "hold"
        },
        {
          "inputs": [
            "H",
            "X",
            "X"
          ],
          "outputs": [
            "Z"
          ],
          "note": "outputs floating; register still clocks"
        }
      ]
    }
  },
  {
    "slug": "74ls595",
    "id": "74LS595",
    "kind": "part",
    "category": "logic",
    "subcategory": "Shift register",
    "technology": "TTL (Low-power Schottky)",
    "description": "8‑bit shift register with output latches (commonly 74HC595; LS595 exists)",
    "partNumbers": [
      {
        "part": "74LS595",
        "manufacturer": "Generic"
      },
      {
        "part": "SN74LS595",
        "manufacturer": "Texas Instruments"
      },
      {
        "part": "DM74LS595",
        "manufacturer": "Fairchild"
      },
      {
        "part": "DM74LS595",
        "manufacturer": "National Semiconductor"
      },
      {
        "part": "F74LS595",
        "manufacturer": "Fairchild"
      },
      {
        "part": "MC74LS595",
        "manufacturer": "Motorola"
      },
      {
        "part": "MC74LS595",
        "manufacturer": "ON Semiconductor"
      },
      {
        "part": "N74LS595",
        "manufacturer": "Signetics"
      },
      {
        "part": "N74LS595",
        "manufacturer": "Philips"
      },
      {
        "part": "S74LS595",
        "manufacturer": "Signetics"
      },
      {
        "part": "AM74LS595",
        "manufacturer": "AMD"
      },
      {
        "part": "TC74LS595",
        "manufacturer": "Toshiba"
      },
      {
        "part": "HD74LS595",
        "manufacturer": "Hitachi"
      },
      {
        "part": "HD74LS595",
        "manufacturer": "Renesas"
      },
      {
        "part": "UPD74LS595",
        "manufacturer": "NEC"
      },
      {
        "part": "MB74LS595",
        "manufacturer": "Fujitsu"
      },
      {
        "part": "M74LS595",
        "manufacturer": "SGS-Thomson"
      },
      {
        "part": "M74LS595",
        "manufacturer": "STMicroelectronics"
      },
      {
        "part": "RM74LS595",
        "manufacturer": "Raytheon"
      },
      {
        "part": "CD74LS595",
        "manufacturer": "RCA"
      },
      {
        "part": "CD74LS595",
        "manufacturer": "Harris"
      }
    ],
    "era": "1970s-present",
    "pinCount": 16,
    "packages": [
      "DIP-16"
    ],
    "datasheets": [
      {
        "url": "https://www.ti.com/lit/ds/symlink/sn74ls595.pdf"
      },
      {
        "url": "https://www.futurlec.com/74LS/74LS595.shtml"
      },
      {
        "url": "https://www.alldatasheet.com/view.jsp?Searchword=74LS595"
      },
      {
        "url": "https://www.datasheetarchive.com/74LS595-datasheet.html"
      }
    ],
    "replacements": [
      {
        "part": "74HC595",
        "kind": "drop-in",
        "note": "the ubiquitous CMOS version"
      },
      {
        "part": "74HCT595",
        "kind": "drop-in",
        "note": "CMOS with TTL-compatible inputs"
      },
      {
        "part": "74LS164",
        "kind": "functional",
        "note": "no output latch - outputs ripple during shifting"
      }
    ],
    "similarParts": "Similar: 74LS164 (no latch), 74HC595 is far more common today",
    "commonality": "N",
    "availability": "Mostly replaced by 74HC595; available via surplus/eBay",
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
        "source": "hand-authored TTL reference (verify against datasheet)"
      },
      "functionTable": {
        "status": "unconfirmed",
        "confidence": "high",
        "source": "hand-authored from standard TTL function tables"
      },
      "replacements": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "hand-authored replacement guidance"
      }
    },
    "pinout": [
      "QB",
      "QC",
      "QD",
      "QE",
      "QF",
      "QG",
      "QH",
      "GND",
      "QH'",
      "SRCLR",
      "SRCLK",
      "RCLK",
      "OE",
      "SER",
      "QA",
      "VCC"
    ],
    "specs": [
      {
        "label": "Supply voltage",
        "value": "5V"
      },
      {
        "label": "Era",
        "value": "1970s-present"
      },
      {
        "label": "Packages",
        "value": "DIP-16"
      }
    ],
    "simulatorDeviceId": "74LS595",
    "howItWorks": "8-bit serial-in shift register with a separate output latch and 3-state outputs: bits shift on SRCLK, and a rising edge on RCLK copies the whole shift register into the output latch - so outputs update once, glitch-free, after all eight bits are in. /OE floats the outputs; /SRCLR clears the shifter.\n\nThe definitive output expander (ubiquitous as the CMOS 74HC595): daisy-chain via the serial-out pin, clock all stages together, then one RCLK pulse updates every output simultaneously - LED matrices, relay banks, display drivers.",
    "functionTable": {
      "inputHeaders": [
        "/SRCLR",
        "SRCLK",
        "RCLK",
        "/OE"
      ],
      "outputHeaders": [
        "QA..QH"
      ],
      "rows": [
        {
          "inputs": [
            "L",
            "X",
            "X",
            "L"
          ],
          "outputs": [
            "latch unchanged"
          ],
          "note": "clears shifter only"
        },
        {
          "inputs": [
            "H",
            "↑",
            "-",
            "L"
          ],
          "outputs": [
            "latch unchanged"
          ],
          "note": "shift one bit in"
        },
        {
          "inputs": [
            "H",
            "-",
            "↑",
            "L"
          ],
          "outputs": [
            "latch ← shifter"
          ],
          "note": "outputs update together"
        },
        {
          "inputs": [
            "X",
            "X",
            "X",
            "H"
          ],
          "outputs": [
            "Z"
          ],
          "note": "outputs floating"
        }
      ]
    }
  },
  {
    "slug": "74ls630",
    "id": "74LS630",
    "kind": "part",
    "category": "logic",
    "subcategory": "Logic",
    "technology": "TTL (Low-power Schottky)",
    "description": "16-Bit Error Detection and Correction",
    "partNumbers": [
      {
        "part": "74LS630",
        "manufacturer": "Generic"
      },
      {
        "part": "SN74LS630",
        "manufacturer": "Texas Instruments"
      },
      {
        "part": "DM74LS630",
        "manufacturer": "Fairchild"
      },
      {
        "part": "DM74LS630",
        "manufacturer": "National Semiconductor"
      },
      {
        "part": "F74LS630",
        "manufacturer": "Fairchild"
      },
      {
        "part": "MC74LS630",
        "manufacturer": "Motorola"
      },
      {
        "part": "MC74LS630",
        "manufacturer": "ON Semiconductor"
      },
      {
        "part": "N74LS630",
        "manufacturer": "Signetics"
      },
      {
        "part": "N74LS630",
        "manufacturer": "Philips"
      },
      {
        "part": "S74LS630",
        "manufacturer": "Signetics"
      },
      {
        "part": "AM74LS630",
        "manufacturer": "AMD"
      },
      {
        "part": "TC74LS630",
        "manufacturer": "Toshiba"
      },
      {
        "part": "HD74LS630",
        "manufacturer": "Hitachi"
      },
      {
        "part": "HD74LS630",
        "manufacturer": "Renesas"
      },
      {
        "part": "UPD74LS630",
        "manufacturer": "NEC"
      },
      {
        "part": "MB74LS630",
        "manufacturer": "Fujitsu"
      },
      {
        "part": "M74LS630",
        "manufacturer": "SGS-Thomson"
      },
      {
        "part": "M74LS630",
        "manufacturer": "STMicroelectronics"
      },
      {
        "part": "RM74LS630",
        "manufacturer": "Raytheon"
      },
      {
        "part": "CD74LS630",
        "manufacturer": "RCA"
      },
      {
        "part": "CD74LS630",
        "manufacturer": "Harris"
      }
    ],
    "era": "1970s-present",
    "pinCount": 20,
    "packages": [
      "DIP-20"
    ],
    "datasheets": [
      {
        "url": "https://www.alldatasheet.com/view.jsp?Searchword=74LS630"
      },
      {
        "url": "https://www.datasheetarchive.com/74LS630-datasheet.html"
      }
    ],
    "replacements": [
      {
        "part": "74LS636",
        "kind": "functional",
        "note": "8-bit sibling (5 check bits)"
      }
    ],
    "commonality": "N",
    "availability": "Check distributors",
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
        "source": "hand-authored TTL reference (verify against datasheet)"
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
      "D2",
      "D3",
      "D4",
      "D5",
      "D6",
      "D7",
      "D8",
      "GND",
      "S",
      "SER/DBE",
      "D9",
      "D10",
      "D11",
      "D12",
      "D13",
      "D14",
      "D15",
      "VCC"
    ],
    "specs": [
      {
        "label": "Supply voltage",
        "value": "5V"
      },
      {
        "label": "Era",
        "value": "1970s-present"
      },
      {
        "label": "Packages",
        "value": "DIP-20"
      }
    ],
    "simulatorDeviceId": "74LS630",
    "howItWorks": "16-bit error detection and correction (EDAC) unit: generates a 6-bit modified-Hamming check word alongside 16 data bits on write; on read, recomputes and compares, correcting any single-bit error in data or check bits and flagging double-bit errors on its syndrome/error outputs.\n\nBuilt for DRAM arrays that had to survive soft errors - minicomputer and industrial memory boards. Operating modes select generate / check-correct via control pins; 3-state data latches sit on the memory bus."
  },
  {
    "slug": "74ls636",
    "id": "74LS636",
    "kind": "part",
    "category": "logic",
    "subcategory": "Logic",
    "technology": "TTL (Low-power Schottky)",
    "description": "8-Bit Error Detection and Correction",
    "partNumbers": [
      {
        "part": "74LS636",
        "manufacturer": "Generic"
      },
      {
        "part": "SN74LS636",
        "manufacturer": "Texas Instruments"
      },
      {
        "part": "DM74LS636",
        "manufacturer": "Fairchild"
      },
      {
        "part": "DM74LS636",
        "manufacturer": "National Semiconductor"
      },
      {
        "part": "F74LS636",
        "manufacturer": "Fairchild"
      },
      {
        "part": "MC74LS636",
        "manufacturer": "Motorola"
      },
      {
        "part": "MC74LS636",
        "manufacturer": "ON Semiconductor"
      },
      {
        "part": "N74LS636",
        "manufacturer": "Signetics"
      },
      {
        "part": "N74LS636",
        "manufacturer": "Philips"
      },
      {
        "part": "S74LS636",
        "manufacturer": "Signetics"
      },
      {
        "part": "AM74LS636",
        "manufacturer": "AMD"
      },
      {
        "part": "TC74LS636",
        "manufacturer": "Toshiba"
      },
      {
        "part": "HD74LS636",
        "manufacturer": "Hitachi"
      },
      {
        "part": "HD74LS636",
        "manufacturer": "Renesas"
      },
      {
        "part": "UPD74LS636",
        "manufacturer": "NEC"
      },
      {
        "part": "MB74LS636",
        "manufacturer": "Fujitsu"
      },
      {
        "part": "M74LS636",
        "manufacturer": "SGS-Thomson"
      },
      {
        "part": "M74LS636",
        "manufacturer": "STMicroelectronics"
      },
      {
        "part": "RM74LS636",
        "manufacturer": "Raytheon"
      },
      {
        "part": "CD74LS636",
        "manufacturer": "RCA"
      },
      {
        "part": "CD74LS636",
        "manufacturer": "Harris"
      }
    ],
    "era": "1970s-present",
    "pinCount": 20,
    "packages": [
      "DIP-20"
    ],
    "datasheets": [
      {
        "url": "https://www.alldatasheet.com/view.jsp?Searchword=74LS636"
      },
      {
        "url": "https://www.datasheetarchive.com/74LS636-datasheet.html"
      }
    ],
    "replacements": [
      {
        "part": "74LS630",
        "kind": "functional",
        "note": "16-bit sibling"
      }
    ],
    "commonality": "N",
    "availability": "Check distributors",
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
        "source": "hand-authored TTL reference (verify against datasheet)"
      },
      "replacements": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "hand-authored replacement guidance"
      }
    },
    "pinout": [
      "DB0",
      "DB1",
      "DB2",
      "DB3",
      "DB4",
      "DB5",
      "DB6",
      "DB7",
      "S",
      "GND",
      "G/P",
      "OE",
      "DEF",
      "SEF",
      "CB0",
      "CB1",
      "CB2",
      "CB3",
      "CB4",
      "VCC"
    ],
    "specs": [
      {
        "label": "Supply voltage",
        "value": "5V"
      },
      {
        "label": "Era",
        "value": "1970s-present"
      },
      {
        "label": "Packages",
        "value": "DIP-20"
      }
    ],
    "simulatorDeviceId": "74LS636",
    "howItWorks": "8-bit EDAC: 5 check bits over a data byte, single-bit correction and double-bit detection, with 3-state buses and generate/check modes - the byte-wide sibling of the '630.\n\nGave small DRAM systems mainframe-style memory integrity; the error flags typically drove an NMI or logging latch."
  },
  {
    "slug": "74ls670",
    "id": "74LS670",
    "kind": "part",
    "category": "logic",
    "subcategory": "Register file",
    "technology": "TTL (Low-power Schottky)",
    "description": "4x4 (16‑bit) register file, 3‑state outputs",
    "partNumbers": [
      {
        "part": "74LS670",
        "manufacturer": "Generic"
      },
      {
        "part": "SN74LS670",
        "manufacturer": "Texas Instruments"
      },
      {
        "part": "DM74LS670",
        "manufacturer": "Fairchild"
      },
      {
        "part": "DM74LS670",
        "manufacturer": "National Semiconductor"
      },
      {
        "part": "F74LS670",
        "manufacturer": "Fairchild"
      },
      {
        "part": "MC74LS670",
        "manufacturer": "Motorola"
      },
      {
        "part": "MC74LS670",
        "manufacturer": "ON Semiconductor"
      },
      {
        "part": "N74LS670",
        "manufacturer": "Signetics"
      },
      {
        "part": "N74LS670",
        "manufacturer": "Philips"
      },
      {
        "part": "S74LS670",
        "manufacturer": "Signetics"
      },
      {
        "part": "AM74LS670",
        "manufacturer": "AMD"
      },
      {
        "part": "TC74LS670",
        "manufacturer": "Toshiba"
      },
      {
        "part": "HD74LS670",
        "manufacturer": "Hitachi"
      },
      {
        "part": "HD74LS670",
        "manufacturer": "Renesas"
      },
      {
        "part": "UPD74LS670",
        "manufacturer": "NEC"
      },
      {
        "part": "MB74LS670",
        "manufacturer": "Fujitsu"
      },
      {
        "part": "M74LS670",
        "manufacturer": "SGS-Thomson"
      },
      {
        "part": "M74LS670",
        "manufacturer": "STMicroelectronics"
      },
      {
        "part": "RM74LS670",
        "manufacturer": "Raytheon"
      },
      {
        "part": "CD74LS670",
        "manufacturer": "RCA"
      },
      {
        "part": "CD74LS670",
        "manufacturer": "Harris"
      }
    ],
    "era": "1970s-present",
    "pinCount": 16,
    "packages": [
      "DIP-16"
    ],
    "datasheets": [
      {
        "url": "https://www.ti.com/lit/ds/symlink/sn74ls670.pdf"
      },
      {
        "url": "https://www.alldatasheet.com/view.jsp?Searchword=74LS670"
      },
      {
        "url": "https://www.datasheetarchive.com/74LS670-datasheet.html"
      }
    ],
    "replacements": [
      {
        "part": "74HCT670",
        "kind": "drop-in",
        "note": "CMOS, TTL-compatible inputs"
      },
      {
        "part": "74LS170",
        "kind": "functional",
        "note": "open-collector sibling"
      }
    ],
    "similarParts": "Similar: small SRAMs replace it; unique TTL part for CPU/register builds",
    "commonality": "N",
    "availability": "Surplus/eBay",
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
        "source": "hand-authored TTL reference (verify against datasheet)"
      },
      "functionTable": {
        "status": "unconfirmed",
        "confidence": "high",
        "source": "hand-authored from standard TTL function tables"
      },
      "replacements": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "hand-authored replacement guidance"
      }
    },
    "pinout": [
      "D2",
      "D3",
      "D4",
      "RA1",
      "RA0",
      "Q3",
      "Q2",
      "GND",
      "WA0",
      "WA1",
      "Q1",
      "Q4",
      "GR",
      "GW",
      "D1",
      "VCC"
    ],
    "specs": [
      {
        "label": "Supply voltage",
        "value": "5V"
      },
      {
        "label": "Era",
        "value": "1970s-present"
      },
      {
        "label": "Packages",
        "value": "DIP-16"
      }
    ],
    "simulatorDeviceId": "74LS670",
    "howItWorks": "4×4 register file with independent read and write ports and 3-STATE outputs: write two address bits + /GW to store the nibble, read two other address bits + /GR to drive it out - simultaneously, even the same register (reads see the old data during the write).\n\nThe classic TTL register bank: two '670s side by side make a byte-wide 4-register file, the heart of many homebrew CPUs. The 3-state read port sits directly on a bus.",
    "functionTable": {
      "inputHeaders": [
        "/GW",
        "WB WA",
        "/GR",
        "RB RA"
      ],
      "outputHeaders": [
        "Q1..Q4"
      ],
      "rows": [
        {
          "inputs": [
            "L",
            "n",
            "X",
            "X"
          ],
          "outputs": [
            "-"
          ],
          "note": "write D into register n"
        },
        {
          "inputs": [
            "X",
            "X",
            "L",
            "m"
          ],
          "outputs": [
            "register m"
          ],
          "note": "read, 3-state driven"
        },
        {
          "inputs": [
            "H",
            "X",
            "H",
            "X"
          ],
          "outputs": [
            "Z"
          ],
          "note": "idle"
        }
      ]
    }
  },
  {
    "slug": "74ls682",
    "id": "74LS682",
    "kind": "part",
    "category": "logic",
    "subcategory": "Register/counter",
    "technology": "TTL (Low-power Schottky)",
    "description": "8‑bit dual‑port register (bus interchange)",
    "partNumbers": [
      {
        "part": "74LS682",
        "manufacturer": "Generic"
      },
      {
        "part": "SN74LS682",
        "manufacturer": "Texas Instruments"
      },
      {
        "part": "DM74LS682",
        "manufacturer": "Fairchild"
      },
      {
        "part": "DM74LS682",
        "manufacturer": "National Semiconductor"
      },
      {
        "part": "F74LS682",
        "manufacturer": "Fairchild"
      },
      {
        "part": "MC74LS682",
        "manufacturer": "Motorola"
      },
      {
        "part": "MC74LS682",
        "manufacturer": "ON Semiconductor"
      },
      {
        "part": "N74LS682",
        "manufacturer": "Signetics"
      },
      {
        "part": "N74LS682",
        "manufacturer": "Philips"
      },
      {
        "part": "S74LS682",
        "manufacturer": "Signetics"
      },
      {
        "part": "AM74LS682",
        "manufacturer": "AMD"
      },
      {
        "part": "TC74LS682",
        "manufacturer": "Toshiba"
      },
      {
        "part": "HD74LS682",
        "manufacturer": "Hitachi"
      },
      {
        "part": "HD74LS682",
        "manufacturer": "Renesas"
      },
      {
        "part": "UPD74LS682",
        "manufacturer": "NEC"
      },
      {
        "part": "MB74LS682",
        "manufacturer": "Fujitsu"
      },
      {
        "part": "M74LS682",
        "manufacturer": "SGS-Thomson"
      },
      {
        "part": "M74LS682",
        "manufacturer": "STMicroelectronics"
      },
      {
        "part": "RM74LS682",
        "manufacturer": "Raytheon"
      },
      {
        "part": "CD74LS682",
        "manufacturer": "RCA"
      },
      {
        "part": "CD74LS682",
        "manufacturer": "Harris"
      }
    ],
    "era": "1970s-present",
    "pinCount": 20,
    "packages": [
      "DIP-20"
    ],
    "datasheets": [
      {
        "url": "https://www.ti.com/lit/ds/symlink/sn74ls682.pdf"
      },
      {
        "url": "https://www.futurlec.com/74LS/74LS682.shtml"
      },
      {
        "url": "https://www.alldatasheet.com/view.jsp?Searchword=74LS682"
      },
      {
        "url": "https://www.datasheetarchive.com/74LS682-datasheet.html"
      }
    ],
    "replacements": [
      {
        "part": "74LS684",
        "kind": "functional",
        "note": "same comparison without input pull-ups"
      },
      {
        "part": "74LS688",
        "kind": "functional",
        "note": "equality only, with enable"
      }
    ],
    "similarParts": "Similar: niche; often replaced by small SRAMs today",
    "commonality": "N",
    "availability": "Mostly surplus/eBay",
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
        "source": "hand-authored TTL reference (verify against datasheet)"
      },
      "functionTable": {
        "status": "unconfirmed",
        "confidence": "high",
        "source": "hand-authored from standard TTL function tables"
      },
      "replacements": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "hand-authored replacement guidance"
      }
    },
    "pinout": [
      "P0",
      "Q0",
      "P1",
      "Q1",
      "P2",
      "Q2",
      "P3",
      "Q3",
      "P4",
      "GND",
      "Q4",
      "Q5",
      "P5",
      "Q6",
      "P6",
      "P>Q",
      "P=Q",
      "Q7",
      "P7",
      "VCC"
    ],
    "specs": [
      {
        "label": "Supply voltage",
        "value": "5V"
      },
      {
        "label": "Era",
        "value": "1970s-present"
      },
      {
        "label": "Packages",
        "value": "DIP-20"
      }
    ],
    "simulatorDeviceId": "74LS682",
    "howItWorks": "8-bit magnitude comparator with both /P=Q and /P>Q outputs (P inputs carry internal pull-ups on the original part) - note the catalog's short description mislabels it as a register; the '682 is a comparator.\n\nOne package answers equal/greater on a byte: address windows (P>Q for range floors), threshold detectors, and switch-configured match logic. Combine the outputs for ≥/</≤ senses.",
    "functionTable": {
      "inputHeaders": [
        "P vs Q"
      ],
      "outputHeaders": [
        "/P=Q",
        "/P>Q"
      ],
      "rows": [
        {
          "inputs": [
            "P = Q"
          ],
          "outputs": [
            "L",
            "H"
          ]
        },
        {
          "inputs": [
            "P > Q"
          ],
          "outputs": [
            "H",
            "L"
          ]
        },
        {
          "inputs": [
            "P < Q"
          ],
          "outputs": [
            "H",
            "H"
          ]
        }
      ]
    }
  },
  {
    "slug": "74ls684",
    "id": "74LS684",
    "kind": "part",
    "category": "logic",
    "subcategory": "Comparator",
    "technology": "TTL (Low-power Schottky)",
    "description": "8-Bit Magnitude Comparator",
    "partNumbers": [
      {
        "part": "74LS684",
        "manufacturer": "Generic"
      },
      {
        "part": "SN74LS684",
        "manufacturer": "Texas Instruments"
      },
      {
        "part": "DM74LS684",
        "manufacturer": "Fairchild"
      },
      {
        "part": "DM74LS684",
        "manufacturer": "National Semiconductor"
      },
      {
        "part": "F74LS684",
        "manufacturer": "Fairchild"
      },
      {
        "part": "MC74LS684",
        "manufacturer": "Motorola"
      },
      {
        "part": "MC74LS684",
        "manufacturer": "ON Semiconductor"
      },
      {
        "part": "N74LS684",
        "manufacturer": "Signetics"
      },
      {
        "part": "N74LS684",
        "manufacturer": "Philips"
      },
      {
        "part": "S74LS684",
        "manufacturer": "Signetics"
      },
      {
        "part": "AM74LS684",
        "manufacturer": "AMD"
      },
      {
        "part": "TC74LS684",
        "manufacturer": "Toshiba"
      },
      {
        "part": "HD74LS684",
        "manufacturer": "Hitachi"
      },
      {
        "part": "HD74LS684",
        "manufacturer": "Renesas"
      },
      {
        "part": "UPD74LS684",
        "manufacturer": "NEC"
      },
      {
        "part": "MB74LS684",
        "manufacturer": "Fujitsu"
      },
      {
        "part": "M74LS684",
        "manufacturer": "SGS-Thomson"
      },
      {
        "part": "M74LS684",
        "manufacturer": "STMicroelectronics"
      },
      {
        "part": "RM74LS684",
        "manufacturer": "Raytheon"
      },
      {
        "part": "CD74LS684",
        "manufacturer": "RCA"
      },
      {
        "part": "CD74LS684",
        "manufacturer": "Harris"
      }
    ],
    "era": "1970s-present",
    "pinCount": 20,
    "packages": [
      "DIP-20"
    ],
    "datasheets": [
      {
        "url": "https://www.ti.com/lit/ds/symlink/sn74ls684.pdf"
      },
      {
        "url": "https://www.alldatasheet.com/view.jsp?Searchword=74LS684"
      },
      {
        "url": "https://www.datasheetarchive.com/74LS684-datasheet.html"
      }
    ],
    "replacements": [
      {
        "part": "74LS682",
        "kind": "functional",
        "note": "adds P-input pull-ups"
      },
      {
        "part": "74LS85",
        "kind": "functional",
        "note": "two cascaded 4-bit comparators, all three verdicts"
      }
    ],
    "commonality": "N",
    "availability": "Check distributors",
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
        "source": "hand-authored TTL reference (verify against datasheet)"
      },
      "functionTable": {
        "status": "unconfirmed",
        "confidence": "high",
        "source": "hand-authored from standard TTL function tables"
      },
      "replacements": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "hand-authored replacement guidance"
      }
    },
    "pinout": [
      "P0",
      "Q0",
      "P1",
      "Q1",
      "P2",
      "Q2",
      "P3",
      "Q3",
      "P4",
      "GND",
      "Q4",
      "Q5",
      "P5",
      "Q6",
      "P6",
      "P>Q",
      "P=Q",
      "Q7",
      "P7",
      "VCC"
    ],
    "specs": [
      {
        "label": "Supply voltage",
        "value": "5V"
      },
      {
        "label": "Era",
        "value": "1970s-present"
      },
      {
        "label": "Packages",
        "value": "DIP-20"
      }
    ],
    "simulatorDeviceId": "74LS684",
    "howItWorks": "8-bit magnitude comparator delivering /P=Q and /P>Q (no input pull-ups, no enable) - the plain member of the '682-'689 comparator family.\n\nByte-wide ordering in one gate delay chain: bounds checking, priority resolution, sorting networks.",
    "functionTable": {
      "inputHeaders": [
        "P vs Q"
      ],
      "outputHeaders": [
        "/P=Q",
        "/P>Q"
      ],
      "rows": [
        {
          "inputs": [
            "P = Q"
          ],
          "outputs": [
            "L",
            "H"
          ]
        },
        {
          "inputs": [
            "P > Q"
          ],
          "outputs": [
            "H",
            "L"
          ]
        },
        {
          "inputs": [
            "P < Q"
          ],
          "outputs": [
            "H",
            "H"
          ]
        }
      ]
    }
  },
  {
    "slug": "74ls688",
    "id": "74LS688",
    "kind": "part",
    "category": "logic",
    "subcategory": "Comparator",
    "technology": "TTL (Low-power Schottky)",
    "description": "8‑bit equality comparator (match detector)",
    "partNumbers": [
      {
        "part": "74LS688",
        "manufacturer": "Generic"
      },
      {
        "part": "SN74LS688",
        "manufacturer": "Texas Instruments"
      },
      {
        "part": "DM74LS688",
        "manufacturer": "Fairchild"
      },
      {
        "part": "DM74LS688",
        "manufacturer": "National Semiconductor"
      },
      {
        "part": "F74LS688",
        "manufacturer": "Fairchild"
      },
      {
        "part": "MC74LS688",
        "manufacturer": "Motorola"
      },
      {
        "part": "MC74LS688",
        "manufacturer": "ON Semiconductor"
      },
      {
        "part": "N74LS688",
        "manufacturer": "Signetics"
      },
      {
        "part": "N74LS688",
        "manufacturer": "Philips"
      },
      {
        "part": "S74LS688",
        "manufacturer": "Signetics"
      },
      {
        "part": "AM74LS688",
        "manufacturer": "AMD"
      },
      {
        "part": "TC74LS688",
        "manufacturer": "Toshiba"
      },
      {
        "part": "HD74LS688",
        "manufacturer": "Hitachi"
      },
      {
        "part": "HD74LS688",
        "manufacturer": "Renesas"
      },
      {
        "part": "UPD74LS688",
        "manufacturer": "NEC"
      },
      {
        "part": "MB74LS688",
        "manufacturer": "Fujitsu"
      },
      {
        "part": "M74LS688",
        "manufacturer": "SGS-Thomson"
      },
      {
        "part": "M74LS688",
        "manufacturer": "STMicroelectronics"
      },
      {
        "part": "RM74LS688",
        "manufacturer": "Raytheon"
      },
      {
        "part": "CD74LS688",
        "manufacturer": "RCA"
      },
      {
        "part": "CD74LS688",
        "manufacturer": "Harris"
      }
    ],
    "era": "1970s-present",
    "pinCount": 20,
    "packages": [
      "DIP-20"
    ],
    "datasheets": [
      {
        "url": "https://www.ti.com/lit/ds/symlink/sn74ls688.pdf"
      },
      {
        "url": "https://www.futurlec.com/74LS/74LS688.shtml"
      },
      {
        "url": "https://www.alldatasheet.com/view.jsp?Searchword=74LS688"
      },
      {
        "url": "https://www.datasheetarchive.com/74LS688-datasheet.html"
      }
    ],
    "replacements": [
      {
        "part": "74HCT688",
        "kind": "drop-in",
        "note": "CMOS, TTL-compatible inputs"
      },
      {
        "part": "74LS521",
        "kind": "drop-in",
        "note": "equivalent identity comparator"
      },
      {
        "part": "74LS85",
        "kind": "functional",
        "note": "cascaded 4-bit comparators when magnitude matters"
      }
    ],
    "similarParts": "Similar: 74LS85 (magnitude), 74LS521 (identity comparator)",
    "commonality": "N",
    "availability": "Surplus/eBay; sometimes stocked",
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
        "source": "hand-authored TTL reference (verify against datasheet)"
      },
      "functionTable": {
        "status": "unconfirmed",
        "confidence": "high",
        "source": "hand-authored from standard TTL function tables"
      },
      "replacements": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "hand-authored replacement guidance"
      }
    },
    "pinout": [
      "G",
      "P0",
      "P1",
      "P2",
      "P3",
      "P4",
      "P5",
      "P6",
      "P7",
      "GND",
      "P=Q",
      "Q7",
      "Q6",
      "Q5",
      "Q4",
      "Q3",
      "Q2",
      "Q1",
      "Q0",
      "VCC"
    ],
    "specs": [
      {
        "label": "Supply voltage",
        "value": "5V"
      },
      {
        "label": "Era",
        "value": "1970s-present"
      },
      {
        "label": "Packages",
        "value": "DIP-20"
      }
    ],
    "simulatorDeviceId": "74LS688",
    "howItWorks": "8-bit equality comparator with enable: /P=Q asserts (low) only while the enable is low and every bit of P matches Q. Equality only - no magnitude - which keeps it fast and cheap.\n\nTHE I/O address decoder of the 8-bit era: P from the address bus, Q from a DIP switch, enable from the bus strobe - one chip, one configurable port match. Cascade via the enable for 16-bit addresses.",
    "functionTable": {
      "inputHeaders": [
        "/G",
        "P vs Q"
      ],
      "outputHeaders": [
        "/P=Q"
      ],
      "rows": [
        {
          "inputs": [
            "H",
            "X"
          ],
          "outputs": [
            "H"
          ],
          "note": "disabled"
        },
        {
          "inputs": [
            "L",
            "equal"
          ],
          "outputs": [
            "L"
          ]
        },
        {
          "inputs": [
            "L",
            "differ"
          ],
          "outputs": [
            "H"
          ]
        }
      ]
    }
  },
  {
    "slug": "74ls871",
    "id": "74LS871",
    "kind": "part",
    "category": "logic",
    "subcategory": "Comparator",
    "technology": "TTL (Low-power Schottky)",
    "description": "4-Bit Identity Comparator with Enable",
    "partNumbers": [
      {
        "part": "74LS871",
        "manufacturer": "Generic"
      },
      {
        "part": "SN74LS871",
        "manufacturer": "Texas Instruments"
      },
      {
        "part": "DM74LS871",
        "manufacturer": "Fairchild"
      },
      {
        "part": "DM74LS871",
        "manufacturer": "National Semiconductor"
      },
      {
        "part": "F74LS871",
        "manufacturer": "Fairchild"
      },
      {
        "part": "MC74LS871",
        "manufacturer": "Motorola"
      },
      {
        "part": "MC74LS871",
        "manufacturer": "ON Semiconductor"
      },
      {
        "part": "N74LS871",
        "manufacturer": "Signetics"
      },
      {
        "part": "N74LS871",
        "manufacturer": "Philips"
      },
      {
        "part": "S74LS871",
        "manufacturer": "Signetics"
      },
      {
        "part": "AM74LS871",
        "manufacturer": "AMD"
      },
      {
        "part": "TC74LS871",
        "manufacturer": "Toshiba"
      },
      {
        "part": "HD74LS871",
        "manufacturer": "Hitachi"
      },
      {
        "part": "HD74LS871",
        "manufacturer": "Renesas"
      },
      {
        "part": "UPD74LS871",
        "manufacturer": "NEC"
      },
      {
        "part": "MB74LS871",
        "manufacturer": "Fujitsu"
      },
      {
        "part": "M74LS871",
        "manufacturer": "SGS-Thomson"
      },
      {
        "part": "M74LS871",
        "manufacturer": "STMicroelectronics"
      },
      {
        "part": "RM74LS871",
        "manufacturer": "Raytheon"
      },
      {
        "part": "CD74LS871",
        "manufacturer": "RCA"
      },
      {
        "part": "CD74LS871",
        "manufacturer": "Harris"
      }
    ],
    "era": "1970s-present",
    "pinCount": 20,
    "packages": [
      "DIP-20"
    ],
    "datasheets": [
      {
        "url": "https://www.alldatasheet.com/view.jsp?Searchword=74LS871"
      },
      {
        "url": "https://www.datasheetarchive.com/74LS871-datasheet.html"
      }
    ],
    "replacements": [
      {
        "part": "74LS85",
        "kind": "functional",
        "note": "4-bit magnitude comparator"
      },
      {
        "part": "74LS688",
        "kind": "functional",
        "note": "8-bit equality with enable"
      }
    ],
    "commonality": "N",
    "availability": "Check distributors",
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
        "source": "hand-authored TTL reference (verify against datasheet)"
      },
      "replacements": {
        "status": "unconfirmed",
        "confidence": "low",
        "source": "hand-authored replacement guidance"
      }
    },
    "pinout": [
      "P0",
      "Q0",
      "P1",
      "Q1",
      "P2",
      "Q2",
      "NC",
      "NC",
      "NC",
      "GND",
      "NC",
      "NC",
      "NC",
      "NC",
      "NC",
      "EN",
      "PEQ",
      "Q3",
      "P3",
      "VCC"
    ],
    "specs": [
      {
        "label": "Supply voltage",
        "value": "5V"
      },
      {
        "label": "Era",
        "value": "1970s-present"
      },
      {
        "label": "Packages",
        "value": "DIP-20"
      }
    ],
    "simulatorDeviceId": "74LS871",
    "howItWorks": "4-bit identity comparator with enable from the rarely-seen '87x series - asserts its match output when the two nibbles agree and the enable allows.\n\nA scarce part; byte-scale designs standardised on the '85/'688 families instead."
  },
  {
    "slug": "74ls873",
    "id": "74LS873",
    "kind": "part",
    "category": "logic",
    "subcategory": "Latch",
    "technology": "TTL (Low-power Schottky)",
    "description": "8-Bit Transparent Latch with Parity",
    "partNumbers": [
      {
        "part": "74LS873",
        "manufacturer": "Generic"
      },
      {
        "part": "SN74LS873",
        "manufacturer": "Texas Instruments"
      },
      {
        "part": "DM74LS873",
        "manufacturer": "Fairchild"
      },
      {
        "part": "DM74LS873",
        "manufacturer": "National Semiconductor"
      },
      {
        "part": "F74LS873",
        "manufacturer": "Fairchild"
      },
      {
        "part": "MC74LS873",
        "manufacturer": "Motorola"
      },
      {
        "part": "MC74LS873",
        "manufacturer": "ON Semiconductor"
      },
      {
        "part": "N74LS873",
        "manufacturer": "Signetics"
      },
      {
        "part": "N74LS873",
        "manufacturer": "Philips"
      },
      {
        "part": "S74LS873",
        "manufacturer": "Signetics"
      },
      {
        "part": "AM74LS873",
        "manufacturer": "AMD"
      },
      {
        "part": "TC74LS873",
        "manufacturer": "Toshiba"
      },
      {
        "part": "HD74LS873",
        "manufacturer": "Hitachi"
      },
      {
        "part": "HD74LS873",
        "manufacturer": "Renesas"
      },
      {
        "part": "UPD74LS873",
        "manufacturer": "NEC"
      },
      {
        "part": "MB74LS873",
        "manufacturer": "Fujitsu"
      },
      {
        "part": "M74LS873",
        "manufacturer": "SGS-Thomson"
      },
      {
        "part": "M74LS873",
        "manufacturer": "STMicroelectronics"
      },
      {
        "part": "RM74LS873",
        "manufacturer": "Raytheon"
      },
      {
        "part": "CD74LS873",
        "manufacturer": "RCA"
      },
      {
        "part": "CD74LS873",
        "manufacturer": "Harris"
      }
    ],
    "era": "1970s-present",
    "pinCount": 24,
    "packages": [
      "DIP-24"
    ],
    "datasheets": [
      {
        "url": "https://www.alldatasheet.com/view.jsp?Searchword=74LS873"
      },
      {
        "url": "https://www.datasheetarchive.com/74LS873-datasheet.html"
      }
    ],
    "replacements": [
      {
        "part": "74LS373",
        "kind": "functional",
        "note": "the standard octal transparent latch"
      },
      {
        "part": "74LS573",
        "kind": "functional",
        "note": "straight-through pinout"
      }
    ],
    "commonality": "N",
    "availability": "Check distributors",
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
        "source": "hand-authored TTL reference (verify against datasheet)"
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
      "D2",
      "D3",
      "D4",
      "D5",
      "D6",
      "D7",
      "PE",
      "LE",
      "GND",
      "NC",
      "NC",
      "PO",
      "Q0",
      "Q1",
      "Q2",
      "Q3",
      "Q4",
      "Q5",
      "Q6",
      "Q7",
      "VCC"
    ],
    "specs": [
      {
        "label": "Supply voltage",
        "value": "5V"
      },
      {
        "label": "Era",
        "value": "1970s-present"
      },
      {
        "label": "Packages",
        "value": "DIP-24"
      }
    ],
    "simulatorDeviceId": "74LS873",
    "howItWorks": "8-bit (dual 4-bit) transparent latch with 3-state outputs from the '87x bus-interface series, catalogued here with parity support in its lineage.\n\nA rare alternative to the '373/'573 generation; treat datasheet-in-hand only."
  }
];
