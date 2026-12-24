/**
 * The words of a failed page, from what the page is
 *
 * @module core/lib/support/errorWords
 */

export interface ErrorWords {
  /** "Character Library Error" */
  title: string;
  /** "The character library encountered an error." */
  message: string;
  /** What to know or try next: "Please try again." unless something better is given */
  hint: string;
}

const capitalized = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);

/**
 * The title, sentence and hint for a failure of `subject`: what failed, as
 * it reads in the middle of a sentence, with its article where it takes one
 * ("the character library") and without for a name ("Chiptune Studio").
 */
export function errorWords(subject: string, hint = "Please try again."): ErrorWords {
  const name = subject.replace(/^the\s+/i, "");
  return {
    title: `${name.split(" ").map(capitalized).join(" ")} Error`,
    message: `${capitalized(subject)} encountered an error.`,
    hint,
  };
}
