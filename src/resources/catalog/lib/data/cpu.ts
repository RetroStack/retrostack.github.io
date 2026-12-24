/**
 * GENERATED FILE - do not edit by hand.
 *
 * Seeded by scripts/catalog/generateCatalog.ts from
 * research/WebGAL/lists/unified_ic_catalog.json; provenance confirmations
 * are stamped by scripts/catalog/confirmComponent.ts. Regenerating overwrites
 * everything except sections whose provenance an operator confirmed.
 */
import type { ComponentEntry } from "@/resources/catalog/lib/types";

export const CPU_COMPONENTS: ComponentEntry[] = [
  {
    "slug": "z80",
    "id": "Z80",
    "kind": "part",
    "category": "cpu",
    "subcategory": "8-bit CPU",
    "technology": "NMOS (later CMOS)",
    "description": "Zilog Z80 - 8-bit CPU with 16-bit address bus; the heart of CP/M machines, the ZX Spectrum, MSX and countless embedded designs",
    "partNumbers": [
      {
        "part": "Z80",
        "manufacturer": "Zilog"
      },
      {
        "part": "Z8400",
        "manufacturer": "Zilog"
      },
      {
        "part": "MK3880",
        "manufacturer": "Mostek"
      },
      {
        "part": "uPD780",
        "manufacturer": "NEC"
      },
      {
        "part": "LH0080",
        "manufacturer": "Sharp"
      },
      {
        "part": "Z84C00",
        "manufacturer": "Zilog (CMOS)"
      }
    ],
    "era": "1976-present",
    "pinCount": 40,
    "packages": [
      "DIP-40"
    ],
    "pinout": [
      "A11",
      "A12",
      "A13",
      "A14",
      "A15",
      "CLK",
      "D4",
      "D3",
      "D5",
      "D6",
      "VCC",
      "D2",
      "D7",
      "D0",
      "D1",
      "/INT",
      "/NMI",
      "/HALT",
      "/MREQ",
      "/IORQ",
      "/RD",
      "/WR",
      "/BUSAK",
      "/WAIT",
      "/BUSRQ",
      "/RESET",
      "/M1",
      "/RFSH",
      "GND",
      "A0",
      "A1",
      "A2",
      "A3",
      "A4",
      "A5",
      "A6",
      "A7",
      "A8",
      "A9",
      "A10"
    ],
    "howItWorks": "An 8080-compatible 8-bit CPU that won the era: 16-bit address bus (64K), 8-bit data bus, and a register set doubling the 8080's - the main and alternate register banks (AF/BC/DE/HL and their primes), two index registers (IX, IY), and vectored interrupt modes. Machine cycles announce themselves on /M1 (opcode fetch), /MREQ//IORQ separate the memory and I/O spaces, and /RD//WR set the direction; /WAIT stretches cycles for slow devices and /BUSRQ//BUSAK hand the bus to DMA.\n\nTwo features shaped whole systems: the built-in DRAM refresh (the R register drives a refresh address during every opcode fetch's second half, on /RFSH - free 4116 refresh) and interrupt mode 2's vector table, which the Z80 peripheral family (PIO, SIO, CTC) chains into. Clocked designs of the era run 2.5-4 MHz (Z80A), with the CMOS line reaching 20 MHz.\n\nThis site's Assembly IDE emulates Z80 machines - the TRS-80 Model 1 among them - and assembles for it directly.",
    "specs": [
      {
        "label": "Data bus",
        "value": "8-bit"
      },
      {
        "label": "Address bus",
        "value": "16-bit (64K)"
      },
      {
        "label": "Clock",
        "value": "2.5 MHz (Z80), 4 MHz (Z80A), 6-8 MHz (B/H), 20 MHz CMOS"
      },
      {
        "label": "Supply",
        "value": "+5 V single rail"
      },
      {
        "label": "Registers",
        "value": "AF BC DE HL + alternates, IX IY, SP PC, I R"
      }
    ],
    "datasheets": [],
    "replacements": [
      {
        "part": "Z84C00",
        "kind": "drop-in",
        "note": "CMOS Z80, still in production - the standard modern buy"
      },
      {
        "part": "uPD780",
        "kind": "drop-in",
        "note": "NEC second source, common in Japanese hardware"
      },
      {
        "part": "MK3880",
        "kind": "drop-in",
        "note": "Mostek second source"
      }
    ],
    "provenance": {
      "description": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "hand-authored CPU reference (verify against datasheet)"
      },
      "pinout": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "hand-authored CPU reference (verify against datasheet)"
      },
      "howItWorks": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "hand-authored CPU reference (verify against datasheet)"
      },
      "specs": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "hand-authored CPU reference (verify against datasheet)"
      },
      "replacements": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "hand-authored CPU reference (verify against datasheet)"
      }
    }
  },
  {
    "slug": "6502",
    "id": "6502",
    "kind": "part",
    "category": "cpu",
    "subcategory": "8-bit CPU",
    "technology": "NMOS (65C02 CMOS)",
    "description": "MOS Technology 6502 - the low-cost 8-bit CPU behind the Apple II, Commodore PET/VIC-20/C64 lineage, Atari 8-bits and the BBC Micro",
    "partNumbers": [
      {
        "part": "MOS 6502",
        "manufacturer": "MOS Technology"
      },
      {
        "part": "SY6502",
        "manufacturer": "Synertek"
      },
      {
        "part": "R6502",
        "manufacturer": "Rockwell"
      },
      {
        "part": "UM6502",
        "manufacturer": "UMC"
      },
      {
        "part": "W65C02S",
        "manufacturer": "WDC (CMOS)"
      }
    ],
    "era": "1975-present",
    "pinCount": 40,
    "packages": [
      "DIP-40"
    ],
    "pinout": [
      "VSS",
      "RDY",
      "PHI1",
      "/IRQ",
      "NC",
      "/NMI",
      "SYNC",
      "VCC",
      "A0",
      "A1",
      "A2",
      "A3",
      "A4",
      "A5",
      "A6",
      "A7",
      "A8",
      "A9",
      "A10",
      "A11",
      "VSS",
      "A12",
      "A13",
      "A14",
      "A15",
      "D7",
      "D6",
      "D5",
      "D4",
      "D3",
      "D2",
      "D1",
      "D0",
      "R/W",
      "NC",
      "NC",
      "PHI0",
      "SO",
      "PHI2",
      "/RES"
    ],
    "howItWorks": "The $25 CPU that started the home-computer revolution: 8-bit data, 16-bit address, a lean register set (A, X, Y, S, P, PC) and a memory-oriented architecture whose zero page acts as 256 bytes of pseudo-registers. The two-phase clock (φ0 in, φ1/φ2 out) gives every cycle a CPU half and a bus-available half - which is how the C64 and Apple II interleave video access with no wait states.\n\nBus behaviour is minimal and predictable: R/W plus SYNC (opcode fetch marker), RDY to stall reads, SO setting the overflow flag externally. Interrupts are /IRQ (maskable, vector at $FFFE), /NMI ($FFFA) and reset ($FFFC). Addressing modes - especially (zp),Y indirect indexed - define its assembly style. Variants matter: the 6510 (C64) adds an I/O port, the 65C02 fixes quirks and adds instructions, and WDC still sells the W65C02S at 14 MHz.\n\nThis site's Assembly IDE includes a 6502 core and assembler.",
    "specs": [
      {
        "label": "Data bus",
        "value": "8-bit"
      },
      {
        "label": "Address bus",
        "value": "16-bit (64K)"
      },
      {
        "label": "Clock",
        "value": "1-3 MHz NMOS; 14 MHz W65C02S"
      },
      {
        "label": "Supply",
        "value": "+5 V single rail"
      },
      {
        "label": "Registers",
        "value": "A, X, Y, S, P, PC (+ zero page as pseudo-registers)"
      }
    ],
    "datasheets": [],
    "replacements": [
      {
        "part": "W65C02S",
        "kind": "modern",
        "note": "in production; CMOS, static core - check NMOS-quirk dependence"
      },
      {
        "part": "R6502 / SY6502 / UM6502",
        "kind": "drop-in",
        "note": "period second sources"
      }
    ],
    "provenance": {
      "description": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "hand-authored CPU reference (verify against datasheet)"
      },
      "pinout": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "hand-authored CPU reference (verify against datasheet)"
      },
      "howItWorks": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "hand-authored CPU reference (verify against datasheet)"
      },
      "specs": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "hand-authored CPU reference (verify against datasheet)"
      },
      "replacements": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "hand-authored CPU reference (verify against datasheet)"
      }
    }
  },
  {
    "slug": "6800",
    "id": "6800",
    "kind": "part",
    "category": "cpu",
    "subcategory": "8-bit CPU",
    "technology": "NMOS",
    "description": "Motorola 6800 - the 1974 8-bit CPU whose bus conventions and peripheral family shaped the 6502 era it preceded",
    "partNumbers": [
      {
        "part": "MC6800",
        "manufacturer": "Motorola"
      },
      {
        "part": "MC68A00",
        "manufacturer": "Motorola (1.5 MHz)"
      },
      {
        "part": "MC68B00",
        "manufacturer": "Motorola (2 MHz)"
      },
      {
        "part": "HD6800",
        "manufacturer": "Hitachi"
      }
    ],
    "era": "1974-1980s",
    "pinCount": 40,
    "packages": [
      "DIP-40"
    ],
    "howItWorks": "Motorola's first microprocessor: two accumulators (A, B), one index register, memory-mapped I/O only (no separate I/O space), and the synchronous two-phase bus (φ1/φ2, VMA valid-memory-address, DBE data-bus-enable) that the whole 68xx peripheral family (6810 RAM, 6820/6821 PIA, 6850 ACIA) plugs into directly.\n\nIt demanded external clock generation and multiple support chips, which is what the 6502 (built by ex-6800 engineers) and Motorola's own 6802 (on-chip clock + RAM) streamlined. SWTPC machines and industrial controllers are its home. The 6809 is its greatly refined descendant; this site's IDE emulates 6800-family machines.",
    "specs": [
      {
        "label": "Data bus",
        "value": "8-bit"
      },
      {
        "label": "Address bus",
        "value": "16-bit (64K)"
      },
      {
        "label": "Clock",
        "value": "1 MHz (68A: 1.5, 68B: 2), external two-phase"
      },
      {
        "label": "Supply",
        "value": "+5 V"
      },
      {
        "label": "Registers",
        "value": "A, B, X, SP, PC, CC"
      }
    ],
    "datasheets": [],
    "replacements": [
      {
        "part": "MC6802",
        "kind": "functional",
        "note": "6800 core with on-chip clock and 128B RAM - different support needs"
      },
      {
        "part": "HD6800",
        "kind": "drop-in",
        "note": "Hitachi second source"
      }
    ],
    "provenance": {
      "description": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "hand-authored CPU reference (verify against datasheet)"
      },
      "howItWorks": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "hand-authored CPU reference (verify against datasheet)"
      },
      "specs": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "hand-authored CPU reference (verify against datasheet)"
      },
      "replacements": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "hand-authored CPU reference (verify against datasheet)"
      }
    }
  },
  {
    "slug": "6809",
    "id": "6809",
    "kind": "part",
    "category": "cpu",
    "subcategory": "8-bit CPU",
    "technology": "NMOS",
    "description": "Motorola 6809 - the most elegant 8-bit CPU: position-independent code, two stacks, 16-bit operations; heart of the TRS-80 Color Computer and Dragon",
    "partNumbers": [
      {
        "part": "MC6809",
        "manufacturer": "Motorola"
      },
      {
        "part": "MC6809E",
        "manufacturer": "Motorola (external clock)"
      },
      {
        "part": "HD6309",
        "manufacturer": "Hitachi (enhanced CMOS)"
      }
    ],
    "era": "1978-1980s",
    "pinCount": 40,
    "packages": [
      "DIP-40"
    ],
    "howItWorks": "The 8-bit architecture done right, five years of hindsight after the 6800: two accumulators combinable as 16-bit D, two index registers (X, Y), TWO stack pointers (S system, U user), a direct-page register making 'zero page' relocatable, and full program-counter-relative addressing - genuine position-independent code on an 8-bit CPU. 16-bit adds, a hardware 8×8 multiply, and orthogonal indexed modes with auto-increment made compilers plausible.\n\nThe 6809E variant takes an external clock for tight video interleave - exactly how the CoCo and Dragon share memory with the 6847 VDG. Hitachi's 6309 secretly extends the whole architecture (extra registers and instructions in 'native mode'), a favourite CoCo upgrade. OS-9, the era's most serious 8-bit OS, was built for this chip. The IDE emulates 6809-based machines.",
    "specs": [
      {
        "label": "Data bus",
        "value": "8-bit"
      },
      {
        "label": "Address bus",
        "value": "16-bit (64K)"
      },
      {
        "label": "Clock",
        "value": "1 MHz (68A09: 1.5, 68B09: 2)"
      },
      {
        "label": "Supply",
        "value": "+5 V"
      },
      {
        "label": "Registers",
        "value": "A, B (=D), X, Y, S, U, DP, PC, CC"
      }
    ],
    "datasheets": [],
    "replacements": [
      {
        "part": "HD6309",
        "kind": "drop-in",
        "note": "CMOS, runs 6809 code; native mode adds more"
      },
      {
        "part": "MC6809E",
        "kind": "functional",
        "note": "external-clock variant - not socket-identical to the 6809"
      }
    ],
    "provenance": {
      "description": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "hand-authored CPU reference (verify against datasheet)"
      },
      "howItWorks": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "hand-authored CPU reference (verify against datasheet)"
      },
      "specs": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "hand-authored CPU reference (verify against datasheet)"
      },
      "replacements": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "hand-authored CPU reference (verify against datasheet)"
      }
    }
  },
  {
    "slug": "8080",
    "id": "8080",
    "kind": "part",
    "category": "cpu",
    "subcategory": "8-bit CPU",
    "technology": "NMOS",
    "description": "Intel 8080 - the CPU that launched the microcomputer industry: the Altair 8800, IMSAI and the S-100 world",
    "partNumbers": [
      {
        "part": "8080A",
        "manufacturer": "Intel"
      },
      {
        "part": "AM9080",
        "manufacturer": "AMD"
      },
      {
        "part": "TMS8080",
        "manufacturer": "TI"
      },
      {
        "part": "KR580VM80A",
        "manufacturer": "Soviet clone"
      }
    ],
    "era": "1974-1980s",
    "pinCount": 40,
    "packages": [
      "DIP-40"
    ],
    "howItWorks": "The chip the personal-computer industry formed around: 8-bit data, 16-bit address, seven registers (A, B, C, D, E, H, L) with HL as the memory pointer, and a separate 256-port I/O space. It needs THREE supplies (+12, +5, -5) and two support chips to run at all - the 8224 clock generator and the 8228 system controller (which decodes the status byte the 8080 multiplexes onto the data bus each machine cycle) - which is why every 8080 computer is really a chipset.\n\nCP/M was written to it, the S-100 bus formed around it, and its instruction set lives on inside the Z80 (a superset) and echoes in x86. The 8085 (same architecture, single supply, serial pins) and Z80 rapidly displaced it in new designs. The IDE's 8080 core runs Altair-class software.",
    "specs": [
      {
        "label": "Data bus",
        "value": "8-bit (status-multiplexed)"
      },
      {
        "label": "Address bus",
        "value": "16-bit + 256 I/O ports"
      },
      {
        "label": "Clock",
        "value": "2 MHz (8080A), via 8224"
      },
      {
        "label": "Supply",
        "value": "+12 V, +5 V, -5 V"
      },
      {
        "label": "Support",
        "value": "8224 clock + 8228 controller required"
      }
    ],
    "datasheets": [],
    "replacements": [
      {
        "part": "8085 + adaptation",
        "kind": "functional",
        "note": "same architecture, single rail - board changes needed"
      },
      {
        "part": "AM9080 / TMS8080",
        "kind": "drop-in",
        "note": "period second sources"
      }
    ],
    "provenance": {
      "description": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "hand-authored CPU reference (verify against datasheet)"
      },
      "howItWorks": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "hand-authored CPU reference (verify against datasheet)"
      },
      "specs": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "hand-authored CPU reference (verify against datasheet)"
      },
      "replacements": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "hand-authored CPU reference (verify against datasheet)"
      }
    }
  },
  {
    "slug": "8085",
    "id": "8085",
    "kind": "part",
    "category": "cpu",
    "subcategory": "8-bit CPU",
    "technology": "NMOS",
    "description": "Intel 8085 - the single-supply 8080: on-chip clock, serial I/O pins and a multiplexed bus; embedded-systems workhorse",
    "partNumbers": [
      {
        "part": "8085A",
        "manufacturer": "Intel"
      },
      {
        "part": "8085AH",
        "manufacturer": "Intel (HMOS)"
      },
      {
        "part": "MSM80C85",
        "manufacturer": "OKI (CMOS)"
      },
      {
        "part": "TMP8085",
        "manufacturer": "Toshiba"
      }
    ],
    "era": "1976-1990s",
    "pinCount": 40,
    "packages": [
      "DIP-40"
    ],
    "howItWorks": "The 8080 made practical: same instruction set (plus RIM/SIM for the new serial-in/serial-out pins and interrupt mask), single +5 V rail, on-chip clock oscillator, and five interrupt inputs (TRAP, RST7.5/6.5/5.5, INTR) with fixed vectors. The cost: the low address byte multiplexes onto the data bus (AD0-AD7), demultiplexed by an external '373-class latch on ALE - the pattern the 8088 inherited.\n\nUbiquitous in embedded and trainer systems (the SDK-85 taught a generation), industrial controllers, and CP/M-adjacent machines that wanted 8080 software on simpler boards. The 80C85 CMOS grades served well into the 90s. This site's IDE emulates 8085 systems including the RIM/SIM serial behaviour.",
    "specs": [
      {
        "label": "Data bus",
        "value": "8-bit, AD0-AD7 multiplexed with A0-A7 (ALE)"
      },
      {
        "label": "Address bus",
        "value": "16-bit + 256 I/O ports"
      },
      {
        "label": "Clock",
        "value": "3-6 MHz grades, on-chip oscillator (÷2)"
      },
      {
        "label": "Supply",
        "value": "+5 V single rail"
      },
      {
        "label": "Interrupts",
        "value": "TRAP, RST7.5/6.5/5.5, INTR"
      }
    ],
    "datasheets": [],
    "replacements": [
      {
        "part": "MSM80C85 / 80C85",
        "kind": "drop-in",
        "note": "CMOS grades, lower power"
      },
      {
        "part": "8085AH",
        "kind": "drop-in",
        "note": "HMOS speed grades"
      }
    ],
    "provenance": {
      "description": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "hand-authored CPU reference (verify against datasheet)"
      },
      "howItWorks": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "hand-authored CPU reference (verify against datasheet)"
      },
      "specs": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "hand-authored CPU reference (verify against datasheet)"
      },
      "replacements": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "hand-authored CPU reference (verify against datasheet)"
      }
    }
  }
];
