/** @jest-environment jsdom */

/**
 * The schematic context is split into slices so that a component which reads
 * one slice re-renders only when that slice changes. Before the split every
 * consumer got the whole 125-member object and re-rendered on any change.
 */

import { act, render } from "@testing-library/react";
import { useEffect } from "react";
import {
  SchematicProvider,
  useSchematicDocument,
  useSchematicMode,
  useSchematicSelection,
} from "@/tools/logic/lib/SchematicContext";
import { LogicRuntime } from "@/tools/logic/lib/LogicRuntime";
import type { SchematicData } from "@/tools/logic/lib/types";

function schematic(): SchematicData {
  const runtime = new LogicRuntime();
  runtime.addDevice("AND");
  return { version: 1, runtime: runtime.serialize(), positions: new Map() };
}

type Handles = {
  mode: ReturnType<typeof useSchematicMode>;
  selection: ReturnType<typeof useSchematicSelection>;
  document: ReturnType<typeof useSchematicDocument>;
};

const renders = { mode: 0, selection: 0, document: 0 };

// Each probe reports its slice and counts commits from an effect, so the
// render itself stays pure.
function ModeProbe({ onSlice }: { onSlice: (slice: Handles["mode"]) => void }) {
  const slice = useSchematicMode();
  useEffect(() => {
    onSlice(slice);
    renders.mode += 1;
  });
  return <span data-testid="mode">{slice.mode}</span>;
}

function SelectionProbe({ onSlice }: { onSlice: (slice: Handles["selection"]) => void }) {
  const slice = useSchematicSelection();
  useEffect(() => {
    onSlice(slice);
    renders.selection += 1;
  });
  return <span data-testid="selection">{slice.selection?.type ?? "none"}</span>;
}

function DocumentProbe({ onSlice }: { onSlice: (slice: Handles["document"]) => void }) {
  const slice = useSchematicDocument();
  useEffect(() => {
    onSlice(slice);
    renders.document += 1;
  });
  return <span>{slice.positions.size}</span>;
}

type ProbeCallbacks = {
  onMode: (slice: Handles["mode"]) => void;
  onSelection: (slice: Handles["selection"]) => void;
  onDocument: (slice: Handles["document"]) => void;
};

function Probes({ onMode, onSelection, onDocument }: ProbeCallbacks) {
  return (
    <>
      <ModeProbe onSlice={onMode} />
      <SelectionProbe onSlice={onSelection} />
      <DocumentProbe onSlice={onDocument} />
    </>
  );
}

/** Callbacks that store each probe's latest slice on `handles`; built outside any component. */
function capture(handles: Partial<Handles>): ProbeCallbacks {
  return {
    onMode: (slice) => {
      handles.mode = slice;
    },
    onSelection: (slice) => {
      handles.selection = slice;
    },
    onDocument: (slice) => {
      handles.document = slice;
    },
  };
}

describe("SchematicProvider slices", () => {
  beforeEach(() => {
    renders.mode = 0;
    renders.selection = 0;
    renders.document = 0;
  });

  it("re-renders only the selection subscribers on a selection change", () => {
    const handles: Partial<Handles> = {};
    const { getByTestId } = render(
      <SchematicProvider schematicData={schematic()}>
        <Probes {...capture(handles)} />
      </SchematicProvider>
    );
    const before = { ...renders };

    act(() => handles.selection!.setSelection({ type: "device", deviceId: "D0" as never }));

    expect(getByTestId("selection").textContent).toBe("device");
    expect(renders.selection).toBeGreaterThan(before.selection);
    expect(renders.mode).toBe(before.mode);
    expect(renders.document).toBe(before.document);
  });

  it("re-renders only the mode subscribers on a mode change", () => {
    const handles: Partial<Handles> = {};
    const { getByTestId } = render(
      <SchematicProvider schematicData={schematic()}>
        <Probes {...capture(handles)} />
      </SchematicProvider>
    );
    const before = { ...renders };

    act(() => handles.mode!.setMode("run"));

    expect(getByTestId("mode").textContent).toBe("run");
    expect(renders.mode).toBeGreaterThan(before.mode);
    expect(renders.selection).toBe(before.selection);
    expect(renders.document).toBe(before.document);
  });

  it("throws outside a provider", () => {
    const spy = jest.spyOn(console, "error").mockImplementation(() => {});
    expect(() => render(<ModeProbe onSlice={() => {}} />)).toThrow("useSchematicMode must be used within a SchematicProvider");
    spy.mockRestore();
  });
});
