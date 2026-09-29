/**
 * The Model I's main-board revisions, and everything that separates them.
 *
 * The reference compares every net of every board and asserts that the nine
 * US differences below are the complete list, so the table can say so.
 */

import { CENTRAL_REPOSITORY, REV_A_BOARD, REV_E_BOARD, referenceDoc, type ExternalLink } from "@/systems/trs80-model-i/lib/links";

export interface Revision {
  name: string;
  summary: string;
  /** The hosted KiCad projects of this revision. */
  projectIds: readonly string[];
  /** The build RetroStack recommends, where this entry names more than one board. */
  preferred?: string;
  sources: readonly ExternalLink[];
}

export const REVISIONS: readonly Revision[] = [
  {
    name: "Rev A",
    summary:
      "The first board. Its video sync generator is wired differently from every later one, its two strapping blocks are 14-pin rather than 16, and it has no support for 8K dynamic RAM.",
    projectIds: ["trs80-model-i-a-e1"],
    sources: [referenceDoc("docs/revisions.md"), REV_A_BOARD],
  },
  {
    name: "Rev D and Rev E",
    summary:
      "One board electrically: comparing their netlists finds no difference at all. Rev D adds the cassette input clamps; Rev E only adds a solder mask on the top side.",
    projectIds: ["trs80-model-i-d-e1", "trs80-model-i-e-e1"],
    sources: [referenceDoc("docs/revisions.md"), REV_E_BOARD],
  },
  {
    name: "Rev G",
    summary:
      "The last US board, and the preferred build. The ROM select splits in two so one socket can take an 8K 2364, and a few provisions arrive, such as a reset line for both counters. Software cannot tell it from the others.",
    projectIds: ["trs80-model-i-g-e1"],
    sources: [referenceDoc("docs/revisions.md"), CENTRAL_REPOSITORY],
  },
  {
    name: "HE11E011520 and HE11E011550",
    summary:
      "The Japanese boards, electrically identical to each other. They keep all eight bits of video RAM, carry two character generators, Kana and ASCII, switched by bit 7 of port FF, can be jumpered for PAL, and use a keyboard pinout of their own.",
    projectIds: ["trs80-model-i-jap20-e1", "trs80-model-i-jap50-e1"],
    preferred: "HE11E011550",
    sources: [referenceDoc("docs/revisions.md"), referenceDoc("docs/schematics-japanese-model-1.md"), CENTRAL_REPOSITORY],
  },
];

/** What the four US revisions share, so it needs no qualifying. */
export const US_REVISIONS_SHARE =
  "Port FF bit for bit, the seven-bit video RAM, the keyboard connector, the clock, reset and interrupts, and the address map are the same on all four US boards.";

export interface RevisionDifference {
  what: string;
  revA: string;
  revDE: string;
  revG: string;
}

/** The nine differences between the US boards, in order of how visible they are to software. */
export const US_REVISION_DIFFERENCES: readonly RevisionDifference[] = [
  { what: "ROM select", revA: "One /ROM", revDE: "One /ROM", revG: "/ROMA and /ROMB" },
  { what: "Z3 strapping block", revA: "14-pin", revDE: "16-pin", revG: "16-pin, all used" },
  { what: "Z71 strapping block", revA: "14-pin", revDE: "16-pin", revG: "16-pin" },
  { what: "MUX buffer tri-states on /TEST", revA: "No", revDE: "Yes", revG: "Yes" },
  { what: "Card-edge J4 pin 39", revA: "+5V", revDE: "+5V", revG: "GND" },
  { what: "Cassette clamp CR9/CR10", revA: "Absent", revDE: "Present", revG: "Present" },
  { what: "Video sync generator", revA: "Its own wiring", revDE: "Common", revG: "Common" },
  { what: "Counter reset /CLK_EN", revA: "Tied to GND", revDE: "Tied to GND", revG: "A real net" },
  { what: "Z70B's clear", revA: "On the HI rail", revDE: "On the HI rail", revG: "Its own net" },
];

export const US_REVISION_DIFFERENCES_SOURCE = referenceDoc("docs/revisions.md");
