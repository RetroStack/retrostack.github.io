import {
  getUnlockedContext,
  installAudioUnlock,
  resetAudioUnlockForTests,
  resumeUnlockedContext,
  suspendUnlockedContext,
} from "../audioUnlock";
import { FakeAudioContext } from "./audioFakes";

/**
 * A fake that tracks the suspend/resume calls the unlock module makes.
 *
 * `resume` flips the state on a microtask rather than synchronously, because
 * that is what a browser does and the difference is not cosmetic: an earlier
 * version of this fake flipped it inside the call, which let a real bug ship
 * green. The module read `state` immediately after issuing a resume, always
 * saw "suspended", and concluded there was no audio - so the screensaver ran
 * silently while a perfectly good context started up behind it.
 */
class UnlockableContext extends FakeAudioContext {
  resumeCalls = 0;
  suspendCalls = 0;
  resume = (): Promise<void> => {
    this.resumeCalls++;
    return Promise.resolve().then(() => {
      this.state = "running";
    });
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

  /*
   * `resume()` and `suspend()` answer with promises, and a context that is
   * closing, or that the browser will not start, rejects them. Each call sat
   * in a try/catch, which catches what is thrown and not what a promise later
   * rejects with: the rejection went unhandled.
   */
  describe("a context that refuses", () => {
    /** A promise that rejects, and whether anything was listening when it did. */
    function refusal() {
      const promise = Promise.reject(new DOMException("The context is closing", "InvalidStateError"));
      let heard = false;
      const then = promise.then.bind(promise);
      promise.then = ((onFulfilled?: unknown, onRejected?: unknown) => {
        if (onRejected) heard = true;
        return then(onFulfilled as never, onRejected as never);
      }) as typeof promise.then;
      // Kept quiet for the test run itself, without counting as a listener.
      then(undefined, () => undefined);
      return { promise, wasHeard: () => heard };
    }

    function unlockWith(overrides: Partial<Pick<UnlockableContext, "resume" | "suspend">>) {
      installAudioUnlock(() => Object.assign(new UnlockableContext(), overrides));
      window.dispatchEvent(new Event("pointerdown"));
    }

    it("is heard out when it will not suspend after being unlocked", () => {
      const refused = refusal();

      unlockWith({ suspend: () => refused.promise });

      expect(refused.wasHeard()).toBe(true);
    });

    it("is heard out when it will not resume", () => {
      const refused = refusal();
      unlockWith({ resume: () => refused.promise });

      // Still worth using, as far as can be told at once: the answer comes later.
      expect(resumeUnlockedContext()).toBe(true);
      expect(refused.wasHeard()).toBe(true);
    });

    it("is heard out when it will not go back to sleep", () => {
      const refused = refusal();
      unlockWith({});
      Object.assign(getUnlockedContext() as object, { suspend: () => refused.promise });

      suspendUnlockedContext();

      expect(refused.wasHeard()).toBe(true);
    });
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

  it("issues a resume once unlocked", () => {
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

  it("still reports usable while the context is only just starting", async () => {
    // The regression test for a silent screensaver. `resume()` is
    // asynchronous, so the state reads "suspended" for a moment afterwards.
    // Treating that as "no audio" threw away sound that was milliseconds away,
    // which is exactly the bug this replaced.
    const contexts: UnlockableContext[] = [];
    installAudioUnlock(() => {
      const ctx = new UnlockableContext();
      contexts.push(ctx);
      return ctx;
    });
    window.dispatchEvent(new Event("pointerdown"));

    expect(contexts[0].state).toBe("suspended");
    expect(resumeUnlockedContext()).toBe(true);

    await Promise.resolve();
    expect(contexts[0].state).toBe("running");
  });

  it("reports false once the context has been closed", () => {
    const contexts: UnlockableContext[] = [];
    installAudioUnlock(() => {
      const ctx = new UnlockableContext();
      contexts.push(ctx);
      return ctx;
    });
    window.dispatchEvent(new Event("pointerdown"));

    contexts[0].state = "closed";
    expect(resumeUnlockedContext()).toBe(false);
    expect(contexts[0].resumeCalls).toBe(0);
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
