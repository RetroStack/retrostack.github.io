import { act, render, screen } from "@testing-library/react";

/**
 * The Monaco wrapper, covered deliberately shallowly.
 *
 * `@monaco-editor/react` is mocked out rather than a real editor being booted:
 * the behaviour that actually matters here - Tab accepts a suggestion while
 * Enter always inserts a newline - is a Monaco interaction, and it is covered
 * in a real browser by `e2e/gal.spec.ts`, which is where it belongs. What is
 * left for a unit test is the wiring: which options are passed, when the
 * language is registered, how the theme is applied, and that compiler errors
 * reach the model as markers.
 */

type MountArgs = {
  editor: { focus: jest.Mock; getModel: () => object | null };
  monaco: {
    editor: { setTheme: jest.Mock; setModelMarkers: jest.Mock; defineTheme: jest.Mock };
    languages: Record<string, jest.Mock | Record<string, number>>;
  };
};

const editorProps: Array<Record<string, unknown>> = [];
let lastMount: MountArgs | null = null;
/**
 * A plain array rather than a jest.fn: loader.config runs once at module
 * import, and clearAllMocks in beforeEach would erase the record before any
 * test could read it.
 */
const loaderConfigCalls: unknown[][] = [];

jest.mock("@monaco-editor/react", () => ({
  __esModule: true,
  loader: { config: (...args: unknown[]) => loaderConfigCalls.push(args) },
  default: (props: Record<string, unknown>) => {
    editorProps.push(props);
    return <div data-testid="monaco-editor" />;
  },
}));

const registerGalLanguage = jest.fn();
const registerGalCompletionProvider = jest.fn();
const registerGalHoverProvider = jest.fn();

jest.mock("@/tools/gal/lib/monaco-gal", () => {
  const actual = jest.requireActual("@/tools/gal/lib/monaco-gal");
  return {
    ...actual,
    registerGalLanguage: (...args: unknown[]) => registerGalLanguage(...args),
    registerGalCompletionProvider: (...args: unknown[]) =>
      registerGalCompletionProvider(...args),
    registerGalHoverProvider: (...args: unknown[]) => registerGalHoverProvider(...args),
  };
});

import { CodeEditor } from "@/tools/gal/components/editor/CodeEditor";
import { GAL_LANGUAGE_ID } from "@/tools/gal/lib/monaco-gal";

function fakeMountArgs(): MountArgs {
  const model = {};
  return {
    editor: { focus: jest.fn(), getModel: () => model },
    monaco: {
      editor: { setTheme: jest.fn(), setModelMarkers: jest.fn(), defineTheme: jest.fn() },
      languages: {
        register: jest.fn(),
        setMonarchTokensProvider: jest.fn(),
        setLanguageConfiguration: jest.fn(),
        registerCompletionItemProvider: jest.fn(),
        registerHoverProvider: jest.fn(),
        CompletionItemKind: { Keyword: 17, Class: 5, Variable: 4, Constant: 14 },
      },
    },
  };
}

/** Renders the editor and runs its onMount with a fake editor and monaco. */
function mountEditor(props: Partial<React.ComponentProps<typeof CodeEditor>> = {}) {
  const view = render(<CodeEditor value="GAL16V8" onChange={jest.fn()} {...props} />);
  const onMount = editorProps.at(-1)!.onMount as (e: unknown, m: unknown) => void;
  const args = fakeMountArgs();
  lastMount = args;
  act(() => {
    onMount(args.editor, args.monaco);
  });
  return { ...view, args };
}

beforeEach(() => {
  editorProps.length = 0;
  lastMount = null;
  jest.clearAllMocks();
});

