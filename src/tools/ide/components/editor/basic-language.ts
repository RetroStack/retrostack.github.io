/**
 * Monaco language definitions for BASIC dialects.
 *
 * Registers Monarch tokenizer rules, completion providers with snippet
 * templates, and hover documentation for each BASIC dialect.
 */

import type { BasicDialect } from "@/tools/ide/lib/types/basic";
import { getAllDialects } from "@/tools/ide/lib/core/basic/dialects";
import { BASIC_KEYWORD_DOCS } from "./basic-docs";

let registered = false;

/**
 * Register BASIC language definitions with Monaco.
 * Call this once after Monaco is loaded.
 */
export function registerBasicLanguages(monaco: typeof import("monaco-editor")): void {
  if (registered) return;
  registered = true;

  for (const dialect of getAllDialects()) {
    registerDialectLanguage(monaco, dialect);
  }
}

function registerDialectLanguage(
  monaco: typeof import("monaco-editor"),
  dialect: BasicDialect,
): void {
  const languageId = `basic-${dialect.id}`;

  monaco.languages.register({ id: languageId });

  // Monarch tokenizer
  monaco.languages.setMonarchTokensProvider(languageId, {
    ignoreCase: true,
    defaultToken: "",
    keywords: dialect.keywords,
    functions: dialect.functions,
    tokenizer: {
      root: [
        [/^\s*\d+/, "number.line"],
        [/\bREM\b.*$/, "comment"],
        [/'.*$/, "comment"],
        [/"[^"]*"?/, "string"],
        [/[A-Z][A-Z0-9$]*\(?/, {
          cases: {
            "@keywords": "keyword",
            "@functions": "keyword.function",
            "@default": "identifier",
          },
        }],
        [/[a-zA-Z][a-zA-Z0-9]*[$%!#]?/, "identifier"],
        [/\d+\.?\d*([eE][+-]?\d+)?/, "number"],
        [/\.\d+([eE][+-]?\d+)?/, "number"],
        [/[+\-*/^<>=]/, "operator"],
        [/[(),;:]/, "delimiter"],
        [/\s+/, "white"],
      ],
    },
  });

  // Completion provider with snippets
  monaco.languages.registerCompletionItemProvider(languageId, {
    provideCompletionItems: (model, position) => {
      const word = model.getWordUntilPosition(position);
      const range = {
        startLineNumber: position.lineNumber,
        endLineNumber: position.lineNumber,
        startColumn: word.startColumn,
        endColumn: word.endColumn,
      };

      const suggestions: import("monaco-editor").languages.CompletionItem[] = [];

      // Keywords
      for (const kw of dialect.keywords) {
        const doc = BASIC_KEYWORD_DOCS[kw];
        suggestions.push({
          label: kw,
          kind: monaco.languages.CompletionItemKind.Keyword,
          insertText: kw,
          detail: doc?.syntax ?? "Keyword",
          documentation: doc?.description,
          range,
        });
      }

      // Functions
      for (const fn of dialect.functions) {
        const doc = BASIC_KEYWORD_DOCS[fn];
        suggestions.push({
          label: fn,
          kind: monaco.languages.CompletionItemKind.Function,
          insertText: fn.endsWith("(") ? fn : fn,
          detail: doc?.syntax ?? "Function",
          documentation: doc?.description,
          range,
        });
      }

      // Snippet templates
      suggestions.push(
        {
          label: "FOR...NEXT",
          kind: monaco.languages.CompletionItemKind.Snippet,
          insertText: "FOR ${1:I}=${2:1} TO ${3:10}\n${0}\nNEXT ${1:I}",
          insertTextRules: monaco.languages.CompletionItemInsertTextRule.InsertAsSnippet,
          detail: "FOR/NEXT loop",
          documentation: "Insert a FOR/NEXT loop template",
          range,
        },
        {
          label: "IF...THEN",
          kind: monaco.languages.CompletionItemKind.Snippet,
          insertText: "IF ${1:condition} THEN ${0}",
          insertTextRules: monaco.languages.CompletionItemInsertTextRule.InsertAsSnippet,
          detail: "IF/THEN conditional",
          documentation: "Insert an IF/THEN conditional",
          range,
        },
        {
          label: "IF...THEN...ELSE",
          kind: monaco.languages.CompletionItemKind.Snippet,
          insertText: "IF ${1:condition} THEN ${2:action} ELSE ${0}",
          insertTextRules: monaco.languages.CompletionItemInsertTextRule.InsertAsSnippet,
          detail: "IF/THEN/ELSE conditional",
          documentation: "Insert an IF/THEN/ELSE conditional",
          range,
        },
        {
          label: "GOSUB...RETURN",
          kind: monaco.languages.CompletionItemKind.Snippet,
          insertText: "GOSUB ${1:linenum}",
          insertTextRules: monaco.languages.CompletionItemInsertTextRule.InsertAsSnippet,
          detail: "Subroutine call",
          documentation: "Call a subroutine at given line number",
          range,
        },
        {
          label: "INPUT prompt",
          kind: monaco.languages.CompletionItemKind.Snippet,
          insertText: 'INPUT "${1:Enter value}";${0:A}',
          insertTextRules: monaco.languages.CompletionItemInsertTextRule.InsertAsSnippet,
          detail: "INPUT with prompt",
          documentation: "Read user input with a prompt string",
          range,
        },
        {
          label: "PRINT TAB",
          kind: monaco.languages.CompletionItemKind.Snippet,
          insertText: "PRINT TAB(${1:10});${0}",
          insertTextRules: monaco.languages.CompletionItemInsertTextRule.InsertAsSnippet,
          detail: "PRINT with TAB positioning",
          range,
        },
      );

      return { suggestions };
    },
  });

  // Hover provider
  monaco.languages.registerHoverProvider(languageId, {
    provideHover: (model, position) => {
      const word = model.getWordAtPosition(position);
      if (!word) return null;

      const upper = word.word.toUpperCase();
      const doc = BASIC_KEYWORD_DOCS[upper];
      if (!doc) return null;

      const range = {
        startLineNumber: position.lineNumber,
        endLineNumber: position.lineNumber,
        startColumn: word.startColumn,
        endColumn: word.endColumn,
      };

      const contents = [
        { value: `**${upper}**` },
        { value: doc.syntax ? `\`${doc.syntax}\`` : "" },
        { value: doc.description },
      ].filter((c) => c.value.length > 0);

      if (doc.example) {
        contents.push({ value: `\`\`\`basic\n${doc.example}\n\`\`\`` });
      }

      return { range, contents };
    },
  });
}

/** Get the Monaco language ID for a BASIC dialect */
export function getBasicLanguageId(dialectId: string): string {
  return `basic-${dialectId}`;
}
