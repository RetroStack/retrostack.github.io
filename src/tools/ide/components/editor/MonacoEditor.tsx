"use client";

import { useRef, useCallback, useEffect } from "react";
import dynamic from "next/dynamic";
import type { OnMount, Monaco } from "@monaco-editor/react";
import type * as monaco from "monaco-editor";
import { useEditorStore } from "@/tools/ide/store/editor-store";
import { useEmulatorStore } from "@/tools/ide/store/emulator-store";
import { useDebuggerStore } from "@/tools/ide/store/debugger-store";
import { useActionsStore } from "@/tools/ide/store/actions-store";
import { getAllCpus, getCpu } from "@/tools/ide/lib/cpu/registry";
import { registerAllCpus } from "@/tools/ide/lib/cpu/register-all";
import { hexByte, hexWord } from "@/tools/ide/lib/hex";
import { registerBasicLanguages, getBasicLanguageId } from "./basic-language";
import { useDisplayStore } from "@/tools/ide/store/display-store";
import { decorationsNeedUpdate } from "./decoration-gate";
import { editorModelPath } from "./model-path";
import { useResolvedTheme } from "@/core/hooks/useResolvedTheme";
import { defineRetroMonacoThemes, monacoThemeFor, RETRO_DARK_THEME } from "@/core/lib/monaco/themes";

registerAllCpus();

const Editor = dynamic(
  () =>
    import("@monaco-editor/react").then((m) => {
      // Point the AMD loader at our own copy (see scripts/copy-monaco.mjs). Without this
      // it fetches Monaco from cdn.jsdelivr.net, so the editor does not work offline or
      // under a strict CSP, and its version drifts with the loader's own dependency range.
      //
      // Configured here rather than at module scope on purpose: `loader` must be reached
      // through @monaco-editor/react (it is only a transitive dependency), and importing
      // it eagerly would defeat the ssr:false split. This factory runs before <Editor>
      // mounts and calls loader.init(), which is the ordering that matters.
      m.loader.config({ paths: { vs: "/monaco/vs" } });
      return m.default;
    }),
  {
    ssr: false,
    loading: () => (
      <div className="flex items-center justify-center h-full bg-retro-navy/50 text-text-muted">
        Loading editor...
      </div>
    ),
  },
);

/** Register assembly language definitions for all supported CPUs */
function registerLanguages(monaco: Monaco) {
  for (const cpu of getAllCpus()) {
    const langId = cpu.monacoLanguageId;
    if (monaco.languages.getLanguages().some((l: { id: string }) => l.id === langId)) {
      continue;
    }
    monaco.languages.register({ id: langId });
    monaco.languages.setMonarchTokensProvider(langId, {
      ignoreCase: true,
      keywords: cpu.monacoLanguage.keywords,
      registers: cpu.monacoLanguage.registers,
      directives: cpu.monacoLanguage.directives,
      tokenizer: cpu.monacoLanguage.tokenizer,
    } as monaco.languages.IMonarchLanguage);
  }
}

/** Map CPU type to Monaco language id */
function cpuToLanguage(cpu: string): string {
  try {
    return getCpu(cpu).monacoLanguageId;
  } catch {
    return "z80asm";
  }
}

/** Build a map from address → source line from the sourceMap */
function buildAddressToLineMap(
  sourceMap: { line: number; address: number }[]
): Map<number, number> {
  const map = new Map<number, number>();
  for (const entry of sourceMap) {
    map.set(entry.address, entry.line);
  }
  return map;
}

/** Format a number as 0xHH or 0xHHHH */
function hex(value: number): string {
  if (value <= 0xff) return `0x${hexByte(value)}`;
  return `0x${hexWord(value)}`;
}

/** Known register names for inline value display */
const REGISTER_NAMES_8 = ["A", "B", "C", "D", "E", "H", "L", "F"];
const REGISTER_NAMES_16 = ["BC", "DE", "HL", "IX", "IY", "SP"];

