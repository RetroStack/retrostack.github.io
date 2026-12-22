/** @jest-environment jsdom */

/**
 * The image section of a shape's properties: choosing the picture.
 *
 * The file input asks for images, which the picker only suggests: a file
 * dragged onto it, or picked after switching the picker to "all files", is
 * read like any other. A text file became the frame's picture, drew as a
 * broken image, and was dropped without a word the next time the sheet was
 * read back (an undo, or Open).
 */
import { createRef, useImperativeHandle, type Ref } from "react";
import { act, fireEvent, render, waitFor } from "@testing-library/react";
import { LogicRuntime } from "@/tools/logic/lib/LogicRuntime";
import { SchematicProvider, useSchematicDocument, useSchematicFile } from "@/tools/logic/lib/SchematicContext";
import { DecorationProperties } from "@/tools/logic/components/property-panel/DecorationProperties";
import type { Decoration, DecorationId, EditorNotice, ImageDecoration, SchematicData } from "@/tools/logic/lib/types";

const FRAME: Omit<ImageDecoration, "id"> = { type: "image", style: { strokeColor: "#fff", strokeWidth: 1, opacity: 1 }, position: { x: 10, y: 10 }, width: 100, height: 80, imageData: "" };

interface Sheet {
  addFrame: () => DecorationId;
  frame: () => ImageDecoration;
  notice: () => EditorNotice | null;
}

function Harness({ ref }: { ref: Ref<Sheet> }) {
  const { decorations, addDecoration } = useSchematicDocument();
  const { notice } = useSchematicFile();
  useImperativeHandle(
    ref,
    () => ({
      addFrame: () => addDecoration(FRAME as Omit<Decoration, "id">),
      frame: () => [...decorations.values()][0] as ImageDecoration,
      notice: () => notice,
    }),
    [decorations, addDecoration, notice],
  );
  return null;
}

function Panel({ sheet }: { sheet: Ref<Sheet> }) {
  const { decorations } = useSchematicDocument();
  const [id] = [...decorations.keys()];
  return (
    <>
      <Harness ref={sheet} />
      {id && <DecorationProperties decorationId={id} />}
    </>
  );
}

function mount() {
  const data: SchematicData = { version: 1, runtime: new LogicRuntime().serialize(), positions: new Map() };
  const sheet = createRef<Sheet>();
  const view = render(
    <SchematicProvider schematicData={data} options={{ initialMode: "edit" }}>
      <Panel sheet={sheet} />
    </SchematicProvider>,
  );
  act(() => {
    sheet.current!.addFrame();
  });
  const input = view.container.querySelector('input[type="file"]') as HTMLInputElement;
  return { ...view, sheet: sheet.current!, current: () => sheet.current!, input };
}

describe("choosing a picture for an image frame", () => {
  it("takes an image, and names the file", async () => {
    const { current, input } = mount();

    fireEvent.change(input, { target: { files: [new File([new Uint8Array([137, 80, 78, 71])], "board.png", { type: "image/png" })] } });

    await waitFor(() => expect(current().frame().imageData).toMatch(/^data:image\/png;base64,/));
    expect(current().frame().filename).toBe("board.png");
    expect(current().notice()).toBeNull();
  });

  it("refuses a file that is no image, says so, and leaves the frame as it was", async () => {
    const { current, input } = mount();

    fireEvent.change(input, { target: { files: [new File(["just words"], "notes.txt", { type: "text/plain" })] } });

    await waitFor(() => expect(current().notice()).toEqual({ kind: "error", title: "notes.txt is not an image", detail: "Choose a picture: a PNG, JPEG, GIF, WebP or SVG file." }));
    // Give a reader that should never have started the time to finish.
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 30));
    });
    expect(current().frame()).toMatchObject({ imageData: "" });
    expect(current().frame().filename).toBeUndefined();
  });

  it("refuses a file whose kind the browser could not tell", async () => {
    const { current, input } = mount();

    fireEvent.change(input, { target: { files: [new File(["??"], "mystery", { type: "" })] } });

    await waitFor(() => expect(current().notice()).toMatchObject({ title: "mystery is not an image" }));
    expect(current().frame().imageData).toBe("");
  });
});
