/**
 * The create-document wizard.
 *
 * Three steps: details, source, then either a size or a document to copy. What
 * is asserted is the wizard's gates and the **bytes it hands to `save`** - a
 * fill pattern that produces the wrong byte, or a size field that quietly
 * ignores what was typed, is not visible anywhere else.
 */
jest.mock("next/navigation", () => jest.requireActual("@/core/lib/__tests__/moduleMocks").navigationModule("/tools/binary-rom-editor/add"));

jest.mock("@/layout/views/Header", () => ({ Header: () => null }));
jest.mock("@/layout/views/Footer", () => ({ Footer: () => null }));

let documents: SerializedBinaryDocument[] = [];
const save = jest.fn<Promise<void>, [BinaryDocument]>(async () => {});
const getById = jest.fn<Promise<BinaryDocument | null>, [string]>(async () => null);
jest.mock("@/tools/binary-editor/hooks/useBinaryLibrary", () => ({
  useBinaryLibrary: () => ({
    documents,
    save,
    getById,
    isCharacterRom: (doc: SerializedBinaryDocument) => doc.metadata.origin === "character-editor",
  }),
}));

import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { createSerializedDocument, ramp } from "@/tools/binary-editor/lib/__tests__/testUtils";
import type { BinaryDocument, SerializedBinaryDocument } from "@/tools/binary-editor/lib/types";
import { Page } from "../Page";
import { navigation } from "@/core/lib/__tests__/moduleMocks";
const { push } = navigation;

jest.setTimeout(30_000);

beforeEach(() => {
  documents = [];
  push.mockReset();
  save.mockReset().mockResolvedValue(undefined);
  getById.mockReset().mockResolvedValue(null);
});

/** Render the wizard on step 1. */
function open() {
  render(<Page />);
  return userEvent.setup();
}

/** Fill in a name and walk to step 2. */
async function toSourceStep(user: ReturnType<typeof userEvent.setup>, name = "New ROM") {
  await user.type(screen.getByLabelText(/^Name/), name);
  await user.click(screen.getByRole("button", { name: "Next" }));
  await screen.findByRole("heading", { name: "Document Source" });
}

/** Walk on to the size step, which is step 3 in "empty" mode. */
async function toSizeStep(user: ReturnType<typeof userEvent.setup>) {
  await user.click(screen.getByRole("button", { name: "Next" }));
  await screen.findByRole("heading", { name: "Document Size" });
}

/** The size field, named by the heading over it. */
function sizeField(): HTMLInputElement {
  // By its name, which the heading over it gives it: the field had none.
  return screen.getByRole("spinbutton", { name: "File Size (bytes)" }) as HTMLInputElement;
}

/** The bytes the wizard handed to `save`. */
function savedBytes(): Uint8Array {
  return save.mock.calls[0][0].data;
}

describe("step 1, the details", () => {
  it("will not move on without a name", () => {
    open();
    expect(screen.getByRole("button", { name: "Next" })).toBeDisabled();
  });

  it("enables Next as soon as a name is typed", async () => {
    const user = open();
    await user.type(screen.getByLabelText(/^Name/), "New ROM");
    expect(screen.getByRole("button", { name: "Next" })).toBeEnabled();
  });

  it("treats whitespace as no name at all", async () => {
    const user = open();
    await user.type(screen.getByLabelText(/^Name/), "   ");
    expect(screen.getByRole("button", { name: "Next" })).toBeDisabled();
  });
});

/*
 * The wizard's choices (where the document comes from, a preset size, what
 * it is filled with) showed which was chosen by a border's color alone.
 */
describe("what is chosen, said as well as shown", () => {
  const pressed = (name: string | RegExp) => screen.getByRole("button", { name }).getAttribute("aria-pressed");

  it("says which source is chosen", async () => {
    const user = open();
    await toSourceStep(user);
    expect(pressed(/Create Empty/)).toBe("true");
    expect(pressed(/Copy from Existing/)).toBe("false");

    await user.click(screen.getByRole("button", { name: /Copy from Existing/ }));

    expect(pressed(/Create Empty/)).toBe("false");
    expect(pressed(/Copy from Existing/)).toBe("true");
  });

  it("says which preset the size is, and none once another size is typed", async () => {
    const user = open();
    await toSourceStep(user);
    await toSizeStep(user);
    expect(pressed("4 KB")).toBe("true");
    expect(pressed("1 KB")).toBe("false");

    await user.click(screen.getByRole("button", { name: "1 KB" }));
    expect(pressed("1 KB")).toBe("true");
    expect(pressed("4 KB")).toBe("false");

    await user.clear(sizeField());
    await user.type(sizeField(), "1000");
    expect(pressed("1 KB")).toBe("false");
  });

  it("says which fill is chosen, in a group named for it", async () => {
    const user = open();
    await toSourceStep(user);
    await toSizeStep(user);
    const fills = within(screen.getByRole("group", { name: "Initial Fill Pattern" })).getAllByRole("button");
    const chosen = () => fills.filter((fill) => fill.getAttribute("aria-pressed") === "true").map((fill) => fill.textContent);

    expect(fills).toHaveLength(5);
    expect(chosen()).toEqual([expect.stringContaining("All zeros")]);

    await user.click(fills[1]);
    expect(chosen()).toEqual([fills[1].textContent]);
  });
});

