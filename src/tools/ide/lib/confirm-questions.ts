/**
 * What the IDE asks before it deletes something for good, writes over
 * something, or throws an arrangement away.
 *
 * One wording for the dialog a click opens and the one an agent's call opens:
 * the agent specs and the components both read these.
 *
 * @module tools/ide/lib/confirm-questions
 */

import { quoteName } from "@/core/agent/lib/confirmText";

export interface ConfirmQuestion {
  title: string;
  message: string;
  confirmLabel: string;
}

const deleting = (what: string, message: string): ConfirmQuestion => ({ title: `Delete ${what}?`, message, confirmLabel: "Delete" });
const replacing = (what: string, message: string): ConfirmQuestion => ({ title: `Replace ${what}?`, message, confirmLabel: "Replace" });

export const deleteSavedSourceQuestion = (name: string) => deleting(quoteName(name), "The saved program is deleted for good.");

export const deleteProjectQuestion = (project: string) =>
  deleting(quoteName(project), "The project and all its files are deleted for good.");

export const deleteProjectFileQuestion = (file: string, project: string) =>
  deleting(quoteName(file), `The file is deleted from ${quoteName(project)} for good.`);

export const deleteLayoutQuestion = (name: string) =>
  deleting(`the layout ${quoteName(name)}`, "The saved layout is deleted for good.");

export const replaceSavedSourceQuestion = (name: string) =>
  replacing(quoteName(name), "A program saved under this name is written over.");

export const replaceLayoutQuestion = (name: string) =>
  replacing(`the layout ${quoteName(name)}`, "The layout saved under this name is written over.");

export const deleteStateQuestion = (slot: string) =>
  deleting(`the state ${quoteName(slot)}`, "The saved machine state is deleted for good.");

export const replaceStateQuestion = (slot: string) =>
  replacing(`the state ${quoteName(slot)}`, "The machine state saved in this slot is written over.");

/** Only the menus ask this: an agent's reset is a view change it can make again. */
export const RESET_LAYOUT_QUESTION: ConfirmQuestion = {
  title: "Reset the Layout?",
  message: "The panels go back to where they started. Layouts you have saved are kept.",
  confirmLabel: "Reset",
};
