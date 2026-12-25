/**
 * Wording for the confirmations agent calls ask: which items a call will
 * remove, by name, so the user sees what they agree to and not just a count.
 *
 * @module core/agent/lib/confirmText
 */

/** The most names a question lists before it counts the rest. */
export const MAX_NAMED = 5;

/** The longest a name runs in a question in full; a longer one keeps its start and end. */
export const MAX_NAME_LENGTH = 120;
const KEEP_START = 70;
const KEEP_END = 40;

/** Letters and digits of any script, shown as they are. Modifier letters are left out: some look like quotation marks. */
const WORD = /[\p{Lu}\p{Ll}\p{Lt}\p{Lo}\p{Nd}\p{Nl}\p{No}]/u;
/** Letters of the scripts whose letters can pass for Latin ones. */
const LATIN_LOOKALIKE = /[\p{Script=Cyrillic}\p{Script=Greek}\p{Script=Armenian}\p{Script=Cherokee}\p{Script=Coptic}]/u;
const MARK = /\p{M}/u;
/**
 * Characters that draw nothing, whatever their category: Unicode's default
 * ignorable code points (the Hangul fillers count as letters, for one), and
 * blank characters such as the empty Braille pattern.
 */
const INVISIBLE = /[\p{Default_Ignorable_Code_Point}\p{White_Space}\u2800\u3000]/u;
/** Shown as it is: a letter or digit that draws something, and is not a Latin look-alike in a Latin name. */
const shown = (char: string, latin: boolean) => WORD.test(char) && !INVISIBLE.test(char) && !(latin && LATIN_LOOKALIKE.test(char));

const escape = (char: string) => `\\u{${char.codePointAt(0)!.toString(16).toUpperCase()}}`;

/**
 * A name or path as a question shows it: in double quotes, every character
 * it really has. Names are the user's data, or come from a file or a share
 * link, so one could be written to change what the question seems to say.
 *
 * Only what cannot disguise anything is shown as it is: printable ASCII, the
 * letters and digits of any script that draw something, and one accent on
 * such a letter. Every other
 * character (a look-alike quotation mark, a line break, an invisible or
 * direction-changing character, a pile of accents, the ellipsis that marks a
 * shortened name) shows as a `\u{…}` escape. Quotes and backslashes are
 * escaped with a backslash, so a name cannot close its quotation. In a name
 * with Latin letters, letters of scripts that can pass for Latin ones are
 * escaped too, so two different names never look the same. A very long name
 * keeps its start and end, and says how much is between them.
 */
export function quoteName(name: string): string {
  const latin = /[A-Za-z]/.test(name);
  let escaped = "";
  let previous = "";
  for (const char of name) {
    const code = char.codePointAt(0)!;
    if (char === '"' || char === "\\") escaped += `\\${char}`;
    else if (code >= 0x20 && code <= 0x7e) escaped += char;
    else if (shown(char, latin)) escaped += char;
    else if (MARK.test(char) && !INVISIBLE.test(char) && shown(previous, latin)) escaped += char;
    else escaped += escape(char);
    // A mark only follows a letter shown as it is; after a mark, the next mark is escaped.
    previous = MARK.test(char) ? "" : char;
  }
  if (escaped.length <= MAX_NAME_LENGTH) return `"${escaped}"`;
  const omitted = escaped.length - KEEP_START - KEEP_END;
  return `"${escaped.slice(0, KEEP_START)}…[${omitted} more characters]…${escaped.slice(-KEEP_END)}"`;
}

/**
 * A name as the page's own dialog shows it: in quotes, as it is. The user at
 * the page chose the item from a card that shows its name, so there is
 * nothing to guard against, and `quoteName` would print a dash or an emoji in
 * it as an escape.
 */
export const plainQuote = (name: string): string => `"${name}"`;

/** Names quoted and joined: `"A"`, `"A" and "B"`, `"A", "B" and "C"`, then `… and 3 more`. */
export function quotedNames(names: readonly string[], quote: (name: string) => string = quoteName): string {
  const quoted = names.slice(0, MAX_NAMED).map(quote);
  const rest = names.length - quoted.length;
  if (rest > 0) return `${quoted.join(", ")} and ${rest} more`;
  if (quoted.length <= 1) return quoted.join("");
  return `${quoted.slice(0, -1).join(", ")} and ${quoted.at(-1)}`;
}

/**
 * `Delete "A"?` for one item, `Delete 3 Songs?` for several, with the names in the message: `"A" and "B" are <consequence>`.
 *
 * The one wording for a deletion, whoever asks. An agent's question escapes
 * the names (the default); the page's own dialog passes `plainQuote`.
 */
export function deleteQuestion(
  names: readonly string[],
  plural: string,
  consequence: string,
  quote: (name: string) => string = quoteName,
): { title: string; message: string; confirmLabel: string } {
  return {
    // In Title Case, as dialog titles are: the noun is given as a sentence would have it.
    title: names.length === 1 ? `Delete ${quote(names[0]!)}?` : `Delete ${names.length} ${plural.replace(/\b[a-z]/g, (letter) => letter.toUpperCase())}?`,
    message: `${quotedNames(names, quote)} ${names.length === 1 ? "is" : "are"} ${consequence}`,
    confirmLabel: "Delete",
  };
}
