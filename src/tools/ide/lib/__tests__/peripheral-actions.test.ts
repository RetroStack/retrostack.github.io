/**
 * What is done to a peripheral by hand: the things its panel's buttons do,
 * and the agent's tools with them.
 *
 * The Screen Printer could be plugged in and did nothing: it had a capture
 * and nothing that asked for one.
 */
import { printScreen } from "@/tools/ide/lib/peripheral-actions";
import { useActionsStore } from "@/tools/ide/store/actions-store";
import type { WorkerEvent } from "@/tools/ide/lib/core/emulator/worker/protocol";

/** A machine that answers every request with this. */
function machineAnswering(answer: WorkerEvent) {
  const asked: unknown[] = [];
  useActionsStore.setState({
    request: (command) => {
      asked.push(command);
      return Promise.resolve(answer);
    },
  });
  return asked;
}

afterEach(() => useActionsStore.setState({ request: null }));

describe("printing the screen", () => {
  it("asks the machine's Screen Printer for the screen, and answers with what was printed", async () => {
    const asked = machineAnswering({ type: "screenCaptured", text: "READY\n>" });

    await expect(printScreen()).resolves.toBe("READY\n>");

    expect(asked).toEqual([{ type: "screenCapture" }]);
  });

  it("fails with the machine's reason where the Screen Printer is not plugged in", async () => {
    machineAnswering({ type: "error", message: "The Screen Printer is not plugged in." });

    await expect(printScreen()).rejects.toThrow("The Screen Printer is not plugged in.");
  });

  it("fails where no machine is running", async () => {
    await expect(printScreen()).rejects.toThrow("No machine is running.");
  });
});
