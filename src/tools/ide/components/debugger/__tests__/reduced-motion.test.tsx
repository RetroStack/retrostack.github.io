/**
 * The disassembly's scroll, for someone who asked for less motion.
 *
 * It follows the program counter, so it moves at every step of the program.
 * The stylesheet's reduced-motion rules cannot reach a scroll that a script
 * starts, and the row glided into view whatever the setting was.
 */
let reducedMotion = false;
jest.mock("@/core/hooks/useMediaQuery", () => ({
  ...jest.requireActual("@/core/hooks/useMediaQuery"),
  usePrefersReducedMotion: () => reducedMotion,
}));

import "@/tools/ide/testing/dom-setup";
import { render } from "@testing-library/react";
import DisassemblyPanel from "@/tools/ide/components/debugger/DisassemblyPanel";
import { useDebuggerStore, type DisassemblyLine } from "@/tools/ide/store/debugger-store";

const scrolled = jest.fn();
const real = Element.prototype.scrollIntoView;

beforeEach(() => {
  reducedMotion = false;
  scrolled.mockClear();
  Element.prototype.scrollIntoView = scrolled;
});
afterEach(() => {
  Element.prototype.scrollIntoView = real;
});

const line = (address: number, isCurrentPC = false): DisassemblyLine => ({ address, bytes: [0x00], mnemonic: "NOP", operands: "", isCurrentPC }) as DisassemblyLine;
function mount() {
  useDebuggerStore.setState({ trackPC: true });
  useDebuggerStore.getState().setDisassembly([line(0x0100), line(0x0101, true)]);
  return render(<DisassemblyPanel />);
}

it("glides the current instruction into view", () => {
  mount();

  expect(scrolled).toHaveBeenCalledWith(expect.objectContaining({ behavior: "smooth" }));
});

it("brings it into view at once for someone who asked for less motion", () => {
  reducedMotion = true;
  mount();

  expect(scrolled).toHaveBeenCalledWith(expect.objectContaining({ behavior: "auto" }));
  expect(scrolled).not.toHaveBeenCalledWith(expect.objectContaining({ behavior: "smooth" }));
});
