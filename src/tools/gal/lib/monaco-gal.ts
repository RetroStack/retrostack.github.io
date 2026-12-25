/**
 * Monaco Editor GAL Language Configuration
 * =========================================
 *
 * This file defines the GAL assembly language for the Monaco editor,
 * providing:
 *
 * 1. SYNTAX HIGHLIGHTING
 *    Colors different parts of the code for readability
 *
 * 2. AUTOCOMPLETE
 *    Suggests GAL types, suffixes, and pin names
 *
 * 3. ERROR MARKERS
 *    Displays red squiggles under errors with hover tooltips
 *
 * MONARCH TOKENIZER
 * -----------------
 * Monaco uses a tokenizer called Monarch for syntax highlighting.
 * It's a declarative way to define lexical rules using regular expressions.
 */

import type * as Monaco from 'monaco-editor';
import { GAL_TYPES, type CompilerError } from '@/tools/gal/lib/compiler/types';

/**
 * GAL language ID for Monaco.
 */
export const GAL_LANGUAGE_ID = 'gal';

/**
 * Register the GAL language with Monaco.
 */
export function registerGalLanguage(monaco: typeof Monaco): void {
  // Register language
  monaco.languages.register({
    id: GAL_LANGUAGE_ID,
    extensions: ['.pld', '.gal'],
    aliases: ['GAL', 'gal', 'PLD'],
    mimetypes: ['text/x-gal'],
  });

  // Set language configuration (brackets, comments, etc.)
  monaco.languages.setLanguageConfiguration(GAL_LANGUAGE_ID, {
    comments: {
      lineComment: ';',
    },
    brackets: [],  // GAL doesn't use brackets
    autoClosingPairs: [],
    surroundingPairs: [],
    wordPattern: /[a-zA-Z_][a-zA-Z0-9_]*/,
  });

  // Set Monarch tokenizer for syntax highlighting
  monaco.languages.setMonarchTokensProvider(GAL_LANGUAGE_ID, {
    // As the compiler reads a source: gal16v8, gnd and .r are the keywords
    // and the suffix they spell, and were left uncoloured.
    ignoreCase: true,

    // GAL keywords
    keywords: [
      ...GAL_TYPES,
      'DESCRIPTION', 'NC', 'GND', 'VCC', 'AR', 'SP',
    ],

    // Suffix keywords
    suffixes: ['T', 'R', 'E', 'CLK', 'ARST', 'APRST'],

    // Operators
    operators: ['=', '*', '+', '/', '&', '#', '!'],

    // Tokenizer rules
    tokenizer: {
      root: [
        // GAL type declaration (must be at start of file/line)
        [/GAL(16V8|20V8|22V10|20RA10)/, 'keyword.galtype'],

        // DESCRIPTION keyword: the compiler reads nothing after it, so the
        // rest of the file is prose. It was coloured as code, with any word
        // of it that spelled a keyword picked out.
        [/\bDESCRIPTION\b/, { token: 'keyword.description', next: '@description' }],

        // Special pins
        [/\bNC\b/, 'keyword.nc'],
        [/\bGND\b/, 'keyword.power'],
        [/\bVCC\b/, 'keyword.power'],

        // AR and SP (GAL22V10 keywords)
        [/\bAR\b/, 'keyword.control'],
        [/\bSP\b/, 'keyword.control'],

        // Suffixes after dot
        [/\.(T|R|E|CLK|ARST|APRST)/, 'keyword.suffix'],

        // Comments (semicolon to end of line)
        [/;.*$/, 'comment'],

        // Negated pin names
        [/[\/!][A-Za-z_][A-Za-z0-9_]*/, 'variable.negated'],

        // Regular identifiers (pin names)
        [/[A-Za-z_][A-Za-z0-9_]*/, 'identifier'],

        // Numbers
        [/\d+/, 'number'],

        // Operators
        [/[=*+&#!\/]/, 'operator'],

        // Whitespace
        [/\s+/, 'white'],
      ],

      // After DESCRIPTION, to the end of the file
      description: [[/.+/, 'comment']],
    },
  } as Monaco.languages.IMonarchLanguage);
}

/**
 * Monaco is loaded once and keeps a language and its providers for the life
 * of the page, while the editor component mounts again each time the page is
 * come back to. Every mount used to register the lot again: each suggestion
 * and each hover was shown once more per visit, by providers that still read
 * the pin names of an editor long gone. So the first editor to mount claims
 * the registration for its Monaco, and the completion provider reads the pin
 * names through `galPinNames`, which each mount points at itself.
 */
const registeredWith = new WeakSet<object>();

/** True the first time it is asked about this Monaco, when the caller is to register; false after. */
export function claimGalRegistration(monaco: object): boolean {
  if (registeredWith.has(monaco)) return false;
  registeredWith.add(monaco);
  return true;
}

let pinNameSource: () => string[] = () => [];

/** The pin names of the editor now on the page; none when there is no editor. */
export const galPinNames = (): string[] => pinNameSource();

/** Points `galPinNames` at the editor that is mounting; the function returned lets go of it again. */
export function setGalPinNameSource(source: () => string[]): () => void {
  pinNameSource = source;
  return () => {
    if (pinNameSource === source) pinNameSource = () => [];
  };
}

/**
 * Register autocomplete provider for GAL language.
 */
export function registerGalCompletionProvider(
  monaco: typeof Monaco,
  getPinNames: () => string[]
): Monaco.IDisposable {
  return monaco.languages.registerCompletionItemProvider(GAL_LANGUAGE_ID, {
    triggerCharacters: ['.', '/'],

    provideCompletionItems(model, position) {
      const word = model.getWordUntilPosition(position);
      const range: Monaco.IRange = {
        startLineNumber: position.lineNumber,
        endLineNumber: position.lineNumber,
        startColumn: word.startColumn,
        endColumn: word.endColumn,
      };

      // What stands before the word being typed. Before the cursor itself
      // stands the dot only until the first letter of a suffix is typed:
      // asked for after "Y.CL", pin names were offered.
      const lineContent = model.getLineContent(position.lineNumber);
      const charBefore = lineContent[word.startColumn - 2];

      const suggestions: Monaco.languages.CompletionItem[] = [];

      // After a dot, suggest suffixes
      if (charBefore === '.') {
        const suffixes = ['T', 'R', 'E', 'CLK', 'ARST', 'APRST'];
        for (const suffix of suffixes) {
          suggestions.push({
            label: suffix,
            kind: monaco.languages.CompletionItemKind.Keyword,
            insertText: suffix,
            range,
            detail: getSuffixDescription(suffix) ?? undefined,
          });
        }
        return { suggestions };
      }

      // At start of file, suggest GAL types
      if (position.lineNumber === 1 && word.startColumn === 1) {
        for (const galType of GAL_TYPES) {
          suggestions.push({
            label: galType,
            kind: monaco.languages.CompletionItemKind.Class,
            insertText: galType,
            range,
            detail: getGalTypeDescription(galType) ?? undefined,
          });
        }
        return { suggestions };
      }

      // Suggest pin names
      const pinNames = getPinNames();
      for (const name of pinNames) {
        suggestions.push({
          label: name,
          kind: monaco.languages.CompletionItemKind.Variable,
          insertText: name,
          range,
        });
      }

      // Add special keywords
      const keywords = [
        { label: 'GND', kind: monaco.languages.CompletionItemKind.Constant, detail: 'Ground (0V)' },
        { label: 'VCC', kind: monaco.languages.CompletionItemKind.Constant, detail: 'Supply voltage (+5V)' },
        { label: 'NC', kind: monaco.languages.CompletionItemKind.Constant, detail: 'Not Connected' },
      ];

      // Only add AR/SP for line numbers > 4 (after pin declarations)
      if (position.lineNumber > 4) {
        keywords.push(
          { label: 'AR', kind: monaco.languages.CompletionItemKind.Keyword, detail: 'Asynchronous Reset (GAL22V10)' },
          { label: 'SP', kind: monaco.languages.CompletionItemKind.Keyword, detail: 'Synchronous Preset (GAL22V10)' },
          { label: 'DESCRIPTION', kind: monaco.languages.CompletionItemKind.Keyword, detail: 'Start comment section' }
        );
      }

      for (const kw of keywords) {
        suggestions.push({
          label: kw.label,
          kind: kw.kind,
          insertText: kw.label,
          range,
          detail: kw.detail,
        });
      }

      return { suggestions };
    },
  });
}

/**
 * Register hover provider for GAL language.
 */
export function registerGalHoverProvider(
  monaco: typeof Monaco
): Monaco.IDisposable {
  return monaco.languages.registerHoverProvider(GAL_LANGUAGE_ID, {
    provideHover(model, position) {
      const word = model.getWordAtPosition(position);
      if (!word) return null;

      const text = word.word.toUpperCase();

      // GAL types
      const galTypeInfo = getGalTypeDescription(text);
      if (galTypeInfo) {
        return {
          contents: [{ value: `**${text}**\n\n${galTypeInfo}` }],
        };
      }

      // Suffixes (check for preceding dot)
      const lineContent = model.getLineContent(position.lineNumber);
      if (lineContent[word.startColumn - 2] === '.') {
        const suffixInfo = getSuffixDescription(text);
        if (suffixInfo) {
          return {
            contents: [{ value: `**.${text}**\n\n${suffixInfo}` }],
          };
        }
      }

      // Special keywords
      const keywordInfo: Record<string, string> = {
        GND: 'Ground reference (0V). Used as constant low.',
        VCC: 'Supply voltage (+5V). Used as constant high.',
        NC: 'Not Connected - pin is unused.',
        AR: 'Asynchronous Reset (GAL22V10 only). Resets all registered outputs to 0.',
        SP: 'Synchronous Preset (GAL22V10 only). Sets all registered outputs to 1 on clock edge.',
        DESCRIPTION: 'Marks the start of the comment/documentation section. Everything after this is ignored.',
      };

      if (keywordInfo[text]) {
        return {
          contents: [{ value: `**${text}**\n\n${keywordInfo[text]}` }],
        };
      }

      return null;
    },
  });
}

/**
 * Convert compiler errors to Monaco markers.
 */
export function errorsToMarkers(
  errors: CompilerError[]
): Monaco.editor.IMarkerData[] {
  return errors.map((err) => ({
    severity: 8, // MarkerSeverity.Error
    startLineNumber: err.line,
    startColumn: err.column,
    endLineNumber: err.line,
    endColumn: err.column + (err.length ?? 1),
    message: err.message,
    source: 'GAL Compiler',
  }));
}

/**
 * Get description for a GAL type.
 */
function getGalTypeDescription(galType: string): string | null {
  const descriptions: Record<string, string> = {
    GAL16V8:
      '20-pin GAL with 8 Output Logic Macro Cells (OLMCs).\n\n' +
      '- 8 dedicated inputs\n' +
      '- 8 configurable I/O pins\n' +
      '- 2048 fuse matrix\n' +
      '- Modes: Simple, Complex, Registered',
    GAL20V8:
      '24-pin GAL with 8 Output Logic Macro Cells (OLMCs).\n\n' +
      '- 12 dedicated inputs\n' +
      '- 8 configurable I/O pins\n' +
      '- 2560 fuse matrix\n' +
      '- Modes: Simple, Complex, Registered',
    GAL22V10:
      '24-pin GAL with 10 Output Logic Macro Cells (OLMCs).\n\n' +
      '- Variable product terms per output (8-16)\n' +
      '- Supports AR (Async Reset) and SP (Sync Preset)\n' +
      '- 5808 fuse matrix\n' +
      '- Each OLMC independently configurable',
    GAL20RA10:
      '24-pin GAL with 10 OLMCs and per-output clock control.\n\n' +
      '- Individual clock input per registered output\n' +
      '- Supports .CLK, .ARST, .APRST suffixes\n' +
      '- 3200 fuse matrix\n' +
      '- Best for multi-clock designs',
  };
  return descriptions[galType] ?? null;
}

/**
 * Get description for a suffix, or nothing for a word that is not one: any
 * word after a dot was answered with "Unknown suffix", prose included.
 */
function getSuffixDescription(suffix: string): string | null {
  const descriptions: Record<string, string> = {
    T: 'Tristate output. Output can be high-impedance (disconnected) when disabled.',
    R: 'Registered output. Value is stored in a D flip-flop and updates on clock edge.',
    E: 'Enable control. Defines when a tristate output is active (not high-impedance).',
    CLK: 'Clock input (GAL20RA10). Defines which signal clocks this registered output.',
    ARST: 'Asynchronous Reset (GAL20RA10). Resets this output immediately when active.',
    APRST: 'Asynchronous Preset (GAL20RA10). Sets this output immediately when active.',
  };
  return descriptions[suffix.toUpperCase()] ?? null;
}