describe("CodeEditor - wiring", () => {
  it("renders the editor", () => {
    render(<CodeEditor value="" onChange={jest.fn()} />);
    expect(screen.getByTestId("monaco-editor")).toBeInTheDocument();
  });

  it("serves the Monaco runtime from this origin, not a CDN", () => {
    // A CDN load is blocked by the production CSP, so this path has to point
    // at public/monaco/vs.
    expect(loaderConfigCalls).toContainEqual([{ paths: { vs: "/monaco/vs" } }]);
  });

  it("puts the editor in the GAL language", () => {
    render(<CodeEditor value="" onChange={jest.fn()} />);
    expect(editorProps.at(-1)).toMatchObject({ language: GAL_LANGUAGE_ID });
  });

  it("passes the source through as the editor's value", () => {
    render(<CodeEditor value="GAL22V10" onChange={jest.fn()} />);
    expect(editorProps.at(-1)!.value).toBe("GAL22V10");
  });

  it("reports edits to the caller", () => {
    const onChange = jest.fn();
    render(<CodeEditor value="" onChange={onChange} />);
    (editorProps.at(-1)!.onChange as (v: string | undefined) => void)("edited");
    expect(onChange).toHaveBeenCalledWith("edited");
  });

  it("ignores an undefined change, which Monaco emits while disposing", () => {
    const onChange = jest.fn();
    render(<CodeEditor value="" onChange={onChange} />);
    (editorProps.at(-1)!.onChange as (v: string | undefined) => void)(undefined);
    expect(onChange).not.toHaveBeenCalled();
  });

  it("applies the caller's extra classes to the wrapper", () => {
    const { container } = render(
      <CodeEditor value="" onChange={jest.fn()} className="custom" />
    );
    expect(container.firstChild).toHaveClass("custom");
  });
});

describe("CodeEditor - editor options", () => {
  function options() {
    render(<CodeEditor value="" onChange={jest.fn()} />);
    return editorProps.at(-1)!.options as Record<string, unknown>;
  }

  it("leaves Enter to insert a newline rather than accept a suggestion", () => {
    // With 'on', Enter accepted whatever the suggest widget had highlighted
    // instead of breaking the line - and because every equation in a .pld file
    // ends in an identifier, the widget was open essentially all the time.
    // Typing `Q0.R = C` and pressing Enter on a design declaring a `Clear` pin
    // produced `Q0.R = Clear` and no new line.
    expect(options().acceptSuggestionOnEnter).toBe("off");
  });

  it("suggests as the user types, and on the trigger characters", () => {
    expect(options().suggestOnTriggerCharacters).toBe(true);
    expect(options().quickSuggestions).toMatchObject({ other: true });
  });

  it("does not suggest inside comments", () => {
    expect(options().quickSuggestions).toMatchObject({ comments: false });
  });

  it("turns off word wrap, because column position carries meaning in a .pld", () => {
    expect(options().wordWrap).toBe("off");
  });

  it("turns off the minimap and folding, which a short source file does not need", () => {
    expect(options().minimap).toEqual({ enabled: false });
    expect(options().folding).toBe(false);
  });

  it("keeps the glyph margin, which is where error markers appear", () => {
    expect(options().glyphMargin).toBe(true);
  });

  it("relays out automatically, so the split pane can be dragged", () => {
    expect(options().automaticLayout).toBe(true);
  });
});

