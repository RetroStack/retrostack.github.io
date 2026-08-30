import {
  getScreensaverServerSnapshot,
  getScreensaverSnapshot,
  isScreensaverInhibited,
  resetScreensaverStoreForTests,
  setScreensaverInhibited,
  startScreensaver,
  stopScreensaver,
  subscribeScreensaver,
} from "../store";

beforeEach(() => resetScreensaverStoreForTests());

describe("snapshot identity", () => {
  it("returns the same object when nothing has changed", () => {
    // useSyncExternalStore compares by identity: a fresh literal per read is
    // an infinite render loop. This is the most important assertion here.
    const first = getScreensaverSnapshot();
    expect(getScreensaverSnapshot()).toBe(first);
    expect(getScreensaverSnapshot()).toBe(first);
  });

  it("returns a new object only when state actually changes", () => {
    const before = getScreensaverSnapshot();
    startScreensaver("manual");
    const after = getScreensaverSnapshot();
    expect(after).not.toBe(before);
    startScreensaver("manual"); // already running
    expect(getScreensaverSnapshot()).toBe(after);
  });

  it("reports idle from the server", () => {
    startScreensaver("auto");
    expect(getScreensaverServerSnapshot().status).toBe("idle");
  });
});

describe("start / stop", () => {
  it("records how the run was started", () => {
    startScreensaver("auto");
    expect(getScreensaverSnapshot()).toMatchObject({ status: "running", source: "auto" });
  });

  it("keeps the original source when started again while running", () => {
    startScreensaver("auto");
    startScreensaver("manual");
    expect(getScreensaverSnapshot().source).toBe("auto");
  });

  it("clears the source on stop", () => {
    startScreensaver("manual");
    stopScreensaver();
    expect(getScreensaverSnapshot()).toMatchObject({ status: "idle", source: null });
  });

  it("is idempotent when stopping an idle screensaver", () => {
    const before = getScreensaverSnapshot();
    stopScreensaver();
    expect(getScreensaverSnapshot()).toBe(before);
  });
});

describe("subscribers", () => {
  it("notifies on a real change", () => {
    const listener = jest.fn();
    subscribeScreensaver(listener);
    startScreensaver("manual");
    expect(listener).toHaveBeenCalledTimes(1);
  });

  it("does not notify when nothing changed", () => {
    startScreensaver("manual");
    const listener = jest.fn();
    subscribeScreensaver(listener);
    startScreensaver("manual");
    setScreensaverInhibited("a", false);
    expect(listener).not.toHaveBeenCalled();
  });

  it("stops notifying once unsubscribed", () => {
    const listener = jest.fn();
    const unsubscribe = subscribeScreensaver(listener);
    unsubscribe();
    startScreensaver("manual");
    expect(listener).not.toHaveBeenCalled();
  });
});

describe("inhibitors", () => {
  it("reports inhibited while any holder is active", () => {
    setScreensaverInhibited("chiptune", true);
    expect(isScreensaverInhibited()).toBe(true);
    expect(getScreensaverSnapshot().inhibited).toBe(true);
  });

  it("stays inhibited when one of two holders releases", () => {
    // A song finishing must not release the emulator's hold.
    setScreensaverInhibited("chiptune", true);
    setScreensaverInhibited("ide-emulator", true);
    setScreensaverInhibited("chiptune", false);
    expect(isScreensaverInhibited()).toBe(true);
    setScreensaverInhibited("ide-emulator", false);
    expect(isScreensaverInhibited()).toBe(false);
  });

  it("treats repeated holds from one key as a single hold", () => {
    setScreensaverInhibited("chiptune", true);
    setScreensaverInhibited("chiptune", true);
    setScreensaverInhibited("chiptune", false);
    expect(isScreensaverInhibited()).toBe(false);
  });

  it("does not stop a run that is already going", () => {
    // Inhibitors gate automatic starts, not a screensaver already on screen.
    startScreensaver("manual");
    setScreensaverInhibited("chiptune", true);
    expect(getScreensaverSnapshot().status).toBe("running");
  });
});
