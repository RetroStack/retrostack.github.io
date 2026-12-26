/**
 * What the editor asks when one of its own actions would leave a set that has
 * unsaved changes.
 *
 * New Set, Open Set and Import Set leave the set behind. Export Set goes to a wizard
 * that reads the library, not the editor, so the file it makes holds the set
 * as last saved - which is worth saying, because the user is looking at
 * something else.
 */

/** The action that is about to leave the editor. */
export type LeaveReason = "new" | "open" | "import" | "export";

export interface LeaveQuestion {
  title: string;
  message: string;
  /** Save first, then go on. Absent for a set that cannot be saved. */
  saveLabel?: string;
  /** Go on without saving. */
  continueLabel: string;
}

const TITLE = "Unsaved Changes";

export function leaveQuestion(reason: LeaveReason, isBuiltIn: boolean): LeaveQuestion {
  if (reason === "export") {
    return isBuiltIn
      ? {
          title: TITLE,
          message:
            "The export is made from the built-in set as it ships, so your changes are not in it. Use Save Set As to keep them in a copy you can export.",
          continueLabel: "Export Built-In Set",
        }
      : {
          title: TITLE,
          message: "The export is made from the saved set, so your unsaved changes are not in it. Save them first?",
          saveLabel: "Save and Export",
          continueLabel: "Export Last Saved",
        };
  }
  return isBuiltIn
    ? {
        title: TITLE,
        message:
          "You have changed a built-in set, which cannot be saved. Use Save Set As to keep your changes in a copy. Leave without them?",
        continueLabel: "Leave",
      }
    : {
        title: TITLE,
        message: "You have unsaved changes. Save them before leaving this set?",
        saveLabel: "Save",
        continueLabel: "Don't Save",
      };
}
