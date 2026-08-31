/**
 * The client-side binding that hands `characterEditorConfig` to
 * `ToolPageWrapper`.
 *
 * It exists for a build reason its own docblock explains: the config carries
 * functions, which cannot cross the server/client boundary, so a route page
 * cannot pass it. The check is that the binding still provides the config -
 * a child asking for it must get the character editor's, not throw.
 */
jest.mock("next/navigation", () => ({
  useRouter: () => ({ push: jest.fn(), replace: jest.fn(), back: jest.fn() }),
  useSearchParams: () => new URLSearchParams(),
  usePathname: () => "/tools/character-rom-editor",
}));

import { render, screen } from "@testing-library/react";
import { useToolConfig } from "@/core/hooks/useToolContext";
import { CharacterEditorToolWrapper } from "../CharacterEditorToolWrapper";

function ConfigProbe() {
  const config = useToolConfig();
  return <span>{config.id}</span>;
}

describe("CharacterEditorToolWrapper", () => {
  it("provides the character editor's tool config to its children", () => {
    render(
      <CharacterEditorToolWrapper>
        <ConfigProbe />
      </CharacterEditorToolWrapper>,
    );

    expect(screen.getByText("character-editor")).toBeInTheDocument();
  });
});
