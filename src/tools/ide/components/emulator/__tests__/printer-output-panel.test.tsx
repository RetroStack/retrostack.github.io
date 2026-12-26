/**
 * The Printer Output panel, and the Screen Printer's one button.
 *
 * The Screen Printer is a peripheral with no port a program can reach: it
 * prints what the screen shows when it is asked to, and nothing asked.
 */
import "@/tools/ide/testing/dom-setup";
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import PrinterOutputPanel from "@/tools/ide/components/emulator/PrinterOutputPanel";
import { saveEnabledPeripherals } from "@/tools/ide/lib/peripherals";
import { registerAllPeripherals } from "@/tools/ide/lib/core/emulator/components/peripherals/register";
import { useActionsStore } from "@/tools/ide/store/actions-store";
import { useEditorStore } from "@/tools/ide/store/editor-store";
import { useMachineOptionsStore } from "@/tools/ide/store/machine-options-store";
import { useToastStore } from "@/tools/ide/store/toast-store";

registerAllPeripherals();

const MACHINE = "trs80-model1";
const printScreenButton = () => screen.queryByRole("button", { name: "Print Screen" });

beforeEach(() => {
  useEditorStore.setState({ machineId: MACHINE });
});

describe("Print Screen", () => {
  it("is offered while the machine has the Screen Printer plugged in, and not otherwise", () => {
    render(<PrinterOutputPanel />);
    expect(printScreenButton()).toBeNull();

    act(() => {
      useActionsStore.setState({ send: () => {} });
      useMachineOptionsStore.getState().setPeripheral(MACHINE, "screen-printer", true);
    });
    expect(printScreenButton()).toBeInTheDocument();

    act(() => void useMachineOptionsStore.getState().setPeripheral(MACHINE, "screen-printer", false));
    expect(printScreenButton()).toBeNull();
  });

  it("is not offered for another machine's Screen Printer", () => {
    saveEnabledPeripherals("trs80-model1-ei", new Set(["screen-printer"]));

    render(<PrinterOutputPanel />);

    expect(printScreenButton()).toBeNull();
  });

  it("asks the machine to print the screen", () => {
    saveEnabledPeripherals(MACHINE, new Set(["screen-printer"]));
    const asked: unknown[] = [];
    useActionsStore.setState({ request: (command) => (asked.push(command), Promise.resolve({ type: "screenCaptured", text: "READY" })) });
    render(<PrinterOutputPanel />);

    fireEvent.click(printScreenButton()!);

    expect(asked).toEqual([{ type: "screenCapture" }]);
  });

  it("says why when the screen could not be printed", async () => {
    saveEnabledPeripherals(MACHINE, new Set(["screen-printer"]));
    useActionsStore.setState({ request: () => Promise.resolve({ type: "error", message: "The Screen Printer is not plugged in." }) });
    render(<PrinterOutputPanel />);

    fireEvent.click(printScreenButton()!);

    await waitFor(() =>
      expect(useToastStore.getState().toasts.map((toast) => `${toast.type}: ${toast.message}`)).toEqual([
        "error: The screen was not printed: The Screen Printer is not plugged in.",
      ]),
    );
  });
});
