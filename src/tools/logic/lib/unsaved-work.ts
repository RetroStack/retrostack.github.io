/**
 * What the Logic Simulator asks before unsaved work is lost.
 *
 * The schematic is kept in no store: Save downloads it. Each question is
 * asked only while the sheet holds changes that are in no file, and is worded
 * once here for the dialogs on the page and the agent's confirmations.
 */

import type { AgentConfirmation } from "@/core/agent/lib/types";

/** Before a reload, a link or an agent's navigation leaves the page. */
export const LEAVE_UNSAVED_SCHEMATIC: AgentConfirmation = {
  title: "Leave Without Saving?",
  message: "This schematic has changes that are not saved to a file. Leaving the page discards them.",
  confirmLabel: "Leave",
};

/** Before New replaces the sheet. */
export const NEW_OVER_UNSAVED_SCHEMATIC: AgentConfirmation = {
  title: "Start a New Schematic?",
  message: "This schematic has changes that are not saved to a file. A new sheet replaces it. Download it first to keep them.",
  confirmLabel: "Start New",
};

/** Before Open replaces the sheet. */
export const OPEN_OVER_UNSAVED_SCHEMATIC: AgentConfirmation = {
  title: "Open Another Schematic?",
  message: "This schematic has changes that are not saved to a file. The file you open replaces it. Download it first to keep them.",
  confirmLabel: "Open",
};
