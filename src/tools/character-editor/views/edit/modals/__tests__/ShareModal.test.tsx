import { render, screen } from "@testing-library/react";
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
