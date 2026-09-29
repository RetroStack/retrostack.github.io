/**
 * What the TRS-80 Model I is, in the page's own words.
 *
 * Every fact is summarised from the TRS-80 Model I hardware reference and
 * cites the document it comes from; the release year, which the reference
 * does not give, cites the Rev A board's README. No manual text is reproduced.
 */

import { REFERENCE_LICENCE, REFERENCE_REPOSITORY, REV_A_BOARD, referenceDoc, type ExternalLink } from "@/systems/trs80-model-i/lib/links";

export interface Fact {
  label: string;
  value: string;
  /** How or why, where the value alone would mislead. */
  detail?: string;
  sources: readonly ExternalLink[];
}

export const AT_A_GLANCE: readonly Fact[] = [
  {
    label: "Released",
    value: "1977",
    detail: "Revision A was the first board.",
    sources: [REV_A_BOARD],
  },
  {
    label: "Processor",
    value: "Zilog Z80 at 1.77408 MHz",
    detail: "The 10.6445 MHz crystal divided by six.",
    sources: [referenceDoc("docs/keyboard.md"), referenceDoc("docs/schematics-japanese-model-1.md")],
  },
  {
    label: "ROM",
    value: "12K Level II BASIC",
    detail:
      "At 0000–2FFF. The first machines had Level I BASIC in two 2K ROMs; Level II came on a piggyback board, then moved into the main board's two ROM sockets.",
    sources: [referenceDoc("docs/sources.md"), referenceDoc("docs/revisions.md")],
  },
  {
    label: "RAM",
    value: "4K, 8K or 16K; 48K with the Expansion Interface",
    detail: "Eight DRAMs on the main board, strapped for their size at Z71; the Expansion Interface adds 32K.",
    sources: [referenceDoc("docs/revisions.md"), referenceDoc("docs/schematics-model-1-ei-rev-d.md")],
  },
  {
    label: "Text",
    value: "64 × 16 characters",
    detail: "Or 32 × 16 with double-width characters. Each cell is 6 × 12 dots, holding a 5 × 8 glyph.",
    sources: [referenceDoc("docs/video.md")],
  },
  {
    label: "Graphics",
    value: "128 × 48 blocks",
    detail: "Each character cell splits into 2 × 3 blocks.",
    sources: [referenceDoc("docs/video.md")],
  },
  {
    label: "Lower case",
    value: "None on the US boards",
    detail: "Video RAM keeps seven bits and rebuilds bit 6 as NOR(D5, D7), so lower-case codes cannot be stored. The Japanese boards keep all eight.",
    sources: [referenceDoc("docs/video.md"), referenceDoc("docs/revisions.md")],
  },
];

/** One part of the machine, summarised. */
export interface Subsystem {
  title: string;
  summary: string;
  sources: readonly ExternalLink[];
  /** Whose design the reading rests on, when it is not a RetroStack board. */
  credit?: string;
}

export const SUBSYSTEMS: readonly Subsystem[] = [
  {
    title: "Video",
    summary:
      "A kilobyte at 3C00, one byte per character cell and no attributes. The US boards store seven bits and rebuild bit 6 on the way out, which is why POKE 15360,193 reads back as 129 and why there is no lower case. Codes with bit 7 set skip the MCM6670 character generator and draw 2 × 3 block graphics. Setting bit 3 of port FF halves the shift rate: only the even cells show, each twice as wide.",
    sources: [referenceDoc("docs/video.md")],
  },
  {
    title: "Keyboard",
    summary:
      "No controller, no diodes and no debounce: an 8 × 8 matrix read directly at 3800–3BFF, each address bit selecting a row. A read returns the OR of every selected row, so 38FF answers whether any key is down. The ROM debounces in software, and the 70 ms it spends not scanning after each key is why fast or emulated typing drops characters.",
    sources: [referenceDoc("docs/keyboard.md")],
  },
  {
    title: "Cassette",
    summary:
      "Port FF drives a two-bit DAC that rests at 0.46 V rather than zero, and a motor relay on bit 2. The tape comes back through an op-amp and a flip-flop that any write to port FF clears, which the ROM relies on. The recording format is all software: a 255-byte leader, a sync byte, then a pulse pair per bit.",
    sources: [referenceDoc("docs/cassette.md")],
  },
  {
    title: "Expansion Interface and floppy disk",
    summary:
      "The Expansion Interface adds 32K of RAM, a 40 Hz timer interrupt acknowledged by reading 37E0, a printer port at 37E8, a relay for a second cassette deck, and an FD1771 single-density floppy controller at 37EC–37EF. Its motor one-shot runs for 2.97 s and clears the drive selects when it expires, so a DOS that pauses has to select the drive again. Double density takes a doubler board, which adds a second controller beside the first.",
    sources: [referenceDoc("docs/schematics-model-1-ei-rev-d.md"), referenceDoc("docs/floppy.md")],
  },
  {
    title: "RS-232",
    summary:
      "The RS-232-C card answers on ports E8–EB: modem status and control, a write-only baud rate port with separate receive and transmit rates, UART status and format, and data. Its interrupt cannot be told apart from the others, so Model I serial software polls.",
    sources: [referenceDoc("docs/rs232.md"), referenceDoc("docs/schematics-model-1-rs232.md")],
    credit: "Read from Roger Murley / BYTESHiFT's Rev 2.1 rebuild of the 26-1145 card, which programs identically.",
  },
];

/** The attribution the reference's MIT licence asks for. */
export const REFERENCE_ATTRIBUTION = {
  text: "The facts on this page are summarised from the TRS-80 Model I hardware reference, Copyright (c) 2026 RetroStack (Marcel Erz), published under the MIT licence.",
  links: [REFERENCE_REPOSITORY, REFERENCE_LICENCE],
} as const;

export const TRADEMARK_NOTICE =
  "TRS-80, Radio Shack and Tandy are trademarks of their respective owners. RetroStack is independent of them, with no affiliation or endorsement.";
