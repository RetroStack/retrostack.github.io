/**
 * Typing on the machine without a key being pressed on a real keyboard: an
 * agent's text, and what an on-screen keyboard sends. Each character is the
 * machine's key pressed, held long enough for the machine to scan its
 * keyboard, and let go.
 */
import { createTypist, typeCharacter, TYPING_HOLD_MS } from "@/tools/ide/lib/type-keys";
import { createKeyboardHandler } from "@/tools/ide/lib/keyboard-handler";

/** The TRS-80's keyboard: a matrix, where a key is held and let go. */
const trs80 = () => createKeyboardHandler({ type: "keyboard-matrix", componentId: "keyboard" });
/** The Apple I's: a character is sent when its key goes down, and nothing when it comes up. */
const apple1 = () => createKeyboardHandler({ type: "pia", componentId: "pia" });

function machine() {
  const sent: string[] = [];
  return { sent, worker: { send: (msg: { type: string; key: string }) => sent.push(`${msg.type === "keyDown" ? "down" : "up"} ${msg.key}`) } };
}

describe("typing a character", () => {
  it("presses its key, holds it, lets it go, and waits again before the next", async () => {
    const { sent, worker } = machine();
    const steps: string[] = [];
    const hold = () => {
      steps.push(`hold after [${sent.join(", ")}]`);
      return Promise.resolve();
    };

    await expect(typeCharacter(trs80(), worker, "a", hold)).resolves.toBe(true);

    expect(sent).toEqual(["down a", "up a"]);
    expect(steps).toEqual(["hold after [down a]", "hold after [down a, up a]"]);
  });

  it("types what is not a key by the key that makes it: a line's end is Enter, a rubbed-out character Backspace", async () => {
    const { sent, worker } = machine();

    await typeCharacter(trs80(), worker, "\n", () => Promise.resolve());
    await typeCharacter(trs80(), worker, "\b", () => Promise.resolve());

    expect(sent).toEqual(["down Enter", "up Enter", "down Backspace", "up Backspace"]);
  });

  it("holds Shift with the key for a character that needs it", async () => {
    const { sent, worker } = machine();

    await typeCharacter(trs80(), worker, "!", () => Promise.resolve());

    expect(sent).toEqual(["down Shift", "down 1", "up 1", "up Shift"]);
  });

  it("says when the keyboard has no key for the character, and presses nothing", async () => {
    const { sent, worker } = machine();

    await expect(typeCharacter(trs80(), worker, "é", () => Promise.resolve())).resolves.toBe(false);

    expect(sent).toEqual([]);
  });
});

describe("typing text as it arrives", () => {
  beforeEach(() => jest.useFakeTimers());
  afterEach(() => jest.useRealTimers());

  /** Let the time pass that typing so many characters takes. */
  const typed = (characters: number) => jest.advanceTimersByTimeAsync(characters * 2 * TYPING_HOLD_MS);

  it("types it a character at a time, in order, each held before the next is pressed", async () => {
    const { sent, worker } = machine();
    const typist = createTypist(trs80(), worker);

    typist.type("hi");
    await jest.advanceTimersByTimeAsync(0);
    // The first key is down and nothing else has happened: an on-screen keyboard sends faster than a machine scans.
    expect(sent).toEqual(["down h"]);

    await jest.advanceTimersByTimeAsync(TYPING_HOLD_MS);
    expect(sent).toEqual(["down h", "up h"]);

    await typed(2);
    expect(sent).toEqual(["down h", "up h", "down i", "up i"]);
  });

  it("goes on in order with what arrives while it is still typing", async () => {
    const { sent, worker } = machine();
    const typist = createTypist(trs80(), worker);

    typist.type("r");
    typist.type("un\n");
    await typed(4);

    expect(sent.filter((line) => line.startsWith("down"))).toEqual(["down r", "down u", "down n", "down Enter"]);
  });

  it("passes over a character the keyboard has no key for", async () => {
    const { sent, worker } = machine();
    const typist = createTypist(trs80(), worker);

    typist.type("aéb");
    await typed(3);

    expect(sent).toEqual(["down a", "up a", "down b", "up b"]);
  });

  it("types on a keyboard that sends a character when its key goes down, and nothing when it comes up", async () => {
    const { sent, worker } = machine();
    const typist = createTypist(apple1(), worker);

    typist.type("A\n");
    await typed(2);

    expect(sent).toEqual(["down A", "down Enter"]);
  });

  it("types nothing more once it is stopped, and lets go of the key it was holding", async () => {
    const { sent, worker } = machine();
    const typist = createTypist(trs80(), worker);

    typist.type("abc");
    await jest.advanceTimersByTimeAsync(0);
    typist.stop();
    await typed(3);

    expect(sent).toEqual(["down a", "up a"]);
  });
});
