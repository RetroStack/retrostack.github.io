/** @jest-environment jsdom */

/**
 * A text on the sheet, being edited in place.
 *
 * While the field was open, a mouse-down and a click inside it were let
 * through to the canvas untouched. The canvas took the click for one on the
 * empty sheet and dropped the selection, which closed the text's properties;
 * and it took the mouse-down for the start of a rubber band, so selecting
 * some of the text with the mouse drew a selection rectangle on the sheet.
 */
import { createRef, useImperativeHandle, type Ref } from "react";
import { act, fireEvent, render } from "@testing-library/react";
import { SchematicCanvas } from "@/tools/logic/components/SchematicCanvas";
import { LogicRuntime } from "@/tools/logic/lib/LogicRuntime";
import { SchematicProvider, useSchematicDocument, useSchematicInteraction, useSchematicSelection } from "@/tools/logic/lib/SchematicContext";
import type { DecorationId, SchematicData, SelectionTarget, TextDecoration } from "@/tools/logic/lib/types";

beforeAll(() => {
  Object.defineProperty(SVGElement.prototype, "getBBox", { configurable: true, value: () => ({ x: 0, y: 0, width: 40, height: 12 }) });
  class ResizeObserverStub {
    observe(): void {}
    unobserve(): void {}
    disconnect(): void {}
  }
  globalThis.ResizeObserver ??= ResizeObserverStub as unknown as typeof ResizeObserver;
});

const LABEL: Omit<TextDecoration, "id"> = { type: "text", style: { strokeColor: "#fff", strokeWidth: 1, opacity: 1 }, position: { x: 200, y: 200 }, text: "Reset line", fontSize: 14, fontFamily: "monospace" };

interface Sheet {
  selection: SelectionTarget;
  addLabel: () => DecorationId;
  select: (target: SelectionTarget) => void;
  isRubberBanding: () => boolean;
}

function Handle({ ref }: { ref: Ref<Sheet> }) {
  const { addDecoration } = useSchematicDocument();
  const { selection, setSelection } = useSchematicSelection();
  const { rectangleSelectState } = useSchematicInteraction();
  useImperativeHandle(ref, () => ({ selection, addLabel: () => addDecoration(LABEL), select: setSelection, isRubberBanding: () => rectangleSelectState.isSelecting }), [selection, setSelection, addDecoration, rectangleSelectState]);
  return null;
}

/** A sheet with one text, selected, and its field open. */
function editing() {
  const data: SchematicData = { version: 1, runtime: new LogicRuntime().serialize(), positions: new Map() };
  const sheet = createRef<Sheet>();
  const { container } = render(
    <SchematicProvider schematicData={data} options={{ initialMode: "edit" }}>
      <Handle ref={sheet} />
      <SchematicCanvas width={600} height={400} />
    </SchematicProvider>,
  );
  let id!: DecorationId;
  act(() => {
    id = sheet.current!.addLabel();
  });
  act(() => sheet.current!.select({ type: "decoration", decorationId: id }));
  fireEvent.doubleClick(container.querySelector("g.decorations-layer text")!);
  const field = container.querySelector("g.decorations-layer input") as HTMLInputElement;
  return { sheet, id, field };
}

describe("a text being edited in place", () => {
  it("opens a field on a double-click", () => {
    const { field } = editing();

    expect(field.value).toBe("Reset line");
  });

  it("stays selected when its field is clicked, to put the caret somewhere", () => {
    const { sheet, id, field } = editing();

    fireEvent.mouseDown(field, { clientX: 210, clientY: 195 });
    fireEvent.mouseUp(field, { clientX: 210, clientY: 195 });
    fireEvent.click(field, { clientX: 210, clientY: 195 });

    expect(sheet.current!.selection).toEqual({ type: "decoration", decorationId: id });
  });

  it("starts no rubber band when some of its text is selected with the mouse", () => {
    const { sheet, id, field } = editing();

    fireEvent.mouseDown(field, { clientX: 205, clientY: 195, button: 0, buttons: 1 });
    fireEvent.mouseMove(field, { clientX: 260, clientY: 198, buttons: 1 });

    expect(sheet.current!.isRubberBanding()).toBe(false);
    fireEvent.mouseUp(field, { clientX: 260, clientY: 198 });
    expect(sheet.current!.selection).toEqual({ type: "decoration", decorationId: id });
  });
});