describe("step 3, an empty document", () => {
  it("defaults to 4 KB of zeros", async () => {
    const user = open();
    await toSourceStep(user);
    await toSizeStep(user);

    await user.click(screen.getByRole("button", { name: "Create & Edit" }));

    await waitFor(() => expect(save).toHaveBeenCalled());
    expect(savedBytes()).toHaveLength(4096);
    expect(savedBytes().every((b) => b === 0)).toBe(true);
  });

  it("takes a size from a preset", async () => {
    const user = open();
    await toSourceStep(user);
    await toSizeStep(user);

    await user.click(screen.getByRole("button", { name: "1 KB" }));
    await user.click(screen.getByRole("button", { name: "Create & Edit" }));

    await waitFor(() => expect(save).toHaveBeenCalled());
    expect(savedBytes()).toHaveLength(1024);
  });

  it("takes a size typed by hand", async () => {
    const user = open();
    await toSourceStep(user);
    await toSizeStep(user);

    await user.clear(sizeField());
    await user.type(sizeField(), "100");
    await user.click(screen.getByRole("button", { name: "Create & Edit" }));

    await waitFor(() => expect(save).toHaveBeenCalled());
    expect(savedBytes()).toHaveLength(100);
  });

  it.each([
    ["0xFF", 0xff],
    ["0xAA", 0xaa],
    ["0x55", 0x55],
  ])("fills with %s", async (label, byte) => {
    const user = open();
    await toSourceStep(user);
    await toSizeStep(user);

    await user.click(screen.getByRole("button", { name: "1 KB" }));
    await user.click(screen.getByRole("button", { name: new RegExp(label) }));
    await user.click(screen.getByRole("button", { name: "Create & Edit" }));

    await waitFor(() => expect(save).toHaveBeenCalled());
    expect(savedBytes().every((b) => b === byte)).toBe(true);
  });

  it("fills at random, which is not a constant byte", async () => {
    const user = open();
    await toSourceStep(user);
    await toSizeStep(user);

    await user.click(screen.getByRole("button", { name: "1 KB" }));
    await user.click(screen.getByRole("button", { name: /Random/ }));
    await user.click(screen.getByRole("button", { name: "Create & Edit" }));

    await waitFor(() => expect(save).toHaveBeenCalled());
    // Not a fixed expectation - `crypto.getRandomValues` is the real one. Over
    // 1024 bytes, "more than one distinct value" fails only if the fill never
    // ran, which is the thing worth catching.
    expect(new Set(savedBytes()).size).toBeGreaterThan(1);
  });

  it("navigates to the new document", async () => {
    const user = open();
    await toSourceStep(user);
    await toSizeStep(user);

    await user.click(screen.getByRole("button", { name: "Create & Edit" }));

    await waitFor(() => expect(push).toHaveBeenCalled());
    expect(push.mock.calls[0][0]).toBe(`/tools/binary-rom-editor/edit?id=${save.mock.calls[0][0].id}`);
  });

  it("reports a save that fails, and stays on the step", async () => {
    save.mockRejectedValue(new Error("quota exceeded"));
    const user = open();
    await toSourceStep(user);
    await toSizeStep(user);

    await user.click(screen.getByRole("button", { name: "Create & Edit" }));

    expect(await screen.findByText("quota exceeded")).toBeInTheDocument();
    expect(push).not.toHaveBeenCalled();
  });
});

