/**
 * What an agent is told of a BASIC build that went through with a warning.
 *
 * A BASIC build had errors or it had none, so every entry was counted as
 * one. A character that is none of the machine's, inside a string, is now a
 * warning and the program is still stored: `ok` with an error count of 1
 * read as a contradiction, as it once did for assembly.
 */
import { compileBasic } from "@/tools/ide/lib/core/basic/basic-compiler";
import { useEditorStore } from "@/tools/ide/store/editor-store";
import { buildSummary } from "@/tools/ide/views/useIdeProgramAgentTools";

const summaryOf = (source: string) => {
  useEditorStore.setState({ editorMode: "basic", basicSource: source });
  useEditorStore.getState().setBasicCompileResult(compileBasic(source, "trs80-l2"));
  return buildSummary();
};

describe("the summary of a BASIC build", () => {
  it("counts a warning as a warning, and the build as a build", () => {
    expect(summaryOf('10 PRINT "café"')).toMatchObject({
      mode: "basic",
      ok: true,
      errorCount: 0,
      warningCount: 1,
      errors: [{ line: 1, severity: "warning", message: '"é" is not a character TRS-80 Level II BASIC has. It is stored as E9H.' }],
    });
  });

  it("counts an error as an error, and stores nothing", () => {
    // Two: the opening curly quote and the closing one are two characters.
    expect(summaryOf("10 PRINT “HI”")).toMatchObject({ ok: false, bytes: 0, errorCount: 2, warningCount: 0 });
  });

  it("counts neither for a program with nothing wrong in it", () => {
    expect(summaryOf('10 PRINT "HI"')).toMatchObject({ ok: true, errorCount: 0, warningCount: 0, errors: [] });
  });
});
