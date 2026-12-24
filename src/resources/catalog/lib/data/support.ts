/**
 * GENERATED FILE - do not edit by hand.
 *
 * Seeded by scripts/catalog/generateCatalog.ts from
 * research/WebGAL/lists/unified_ic_catalog.json; provenance confirmations
 * are stamped by scripts/catalog/confirmComponent.ts. Regenerating overwrites
 * everything except sections whose provenance an operator confirmed.
 */
import type { ComponentEntry } from "@/resources/catalog/lib/types";

export const SUPPORT_COMPONENTS: ComponentEntry[] = [
  {
    "slug": "atari-os-rom",
    "id": "Atari OS ROM",
    "kind": "part",
    "category": "support",
    "subcategory": "Embedded character set",
    "technology": "System ROM (embedded font)",
    "description": "System ROM (embedded font) - 128 glyphs of 8×8",
    "notes": "Font in OS ROM at $E000-$E3FF; allows software redirection to RAM via CHBAS ($2F4).",
    "partNumbers": [
      {
        "part": "Atari OS ROM",
        "manufacturer": "Atari"
      }
    ],
    "era": "1979",
    "organization": "128x8x8",
    "capacityBits": 8192,
    "datasheets": [],
    "replacements": [],
    "specs": [
      {
        "label": "Glyph size",
        "value": "8×8"
      },
      {
        "label": "Glyphs",
        "value": "128"
      },
      {
        "label": "Introduced",
        "value": "1979"
      },
      {
        "label": "Used in",
        "value": "Atari 400, Atari 800, Atari 800XL, Atari 65XE, Atari 130XE, Atari XEGS"
      }
    ],
    "howItWorks": "A character set embedded in Atari 400's firmware rather than a discrete character-generator chip: the video hardware reads glyph rows from the system ROM during display scan.\n\nFont in OS ROM at $E000-$E3FF; allows software redirection to RAM via CHBAS ($2F4).\n\nThis site's Character ROM Editor works with dumps of exactly these character sets.",
    "provenance": {
      "description": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "core systems reference (CHIPS)"
      },
      "howItWorks": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "core systems reference (CHIPS)"
      },
      "specs": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "core systems reference (CHIPS)"
      }
    }
  },
  {
    "slug": "colecovision-bios",
    "id": "ColecoVision BIOS",
    "kind": "part",
    "category": "support",
    "subcategory": "Character generator",
    "technology": "System BIOS (8KB)",
    "description": "System BIOS (8KB) - 256 glyphs of 8×8",
    "notes": "Contains startup code, bitmap fonts, and utility routines.",
    "partNumbers": [
      {
        "part": "ColecoVision BIOS",
        "manufacturer": "Coleco"
      }
    ],
    "era": "1982",
    "capacityBits": 65536,
    "datasheets": [],
    "replacements": [],
    "specs": [
      {
        "label": "Glyph size",
        "value": "8×8"
      },
      {
        "label": "Glyphs",
        "value": "256"
      },
      {
        "label": "Introduced",
        "value": "1982"
      },
      {
        "label": "Used in",
        "value": "ColecoVision"
      }
    ],
    "howItWorks": "A character set embedded in ColecoVision's firmware rather than a discrete character-generator chip: the video hardware reads glyph rows from the system ROM during display scan.\n\nContains startup code, bitmap fonts, and utility routines.\n\nThis site's Character ROM Editor works with dumps of exactly these character sets.",
    "provenance": {
      "description": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "core systems reference (CHIPS)"
      },
      "howItWorks": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "core systems reference (CHIPS)"
      },
      "specs": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "core systems reference (CHIPS)"
      }
    }
  },
  {
    "slug": "gi-ro-3-2513",
    "id": "RO-3-2513",
    "kind": "part",
    "category": "support",
    "subcategory": "Character generator",
    "technology": "Mask ROM",
    "description": "Mask ROM - 64 glyphs of 5×7",
    "notes": "Pin-compatible with Signetics 2513, used in Apple II clones.",
    "partNumbers": [
      {
        "part": "RO-3-2513",
        "manufacturer": "General Instrument"
      }
    ],
    "organization": "64x8x5",
    "capacityBits": 2560,
    "datasheets": [],
    "replacements": [],
    "specs": [
      {
        "label": "Glyph size",
        "value": "5×7"
      },
      {
        "label": "Glyphs",
        "value": "64"
      },
      {
        "label": "Output",
        "value": "5-bit parallel"
      },
      {
        "label": "Used in",
        "value": "Apple II"
      },
      {
        "label": "Speed",
        "value": "450 ns"
      }
    ],
    "howItWorks": "A character generator: addressed by character code plus scan-row lines, it streams one row of glyph pixels per video line - the chip that turns codes into visible text.\n\nPin-compatible with Signetics 2513, used in Apple II clones.\n\nDumps of this generator's font can be opened and edited in this site's Character ROM Editor.",
    "provenance": {
      "description": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "core systems reference (CHIPS)"
      },
      "howItWorks": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "core systems reference (CHIPS)"
      },
      "specs": {
        "status": "unconfirmed",
        "confidence": "high",
        "source": "ic_database: GENERAL INSTRUMENT GI Microelectronics Data Catalog (1982)"
      },
      "citations": {
        "status": "unconfirmed",
        "confidence": "high",
        "source": "ic_database: GENERAL INSTRUMENT GI Microelectronics Data Catalog (1982)"
      }
    },
    "corpusKey": "RO32513",
    "citations": [
      {
        "id": "1982_GI_Microelectronics_Data_Catalog",
        "title": "GI Microelectronics Data Catalog",
        "publisher": "GENERAL INSTRUMENT",
        "year": 1982,
        "part": "RO-3-2513"
      }
    ]
  },
  {
    "slug": "intellivision-grom",
    "id": "GROM",
    "kind": "part",
    "category": "support",
    "subcategory": "Character generator",
    "technology": "Graphics ROM (part of STIC)",
    "description": "Graphics ROM (part of STIC) - 213 glyphs of 8×8",
    "notes": "213 predefined 8x8 graphics cards including alphanumerics. Part of STIC (AY-3-8900).",
    "partNumbers": [
      {
        "part": "GROM",
        "manufacturer": "General Instrument"
      }
    ],
    "era": "1979",
    "capacityBits": 16384,
    "datasheets": [],
    "replacements": [],
    "specs": [
      {
        "label": "Glyph size",
        "value": "8×8"
      },
      {
        "label": "Glyphs",
        "value": "213"
      },
      {
        "label": "Introduced",
        "value": "1979"
      },
      {
        "label": "Used in",
        "value": "Intellivision"
      }
    ],
    "howItWorks": "A character generator: addressed by character code plus scan-row lines, it streams one row of glyph pixels per video line - the chip that turns codes into visible text.\n\n213 predefined 8x8 graphics cards including alphanumerics. Part of STIC (AY-3-8900).\n\nDumps of this generator's font can be opened and edited in this site's Character ROM Editor.",
    "provenance": {
      "description": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "core systems reference (CHIPS)"
      },
      "howItWorks": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "core systems reference (CHIPS)"
      },
      "specs": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "core systems reference (CHIPS)"
      }
    }
  },
  {
    "slug": "mos-901225-01",
    "id": "901225-01",
    "kind": "part",
    "category": "support",
    "subcategory": "Character generator",
    "technology": "Mask ROM (2332-type)",
    "description": "Mask ROM (2332-type) - 256 glyphs of 8×8",
    "notes": "Two PETSCII charsets (uppercase/graphics, uppercase/lowercase). Commonly replaced via EPROM adapters.",
    "partNumbers": [
      {
        "part": "901225-01",
        "manufacturer": "Commodore (MOS)"
      }
    ],
    "era": "1982",
    "organization": "4Kx8",
    "capacityBits": 32768,
    "datasheets": [],
    "replacements": [],
    "specs": [
      {
        "label": "Glyph size",
        "value": "8×8"
      },
      {
        "label": "Glyphs",
        "value": "256"
      },
      {
        "label": "Introduced",
        "value": "1982"
      },
      {
        "label": "Used in",
        "value": "C64, Commodore 64C, Commodore 128"
      }
    ],
    "howItWorks": "A character generator: addressed by character code plus scan-row lines, it streams one row of glyph pixels per video line - the chip that turns codes into visible text.\n\nTwo PETSCII charsets (uppercase/graphics, uppercase/lowercase). Commonly replaced via EPROM adapters.\n\nDumps of this generator's font can be opened and edited in this site's Character ROM Editor.",
    "provenance": {
      "description": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "core systems reference (CHIPS)"
      },
      "howItWorks": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "core systems reference (CHIPS)"
      },
      "specs": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "core systems reference (CHIPS)"
      }
    }
  },
  {
    "slug": "mos-901447-10",
    "id": "901447-10",
    "kind": "part",
    "category": "support",
    "subcategory": "Character generator",
    "technology": "Mask ROM (2316-type)",
    "description": "Mask ROM (2316-type) - 256 glyphs of 8×8",
    "notes": "Reversed characters generated by hardware logic.",
    "partNumbers": [
      {
        "part": "901447-10",
        "manufacturer": "Commodore (MOS)"
      }
    ],
    "capacityBits": 16384,
    "datasheets": [],
    "replacements": [],
    "specs": [
      {
        "label": "Glyph size",
        "value": "8×8"
      },
      {
        "label": "Glyphs",
        "value": "256"
      },
      {
        "label": "Used in",
        "value": "PET 8032"
      }
    ],
    "howItWorks": "A character generator: addressed by character code plus scan-row lines, it streams one row of glyph pixels per video line - the chip that turns codes into visible text.\n\nReversed characters generated by hardware logic.\n\nDumps of this generator's font can be opened and edited in this site's Character ROM Editor.",
    "provenance": {
      "description": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "core systems reference (CHIPS)"
      },
      "howItWorks": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "core systems reference (CHIPS)"
      },
      "specs": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "core systems reference (CHIPS)"
      }
    }
  },
  {
    "slug": "mos-901460-03",
    "id": "901460-03",
    "kind": "part",
    "category": "support",
    "subcategory": "Character generator",
    "technology": "Mask ROM (2332-type)",
    "description": "Mask ROM (2332-type) - 256 glyphs of 8×8",
    "notes": "4Kx8 mask ROM; byte-wide organization. Two charsets switchable.",
    "partNumbers": [
      {
        "part": "901460-03",
        "manufacturer": "Commodore (MOS)"
      }
    ],
    "era": "1980",
    "organization": "4Kx8",
    "capacityBits": 32768,
    "datasheets": [],
    "replacements": [],
    "specs": [
      {
        "label": "Glyph size",
        "value": "8×8"
      },
      {
        "label": "Glyphs",
        "value": "256"
      },
      {
        "label": "Introduced",
        "value": "1980"
      },
      {
        "label": "Used in",
        "value": "VIC-20"
      }
    ],
    "howItWorks": "A character generator: addressed by character code plus scan-row lines, it streams one row of glyph pixels per video line - the chip that turns codes into visible text.\n\n4Kx8 mask ROM; byte-wide organization. Two charsets switchable.\n\nDumps of this generator's font can be opened and edited in this site's Character ROM Editor.",
    "provenance": {
      "description": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "core systems reference (CHIPS)"
      },
      "howItWorks": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "core systems reference (CHIPS)"
      },
      "specs": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "core systems reference (CHIPS)"
      }
    }
  },
  {
    "slug": "mc6847",
    "id": "MC6847",
    "kind": "part",
    "category": "support",
    "subcategory": "Embedded character set",
    "technology": "Video Display Generator (VDG)",
    "description": "Video Display Generator (VDG) - 64 glyphs of 5×7",
    "notes": "All-in-one VDG with internal 64-character ROM. 256x192 resolution, 9 colors, text mode 32x16.",
    "partNumbers": [
      {
        "part": "MC6847",
        "manufacturer": "Motorola"
      }
    ],
    "era": "1978",
    "organization": "64x7x5",
    "datasheets": [],
    "replacements": [],
    "specs": [
      {
        "label": "Glyph size",
        "value": "5×7"
      },
      {
        "label": "Glyphs",
        "value": "64"
      },
      {
        "label": "Introduced",
        "value": "1978"
      },
      {
        "label": "Used in",
        "value": "TRS-80 Color Computer, TRS-80 Color Computer 2, TRS-80 MC-10, Dragon 32, Dragon 64, Acorn Atom, NEC PC-6001"
      }
    ],
    "howItWorks": "A character set embedded in TRS-80 Color Computer's firmware rather than a discrete character-generator chip: the video hardware reads glyph rows from the system ROM during display scan.\n\nAll-in-one VDG with internal 64-character ROM. 256x192 resolution, 9 colors, text mode 32x16.\n\nThis site's Character ROM Editor works with dumps of exactly these character sets.",
    "provenance": {
      "description": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "core systems reference (CHIPS)"
      },
      "howItWorks": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "core systems reference (CHIPS)"
      },
      "specs": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "core systems reference (CHIPS)"
      }
    }
  },
  {
    "slug": "mc6847t1",
    "id": "MC6847T1",
    "kind": "part",
    "category": "support",
    "subcategory": "Embedded character set",
    "technology": "Video Display Generator (enhanced)",
    "description": "Video Display Generator (enhanced) - 96 glyphs of 5×7",
    "notes": "Enhanced version with 96 characters including true lowercase. Used in late CoCo 2 models.",
    "partNumbers": [
      {
        "part": "MC6847T1",
        "manufacturer": "Motorola"
      }
    ],
    "organization": "96x7x5",
    "datasheets": [],
    "replacements": [],
    "specs": [
      {
        "label": "Glyph size",
        "value": "5×7"
      },
      {
        "label": "Glyphs",
        "value": "96"
      },
      {
        "label": "Used in",
        "value": "TRS-80 Color Computer 2"
      }
    ],
    "howItWorks": "A character set embedded in TRS-80 Color Computer 2's firmware rather than a discrete character-generator chip: the video hardware reads glyph rows from the system ROM during display scan.\n\nEnhanced version with 96 characters including true lowercase. Used in late CoCo 2 models.\n\nThis site's Character ROM Editor works with dumps of exactly these character sets.",
    "provenance": {
      "description": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "core systems reference (CHIPS)"
      },
      "howItWorks": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "core systems reference (CHIPS)"
      },
      "specs": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "core systems reference (CHIPS)"
      }
    }
  },
  {
    "slug": "mcm6673",
    "id": "MCM6673",
    "kind": "part",
    "category": "support",
    "subcategory": "Character generator",
    "technology": "Mask ROM (custom)",
    "description": "Mask ROM (custom) - 128 glyphs of 5×8",
    "notes": "Custom for Radio Shack. Part of MCM6670 series. Outputs 5 bits per row.",
    "partNumbers": [
      {
        "part": "MCM6673",
        "manufacturer": "Motorola"
      }
    ],
    "organization": "128x8x5",
    "capacityBits": 5120,
    "datasheets": [],
    "replacements": [],
    "specs": [
      {
        "label": "Glyph size",
        "value": "5×8"
      },
      {
        "label": "Glyphs",
        "value": "128"
      },
      {
        "label": "Output",
        "value": "5-bit parallel"
      },
      {
        "label": "Used in",
        "value": "TRS-80 Model I"
      }
    ],
    "howItWorks": "A character generator: addressed by character code plus scan-row lines, it streams one row of glyph pixels per video line - the chip that turns codes into visible text.\n\nCustom for Radio Shack. Part of MCM6670 series. Outputs 5 bits per row.\n\nDumps of this generator's font can be opened and edited in this site's Character ROM Editor.",
    "provenance": {
      "description": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "core systems reference (CHIPS)"
      },
      "howItWorks": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "core systems reference (CHIPS)"
      },
      "specs": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "core systems reference (CHIPS)"
      }
    }
  },
  {
    "slug": "mcm6674",
    "id": "MCM6674",
    "kind": "part",
    "category": "support",
    "subcategory": "Character generator",
    "technology": "Mask ROM",
    "description": "Mask ROM - 128 glyphs of 5×8",
    "notes": "General-purpose character generator for terminals. Standard terminal character set.",
    "partNumbers": [
      {
        "part": "MCM6674",
        "manufacturer": "Motorola"
      }
    ],
    "organization": "128x8x5",
    "capacityBits": 5120,
    "datasheets": [],
    "replacements": [],
    "specs": [
      {
        "label": "Glyph size",
        "value": "5×8"
      },
      {
        "label": "Glyphs",
        "value": "128"
      },
      {
        "label": "Output",
        "value": "5-bit parallel"
      }
    ],
    "howItWorks": "A character generator: addressed by character code plus scan-row lines, it streams one row of glyph pixels per video line - the chip that turns codes into visible text.\n\nGeneral-purpose character generator for terminals. Standard terminal character set.\n\nDumps of this generator's font can be opened and edited in this site's Character ROM Editor.",
    "provenance": {
      "description": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "core systems reference (CHIPS)"
      },
      "howItWorks": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "core systems reference (CHIPS)"
      },
      "specs": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "core systems reference (CHIPS)"
      }
    }
  },
  {
    "slug": "saa5050",
    "id": "SAA5050",
    "kind": "part",
    "category": "support",
    "subcategory": "Embedded character set",
    "technology": "Teletext Character Generator",
    "description": "Teletext Character Generator - 96 glyphs of 5×9",
    "notes": "Teletext standard IC. Internal 5x9 font interpolated to 10x18. Supports double-height, flashing, block graphics.",
    "partNumbers": [
      {
        "part": "SAA5050",
        "manufacturer": "Mullard/Philips"
      }
    ],
    "era": "1980",
    "datasheets": [],
    "replacements": [],
    "specs": [
      {
        "label": "Glyph size",
        "value": "5×9"
      },
      {
        "label": "Glyphs",
        "value": "96"
      },
      {
        "label": "Output",
        "value": "RGB"
      },
      {
        "label": "Introduced",
        "value": "1980"
      },
      {
        "label": "Used in",
        "value": "BBC Micro, Philips P2000"
      }
    ],
    "howItWorks": "A character set embedded in BBC Micro's firmware rather than a discrete character-generator chip: the video hardware reads glyph rows from the system ROM during display scan.\n\nTeletext standard IC. Internal 5x9 font interpolated to 10x18. Supports double-height, flashing, block graphics.\n\nThis site's Character ROM Editor works with dumps of exactly these character sets.",
    "provenance": {
      "description": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "core systems reference (CHIPS)"
      },
      "howItWorks": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "core systems reference (CHIPS)"
      },
      "specs": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "core systems reference (CHIPS)"
      }
    }
  },
  {
    "slug": "signetics-2513",
    "id": "2513",
    "kind": "part",
    "category": "support",
    "subcategory": "Character generator",
    "technology": "Mask ROM",
    "description": "Mask ROM - 64 glyphs of 5×7",
    "notes": "Industry standard character generator of the 1970s. One of the earliest chargen ROMs.",
    "partNumbers": [
      {
        "part": "2513",
        "manufacturer": "Signetics"
      }
    ],
    "era": "1971",
    "organization": "64x8x5",
    "capacityBits": 2560,
    "datasheets": [],
    "replacements": [],
    "specs": [
      {
        "label": "Glyph size",
        "value": "5×7"
      },
      {
        "label": "Glyphs",
        "value": "64"
      },
      {
        "label": "Output",
        "value": "5-bit parallel"
      },
      {
        "label": "Introduced",
        "value": "1971"
      },
      {
        "label": "Used in",
        "value": "Apple I, Apple II, Apple II Plus"
      }
    ],
    "howItWorks": "A character generator: addressed by character code plus scan-row lines, it streams one row of glyph pixels per video line - the chip that turns codes into visible text.\n\nIndustry standard character generator of the 1970s. One of the earliest chargen ROMs.\n\nDumps of this generator's font can be opened and edited in this site's Character ROM Editor.",
    "provenance": {
      "description": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "core systems reference (CHIPS)"
      },
      "howItWorks": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "core systems reference (CHIPS)"
      },
      "specs": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "core systems reference (CHIPS)"
      }
    }
  },
  {
    "slug": "sinclair-spectrum-rom",
    "id": "Spectrum ROM",
    "kind": "part",
    "category": "support",
    "subcategory": "Embedded character set",
    "technology": "System ROM (embedded font)",
    "description": "System ROM (embedded font) - 96 glyphs of 8×8",
    "notes": "Font at $3D00-$3FFF in 16KB ROM. 768 bytes (96 chars x 8 bytes). Supports 21 UDGs.",
    "partNumbers": [
      {
        "part": "Spectrum ROM",
        "manufacturer": "Sinclair (Ferranti ULA era)"
      }
    ],
    "era": "1982",
    "organization": "96x8x8",
    "capacityBits": 6144,
    "datasheets": [],
    "replacements": [],
    "specs": [
      {
        "label": "Glyph size",
        "value": "8×8"
      },
      {
        "label": "Glyphs",
        "value": "96"
      },
      {
        "label": "Introduced",
        "value": "1982"
      },
      {
        "label": "Used in",
        "value": "ZX Spectrum, ZX Spectrum 128, ZX Spectrum +2, ZX Spectrum +3"
      }
    ],
    "howItWorks": "A character set embedded in ZX Spectrum's firmware rather than a discrete character-generator chip: the video hardware reads glyph rows from the system ROM during display scan.\n\nFont at $3D00-$3FFF in 16KB ROM. 768 bytes (96 chars x 8 bytes). Supports 21 UDGs.\n\nThis site's Character ROM Editor works with dumps of exactly these character sets.",
    "provenance": {
      "description": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "core systems reference (CHIPS)"
      },
      "howItWorks": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "core systems reference (CHIPS)"
      },
      "specs": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "core systems reference (CHIPS)"
      }
    }
  },
  {
    "slug": "gime",
    "id": "GIME",
    "kind": "part",
    "category": "support",
    "subcategory": "Character generator",
    "technology": "Custom Video Controller (ASIC)",
    "description": "Custom Video Controller (ASIC) - 256 glyphs of 8×8",
    "notes": "Graphics Interrupt Memory Enhancement. Replaces MC6847 VDG and MC6883 SAM. Supports 40/80 column text, 640x225 graphics, 64-color palette, software-definable fonts.",
    "partNumbers": [
      {
        "part": "GIME",
        "manufacturer": "Motorola (for Tandy)"
      }
    ],
    "era": "1986",
    "datasheets": [],
    "replacements": [],
    "specs": [
      {
        "label": "Glyph size",
        "value": "8×8"
      },
      {
        "label": "Glyphs",
        "value": "256"
      },
      {
        "label": "Introduced",
        "value": "1986"
      },
      {
        "label": "Used in",
        "value": "Tandy Color Computer 3"
      }
    ],
    "howItWorks": "A character generator: addressed by character code plus scan-row lines, it streams one row of glyph pixels per video line - the chip that turns codes into visible text.\n\nGraphics Interrupt Memory Enhancement. Replaces MC6847 VDG and MC6883 SAM. Supports 40/80 column text, 640x225 graphics, 64-color palette, software-definable fonts.\n\nDumps of this generator's font can be opened and edited in this site's Character ROM Editor.",
    "provenance": {
      "description": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "core systems reference (CHIPS)"
      },
      "howItWorks": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "core systems reference (CHIPS)"
      },
      "specs": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "core systems reference (CHIPS)"
      }
    }
  },
  {
    "slug": "tms9918",
    "id": "TMS9918A",
    "kind": "part",
    "category": "support",
    "subcategory": "Character generator",
    "technology": "Video Display Processor (VDP)",
    "description": "Video Display Processor (VDP) - 256 glyphs of 8×8",
    "notes": "No internal font; all 256 patterns in 16KB VRAM. 32 sprites, multiple graphics modes.",
    "partNumbers": [
      {
        "part": "TMS9918A",
        "manufacturer": "Texas Instruments"
      }
    ],
    "era": "1979",
    "datasheets": [],
    "replacements": [],
    "specs": [
      {
        "label": "Glyph size",
        "value": "8×8"
      },
      {
        "label": "Glyphs",
        "value": "256"
      },
      {
        "label": "Introduced",
        "value": "1979"
      },
      {
        "label": "Used in",
        "value": "TI-99/4A, ColecoVision, Coleco Adam, MSX, Sega SG-1000, Sega SC-3000"
      }
    ],
    "howItWorks": "A character generator: addressed by character code plus scan-row lines, it streams one row of glyph pixels per video line - the chip that turns codes into visible text.\n\nNo internal font; all 256 patterns in 16KB VRAM. 32 sprites, multiple graphics modes.\n\nDumps of this generator's font can be opened and edited in this site's Character ROM Editor.",
    "provenance": {
      "description": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "core systems reference (CHIPS)"
      },
      "howItWorks": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "core systems reference (CHIPS)"
      },
      "specs": {
        "status": "unconfirmed",
        "confidence": "medium",
        "source": "core systems reference (CHIPS)"
      }
    }
  }
];
