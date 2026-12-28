/**
 * Two ways back that were not what they looked like.
 *
 * The ROM export wizard knows which tool it was opened from, and its Back
 * link goes there. When the sets it was asked for could not be loaded, the
 * page that said so went to the tools hub whatever it had been opened from.
 * And the shared view's Cancel was a button inside a link: two controls for
 * a keyboard to stop at, and markup no browser promises to honor.
 */
jest.mock("next/navigation", () => jest.requireActual("@/core/lib/__tests__/moduleMocks").navigationModule("/tools/character-rom-editor"));
jest.mock("@/core/components/toast/useToast", () => jest.requireActual("@/core/lib/__tests__/moduleMocks").toastModule());
jest.mock("@/tools/character-editor/lib/storage/characterStorage", () => jest.requireActual("@/tools/character-editor/lib/__tests__/libraryStorage").storageModule());
jest.mock("@/layout/views/Header", () => ({ Header: () => null }));
jest.mock("@/layout/views/Footer", () => ({ Footer: () => null }));

const wizard = { loading: false, error: "No character sets found for the IDs in this link.", backNavigation: { url: "/tools/character-rom-editor", text: "Back to Character Editor" } };
jest.mock("@/tools/character-editor/hooks/useExportWizard", () => ({
  ...jest.requireActual("@/tools/character-editor/hooks/useExportWizard"),
  useExportWizard: () => wizard,
}));

import { render, screen } from "@testing-library/react";
import { ToolProvider } from "@/core/hooks/useToolContext";
import { installCanvas2D, uninstallCanvas2D } from "@/core/lib/__tests__/canvasFake";
import { createMockCharacter } from "@/tools/character-editor/lib/__tests__/testUtils";
import { encodeCharacterSet } from "@/tools/character-editor/lib/storage/sharing";
import { characterEditorConfig } from "@/tools/character-editor/lib/toolConfig";
import { createDefaultConfig } from "@/tools/character-editor/lib/types";
import { Page as RomExportPage } from "@/tools/character-editor/views/rom-export/Page";
import { Page as SharedPage } from "@/tools/character-editor/views/shared/Page";

beforeEach(installCanvas2D);
afterEach(uninstallCanvas2D);

const withTool = (page: React.ReactElement) => <ToolProvider config={characterEditorConfig}>{page}</ToolProvider>;

describe("the ROM export wizard, when it cannot load what it was asked for", () => {
  it("offers the way back to the tool it was opened from", () => {
    render(withTool(<RomExportPage />));

    expect(screen.getByText("No character sets found for the IDs in this link.")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Back to Character Editor" })).toHaveAttribute("href", "/tools/character-rom-editor");
    expect(screen.queryByRole("link", { name: "Back to Tools" })).toBeNull();
  });
});

describe("the shared view's Cancel", () => {
  it("is one link to the library, with no button inside it", async () => {
    window.location.hash = `#${encodeCharacterSet("Shared font", "From a friend", [createMockCharacter(8, 8, "filled")], createDefaultConfig())}`;
    render(withTool(<SharedPage />));

    const cancel = await screen.findByRole("link", { name: "Cancel" });
    expect(cancel).toHaveAttribute("href", "/tools/character-rom-editor");
    expect(cancel.querySelector("button")).toBeNull();
    expect(document.querySelector("a button, button a")).toBeNull();
  });
});