describe("CodeEditor - on mount", () => {
  it("registers the GAL language and both providers", () => {
    mountEditor();
    expect(registerGalLanguage).toHaveBeenCalledTimes(1);
    expect(registerGalCompletionProvider).toHaveBeenCalledTimes(1);
    expect(registerGalHoverProvider).toHaveBeenCalledTimes(1);
  });

  it("gives the completion provider a live view of the pin names", () => {
    // A callback rather than a snapshot: the names change on every compile,
    // and re-registering the provider for each would leak registrations.
    const { rerender } = render(
      <CodeEditor value="" onChange={jest.fn()} pinNames={["Clock"]} />
    );
    const onMount = editorProps.at(-1)!.onMount as (e: unknown, m: unknown) => void;
    act(() => {
      onMount(fakeMountArgs().editor, fakeMountArgs().monaco);
    });
    const getPinNames = registerGalCompletionProvider.mock.calls[0][1] as () => string[];
    expect(getPinNames()).toEqual(["Clock"]);

    rerender(<CodeEditor value="" onChange={jest.fn()} pinNames={["Data"]} />);
    expect(getPinNames()).toEqual(["Data"]);
    expect(registerGalCompletionProvider).toHaveBeenCalledTimes(1);
  });

  it("registers them once for the page, however often the editor is mounted", () => {
    // Monaco is loaded once and keeps what is registered with it; the editor
    // mounts again each time the page is come back to. Every mount registered
    // the lot again, so each suggestion and each hover was shown once more
    // per visit.
    const { monaco } = fakeMountArgs();
    const mount = (pinNames: string[]) => {
      const view = render(<CodeEditor value="" onChange={jest.fn()} pinNames={pinNames} />);
      const onMount = editorProps.at(-1)!.onMount as (e: unknown, m: unknown) => void;
      act(() => {
        onMount(fakeMountArgs().editor, monaco);
      });
      return view;
    };

    mount(["Clock"]).unmount();
    mount(["Data"]);

    expect(registerGalLanguage).toHaveBeenCalledTimes(1);
    expect(registerGalCompletionProvider).toHaveBeenCalledTimes(1);
    expect(registerGalHoverProvider).toHaveBeenCalledTimes(1);
  });

  it("gives the one completion provider the pin names of the editor now on the page", () => {
    // The provider registered by the first mount read that mount's names for good.
    const { monaco } = fakeMountArgs();
    const mount = (pinNames: string[]) => {
      const view = render(<CodeEditor value="" onChange={jest.fn()} pinNames={pinNames} />);
      const onMount = editorProps.at(-1)!.onMount as (e: unknown, m: unknown) => void;
      act(() => {
        onMount(fakeMountArgs().editor, monaco);
      });
      return view;
    };

    const first = mount(["Clock"]);
    const getPinNames = registerGalCompletionProvider.mock.calls[0][1] as () => string[];
    expect(getPinNames()).toEqual(["Clock"]);

    first.unmount();
    // No editor, no names: nothing is read from the one that has gone.
    expect(getPinNames()).toEqual([]);

    mount(["Data"]);
    expect(getPinNames()).toEqual(["Data"]);
  });

  it("applies the site theme explicitly rather than trusting the prop", () => {
    // The `theme` prop is read when the editor is created, before this
    // callback defines the theme it names, so Monaco would fall back to its
    // built-in light `vs` and never revisit it.
    const { args } = mountEditor();
    expect(args.monaco.editor.setTheme).toHaveBeenCalled();
  });

  /*
   * On a phone the focus raises the keyboard over half the page before
   * anything was touched, and the source is the half it covers.
   */
  it("leaves the focus where it is on a touch screen, which it would cover with a keyboard", () => {
    const matchMedia = window.matchMedia;
    window.matchMedia = ((query: string) => ({ ...matchMedia(query), matches: query === "(pointer: coarse)" })) as typeof window.matchMedia;
    try {
      const { args } = mountEditor();
      expect(args.editor.focus).not.toHaveBeenCalled();
    } finally {
      window.matchMedia = matchMedia;
    }
  });

  it("focuses the editor so the user can start typing", () => {
    const { args } = mountEditor();
    expect(args.editor.focus).toHaveBeenCalled();
  });
});

