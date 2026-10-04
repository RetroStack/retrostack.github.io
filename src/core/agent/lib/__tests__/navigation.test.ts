import { navigateAfterCall } from "@/core/agent/lib/navigation";

describe("navigateAfterCall", () => {
  it("returns where the page is going before it goes there", async () => {
    const push = jest.fn();
    const result = navigateAfterCall(push, "/tools/chiptune-studio/edit/?id=a", { id: "a" });
    expect(result).toEqual({ id: "a", navigatingTo: "/tools/chiptune-studio/edit/?id=a" });
    expect(push).not.toHaveBeenCalled();
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(push).toHaveBeenCalledWith("/tools/chiptune-studio/edit/?id=a");
  });

  it("works with nothing else to say", () => {
    expect(navigateAfterCall(jest.fn(), "/tools/gal")).toEqual({ navigatingTo: "/tools/gal" });
  });
});