describe("the size field's validation", () => {
  async function atSizeStep() {
    const user = open();
    await toSourceStep(user);
    await toSizeStep(user);
    return user;
  }

  it("names the floor rather than snapping back", async () => {
    const user = await atSizeStep();
    await user.clear(sizeField());
    await user.type(sizeField(), "0");

    expect(screen.getByText("Size must be at least 1 byte.")).toBeInTheDocument();
    // The field keeps what was typed; the old behaviour discarded it silently.
    expect(sizeField()).toHaveValue(0);
  });

  it("names the ceiling", async () => {
    const user = await atSizeStep();
    await user.clear(sizeField());
    await user.type(sizeField(), "99999999");

    expect(screen.getByText("Size must be at most 5,242,880 bytes (5 MB).")).toBeInTheDocument();
  });

  it("asks for a size when the field is emptied", async () => {
    const user = await atSizeStep();
    await user.clear(sizeField());

    expect(screen.getByText("Enter a size.")).toBeInTheDocument();
  });

  it("clears the error when a preset is picked", async () => {
    const user = await atSizeStep();
    await user.clear(sizeField());
    await user.type(sizeField(), "0");
    expect(screen.getByText("Size must be at least 1 byte.")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "2 KB" }));

    expect(screen.queryByText("Size must be at least 1 byte.")).not.toBeInTheDocument();
    expect(sizeField()).toHaveValue(2048);
  });

  /*
   * Create & Edit stayed on while the field was red, and built the file from
   * the last size that had validated as the digits went in: asked for
   * 99,999,999 bytes after picking 1 KB, the user got 999,999 and no word of it.
   */
  it("will not create a document while the size is not one it can have", async () => {
    const user = await atSizeStep();
    await user.click(screen.getByRole("button", { name: "1 KB" }));
    await user.clear(sizeField());
    await user.type(sizeField(), "0");

    expect(screen.getByRole("button", { name: "Create & Edit" })).toBeDisabled();
    await user.click(screen.getByRole("button", { name: "Create & Edit" }));
    expect(save).not.toHaveBeenCalled();
  });

  it("will not create one over the ceiling either, and does again once the size is right", async () => {
    const user = await atSizeStep();
    await user.clear(sizeField());
    await user.type(sizeField(), "99999999");
    expect(screen.getByRole("button", { name: "Create & Edit" })).toBeDisabled();

    await user.clear(sizeField());
    await user.type(sizeField(), "512");
    expect(screen.getByRole("button", { name: "Create & Edit" })).toBeEnabled();
    await user.click(screen.getByRole("button", { name: "Create & Edit" }));

    await waitFor(() => expect(save).toHaveBeenCalled());
    expect(savedBytes()).toHaveLength(512);
  });
});

describe("copying an existing document", () => {
  beforeEach(() => {
    documents = [
      createSerializedDocument("Kernal"),
      createSerializedDocument("Basic"),
      createSerializedDocument("Charset", { origin: "character-editor" }),
    ];
  });

  /** Walk to step 3 in "copy" mode. */
  async function toSelectStep(user: ReturnType<typeof userEvent.setup>) {
    await toSourceStep(user);
    await user.click(screen.getByRole("button", { name: /Copy from Existing/ }));
    await user.click(screen.getByRole("button", { name: "Next" }));
    await screen.findByRole("heading", { name: "Select Source" });
  }

  it("offers the library's binary documents", async () => {
    const user = open();
    await toSelectStep(user);

    expect(screen.getByText("Kernal")).toBeInTheDocument();
    expect(screen.getByText("Basic")).toBeInTheDocument();
  });

  it("leaves character ROMs out, because copying one needs its own handling", async () => {
    const user = open();
    await toSelectStep(user);

    expect(screen.queryByText("Charset")).not.toBeInTheDocument();
  });

  it("filters the offered documents as the user searches", async () => {
    const user = open();
    await toSelectStep(user);

    await user.type(screen.getByPlaceholderText("Search documents..."), "kern");

    await waitFor(() => expect(screen.queryByText("Basic")).not.toBeInTheDocument());
    expect(screen.getByText("Kernal")).toBeInTheDocument();
  });

  it("will not save until a source is chosen", async () => {
    const user = open();
    await toSelectStep(user);

    expect(screen.getByRole("button", { name: "Create & Edit" })).toBeDisabled();
  });

  it("copies the chosen document's bytes into the new one", async () => {
    getById.mockImplementation(async () => ({
      id: "kernal",
      name: "Kernal",
      metadata: createSerializedDocument("Kernal").metadata,
      data: ramp(32),
      regions: [],
      bookmarks: [],
    }));
    const user = open();
    await toSelectStep(user);

    await user.click(screen.getByText("Kernal"));
    await user.click(screen.getByRole("button", { name: "Create & Edit" }));

    await waitFor(() => expect(save).toHaveBeenCalled());
    expect(Array.from(savedBytes())).toEqual(Array.from(ramp(32)));
  });

  it("reports a source that cannot be loaded", async () => {
    getById.mockResolvedValue(null);
    const user = open();
    await toSelectStep(user);

    await user.click(screen.getByText("Kernal"));
    await user.click(screen.getByRole("button", { name: "Create & Edit" }));

    expect(await screen.findByText("Failed to load source document")).toBeInTheDocument();
  });

  it("records a copy as created, the same origin an empty document gets", async () => {
    /*
     * `origin: sourceMode === "copy" ? "created" : "created"` - both branches
     * are the same string, so the library cannot tell a copy from a blank
     * document. Reported, not changed.
     */
    getById.mockImplementation(async () => ({
      id: "kernal",
      name: "Kernal",
      metadata: createSerializedDocument("Kernal").metadata,
      data: ramp(8),
      regions: [],
      bookmarks: [],
    }));
    const user = open();
    await toSelectStep(user);

    await user.click(screen.getByText("Kernal"));
    await user.click(screen.getByRole("button", { name: "Create & Edit" }));

    await waitFor(() => expect(save).toHaveBeenCalled());
    expect(save.mock.calls[0][0].metadata.origin).toBe("created");
  });
});
