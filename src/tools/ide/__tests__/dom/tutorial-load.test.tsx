/**
 * Load into Editor, on a tutorial's step.
 *
 * A tutorial is assembly, and the button wrote it into the assembly buffer
 * whatever the editor was showing. On a TRS-80 in BASIC mode the click
 * changed nothing to be seen: the BASIC program stayed in front. Back in
 * assembly later, the tutorial was there under the tab title of the file
 * that had been open before it.
 */
import "@/tools/ide/testing/dom-setup";
import { fireEvent, render, screen } from "@testing-library/react";
import TutorialPanel from "@/tools/ide/components/ui/TutorialPanel";
import { openTutorialStep } from "@/tools/ide/lib/programs";
import { TUTORIALS } from "@/tools/ide/lib/tutorials";
import { useEditorStore } from "@/tools/ide/store/editor-store";

const editor = () => useEditorStore.getState();
const tutorial = TUTORIALS[0]!;
const stepWithCode = tutorial.steps.findIndex((step) => step.code !== undefined);
const CODE = tutorial.steps[stepWithCode]!.code!;

/** The editor on the TRS-80, a saved file open in assembly, in the mode given. */
function setup(mode: "assembly" | "basic") {
  editor().hydrate();
  useEditorStore.setState({
    machineId: "trs80-model1",
    basicDialect: "trs80-level2",
    editorMode: mode,
    source: "; MY FILE",
    fileName: "kept",
    basicSource: "10 REM THE BASIC PROGRAM",
    dirty: false,
    basicDirty: false,
  });
}

describe("openTutorialStep", () => {
  it("shows the assembly buffer the step went into, when the editor was in BASIC", () => {
    setup("basic");

    openTutorialStep(CODE);

    expect(editor()).toMatchObject({ editorMode: "assembly", source: CODE, fileName: null, basicSource: "10 REM THE BASIC PROGRAM" });
  });

  it("drops the name of the file that was there in assembly mode too", () => {
    setup("assembly");

    openTutorialStep(CODE);

    expect(editor()).toMatchObject({ editorMode: "assembly", source: CODE, fileName: null });
  });
});

describe("the Tutorials panel", () => {
  it("loads a step where it can be seen, from BASIC mode", () => {
    setup("basic");
    render(<TutorialPanel />);
    fireEvent.click(screen.getByText(tutorial.title));
    for (let i = 0; i < stepWithCode; i++) fireEvent.click(screen.getByRole("button", { name: /next/i }));

    fireEvent.click(screen.getByRole("button", { name: "Load into Editor" }));

    expect(editor()).toMatchObject({ editorMode: "assembly", source: CODE, fileName: null });
  });
});
