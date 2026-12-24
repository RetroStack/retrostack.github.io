/**
 * Monaco providers are registered once per language. MonacoEditor registers them on
 * every mount and discarded the disposables; a View-menu toggle remounts the editor, so
 * every cycle used to add another copy of each hover section and completion list.
 */
import {
  registerHoverProvider,
  registerCompletionProvider,
  registerFormattingProvider,
  resetProviderRegistrations,
} from "@/tools/ide/components/editor/editor-providers";

function fakeMonaco() {
  const disposable = () => ({ dispose: jest.fn() });
  return {
    languages: {
      registerHoverProvider: jest.fn(disposable),
      registerCompletionItemProvider: jest.fn(disposable),
      registerDocumentFormattingEditProvider: jest.fn(disposable),
    },
    Range: class {},
  } as unknown as Parameters<typeof registerHoverProvider>[0];
}

beforeEach(() => resetProviderRegistrations());

describe("provider registration is idempotent per language", () => {
  it("registers hover, completion and formatting providers once across repeated mounts", () => {
    const monaco = fakeMonaco();
    for (let mount = 0; mount < 3; mount++) {
      registerHoverProvider(monaco, "asmz80");
      registerCompletionProvider(monaco, "asmz80");
      registerFormattingProvider(monaco, "asmz80", (s) => s);
    }
    expect(monaco.languages.registerHoverProvider).toHaveBeenCalledTimes(1);
    expect(monaco.languages.registerCompletionItemProvider).toHaveBeenCalledTimes(1);
    expect(monaco.languages.registerDocumentFormattingEditProvider).toHaveBeenCalledTimes(1);
  });

  it("still registers each language separately", () => {
    const monaco = fakeMonaco();
    registerHoverProvider(monaco, "asmz80");
    registerHoverProvider(monaco, "asm6502");
    expect(monaco.languages.registerHoverProvider).toHaveBeenCalledTimes(2);
  });
});