/** Inject CSS for breakpoint/debug decorations once */
function injectDecorationStyles() {
  const styleId = "monaco-debug-decorations";
  if (document.getElementById(styleId)) return;
  const style = document.createElement("style");
  style.id = styleId;
  style.textContent = `
    .breakpoint-glyph {
      cursor: pointer;
    }
    .breakpoint-glyph::before {
      content: "";
      display: block;
      width: 10px;
      height: 10px;
      border-radius: 50%;
      background: var(--status-error);
      margin: 4px 0 0 4px;
    }
    .breakpoint-conditional-glyph {
      cursor: pointer;
    }
    .breakpoint-conditional-glyph::before {
      content: "";
      display: block;
      width: 10px;
      height: 10px;
      border-radius: 50%;
      background: var(--status-warn);
      margin: 4px 0 0 4px;
    }
    .current-pc-glyph::before {
      content: "\\25B6";
      color: var(--status-warn);
      font-size: 12px;
      margin-left: 2px;
    }
    .current-pc-line {
      background: color-mix(in srgb, var(--status-warn) 15%, transparent) !important;
    }
    .inline-register-values {
      color: var(--status-ok) !important;
      font-style: italic;
      opacity: 0.85;
    }
  `;
  document.head.appendChild(style);
}

export default function MonacoEditor() {
  const editorRef = useRef<monaco.editor.IStandaloneCodeEditor | null>(null);
  const monacoRef = useRef<Monaco | null>(null);
  const cleanupRef = useRef<(() => void) | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const resolvedTheme = useResolvedTheme();
  const monacoTheme = monacoThemeFor(resolvedTheme);
  const { source, cpu, errors, setSource } = useEditorStore();
  const editorMode = useEditorStore((s) => s.editorMode);
  const basicSource = useEditorStore((s) => s.basicSource);
  const basicErrors = useEditorStore((s) => s.basicErrors);
  const fontSize = useDisplayStore((s) => s.fontSize);
  const basicDialect = useEditorStore((s) => s.basicDialect);
  const setBasicSource = useEditorStore((s) => s.setBasicSource);
  const machineId = useEditorStore((s) => s.machineId);
  const projectFile = useEditorStore((s) => s.projectFile);
  // One Monaco model, and so one undo history, per buffer.
  const modelPath = editorModelPath({ machineId, editorMode, projectFile });

  /**
   * Keep Monaco's theme in step with the site's, in either mount order.
   *
   * The editor and the theme settle independently: `useResolvedTheme` corrects
   * itself in an effect after the first render, while Monaco mounts whenever its
   * chunk finishes loading. Whichever happens second has to do the applying, so
   * the theme is both pushed here (for an editor that already exists) and
   * pulled from the ref in `handleMount` (for one that does not yet).
   */
  const monacoThemeRef = useRef(RETRO_DARK_THEME);
  useEffect(() => {
    monacoThemeRef.current = monacoTheme;
    monacoRef.current?.editor.setTheme(monacoTheme);
  }, [monacoTheme]);

  const handleMount: OnMount = useCallback(
    (editor, monaco) => {
      editorRef.current = editor;
      monacoRef.current = monaco;
      registerLanguages(monaco);
      registerBasicLanguages(monaco);
      injectDecorationStyles();

      // Register hover and completion providers
      import("./editor-providers").then(({ registerHoverProvider, registerCompletionProvider }) => {
        for (const cpuDef of getAllCpus()) {
          registerHoverProvider(monaco, cpuDef.monacoLanguageId);
          registerCompletionProvider(monaco, cpuDef.monacoLanguageId);
        }
      });

      // Monaco keeps its own theme registry and cannot read the site's CSS
      // custom properties, so both palettes are registered here.
      //
      // Applied explicitly rather than left to the `theme` prop: the prop is
      // read when the editor is created, which is before this callback has
      // defined the theme it names, so Monaco falls back to its built-in light
      // `vs` and never revisits the decision - the prop's value has not changed,
      // so nothing re-applies it. That put a white editor in the middle of the
      // dark IDE.
      defineRetroMonacoThemes(monaco);
      monaco.editor.setTheme(monacoThemeRef.current);

      editor.updateOptions({
        fontSize: 14,
        fontFamily: "'JetBrains Mono', 'Fira Code', 'Consolas', monospace",
        minimap: { enabled: false },
        lineNumbers: "on",
        glyphMargin: true,
        folding: false,
        renderLineHighlight: "line",
        scrollBeyondLastLine: false,
        automaticLayout: true,
        tabSize: 8,
        insertSpaces: true,
      });

      // Register formatting provider for assembly languages
      Promise.all([import("@/tools/ide/lib/core/assembler/formatter"), import("./editor-providers")]).then(
        ([{ formatAssembly }, { registerFormattingProvider }]) => {
          for (const cpuDef of getAllCpus()) {
            registerFormattingProvider(monaco, cpuDef.monacoLanguageId, formatAssembly);
          }
        },
      );

      // --- Gutter click: toggle breakpoint ---
      editor.onMouseDown((e) => {
        const targetType = e.target.type;
        if (
          targetType === monaco.editor.MouseTargetType.GUTTER_GLYPH_MARGIN ||
          targetType === monaco.editor.MouseTargetType.GUTTER_LINE_NUMBERS ||
          targetType === monaco.editor.MouseTargetType.GUTTER_LINE_DECORATIONS
        ) {
          const lineNumber =
            e.target.position?.lineNumber ??
            e.target.range?.startLineNumber;
          if (!lineNumber) return;
          if (e.event.rightButton) return;

          useDebuggerStore.getState().toggleBreakpointAtLine(lineNumber);
        }
      });

      // --- Context menu for conditional breakpoints ---
      editor.addAction({
        id: "add-conditional-breakpoint",
        label: "Add/Edit Conditional Breakpoint...",
        contextMenuGroupId: "debug",
        contextMenuOrder: 1,
        run: (ed) => {
          const position = ed.getPosition();
          if (!position) return;
          const lineNumber = position.lineNumber;

          const debugStore = useDebuggerStore.getState();
          const existing = debugStore.breakpoints.find((bp) => bp.line === lineNumber);
          const currentCondition = existing?.condition ?? "";

          const condition = prompt(
            "Breakpoint condition (e.g. A = 0xFF, HL >= 0x4000, B != 0):",
            currentCondition
          );
          if (condition === null) return; // cancelled

          if (existing) {
            debugStore.setConditionAtLine(lineNumber, condition);
          } else {
            debugStore.addBreakpointAtLine(lineNumber, condition || undefined);
          }
        },
      });

      // Run to Cursor
      editor.addAction({
        id: "run-to-cursor",
        label: "Run to Cursor",
        contextMenuGroupId: "debug",
        contextMenuOrder: 2,
        run: (ed) => {
          const pos = ed.getPosition();
          if (!pos) return;
          // Add temporary breakpoint at this line and run
          const debugStore = useDebuggerStore.getState();
          const existing = debugStore.breakpoints.find((bp) => bp.line === pos.lineNumber);
          if (!existing) {
            debugStore.addBreakpointAtLine(pos.lineNumber);
          }
          useActionsStore.getState().onRun?.();
        },
      });

      // Go to Definition (find label)
      editor.addAction({
        id: "go-to-definition",
        label: "Go to Definition",
        contextMenuGroupId: "navigation",
        contextMenuOrder: 1,
        keybindings: [monaco.KeyMod.CtrlCmd | monaco.KeyCode.F12],
        run: (ed) => {
          const pos = ed.getPosition();
          if (!pos) return;
          const model = ed.getModel();
          if (!model) return;
          const word = model.getWordAtPosition(pos);
          if (!word) return;
          const label = word.word;
          // Search for label definition in source
          const lineCount = model.getLineCount();
          for (let i = 1; i <= lineCount; i++) {
            const lineContent = model.getLineContent(i);
            if (new RegExp(`^${label}\\s*:`, "i").test(lineContent.trim()) ||
                new RegExp(`^${label}\\s+`, "i").test(lineContent.trim())) {
              ed.revealLineInCenter(i);
              ed.setPosition({ lineNumber: i, column: 1 });
              return;
            }
          }
        },
      });

      // --- BASIC line number auto-increment on Enter ---
      editor.addAction({
        id: "basic-auto-line-number",
        label: "Insert BASIC Line Number",
        keybindings: [monaco.KeyCode.Enter],
        precondition: undefined,
        run: (ed) => {
          const mode = useEditorStore.getState().editorMode;
          if (mode !== "basic") {
            // Normal Enter behavior for assembly mode
            ed.trigger("keyboard", "type", { text: "\n" });
            return;
          }
          const position = ed.getPosition();
          if (!position) {
            ed.trigger("keyboard", "type", { text: "\n" });
            return;
          }
          const model = ed.getModel();
          if (!model) {
            ed.trigger("keyboard", "type", { text: "\n" });
            return;
          }
          // Get current line text and extract line number
          const currentLine = model.getLineContent(position.lineNumber);
          const match = currentLine.match(/^\s*(\d+)/);
          if (match) {
            const currentNum = parseInt(match[1], 10);
            const nextNum = currentNum + 10;
            ed.trigger("keyboard", "type", { text: `\n${nextNum} ` });
          } else {
            ed.trigger("keyboard", "type", { text: "\n" });
          }
        },
      });

      // --- Decoration management (inside handleMount so editor is available) ---
      const decorationCollection = editor.createDecorationsCollection([]);

      function updateDecorations() {
        const model = editor.getModel();
        if (!model) return;

        const assemblyResult = useEditorStore.getState().assemblyResult;
        const breakpoints = useDebuggerStore.getState().breakpoints;
        const runState = useEmulatorStore.getState().runState;
        const cpuState = useEmulatorStore.getState().cpuState;

        const newDecorations: monaco.editor.IModelDeltaDecoration[] = [];

        // Build address-to-line map from sourceMap
        const addrToLine = assemblyResult?.sourceMap
          ? buildAddressToLineMap(assemblyResult.sourceMap)
          : new Map<number, number>();

        // Breakpoint decorations (keyed by line number — skip address-only breakpoints)
        for (const bp of breakpoints) {
          if (!bp.enabled || bp.line === undefined) continue;

          const isConditional = !!bp.condition;
          newDecorations.push({
            range: new monaco.Range(bp.line, 1, bp.line, 1),
            options: {
              isWholeLine: false,
              glyphMarginClassName: isConditional
                ? "breakpoint-conditional-glyph"
                : "breakpoint-glyph",
              glyphMarginHoverMessage: isConditional
                ? { value: `Breakpoint: ${bp.condition}` }
                : { value: "Breakpoint" },
            },
          });
        }

        // Current PC highlight + inline register values (when paused)
        const isPaused = runState === "paused" || runState === "stepping";
        if (isPaused && cpuState && typeof cpuState.pc === "number") {
          const pcLine = addrToLine.get(cpuState.pc as number);
          if (pcLine) {
            // Yellow background highlight for current PC line
            newDecorations.push({
              range: new monaco.Range(pcLine, 1, pcLine, 1),
              options: {
                isWholeLine: true,
                className: "current-pc-line",
                glyphMarginClassName: "current-pc-glyph",
              },
            });

            // Inline register values on the current PC line
            const lineContent = model.getLineContent(pcLine);
            const referencedRegs = findReferencedRegisters(lineContent);

            if (referencedRegs.length > 0) {
              const valueStr = referencedRegs
                .map((reg) => {
                  const val = getRegValue(reg, cpuState);
                  return val !== null ? `${reg}=${hex(val)}` : null;
                })
                .filter(Boolean)
                .join("  ");

              if (valueStr) {
                newDecorations.push({
                  range: new monaco.Range(pcLine, model.getLineMaxColumn(pcLine), pcLine, model.getLineMaxColumn(pcLine)),
                  options: {
                    after: {
                      content: `  // ${valueStr}`,
                      inlineClassName: "inline-register-values",
                    },
                  },
                });
              }
            }
          }
        }

        decorationCollection.set(newDecorations);
      }

      // Subscribe to store changes for live decoration updates. The emulator store changes
      // every frame while running; only transitions and paused-state snapshots matter.
      const unsubDebugger = useDebuggerStore.subscribe(() => updateDecorations());
      let prevEmulator = {
        runState: useEmulatorStore.getState().runState,
        cpuState: useEmulatorStore.getState().cpuState,
      };
      const unsubEmulator = useEmulatorStore.subscribe((state) => {
        const next = { runState: state.runState, cpuState: state.cpuState };
        if (!decorationsNeedUpdate(prevEmulator, next)) return;
        prevEmulator = next;
        updateDecorations();
      });
      const unsubEditor = useEditorStore.subscribe(() => updateDecorations());
      // Monaco drops this editor's decorations from a model it stops showing,
      // so the buffer that comes into view starts with none until they are redrawn.
      const modelChange = editor.onDidChangeModel(() => updateDecorations());

      // Initial decoration pass
      updateDecorations();

      // Store cleanup for when component unmounts
      cleanupRef.current = () => {
        unsubDebugger();
        unsubEmulator();
        unsubEditor();
        modelChange.dispose();
      };
    },
    []
  );

  // Cleanup subscriptions on unmount
  useEffect(() => {
    return () => {
      cleanupRef.current?.();
    };
  }, []);

  // ResizeObserver to trigger editor.layout() when container resizes
  useEffect(() => {
    const container = containerRef.current;
    const editor = editorRef.current;
    if (!container) return;

    const observer = new ResizeObserver(() => {
      editor?.layout();
    });
    observer.observe(container);
    return () => observer.disconnect();
  }, []);

  // Update error markers
  useEffect(() => {
    const editor = editorRef.current;
    const monaco = monacoRef.current;
    if (!editor || !monaco) return;

    const model = editor.getModel();
    if (!model) return;

    const activeErrors = editorMode === "basic" ? basicErrors : errors;
    const markers: monaco.editor.IMarkerData[] = activeErrors.map((err) => ({
      severity:
        err.severity === "error"
          ? monaco.MarkerSeverity.Error
          : monaco.MarkerSeverity.Warning,
      message: err.message,
      startLineNumber: err.line,
      startColumn: err.col ?? 1,
      endLineNumber: err.line,
      endColumn: err.col ? err.col + 10 : 1000,
    }));

    monaco.editor.setModelMarkers(model, "assembler", markers);
    // `modelPath`: markers belong to a model, so a buffer coming into view is given its own.
  }, [errors, basicErrors, editorMode, modelPath]);

  // Update language when CPU changes
  useEffect(() => {
    const editor = editorRef.current;
    const monaco = monacoRef.current;
    if (!editor || !monaco) return;

    const model = editor.getModel();
    if (model) {
      monaco.editor.setModelLanguage(model, cpuToLanguage(cpu));
    }
  }, [cpu]);

  return (
    <div ref={containerRef} className="h-full w-full">
      <Editor
        // Both modes are controlled. Assembly mode used to pass `undefined` here and
        // hand-roll the sync with model.setValue(), which bypasses the library's
        // preventTriggerChangeEvent guard — so every programmatic load (example, saved
        // file, machine switch) echoed back through onChange as if the user had typed it,
        // marking the buffer dirty and, 500ms later, overwriting the target machine's
        // stored program. Controlled value also preserves undo and cursor position,
        // because the library uses executeEdits rather than setValue.
        //
        // `path` gives each buffer its own model. With one model for all of them,
        // that executeEdits was how another buffer's text arrived - as an edit,
        // which the next Ctrl+Z undid into the wrong buffer.
        path={modelPath}
        value={editorMode === "basic" ? basicSource : source}
        onChange={(value) => {
          if (editorMode === "basic") {
            setBasicSource(value ?? "");
          } else {
            setSource(value ?? "");
          }
        }}
        onMount={handleMount}
        language={
          editorMode === "basic"
            ? getBasicLanguageId(basicDialect ?? "trs80-l2")
            : cpuToLanguage(cpu)
        }
        theme={monacoTheme}
        options={{
          fontSize,
          minimap: { enabled: false },
          automaticLayout: true,
          glyphMargin: true,
        }}
      />
    </div>
  );
}

