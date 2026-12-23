import { fireEvent, render, screen } from "@testing-library/react";
import { ShareModal } from "../ShareModal";
import { createMockCharacters, createMockConfig } from "@/tools/character-editor/lib/__tests__/testUtils";
import type { Character, CharacterSetConfig } from "@/tools/character-editor/lib/types";
import { MAX_URL_LENGTH } from "@/core/lib/storage/sharingUtils";

jest.mock("@/core/hooks/useFocusTrap", () => ({
  useFocusTrap: () => ({ current: null }),
}));

/** Deterministic noise: incompressible, so the URL length tracks the data size. */
function noiseCharacters(count: number, width: number, height: number): Character[] {
  let state = 12345;
  const nextBit = () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return state >>> 31 === 1;
  };
  return Array.from({ length: count }, () => ({
    pixels: Array.from({ length: height }, () => Array.from({ length: width }, nextBit)),
  }));
}

function renderModal(characters: Character[], config: CharacterSetConfig) {
  return render(
    <ShareModal isOpen onClose={jest.fn()} name="Set" description="" characters={characters} config={config} />,
  );
}

describe("ShareModal", () => {
  const config = createMockConfig({ width: 16, height: 16 });

  it("shares a sparse set that a size estimate would have refused", () => {
    renderModal(createMockCharacters(1024, 16, 16), config);

    const url = screen.getByRole("textbox") as HTMLInputElement;
    expect(url.value).toMatch(/\/tools\/character-rom-editor\/shared#2:/);
    expect(url.value.length).toBeLessThanOrEqual(MAX_URL_LENGTH);
    expect(screen.queryByText(/too large|exceeds/i)).not.toBeInTheDocument();
  });

  it("does not offer a URL that exceeds the maximum length", () => {
    renderModal(noiseCharacters(1024, 16, 16), config);

    expect(screen.getByText(/exceeds the maximum length/i)).toBeInTheDocument();
    expect(screen.queryByRole("textbox")).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /copy/i })).not.toBeInTheDocument();
  });

  it("warns, but still shares, between the recommended and maximum lengths", () => {
    renderModal(noiseCharacters(96, 16, 16), config);

    expect(screen.getByText("Long URL Warning")).toBeInTheDocument();
    expect(screen.getByRole("textbox")).toBeInTheDocument();
  });
});

describe("ShareModal: copying the link", () => {
  const refusing = { writeText: async () => Promise.reject(new DOMException("denied", "NotAllowedError")) };
  function browser(clipboard: unknown, execCommand: (() => boolean) | undefined) {
    Object.defineProperty(navigator, "clipboard", { configurable: true, value: clipboard });
    Object.defineProperty(document, "execCommand", { configurable: true, value: execCommand });
  }
  afterEach(() => browser(undefined, undefined));
  const config = createMockConfig({ width: 8, height: 8 });

  it("says copied once the link is on the clipboard", async () => {
    const written: string[] = [];
    browser({ writeText: async (text: string) => void written.push(text) }, undefined);
    renderModal(createMockCharacters(4, 8, 8), config);

    fireEvent.click(screen.getByRole("button", { name: "Copy" }));

    expect(await screen.findByRole("button", { name: "Copied!" })).toBeInTheDocument();
    expect(written[0]).toMatch(/\/tools\/character-rom-editor\/shared#2:/);
  });

  it("says the copy failed when the clipboard refuses and the older way copies nothing", async () => {
    // The fallback ran execCommand and showed "Copied!" whatever it answered.
    browser(refusing, () => false);
    renderModal(createMockCharacters(4, 8, 8), config);

    fireEvent.click(screen.getByRole("button", { name: "Copy" }));

    const button = await screen.findByRole("button", { name: "Copy Failed" });
    expect(button).toHaveAttribute("title", "The browser refused access to the clipboard.");
    expect(screen.queryByRole("button", { name: "Copied!" })).toBeNull();
  });
});
