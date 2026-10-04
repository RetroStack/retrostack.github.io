import { ensureUserActivation, hasStickyActivation } from "@/core/agent/lib/activation";
import { AgentToolError } from "@/core/agent/lib/registry";

function withActivation(hasBeenActive: boolean | undefined) {
  const descriptor = Object.getOwnPropertyDescriptor(navigator, "userActivation");
  Object.defineProperty(navigator, "userActivation", {
    value: hasBeenActive === undefined ? undefined : { hasBeenActive, isActive: false },
    configurable: true,
  });
  return () => {
    if (descriptor) Object.defineProperty(navigator, "userActivation", descriptor);
    else Reflect.deleteProperty(navigator, "userActivation");
  };
}

describe("hasStickyActivation", () => {
  it("follows the browser's record of whether the user has interacted", () => {
    let restore = withActivation(false);
    expect(hasStickyActivation()).toBe(false);
    restore();
    restore = withActivation(true);
    expect(hasStickyActivation()).toBe(true);
    restore();
  });

  it("assumes it may where the browser keeps no record", () => {
    const restore = withActivation(undefined);
    expect(hasStickyActivation()).toBe(true);
    restore();
  });
});

describe("ensureUserActivation", () => {
  it("asks the user for a click and fails the call before any interaction", () => {
    const restore = withActivation(false);
    const notify = jest.fn();
    expect(() => ensureUserActivation("play audio", notify)).toThrow(
      new AgentToolError(
        "needs-user-gesture",
        "The browser lets the page play audio only after the user has clicked it. Ask them to click anywhere on the page, then call again.",
      ),
    );
    expect(notify).toHaveBeenCalledWith("An AI agent wants to play audio. Click anywhere on the page to allow it.");
    restore();
  });

  it("lets the call go on once the user has interacted", () => {
    const restore = withActivation(true);
    const notify = jest.fn();
    expect(() => ensureUserActivation("play audio", notify)).not.toThrow();
    expect(notify).not.toHaveBeenCalled();
    restore();
  });
});
