import {
  getUnlockedContext,
  installAudioUnlock,
  resetAudioUnlockForTests,
  resumeUnlockedContext,
  suspendUnlockedContext,
} from "../audioUnlock";
import { FakeAudioContext } from "./audioFakes";

/** A fake that tracks the suspend/resume calls the unlock module makes. */
class UnlockableContext extends FakeAudioContext {
  resumeCalls = 0;
  suspendCalls = 0;
  resume = (): Promise<void> => {
    this.resumeCalls++;
    this.state = "running";
    return Promise.resolve();
  };
  suspend = (): Promise<void> => {
    this.suspendCalls++;
    this.state = "suspended";
    return Promise.resolve();
  };
}

describe("installAudioUnlock", () => {
  let created: UnlockableContext[];

  beforeEach(() => {
    resetAudioUnlockForTests();
    created = [];
  });

  afterEach(() => {
    resetAudioUnlockForTests();
  });

  const factory = () => {
    const ctx = new UnlockableContext();
    created.push(ctx);
    return ctx;
  };

  it("creates no context until a gesture happens", () => {
    installAudioUnlock(factory);
    expect(getUnlockedContext()).toBeNull();
    expect(created).toHaveLength(0);
  });

  it("creates the context inside the first gesture", () => {
    // Building it during the gesture is what makes iOS work at all - a context
    // constructed outside one is permanently locked there.
    installAudioUnlock(factory);
    window.dispatchEvent(new Event("pointerdown"));
    expect(getUnlockedContext()).not.toBeNull();
    expect(created).toHaveLength(1);
  });

  it("suspends the context immediately so no audio device is held open", () => {
    installAudioUnlock(factory);
    window.dispatchEvent(new Event("keydown"));
    expect(created[0].suspendCalls).toBe(1);
  });

  it("unlocks from a keydown or a touch as well as a pointer", () => {
    for (const type of ["keydown", "touchstart"]) {
      resetAudioUnlockForTests();
      created = [];
      installAudioUnlock(factory);
      window.dispatchEvent(new Event(type));
      expect(getUnlockedContext()).not.toBeNull();
    }
  });

  it("builds only one context however many gestures follow", () => {
    installAudioUnlock(factory);
    window.dispatchEvent(new Event("pointerdown"));
    window.dispatchEvent(new Event("keydown"));
    window.dispatchEvent(new Event("pointerdown"));
    expect(created).toHaveLength(1);
  });

  it("is idempotent across repeated installs", () => {
    installAudioUnlock(factory);
    installAudioUnlock(factory);
    window.dispatchEvent(new Event("pointerdown"));
    expect(created).toHaveLength(1);
  });

  it("runs silent when the factory cannot build a context", () => {
    // No Web Audio, or a policy that refuses construction. The screensaver
    // still has to run.
    installAudioUnlock(() => {
      throw new Error("no audio");
    });
    expect(() => window.dispatchEvent(new Event("pointerdown"))).not.toThrow();
    expect(getUnlockedContext()).toBeNull();
  });
});

describe("resumeUnlockedContext", () => {
  beforeEach(() => resetAudioUnlockForTests());
  afterEach(() => resetAudioUnlockForTests());

  it("reports false when no gesture has ever happened", () => {
    // The page was loaded and abandoned. Silence is the correct outcome.
    expect(resumeUnlockedContext()).toBe(false);
  });

  it("resumes and reports running once unlocked", () => {
    const contexts: UnlockableContext[] = [];
    installAudioUnlock(() => {
      const ctx = new UnlockableContext();
      contexts.push(ctx);
      return ctx;
    });
    window.dispatchEvent(new Event("pointerdown"));

    expect(resumeUnlockedContext()).toBe(true);
    expect(contexts[0].resumeCalls).toBe(1);
  });

  it("reports false when the context stays suspended", () => {
    installAudioUnlock(() => {
      const ctx = new UnlockableContext();
      ctx.resume = () => Promise.resolve(); // refuses to start
      return ctx;
    });
    window.dispatchEvent(new Event("pointerdown"));
    expect(resumeUnlockedContext()).toBe(false);
  });

  it("returns synchronously rather than awaiting resume", () => {
    // Chrome returns a promise that never settles on a context with no
    // activation history; awaiting it would hang the screensaver instead of
    // falling back to silence.
    installAudioUnlock(() => {
      const ctx = new UnlockableContext();
      ctx.resume = () => new Promise<void>(() => {});
      return ctx;
    });
    window.dispatchEvent(new Event("pointerdown"));
    expect(typeof resumeUnlockedContext()).toBe("boolean");
  });
});

describe("suspendUnlockedContext", () => {
  beforeEach(() => resetAudioUnlockForTests());
  afterEach(() => resetAudioUnlockForTests());

  it("does nothing when there is no context", () => {
    expect(() => suspendUnlockedContext()).not.toThrow();
  });

  it("suspends an unlocked context so a hidden tab makes no sound", () => {
    const contexts: UnlockableContext[] = [];
    installAudioUnlock(() => {
      const ctx = new UnlockableContext();
      contexts.push(ctx);
      return ctx;
    });
    window.dispatchEvent(new Event("pointerdown"));
    resumeUnlockedContext();
    suspendUnlockedContext();
    expect(contexts[0].suspendCalls).toBeGreaterThanOrEqual(2);
  });
});
