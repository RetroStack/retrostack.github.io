/**
 * What the IDE asks before it deletes something for good.
 *
 * One wording for the dialog a click opens and the one an agent's call opens:
 * the agent specs and the components both read these.
 *
 * @module tools/ide/lib/delete-questions
 */

import { quoteName } from "@/core/agent/lib/confirmText";

export interface DeleteQuestion {
  title: string;
  message: string;
  confirmLabel: string;
}

const question = (name: string, message: string): DeleteQuestion => ({
  title: `Delete ${quoteName(name)}?`,
  message,
  confirmLabel: "Delete",
});

export const deleteSavedSourceQuestion = (name: string): DeleteQuestion =>
  question(name, "The saved program is deleted for good.");

export const deleteProjectQuestion = (project: string): DeleteQuestion =>
  question(project, "The project and all its files are deleted for good.");

export const deleteProjectFileQuestion = (file: string, project: string): DeleteQuestion =>
  question(file, `The file is deleted from ${quoteName(project)} for good.`);
