/**
 * Monaco editor hover and completion providers for assembly languages.
 * Registers providers that show instruction documentation on hover
 * and offer auto-completion for mnemonics, registers, and directives.
 */

import type { Monaco } from "@monaco-editor/react";
import type * as monacoEditor from "monaco-editor";
import type { InstructionDoc } from "@/tools/ide/lib/types/cpu-definition";
import { getAllCpus } from "@/tools/ide/lib/cpu/registry";

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

/** Build a map from Monaco language ID to instruction docs, registers, directives. */
function buildLangMap() {
  const docsMap: Record<string, Record<string, InstructionDoc>> = {};
  const regsMap: Record<string, string[]> = {};
  const dirsMap: Record<string, string[]> = {};
  for (const cpu of getAllCpus()) {
    const id = cpu.monacoLanguageId;
    docsMap[id] = cpu.instructionDocs;
    regsMap[id] = cpu.monacoLanguage.registers;
    dirsMap[id] = cpu.monacoLanguage.directives;
  }
  return { docsMap, regsMap, dirsMap };
}

/** Format an InstructionDoc as a Markdown string for hover / documentation. */
function formatDocMarkdown(doc: InstructionDoc): string {
  const lines: string[] = [];
  lines.push(`**${doc.mnemonic}** \u2014 ${doc.description}`);
  lines.push("");
  lines.push(`**Syntax:** \`${doc.syntax}\``);
  if (doc.flags) {
    lines.push(`**Flags:** ${doc.flags}`);
  }
  if (doc.cycles) {
    lines.push(`**Cycles:** ${doc.cycles}`);
  }
  if (doc.bytes) {
    lines.push(`**Bytes:** ${doc.bytes}`);
  }
  if (doc.example) {
    lines.push("");
    lines.push("```asm");
    lines.push(doc.example);
    lines.push("```");
  }
  return lines.join("\n");
}

// ---------------------------------------------------------------------------
// Hover Provider
// ---------------------------------------------------------------------------

// Monaco keeps providers for the life of the page, and MonacoEditor registers them on
// every mount (a View-menu toggle remounts it). Register each kind once per language.
const registeredProviders = new Set<string>();

function claimRegistration(kind: string, languageId: string): boolean {
  const key = `${kind}:${languageId}`;
  if (registeredProviders.has(key)) return false;
  registeredProviders.add(key);
  return true;
}

/** Test seam: forget every registration so a fresh fake Monaco starts clean. */
export function resetProviderRegistrations(): void {
  registeredProviders.clear();
}

/**
 * Register a hover provider for the given assembly language.
 * When the user hovers over an instruction mnemonic the provider shows
 * a rich tooltip with syntax, flags, cycle count, and an example.
 */
export function registerHoverProvider(
  monaco: Monaco,
  languageId: string,
): void {
  if (!claimRegistration("hover", languageId)) return;
  const { docsMap } = buildLangMap();
  monaco.languages.registerHoverProvider(languageId, {
    provideHover(model: monacoEditor.editor.ITextModel, position: monacoEditor.Position) {
      const word = model.getWordAtPosition(position);
      if (!word) return null;

      const token = word.word.toUpperCase();
      const docs = docsMap[languageId] ?? {};
      const doc = docs[token];
      if (!doc) return null;

      return {
        range: new monaco.Range(
          position.lineNumber,
          word.startColumn,
          position.lineNumber,
          word.endColumn,
        ),
        contents: [
          { value: formatDocMarkdown(doc) },
        ],
      };
    },
  });
}

// ---------------------------------------------------------------------------
// Completion Provider
// ---------------------------------------------------------------------------

/**
 * Register a completion provider for the given assembly language.
 * Suggests instruction mnemonics, CPU registers, and assembler directives.
 */
export function registerCompletionProvider(
  monaco: Monaco,
  languageId: string,
): void {
  if (!claimRegistration("completion", languageId)) return;
  const { docsMap, regsMap, dirsMap } = buildLangMap();
  monaco.languages.registerCompletionItemProvider(languageId, {
    triggerCharacters: "abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ".split(
      "",
    ),

    provideCompletionItems(model: monacoEditor.editor.ITextModel, position: monacoEditor.Position) {
      const word = model.getWordUntilPosition(position);
      const range = new monaco.Range(
        position.lineNumber,
        word.startColumn,
        position.lineNumber,
        word.endColumn,
      );

      const suggestions: import("monaco-editor").languages.CompletionItem[] =
        [];

      // --- Instruction mnemonics ---
      const docs = docsMap[languageId] ?? {};
      for (const [mnemonic, doc] of Object.entries(docs)) {
        suggestions.push({
          label: mnemonic,
          kind: monaco.languages.CompletionItemKind.Keyword,
          detail: doc.description,
          documentation: {
            value: formatDocMarkdown(doc),
          },
          insertText: mnemonic,
          range,
        } as import("monaco-editor").languages.CompletionItem);
      }

      // --- Registers ---
      const registers = regsMap[languageId] ?? [];
      for (const reg of registers) {
        suggestions.push({
          label: reg,
          kind: monaco.languages.CompletionItemKind.Variable,
          detail: `Register ${reg}`,
          insertText: reg,
          range,
        } as import("monaco-editor").languages.CompletionItem);
      }

      // --- Directives ---
      const directives = dirsMap[languageId] ?? [];
      for (const dir of directives) {
        suggestions.push({
          label: dir,
          kind: monaco.languages.CompletionItemKind.Keyword,
          detail: `Directive ${dir}`,
          insertText: dir,
          range,
        } as import("monaco-editor").languages.CompletionItem);
      }

      return { suggestions };
    },
  });
}

// ---------------------------------------------------------------------------
// Formatting Provider
// ---------------------------------------------------------------------------

/** Register a whole-document formatting provider backed by `format`, once per language. */
export function registerFormattingProvider(
  monaco: Monaco,
  languageId: string,
  format: (source: string) => string,
): void {
  if (!claimRegistration("formatting", languageId)) return;
  monaco.languages.registerDocumentFormattingEditProvider(languageId, {
    provideDocumentFormattingEdits(model: monacoEditor.editor.ITextModel) {
      return [{ range: model.getFullModelRange(), text: format(model.getValue()) }];
    },
  });
}
