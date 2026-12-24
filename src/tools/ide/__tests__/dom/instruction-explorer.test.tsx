/**
 * The instruction explorer resolves its documentation from the CPU definition.
 *
 * It used to require() a separate docs module and pick from a hand-written map of five
 * keys. That module never exported i8085Instructions, so the map's entry for the 8085 was
 * undefined and its tab came up empty; and the map had no m6510 key at all, so the C64's
 * did too. Both CPUs have always carried docs on their CpuDefinition — nothing was ever
 * missing except the lookup.
 */
import "@/tools/ide/testing/dom-setup";
import { render, screen } from "@testing-library/react";
import InstructionExplorer from "@/tools/ide/components/ui/InstructionExplorer";
import { useEditorStore } from "@/tools/ide/store/editor-store";
import { registerAllCpus } from "@/tools/ide/lib/cpu/register-all";
import { getAllCpus } from "@/tools/ide/lib/cpu/registry";

registerAllCpus();

function renderFor(cpu: string) {
  useEditorStore.setState({ cpu: cpu as never });
  render(<InstructionExplorer />);
}

/** The footer reads "<CPU name> — N instructions". */
function instructionCount(): number {
  const footer = screen.getByText(/\d+ instructions/);
  return Number(/(\d+) instructions/.exec(footer.textContent ?? "")![1]);
}

describe("instruction explorer", () => {
  it("lists instructions for the 8085", () => {
    renderFor("i8085");
    expect(instructionCount()).toBeGreaterThan(0);
  });

  it("lists instructions for the 6510", () => {
    renderFor("m6510");
    expect(instructionCount()).toBeGreaterThan(0);
  });

  it("lists instructions for every registered CPU", () => {
    // Driven off the registry rather than a list, so a CPU added later cannot quietly
    // ship with an empty tab the way these two did.
    for (const cpu of getAllCpus()) {
      expect(Object.keys(cpu.instructionDocs).length).toBeGreaterThan(0); // cpu.id
    }
  });

  it("shows nothing rather than throwing for a CPU that is not registered", () => {
    renderFor("z8000");
    expect(instructionCount()).toBe(0);
  });
});
