import { act, renderHook } from "@testing-library/react";
import { useUrlSync } from "@/tools/schematics/hooks/useUrlSync";
import { buildDeviceIndex } from "@/tools/schematics/lib/viewer/devices";
import type { LoadedProject } from "@/tools/schematics/lib/viewer/loadProject";
import { readLink, type LinkContext } from "@/tools/schematics/lib/viewer/urlState";
import { loadMiniProject, storeFor } from "@/tools/schematics/components/viewer/__tests__/viewerFixture";

let loaded: LoadedProject;
let link: LinkContext;

beforeAll(async () => {
  loaded = await loadMiniProject();
  link = { instances: loaded.project.instances, netlist: loaded.netlist, crossRef: loaded.crossRef, board: loaded.board, devices: buildDeviceIndex(loaded) };
});

beforeEach(() => {
  jest.useFakeTimers();
  window.history.replaceState(null, "", "/tools/schematics/view/?file=abc");
});

afterEach(() => {
  jest.useRealTimers();
});

/** Renders the hook for a fresh store and returns that store. */
function sync(identity?: string) {
  const store = storeFor(loaded);
  renderHook(() => useUrlSync(store, link, identity));
  return store;
}

describe("useUrlSync", () => {
  it("writes the view into the address bar once the view has settled", () => {
    const store = sync("file=abc");
    act(() => store.getState().togglePanel("inspector"));
    // Nothing is written while changes may still follow.
    expect(window.location.search).toBe("?file=abc");
    act(() => jest.advanceTimersByTime(250));
    const params = new URLSearchParams(window.location.search);
    expect(params.get("panels")).toBe("sheets");
    expect(window.location.pathname).toBe("/tools/schematics/view/");
  });

  it("keeps a link's marks through a rewrite of the address for another change", () => {
    window.history.replaceState(null, "", "/tools/schematics/view/?file=abc&mark=suspect:U1");
    const store = storeFor(loaded, readLink(window.location.search, link).state);
    renderHook(() => useUrlSync(store, link, "file=abc"));
    act(() => store.getState().togglePanel("inspector"));
    act(() => jest.advanceTimersByTime(250));
    const params = new URLSearchParams(window.location.search);
    expect(params.getAll("mark")).toEqual(["suspect:U1"]);
    expect(params.get("panels")).toBe("sheets");
  });

  it("keeps the file identity first, and only once, through every write", () => {
    const store = sync("file=abc");
    act(() => store.getState().togglePanel("inspector"));
    act(() => jest.advanceTimersByTime(250));
    act(() => store.getState().togglePanel("layers"));
    act(() => jest.advanceTimersByTime(250));
    const { search } = window.location;
    expect(search.startsWith("?file=abc&")).toBe(true);
    expect(new URLSearchParams(search).getAll("file")).toEqual(["abc"]);
    // The rest of the query still reads back as the view on screen.
    expect(readLink(search, link).state.panels).toEqual({ inspector: false, sheets: true, layers: true });
  });

  it("leaves only the identity once the view is back to its defaults", () => {
    const store = sync("file=abc");
    act(() => store.getState().togglePanel("inspector"));
    act(() => jest.advanceTimersByTime(250));
    act(() => store.getState().togglePanel("inspector"));
    act(() => jest.advanceTimersByTime(250));
    expect(window.location.search).toBe("?file=abc");
  });

  it("writes just the link where the path names the project", () => {
    window.history.replaceState(null, "", "/tools/schematics/mini/");
    const store = sync();
    act(() => store.getState().togglePanel("inspector"));
    act(() => jest.advanceTimersByTime(250));
    expect(window.location.search).toBe("?panels=sheets");
    act(() => store.getState().togglePanel("inspector"));
    act(() => jest.advanceTimersByTime(250));
    expect(window.location.search).toBe("");
    expect(window.location.pathname).toBe("/tools/schematics/mini/");
  });

  it("keeps the hash", () => {
    window.history.replaceState(null, "", "/tools/schematics/view/?file=abc#notes");
    const store = sync("file=abc");
    act(() => store.getState().togglePanel("inspector"));
    act(() => jest.advanceTimersByTime(250));
    expect(window.location.hash).toBe("#notes");
  });
});