describe("CodeEditor - error markers", () => {
  const error = { code: 5, message: "Unexpected character", line: 3, column: 7 };

  it("pushes compiler errors to the model as markers", () => {
    const { rerender } = render(<CodeEditor value="" onChange={jest.fn()} />);
    const onMount = editorProps.at(-1)!.onMount as (e: unknown, m: unknown) => void;
    const args = fakeMountArgs();
    act(() => {
      onMount(args.editor, args.monaco);
    });
    rerender(<CodeEditor value="" onChange={jest.fn()} errors={[error]} />);

    const call = args.monaco.editor.setModelMarkers.mock.calls.at(-1)!;
    expect(call[1]).toBe("gal-compiler");
    expect(call[2]).toEqual([
      expect.objectContaining({ startLineNumber: 3, startColumn: 7, message: error.message }),
    ]);
  });

  it("marks the errors that were found before the editor mounted", () => {
    // The source of the last visit is compiled as the page loads, some time
    // before Monaco has arrived. Its errors were listed in the output, and the
    // editor showed no squiggle for them until the next edit: the markers were
    // set only when the errors changed, and by then they did not.
    const errors = [error];
    render(<CodeEditor value="" onChange={jest.fn()} errors={errors} />);
    const onMount = editorProps.at(-1)!.onMount as (e: unknown, m: unknown) => void;
    const args = fakeMountArgs();
    act(() => {
      onMount(args.editor, args.monaco);
    });

    expect(args.monaco.editor.setModelMarkers).toHaveBeenCalledTimes(1);
    const [model, owner, markers] = args.monaco.editor.setModelMarkers.mock.calls[0];
    expect(model).toBe(args.editor.getModel());
    expect(owner).toBe("gal-compiler");
    expect(markers).toEqual([expect.objectContaining({ startLineNumber: 3, startColumn: 7, message: error.message })]);
  });

  it("marks the latest of them, when they changed before the editor mounted", () => {
    const later = { code: 11, message: "Unknown pin name", line: 9, column: 2 };
    const { rerender } = render(<CodeEditor value="" onChange={jest.fn()} errors={[error]} />);
    rerender(<CodeEditor value="" onChange={jest.fn()} errors={[later]} />);
    const onMount = editorProps.at(-1)!.onMount as (e: unknown, m: unknown) => void;
    const args = fakeMountArgs();
    act(() => {
      onMount(args.editor, args.monaco);
    });

    expect(args.monaco.editor.setModelMarkers.mock.calls.at(-1)![2]).toEqual([expect.objectContaining({ startLineNumber: 9, message: later.message })]);
  });

  it("clears the markers when the errors go away", () => {
    const { rerender } = render(
      <CodeEditor value="" onChange={jest.fn()} errors={[error]} />
    );
    const onMount = editorProps.at(-1)!.onMount as (e: unknown, m: unknown) => void;
    const args = fakeMountArgs();
    act(() => {
      onMount(args.editor, args.monaco);
    });
    rerender(<CodeEditor value="" onChange={jest.fn()} errors={[]} />);
    expect(args.monaco.editor.setModelMarkers.mock.calls.at(-1)![2]).toEqual([]);
  });

  it("does nothing before the editor has mounted", () => {
    // The effect runs on the first render, when there is no model yet.
    expect(() =>
      render(<CodeEditor value="" onChange={jest.fn()} errors={[error]} />)
    ).not.toThrow();
    expect(lastMount).toBeNull();
  });
});

/*
 * An error's line was a number to read and then find. The editor shows a line
 * it is asked for.
 */
describe("CodeEditor - showing a line", () => {
  function mounted(lineCount = 12) {
    const handle: { current: { revealLine: (line: number, column?: number) => void } | null } = { current: null };
    render(<CodeEditor ref={handle} value="GAL16V8" onChange={jest.fn()} />);
    const onMount = editorProps.at(-1)!.onMount as (e: unknown, m: unknown) => void;
    const args = fakeMountArgs();
    const editor = {
      ...args.editor,
      getModel: () => ({ getLineCount: () => lineCount, getLineMaxColumn: () => 20 }),
      revealLineInCenter: jest.fn(),
      setPosition: jest.fn(),
    };
    act(() => onMount(editor, args.monaco));
    editor.focus.mockClear();
    return { handle, editor };
  }

  it("scrolls to the line, puts the cursor where the error is, and takes the focus", () => {
    const { handle, editor } = mounted();

    act(() => handle.current!.revealLine(9, 4));

    expect(editor.revealLineInCenter).toHaveBeenCalledWith(9);
    expect(editor.setPosition).toHaveBeenCalledWith({ lineNumber: 9, column: 4 });
    expect(editor.focus).toHaveBeenCalledTimes(1);
  });

  it("starts at the line's first column where none is given", () => {
    const { handle, editor } = mounted();

    act(() => handle.current!.revealLine(2));

    expect(editor.setPosition).toHaveBeenCalledWith({ lineNumber: 2, column: 1 });
  });

  it("holds the place to the lines and columns the source has", () => {
    // An error at the end of the file names the line after the last.
    const { handle, editor } = mounted(8);

    act(() => handle.current!.revealLine(40, 99));
    expect(editor.setPosition).toHaveBeenLastCalledWith({ lineNumber: 8, column: 20 });

    act(() => handle.current!.revealLine(0, 0));
    expect(editor.setPosition).toHaveBeenLastCalledWith({ lineNumber: 1, column: 1 });
  });

  it("does nothing before the editor has arrived", () => {
    const handle: { current: { revealLine: (line: number) => void } | null } = { current: null };
    render(<CodeEditor ref={handle} value="GAL16V8" onChange={jest.fn()} />);

    expect(() => handle.current!.revealLine(3)).not.toThrow();
  });
});
