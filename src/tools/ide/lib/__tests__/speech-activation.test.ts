/**
 * A machine an agent starts speaks to no one.
 *
 * An agent's call is no click, and a browser plays a page no sound until
 * someone has clicked it. The Votrax's speech was started all the same, into
 * a context the browser held, and nothing told the agent or the user: the
 * program ran, and was silent. Whoever starts the machine is told, and the
 * user is asked for the click.
 */
import "@/tools/ide/testing/dom-setup";
import { speechHeldBack } from "@/tools/ide/lib/speech-activation";
import { saveEnabledPeripherals } from "@/tools/ide/lib/peripherals";
import { useToastStore } from "@/tools/ide/store/toast-store";

/** The Model I with its expansion interface: the machine a Votrax plugs into. */
const MACHINE = "trs80-model1-ei";
const REQUEST = "An AI agent wants to play the machine's speech. Click anywhere on the page to allow it.";

function withActivation(hasBeenActive: boolean | undefined) {
  Object.defineProperty(navigator, "userActivation", {
    value: hasBeenActive === undefined ? undefined : { hasBeenActive, isActive: false },
    configurable: true,
  });
}
const toasts = () => useToastStore.getState().toasts.map((toast) => [toast.type, toast.message]);

beforeEach(() => {
  localStorage.clear();
  useToastStore.setState({ toasts: [] });
});
afterEach(() => Reflect.deleteProperty(navigator, "userActivation"));

describe("a machine with a speech synthesiser, started on a page nobody has clicked", () => {
  beforeEach(() => {
    saveEnabledPeripherals(MACHINE, new Set(["votrax-sc01"]));
    withActivation(false);
  });

  it("is said to be waiting for a click, in the word the machine's other sound is", () => {
    expect(speechHeldBack(MACHINE)).toEqual({
      audio: "needs-user-gesture",
      note: "The browser plays the machine's speech only after the user has clicked the page. The machine runs meanwhile, and what it says is not heard: ask them to click anywhere on the page.",
    });
  });

  it("asks the user for the click", () => {
    speechHeldBack(MACHINE);

    expect(toasts()).toEqual([["info", REQUEST]]);
  });

  it("asks once, however often the machine is started", () => {
    speechHeldBack(MACHINE);
    speechHeldBack(MACHINE);
    speechHeldBack(MACHINE);

    expect(toasts()).toEqual([["info", REQUEST]]);
  });
});

describe("nothing is said", () => {
  it("once the user has clicked the page: the speech plays", () => {
    saveEnabledPeripherals(MACHINE, new Set(["votrax-sc01"]));
    withActivation(true);

    expect(speechHeldBack(MACHINE)).toBeNull();
    expect(toasts()).toEqual([]);
  });

  it("in a browser that keeps no record of it, which is given the benefit of the doubt", () => {
    saveEnabledPeripherals(MACHINE, new Set(["votrax-sc01"]));
    withActivation(undefined);

    expect(speechHeldBack(MACHINE)).toBeNull();
  });

  it("of a machine with no speech synthesiser plugged in", () => {
    saveEnabledPeripherals(MACHINE, new Set(["epson-mx80", "trs80-joystick"]));
    withActivation(false);

    expect(speechHeldBack(MACHINE)).toBeNull();
    expect(toasts()).toEqual([]);
  });

  it("of a machine the synthesiser is plugged into another of", () => {
    saveEnabledPeripherals("trs80-model1-ei-dd", new Set(["votrax-sc01"]));
    withActivation(false);

    expect(speechHeldBack(MACHINE)).toBeNull();
  });

  it("of a machine a synthesiser does not fit, whatever is on record for it", () => {
    // The Altair has no port a Votrax plugs into: a record of one is a record of nothing.
    saveEnabledPeripherals("altair8800", new Set(["votrax-sc01"]));
    withActivation(false);

    expect(speechHeldBack("altair8800")).toBeNull();
  });
});