/** Scan a source line for referenced register names */
function findReferencedRegisters(line: string): string[] {
  const found: string[] = [];
  const upper = line.toUpperCase();
  // Strip comments
  const commentIdx = upper.indexOf(";");
  const code = commentIdx >= 0 ? upper.substring(0, commentIdx) : upper;

  // Check 16-bit pairs first (to avoid matching B from BC separately)
  for (const reg of REGISTER_NAMES_16) {
    if (new RegExp(`\\b${reg}\\b`).test(code)) {
      found.push(reg);
    }
  }
  // Check 8-bit registers, skip if part of a 16-bit pair already found
  for (const reg of REGISTER_NAMES_8) {
    const inPair = found.some((p) => p.includes(reg));
    if (inPair) continue;
    if (new RegExp(`\\b${reg}\\b`).test(code)) {
      found.push(reg);
    }
  }
  return found;
}

/** Get register value from cpuState */
function getRegValue(reg: string, cpuState: Record<string, unknown>): number | null {
  const key = reg.toLowerCase();
  const direct = cpuState[key];
  if (typeof direct === "number") return direct;

  // Build 16-bit pair from 8-bit
  const pairs: Record<string, [string, string]> = {
    bc: ["b", "c"],
    de: ["d", "e"],
    hl: ["h", "l"],
    ix: ["ixh", "ixl"],
    iy: ["iyh", "iyl"],
  };
  const pair = pairs[key];
  if (pair) {
    const hi = cpuState[pair[0]];
    const lo = cpuState[pair[1]];
    if (typeof hi === "number" && typeof lo === "number") {
      return ((hi << 8) | lo) & 0xffff;
    }
  }
  return null;
}
