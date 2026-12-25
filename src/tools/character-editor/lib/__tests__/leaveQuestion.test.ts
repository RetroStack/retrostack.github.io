/**
 * What the editor asks when one of its own actions - New Set, Import Set,
 * Export Set - would leave a set with unsaved changes.
 */
import { leaveQuestion } from "../leaveQuestion";

describe("leaveQuestion", () => {
  it("offers to save before New or Import leaves the set", () => {
    for (const reason of ["new", "import"] as const) {
      const question = leaveQuestion(reason, false);
      expect(question.title).toBe("Unsaved Changes");
      expect(question.saveLabel).toBe("Save");
      expect(question.continueLabel).toBe("Don't Save");
    }
  });

  it("says the export is made from the saved set, and offers to save first", () => {
    // The export wizard reads the library, not the editor. Without this the
    // file quietly lacked whatever had been drawn since the last save.
    const question = leaveQuestion("export", false);
    expect(question.message).toMatch(/export.*saved set/i);
    expect(question.saveLabel).toBe("Save and Export");
    expect(question.continueLabel).toBe("Export Last Saved");
  });

  it("offers no save for a built-in set, and points to Save Set As, as the toolbar names it", () => {
    for (const reason of ["new", "import", "export"] as const) {
      const question = leaveQuestion(reason, true);
      expect(question.saveLabel).toBeUndefined();
      expect(question.message).toMatch(/Save Set As/);
    }
    expect(leaveQuestion("export", true).continueLabel).toBe("Export Built-In Set");
    expect(leaveQuestion("new", true).continueLabel).toBe("Leave");
  });
});
