'use client';

/**
 * Whether the source compiled, for the head of the Output pane.
 *
 * It was the last thing in the tab strip, which scrolls sideways: cut off at
 * 1280, and past the edge on a phone. It is drawn beside the word Output,
 * which is always in view.
 *
 * It shows one state. These were three independent conditions, so a
 * recompile of an already-good design rendered "Compiling..." and "Compiled"
 * side by side. Compiling wins outright, because it is the only one of the
 * three that is about right now rather than about the last result.
 *
 * What is drawn and what is announced are two elements. A status that changes
 * is read out, and one that said "Compiling..." and then "Compiled" would be
 * read out after every pause in typing. The announced one holds the outcome
 * only, so it changes when the outcome does.
 */

import type { CompilationResult } from '@/tools/gal/lib/compiler/types';
import { formatCount } from '@/core/lib/utils/formatting';

interface CompileStatusProps {
  /** The compile the output shows, or the design of a file that was opened. */
  result: CompilationResult | null;
  isCompiling: boolean;
  /** The output is a .jed file's, not the source's. */
  fromFile?: boolean;
}

/** The dot's colour, the words beside it, and the sentence that is announced. */
function describe(result: CompilationResult | null, isCompiling: boolean, fromFile: boolean): { dot: string; words: string; sentence: string } {
  const outcome = !result
    ? { dot: '', words: '', sentence: '' }
    : result.success
      ? { dot: 'bg-status-ok', words: 'Compiled', sentence: 'The source compiled.' }
      : {
          dot: 'bg-status-error',
          words: formatCount(result.errors.length, 'error'),
          sentence: `The source has ${formatCount(result.errors.length, 'error')}.`,
        };
  if (fromFile) return { dot: 'bg-retro-cyan', words: 'From a file', sentence: "The output is a file's." };
  // The sentence stays the last outcome's while the next one is worked out.
  if (isCompiling) return { dot: 'bg-status-warn animate-pulse', words: 'Compiling...', sentence: outcome.sentence };
  return outcome;
}

export function CompileStatus({ result, isCompiling, fromFile = false }: CompileStatusProps) {
  const { dot, words, sentence } = describe(result, isCompiling, fromFile);

  return (
    <span data-gal-status className="shrink-0 whitespace-nowrap flex items-center gap-2">
      <span aria-hidden="true" className="flex items-center gap-2">
        {words && <span className={`w-2 h-2 rounded-full ${dot}`} />}
        {words}
      </span>
      <span role="status" className="sr-only">
        {sentence}
      </span>
    </span>
  );
}
